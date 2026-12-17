"""Bake static Valzenos poses from the decoded Tripo triangle mesh.

Run with Blender in background mode and pass the directory containing
positions.f32 and triangles.u32, followed by the destination GLB path.
The arrays contain little-endian XYZ float32 vertices and uint32 indices.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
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

# Tilt the paired horns forward from their roots.
horn = (smooth(.124, .165, forward) * smooth(.012, .055, up)
        * (1 - smooth(.137, .153, side)))
horn_shape = rotate(base, (.158, 0, .025), 0, 2, -22)
horn_shape[:, 2] = .025 + (horn_shape[:, 2] - .025) * .83
horn_shape[:, 1] = np.sign(lateral) * (.029 + (side - .029) * .88)
base = mix(base, horn_shape, horn)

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


def eye(point, outward):
    eye_center, _, _, _ = tree.ray_cast(Vector(point), Vector(outward) * -1, .10)
    if eye_center is None:
        return
    dp = original - np.asarray(eye_center)
    u = dp[:, 0] - outward[0] * dp[:, 1] / outward[1]
    v = dp[:, 2] + u * .22
    pupil = (1 - smooth(.00046, .00095, np.abs(u + v * .13)))
    elliptic = np.hypot(u / .00345, v / .00195)
    surface = (1 - smooth(.0026, .0068, np.linalg.norm(dp, axis=1)))
    iris = (1 - smooth(.67, 1.09, elliptic)) * surface
    socket = (1 - smooth(.89, 1.76, elliptic)) * surface
    color[:] = mix(color, np.array([.061, .055, .055]), socket * .92)
    color[:] = mix(color, np.array([.78, .469, .165]), iris)
    color[:] = mix(color, np.array([.073, .044, .027]), iris * pupil)


eye((.169, .063, .017), (.41, .91, 0))
eye((.172, -.063, .013), (.41, -.91, 0))

mouth_floor = (.014 - .53 * (forward - .135))
gape = (smooth(.088, .119, forward) * (1 - smooth(.145, .177, forward))
        * (1 - smooth(.013, .029, side)) * smooth(-.071, -.051, up)
        * (1 - smooth(mouth_floor - .042, mouth_floor - .023, up)))
color = mix(color, np.array([.119, .076, .084]), gape * .80)
teeth = (smooth(.148, .163, forward) * smooth(-.029, -.017, up) * (1 - smooth(-.010, -.003, up))
         * smooth(.008, .014, side) * (1 - smooth(.032, .043, side)))
color = mix(color, np.array([.48, .444, .375]), teeth * .58)
toe_color = ((1 - smooth(-.19, -.171, up)) * (1 - smooth(.12, .17, side))
             * (1 - smooth(-.004, .1, forward)))
color = mix(color, np.array([.23, .222, .215]), toe_color * (.35 + ridge * .22))

# Correct the source's turned skull as a unit, fading the correction into the neck.
# Work on the whole skull so the jaw, eyes, and horn bases all follow it.
head_weight = (smooth(.051, .113, forward) * smooth(-.109, -.076, up)
               * (1 - smooth(.105, .143, side)))
skull = rotate(base, (.112, 0, -.004), 0, 1, -31)
skull = rotate(skull, (.112, 0, -.004), 1, 2, -8)
skull[:, 1] += .004
base = mix(base, skull, head_weight)

# Balance only the tips and shoulders of the paired horns. The worn end of
# the chipped horn stays short and the brows turn together with the snout.
horn_tip = (smooth(.086, .122, forward) * smooth(.024, .082, up)
            * smooth(.023, .047, side) * (1 - smooth(.080, .115, side)))
base[:, 2] += np.sign(lateral) * .015 * horn_tip
base[:, 1] += .006 * horn_tip
face_weight = (smooth(.104, .149, forward) * (1 - smooth(.013, .031, up))
               * smooth(-.092, -.041, up) * (1 - smooth(.04, .063, side)))
base[:, 1] += .011 * face_weight


def align_wing_bows(points):
    """Balance spanwise high points and chord lines in the final pose."""
    x = np.abs(points[:, 1])
    visits = np.linspace(.145, min(x[lateral < -.20].max(), x[lateral > .20].max()) - .010, 13)
    profiles = []
    for hand in (-1, 1):
        samples = []
        for station in visits:
            section = ((np.abs(x - station) < .018) & (lateral * hand > 0)
                       & (forward < .069) & (up > -.05))
            samples.append(np.quantile(points[section][:, [0, 2]], .985, axis=0))
        profiles.append(np.array(samples))
    mean_profile = np.mean(profiles, axis=0)
    result = points.copy()
    for hand, profile in zip((-1, 1), profiles):
        section = np.clip(x, visits[0], visits[-1])
        offset = PchipInterpolator(visits, mean_profile - profile, axis=0)(section)
        influence = ((lateral * hand > 0) * smooth(.074, .149, side)
                     * smooth(-.082, -.027, up) * (1 - smooth(.064, .099, forward)))
        result[:, [0, 2]] += offset * influence[:, None]
    return result


# Follow the original tail in the horizontal plane, then lay out the same
# cross-sections behind the pelvis using distance along that curve.
tail_stations = np.array([.033, .075, .108, .151, .197, .238, .271, .309, .344, .374])
tail_forward = PchipInterpolator(tail_stations, [-.112, -.132, -.133, -.132, -.138,
                                                 -.128, -.105, -.064, -.037, -.022])
tail_height = PchipInterpolator(tail_stations, [-.123, -.134, -.144, -.159, -.173,
                                                -.175, -.177, -.170, -.166, -.155])
tail_grid = np.linspace(tail_stations[0], tail_stations[-1], 220)
tail_slope = tail_forward.derivative()(tail_grid)
tail_distances = np.r_[0, np.cumsum(np.hypot(1, (tail_slope[1:] + tail_slope[:-1]) / 2) * np.diff(tail_grid))]
tail_pos = np.clip(lateral, tail_stations[0], tail_stations[-1])
tail_dt = tail_forward.derivative()(tail_pos)
# Project onto the local tangent before reading distance, so sections stay round.
tail_pos = np.clip(tail_pos + (forward - tail_forward(tail_pos)) * tail_dt / (1 + tail_dt ** 2),
                   tail_stations[0], tail_stations[-1])
tail_dt = tail_forward.derivative()(tail_pos)
tail_distance = np.interp(tail_pos, tail_grid, tail_distances)
tail_radius = ((forward - tail_forward(tail_pos)) - (lateral - tail_pos) * tail_dt) / np.hypot(1, tail_dt)
tail_gate = 1 - smooth(.009, .051, forward - tail_forward(tail_pos))
tail_root = (smooth(.020, .104, lateral) * tail_gate
             * (1 - smooth(.024, .052, np.abs(up - tail_height(tail_pos)))))
tail_end = smooth(.109, .158, lateral) * (1 - smooth(-.104, -.076, up))
tail_region = np.maximum(tail_root, tail_end)


def straighten_tail(points, root, rise, run):
    target = points.copy()
    target[:, 0] = root[0] - tail_distance * run
    target[:, 1] = tail_radius
    target[:, 2] = (root[2] + rise * smooth(.0, .32, tail_distance)
                    + up - tail_height(tail_pos))
    return mix(points, target, tail_region)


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

ground = straighten_tail(align_wing_bows(ground), (-.114, 0, -.087), .024, 1.00)
spread_pose = straighten_tail(align_wing_bows(base), (-.114, 0, -.129), -.030, .96)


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


def pose_leg(points, hand, anchors, knee_target, ankle_target, front, paw_angle, body_angle, paw_yaw):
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

    new_a = rotate(np.array([a]), body_pivot, 0, 2, body_angle)[0]
    new_b, new_c = np.array([knee_target, ankle_target])
    along_lower = (original - b) @ (c - b) / np.sum((c - b) ** 2)
    at_joint = smooth(-.31, .39, along_lower)
    lower_pose = segment_pose(b, c, new_b, new_c)
    main_leg = mix(segment_pose(a, b, new_a, new_b), lower_pose, at_joint)
    paw = rotate(base, c, 0, 2, paw_angle)
    if front:
        paw = rotate(paw, c, 0, 1, hand * paw_yaw)
        paw = rotate(paw, c, 1, 2, -hand * paw_yaw * .52)
    paw += new_c - c
    attach_paw = smooth(.48, .95, along_lower)
    leg = mix(main_leg, paw, attach_paw)
    return mix(points, leg, orig_leg)


forelegs = [
    [(.035, -.076, -.040), (.005, -.101, -.089), (.045, -.108, -.129)],
    [(.050, .053, -.031), (.039, .074, -.090), (.079, .070, -.108)],
]
hindlegs = [
    [(-.086, -.060, -.108), (-.129, -.071, -.154), (-.136, -.074, -.190)],
    [(-.070, .058, -.109), (-.065, .070, -.150), (.002, .086, -.184)],
]
for hand, foreleg, hindleg, paw_pitch in zip((-1, 1), forelegs, hindlegs, (-9, -4)):
    ground = pose_leg(ground, hand, foreleg, (.029, hand * .091, -.135),
                      (.081, hand * .100, -.195), True, paw_pitch, -35, 41)
    ground = pose_leg(ground, hand, hindleg, (-.123, hand * .085, -.146),
                      (-.125, hand * .093, -.192), False, paw_pitch * .24, -35, 0)
    spread_pose = pose_leg(spread_pose, hand, foreleg, (.020, hand * .101, -.092),
                           (.052, hand * .101, -.131), True, paw_pitch, 0, 21)
    spread_pose = pose_leg(spread_pose, hand, hindleg, (-.100, hand * .078, -.155),
                           (-.097, hand * .096, -.186), False, paw_pitch * .24, 0, 0)

# Relax skin displacement across neighboring triangles at the leg transitions.
# Smooth displacement instead of the positions so scales retain their fine relief.
degree = np.maximum(np.bincount(start, minlength=len(base)), 1)
limb_skin = ((1 - smooth(-.072, -.041, up)) * (1 - smooth(.12, .18, side))
             * smooth(.027, .058, side))
def relax_skin(points, reference):
    offset = points - reference
    for _ in range(17):
        mean = np.zeros_like(offset)
        np.add.at(mean, start, offset[neighbor])
        offset = mix(offset, mean / degree[:, None], limb_skin * .57)
    return reference + offset


ground = relax_skin(ground, pitched)
spread_pose = relax_skin(spread_pose, base)


def level_soles(points, stance):
    contacts = []
    floor = -.220 if stance == "ground" else -.212
    for hand in (-1, 1):
        for front in (True, False) if stance == "ground" else (False,):
            f, l, u = points.T
            if stance == "ground" and front:
                foot_range = smooth(.017, .038, f)
            else:
                foot_range = 1 - smooth(-.035, -.013, f)
            contact = smooth(.025, .050, hand * l) * (1 - smooth(.142, .169, side)) * foot_range
            contact *= 1 - smooth(-.131, -.103, up)
            sole = np.min(u[contact > .94])
            strength = contact * (1 - smooth(sole + .008, sole + .058, u))
            points[:, 2] -= (sole - floor) * strength
            foot = (contact > .94) & (points[:, 2] < floor + .004)
            center = points[foot].mean(axis=0)
            target = (.111 if front else -.101 if stance == "ground" else -.071, hand * .100)
            points[:, :2] += (np.asarray(target) - center[:2]) * strength[:, None]
            contacts.append(points[foot].mean(axis=0))
    # A thin support plane keeps claws in contact without dragging the ankle.
    points[:, 2] = np.maximum(floor, points[:, 2])
    return contacts, floor


ground_contacts, ground_floor = level_soles(ground, "ground")
spread_contacts, spread_floor = level_soles(spread_pose, "spread")

def mirror_stance(poses, guides):
    """Bisect the neutral surface and weld its reflected half at the spine."""
    plane = .5 * (poses[0][:, 1] + poses[1][:, 1])
    on_plane = np.abs(plane) < 1e-7
    plane[on_plane] = 0
    keep = plane >= 0
    new_index = np.full(len(plane), -1)
    new_index[keep] = np.arange(np.count_nonzero(keep))
    count = np.count_nonzero(keep)
    side_masks = keep[triangles]
    intact = new_index[triangles[np.all(side_masks, axis=1)]]
    cuts = triangles[np.any(side_masks, axis=1) & ~np.all(side_masks, axis=1)]
    seams = {}
    border = []
    fractions = []
    clipped_faces = []

    def intersection(a, b):
        if on_plane[a] or on_plane[b]:
            return new_index[a if on_plane[a] else b]
        key = tuple(sorted((a, b)))
        if key not in seams:
            seams[key] = count + len(border)
            border.append((a, b))
            fractions.append(plane[a] / (plane[a] - plane[b]))
        return seams[key]

    for face in cuts:
        ids = []
        for a, b in zip(face, np.roll(face, -1)):
            if keep[a]:
                ids.append(new_index[a])
            if keep[a] != keep[b]:
                ids.append(intersection(a, b))
        ids = list(dict.fromkeys(ids))
        for i in range(1, len(ids) - 1):
            clipped_faces.append((ids[0], ids[i], ids[i + 1]))

    seam_a, seam_b = np.asarray(border).T
    seam_count = len(border)
    from_seam = np.r_[on_plane[keep], np.ones(seam_count, dtype=bool)]
    mirrored = np.arange(count + seam_count)
    mirrored[~from_seam] = np.arange(np.count_nonzero(~from_seam)) + count + seam_count
    half_faces = np.vstack((intact, np.asarray(clipped_faces)))
    faces = np.vstack((half_faces, mirrored[half_faces[:, ::-1]])).astype("<u4")

    def slice_half(values):
        return np.vstack((values[keep], mix(values[seam_a], values[seam_b], fractions)))

    def mirror_pose(points):
        half = slice_half(points)
        half[:, 1] = np.maximum(.00001, half[:, 1])
        half[from_seam, 1] = 0
        reflection = half[~from_seam].copy()
        reflection[:, 1] *= -1
        return np.vstack((half, reflection))

    features = slice_half(guides)
    return [mirror_pose(points) for points in poses], np.vstack((features, features[~from_seam])), faces


guides = np.column_stack((color, original, scar, scar_edge))
(ground, spread_pose), guides, triangles = mirror_stance((ground, spread_pose), guides)
color = guides[:, :3].copy()
donor_f, donor_l, donor_u = guides[:, 3:6].T
# Keep the bilateral stance and restore the one-sided armor damage on top of it.
right_shoulder = smooth(.018, .060, ground[:, 1])
color = mix(color, np.array([.38, .33, .302]), guides[:, 7] * right_shoulder * .85)
color = mix(color, np.array([.084, .058, .061]), guides[:, 6] * right_shoulder * .93)
# Draw out the horn tips without moving the eyes or flattening the horn bases.
horn_taper = (smooth(.058, .086, donor_f) * smooth(.037, .088, donor_u)
              * smooth(.032, .052, donor_l) * (1 - smooth(.075, .102, donor_l)))
broken = (ground[:, 1] < 0) * horn_taper
chip = np.maximum(0, donor_u - .075 + .20 * (donor_l - .064)) * broken
for points in (ground, spread_pose):
    points[:, 0] += .016 * horn_taper - chip * .85
    points[:, 2] += .009 * horn_taper - chip * 1.24
    points[:, 1] *= 1 - .075 * horn_taper
    tail_base = (smooth(.155, .206, -points[:, 0]) * (1 - smooth(.206, .262, -points[:, 0]))
                 * smooth(.047, .104, donor_l) * (1 - smooth(-.113, -.089, donor_u)))
    points[:, 1] *= 1 - .25 * tail_base
    chest_join = (smooth(-.078, -.016, donor_f) * (1 - smooth(.053, .091, donor_f))
                  * (1 - smooth(.020, .070, np.abs(points[:, 1])))
                  * smooth(-.159, -.119, donor_u) * (1 - smooth(-.071, -.043, donor_u)))
    points[:, 2] += .010 * chest_join
    # Soften the low inner skin folds where the ribcage meets the rear legs.
    folded_skin = (smooth(-.075, -.029, points[:, 0]) * (1 - smooth(.030, .071, points[:, 0]))
                   * (1 - smooth(.057, .088, np.abs(points[:, 1])))
                   * smooth(-.205, -.171, points[:, 2]) * (1 - smooth(-.143, -.105, points[:, 2])))
    points[:, 2] += .028 * folded_skin
    points[:, 0] -= .010 * folded_skin

color = mix(color, np.array([.30, .269, .243]), smooth(.0004, .008, chip) * .80)

# Relax the weld locally across its connected triangles. The scales, teeth and
# wing edges outside the weld retain their original surface detail.
seam_edges = np.concatenate((triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]))
seam_edges = np.unique(np.concatenate((seam_edges, seam_edges[:, ::-1])), axis=0)
seam_start, seam_neighbor = seam_edges.T
seam_degree = np.maximum(np.bincount(seam_start, minlength=len(ground)), 1)
for points in (ground, spread_pose):
    seam_weight = 1 - smooth(.0015, .011, np.abs(points[:, 1]))
    for step in (.48, -.49, .48, -.49, .48, -.49):
        mean = np.zeros_like(points)
        np.add.at(mean, seam_start, points[seam_neighbor])
        points += step * (mean / seam_degree[:, None] - points) * seam_weight[:, None]


def mirror_contacts(contacts):
    half = np.array([p for p in contacts if p[1] > 0])
    other = half.copy()
    other[:, 1] *= -1
    return np.vstack((half, other))


ground_contacts = mirror_contacts(ground_contacts)
spread_contacts = mirror_contacts(spread_contacts)

# Save both poses in the same, grounded, meter-scale asset.
scale = 43.8 / np.ptp(lateral)


def to_gltf(points):
    return points[:, [1, 2, 0]]


def align(points, floor):
    result = to_gltf(points).copy()
    result[:, 1] -= floor
    return result * scale


ground_position = align(ground, ground_floor)
spread_position = align(spread_pose, spread_floor)
ground_normal = to_gltf(normals(ground))
spread_normal = to_gltf(normals(spread_pose))
linear = np.clip(color, 0, 1) ** 2.2
rgba = np.column_stack((linear, np.ones(len(linear))))
rgba = np.rint(rgba * 65535).astype("<u2")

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


position = accessor(ground_position, "<f4", 5126, "VEC3", 34962, True)
normal = accessor(ground_normal, "<f4", 5126, "VEC3", 34962)
colors = accessor(rgba, "<u2", 5123, "VEC4", 34962, normalized=True)
indices = accessor(triangles.ravel(), "<u4", 5125, "SCALAR", 34963)
position_delta = accessor(spread_position - ground_position, "<f4", 5126, "VEC3", 34962, True)
normal_delta = accessor(spread_normal - ground_normal, "<f4", 5126, "VEC3", 34962)
gltf = {
    "asset": {"version": "2.0", "generator": "GRAND HUNT Valzenos"},
    "scene": 0,
    "scenes": [{"nodes": [0]}],
    "nodes": [{
        "mesh": 0, "name": "Valzenos",
        "extras": {
            "groundContacts": (np.array(ground_contacts)[:, [1, 0]] * scale).tolist(),
            "spreadContacts": (np.array(spread_contacts)[:, [1, 0]] * scale).tolist(),
        },
    }],
    "meshes": [{
        "primitives": [{
            "attributes": {"POSITION": position, "NORMAL": normal, "COLOR_0": colors},
            "indices": indices, "material": 0,
            "targets": [{"POSITION": position_delta, "NORMAL": normal_delta}],
        }],
        "weights": [0], "extras": {"targetNames": ["WingsSpread"]},
    }],
    "materials": [{
        "name": "Iron scales and dark red wing membranes",
        "pbrMetallicRoughness": {"metallicFactor": .045, "roughnessFactor": .82},
    }],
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
print("Wrote", destination, len(ground), "vertices", len(triangles), "triangles")
