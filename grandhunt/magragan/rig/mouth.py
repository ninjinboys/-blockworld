"""Split the closed skull along its existing lip groove and line the opening."""

import numpy as np


SIDES = 136
RING = SIDES + 1
LIP = 46


def cap_faces(loop, positions, front):
    faces = np.array([(loop[0], a, b) for a, b in zip(loop[1:], loop[2:])])
    a, b, c = positions[faces].transpose(1, 0, 2)
    normals = np.cross(b - a, c - a)
    real = np.linalg.norm(normals, axis=1) > 1.e-9
    faces = faces[real]
    if (normals[real, 2].sum() > 0) != front:
        faces = faces[:, [0, 2, 1]]
    return faces


def shell(vertices, faces, lower):
    columns = np.arange(len(vertices['POSITION'])) % RING
    left_lip = SIDES - LIP
    if lower:
        on_part = (columns >= LIP) & (columns <= left_lip)
        loop = list(range(LIP, left_lip + 1))
    else:
        on_part = (columns <= LIP) | (columns >= left_lip)
        loop = list(range(left_lip, SIDES)) + list(range(LIP + 1))
    rows = faces // RING
    skin = faces[(np.ptp(rows, axis=1) > 0) & on_part[faces].all(axis=1)]
    p = vertices['POSITION']
    ends = [cap_faces(np.array(loop) + start, p, front)
            for start, front in ((0, False), (len(p) - RING, True))]
    remap = np.cumsum(on_part) - 1
    return {name: values[on_part] for name, values in vertices.items()}, remap[np.vstack([skin, *ends])]


def lining(rings, lower):
    right = rings[:, LIP]
    left = rings[:, SIDES - LIP]
    across = np.linspace(0, 1, 11)
    p = left[:, None, :] * (1 - across[None, :, None]) + right[:, None, :] * across[None, :, None]
    longitudinal = np.linspace(0, 1, len(p))[:, None]
    middle = np.sin(np.pi * across)[None, :]
    envelope = np.sin(np.pi * longitudinal) ** .85
    if lower:
        body = np.exp(-((longitudinal - .74) / .215) ** 4) * middle ** 2.8
        p[:, :, 1] += .052 * body * envelope - .050 * middle * envelope
        tone = .55 + .29 * body + .065 * np.sin(longitudinal * 89) * middle
    else:
        p[:, :, 1] += (.06 + .011 * np.sin(114 * longitudinal)) * middle * envelope
        tone = .47 + .28 * middle * envelope + .055 * np.cos(longitudinal * 97) * middle
    columns = len(across)
    k = np.arange((len(p) - 1) * columns).reshape(-1, columns)[:, :-1].ravel()
    faces = np.concatenate((
        np.stack((k, k + columns, k + 1), axis=1),
        np.stack((k + 1, k + columns, k + columns + 1), axis=1),
    ))
    if not lower:
        faces = faces[:, [0, 2, 1]]
    color = tone[..., None] * np.array([.121, .046, .039])
    color[:, (0, -1)] *= .50
    return p.reshape(-1, 3), faces, color.reshape(-1, 3)


def throat(rings):
    lip = rings[np.argmin(abs(rings[:, LIP, 2] - 3.41)), LIP]
    across = np.linspace(-1., 1., 17)
    down = np.linspace(0., 1., 9)
    recess = np.sin(np.pi * down[:, None])
    width = 1 - across[None, :] ** 2
    x = lip[0] * (.92 - .38 * recess) * across[None, :]
    y = lip[1] + (.043 + .025 * width) * (1 - 2 * down[:, None])
    z = lip[2] - .11 * width - .17 * recess
    p = np.stack((x, y, z), axis=-1)
    columns = len(across)
    k = np.arange((len(down) - 1) * columns).reshape(-1, columns)[:, :-1].ravel()
    f = np.concatenate((np.stack((k, k + columns, k + 1), axis=1),
                        np.stack((k + 1, k + columns, k + columns + 1), axis=1)))
    color = np.broadcast_to([.029, .011, .009], p.shape)
    lower = np.broadcast_to(down[:, None], x.shape)
    return p.reshape(-1, 3), f, color.reshape(-1, 3), lower.ravel()


def lower_teeth(attributes, faces, lip):
    p = attributes['POSITION'].copy().reshape(-1, 60, 3)
    p[:, :, 0] *= .78
    p[:, :, 2] -= .035
    tooth_base = np.interp(p[:, :, 2], lip[:, 2], lip[:, 1]) - .015
    p[:, :, 1] = tooth_base + (p[:, :, 1].max(axis=1, keepdims=True) - p[:, :, 1]) * .65
    return p.reshape(-1, 3), faces[:, [0, 2, 1]]
