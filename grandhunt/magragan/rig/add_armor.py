"""Fit Magragan's volcanic carapace to the animated GLB.

Usage: python add_armor.py <unarmored animated GLB> <armored GLB>
"""

from collections import defaultdict
from copy import deepcopy
from io import BytesIO
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from bake import Asset, JOINT, normals, smooth, write_primitive


class SkinSurface:
    """Project a region onto the exterior and sample its joints and wing morph."""

    def __init__(self, asset, part, axes, minimum, maximum, ignore_wings=False):
        spec = asset.source['meshes'][0]['primitives'][part]
        self.axes = list(axes)
        self.depth = next(axis for axis in range(3) if axis not in axes)
        self.reverse = self.depth == 1
        self.points, self.normals, joints, weights = (
            asset.read(spec['attributes'][name]) for name in ('POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'))
        self.weights = np.zeros((len(self.points), len(JOINT)))
        for j, w in zip(joints.T, weights.T):
            self.weights[np.arange(len(j)), j] += w
        fold = spec['targets'][0]['POSITION']
        self.fold = asset.read(fold) if 'bufferView' in asset.source['accessors'][fold] else np.zeros_like(self.points)

        faces = asset.read(spec['indices']).reshape(-1, 3)
        location = self.points[faces][:, :, self.axes]
        accepted = ((location.max(1) >= minimum) & (location.min(1) <= maximum)).all(1)
        if ignore_wings:
            w = self.weights[:, [JOINT['ShoulderR'], JOINT['ShoulderL'], JOINT['ElbowR'], JOINT['ElbowL']]].sum(1)
            accepted &= np.max(w[faces], axis=1) < .64
        faces = faces[accepted]
        location = location[accepted]
        origin = location[:, 0]
        u, v = location[:, 1] - origin, location[:, 2] - origin
        area = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        keep = abs(area) > 1.e-9
        self.faces, self.origin, self.u, self.v = faces[keep], origin[keep], u[keep], v[keep]
        self.scale = 1 / area[keep]
        self.cells = defaultdict(list)
        self.cell_size = .20
        low = np.floor(location[keep].min(1) / self.cell_size).astype(int)
        high = np.floor(location[keep].max(1) / self.cell_size).astype(int)
        for index, (a, b) in enumerate(zip(low, high)):
            for x in range(a[0], b[0] + 1):
                for y in range(a[1], b[1] + 1):
                    self.cells[(x, y)].append(index)
        self.cells = {key: np.asarray(value) for key, value in self.cells.items()}

    def sample(self, plane):
        cell = tuple(np.floor(np.asarray(plane) / self.cell_size).astype(int))
        ids = self.cells.get(cell)
        if ids is None:
            raise ValueError(f'No exterior at {plane}')
        dx, dy = (plane - self.origin[ids]).T
        u, v = self.u[ids], self.v[ids]
        b = (dx * v[:, 1] - dy * v[:, 0]) * self.scale[ids]
        c = (u[:, 0] * dy - u[:, 1] * dx) * self.scale[ids]
        a = 1 - b - c
        inside = (a >= -1.e-6) & (b >= -1.e-6) & (c >= -1.e-6)
        if not np.any(inside):
            raise ValueError(f'No exterior at {plane}')
        tri = self.faces[ids[inside]]
        coeff = np.stack((a[inside], b[inside], c[inside]), axis=1)
        h = (self.points[tri, self.depth] * coeff).sum(axis=1)
        front = int(np.argmax(h))
        face, factors = tri[front], coeff[front]
        factors = factors.clip(0, 1)
        factors /= factors.sum()
        return (factors @ self.points[face], factors @ self.normals[face],
                factors @ self.weights[face], factors @ self.fold[face])

    def lift(self, plane, amount, fitted=None, fairing=0.):
        on_skin, normal, weights, fold = self.sample(plane)
        if fitted is not None:
            on_skin[self.depth] += fairing * max(-.045, fitted - on_skin[self.depth])
        axis = np.eye(3)[self.depth]
        # Keep the seams seated when a surface ray crosses the edge of a scale.
        normal[self.depth] = max(.22, normal[self.depth])
        direction = .82 * axis + .18 * normal
        return on_skin + direction * amount, weights, fold


class Relief:
    def __init__(self):
        self.positions, self.weights, self.folds = [], [], []
        self.uvs, self.colors, self.faces = [], [], []

    def point(self, surface, plane, height, uv, color, fitted=None, fairing=0.):
        p, w, fold = surface.lift(plane, height, fitted, fairing)
        index = len(self.positions)
        self.positions.append(p)
        self.weights.append(w)
        self.folds.append(fold)
        self.uvs.append(uv)
        self.colors.append(color)
        return index

    def triangle(self, a, b, c, flip=False):
        self.faces.append((a, c, b) if flip else (a, b, c))

    def join(self, low, high, flip):
        for i, next_i in enumerate(np.roll(np.arange(len(low)), -1)):
            self.triangle(low[i], low[next_i], high[next_i], flip)
            self.triangle(low[i], high[next_i], high[i], flip)

    def primitive(self, asset, material):
        p = np.asarray(self.positions)
        f = np.asarray(self.faces)
        u = np.asarray(self.uvs)
        d = np.asarray(self.folds)
        n = normals(p, f)
        joint_weights = np.asarray(self.weights)
        weights = {name: joint_weights[:, index] for name, index in JOINT.items()
                   if np.any(joint_weights[:, index] > 0)}
        attributes = {'POSITION': p, 'NORMAL': n, 'TEXCOORD_0': u, 'COLOR_0': np.clip(self.colors, 0., 1.)}
        if 'normalTexture' in asset.doc['materials'][material]:
            attributes['TANGENT'] = tangents(p, n, u, f)
        target = None
        if np.max(abs(d)) > 1.e-7:
            target = {
                'POSITION': asset.add(d, 'VEC3', target=34962, bounds=True),
                'NORMAL': asset.add(normals(p + d, f) - n, 'VEC3', target=34962),
            }
        return write_primitive(asset, attributes, f, material, weights, target=target)


def tangents(points, n, uv, faces):
    q = points[faces]
    coord = uv[faces]
    du = coord[:, 1] - coord[:, 0]
    dv = coord[:, 2] - coord[:, 0]
    det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
    valid = abs(det) > 1.e-10
    x, y = (q[:, 1] - q[:, 0])[valid], (q[:, 2] - q[:, 0])[valid]
    u, v, inv = du[valid], dv[valid], 1 / det[valid, None]
    tangent = np.zeros_like(points)
    bitangent = np.zeros_like(points)
    for column in faces[valid].T:
        np.add.at(tangent, column, (x * v[:, 1, None] - y * u[:, 1, None]) * inv)
        np.add.at(bitangent, column, (y * u[:, 0, None] - x * v[:, 0, None]) * inv)
    tangent -= n * (tangent * n).sum(1, keepdims=True)
    small = np.linalg.norm(tangent, axis=1) < 1.e-9
    n_small = n[small]
    tangent[small] = np.cross(n_small, np.eye(3)[np.argmin(abs(n_small), axis=1)])
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    hand = np.where((np.cross(n, tangent) * bitangent).sum(1) < 0, -1, 1)
    return np.column_stack((tangent, hand))


def texture(asset, pixels, format='PNG'):
    byte_data = BytesIO()
    Image.fromarray(np.uint8(np.clip(pixels, 0, 255))).save(byte_data, format=format, quality=89)
    index = len(asset.doc['images'])
    asset.doc['images'].append({'bufferView': asset.block(byte_data.getvalue()),
                                'mimeType': 'image/jpeg' if format == 'JPEG' else 'image/png'})
    asset.doc['textures'].append({'source': index})
    return {'index': len(asset.doc['textures']) - 1}


def materials(asset):
    # Preserve the original scales and vein map underneath the new shell.
    base, face = asset.doc['materials'][:2]
    base['pbrMetallicRoughness']['baseColorFactor'] = [.126, .136, .141, 1.]
    base['extensions']['KHR_materials_emissive_strength']['emissiveStrength'] = 1.37
    face['pbrMetallicRoughness']['baseColorFactor'] = [.143, .153, .163, 1.]

    size, count = 512, 12
    rng = np.random.default_rng(924173)
    grain = rng.normal(size=(size, size))
    broad = gaussian_filter(grain, 8, mode='wrap') * 22
    flake = gaussian_filter(grain, 1.5, mode='wrap') * 5
    y, x = np.meshgrid(np.arange(size) * count / size, np.arange(size) * count / size, indexing='ij')
    x -= .22 * broad
    y += .28 * broad
    patches = rng.uniform(.23, .77, size=(count, count, 3))
    px, py = np.floor(x).astype(int), np.floor(y).astype(int)
    one = np.full_like(x, 9.)
    two = np.full_like(x, 9.)
    tint = np.zeros_like(x)
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            tile = patches[(py + j) % count, (px + i) % count]
            distance = (x - px - i - tile[:, :, 0]) ** 2 + (y - py - j - tile[:, :, 1]) ** 2
            two = np.where(distance < one, one, np.minimum(two, distance))
            tint = np.where(distance < one, tile[:, :, 2], tint)
            one = np.minimum(distance, one)
    lip = smooth(.018, .153, np.sqrt(two) - np.sqrt(one))
    grain_color = 9 * (lip - .55) + 9 * (tint - .5) + 5 * broad + 3 * flake + 1.4 * grain
    albedo = np.array([35, 35, 36]) + grain_color[..., None]
    pbr = texture(asset, albedo, 'JPEG')
    relief = lip * .14 + .050 * broad + .037 * flake
    dy, dx = np.gradient(relief)
    normal = np.stack((-dx * 6.5, -dy * 6.5, np.ones_like(dx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    bumps = texture(asset, (normal + 1) * 127.5)
    roughness = np.clip(.56 + .19 * (1 - lip) + .07 * broad, .36, .86)
    rough = texture(asset, np.stack((np.ones_like(x), roughness, .82 + .12 * tint), axis=2) * 255, 'JPEG')
    plate_id = len(asset.doc['materials'])
    asset.doc['materials'].append({
        'name': 'Obsidian scutes',
        'pbrMetallicRoughness': {'baseColorTexture': pbr, 'metallicRoughnessTexture': rough,
                                 'metallicFactor': .26, 'roughnessFactor': 1.0},
        'normalTexture': bumps | {'scale': .61},
        'extensions': {'KHR_materials_specular': {'specularFactor': .74}},
    })

    lever, u = np.meshgrid(np.linspace(0, 1, 256), np.linspace(0, 1, 64), indexing='ij')
    cross = (u - .50 - .058 * np.sin(29 * lever)) / .28
    core = np.exp(-cross**2)
    rim = np.exp(-(cross / 1.56)**2) * smooth(0., .18, u) * (1 - smooth(.82, 1., u))
    flicker = .82 + .105 * np.sin(32 * lever) + .072 * np.sin(117 * lever)
    taper = smooth(0., .081, lever) * (1 - smooth(.925, 1., lever))
    heat = np.stack((.84 * core + .18 * rim, .50 * core**1.24 + .064 * rim,
                     .083 * core**2 + .012 * rim), axis=2)
    ember = texture(asset, heat * (flicker * taper)[..., None] * 255)
    seam_id = len(asset.doc['materials'])
    asset.doc['materials'].append({
        'name': 'Molten-orange seams',
        'pbrMetallicRoughness': {'baseColorFactor': [.010, .005, .003, 1.], 'metallicFactor': 0., 'roughnessFactor': .82},
        'emissiveTexture': ember,
        'emissiveFactor': [1., .85, .69],
        'extensions': {'KHR_materials_emissive_strength': {'emissiveStrength': 3.38}},
    })
    return plate_id, seam_id


# Positive Y on the chest and positive Z along the back point forward on each plate.
SCUTE = np.array([(-.86, .35), (-.49, .88), (.12, 1.), (.76, .64),
                  (1., .06), (.64, -.60), (.02, -.97), (-.62, -.66)])
RIDGE = np.array([(-.66, .73), (0., 1.), (.66, .73), (1., .20),
                  (.86, -.46), (.44, -.72), (0., -1.), (-.48, -.77), (-.94, -.30), (-1., .23)])


def polygon(center, size, angle, silhouette, offset=0):
    outline = silhouette.copy()
    outline[:, 0] += .066 * np.sin(np.arange(len(outline)) * 2.49 + offset)
    outline[:, 1] += .052 * np.cos(np.arange(len(outline)) * 1.89 + offset)
    matrix = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]])
    return np.asarray(center) + (outline * size) @ matrix.T


def support_plane(surface, center, rim):
    """Fair the top of a plate across the small scales while its rim follows the skin."""
    inner = center + (rim[::2] - center) * .57
    points = np.vstack((center, inner, rim[::3]))
    anchors = np.column_stack((points - center, np.ones(len(points))))
    depths = np.array([surface.sample(p)[0][surface.depth] for p in points])
    plane, *_ = np.linalg.lstsq(anchors, depths, rcond=None)
    delta = depths - anchors @ plane
    useful = abs(delta - np.median(delta)) < max(.052, np.percentile(abs(delta), 70) * 1.17)
    if useful.sum() >= 4:
        plane, *_ = np.linalg.lstsq(anchors[useful], depths[useful], rcond=None)
    peak = np.percentile((depths - anchors @ plane)[:len(inner)+1], 76)
    plane[2] += np.clip(peak, .0, .092)
    return plane


def shell_plate(mesh, surface, outline, rise, seed, keel=.036):
    area = np.sum(outline[:, 0] * np.roll(outline[:, 1], -1) - outline[:, 1] * np.roll(outline[:, 0], -1))
    if area < 0:
        outline = outline[::-1]
    center = outline.mean(0)
    starts, ends = outline, np.roll(outline, -1, axis=0)
    guides = []
    for i, (a, b) in enumerate(zip(starts, ends)):
        outward = (a + b) / 2 - center
        for fraction in (0., .27, .56, .79):
            indentation = .054 * np.sin(np.pi * fraction) * np.cos(i * 4.2 + seed)
            guides.append(a + (b - a) * fraction - outward * indentation)
    guides = np.asarray(guides)
    support = support_plane(surface, center, guides)
    rings = []
    for scale, height, shade in ((1., -.046, .55), (1., .024, .74), (.83, .58, .95), (.51, .87, .89), (.23, .97, .98)):
        loop = []
        for i, plane in enumerate(center + (guides - center) * scale):
            flake = .062 * np.sin(i * 1.78 + seed) + .032 * np.cos(i * 3.14 + seed)
            spine = 1 - min(1, abs(plane[0] - center[0]) * 7)
            depth = (-.037 if height < 0 else height * rise) + (keel * spine + rise * flake) * (1 - scale)
            lum = shade * (1 + .13 * np.cos(i * 1.48 + seed))
            base = support[:2] @ (plane - center) + support[2]
            loop.append(mesh.point(surface, plane, depth, plane * 1.43 + [.19 * seed, -.07 * seed],
                                   (lum, lum * .985, lum * .956), base, (1 - scale) ** .60))
        rings.append(loop)
    flip = surface.reverse
    for lower, upper in zip(rings[:-1], rings[1:]):
        mesh.join(lower, upper, flip)
    tip = center + (np.array([.048, -.074]) * np.ptp(outline, axis=0))
    apex = mesh.point(surface, tip, rise + keel, tip * 1.43 + [.19 * seed, -.07 * seed],
                      (.91, .89, .86), support[:2] @ (tip - center) + support[2], .88)
    buried = mesh.point(surface, center, -.063, center * 1.43 + [.19 * seed, -.07 * seed], (.46, .43, .40))
    for i in range(len(guides)):
        j = (i + 1) % len(guides)
        mesh.triangle(rings[-1][i], rings[-1][j], apex, flip)
        mesh.triangle(rings[0][i], buried, rings[0][j], flip)


def glow(mesh, surface, polyline, width, seed, elevation=.024):
    polyline = np.asarray(polyline)
    lengths = np.linalg.norm(np.diff(polyline, axis=0), axis=1)
    stations = np.r_[0, lengths.cumsum()]
    along = np.linspace(0, stations[-1], max(13, round(stations[-1] * 43)))
    centerline = np.stack([np.interp(along, stations, polyline[:, i]) for i in range(2)], axis=1)
    v = np.gradient(centerline, axis=0)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    side = np.stack((-v[:, 1], v[:, 0]), axis=1)
    rows = []
    for i, (center, axis) in enumerate(zip(centerline, side)):
        t = i / (len(centerline) - 1)
        pulse = .84 + .14 * np.sin(t * 38 + seed) + .08 * np.sin(t * 76 - seed)
        w = width * (.19 + .81 * np.sin(np.pi * t) ** .42) * pulse
        one = []
        for u in (0., .3, .5, .7, 1.):
            p = center + axis * w * (u - .5)
            one.append(mesh.point(surface, p, elevation, (u, t), (.8, .8, .81)))
        rows.append(one)
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(len(a) - 1):
            mesh.triangle(a[i], b[i], b[i + 1], surface.reverse)
            mesh.triangle(a[i], b[i + 1], a[i + 1], surface.reverse)


def dorsal_blade(mesh, surface, center, span, sweep, height, seed):
    """Loft a chipped, backswept edge from the crown of a dorsal plate."""
    center = np.asarray(center)
    outline = np.array([(-.97, .4), (-.6, -.73), (.02, -1.0), (.53, -.64),
                        (1., -.03), (.67, .67), (-.065, 1.)]) * span
    base = surface.sample(center)[0][surface.depth]
    rings = []
    for progress, width, lip, color in ((0., 1., .064, .64), (.20, .97, .141, .83),
                                        (.53, .70, .251, .91), (.81, .34, .363, .85)):
        offset = np.asarray(sweep) * progress ** 1.47
        ring = []
        for i, edge in enumerate(outline):
            q = center + offset + edge * width
            shade = color * (1 + .085 * np.sin(seed + i * 1.73))
            lift = lip + progress * (height - .43) + .013 * np.sin(seed + i * 2.12)
            ring.append(mesh.point(surface, q, lift, (.17 + i*.105, progress*.72 + seed),
                                   (shade, shade * .985, shade * .945), base, .70 * progress))
        rings.append(ring)
    for a, b in zip(rings[:-1], rings[1:]):
        mesh.join(a, b, surface.reverse)
    p = center + sweep
    apex = mesh.point(surface, p, height, (.41, seed+.82), (.89, .89, .86), base, .70)
    foot = mesh.point(surface, center, .038, (.41, seed), (.49, .47, .43))
    for i, j in enumerate(np.roll(np.arange(len(outline)), -1)):
        mesh.triangle(rings[-1][i], rings[-1][j], apex, surface.reverse)
        mesh.triangle(rings[0][i], foot, rings[0][j], surface.reverse)


def breast(asset, plates, seams):
    surf = SkinSurface(asset, 0, (0, 1), (-1.2, .90), (1.2, 2.24))
    # A split sternum and staggered sternocostal scutes leave heat along the rims.
    rows = [
        ((.25, 1.965), (.205, .221), -.185, .109),
        ((.286, 1.576), (.245, .234), .08, .132),
        ((.41, 1.234), (.230, .193), .16, .097),
        ((.705, 1.955), (.232, .175), -.28, .085),
        ((.755, 1.598), (.248, .220), -.32, .109),
        ((.826, 1.284), (.164, .175), -.36, .078),
    ]
    for side in (-1, 1):
        for i, (center, dim, angle, depth) in enumerate(rows):
            p = polygon(center, dim, angle, SCUTE, i + .18 * side)
            p[:, 0] *= side
            shell_plate(plates, surf, p, depth, i * 1.69 + .16 * side, .038)
        for i, (width, path) in enumerate([
            (.064, [(.079, 1.77), (.212, 1.771), (.331, 1.770), (.480, 1.744), (.519, 1.715)]),
            (.052, [(.48, 2.076), (.507, 1.985), (.54, 1.92), (.511, 1.84), (.528, 1.782)]),
            (.045, [(.522, 1.678), (.548, 1.591), (.558, 1.507), (.615, 1.428), (.681, 1.366)]),
            (.063, [(.590, 1.737), (.696, 1.763), (.801, 1.769), (.899, 1.758)]),
            (.052, [(.124, 1.435), (.238, 1.39), (.343, 1.413), (.412, 1.392), (.515, 1.371)]),
            (.047, [(.639, 1.40), (.758, 1.391), (.884, 1.412), (.930, 1.472)]),
            (.059, [(.954, 1.85), (1.012, 1.802), (1.020, 1.738), (1.059, 1.677), (1.025, 1.585)]),
            (.045, [(.990, 1.501), (1.029, 1.441), (.994, 1.372), (.942, 1.320)]),
            (.047, [(.864, 2.009), (.935, 2.041), (1.001, 2.002), (1.034, 1.946)]),
            (.041, [(.573, 1.185), (.653, 1.173), (.711, 1.207), (.775, 1.183)]),
        ]):
            glow(seams, surf, np.asarray(path) * [side, 1], width, i + side)
    for i, split in enumerate([
        [(0, 1.29), (.027, 1.41), (-.013, 1.52)],
        [(0.014, 1.577), (.022, 1.664), (-.019, 1.771)],
        [(-.018, 1.835), (.011, 1.905), (-.012, 2.015), (0, 2.115)],
    ]):
        glow(seams, surf, split, .065 + i * .004, 9 + i, .026)


def spine_and_tail(asset, plates, seams):
    dorsal = SkinSurface(asset, 0, (0, 2), (-1.13, -1.62), (1.13, 1.61), ignore_wings=True)
    tail = SkinSurface(asset, 1, (0, 2), (-.79, -5.14), (.79, -1.26))
    ridge_rows = [
        (1.16, .46, .33, .157), (.54, .58, .335, .204), (-.08, .62, .32, .211),
        (-.68, .57, .32, .170), (-1.205, .41, .291, .136),
    ]
    add_rows = [
        (-1.60, .286, .225, .13), (-2.047, .29, .240, .124), (-2.49, .334, .238, .116),
        (-2.926, .398, .243, .137), (-3.389, .475, .253, .135), (-3.835, .52, .253, .149),
        (-4.271, .517, .250, .150), (-4.687, .354, .208, .122), (-4.96, .219, .136, .070),
    ]
    for surface, rows in ((dorsal, ridge_rows), (tail, add_rows)):
        for i, (z, w, l, h) in enumerate(rows):
            p = polygon((0, z), (w, l), .032 * (-1) ** i, RIDGE, i + 2.1)
            shell_plate(plates, surface, p, h, i + 3.6, .095 if surface is dorsal else .054)
            if i == 0:
                continue
            previous, _, old_length, _ = rows[i - 1]
            exit_z = (previous - old_length + z + l) / 2
            arc = min(rows[i - 1][1], w) * .89
            glow(seams, surface, [(-arc, exit_z+.073), (-arc*.44, exit_z+.022),
                                 (0., exit_z-.016), (arc*.51, exit_z+.025), (arc, exit_z+.056)],
                 .100 if surface is dorsal else .085, i * 2.6, .030)
    for side in (-1, 1):
        for i, (x, z, w, l, h) in enumerate([
            (.651, 1.003, .285, .32, .084),
            (.784, .394, .272, .325, .118),
            (.806, -.235, .273, .313, .144),
            (.726, -.846, .226, .258, .159),
            (.53, -1.26, .173, .208, .112),
        ]):
            p = polygon((x, z), (w, l), -.24, SCUTE, i + .11 * side) * [side, 1]
            shell_plate(plates, dorsal, p, h, 8.2 + i, .035)
            inside = [(x-.22, z+.19), (x-.207, z+.087), (x-.187, z-.035), (x-.205, z-.151)]
            outside = [(x+.135, z-.142), (x+.082, z-.228), (x+.001, z-.286), (x-.094, z-.289)]
            glow(seams, dorsal, np.asarray(inside) * [side, 1], .059, i + side, .028)
            if i < 4:
                glow(seams, dorsal, np.asarray(outside) * [side, 1], .050, i + side + 3, .027)
        for i, (x, z, w, l) in enumerate([
            (.376, -2.75, .145, .220), (.461, -3.245, .158, .249),
            (.546, -3.729, .166, .251), (.555, -4.187, .172, .249), (.428, -4.591, .107, .160),
        ]):
            p = polygon((x, z), (w, l), .31, SCUTE, i + .1 * side) * [side, 1]
            shell_plate(plates, tail, p, .076 + i * .009, 7.2 + i * 1.5, .046)
            across = [(x-.154, z-.079), (x-.079, z-.118), (x+.012, z-.147), (x+.081, z-.092)]
            inner = [(x-.163, z+.195), (x-.117, z+.125), (x-.142, z+.052)]
            glow(seams, tail, np.asarray(across) * [side, 1], .055, i + side + 8, .028)
            glow(seams, tail, np.asarray(inner) * [side, 1], .049, i + side + 15, .026)
        dorsal_blade(plates, dorsal, (side * .735, .37), (.123, .202), (side * .036, -.247), .475, 3.6)
        dorsal_blade(plates, dorsal, (side * .75, -.235), (.122, .175), (side * .045, -.233), .391, 5.7)

    # Low crown scales sit on the centerline, above the eye sockets.
    crown = SkinSurface(asset, 2, (0, 2), (-.3, 2.22), (.30, 3.18))
    for i, (z, w, l) in enumerate(((2.547, .229, .284), (2.984, .165, .168))):
        shell_plate(plates, crown, polygon((0., z), (w, l), .02, RIDGE, i), .045, i + 12., .012)


def add_armor(source, output):
    asset = Asset(source)
    asset.doc = deepcopy(asset.source)
    asset.output = bytearray(asset.original)
    if any(material['name'] == 'Obsidian scutes' for material in asset.doc['materials']):
        raise ValueError('Use the animated GLB before armor fitting.')
    plates, seams = Relief(), Relief()
    breast(asset, plates, seams)
    spine_and_tail(asset, plates, seams)
    carapace, magma = materials(asset)
    parts = asset.doc['meshes'][0]['primitives']
    parts.extend([plates.primitive(asset, carapace), seams.primitive(asset, magma)])
    asset.write(output)
    print(f'{len(plates.faces):,} armor triangles, {len(seams.faces):,} seam triangles')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    add_armor(*sys.argv[1:])
