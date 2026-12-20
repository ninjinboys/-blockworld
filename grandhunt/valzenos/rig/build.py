"""Bake static Valzenos poses from the decoded Tripo triangle mesh.

Run with Blender in background mode and pass the directory containing
positions.f32 and triangles.u32, followed by the destination GLB path.
The arrays contain little-endian XYZ float32 vertices and uint32 indices.
"""

import json
import struct
import sys
from io import BytesIO
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra


source, destination = map(Path, sys.argv[sys.argv.index("--") + 1:])
raw = np.fromfile(source / "positions.f32", dtype="<f4").reshape(-1, 3)
triangles = np.fromfile(source / "triangles.u32", dtype="<u4").reshape(-1, 3)
# Author in forward, lateral, up coordinates.
original = raw[:, [0, 2, 1]].astype(np.float64)
original[:, 1] *= -1
forward, lateral, up = original.T
triangle_a, triangle_b, triangle_c = original[triangles].transpose(1, 0, 2)
source_face_area = np.linalg.norm(np.cross(triangle_b - triangle_a, triangle_c - triangle_a), axis=1)
triangles = triangles[source_face_area > 1e-16]
side = np.abs(lateral)


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, weight):
    return a + (b - a) * np.asarray(weight)[..., None]


def normals(points):
    a, b, c = points[triangles].transpose(1, 0, 2)
    cross = np.cross(b - a, c - a)
    total = np.zeros_like(points)
    for index in triangles.T:
        np.add.at(total, index, cross)
    length = np.linalg.norm(total, axis=1)
    missing = length < 1e-16
    # Unused vertices caused by simplification still need valid glTF normals.
    total[missing] = (0, 0, 1)
    length[missing] = 1
    return total / length[:, None]


def rotate(points, pivot, first, second, degrees):
    result = points.copy()
    a, b = points[:, first] - pivot[first], points[:, second] - pivot[second]
    angle = np.radians(degrees)
    result[:, first] = pivot[first] + a * np.cos(angle) - b * np.sin(angle)
    result[:, second] = pivot[second] + a * np.sin(angle) + b * np.cos(angle)
    return result


def noise(points, frequency):
    """Continuous spatial variation so the two sides of a thin surface agree."""
    x, y, z = (points * frequency).T
    return (np.sin(x + 2 * y) * np.cos(z + y) +
            np.sin(y - 1.7 * z) * np.cos(x - z) + np.sin(1.9 * x - y + z)) / 3


original_normals = normals(original)
tree = BVHTree.FromPolygons(original.tolist(), triangles.tolist(), all_triangles=True)
wing = (smooth(.075, .151, side) * smooth(-.062, .024, up)
        * (1 - smooth(.09, .145, forward)))
wing_candidates = np.flatnonzero(wing > .09)
thickness = np.full(len(original), .04)
for i in wing_candidates:
    # A short ray through the wing leaves thick spars and spines in the armor material.
    direction = -Vector(original_normals[i])
    _, _, _, depth = tree.ray_cast(Vector(original[i]) + direction * .00055, direction, .035)
    if depth is not None:
        thickness[i] = depth + .00055

# The leading spars have high forward coordinates in each lateral section.
leading = np.interp(side, [.08, .13, .18, .24, .32, .39, .5],
                    [.051, .042, .014, -.004, -.033, -.045, -.072])
leading += np.where(lateral > 0, -.013 * smooth(.19, .46, side), .009)
rib_color = smooth(.012, .030, leading - forward)
thin_surface = 1 - .24 * smooth(.006, .020, thickness)
membrane = wing * rib_color * thin_surface
base = original.copy()

# Tilt the paired horns forward from their roots, then take a chip out of one tip.
horn = (smooth(.124, .165, forward) * smooth(.012, .055, up)
        * (1 - smooth(.137, .153, side)))
horn_shape = rotate(base, (.158, 0, .025), 0, 2, -22)
horn_shape[:, 2] = .025 + (horn_shape[:, 2] - .025) * .83
horn_shape[:, 1] = np.sign(lateral) * (.029 + (side - .029) * .88)
base = mix(base, horn_shape, horn)

def flatten_horn_tip():
    cap = .083 - .19 * (forward - .178) + .18 * (lateral + .065)
    chip = (lateral < 0) * smooth(.066, .080, up) * horn
    return chip * np.maximum(0, up - cap) * .92

chip = flatten_horn_tip()
base[:, 2] -= chip
base[:, 0] += chip * .28

# A deep chest and full upper forearms follow the mass already sculpted in the source.
chest = (smooth(-.06, .049, forward) * (1 - smooth(.092, .124, forward))
         * smooth(-.145, -.108, up) * (1 - smooth(-.041, -.007, up))
         * (1 - smooth(.05, .12, side)))
base[:, 1] *= 1 + .125 * chest
base[:, 0] += .011 * chest
head = smooth(.078, .136, forward) * smooth(-.083, -.038, up)
base[:, 1] *= 1 + .065 * head
shoulder = smooth(-.079, -.04, up) * (1 - smooth(-.008, .009, up)) * smooth(.038, .077, side)
base[:, 1] += np.sign(lateral) * .004 * shoulder * (1 - smooth(.115, .17, side))

# Healed cuts follow the outside of one shoulder and do not cross the opposite side.
scar_area = (smooth(.066, .095, lateral) * (1 - smooth(.13, .161, lateral))
             * smooth(-.071, -.046, up) * (1 - smooth(-.019, -.006, up))
             * smooth(-.026, -.003, forward) * (1 - smooth(.055, .08, forward)))
cuts = np.abs(up[:, None] - (-.035 - .31 * (forward[:, None] - .022)
                             + np.array([-.012, .002, .016])))
scar_center = np.min(cuts, axis=1)
scar = scar_area * (1 - smooth(.0007, .0024, scar_center))
scar_edge = scar_area * smooth(.001, .002, scar_center) * (1 - smooth(.003, .006, scar_center))
base += original_normals * (-.0018 * scar + .0012 * scar_edge)[:, None]

# Give each staged pose the same scales, textures and scars.
grain = noise(original, 390) * .12 + noise(original, 900) * .09
broad = noise(original, 30)
ridge = smooth(.3, .95, original_normals[:, 2])
armor = np.array([.160, .164, .174]) * (1.04 + broad * .42 + grain + ridge * .33)[:, None]
plate = smooth(.2, .82, ridge + noise(original, 116) * .32)
armor += np.array([.027, .029, .034]) * plate[:, None]
armor = mix(armor, np.array([.205, .199, .195]) + .022 * broad[:, None], chest * .55)

fiber = np.sin(280 * forward + 18 * side + 125 * up + 1.5 * broad)
blood = (np.array([.315, .088, .099])
         * (1 + broad * .48 + grain * .9 + fiber * .12)[:, None])
blood += (.016 * smooth(.005, .014, thickness))[:, None]
color = mix(armor, blood, membrane)
color = mix(color, np.array([.21, .188, .176]) + broad[:, None] * .051, horn * .6)
color = mix(color, np.array([.31, .282, .249]), smooth(.0004, .008, chip) * .84)
color = mix(color, np.array([.38, .33, .302]), scar_edge * .85)
color = mix(color, np.array([.084, .058, .061]), scar * .93)


def bake_eye_texture():
    # A shared high-resolution iris keeps the slit and rim legible even where
    # the original triangulation has only a handful of vertices per eye.
    samples = (np.arange(256) + .5) / 256 * 5 - 2.5
    x, y = np.meshgrid(samples, samples)
    distance = np.hypot(x, y)
    edge = smooth(.73, 1.01, distance)
    striation = np.sin(29 * np.arctan2(y, x) + 8 * distance) * .05
    amber = np.array([.72, .46, .213]) * (1 + striation - .24 * y)[..., None]
    iris = mix(amber, np.array([.27, .195, .135]), edge)
    pupil = 1 - smooth(.10, .20, np.abs(x - .08 * y) + .06 * y ** 2)
    iris = mix(iris, np.array([.055, .046, .037]), pupil)
    glint = (1 - smooth(.03, .115, np.hypot(x + .26, y - .36))) * .65
    iris = mix(iris, np.array([.92, .82, .67]), glint)
    lids = mix(np.array([.245, .207, .178]), np.ones(3), smooth(1.10, 1.70, distance))
    pixels = mix(iris, lids, smooth(.91, 1.10, distance))
    output = BytesIO()
    Image.fromarray(np.uint8(np.clip(pixels, 0, 1) * 255 + .5)).save(output, format="PNG")
    return output.getvalue()

mouth_floor = (.014 - .53 * (forward - .135))
gape = (smooth(.088, .119, forward) * (1 - smooth(.145, .177, forward))
        * (1 - smooth(.013, .029, side)) * smooth(-.071, -.051, up)
        * (1 - smooth(mouth_floor - .042, mouth_floor - .023, up)))
color = mix(color, np.array([.119, .076, .084]), gape * .80)
teeth = (smooth(.148, .163, forward) * smooth(-.029, -.017, up) * (1 - smooth(.001, .01, up))
         * smooth(.008, .014, side) * (1 - smooth(.032, .043, side)))
color = mix(color, np.array([.48, .444, .375]), teeth * .58)
toe_color = ((1 - smooth(-.19, -.171, up)) * (1 - smooth(.12, .17, side))
             * (1 - smooth(-.004, .1, forward)))
color = mix(color, np.array([.23, .222, .215]), toe_color * (.35 + ridge * .22))

# Pitch the torso over the rear stance. The head is lifted independently at the neck.
body_pivot = (0, 0, -.081)
# Bring the lower jaw toward the upper in the resting pose.
jaw_weight = (smooth(.098, .131, forward) * (1 - smooth(-.036, -.017, up))
              * (1 - smooth(.025, .043, side)))
resting = mix(base, rotate(base, (.110, 0, -.020), 0, 2, 31), jaw_weight)
pitched = rotate(resting, body_pivot, 0, 2, -35)
head_pivot = rotate(np.array([[.086, 0, -.020]]), body_pivot, 0, 2, -35)[0]
ground = mix(pitched, rotate(pitched, head_pivot, 0, 2, 55),
             smooth(.074, .116, forward) * smooth(-.105, -.068, up))
for hand in (-1, 1):
    wing_pivot = (0, hand * .072, -.032)
    spread = rotate(pitched, wing_pivot, 1, 2, -hand * 19)
    spread = rotate(spread, wing_pivot, 0, 1, hand * 47)
    wing_pose = ((lateral * hand > 0) * smooth(.071, .15, side)
                 * smooth(-.084, -.003, up) * (1 - smooth(.084, .122, forward)))
    ground = mix(ground, spread, wing_pose)

# Turn the tail from the model's lateral sweep into a rearward counterbalance.
tail_region = (smooth(.058, .149, lateral) * (1 - smooth(-.109, -.077, up))
               * (1 - smooth(-.073, -.036, forward) * (1 - smooth(.108, .144, lateral))))
tail = rotate(pitched, (-.100, .038, -.131), 0, 1, 65)
ground = mix(ground, tail, tail_region)


def segment_pose(old_a, old_b, new_a, new_b):
    """Translate, rotate and lengthen along a limb, keeping its cross-section."""
    old_axis = old_b - old_a
    new_axis = new_b - new_a
    axis = old_axis / np.linalg.norm(old_axis)
    local = base - old_a
    along = local @ axis
    cross_section = local - along[:, None] * axis
    turn = Vector(old_axis).rotation_difference(Vector(new_axis))
    rotated = cross_section @ np.asarray(turn.to_matrix()).T
    return new_a + rotated + (along / np.linalg.norm(old_axis))[:, None] * new_axis


edges = np.concatenate((triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]))
edges = np.unique(np.concatenate((edges, edges[:, ::-1])), axis=0)
start, neighbor = edges.T
edge_lengths = np.linalg.norm(original[start] - original[neighbor], axis=1)
graph = csr_matrix((edge_lengths, (start, neighbor)), shape=(len(base), len(base)))


def pose_leg(hand, anchors, knee_target, ankle_target, front, paw_angle):
    a, b, c = np.array(anchors)
    anchor_vertices = [np.argmin(np.linalg.norm(original - joint, axis=1)) for joint in (a, b, c)]
    root_distance, knee_distance, ankle_distance = dijkstra(graph, indices=anchor_vertices)
    # Old positional masks crossed the floating ends of scales. Use distance along the
    # surface to give the entire ankle and the outer scales the same motion as the limb.
    muscle_distance = np.minimum(knee_distance + .008, ankle_distance + .012)
    safe_distance = np.isfinite(root_distance) & np.isfinite(muscle_distance)
    distance_from_body = np.subtract(root_distance, muscle_distance, where=safe_distance,
                                     out=np.full(len(base), -.1))
    orig_leg = (smooth(-.025, .026, distance_from_body) * (1 - smooth(.100, .169, muscle_distance))
                * (lateral * hand > 0))
    if front:
        orig_leg *= (smooth(-.069, -.037, forward) * (1 - smooth(-.042, .008, up))
                     * smooth(-.193, -.161, up))
    else:
        orig_leg *= (1 - smooth(-.109, -.077, up)) * (1 - tail_region)
        orig_leg *= 1 - smooth(.055, .096, forward)

    new_a = rotate(np.array([a]), body_pivot, 0, 2, -35)[0]
    new_b, new_c = np.array([knee_target, ankle_target])
    along_lower = (original - b) @ (c - b) / np.sum((c - b) ** 2)
    at_joint = smooth(-.31, .39, along_lower)
    lower_pose = segment_pose(b, c, new_b, new_c)
    main_leg = mix(segment_pose(a, b, new_a, new_b), lower_pose, at_joint)
    paw = rotate(base, c, 0, 2, paw_angle)
    if front:
        paw = rotate(paw, c, 0, 1, hand * 41)
        paw = rotate(paw, c, 1, 2, -hand * 24)
    paw += new_c - c
    attach_paw = smooth(.48, .95, along_lower)
    leg = mix(main_leg, paw, attach_paw)
    return mix(ground, leg, orig_leg)


ground = pose_leg(-1, [(.035, -.076, -.040), (.005, -.101, -.089), (.045, -.108, -.129)],
                 (.023, -.092, -.135), (.075, -.100, -.195), True, -9)
ground = pose_leg(1, [(.050, .053, -.031), (.039, .074, -.090), (.079, .070, -.108)],
                 (.033, .090, -.137), (.083, .100, -.197), True, -4)
ground = pose_leg(-1, [(-.086, -.060, -.108), (-.129, -.071, -.154), (-.136, -.074, -.190)],
                 (-.124, -.085, -.146), (-.132, -.090, -.195), False, 2)
ground = pose_leg(1, [(-.070, .058, -.109), (-.065, .070, -.150), (.002, .086, -.184)],
                 (-.118, .088, -.146), (-.113, .096, -.190), False, -4)

# Relax skin displacement across neighboring triangles at the leg transitions.
# Smooth displacement instead of the positions so scales retain their fine relief.
degree = np.maximum(np.bincount(start, minlength=len(base)), 1)
limb_skin = ((1 - smooth(-.072, -.041, up)) * (1 - smooth(.12, .18, side))
             * smooth(.027, .058, side))
offset = ground - pitched
for _ in range(15):
    mean = np.zeros_like(offset)
    np.add.at(mean, start, offset[neighbor])
    offset = mix(offset, mean / degree[:, None], limb_skin * .55)
ground = pitched + offset

# Level each sole after its pose has been applied. Keep the small adjustment
# below the ankles so all four contacts share a floor without moving the hips.
ground_contacts = []
floor = ground[:, 2].min()
for hand in (-1, 1):
    for front in (True, False):
        f, l, u = ground.T
        front_mask = smooth(.017, .037, f) if front else 1 - smooth(-.049, -.034, f)
        contact = smooth(.025, .053, hand * l) * (1 - smooth(.149, .170, side)) * front_mask
        contact *= 1 - smooth(-.140, -.111, up)
        sole = np.min(u[contact > .9])
        strength = contact * (1 - smooth(sole + .007, sole + .060, u))
        ground[:, 2] -= max(0, sole - floor) * strength
        under_paw = (contact > .9) & (ground[:, 2] < floor + .008)
        ground_contacts.append(ground[under_paw].mean(axis=0))

# Set the body heading from the two pairs of grounded paws. Compensate for the
# change at the neck, wings and tail with separate turns at their attachments.
paws = np.asarray(ground_contacts)
paw_line = (paws[2:] - paws[:2]).mean(axis=0)
heading = np.degrees(np.arctan2(paw_line[0], paw_line[1]))
body_center = paws.mean(axis=0)

# Turn the existing skull as one piece. Only the neck transition blends into
# the rest of the pose; snout, jaw and horns retain their original proportions.
head_weight = (smooth(.065, .108, forward) * smooth(-.126, -.082, up)
               * (1 - smooth(.089, .123, side)))
horn_weight = (smooth(.060, .077, forward) * smooth(.041, .055, up)
               * (1 - smooth(.086, .105, side)))
head_weight = np.maximum(head_weight, horn_weight)


nose_sample = np.argmin(np.linalg.norm(original - (.174, .004, .003), axis=1))


def align_stance(points, neck, pitch, head_yaw, tail_yaw, wing_yaw, wing_roll, shoulder_height):
    posed = rotate(points, body_center, 0, 1, heading)
    posed[:, 1] -= body_center[1]

    # Use the same head pitch in both poses so the paired horns do not appear
    # tipped to one side when the chest lifts out of the extended pose.
    face = rotate(points, neck, 0, 2, pitch)
    face = rotate(face, neck, 0, 1, head_yaw)
    face = rotate(face, neck, 1, 2, -7)
    face[:, 1] -= face[nose_sample, 1]
    posed = mix(posed, face, head_weight)

    for hand in (-1, 1):
        pivot = (0, hand * .072, shoulder_height)
        wing_points = rotate(points, pivot, 0, 1, wing_yaw)
        wing_points = rotate(wing_points, pivot, 1, 2, wing_roll)
        wing_weight = ((lateral * hand > 0) * smooth(.078, .148, side)
                       * smooth(-.082, -.008, up) * (1 - smooth(.082, .122, forward))
                       * (1 - head_weight))
        posed = mix(posed, wing_points, wing_weight)

    tail = rotate(points, (-.100, .038, -.131), 0, 1, tail_yaw)
    return mix(posed, tail, tail_region)


ground = align_stance(ground, (.104, -.012, -.046), pitch=-20, head_yaw=-24, tail_yaw=34,
                      wing_yaw=-5, wing_roll=4.1, shoulder_height=-.034)
base = align_stance(base, (.101, -.012, -.008), pitch=0, head_yaw=-24, tail_yaw=104,
                    wing_yaw=-5, wing_roll=4.5, shoulder_height=-.030)
ground_contacts = rotate(paws, body_center, 0, 1, heading)
ground_contacts[:, 1] -= body_center[1]

# Save both poses in the same, grounded, meter-scale asset.
scale = 43.8 / np.ptp(lateral)


def to_gltf(points):
    return points[:, [1, 2, 0]]


def align(points):
    result = to_gltf(points).copy()
    result[:, 1] -= result[:, 1].min()
    return result * scale


# The source tail curves in the horizontal plane. Lay the same cross-sections
# down the spine by distance along the original tail, retaining their height.
tail_stations = np.array([.033, .075, .108, .151, .197, .238, .271, .309, .344, .374])
tail_curve = PchipInterpolator(tail_stations, [-.112, -.132, -.133, -.132, -.138,
                                              -.128, -.105, -.064, -.037, -.022])
tail_slope = tail_curve.derivative()
tail_samples = np.linspace(tail_stations[0], tail_stations[-1], 220)
tail_lengths = np.r_[0, np.cumsum(np.hypot(np.diff(tail_samples), np.diff(tail_curve(tail_samples))))]
tail_lateral = np.clip(lateral, tail_stations[0], tail_stations[-1])
tangent = tail_slope(tail_lateral)
tail_lateral = np.clip(tail_lateral + (forward - tail_curve(tail_lateral)) * tangent / (1 + tangent ** 2),
                       tail_stations[0], tail_stations[-1])
tail_distance = np.interp(tail_lateral, tail_samples, tail_lengths)
tail_width = (forward - tail_curve(tail_lateral)) / np.hypot(1, tail_slope(tail_lateral))


def center_tail(points):
    tail = points.copy()
    tail[:, 0] = -.108 - tail_distance
    tail[:, 1] = tail_width
    return mix(points, tail, tail_region)


def reflect_mesh(poses, colors, faces):
    """Clip one half once and weld its reflection in both poses."""
    cutting_plane = (poses[0][:, 0] + poses[1][:, 0]) * .5
    on_seam = np.abs(cutting_plane) < 1e-7
    cutting_plane[on_seam] = 0
    inside = cutting_plane >= 0
    kept = np.flatnonzero(inside)
    mapping = np.full(len(inside), -1)
    mapping[kept] = np.arange(len(kept))
    sides = inside[faces]
    half = list(mapping[faces[np.all(sides, axis=1) & ~np.all(on_seam[faces], axis=1)]])
    intersections = {}
    seam_edges = []
    seam_weights = []

    def intersect(a, b):
        if on_seam[a] or on_seam[b]:
            return mapping[a if on_seam[a] else b]
        edge = (min(a, b), max(a, b))
        if edge not in intersections:
            intersections[edge] = len(kept) + len(seam_edges)
            seam_edges.append((a, b))
            seam_weights.append(cutting_plane[a] / (cutting_plane[a] - cutting_plane[b]))
        return intersections[edge]

    for face in faces[np.any(sides, axis=1) & ~np.all(sides, axis=1)]:
        polygon = []
        for a, b in zip(face, np.roll(face, -1)):
            if inside[a]:
                polygon.append(mapping[a])
            if inside[a] != inside[b]:
                polygon.append(intersect(a, b))
        polygon = list(dict.fromkeys(polygon))
        half.extend((polygon[0], polygon[i], polygon[i + 1]) for i in range(1, len(polygon) - 1))

    edge_a, edge_b = np.asarray(seam_edges).T
    seam = np.r_[on_seam[kept], np.ones(len(seam_edges), dtype=bool)]
    other = np.arange(len(seam))
    other[~seam] = len(seam) + np.arange(np.count_nonzero(~seam))
    half = np.asarray(half, dtype="<u4")
    reflected_faces = np.vstack((half, other[half[:, ::-1]])).astype("<u4")

    def cut(values):
        return np.vstack((values[kept], mix(values[edge_a], values[edge_b], seam_weights)))

    def reflect(points):
        half_points = cut(points)
        half_points[:, 0] = np.maximum(1e-5, half_points[:, 0])
        half_points[seam, 0] = 0
        other_points = half_points[~seam].copy()
        other_points[:, 0] *= -1
        return np.vstack((half_points, other_points))

    half_colors = cut(colors)
    return [reflect(pose) for pose in poses], np.vstack((half_colors, half_colors[~seam])), reflected_faces


ground_position = align(center_tail(ground))
spread_position = align(center_tail(base))
head_targets = [ground_position[nose_sample].copy(), spread_position[nose_sample].copy()]
for points in (ground_position, spread_position):
    # The muzzle crest sits slightly to one side of the old root axis.
    # Center the crest before clipping so the nose remains one piece.
    muzzle = smooth(.130, .177, forward) * smooth(-.043, -.012, up)
    points[:, 0] -= .48 * muzzle
(ground_position, spread_position), color, triangles = reflect_mesh(
    (ground_position, spread_position), color, triangles)
ground_normal = normals(ground_position)
spread_normal = normals(spread_position)
contacts = ground_contacts[ground_contacts[:, 1] > 0]
mirrored_contacts = contacts.copy()
mirrored_contacts[:, 1] *= -1
ground_contacts = np.vstack((contacts, mirrored_contacts))

# Project the same iris into both mirrored sockets. Use one ray and reflect
# the local lateral coordinate so color, pupil, and eyelid shading all match.
posed_surface = BVHTree.FromPolygons(ground_position.tolist(), triangles.tolist(), all_triangles=True)
center, normal, _, _ = posed_surface.ray_cast(
    Vector((1.16, 8.28, ground_position[:, 2].max() + 1)), Vector((0, 0, -1)))
if center is None or abs(center.z - head_targets[0][2]) > 2:
    raise ValueError("Eye projection missed the orbital surface")
relative = ground_position.copy()
relative[:, 0] = np.abs(relative[:, 0])
relative -= np.asarray(center)
x = relative[:, 0] / .164
y = relative[:, 1] / .087 - .20 * x
eye_texcoords = np.column_stack((x, y)) / 5 + .5
distance = np.hypot(x, y)
depth = np.abs(relative @ np.asarray(normal))
forward_offset = np.abs(relative[:, 2])
socket = (distance < 1.85) & (depth < .18) & (forward_offset < .31)
eye_faces = np.any(socket[triangles], axis=1)
coverage = ((1 - smooth(.80, 1.25, distance)) * (1 - smooth(.066, .18, depth))
            * (1 - smooth(.19, .31, forward_offset)))
color = mix(color, np.array([.80, .76, .70]), coverage)

linear = np.clip(color, 0, 1) ** 2.2
rgba = np.column_stack((linear, np.ones(len(linear))))
rgba = np.rint(rgba * 65535).astype("<u2")

# Duplicate only shared UV seam vertices. Their positions and normals are
# copied directly, including the second pose. No triangles are added.
export_triangles = triangles.copy()
uv = np.zeros((len(ground_position), 2))
chart_vertices = np.unique(triangles[eye_faces])
seam = np.intersect1d(chart_vertices, triangles[~eye_faces])
interior = np.setdiff1d(chart_vertices, seam)
uv[interior] = eye_texcoords[interior]
remap = np.arange(len(ground_position))
remap[seam] = len(ground_position) + np.arange(len(seam))
export_triangles[eye_faces] = remap[triangles[eye_faces]]
export_vertices = np.concatenate((np.arange(len(ground_position)), seam))
uv = np.concatenate((uv, eye_texcoords[seam]))

buffer = bytearray()
views, accessors = [], []


def accessor(data, dtype, component, kind, target, bounds=False, normalized=False):
    array = data.astype(dtype, copy=False)
    if gap := -len(buffer) % 4:
        buffer.extend(bytes(gap))
    offset = len(buffer)
    buffer.extend(array.tobytes())
    views.append(dict(buffer=0, byteOffset=offset, byteLength=array.nbytes, target=target))
    acc = dict(bufferView=len(views) - 1, componentType=component, count=len(array), type=kind)
    if bounds:
        acc.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
    if normalized:
        acc["normalized"] = True
    accessors.append(acc)
    return len(accessors) - 1


position = accessor(ground_position[export_vertices], "<f4", 5126, "VEC3", 34962, True)
normal = accessor(ground_normal[export_vertices], "<f4", 5126, "VEC3", 34962)
colors = accessor(rgba[export_vertices], "<u2", 5123, "VEC4", 34962, normalized=True)
indices = accessor(export_triangles.ravel(), "<u4", 5125, "SCALAR", 34963)
position_delta = accessor((spread_position - ground_position)[export_vertices],
                          "<f4", 5126, "VEC3", 34962, True)
normal_delta = accessor((spread_normal - ground_normal)[export_vertices], "<f4", 5126, "VEC3", 34962)
texcoords = accessor(np.rint(np.clip(uv, 0, 1) * 65535),
                     "<u2", 5123, "VEC2", 34962, normalized=True)
eye_image = len(views)
image_bytes = bake_eye_texture()
views.append(dict(buffer=0, byteOffset=len(buffer), byteLength=len(image_bytes)))
buffer.extend(image_bytes)
buffer.extend(bytes(-len(buffer) % 4))
gltf = {
    "asset": {"version": "2.0", "generator": "GRAND HUNT Valzenos"},
    "scene": 0,
    "scenes": [{"nodes": [0]}],
    "nodes": [{
        "mesh": 0, "name": "Valzenos",
        "extras": {
            "groundContacts": (ground_contacts[:, [1, 0]] * scale).tolist(),
            "headTargets": [target.tolist() for target in head_targets],
        },
    }],
    "meshes": [{
        "primitives": [{
            "attributes": {"POSITION": position, "NORMAL": normal, "COLOR_0": colors,
                           "TEXCOORD_0": texcoords},
            "indices": indices, "material": 0,
            "targets": [{"POSITION": position_delta, "NORMAL": normal_delta}],
        }],
        "weights": [0], "extras": {"targetNames": ["WingsSpread"]},
    }],
    "materials": [{
        "name": "Iron scales and dark red wing membranes",
        "pbrMetallicRoughness": {"baseColorTexture": {"index": 0},
                                 "metallicFactor": .045, "roughnessFactor": .82},
    }],
    "textures": [{"source": 0, "sampler": 0}],
    "images": [{"bufferView": eye_image, "mimeType": "image/png"}],
    "samplers": [{"wrapS": 33071, "wrapT": 33071, "minFilter": 9987, "magFilter": 9729}],
    "buffers": [{"byteLength": len(buffer)}],
    "bufferViews": views, "accessors": accessors,
}
metadata = json.dumps(gltf, separators=(",", ":")).encode("ascii")
metadata += b" " * (-len(metadata) % 4)
with destination.open("wb") as file:
    file.write(struct.pack("<4sII", b"glTF", 2, len(metadata) + len(buffer) + 28))
    file.write(struct.pack("<I4s", len(metadata), b"JSON"))
    file.write(metadata)
    file.write(struct.pack("<I4s", len(buffer), b"BIN\0"))
    file.write(buffer)
print("Wrote", destination, len(export_vertices), "vertices", len(triangles), "triangles")
