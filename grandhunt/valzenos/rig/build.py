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
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components, dijkstra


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

# Keep each horn rigid through its tip.
horn = smooth(.124, .165, forward) * smooth(.012, .055, up)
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

# Sculpt the scar on the source shoulder before reflecting it.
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
color = mix(color, np.array([.38, .33, .302]), scar_edge * .85)
color = mix(color, np.array([.084, .058, .061]), scar * .93)


def sculpt_face(rest, display, colors):
    """Work in the closed stance's facial coordinates, before UV seam splits.
    Use the same landmarks in both poses and leave the orbital rim pinned.
    """
    x, y, z = rest.T
    u = np.abs(x)
    face = smooth(7.24, 8.04, z) * (1 - smooth(1.24, 1.59, u))
    lower = face * (1 - smooth(6.98, 7.50, y)) * (1 - smooth(8.44, 8.93, z))
    cheek = face * smooth(.51, .93, u) * smooth(7.15, 7.78, y) * (1 - smooth(7.85, 8.08, y))
    snout = smooth(9.19, 9.72, z) * (1 - smooth(8.33, 8.58, y))
    crest = snout * (1 - smooth(.02, .45, u))
    fang = smooth(.31, .42, u) * smooth(9.01, 9.5, z) * (1 - smooth(7.48, 7.95, y))
    # Draw the broad jaw forward around the hinge. Keep the open bite deeper.
    reach = lower * smooth(7.30, 8.48, z)
    dx = x * (.32 * lower * smooth(7.32, 8.00, z) + .17 * cheek + .06 * snout + .19 * fang)
    dz = .58 * reach + .18 * crest + .10 * cheek - .11 * fang
    dy = .16 * reach - .235 * fang
    # Taper the twin lobes of the snout into one continuous central keel.
    tip = smooth(9.81, 10.0, z) * (1 - smooth(7.69, 7.98, y))
    dy += tip * (7.56 + .46 * u - y) * .68
    dy -= tip * .074 * (1 - smooth(.0, .075, u))
    dz += .09 * snout * (1 - smooth(.0, .15, u))
    chin = lower * (1 - smooth(6.32, 6.72, y))
    dy += chin * (.27 * smooth(.05, .55, u) - .08)
    dz += chin * .14 * (1 - smooth(.04, .38, u))
    tusk = lower * smooth(8.13, 8.45, z) * smooth(6.51, 6.81, y)
    dy += .13 * tusk
    dx -= .57 * x * tusk
    # Round the inside of the mouth without smoothing the tooth edges.
    mouth = (face * (1 - smooth(.23, .60, u)) * smooth(6.35, 6.76, y)
             * (1 - smooth(7.55, 7.95, y)) * (1 - smooth(8.02, 8.28, z)))
    offset = np.column_stack((dx, dy, dz))
    opened = offset.copy()
    opened[:, 1] -= .16 * reach
    # Iron nasal shield and cheek ridges, with ivory restricted to enamel.
    nasal = smooth(9.19, 9.67, z) * (1 - smooth(8.36, 8.55, y))
    enamel = smooth(.28, .43, u) * (1 - smooth(7.71, 7.90, y)) * smooth(8.83, 9.11, z)
    jaw = np.maximum(smooth(.21, .51, u), 1 - smooth(6.38, 6.58, y)) * lower
    lower_teeth = smooth(.14, .28, u) * smooth(8.16, 8.33, z) * smooth(6.52, 6.72, y) * lower
    colors = mix(colors, np.array([.215, .23, .266]) + .088 * crest[:, None], nasal)
    colors = mix(colors, np.array([.235, .248, .271]), jaw * .74)
    colors = mix(colors, np.array([.29, .31, .34]), chin * .68)
    ivory = np.array([.54, .487, .418]) + .09 * fang[:, None]
    colors = mix(colors, ivory, np.maximum(enamel, lower_teeth))
    colors = mix(colors, np.array([.071, .026, .034]), mouth)
    posed = (rest + offset, display + opened)
    affected = np.where((tip > 0) | (mouth > 0))[0]
    a, b, c = triangles.T
    adjacency = csr_matrix((np.ones(triangles.size), (triangles.ravel(), np.column_stack((b, c, a)).ravel())),
                           shape=(len(rest), len(rest)))[affected]
    degree = np.asarray(adjacency.sum(axis=1))
    ease = (.54 * mouth + .53 * tip)[affected, None]
    for points in posed:
        for _ in range(5):
            points[affected] += ease * ((adjacency @ points) / degree - points[affected])
        points[x == 0, 0] = 0
    return posed[0], posed[1], colors


def bake_texture():
    # A shared high-resolution iris keeps the slit and rim legible even where
    # the original triangulation has only a handful of vertices per eye.
    samples = (np.arange(256) + .5) / 256 * 5 - 2.5
    x, y = np.meshgrid(samples, samples)
    distance = np.hypot(x, y)
    edge = smooth(.73, 1.01, distance)
    striation = np.sin(29 * np.arctan2(y, x) + 8 * distance) * .05
    amber = np.array([.98, .626, .169]) * (1 + striation - .24 * y)[..., None]
    iris = mix(amber, np.array([.27, .195, .135]), edge)
    pupil = 1 - smooth(.066, .155, np.abs(x - .08 * y) + .06 * y ** 2)
    iris = mix(iris, np.array([.055, .046, .037]), pupil)
    glint = (1 - smooth(.03, .115, np.hypot(x + .26, y - .36))) * .65
    iris = mix(iris, np.array([.92, .82, .67]), glint)
    lids = mix(np.array([.245, .207, .178]), np.ones(3), smooth(1.10, 1.70, distance))
    # A low inner lid gives the eyes a focused expression.
    lid = smooth(.15, .40, y - .35 * x)
    pixels = mix(iris, lids, np.maximum(lid, smooth(.83, 1.10, np.hypot(x * .90, y * 1.26))))
    # Reserve the upper-left tile for the iris. A seamless chipped scale
    # pattern fills the rest of the atlas without another material or draw.
    rng = np.random.default_rng(243)
    v, u = np.mgrid[:256, :256]
    grid = np.indices((24, 24)).reshape(2, -1).T
    sites = (grid + rng.uniform(.12, .88, grid.shape)) * (256 / 24)
    sample = np.stack((u + .6 * np.sin(.42 * v), v + .8 * np.sin(.27 * u)), axis=-1)
    dist, ids = cKDTree(sites, boxsize=256).query(sample, k=2)
    edge = dist[:, :, 1] - dist[:, :, 0]
    grain = rng.normal(0, 5, edge.shape)
    mineral = rng.uniform(-12, 12, len(sites))[ids[:, :, 0]]
    tile = 219 + grain + mineral + 20 * np.exp(-((edge - 2.25) ** 2))
    tile -= 37 * (1 - smooth(.05, 1.6, edge))
    atlas = np.tile(np.uint8(np.clip(tile, 0, 255)), (6, 6))
    atlas = np.repeat(atlas[:, :, None], 3, axis=2)
    atlas[:256, :256] = np.uint8(np.clip(pixels, 0, 1) * 255 + .5)
    atlas[:256, 256:273] = 255
    atlas[256:273, :273] = 255
    # Unused space below the eye tile. Mirror the nasal scutes and nostrils
    # across the bridge using the same half-chart for both sides.
    row, col = np.mgrid[300:950, :256]
    across, height = (col - 16) / 196, (row - 600) / 300 + 8
    rim = height - .50 * across
    detail = rng.normal(0, 4, rim.shape)
    tone = 204 + detail + 1.07 * (atlas[300:950, :256, 0].astype(float) - 218) + 24 * (1 - smooth(0, .09, across))
    for level in (7.68, 8.00, 8.23, 8.42):
        line = rim - level + .014 * np.sin(across * 29)
        fade = 1 - smooth(.23, .53, across)
        tone += fade * (40 * np.exp(-((line - .026) / .035) ** 2)
                        - 85 * np.exp(-((line + .007) / .018) ** 2))
    slit = np.hypot((across - .315) / .104, (height - 8.05 - .65 * (across - .315)) / .053)
    tone += 43 * np.exp(-((slit - 1.23) / .25) ** 2)
    tone *= .09 + .91 * smooth(.56, 1.17, slit)
    atlas[300:950, :256] = np.uint8(np.clip(tone, 0, 255))[:, :, None]
    output = BytesIO()
    Image.fromarray(atlas).save(output, format="PNG")
    return output.getvalue()


def armor_uv(points):
    # Use the same chart for both sides and both stances. Oblique projection
    # lets the pattern wrap across the breast, flanks and upper wing surface.
    x, y, z = points.T
    side = np.abs(x)
    uv = np.column_stack((side - .95 * z, y + .38 * side + .27 * z))
    uv = (uv - uv.min(axis=0)) / np.ptp(uv, axis=0)
    return (np.array([288, 16]) + uv * [1232, 1504]) / 1536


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

# Segment on the source surface. Adjacent parts (notably the hind foot and
# tail and the horn and wing) can overlap in projection without sharing skin.
edges = np.concatenate((triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]))
edges = np.unique(np.concatenate((edges, edges[:, ::-1])), axis=0)
start, neighbor = edges.T
length = np.linalg.norm(original[start] - original[neighbor], axis=1)
graph = csr_matrix((length, (start, neighbor)), shape=(len(base), len(base)))
average = csr_matrix((1 / np.bincount(start)[start], (start, neighbor)), shape=graph.shape)


def patch(mask, landmark):
    """Pick just the continuous piece of a region containing the landmark."""
    ids = np.flatnonzero(mask)
    _, labels = connected_components(graph[ids][:, ids], directed=False)
    seed = np.argmin(np.linalg.norm(original[ids] - landmark, axis=1))
    result = np.zeros(len(mask), dtype=bool)
    result[ids[labels == labels[seed]]] = True
    return result


def surface_weight(inner, outer, steps=25):
    """Fade across the joint along the mesh, keeping the attached tips rigid."""
    near = dijkstra(graph, indices=np.flatnonzero(inner), min_only=True)
    far = dijkstra(graph, indices=np.flatnonzero(outer), min_only=True)
    influence = far / np.maximum(near + far, 1e-10)
    for _ in range(steps):
        influence = average @ influence
        influence[inner] = 1
        influence[outer] = 0
    return smooth(0, 1, influence)


# The source is in a turning pose. Align its spine before cutting the common
# sagittal plane. Use signed distances to the curve all the way into the hip.
spine = np.array([[.08, -.021], [0, -.003], [-.055, .011], [-.095, .026],
                  [-.119, .049], [-.132, .078], [-.133, .115], [-.133, .153],
                  [-.137, .197], [-.128, .238], [-.105, .271], [-.064, .309],
                  [-.037, .344], [-.022, .374], [-.01, .410]])
stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spine, axis=0), axis=1))]
path = CubicSpline(stations, spine, axis=0)
samples = np.linspace(0, stations[-1], 1024)
along = samples[cKDTree(path(samples)).query(original[:, :2])[1]]
tangent = path(along, 1)
tangent /= np.linalg.norm(tangent, axis=1)[:, None]
offset = original[:, :2] - path(along)
radius = offset[:, 0] * tangent[:, 1] - offset[:, 1] * tangent[:, 0]
run = along + np.sum(offset * tangent, axis=1) - stations[1]
tail_tip = (lateral > .105) & (up < -.087) & ((forward < -.094) | (lateral > .150))
tail_root = patch((forward < -.109) & (up < -.063) & (lateral > 0), (-.13, .07, -.128))
tail_weight = surface_weight(tail_tip | tail_root, (up > -.055) | ((forward > -.039) & (lateral < .14))
                             | ((forward > -.085) & (lateral > .048) & (lateral < .127))
                             | (lateral < -.018))
body = rotate(base, (0, -.003, 0), 0, 1, 14)
body[:, 1] += .003
tail = np.column_stack((-run, radius, up))
body = mix(body, tail, tail_weight)
body_pivot = (0, 0, -.081)
ground = rotate(body, body_pivot, 0, 2, -35)
# Flatten the tail's pitch progressively behind the pelvis.
tail_angle = np.radians(-35 * (1 - smooth(.080, .205, run)))
tail_ground = tail.copy()
pitch = np.radians(-35 * (1 - smooth(.080, .205, samples)))
rest_height = -.12
tail_ground[:, 0] = (-np.interp(run, samples, np.cumsum(np.cos(pitch)) * samples[1])
                     - (rest_height - body_pivot[2]) * np.sin(pitch[0])
                     - (up - rest_height) * np.sin(tail_angle))
tail_ground[:, 2] = (body_pivot[2] + (rest_height - body_pivot[2]) * np.cos(pitch[0])
                     - np.interp(run, samples, np.cumsum(np.sin(pitch)) * samples[1])
                     + (up - rest_height) * np.cos(tail_angle))
ground = mix(ground, tail_ground, tail_weight * smooth(.070, .105, run))

# Rotate the skull and horns together. Bend only at the neck, and close
# the lower jaw around its hinge without pulling the upper fangs with it.
horn_tips = patch((up > .026) & (forward > .065), (.11, .066, .069))
head_weight = surface_weight(((forward > .121) & (up > -.069)) | horn_tips,
                             (forward < .005) | (up < -.073) | (side > .100)
                             | ((forward < .053) & (lateral > .053)))
jaw_weight = surface_weight((up < -.030) & (forward > .122) & (side < .036) & (up > -.068),
                            (up > -.017) | (forward < .098) | (up < -.079) | (side > .048))
nose_sample = np.argmin(np.linalg.norm(original - (.174, .004, .003), axis=1))
scale = 43.8 / np.ptp(lateral)
muzzle = smooth(.130, .177, forward) * smooth(-.043, -.012, up)


def place_head(points, target, gape_angle):
    skull = mix(base, rotate(base, (.110, 0, -.020), 0, 2, gape_angle), jaw_weight)
    skull = rotate(skull, (0, 0, 0), 0, 1, -24)
    skull = rotate(skull, (0, 0, 0), 1, 2, -7)
    skull += np.array(target) - skull[nose_sample]
    skull[:, 1] -= .48 / scale * muzzle
    return mix(points, skull, head_weight)


# Distribute the turn over the back of the neck. A sudden rotation at
# the skull compresses the row of dorsal spines into each other.
thorax = rotate(body, body_pivot, 0, 2, -12)
ground = mix(ground, thorax, smooth(-.078, .053, forward) * (1 - tail_weight))
ground = place_head(ground, (.212, 0, -.05665), 16)
spread = place_head(body, (.187, 0, .002), 0)

wing = patch((lateral > .055) & (up > -.073), (-.1, .19, .05))
wing_weight = surface_weight(wing & ((side > .126) | (forward < -.091)),
                             (lateral < .045) | (up < -.080) | (forward > .066)
                             | ((forward > .004) & (up < -.018) & (side < .130)))
wing_pivot = (0, .072, -.032)
folded = rotate(base, body_pivot, 0, 2, -35)
folded = rotate(folded, wing_pivot, 1, 2, -19)
folded = rotate(folded, wing_pivot, 0, 1, 42)
folded = rotate(folded, wing_pivot, 1, 2, 4.1)
extended = rotate(base, wing_pivot, 0, 1, -5)
extended = rotate(extended, wing_pivot, 1, 2, 4.5)
ground = mix(ground, folded, wing_weight)
spread = mix(spread, extended, wing_weight)

# The positive half supplies both limbs after reflection. Use separate
# shoulder, elbow, wrist and paw transforms, preserving each paw's volume.
forearm = patch((forward > 0) & (lateral > 0) & (up < -.067), (.120, .048, -.11))
hind_paw = patch((up < -.155) & (lateral > .028) & (lateral < .13), (.02, .08, -.205))
front = surface_weight(forearm, (forward < -.025) | (up > -.007) | (up < -.159)
                       | (lateral < .012) | hind_paw)
rear = surface_weight(hind_paw, (up > -.075) | (lateral < .023) | (forward < -.093)
                      | (lateral > .132) | forearm)


def plant_leg(points, influence, joint, wrist, elbow, ankle, yaw, pitch, roll, lift=0, *, hind=False):
    joint, wrist = np.array(joint), np.array(wrist)
    elbow, ankle = np.array(elbow), np.array(ankle)
    axis = wrist - joint
    distance = (original - joint) @ axis / (axis @ axis)
    turn = Vector(axis).rotation_difference(Vector(ankle - elbow))
    lower = (base - joint) @ np.asarray(turn.to_matrix()).T + elbow
    lower += distance[:, None] * (ankle - elbow) * (1 - np.linalg.norm(axis) / np.linalg.norm(ankle - elbow))
    paw = rotate(base, wrist, 0, 1, yaw)
    paw = rotate(paw, wrist, 0, 2, pitch)
    paw = rotate(paw, wrist, 1, 2, roll)
    paw = rotate(paw, wrist, 0, 2, lift) + ankle - wrist
    if hind:
        attach = 1 - smooth(-.194, -.152, up)
    else:
        # Roll the wrist gradually along the forearm. Blending the two
        # positions alone would pinch the joint when the palm turns down.
        attach = smooth(.10, 1.10, distance)
        lower = rotate(lower, ankle, 1, 2, 82 * attach)
        paw = rotate(paw, ankle, 1, 2, -82 * (1 - attach))
    leg = mix(lower, paw, attach)
    return mix(points, leg, influence)


ground = plant_leg(ground, front, (.043, .078, -.073), (.090, .062, -.108),
                   (.039, .100, -.141), (.085, .108, -.210), 10, 30, 104, 10)
ground = plant_leg(ground, rear, (-.025, .071, -.128), (-.011, .085, -.181),
                   (-.086, .077, -.132), (-.128, .089, -.201), -14, 7, 0, hind=True)


def relax_joints(points):
    """Redistribute stretch around the joints while keeping scales rigid.

    Fit a rotation to each vertex's original edge fan, then solve for the
    closest surface with those rotated edges. Pin the face and distal limbs.
    """
    free = ((lateral > -.060) & (lateral < .160) & (forward < .116)
            & (up > -.191) & (head_weight < .999) & (wing_weight < .999)
            & ~((front > .99) & (forward > .096)))
    active = free | (average @ free.astype(float) > 0)
    subset = active[start]
    a, b = start[subset], neighbor[subset]
    rest = original[a] - original[b]
    weight = .003 / np.maximum(length[subset], .0008)
    lap = csr_matrix((-weight, (a, b)), shape=graph.shape)
    pin = .012
    lap.setdiag(-np.asarray(lap.sum(axis=1)).ravel() + pin)
    solve = splu(lap[free][:, free].tocsc()).solve
    boundary = points[free] * pin - lap[free][:, ~free] @ points[~free]
    count = len(a)
    gather = csr_matrix((weight, (a, np.arange(count))), shape=(len(base), count))
    result = points.copy()
    rotation = np.broadcast_to(np.eye(3), (len(base), 3, 3)).copy()
    for _ in range(5):
        current = result[a] - result[b]
        covariance = gather @ (current[:, :, None] * rest[:, None, :]).reshape(count, 9)
        for _ in range(3):
            covariance = .45 * covariance + .55 * (average @ covariance)
        u, _, vt = np.linalg.svd(covariance[active].reshape(-1, 3, 3))
        u[:, :, 2] *= np.sign(np.linalg.det(u @ vt))[:, None]
        rotation[active] = u @ vt
        target = np.einsum("ijk,ik->ij", (rotation[a] + rotation[b]) * .5, rest)
        result[free] = solve(boundary + (gather @ target)[free])
    return result


ground = relax_joints(ground)
spread = relax_joints(spread)
# Use a single lateral coordinate at the midline so the second pose cannot
# fold across the cut or create a paper-thin strip along the spine.
shared_width = (ground[:, 1] + spread[:, 1]) * .5
seam_fade = 1 - smooth(.005, .029, np.abs(shared_width))
for points in (ground, spread):
    points[:, 1] += seam_fade * (shared_width - points[:, 1])


# Level soles after skinning.
floor = -.23431
for weight in (front, rear):
    sole = ground[weight > .95, 2].min()
    ground[:, 2] += (floor - sole) * weight * (1 - smooth(sole + .010, sole + .063, ground[:, 2]))


def align(points):
    result = points[:, [1, 2, 0]].copy()
    result[:, 1] -= result[points[:, 1] >= 0, 1].min()
    return result * scale


def reflect_mesh(poses, attributes, faces):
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

    half_attributes = cut(attributes)
    # Clipping across small dorsal spines can leave detached slices.
    a, b, c = reflected_faces.T
    adjacency = csr_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, c])),
                           shape=(len(other) + (~seam).sum(),) * 2)
    _, labels = connected_components(adjacency, directed=False)
    main = labels == np.argmax(np.bincount(labels))
    faces = (np.cumsum(main) - 1)[reflected_faces[main[a]]]
    attributes = np.vstack((half_attributes, half_attributes[~seam]))
    return [reflect(pose)[main] for pose in poses], attributes[main], faces.astype("<u4")


def intersecting_vertices(points):
    """Mark both faces of each collision, ignoring shared vertex contacts."""
    surface = BVHTree.FromPolygons(points.tolist(), triangles.tolist(), all_triangles=True)
    pairs = np.asarray(surface.overlap(surface), dtype=int).reshape(-1, 2)
    pairs = pairs[pairs[:, 0] < pairs[:, 1]]
    adjacent = (triangles[pairs[:, 0], :, None] == triangles[pairs[:, 1], None, :]).any(axis=(1, 2))
    folded = np.zeros(len(points), dtype=bool)
    folded[triangles[pairs[~adjacent]]] = True
    return folded


def relax_folds(points):
    """Ease only intersecting folds, keeping their mirror partners in lockstep."""
    a, b, c = triangles.T
    edges = csr_matrix((np.ones(3 * len(a)), (triangles.ravel(), np.column_stack((b, c, a)).ravel())),
                       shape=(len(points), len(points)))
    degree = np.asarray(edges.sum(axis=1))
    # Reflection appends the opposite side in the same order after the seam.
    right = np.flatnonzero(points[:, 0] > 0)
    left = np.flatnonzero(points[:, 0] < 0)
    midline = points[:, 0] == 0
    for _ in range(4):
        folded = intersecting_vertices(points)
        if not folded.any():
            break
        folded[right] |= folded[left]
        folded[left] = folded[right]
        mean = (edges @ points) / degree
        points[folded] += .48 * (mean[folded] - points[folded])
        points[left] = points[right] * [-1, 1, 1]
        points[midline, 0] = 0


ground_position = align(ground)
spread_position = align(spread)
head_targets = [points[nose_sample].copy() for points in (ground_position, spread_position)]
for target in head_targets:
    target[0] = 0
attributes = np.column_stack((color, front, rear, wing_weight, head_weight))
(ground_position, spread_position), attributes, triangles = reflect_mesh(
    (ground_position, spread_position), attributes, triangles)
# Weld coincident vertices left by degenerate faces in the source.
_, first, inverse = np.unique(np.column_stack((ground_position, spread_position)).astype("<f4"),
                              axis=0, return_index=True, return_inverse=True)
order = np.argsort(first)
keep = first[order]
triangles = np.argsort(order)[inverse.ravel()[triangles]].astype("<u4")
ground_position, spread_position = ground_position[keep], spread_position[keep]
color, weights = attributes[keep, :3], attributes[keep, 3:]
# Keep the spacing of the raised neck plates when the head drops. Bend
# their shared base along the spine instead of compressing adjacent tips.
x, y, z = spread_position.T
crest = (smooth(-.8, 1.4, z) * (1 - smooth(3.2, 4.8, z))
         * smooth(8.3, 10.0, y) * (1 - smooth(2.2, 3.0, np.abs(x))))
neck = spread_position.copy()
neck[:, 1] += .60 - 2.357 * smooth(-.9, 3.7, z)
neck[:, 2] += 1.117 + .27 * (1 - smooth(-1, 3.7, z))
ground_position = mix(ground_position, neck, crest)


def reinforce_build(rest, raised, weights):
    """Shape the two stances from common anatomical regions in the grounded pose.

    All distances here are metres. Keep the skull rigid and fade the shoulders
    out along the wing spars so neither nose-to-tail length nor span changes.
    """
    arm, leg, wing, skull = weights.T
    x, y, z = rest.T
    side = np.abs(x)
    trunk = (1 - smooth(.50, .90, skull)) * (1 - smooth(5.5, 17, side))
    shoulder = smooth(-5.8, 1.6, z)
    limb = np.maximum(arm, leg)
    # Broad shoulder girdle, narrower flanks, then a heavy taper down the tail.
    breadth = (.37 + .15 * shoulder - .17 * (1 - smooth(-21, -10, z)))
    width = breadth * trunk
    # Place each foot beneath its shoulder. Add muscle around the wrist and
    # hock axes independently so the hands don't simply drift apart.
    wrist = arm * smooth(.55, 1.9, y) * (1 - smooth(2.8, 5.5, y))
    hock = leg * (1 - smooth(2.6, 5.5, y))
    width -= (.15 * arm + .06 * leg) * (1 - smooth(2.5, 6.6, y))
    # Fill the sternum under the throat and the abdomen between the legs.
    belly = ((1 - smooth(5.6, 9.1, y)) * (1 - smooth(2.2, 4.6, side))
             * (1 - limb) * smooth(-9, -2, z) * (1 - smooth(.18, .86, skull)))
    breast = smooth(-3, 2.7, z)
    depth = belly * (1.51 + .55 * breast)
    tail = (1 - smooth(-10, -4, z)) * (1 - smooth(.05, .9, wing))
    taper = tail * smooth(-22, -12, z) * .34
    grounded, reared = rest.copy(), raised.copy()
    for points, upright in ((grounded, False), (reared, True)):
        px, py, pz = points.T
        sign = np.sign(px)
        px *= 1 + width
        px += sign * (wrist * .74 * (side - 4.54) + hock * .48 * (side - 4.23))
        if upright:
            py -= .53 * depth * (1 - smooth(1.8, 3.5, side))
            pz += .74 * depth * (1 - smooth(1.8, 3.5, side))
            # Arms hang forward with the elbows bent in the reared pose.
            py += arm * ((py - 6.6) * .30 - .08)
            pz += arm * (pz - 1.75) * .32
            px += sign * arm * 1.03
            py += taper * py
            pz += leg * .23 * (pz + 1)
        else:
            py -= depth
            back = smooth(-9, -4, z) * (1 - smooth(.5, 3, z))
            py += .68 * smooth(5.5, 8, y) * (1 - smooth(8, 11.8, y)) * trunk * back
            py -= .39 * arm * smooth(1.1, 3, y) * (1 - smooth(4.4, 7, y))
            pz += .60 * depth * breast
            py += taper * (py - 7.15)
            # Thicken along the normal to the sloping forearm rather than
            # scaling its length. Ease the cross section into the palm.
            lower = 1 - smooth(2.2, 4.5, y)
            across = .76 * (y - 1.9) + .65 * (z - 3.3)
            py += arm * lower * (.15 + .93 * across) * smooth(0, 1.25, y)
            pz += arm * (lower * (.56 * across + .14 - .39 * smooth(3.3, 5.6, z))
                         + (1 - lower) * .51 * (z - 1.55))
            # Let the broad pads carry weight behind the claw tips.
            py *= 1 - .31 * arm * smooth(3.3, 5.5, z)
            pz -= .91 * arm * (1 - smooth(.7, 4.2, y))
            py += leg * .45 * smooth(0, 1.2, y) * (1 - smooth(1.3, 3.9, y))
            pz += leg * .38 * (z + 4.05)
            py += leg * .28 * (z + 5) * (1 - smooth(-5.6, -4, z)) * smooth(.1, 1.4, y)
            pz += leg * .77 * (1 - smooth(-6.4, -3.7, z)) * (1 - smooth(2, 5, y))
            ankle = leg * (1 - smooth(-5.8, -4.0, z)) * smooth(0, 1, y) * (1 - smooth(2.3, 3.8, y))
            py += .42 * (py - 1.92) * ankle
            py *= 1 - .53 * limb * (1 - smooth(0, .71, py))
    return grounded, reared


def foot_centers(points, influences):
    centers = []
    for weight in influences:
        soles = (weight > .95) & (points[:, 0] > 0) & (points[:, 1] < .27)
        centers.append(points[soles][:, [0, 2]].mean(axis=0))
    return np.vstack((centers, np.asarray(centers) * [-1, 1]))


ground_position, spread_position = reinforce_build(ground_position, spread_position, weights)


def clean_surface(faces, count):
    """Remove back-to-back slivers left by the scan and weld pinched edges."""
    for _ in range(8):
        faces = faces[(faces != np.roll(faces, 1, axis=1)).all(axis=1)]
        keys = np.sort(faces, axis=1)
        _, inv, multiplicity = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
        faces = faces[multiplicity[inv.ravel()] == 1]
        edges = np.sort(faces[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), axis=1)
        edges, uses = np.unique(edges, axis=0, return_counts=True)
        if np.all(uses == 2):
            break
        a, b = edges[uses > 2].T
        pinch = csr_matrix((np.ones(len(a)), (a, b)), shape=(count, count))
        _, label = connected_components(pinch, directed=False)
        representative = np.full(count, count)
        np.minimum.at(representative, label, np.arange(count))
        faces = representative[label[faces]]
    else:
        raise ValueError("Failed to close Valzenos surface")

    # At a pinched vertex the incident triangles can form multiple separate
    # fans. Connect corners across each oriented edge to separate the fans.
    center = faces.ravel().astype(np.int64)
    forward = np.roll(faces, -1, axis=1).ravel()
    backward = np.roll(faces, 1, axis=1).ravel()
    outgoing = np.argsort(center * count + forward)
    incoming = np.argsort(center * count + backward)
    links = csr_matrix((np.ones(len(center)), (outgoing, incoming)), shape=(len(center),) * 2)
    n, fan = connected_components(links, directed=False)
    vertex = np.empty(n, dtype=int)
    vertex[fan] = center
    # Keep both halves in the same order for subsequent symmetric sculpting.
    order = np.argsort(vertex, kind="stable")
    return vertex[order], np.argsort(order)[fan].reshape(-1, 3).astype("<u4")


keep, triangles = clean_surface(triangles, len(ground_position))
ground_position, spread_position = ground_position[keep], spread_position[keep]
weights, color = weights[keep], color[keep]
split = np.bincount(keep)[keep] > 1
for pose in (ground_position, spread_position):
    # Open the pinches into their respective fans without disturbing the rim.
    for i in np.flatnonzero(split):
        adjacent = triangles[(triangles == i).any(axis=1)]
        pose[i] = .55 * pose[i] + .45 * pose[adjacent[adjacent != i]].mean(axis=0)


def tuck_wings(points, wing):
    """Fold each wing about the shoulder and wrist in mirrored local coordinates."""
    x, y, z = points.T
    span = np.abs(x)
    arm = np.column_stack((span, y, z))
    skin = smooth(.001, .09, wing)
    hinge = skin * smooth(2.5, 10.3, span)

    # Lift the wrist above the scapula and sweep the leading edge aft.
    shoulder = (5, 13.7, 0)
    arm = rotate(arm, shoulder, 0, 1, 55 * hinge)
    arm = rotate(arm, shoulder, 0, 2, -12 * hinge)
    arm = rotate(arm, shoulder, 1, 2, -24 * hinge)

    # Roll the flight fingers under the wrist. Let the membrane drape down
    # the flank before turning the tips in towards the tail.
    curl = smooth(7, 19, -arm[:, 2]) * hinge
    arm = rotate(arm, (4, 14.4, 0), 0, 1, -22 * curl)
    radius = np.hypot(arm[:, 1] - 12, arm[:, 2] - 1)
    settle = smooth(1, 6, radius) * smooth(2.5, 6.5, span) * skin
    arm = rotate(arm, (0, 12, 7), 1, 2, -13 * settle)
    tip = smooth(8, 15, -arm[:, 2]) * hinge
    arm = rotate(arm, (5, 0, -3), 0, 2, -14 * tip)
    arm[:, 0] *= np.sign(x)
    return np.where((hinge > 0)[:, None], arm, points)


def regrown_armor(rest, spread, colors, weights):
    """Carve a paired crown and echo its banded regrowth on the breast and wings."""
    x, y, z = rest.T
    u = np.abs(x)
    _, _, wing, skull = weights.T
    local = np.column_stack((u, y, z))
    weather = noise(local, 3.2)
    fleck = noise(local, 13)
    # Keep the eye socket and jaw outside the bend. Turn the thick transverse
    # horns into forward-facing blades, with a staggered edge at the roots.
    horn = (smooth(6.45, 7.16, z) * smooth(7.94, 8.38, y)
            * smooth(.91, 1.82, u) * smooth(.42, .84, skull))
    rise = smooth(1.38, 3.85, u)
    tip = np.maximum(0, y - 10.24)
    arc = y - 9.10 - .18 * (u - 2) - .22 * np.maximum(u - 2.85, 0)**2
    upper = smooth(.25, .98, arc)
    ridge = np.exp(-((u - 1.85) / .39)**2) + .66 * np.exp(-((u - 2.78) / .31)**2)
    dy = 1.12 * rise + .91 * ridge * upper
    dx = -.27 * (u - 1.1) - .51 * np.maximum(0, y + dy - 11.35)
    dz = .75 * rise + .46 * tip + .12 * upper
    delta = np.column_stack((np.sign(x) * dx, dy, dz)) * horn[:, None]
    # Pitch the same relief with the skull during the reared pose.
    closed = rest + delta
    opened = spread + rotate(delta, (0, 0, 0), 1, 2, -20)
    # Dark keratin with polished bone along the cutting edge and older
    # layers visible in the recesses. Both sides use the same growth field.
    course = arc + .08 * weather + .03 * fleck
    seam = np.minimum(abs(course - .10), abs(course + .38))
    keratin = np.array([.115, .103, .112]) + (.038 * weather + .016 * fleck)[:, None]
    worn = np.array([.63, .513, .361]) + (.09 * weather + .046 * fleck)[:, None]
    wear = np.maximum(smooth(.57, 1.02, course), smooth(.16, 1.14, tip))
    strata = (1 - smooth(.02, .165, seam)) * (.32 + .18 * weather)
    keratin = mix(keratin, worn, np.maximum(wear, strata))
    colors = mix(colors, keratin, horn)

    # Raised bone on the outer margins of overlapping armor plates.
    relief = plate_relief(rest, normals(rest), 8)
    edge = smooth(.025, .152, relief)
    mantle = (1 - smooth(.003, .12, wing)) * (1 - smooth(.21, .72, skull)) * smooth(1.5, 3.5, y)
    chest = smooth(.8, 4.8, z) * (1 - smooth(4.1, 6.2, u))
    stripe = y - .52 * u + .13 * weather
    lip = 1 - smooth(.06, .33, np.abs((stripe + .65) % 1.06 - .53))
    dark = colors * np.array([.57, .60, .66])
    bone = np.array([.54, .444, .333]) + (.094 * weather + .047 * fleck)[:, None]
    polish = edge * (.60 + .28 * chest) + .26 * chest * lip
    plates = mix(dark, bone, np.minimum(1, polish))
    colors = mix(colors, plates, mantle)

    # Finger-shaped dark bars radiate through the red membrane. Sample
    # in open-wing space so the markings travel with the folding skin.
    span, height, depth = spread.T
    span = np.abs(span)
    red = smooth(.018, .116, colors[:, 0] - colors[:, 1]) * smooth(.4, .85, wing)
    fan = np.arctan2(18.6 - height, span - 9.4)
    vein = np.abs(np.sin(10.3 * fan + .31 * weather + .11 * fleck))
    rim = smooth(5.6, 7.6, -depth + .23 * weather)
    rib = 1 - smooth(.15, .60, vein)
    blood = colors * np.array([1.4, .92, .78])
    ink = np.array([.064, .048, .062]) + .029 * weather[:, None]
    pattern = mix(blood, ink, np.maximum(.94 * rim, .90 * rib))
    colors = mix(colors, pattern, red)
    return closed, opened, colors


def lamellar_shell(rest, spread, colors, weights):
    """Replace individual quills with overlapping, wide, load-bearing scutes."""
    arm, leg, wing, _ = weights.T
    x, y, z = rest.T
    span, height, depth = spread.T
    span = abs(span)
    # Use the leading edge in the open pose, clear of the thin flight skin.
    spar = (smooth(.14, .75, wing) * smooth(11, 14, height)
            * smooth(-1.75, -.46, depth + .30 * (span - 12))
            * (1 - smooth(13.7, 15.8, span)))
    back = smooth(6.25, 8.7, y) * (1 - smooth(5.5, 6.45, z))
    tail = 1 - smooth(-10.4, -7.6, z)
    limb = smooth(.06, .41, arm + leg) * smooth(1.78, 2.68, y)
    body = np.maximum.reduce((limb, back, tail)) * (1 - smooth(.01, .24, wing))
    body *= 1 - smooth(5.6, 6.46, z)
    # Relax along the connected skin, keeping the claws, skull and wing tips fixed.
    a, b, c = triangles.T
    ring = csr_matrix((np.ones(triangles.size),
                       (triangles.ravel(), np.column_stack((b, c, a)).ravel())),
                      shape=(len(rest), len(rest)))
    ring = ring.multiply(1 / np.asarray(ring.sum(axis=1))).tocsr()

    def diffuse(values, passes):
        for _ in range(passes):
            values = ring @ values
        return values

    coverage = np.maximum(body, spar)
    mask = np.minimum(coverage, diffuse(coverage, 9) * 1.1)

    def sculpt():
        # Reduce spikes into a continuous base before laying out the plates.
        def base(pose):
            points = pose.copy()
            for _ in range(58):
                points += (ring @ points - points) * mask[:, None]
            return points

        closed, opened = base(rest), base(spread)
        sx, sy, sz = closed.T
        width = abs(sx)
        local = np.column_stack((width, sy, sz))
        grain = noise(local, 2.4)
        chip = noise(local, 10.5)
        # Swept chevrons over the spine turn into overlapping cuffs on the legs.
        flank = smooth(.06, .47, arm + leg)
        dorsal = (-sz + .61 * width - .35 * sy + .47 * tail * (6 - sy)) / 2.15
        cuff = (-sy + .30 * sz - .42 * width) / 1.68
        rows = dorsal + flank * (cuff - dorsal)
        rows = np.where(wing > .35, (span + .58 * depth) / 1.65, rows)
        # Stagger the side plates at each joint and score the exposed rims.
        cross = np.where(wing > .35, depth, width + flank * (sz - width))
        ridge = np.cos(3.6 * cross + .55 * np.sin(2.4 * rows) + .22 * grain)
        groove = smooth(.68, 1, ridge)
        phase = (rows + .078 * ridge + .085 * grain + .014 * chip) % 1
        lip = smooth(.04, .70, phase) * (1 - smooth(.74, .995, phase))
        trim = smooth(.51, .76, phase) * (1 - smooth(.79, .95, phase))
        seam = 1 - smooth(.015, .24, np.minimum(phase, 1 - phase))
        emboss = (.21 + .48 * lip + .068 * grain + .024 * chip) * mask
        emboss *= 1 - .26 * groove
        emboss *= smooth(.4, 1.7, opened[:, 1])
        emboss *= 1 - .77 * smooth(.6, 1., flank) * (1 - smooth(3.1, 5., width))
        emboss *= .40 + .60 * smooth(.25, .77, mask)
        emboss *= 1 - .78 * smooth(.05, .6, wing)

        def raise_plates(pose):
            normal = diffuse(normals(pose), 28)
            normal[:, 0] *= smooth(.03, .78, abs(pose[:, 0]))
            points = pose + normal * emboss[:, None]
            points += (ring @ points - points) * (.56 * mask[:, None])
            points[:, 0] = np.sign(x) * np.maximum(np.sign(x) * points[:, 0], np.minimum(abs(x), .0004))
            points[x < 0] = points[x > 0] * [-1, 1, 1]
            return points

        iron = np.array([.219, .221, .24]) + (.10 * grain + .035 * chip + .093 * lip)[:, None]
        bone = np.array([.528, .46, .385]) + (.13 * grain + .064 * chip)[:, None]
        shell = mix(iron, bone, trim * (.74 + .25 * grain))
        shell *= (1 - .65 * seam - .26 * groove)[:, None]
        return raise_plates(closed), raise_plates(opened), mix(colors, shell, coverage)

    # Give both poses the same clearance under the shoulders and wing roots.
    # Where a new plate intersects skin, taper the sculpt over its neighbours
    # and rebuild from the original mesh, never from a deformed previous pass.
    for _ in range(6):
        closed, opened, shell = sculpt()
        hit = intersecting_vertices(closed) | intersecting_vertices(opened)
        if not hit.any():
            return closed, opened, shell
        hit[x > 0] |= hit[x < 0]
        hit[x < 0] = hit[x > 0]
        reduction = hit.astype(float)
        for _ in range(10):
            reduction = np.maximum(reduction, np.minimum(1, 1.7 * (ring @ reduction)))
        mask *= 1 - .80 * reduction
    raise ValueError("Valzenos armor intersects the body")


def sovereign_stance(rest, spread, colors, weights, targets):
    """Lift the sternum, extend the limbs and carry the wings above the crown."""
    x, y, z = rest.T
    u = abs(x)
    arm, leg, wing, skull = weights.T
    closed, opened = rest.copy(), spread.copy()
    # Maintain rigid skull, jaw, horn and paw proportions. Grow the silhouette
    # from the spine, leaving a lean waist between the pelvis and breastplate.
    waist = smooth(-11, -4.5, z) * (1 - smooth(-2, 3, z)) * (1 - smooth(7.5, 9.5, y))
    bracer = arm * smooth(1.92, 3.75, y) * (1 - smooth(5.3, 8.4, y))
    for i, pose in enumerate((closed, opened)):
        px, py, pz = pose.copy().T
        side = np.sign(px)
        lift = (2.6, 3.15)[i]
        rise = (.69 + .31 * smooth(-.5, 5.3, pz)) * smooth(.45, 6.0, py)
        rise *= 1 - .60 * (1 - smooth(-12, -1, pz)) * (1 - smooth(6, 11, py))
        if not i:
            rise = np.maximum(rise, .69 * smooth(.18, .93, wing))
        pose[:, 1] += lift * rise
        pose[:, 1] += 1.20 * waist * (1 - smooth(3.2, 9, y)) * smooth(.4, 3.3, y) * (1 - leg) * (1 - wing)
        targets[i][1] += lift
        # Taper the heavy cuff below the shoulder to show a distinct elbow.
        pose[:, 0] -= side * bracer * .31 * (abs(px) - 5.1)
        pose[:, 2] -= bracer * .24 * (pz - 1.6)
        pose[:, 0] -= side * .57 * waist * smooth(1, 4.4, abs(px)) * (1 - wing)
        # Keep the planted knuckles apart. On display, fan the unloaded
        # forelimbs out from the chest and bring the claws forward.
        if i:
            # Rotate from the shoulder socket, then pronate at the wrist.
            # A rigid paw avoids spreading the fingers through the chest.
            sweep = smooth(.03, .94, arm)
            wrist = sweep * smooth(1.5, 4.45, pz)
            pose[:, 1] -= 1.62 * sweep
            pose[:, 2] += .68 * sweep
            pose[:] = rotate(pose, (side * 5.65, 6.0, 4.4), 0, 1, -35 * side * wrist)
            pose[:] = rotate(pose, (side * 5.65, 6.0, 4.4), 0, 2, 32 * side * wrist)
            pose[:] = rotate(pose, (side * 4.15, 11.25, 1.5), 0, 1, 19 * side * sweep)
            pose[:, 1] += .395 * np.maximum(0, abs(px) - 6.55) * smooth(8, 12.5, py)
        else:
            pose[:, 0] += side * .58 * arm * (1 - smooth(1.7, 6.8, y))
            pose[:, 2] += .63 * arm * (1 - smooth(1.7, 6.8, y))
            # Sweep the folded tips away from the flanks like a hanging mantle.
            yaw = smooth(.08, .78, wing) * smooth(1.8, 5.15, abs(px))
            yaw *= 1 - smooth(-3.8, 1.1, pz)
            pose[:] = rotate(pose, (4.8 * side, 0, 1), 0, 2, side * 17 * yaw)
    # Obsidian enamel in the hollows, burnished edges and dark carmine
    # markings on the outer shoulder. Keep the ivory and amber exposed.
    local = np.column_stack((u, y, z))
    grain = noise(local, 3.7)
    fleck = noise(local, 12)
    mantle = smooth(.7, 2.95, y) * (1 - smooth(5.7, 6.5, z))
    mantle *= (1 - smooth(.02, .68, skull)) * (1 - smooth(.012, .27, wing))
    mantle *= 1 - smooth(9, 11.7, y)
    relief = plate_relief(rest, normals(rest), 9)
    edge = smooth(.042, .145, relief)
    metal = colors * [.48, .55, .68]
    metal += ((.06 * grain + .04 * fleck) * smooth(.07, .28, colors[:, 0]))[:, None]
    brass = np.array([.73, .53, .31]) + (.116 * grain + .081 * fleck)[:, None]
    outer = smooth(3.5, 5.6, u) * smooth(-1.6, 2.1, z)
    cut = abs(y + .23 * u - .26 * z - 5.2 + .1 * grain)
    sash = outer * (1 - smooth(.33, .78, cut))
    red = np.array([.49, .056, .045]) + (.075 * grain + .05 * fleck)[:, None]
    metal = mix(metal, red, sash)
    rim = np.maximum(edge, outer * (1 - smooth(.04, .23, abs(cut - .62))))
    metal = mix(metal, brass, rim * .82)
    colors = mix(colors, metal, mantle)
    horn = smooth(6.5, 7.4, z) * smooth(8.65, 10.65, y) * smooth(.4, .85, skull)
    colors = mix(colors, colors * [1.31, 1.16, .93], horn)
    return closed, opened, colors


def wing_area(points, faces):
    a, b, c = points[faces].transpose(1, 0, 2)
    return .5 * np.linalg.norm(np.cross(b - a, c - a), axis=1).sum()


def balance_stances(rest, raised, weights, colors, lift):
    """Support the torso over the pads and articulate both sets of limbs."""
    grounded, reared = rest.copy(), raised.copy()
    x, y, z = rest.T
    u, side = np.abs(x), np.sign(x)
    arm, leg, wing, skull = weights.T

    # Give the forearm a continuous load path from elbow through carpus
    # into the palm. Roll the long talons forward around the knuckles.
    wrist = arm * (1 - smooth(2.3, 4.6, y)) * (1 - smooth(3.2, 4.55, z))
    palm = arm * (1 - smooth(1.3, 2.8, y))
    grounded[:, 2] += wrist * (.38 * (z - 2.32) + .12)
    grounded[:, 2] += palm * smooth(3.7, 5.2, z) * (1.02 - .48 * y)
    grounded[:, 0] -= side * palm * (.33 + .12 * (u - 6.2))
    # Flex the raised outer digit into the line of the other toes.
    knuckle = smooth(5.04, 6.06, z) * smooth(1.05, 1.6, y)
    grounded[:, 2] -= palm * knuckle * .34
    grounded[:, 1] -= palm * knuckle * .30
    # Fill the inner curve at the wrist without broadening the toes.
    grounded[:, 2] -= .46 * wrist * smooth(.40, 1.2, y)
    grounded[:, 0] += .24 * side * wrist * np.tanh(u - 6.2)
    grounded[:, 1] -= .18 * wrist * smooth(1.35, 2.7, y)

    # Broaden the hock around its sloping axis. Keep the heel under the
    # haunch and leave the distinct rows of scales along the shin intact.
    hock = leg * (1 - smooth(-4.35, -3.1, z)) * smooth(.55, 1.62, y) * (1 - smooth(2.35, 4.4, y))
    hind = leg * (1 - smooth(2, 5.8, y))
    grounded[:, 2] += hock * (.67 * np.tanh((z + 5.21 - .40 * (y - 2)) * 1.45) + .16)
    grounded[:, 0] -= side * (.71 * hind + .26 * hock)
    grounded[:, 2] += hind * (.48 * smooth(-3.2, -1.48, z) - .32)

    # Compress only the sole. A small positive slope keeps individual
    # triangles distinct even at floor level.
    def plant(height, pressure):
        return .06 * height + .94 * np.maximum(0, height - pressure)
    outer = smooth(5.4, 7.4, u) * (1 - smooth(4.3, 5.66, z))
    pressure = arm * (.30 + .54 * outer) + leg * (.12 + .14 * smooth(-3.2, -2, z))
    grounded[:, 1] = plant(grounded[:, 1], pressure * (1 - smooth(.84, 2.05, y)))

    # The airborne hands are unloaded. Cup their fingers down and inwards
    # while retaining the thickness of the palm in profile.
    _, ry, rz = raised.T
    fingers = arm * smooth(2.65, 4.65, rz)
    hand = grounded.copy()
    hand[:, 0] = np.abs(hand[:, 0])
    hand[:, 1] = 1 + (y - 1) * 1.26 - .30 * palm * knuckle
    wrist_center = np.array([6.1, 1, 3.65])
    hand = rotate(hand, wrist_center, 0, 1, -70)
    hand = rotate(hand, wrist_center, 1, 2, 31)
    hand -= wrist_center
    hand[:, 0] -= .40 * np.maximum(0, hand[:, 2])
    hand += [6.41, 4.36, 4.04]
    hand[:, 0] *= side
    reared = mix(reared, hand, fingers)
    reared[:, 0] -= side * leg * 1.08 * (1 - smooth(.60, 3.64, ry))
    reared[:, 2] += leg * .41 * np.tanh(rz + 1.63) * smooth(.48, 1.4, ry)
    reared[:, 1] = plant(ry, leg * .22 * (1 - smooth(.55, 1.4, ry)))

    # Extend through the hips in the display stance. Carry the head as a
    # rigid unit with the chest rather than stretching its facial features.
    rise = smooth(-5.9, 2.1, z) * smooth(.35, 4.6, ry) * (1 - wing)
    rise = np.maximum(rise, np.maximum(arm, skull))
    reared[:, 1] += lift * rise


    # Layer shallow, overlapping plates over the transition between
    # breastbone and shoulder. Use rest-space coordinates for both poses.
    collar = (smooth(3.7, 5.28, z) * (1 - smooth(5.91, 6.43, z))
              * smooth(4.36, 5.16, y) * (1 - smooth(6.74, 7.82, y))
              * smooth(.5, 1.61, u) * (1 - smooth(3.54, 4.46, u)))
    line = y - .38 * u + .13 * np.cos(3.5 * u) + .08 * np.sin(5 * z)
    plates = np.cos(7.2 * line) * .5 + .5
    lip = collar * (.27 * plates ** 2 - .10)
    for points in (grounded, reared):
        points[:, 2] += lip
        points[:, 1] -= .33 * lip
    steel = np.array([.19, .207, .24]) * (.51 + .87 * plates[:, None])
    colors = mix(colors, steel, .85 * collar)

    # Round out the lower pelvis and ease the high tail root into a
    # counterbalancing, low-slung tail. Keep its full nose-to-tip reach.
    rump = (smooth(-13.5, -7.6, z) * (1 - smooth(-5.3, -.35, z))
            * (1 - wing) * (1 - leg) * (1 - smooth(2.3, 5.6, u)))
    grounded[:, 1] -= rump * (1.26 - .65 * smooth(6.5, 10.5, y))
    grounded[:, 1] -= (1 - smooth(-17.5, -6.0, z)) * 2.0 * (1 - wing)
    reared[:, 1] -= .45 * rump * smooth(1.3, 3.6, ry)
    for points in (grounded, reared):
        points[:, 0] *= 1 + .19 * rump

    # Set the shoulder angle before folding the wings. Hinge about
    # the root, leaving a continuous sweep from shoulder to wingtip.
    fold = wing * smooth(2.2, 10.7, u)
    folded = rotate(grounded, (0, 11.8, .4), 1, 2, -10 * fold)
    folded[:, 0] -= side * fold * .94
    folded[:, 1] += fold * (3.21 - .38 * np.maximum(0, u - 12))
    folded[:, 2] -= fold * 1.71
    grounded = folded

    # Distinguish the bony leading edge from the dark membrane on both
    # sides. The crest spines project above the membrane at the elbow.
    ridge = smooth(12.86, 14.04, y) * smooth(-6.7, -1.5, z)
    spar = wing * np.maximum(ridge, smooth(-.5, 1.5, z))
    iron = np.array([.185, .196, .216]) * (1 + .25 * noise(rest * [0, 1, 1], 2.7))[:, None]
    colors = mix(colors, iron, spar * smooth(.035, .12, colors[:, 0] - colors[:, 2]))

    # Narrow the ends of the horns into swept points without moving the
    # sockets, muzzle or lower jaw.
    horn = skull * smooth(2.2, 3.52, u) * smooth(5.53, 6.51, z) * smooth(8.6, 10.4, y)
    tip = smooth(9.25, 11.2, y) * horn
    for points in (grounded, reared):
        points[:, 0] -= side * tip * (.77 * (u - 4.48) + .18)
        points[:, 1] += .44 * tip
        points[:, 2] += tip * (1.71 - .67 * (z - 7.3))
    # Soften the paper-thin ridges along the inside of the horn tips,
    # the little spur on the central knuckle and the constricted wrist.
    soften = .54 * tip + arm * (.58 * knuckle + .28 * wrist * smooth(.24, .72, y))
    selected = np.flatnonzero(soften > .01)
    adjacency = csr_matrix((np.ones(triangles.size),
                            (triangles.ravel(), np.roll(triangles, -1, axis=1).ravel())),
                           shape=(len(rest), len(rest)))[selected]
    degree = np.asarray(adjacency.sum(axis=1))
    for points in (grounded, reared):
        for _ in range(6):
            points[selected] += soften[selected, None] * ((adjacency @ points) / degree - points[selected])
    return grounded, reared, colors


chest_lift = 1.66
ground_position, spread_position, color = balance_stances(
    ground_position, spread_position, weights, color, chest_lift)
head_targets[1][1] += chest_lift

relax_folds(ground_position)
relax_folds(spread_position)
ground_normal = normals(ground_position)
spread_normal = normals(spread_position)


def plate_relief(points, normal, steps):
    """Signed height above the locally smoothed armor surface."""
    a, b, c = triangles.T
    neighbors = csr_matrix((np.ones(3 * len(a)), (triangles.ravel(), np.column_stack((b, c, a)).ravel())),
                           shape=(len(points), len(points)))
    degree = np.asarray(neighbors.sum(axis=1))
    smoothed = points.copy()
    for _ in range(steps):
        smoothed = (neighbors @ smoothed) / degree
    return np.sum((points - smoothed) * normal, axis=1)


def weather_plates(points, normal, colors, weights):
    """Darken recessed seams and pick out exposed edges of bone and iron."""
    relief = plate_relief(points, normal, 10)
    edge = smooth(.012, .126, relief)
    groove = smooth(.012, .10, -relief)
    x, y, z = points.T
    arm, leg, _, skull = weights.T
    iron = 1 - smooth(.02, .125, colors[:, 0] - colors[:, 2])
    # Preserve the amber eyes, teeth, scars and warm red membrane.
    metal = colors * np.array([.82, .875, .94])
    metal *= (1 - groove * .51)[:, None]
    metal += edge[:, None] * np.array([.157, .157, .16])
    colors = mix(colors, metal, iron)
    # Paler tips on the keratin of the horns and hooked claws.
    keratin = (smooth(3.0, 4.75, np.abs(x)) * smooth(8.5, 10, y) * smooth(.84, .99, skull))
    claw = arm * smooth(5.32, 6.34, z) + leg * smooth(-3.04, -1.86, z) * (1 - smooth(.88, 1.58, y))
    return mix(colors, np.array([.39, .342, .286]) + edge[:, None] * .22, .62 * np.maximum(keratin, claw))


color = weather_plates(ground_position, ground_normal, color, weights) * 1.14

# Project the same iris into both mirrored sockets. Use one ray and reflect
# the local lateral coordinate so color, pupil, and eyelid shading all match.
posed_surface = BVHTree.FromPolygons(ground_position.tolist(), triangles.tolist(), all_triangles=True)
center, normal, _, _ = posed_surface.ray_cast(
    Vector((1.16, head_targets[0][1] + .341, ground_position[:, 2].max() + 1)), Vector((0, 0, -1)))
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

uv = armor_uv(ground_position)
sx, sy, sz = ground_position.T
nose_faces = np.all((sz > 9.27)[triangles] & (sy < 8.62)[triangles], axis=1)
nose_uv = np.column_stack((16 + 196 * np.abs(sx), 600 + 300 * (sy - 8))) / 1536
# Pin the existing UV layout and vertex normals outside the sculpt.
rest, opened = ground_position, spread_position
ground_position, spread_position, color = sculpt_face(rest, opened, color)
# Fold after mapping so both poses share the same wing UVs and colors.
ground_position = tuck_wings(ground_position, weights[:, 2])
relax_folds(ground_position)
relax_folds(spread_position)

# Narrow the body after posing so the wrist pivots, wing tips and UVs stay
# in their original locations. Blend only across the shoulder attachment.
body_width = .90
width = body_width + (1 - body_width) * smooth(0, .05, weights[:, 2])
for pose in (ground_position, spread_position):
    pose[:, 0] *= width
    relax_folds(pose)

ground_position, spread_position, color = regrown_armor(
    ground_position, spread_position, color, weights)
relax_folds(ground_position)
relax_folds(spread_position)

ground_position, spread_position, color = lamellar_shell(
    ground_position, spread_position, color, weights)

ground_position, spread_position, color = sovereign_stance(
    ground_position, spread_position, color, weights, head_targets)
relax_folds(ground_position)
relax_folds(spread_position)

ground_contacts = foot_centers(ground_position, weights[:, :2].T)
spread_contacts = foot_centers(spread_position, [weights[:, 1]])

# Compare the same triangles in both poses. The projected span should
# decrease when folded, but the actual skin area must remain comparable.
wing_faces = triangles[(weights[triangles, 2] > .05).all(axis=1)]
area_ratio = wing_area(ground_position, wing_faces) / wing_area(spread_position, wing_faces)
if not .95 <= area_ratio <= 1.05:
    raise ValueError(f"Folded/open wing surface ratio {area_ratio:.3f} outside tolerance")

for pose, original_pose, normal_buffer in ((ground_position, rest, ground_normal),
                                           (spread_position, opened, spread_normal)):
    changed = np.any(pose != original_pose, axis=1)
    normal_buffer[changed] = normals(pose)[changed]

linear = np.clip(color, 0, 1) ** 2.2
rgba = np.column_stack((linear, np.ones(len(linear))))
rgba = np.rint(rgba * 65535).astype("<u2")

# Each chart shares all vertices except its border with the body.
export_triangles = triangles.copy()
eye_texcoords = np.clip(eye_texcoords, 0, 1) / 6
export_vertices = np.arange(len(ground_position))
for faces, coords in ((eye_faces, eye_texcoords), (nose_faces, nose_uv)):
    chart_vertices = np.unique(triangles[faces])
    seam = np.intersect1d(chart_vertices, triangles[~faces])
    interior = np.setdiff1d(chart_vertices, seam)
    uv[interior] = coords[interior]
    remap = np.arange(len(ground_position))
    remap[seam] = len(export_vertices) + np.arange(len(seam))
    export_triangles[faces] = remap[triangles[faces]]
    export_vertices = np.concatenate((export_vertices, seam))
    uv = np.concatenate((uv, coords[seam]))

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
atlas_image = len(views)
image_bytes = bake_texture()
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
            "groundContacts": ground_contacts.tolist(),
            "spreadContacts": spread_contacts.tolist(),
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
                                 "metallicFactor": .045, "roughnessFactor": .68},
    }],
    "textures": [{"source": 0, "sampler": 0}],
    "images": [{"bufferView": atlas_image, "mimeType": "image/png"}],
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
