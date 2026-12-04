"""Bake the static Magragan GLB into a skinned asset with eight glTF clips.

Usage: python bake.py <two-pose source GLB> <animated GLB>
The source poses (standing and flight) must share the same vertex order.
"""

from copy import deepcopy
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.spatial.transform import Rotation

from motions import CLIPS, JOINTS, PIVOTS, SIDES, TAIL, WING_PARTS, frame, smooth, transform
from mouth import LIP, RING, lining, lower_teeth, shell, throat


TYPES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
DTYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NODE = {name: i + 1 for i, name in enumerate(JOINTS)}
JOINT = {name: i for i, name in enumerate(JOINTS)}


class Asset:
    def __init__(self, source):
        payload = Path(source).read_bytes()
        magic, version, _, json_bytes, _ = struct.unpack_from('<4sIIII', payload)
        assert magic == b'glTF' and version == 2
        self.source = json.loads(payload[20:20 + json_bytes])
        self.original = payload[28 + json_bytes:]
        self.output = bytearray()
        self.doc = {key: deepcopy(self.source[key]) for key in
                    ('asset', 'materials', 'textures', 'images', 'extensionsUsed') if key in self.source}
        self.doc.update(bufferViews=[], accessors=[])
        self.copied = {}
        for image in self.doc['images']:
            view = self.source['bufferViews'][image['bufferView']]
            image['bufferView'] = self.block(self.view_bytes(view))

    def view_bytes(self, view):
        start = view.get('byteOffset', 0)
        return self.original[start:start + view['byteLength']]

    def read(self, index):
        spec = self.source['accessors'][index]
        view = self.source['bufferViews'][spec['bufferView']]
        size = TYPES[spec['type']]
        dtype = np.dtype(DTYPES[spec['componentType']])
        stride = view.get('byteStride', size * dtype.itemsize)
        return np.ndarray((spec['count'], size), dtype, buffer=self.original,
                          offset=view.get('byteOffset', 0) + spec.get('byteOffset', 0),
                          strides=(stride, dtype.itemsize)).copy()

    def block(self, contents, target=None):
        view = {'buffer': 0, 'byteOffset': len(self.output), 'byteLength': len(contents)}
        if target:
            view['target'] = target
        index = len(self.doc['bufferViews'])
        self.doc['bufferViews'].append(view)
        self.output.extend(contents)
        self.output.extend(b'\0' * (-len(contents) % 4))
        return index

    def spec(self, entry):
        i = len(self.doc['accessors'])
        self.doc['accessors'].append(entry)
        return i

    def copy(self, index):
        if index not in self.copied:
            spec = deepcopy(self.source['accessors'][index])
            view = self.source['bufferViews'][spec['bufferView']]
            spec['bufferView'] = self.block(self.view_bytes(view), view.get('target'))
            if 'byteStride' in view:
                self.doc['bufferViews'][spec['bufferView']]['byteStride'] = view['byteStride']
            self.copied[index] = self.spec(spec)
        return self.copied[index]

    def add(self, values, kind, component=5126, target=None, bounds=False):
        a = np.ascontiguousarray(values, dtype=DTYPES[component]).reshape(-1, TYPES[kind])
        entry = {'bufferView': self.block(a.tobytes(), target), 'componentType': component,
                 'count': len(a), 'type': kind}
        if bounds:
            entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
        return self.spec(entry)

    def no_offset(self, count):
        return self.spec({'componentType': 5126, 'count': count, 'type': 'VEC3',
                          'min': [0., 0., 0.], 'max': [0., 0., 0.]})

    def write(self, path):
        self.doc['buffers'] = [{'byteLength': len(self.output)}]
        meta = json.dumps(self.doc, separators=(',', ':'), ensure_ascii=False).encode()
        meta += b' ' * (-len(meta) % 4)
        head = struct.pack('<4sIIII', b'glTF', 2, 28 + len(meta) + len(self.output), len(meta), 0x4e4f534a)
        data_head = struct.pack('<II', len(self.output), 0x004e4942)
        with open(path, 'wb') as stream:
            stream.write(head)
            stream.write(meta)
            stream.write(data_head)
            stream.write(self.output)


def mask_weights(values, strength):
    return {name: weight * strength for name, weight in values.items()}


def torso(points):
    x, y, z = points.T
    chest = smooth(-.82, 1.24, z)
    neck = smooth(1.21, 2.61, z) * smooth(1.73, 2.48, y) * (1 - smooth(.65, 1.63, abs(x)))
    return {'Pelvis': (1 - neck) * (1 - chest), 'Chest': chest * (1 - neck), 'Neck': neck}


def body_weights(points, folded):
    x, y, z = points.T
    side_span = abs(x)
    change = np.linalg.norm(points - folded, axis=1)
    wing = smooth(1.09, 2.02, side_span) * smooth(.22, .72, change) * smooth(1.34, 2.75, y)
    leg = (1 - smooth(1.44, 2.08, y)) * smooth(.28, .77, side_span) * (1 - smooth(.04, .83, z))
    leg = np.maximum(leg, (1 - smooth(.38, .68, y)) * smooth(.35, .62, side_span))
    tail = (1 - smooth(-1.38, -.64, z)) * (1 - smooth(.49, 1.16, side_span)) * smooth(1.21, 1.77, y)
    tail *= .91 * (1 - wing) * (1 - leg)
    values = mask_weights(torso(points), (1 - wing) * (1 - leg) - tail)
    values['TailBase'] = tail

    elbow = smooth(1.96, 2.91, side_span)
    wrist = smooth(3.04, 4.08, side_span)
    tip = smooth(3.97, 4.94, side_span) * smooth(.08, 1.73, -z + .32)
    arm = (1 - elbow, elbow * (1 - wrist), elbow * wrist * (1 - tip), elbow * wrist * tip)
    ankle = 1 - smooth(.36, .72, y)
    calf = 1 - smooth(1.01, 1.49, y)
    for side, sign in SIDES:
        belongs = (x * sign) > 0
        foot = leg * belongs * (1 - wing)
        values['Thigh' + side] = foot * (1 - calf) * (1 - ankle)
        values['Shin' + side] = foot * calf * (1 - ankle)
        values['Foot' + side] = foot * ankle
        for part, strength in zip(WING_PARTS, arm):
            values[part + side] = wing * belongs * strength
    return values


def tail_weights(points):
    z = -points[:, 2]
    root = smooth(1.11, 1.61, z)
    mid = smooth(1.55, 2.55, z)
    outer = smooth(2.54, 3.48, z)
    fan = smooth(3.49, 4.58, z)
    return dict(zip(('Pelvis', *TAIL), (1 - root, root * (1 - mid),
            root * mid * (1 - outer), root * mid * outer * (1 - fan), root * mid * outer * fan)))


def head_weights(points, lower=False):
    head = smooth(1.62, 2.82, points[:, 2])
    a = mask_weights(torso(points), 1 - head)
    jaw = smooth(3.10, 3.56, points[:, 2]) * head * lower
    a.update(Head=head - jaw, Jaw=jaw)
    return a


def add_skin(asset, primitive, weights):
    keys = list(weights)
    w = np.column_stack([weights[name] for name in keys])
    order = np.argsort(-w, axis=1, kind='stable')[:, :4]
    w = np.take_along_axis(w, order, axis=1)
    joints = np.array([JOINT[name] for name in keys], dtype='uint8')[order]
    w /= np.sum(w, axis=1, keepdims=True)
    joints[w == 0] = 0
    if w.shape[1] < 4:
        pad = [(0, 0), (0, 4 - w.shape[1])]
        w = np.pad(w, pad)
        joints = np.pad(joints, pad)
    attributes = primitive['attributes']
    attributes['JOINTS_0'] = asset.add(joints, 'VEC4', component=5121, target=34962)
    attributes['WEIGHTS_0'] = asset.add(w, 'VEC4', target=34962)
    return primitive


def normals(p, triangles):
    a, b, c = p[triangles].transpose(1, 0, 2)
    areas = np.cross(b - a, c - a)
    result = np.zeros_like(p)
    for corners in triangles.T:
        np.add.at(result, corners, areas)
    length = np.linalg.norm(result, axis=1)
    result[length < 1.e-11] = [0., 1., 0.]
    return result / np.linalg.norm(result, axis=1, keepdims=True)


def write_primitive(asset, vertices, triangles, material, weights, target=None):
    attributes = {name: asset.add(values, 'VEC' + str(values.shape[1]), target=34962, bounds=name == 'POSITION')
                  for name, values in vertices.items()}
    component = 5123 if len(vertices['POSITION']) <= 65535 else 5125
    if target is None:
        target = {'POSITION': asset.no_offset(len(vertices['POSITION']))}
    p = {'attributes': attributes, 'indices': asset.add(triangles, 'SCALAR', component=component, target=34963),
         'material': material, 'targets': [target]}
    return add_skin(asset, p, weights)


def copy_primitive(asset, source, weights, target=None):
    p = {'attributes': {name: asset.copy(i) for name, i in source['attributes'].items()},
         'indices': asset.copy(source['indices']), 'material': source['material']}
    count = asset.source['accessors'][source['attributes']['POSITION']]['count']
    p['targets'] = [target if target is not None else {'POSITION': asset.no_offset(count)}]
    return add_skin(asset, p, weights)


def append_head(asset, primitives, sources):
    head, iris, teeth = sources
    skin = {name: asset.read(i) for name, i in head['attributes'].items()}
    faces = asset.read(head['indices']).reshape(-1, 3)
    rings = skin['POSITION'].reshape(-1, RING, 3)
    assert np.allclose(skin['TEXCOORD_0'][:RING, 0], np.linspace(0, 1, RING))
    inside = len(asset.doc['materials'])
    asset.doc['materials'].append({'name': 'Palate and gums',
        'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': .66}})
    for lower in (False, True):
        outside, indices = shell(skin, faces, lower)
        primitives.append(write_primitive(asset, outside, indices, head['material'],
                                           head_weights(outside['POSITION'], lower)))
        p, f, color = lining(rings, lower)
        primitives.append(write_primitive(asset, {'POSITION': p, 'NORMAL': normals(p, f), 'COLOR_0': color},
                                           f, inside, head_weights(p, lower)))
    inner = len(asset.doc['materials'])
    asset.doc['materials'].append({'name': 'Throat', 'doubleSided': True,
        'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': .80}})
    p, f, color, movement = throat(rings)
    jaw = .66 * movement
    primitives.append(write_primitive(asset, {'POSITION': p, 'NORMAL': normals(p, f), 'COLOR_0': color},
                                       f, inner, {'Head': 1 - jaw, 'Jaw': jaw}))
    for part in (iris, teeth):
        count = asset.source['accessors'][part['attributes']['POSITION']]['count']
        primitives.append(copy_primitive(asset, part, {'Head': np.ones(count)}))
    p, f = lower_teeth({name: asset.read(i) for name, i in teeth['attributes'].items()},
                       asset.read(teeth['indices']).reshape(-1, 3), rings[:, LIP])
    primitives.append(write_primitive(asset, {'POSITION': p, 'NORMAL': normals(p, f)}, f, teeth['material'],
                                      {'Jaw': np.ones(len(p))}))


def build_skin(asset):
    opened, standing = [m['primitives'] for m in asset.source['meshes']]
    body = opened[0]
    a, b = body['attributes'], standing[0]['attributes']
    assert np.array_equal(asset.read(a['TEXCOORD_0']), asset.read(b['TEXCOORD_0']))
    assert np.array_equal(asset.read(body['indices']), asset.read(standing[0]['indices']))
    body_shape, folded = (asset.read(part['POSITION']) for part in (a, b))
    target = {
        attribute: asset.add(asset.read(b[attribute]) - asset.read(a[attribute]), 'VEC3', target=34962,
                             bounds=attribute == 'POSITION')
        for attribute in ('POSITION', 'NORMAL')
    }
    body = copy_primitive(asset, body, body_weights(body_shape, folded), target)

    tail = opened[1]
    primitives = [body, copy_primitive(asset, tail, tail_weights(asset.read(tail['attributes']['POSITION'])))]
    append_head(asset, primitives, opened[2:])
    asset.doc['meshes'] = [{'name': 'Magragan', 'weights': [1.], 'extras': {'targetNames': ['Folded wings']},
                            'primitives': primitives}]
    asset.doc['nodes'] = [{'name': 'MagraganSkin', 'mesh': 0, 'skin': 0}]
    for name, (parent, _) in JOINTS.items():
        position = PIVOTS[name] - PIVOTS[parent] if parent else PIVOTS[name]
        node = {'name': name, 'translation': position.tolist()}
        children = [NODE[k] for k, (base, _) in JOINTS.items() if base == name]
        if children:
            node['children'] = children
        asset.doc['nodes'].append(node)
    binds = np.stack([transform(-PIVOTS[name]).T for name in JOINTS])
    asset.doc['skins'] = [{'name': 'Magragan skeleton', 'skeleton': NODE['Root'],
                           'joints': list(NODE.values()), 'inverseBindMatrices': asset.add(binds, 'MAT4')}]
    original = asset.source['scenes'][asset.source['scene']]
    asset.doc['scenes'] = [{'name': 'Magragan', 'nodes': [0, NODE['Root']], 'extras': original['extras']}]
    asset.doc['scene'] = 0


def bake_clip(asset, label, duration, get_pose):
    t = np.linspace(0, duration, round(duration * 32) + 1)
    poses = [get_pose(float(phase)) for phase in t / duration]
    matrices = np.array([frame(pose) for pose in poses])
    full = asset.add(t, 'SCALAR', bounds=True)
    static = asset.add([0.], 'SCALAR', bounds=True)
    clip = {'name': label, 'channels': [], 'samplers': []}

    def channel(node, path, values, kind):
        constant = np.max(abs(values - values[0])) < 1.e-6
        index = len(clip['samplers'])
        clip['channels'].append({'sampler': index, 'target': {'node': node, 'path': path}})
        clip['samplers'].append({'input': static if constant else full,
                                 'output': asset.add(values[:1] if constant else values, kind),
                                 'interpolation': 'LINEAR'})

    for i, name in enumerate(JOINTS):
        rotations = Rotation.from_matrix(matrices[:, i, :3, :3]).as_quat()
        for q in range(1, len(rotations)):
            if rotations[q - 1] @ rotations[q] < 0.:
                rotations[q] *= -1.
        channel(NODE[name], 'rotation', rotations, 'VEC4')
        channel(NODE[name], 'translation', matrices[:, i, :3, 3], 'VEC3')
    channel(0, 'weights', np.clip([1 - pose.spread for pose in poses], 0, 1), 'SCALAR')
    return clip


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    model = Asset(sys.argv[1])
    build_skin(model)
    model.doc['animations'] = [bake_clip(model, label, seconds, sample)
                               for label, (seconds, sample) in CLIPS.items()]
    model.write(sys.argv[2])
    print(f'{len(JOINTS)} joints, {len(CLIPS)} clips, {Path(sys.argv[2]).stat().st_size:,} bytes')
