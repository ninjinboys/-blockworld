"""Shape Valzenos's bone, skin and regrowth on the two authored poses."""

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import PchipInterpolator
from scipy.sparse import csr_matrix


SHELL_SIDES = 30


def smooth(low, high, values):
    t = np.clip((values - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def unit(vector):
    return vector / max(np.linalg.norm(vector), 1e-12)


def sculpt_body(poses, faces, donor):
    f, l, u = donor.T
    horn = (smooth(.012, .037, u) * smooth(.013, .034, l)
            * smooth(.061, .082, f) * (1 - smooth(.076, .108, l)))
    front_spar = np.interp(l, [.090, .15, .235, .31, .40, .50],
                          [.045, .024, -.004, -.026, -.059, -.103])
    spars = (smooth(.084, .142, l) * smooth(.007, .070, u)
             * smooth(-.050, -.017, f - front_spar))
    shoulders = (smooth(.043, .074, l) * (1 - smooth(.121, .171, l))
                 * smooth(-.141, -.112, u) * (1 - smooth(-.025, .006, u))
                 * smooth(-.063, -.010, f) * (1 - smooth(.059, .093, f)))
    tail = smooth(.178, .235, l) * (1 - smooth(-.136, -.100, u))
    spine = (1 - smooth(.035, .063, l)) * smooth(-.075, -.035, u) * (1 - smooth(.070, .105, f))
    soften = np.maximum.reduce((spars * .81, shoulders * .70, tail * .89, spine * .64, horn * .55))

    edges = np.concatenate((faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]))
    edges = np.unique(np.concatenate((edges, edges[:, ::-1])), axis=0)
    a, b = edges.T
    degree = np.maximum(1, np.bincount(a, minlength=len(donor)))
    nearby = csr_matrix((1 / degree[a], (a, b)), shape=(len(donor), len(donor)))

    for idx, pose in enumerate(poses):
        sign = np.sign(pose[:, 1])
        root = np.column_stack((np.full(len(pose), .139 if idx == 0 else .135),
                                sign * .032,
                                np.full(len(pose), -.006 if idx == 0 else .030)))
        compact = root + (pose - root) * np.array([.63, .34, .28])
        pose += (compact - pose) * horn[:, None]
        for _ in range(48):
            pose += (nearby @ pose - pose) * soften[:, None] * .66

        # Lower the high shoulder arch and lengthen the trailing chord near the tips.
        fan = smooth(.074, .173, l) * smooth(-.078, -.015, u)
        arch = smooth(.105, .215, l) * (1 - smooth(.286, .425, l))
        pose[:, 2] -= fan * arch * (.040 if idx == 0 else .053)
        rear = 1 - smooth(-.114, -.046, f)
        pose[:, 0] -= fan * rear * (.008 + .033 * smooth(.176, .388, l))

    return horn, spars


def shell_grid():
    """A tapered cap with perimeter vertices sunk into the skin."""
    sides = SHELL_SIDES
    rings = [.19, .38, .58, .76, .90, 1.]
    angle = np.arange(sides) * (2 * np.pi / sides)
    angle = np.r_[0, np.tile(angle, len(rings))]
    radius = np.r_[0, np.repeat(rings, sides)]
    faces = [(0, 1 + i, 1 + (i + 1) % sides) for i in range(sides)]
    for ring in range(len(rings) - 1):
        for i in range(sides):
            a = 1 + ring * sides + i
            b = 1 + ring * sides + (i + 1) % sides
            faces.extend([(a, a + sides, b + sides), (a, b + sides, b)])
    return angle, radius, np.array(faces, dtype="<u4")


def add_sculpt(poses, faces, color, donor, membrane):
    """Append the paired horns and fitted laminar armor to both poses."""
    horns, spars = sculpt_body(poses, faces, donor)
    f, l, u = donor.T
    ground, spread = poses
    hand = np.sign(ground[:, 1])
    color += np.array([.018, .023, .033]) * horns[:, None]
    color += (np.array([.18, .195, .220]) - color) * (spars * .70)[:, None]
    color -= np.array([.045, .006, .008]) * membrane[:, None] * .54
    # Follow the load-bearing folds along the wing's longest ribs.
    veins = np.zeros(len(color))
    for end, bend in ((.37, .026), (.46, -.022), (.42, -.085)):
        t = np.clip((l - .11) / (end - .11), 0, 1)
        rib = .015 + (bend - .015) * t - .060 * np.sin(t * np.pi * .87)
        veins = np.maximum(veins, (1 - smooth(.002, .008, np.abs(f - rib)))
                           * np.sin(t * np.pi) ** .5)
    color *= 1 - (membrane * veins * .21)[:, None]
    scar_line = f - (-.054 - .37 * (l - .23) + .009 * np.sin(67 * l))
    healed = ((hand < 0) * smooth(.195, .247, l) * (1 - smooth(.337, .372, l))
              * (1 - smooth(.0017, .004, np.abs(scar_line))) * membrane)
    color += np.array([.100, .066, .065]) * healed[:, None]

    ground_tree = BVHTree.FromPolygons(ground.tolist(), faces.tolist(), all_triangles=True)
    result = [[ground], [spread], [color], [faces]]
    vertex_count = len(ground)

    def append(mesh_ground, mesh_spread, colors, indices):
        nonlocal vertex_count
        result[0].append(mesh_ground)
        result[1].append(mesh_spread)
        result[2].append(colors)
        result[3].append(indices + vertex_count)
        vertex_count += len(mesh_ground)

    def mount(origin, outward, max_distance):
        point, normal, face, _ = ground_tree.ray_cast(Vector(origin), Vector(-outward), max_distance)
        if point is None:
            return None
        tri = faces[face]
        v = ground[tri]
        w = spread[tri]
        uv = np.linalg.lstsq((v[1:] - v[0]).T, np.asarray(point) - v[0], rcond=None)[0]
        other = w[0] + uv @ (w[1:] - w[0])
        return np.asarray(point), other, np.asarray(normal), unit(np.cross(w[1] - w[0], w[2] - w[0]))

    def plate(center, outward, axis, width, length, height, tint, seed):
        outward = unit(np.asarray(outward))
        axis = unit(np.asarray(axis) - np.dot(axis, outward) * outward)
        cross = np.cross(axis, outward)
        center = np.asarray(center)
        face_mount = mount(center + outward * .062, outward, .142)
        if face_mount is None:
            raise ValueError(f"Unattached Valzenos plate at {center}")
        seat, alt_seat, _, alt_normal = face_mount
        angle, radius, indices = shell_grid()
        width_shape = 1 + .08 * np.sin(3 * angle + seed) + .055 * np.cos(5 * angle - seed)
        transverse = np.cos(angle) * radius * width_shape
        along = np.sin(angle) * radius
        transverse *= 1 + .21 * along
        bevel = height * (.61 + .39 * np.cos(radius * np.pi / 2)) * (1 - smooth(.84, 1.0, radius))
        keel = height * .42 * np.exp(-4 * np.abs(transverse)) * (1 - radius * radius)
        half_vector = axis * length
        samples = []
        sampled_ground = []
        sampled_spread = []
        for x, y, edge in zip(transverse, along, radius):
            if edge > .90:
                continue
            offset = cross * x * width + half_vector * y
            patch = mount(seat + offset + outward * .040, outward, .078)
            if patch is None:
                continue
            base, other, normal, _ = patch
            depth = np.dot(base - seat, outward)
            variation = np.linalg.norm(other - alt_seat)
            if abs(depth) < .026 and variation < .062 and np.dot(normal, outward) > .18:
                samples.append((1, x, y, x*x, x*y, y*y))
                sampled_ground.append(depth)
                sampled_spread.append(other - alt_seat)

        basis = np.column_stack((np.ones(len(radius)), transverse, along,
                                transverse**2, transverse*along, along**2))
        if len(samples) > 12:
            # Fit smooth curvature over the shell rather than copying the scaly or
            # broken surface under every vertex. Both poses share its perimeter.
            damping = np.diag([.7, .6, .6, 1.1, 1.1, 1.1])
            design = np.vstack((samples, damping))
            coefficients = np.linalg.lstsq(design, np.r_[sampled_ground, np.zeros(6)], rcond=None)[0]
            depth = np.clip(basis @ coefficients, -.020, .020)
            flat_target = np.vstack((np.zeros(3), cross * width, half_vector, np.zeros((3, 3))))
            target_coefficients = np.linalg.lstsq(
                design, np.vstack((sampled_spread, damping @ flat_target)), rcond=None,
            )[0]
            fitted_target = basis @ target_coefficients
            alt_outward = unit(np.cross(target_coefficients[1], target_coefficients[2]))
            if np.dot(alt_outward, alt_normal) < 0:
                alt_outward = -alt_outward
        else:
            depth = np.zeros(len(radius))
            fitted_target = transverse[:, None] * cross * width + along[:, None] * half_vector
            alt_outward = alt_normal

        rim = smooth(.90, 1., radius)
        lift = bevel + keel + .0015 - .0048 * rim
        finished_ground = (seat + transverse[:, None] * cross * width + along[:, None] * half_vector
                           + (depth + lift)[:, None] * outward)
        finished_spread = alt_seat + fitted_target + lift[:, None] * alt_outward
        tint = np.asarray(tint)
        grain = .92 + .10 * np.sin(angle * 6 + seed) * radius + .10 * np.cos((radius + along) * 28 + seed)
        edge_wear = smooth(.73, .88, radius) * (1 - smooth(.91, .993, radius))
        fissure = (1 - smooth(.024, .075, np.abs(transverse - (.16 + .23 * along + .03 * np.sin(along * 22)))))
        fissure *= smooth(-.65, -.42, along) * (1 - smooth(.32, .70, along))
        colors = tint * (grain - .25 * fissure)[:, None]
        colors += edge_wear[:, None] * np.array([.055, .046, .038])
        # Use a solid bevel and a recessed underside under the shell's exposed edge.
        rim = np.arange(len(radius) - SHELL_SIDES, len(radius))
        inner = rim + SHELL_SIDES
        after = np.roll(rim, -1)
        after_inner = np.roll(inner, -1)
        center_id = len(radius) + SHELL_SIDES
        base_faces = np.vstack((np.column_stack((rim, inner, after_inner)),
                                np.column_stack((rim, after_inner, after)),
                                np.column_stack((inner, np.full(SHELL_SIDES, center_id), after_inner))))
        finished_ground = np.vstack((finished_ground, finished_ground[rim] - outward * .007,
                                      seat - outward * .011))
        finished_spread = np.vstack((finished_spread, finished_spread[rim] - alt_outward * .007,
                                      alt_seat - alt_outward * .011))
        colors = np.vstack((colors, colors[rim] * .74, tint * .62))
        append(finished_ground, finished_spread, colors, np.vstack((indices, base_faces)).astype("<u4"))

    def horn(side, fractured):
        # Two low, forward bone wedges. The chipped one ends at a bevel.
        t = np.linspace(0, .76 if fractured else 1, 23)
        knots = [0, .20, .47, .74, 1]
        center = PchipInterpolator(knots, [[.118, .026, -.015], [.144, .035, .002], [.171, .041, .005],
                                          [.192, .047, .002], [.211, .051, -.011]], axis=0)(t)
        width = PchipInterpolator(knots, [.017, .016, .011, .0065, .0005])(t)
        thickness = PchipInterpolator(knots, [.011, .013, .009, .0045, .0005])(t)
        count = 24
        angle = np.arange(count) * (2 * np.pi / count)
        section = np.sin(angle) * (1 - .22 * np.abs(np.cos(angle)))
        cross = np.cos(angle) * (.82 + .18 * np.cos(angle * 2))
        bone = np.repeat(center, count, axis=0)
        radial_u = (thickness[:, None] * section * (1 + .14 * np.cos(angle * 3))).ravel()
        radial_l = (width[:, None] * cross).ravel()
        bone[:, 1] = (bone[:, 1] + radial_l) * side
        bone[:, 2] += radial_u
        bone[:, 0] += .002 * np.sin(angle * 2)[None, :].repeat(len(t), axis=0).ravel()
        cap = np.array([[bone[-count:, 0].mean(), bone[-count:, 1].mean(), bone[-count:, 2].mean()]])
        cap[0, 0] += .0014
        root = bone[:count].mean(axis=0)
        root[0] -= .007
        bone = np.vstack((bone, cap, root))
        indices = []
        for k in range(len(t) - 1):
            for i in range(count):
                a = k * count + i
                b = k * count + (i + 1) % count
                indices.extend(((a, b, a + count), (b, b + count, a + count)))
        for i in range(count):
            indices.append((len(bone) - 2, len(bone) - 2 - count + i,
                            len(bone) - 2 - count + (i + 1) % count))
            indices.append((len(bone) - 1, (i + 1) % count, i))
        indices = np.array(indices, dtype="<u4")
        if side < 0:
            indices = indices[:, ::-1]
        tones = np.array([.183, .194, .207]) + (
            .093 * np.repeat(t, count) + .046 * np.tile(np.sin(angle * 5), len(t))
            + .020 * np.sin(np.repeat(t, count) * 110)
        )[:, None]
        if fractured:
            tones[-count:] = tones[-count:] * .75 + np.array([.08, .063, .049])
        colors = np.vstack((tones, np.array([.305, .278, .247]) if fractured else tones[-1], tones[0] * .7))
        # The paired horns follow the same skull movement as the retained face.
        spread_horn = bone.copy()
        spread_horn[:, 0] -= .009 + .20 * (bone[:, 0] - .129)
        spread_horn[:, 2] += .038 + .055 * (bone[:, 0] - .129)
        append(bone, spread_horn, colors, indices)

    def pelvic_shell():
        # Cover the lumbar seam where the straightened tail meets the pelvis.
        # Both borders seat below the adjoining skin at the same cross-section.
        angle, radius, indices = shell_grid()
        f = -.135 + .035 * radius * np.sin(angle)
        l = -.052 * radius * np.cos(angle)
        samples = []
        for points, top in zip(poses, (-.043, -.100)):
            tree = BVHTree.FromPolygons(points.tolist(), faces.tolist(), all_triangles=True)
            u = top + (f + .135) * .17 - .011 * (l / .052) ** 2
            for i in np.flatnonzero(radius > .77):
                point, _, _, _ = tree.ray_cast(Vector((f[i], l[i], .045)), Vector((0, 0, -1)), .21)
                if point is not None:
                    u[i] = (1 - smooth(.77, 1., radius[i])) * u[i] + smooth(.77, 1., radius[i]) * point.z
            u -= .004 * smooth(.88, 1., radius)
            samples.append(np.column_stack((f, l, u)))
        grain = 1 + .11 * np.sin(angle * 7) * radius + .09 * np.cos((radius + 20 * f) * 12)
        colors = np.array([.19, .207, .229]) * grain[:, None]
        append(*samples, colors, indices)

    pelvic_shell()
    horn(-1, True)
    horn(1, False)
    # Overlapping chest plates protect the deep core. Only one side grew a
    # second set of plates after the old break.
    slate = [.222, .245, .272]
    old_bone = [.268, .257, .244]
    plate((.142, .002, -.011), (0, 0, 1), (1, 0, .05), .018, .029, .006, slate, 27)
    for idx, (x, y, z, w, h) in enumerate([
        (.104, .005, -.109, .025, .016),
        (.112, .004, -.092, .037, .020),
        (.113, -.003, -.076, .046, .021),
    ]):
        plate((x, y, z), (1, .16, .10), (.08, -.21, 1), w, h, .009 + .0013 * idx, slate, idx + 2)
    plate((.091, .053, -.072), (1, .55, .04), (.01, .28, 1), .022, .028, .014, old_bone, 7)
    plate((.075, .070, -.061), (1, .73, .15), (-.12, .36, 1), .023, .020, .014, slate, 8)
    plate((.040, .095, -.071), (.39, .92, .10), (1, -.15, .20), .026, .034, .010, slate, 24)
    plate((.094, -.059, -.074), (1, -.47, .04), (.01, -.12, 1), .028, .033, .010, slate, 11)

    # Age and regrowth change the spacing and height of the dorsal scutes.
    for idx, (x, y, w, lng, rise) in enumerate([
        (-.176, .002, .019, .029, .007),
        (-.099, .007, .038, .035, .013), (-.058, -.009, .035, .035, .014),
        (-.020, .006, .038, .038, .021), (.016, .014, .037, .035, .023),
        (.053, -.010, .030, .028, .015), (.082, -.008, .024, .022, .010),
    ]):
        z = -.045 if x < -.09 else -.015
        plate((x, y, z), (0, 0, 1), (1, .14 * np.sin(idx * 2), .02),
              w, lng, rise, slate if idx not in (4, 5) else old_bone, 14 + idx)

    return tuple(np.concatenate(samples, axis=0) for samples in result)
