"""Fit Zegrado's overlapping armor to the skinned GLB.

Usage: python armor.py unarmored.glb zegrado.glb
"""

import argparse
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from bake import Glb, add_skin, encode_weights
from clips import ease


class Surface:
    """Sample the skin in cross-sections along the body and tail."""

    stations = np.array([
        (-1.11, -.018, -.445), (-.92, -.042, -.425), (-.68, -.049, -.401),
        (-.42, .013, -.352), (-.24, .016, -.319), (.07, .0, -.292),
        (.34, .0, -.271), (.62, .0, -.243), (.80, .0, -.230),
        (1.05, .0, -.173),
    ])

    def __init__(self, glb):
        part = glb.original["meshes"][0]["primitives"][0]
        attr = part["attributes"]
        points, indices, weights = (glb.read(attr[name]) for name in ("POSITION", "JOINTS_0", "WEIGHTS_0"))
        self.faces = glb.read(part["indices"]).reshape(-1, 3)
        triangles = points[self.faces].astype(np.float64)
        self.a = triangles[:, 0]
        self.u, self.v = triangles[:, 1] - self.a, triangles[:, 2] - self.a
        self.weights = np.zeros((len(points), len(glb.original["skins"][0]["joints"])))
        np.add.at(self.weights, (np.arange(len(points))[:, None], indices), weights / 65535.)
        self.z_start = -.99
        self.band_width = .025
        z_low = triangles[:, :, 2].min(axis=1)
        z_high = triangles[:, :, 2].max(axis=1)
        self.bands = [np.flatnonzero((z_low <= lo + self.band_width) & (z_high >= lo))
                      for lo in np.arange(self.z_start, 1.12, self.band_width)]

    def sample(self, coord):
        angle, z = coord
        ids = self.bands[int((z - self.z_start) / self.band_width)]
        sample_x = np.interp(z, self.stations[:, 0], self.stations[:, 1])
        sample_y = np.interp(z, self.stations[:, 0], self.stations[:, 2])
        origin = np.array([sample_x, sample_y, z])
        theta = np.deg2rad(angle)
        ray = np.array([np.sin(theta), np.cos(theta), 0.])

        # Intersect only triangles in this cross-section. A negative
        # determinant selects outward-facing surfaces along the ray.
        u, v = self.u[ids], self.v[ids]
        perp = np.cross(ray, v)
        determinant = (u * perp).sum(axis=1)
        keep = determinant < -1.e-11
        ids, u, v, perp = ids[keep], u[keep], v[keep], perp[keep]
        inverse = 1 / determinant[keep]
        offset = origin - self.a[ids]
        b = (offset * perp).sum(axis=1) * inverse
        q = np.cross(offset, u)
        c = (q @ ray) * inverse
        distance = (v * q).sum(axis=1) * inverse
        inside = (b >= -1.e-7) & (c >= -1.e-7) & (b + c <= 1.0000001) & (distance > .003)
        if not np.any(inside):
            raise ValueError(f"Armor ray misses skin at {angle:.2f}°, z={z:.3f}")
        hit = np.argmin(np.where(inside, distance, np.inf))
        mix = np.array([1. - b[hit] - c[hit], b[hit], c[hit]]).clip(0., 1.)
        weights = mix @ self.weights[self.faces[ids[hit]]]
        return origin + ray * distance[hit], ray, weights, distance[hit]


class Mesh:
    def __init__(self):
        self.positions, self.weights, self.faces = [], [], []
        self.uvs, self.colors = [], []

    def point(self, sample, lift, uv, tint):
        p, ray, weights, _ = sample
        self.positions.append(p + ray * lift)
        self.weights.append(weights)
        self.uvs.append(uv)
        self.colors.append(tint)
        return len(self.positions) - 1

    def connect(self, outer, inner):
        for i in range(len(outer)):
            j = (i + 1) % len(outer)
            self.faces.extend(((outer[i], outer[j], inner[j]), (outer[i], inner[j], inner[i])))

    def attach(self, glb, name, material):
        points = np.asarray(self.positions)
        faces = np.asarray(self.faces)
        tri = points[faces]
        area = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        normals = np.zeros_like(points)
        for corner in faces.T:
            np.add.at(normals, corner, area)
        length = np.linalg.norm(normals, axis=1, keepdims=True)
        if np.any(length < 1.e-12):
            raise ValueError(f"Degenerate armor normals in {name}")
        attr = {
            "POSITION": glb.add(points, "VEC3", target=34962, bounds=True),
            "NORMAL": glb.add(normals / length, "VEC3", target=34962),
            "TEXCOORD_0": glb.add(self.uvs, "VEC2", target=34962),
            "COLOR_0": glb.add(self.colors, "VEC3", target=34962),
        }
        if "normalTexture" in glb.doc["materials"][material]:
            tangent = surface_tangents(points, normals / length, np.asarray(self.uvs), faces)
            attr["TANGENT"] = glb.add(tangent, "VEC4", target=34962)
        joints, weights = encode_weights(np.asarray(self.weights))
        add_skin(glb, attr, joints, weights)
        indices = glb.add(faces, "SCALAR", component=5123, target=34963)
        mesh = len(glb.doc["meshes"])
        node = len(glb.doc["nodes"])
        glb.doc["meshes"].append({"name": name, "primitives": [
            {"attributes": attr, "indices": indices, "material": material},
        ]})
        glb.doc["nodes"].append({"name": name, "mesh": mesh, "skin": 0})
        scene = glb.doc["scenes"][glb.doc.get("scene", 0)]
        scene["nodes"].append(node)
        print(f"{name}: {len(points)} vertices, {len(faces)} triangles")


def surface_tangents(points, normals, uv, faces):
    a, b, c = uv[faces].transpose(1, 0, 2)
    du, dv = b - a, c - a
    signed = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]
    valid = abs(signed) > 1.e-10
    faces = faces[valid]
    du, dv, inverse = du[valid], dv[valid], 1 / signed[valid, None]
    a, b, c = points[faces].transpose(1, 0, 2)
    along = ((b - a) * dv[:, 1, None] - (c - a) * du[:, 1, None]) * inverse
    across = ((c - a) * du[:, 0, None] - (b - a) * dv[:, 0, None]) * inverse
    tangent, bitangent = np.zeros_like(points), np.zeros_like(points)
    for corner in faces.T:
        np.add.at(tangent, corner, along)
        np.add.at(bitangent, corner, across)
    tangent -= normals * (tangent * normals).sum(axis=1, keepdims=True)
    missing = np.linalg.norm(tangent, axis=1) < 1.e-9
    direction = normals[missing]
    tangent[missing] = np.cross(direction, np.eye(3)[np.argmin(abs(direction), axis=1)])
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    sign = np.where((np.cross(normals, tangent) * bitangent).sum(axis=1) < 0, -1., 1.)
    return np.column_stack((tangent, sign))


def texture(glb, pixels, jpeg=False):
    stream = BytesIO()
    mode = "JPEG" if jpeg else "PNG"
    Image.fromarray(np.uint8(np.clip(pixels, 0, 255))).save(stream, format=mode, quality=91)
    image = len(glb.doc["images"])
    glb.doc["images"].append({"bufferView": glb.block(stream.getvalue()), "mimeType": f"image/{mode.lower()}"})
    index = len(glb.doc["textures"])
    glb.doc["textures"].append({"source": image})
    return {"index": index}


def black_scales(glb):
    skin = glb.doc["materials"][0]
    albedo = skin["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    image_index = glb.doc["textures"][albedo]["source"]
    view = glb.doc["bufferViews"][glb.doc["images"][image_index]["bufferView"]]
    start = view.get("byteOffset", 0)
    with Image.open(BytesIO(glb.buffer[start:start + view["byteLength"]])) as image:
        tones = np.interp(np.arange(256), (0, 41, 64, 113, 170, 255), (5, 12, 18, 25, 30, 36))
        shade = image.convert("L").point(tones.round().astype(int).tolist())
    stream = BytesIO()
    shade.convert("RGB").save(stream, format="JPEG", quality=94, optimize=True)
    glb.replace_image(image_index, stream.getvalue())
    skin["name"] = "Zegrado | Black scales"
    skin["emissiveFactor"] = [0., 0., 0.]
    skin.setdefault("extensions", {})["KHR_materials_specular"] = {"specularFactor": .50}
    iris = glb.doc["materials"][1]
    iris["pbrMetallicRoughness"]["baseColorFactor"] = [.006, .006, .006, 1.]
    iris["emissiveFactor"] = [.012, .056, .20]
    pupil = glb.doc["materials"][2]["pbrMetallicRoughness"]
    pupil["baseColorFactor"] = [.004, .004, .004, 1.]
    extensions = glb.doc.setdefault("extensionsUsed", [])
    for extension in ("KHR_materials_specular", "KHR_materials_emissive_strength"):
        if extension not in extensions:
            extensions.append(extension)


def materials(glb):
    rng = np.random.default_rng(646952)
    size = 512
    y, x = np.mgrid[:size, :size] / size
    grain = rng.normal(size=(size, size))
    islands = gaussian_filter(grain, 8, mode="wrap") * 24
    grit = gaussian_filter(grain, 1.4, mode="wrap") * 4.5
    laminations = gaussian_filter(grain, (1.5, 13), mode="wrap") * 9
    layers = .5 + .5 * np.sin(2 * np.pi * (y * 42 + .29 * islands + .16 * np.sin(2 * np.pi * x)))
    engraving = (layers ** 9) * (.32 + .68 * ease(-.4, .45, laminations + .4 * islands))
    scars = ease(.8, 1.7, laminations + .44 * grit) * ease(-.6, 0., islands)
    color = 23. + 5.5 * islands + 2.7 * grit + .55 * grain - 5 * engraving + 10 * scars
    base = texture(glb, np.repeat(np.clip(color, 9., 39.)[..., None], 3, axis=2), jpeg=True)
    relief = .030 * islands + .017 * grit + .003 * grain - .041 * engraving + .023 * scars
    dy, dx = np.gradient(relief)
    normal = np.stack((-dx * 7.7, -dy * 7.7, np.ones_like(x)), axis=-1)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    bump = texture(glb, (1 + normal) * 127.5)
    rough = .58 + .061 * islands + .11 * engraving - .10 * scars
    occlusion = 1 - .31 * engraving
    metallic = .76 - .21 * engraving
    orm = texture(glb, np.stack((occlusion, rough, metallic), axis=2) * 255, jpeg=True)

    strength = (1 - np.arange(64) / 63)[:, None]
    light = np.broadcast_to(strength, (64, 16))
    # A compact bright core and a wider blue rim both sit inside the slit.
    light_map = texture(glb, np.stack((90. * light ** 2.2, 182. * light ** 1.23, 255. * light ** .88), axis=2))
    plate = len(glb.doc["materials"])
    glb.doc["materials"].extend((
        {"name": "Zegrado | Black armor",
         "pbrMetallicRoughness": {"baseColorTexture": base, "metallicRoughnessTexture": orm,
                                  "metallicFactor": .18, "roughnessFactor": 1.},
         "normalTexture": bump | {"scale": .61},
         "occlusionTexture": orm | {"strength": .7},
         "extensions": {"KHR_materials_specular": {"specularFactor": .44}}},
        {"name": "Zegrado | Blue energy in armor seams",
         "pbrMetallicRoughness": {"baseColorFactor": [.002, .002, .002, 1.],
                                  "metallicFactor": 0., "roughnessFactor": .72},
         "emissiveTexture": light_map, "emissiveFactor": [.23, .66, 1.],
         "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 2.15}}},
    ))
    return plate, plate + 1


# The blunt forward shoulder sweeps backward into a slightly hooked trailing lip.
SCUTE = np.array([
    (-.82, .54), (-.46, .91), (-.02, 1.), (.43, .87), (.82, .52),
    (1., .03), (.87, -.38), (.53, -.68), (.15, -.98), (-.30, -.83),
    (-.76, -.52), (-1., -.10),
])


def outline(center, span, rake, seed):
    ring = SCUTE.copy()
    stations = np.arange(len(SCUTE))
    ring[:, 0] += .063 * np.sin(seed + stations * 2.29)
    ring[:, 1] += .042 * np.cos(seed + stations * 1.63)
    ring[:, 0] += ring[:, 1] * rake
    ring *= span
    samples = []
    for i, (a, b) in enumerate(zip(ring, np.roll(ring, -1, axis=0), strict=True)):
        for step in (0., .27, .55, .81):
            chip = .038 * np.sin(np.pi * step) * np.cos(seed + i * 2.71)
            samples.append((a * (1 - step) + b * step) * (1 - chip))
    return np.asarray(center) + samples


def curvature(u, v):
    return np.column_stack((np.ones_like(u), u, v, u * u, u * v, v * v))


def fit_crown(surface, center, local, bounds):
    samples = np.vstack((np.zeros(2), local[::3] * .47, local[::3] * .87))
    radius = np.array([surface.sample(center + offset)[3] for offset in samples])
    patch = curvature(*(samples / bounds).T)
    smooth, *_ = np.linalg.lstsq(patch, radius, rcond=None)
    residual = radius - patch @ smooth
    enough = abs(residual - np.median(residual)) < .037
    if enough.sum() >= 8:
        smooth, *_ = np.linalg.lstsq(patch[enough], radius[enough], rcond=None)
    return smooth


def scute(mesh, surface, center, perimeter, rise, seed, tone):
    center = np.asarray(center)
    signed_area = np.sum(perimeter[:, 0] * np.roll(perimeter[:, 1], -1)
                         - perimeter[:, 1] * np.roll(perimeter[:, 0], -1))
    if signed_area > 0:
        perimeter = perimeter[::-1]
    local = perimeter - center
    bounds = np.ptp(local, axis=0) / 2
    crown = fit_crown(surface, center, local, bounds)
    rings = []
    for size, depth, shade, blend in ((1.010, -.26, .21, .0), (1., .10, .38, .32),
                                      (.94, .48, .94, .72), (.75, .87, .84, .90),
                                      (.43, 1.01, .77, 1.)):
        loop = []
        offsets = local * size
        heights = curvature(*(offsets / bounds).T) @ crown
        for i, (offset, fitted) in enumerate(zip(offsets, heights, strict=True)):
            site = center + offset
            u, v = offset / bounds
            ridge = np.exp(-((u + .13 * v) * 3.2) ** 2) * (1 - .64 * abs(v))
            chip = (np.sin(i * 1.76 + seed) + .3 * np.cos(i * 2.83 - seed)) * .037
            sample = surface.sample(site)
            fair = blend * np.clip(fitted - sample[3], -.068, .017)
            height = fair + rise * (depth * (1 - .20 * v) + (.18 * ridge + chip) * (1 - size ** 2))
            sheen = tone * shade * (1 + .16 * ridge + .071 * np.cos(i * 1.1 + seed))
            uv = (site[0] * .013 + seed * .17, site[1] * 3.0 + height * .4 + seed * .27)
            tint = float(np.clip(sheen, 0., 1.))
            loop.append(mesh.point(sample, height, uv, (tint, tint, tint)))
        rings.append(loop)
    for outer, inner in zip(rings[:-1], rings[1:], strict=True):
        mesh.connect(outer, inner)
    uv_apex = np.array([.033, -.12])
    apex = center + uv_apex * bounds
    sample = surface.sample(apex)
    fair = float((curvature(*uv_apex) @ crown)[0] - sample[3])
    height = rise * 1.10 + np.clip(fair, -.068, .017)
    tip = mesh.point(sample, height, (apex[0] * .013 + seed * .17,
                     apex[1] * 3.0 + height * .4 + seed * .27), (tone * .76,) * 3)
    underside = mesh.point(surface.sample(center), -.025, (0., 0.), (.14,) * 3)
    for i in range(len(local)):
        j = (i + 1) % len(local)
        mesh.faces.extend(((rings[-1][i], rings[-1][j], tip), (rings[0][i], underside, rings[0][j])))


def slit(mesh, surface, edge, center, width, seed):
    """Expose a short line of energized skin under the outer lip of a plate."""
    path = center + (edge - center) * 1.055
    rows = []
    for i, site in enumerate(path):
        phase = i / (len(path) - 1)
        fade = .055 + .945 * np.sin(np.pi * phase) ** .53
        across = site - center
        thickness = width * fade * (.89 + .11 * np.cos(i * 1.14 + seed))
        row = []
        for step, lumen in ((-1., 0.), (-.36, .51), (0., 1.), (.34, .56), (1., 0.)):
            coord = site + across * thickness * step
            order = .04 + .92 * np.clip((1.45 - coord[1]) / 2.65, 0., 1.)
            row.append(mesh.point(surface.sample(coord), .015, (order, 1 - fade * lumen), (1., 1., 1.)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a) - 1):
            mesh.faces.extend(((a[i], a[i + 1], b[i + 1]), (a[i], b[i + 1], b[i])))


def place_shell(surface, plates, seams):
    # Angle is measured from the dorsal centerline. The axial coordinate points toward the head.
    design = (
        # Shield the front of the pectoral girdle and the shoulder on either side.
        (47., .755, 24., .131, .039, -.21, .96, True),
        (76., .580, 25., .172, .039, -.27, 1., True),
        (108., .718, 25., .142, .026, .39, .95, True),
        (134., .775, 24., .125, .022, .29, .90, True),
        (157., .787, 20., .109, .019, .22, .86, True),
        (143., .584, 25., .125, .017, .22, .79, False),
        # Offset the rows so that the seams break up along the flank.
        (41., .511, 18., .139, .034, -.16, .94, True),
        (36., .297, 19., .132, .030, -.17, .88, True),
        (71., .313, 21., .139, .035, -.23, .93, True),
        (95., .213, 19., .107, .034, -.19, .80, True),
        (39., .092, 20., .124, .035, -.18, .92, True),
        (67., .045, 21., .118, .036, -.12, .86, True),
        # Finer bands follow the tail in segments between the discharge organs.
        (49., -.156, 23., .118, .027, -.26, .87, True),
        (51., -.343, 23., .112, .025, -.21, .84, True),
        (54., -.526, 25., .105, .022, -.19, .86, True),
        (47., -.696, 24., .098, .019, -.14, .82, True),
        (58., -.845, 22., .090, .016, -.16, .79, False),
    )
    for side in (-1, 1):
        for i, (angle, z, width, length, rise, rake, tone, luminous) in enumerate(design):
            seed = 1.21 + i * 2.63 + .29 * side
            center = np.array([angle, z])
            rim = outline(center, (width, length), rake, seed)
            mirror = np.array([side, 1])
            scute(plates, surface, center * mirror, rim * mirror, rise, seed, tone)
            if luminous:
                edge = rim[1:17] if angle >= 108. and z > .6 else rim[19:36]
                slit(seams, surface, (edge if side == 1 else edge[::-1]) * mirror,
                     center * mirror, .139 if z > .1 else .121, seed)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    glb = Glb(args.source, append=True)
    if any(node.get("name") == "ArmorScutes" for node in glb.doc["nodes"]):
        raise ValueError("Use the skinned GLB before armor fitting")
    plates, seams = Mesh(), Mesh()
    place_shell(Surface(glb), plates, seams)
    black_scales(glb)
    plate_mat, seam_mat = materials(glb)
    plates.attach(glb, "ArmorScutes", plate_mat)
    seams.attach(glb, "ArmorSeams", seam_mat)
    glb.write(args.output)


if __name__ == "__main__":
    main()
