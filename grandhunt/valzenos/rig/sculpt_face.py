"""A continuous armored skull and its closed bite in both Valzenos poses."""

import numpy as np
from scipy.interpolate import PchipInterpolator


PROFILE = [
    # Forward, half-width, crown, and lower jaw in the four-foot stance.
    (.080, .030, -.011, -.066),
    (.103, .041, .000, -.070),
    (.123, .052, .007, -.074),
    (.139, .056, .001, -.070),
    (.151, .053, -.001, -.066),
    (.162, .049, -.006, -.062),
    (.171, .042, -.009, -.059),
    (.181, .032, -.014, -.056),
    (.193, .027, -.019, -.055),
    (.201, .025, -.022, -.055),
    (.206, .022, -.025, -.054),
    (.210, .017, -.028, -.052),
    (.213, .010, -.033, -.049),
    (.215, .0020, -.039, -.046),
]


def fade(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, weight):
    return a + (b - a) * weight[:, None]


def lifted_head(points):
    """Keep the closed mouth and horns in their skull frame in the spread pose."""
    out = points.copy()
    f, _, u = points.T
    hinge_f, hinge_up = .116, -.049
    twist = np.radians(6.5)
    out[:, 0] = hinge_f + (f - hinge_f) * np.cos(twist) - (u - hinge_up) * np.sin(twist) - .006
    out[:, 2] = hinge_up + (u - hinge_up) * np.cos(twist) + (f - hinge_f) * np.sin(twist) + .032
    return out


def ring_faces(rows, sides):
    station = np.arange(rows - 1)[:, None] * sides
    a = (station + np.arange(sides)).ravel()
    b = (station + (np.arange(sides) + 1) % sides).ravel()
    rear = rows * sides
    front = rear + 1
    cap_rear = np.arange(sides)
    cap_front = (rows - 1) * sides + cap_rear
    return np.vstack([
        np.column_stack((a, b, a + sides)),
        np.column_stack((b, b + sides, a + sides)),
        np.column_stack((np.full(sides, rear), np.roll(cap_rear, -1), cap_rear)),
        np.column_stack((np.full(sides, front), cap_front, np.roll(cap_front, -1))),
    ]).astype("<u4")


def scale_relief(f, angle):
    """Give the facial skin small, irregular scales with shallow borders."""
    jx = f * 239 + .20 * np.sin(angle * 11)
    jy = angle / (2 * np.pi) * 61
    floor_x, floor_y = np.floor(jx), np.floor(jy)
    nearest, second = np.full(len(f), np.inf), np.full(len(f), np.inf)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            x, y = floor_x + dx, floor_y + dy
            phase = (y % 61) * 71.17 + x * 39.79
            h1 = np.sin(phase) * 3185.797
            h2 = np.sin(phase * 1.71 + 1.83) * 2539.185
            dist = (jx - x - .2 - .6 * (h1 % 1)) ** 2 + (jy - y - .2 - .6 * (h2 % 1)) ** 2
            second = np.minimum(second, np.maximum(nearest, dist))
            nearest = np.minimum(nearest, dist)
    return fade(.013, .285, second - nearest) * (1 - .22 * fade(.13, .58, nearest))


def sculpt_face(append):
    data = np.array(PROFILE)
    sides = 160
    # Give the blunt bevel a higher sample density than the long neck sections.
    stations = np.r_[np.linspace(data[0, 0], .202, 102, endpoint=False),
                     np.linspace(.202, data[-1, 0], 24)]
    width, top, base = PchipInterpolator(data[:, 0], data[:, 1:], axis=0)(stations).T
    theta = np.tile(np.arange(sides) * (2 * np.pi / sides), len(stations))
    f = np.repeat(stations, sides)
    w = np.repeat(width, sides)
    hi, lo = np.repeat(top, sides), np.repeat(base, sides)
    vertical, horizontal = np.sin(theta), np.cos(theta)
    across = np.arcsin(np.clip(vertical, -1, 1))
    # Flat cheek panels and a shallow nasal bridge rather than a rounded pad.
    crown = np.sign(vertical) * abs(vertical) ** .71
    breadth = np.sign(horizontal) * abs(horizontal) ** .66
    chin_taper = fade(.18, .97, -vertical) * fade(.141, .209, f)
    jaw_taper = 1 - .102 * fade(.14, .97, -vertical) - .16 * chin_taper
    l = w * breadth * jaw_taper
    u = (hi + lo) * .5 + (hi - lo) * .5 * crown + .0055 * chin_taper
    muzzle = fade(.172, .210, f)
    u += .0036 * muzzle * fade(.49, .84, vertical) * (abs(horizontal) - .54)
    points = np.column_stack((f, l, u))

    depth = scale_relief(f, theta)
    variation = .94 + depth * .15 + np.sin(f * 84 - theta * 3) * .07
    color = np.array([.166, .176, .193]) * variation[:, None]
    surface = np.column_stack((np.zeros(len(f)), horizontal, vertical))
    # Surface offsets on the bevel turn with the muzzle's front plane.
    bluntness = fade(.202, .215, f)
    surface *= (1 - .70 * bluntness)[:, None]
    surface[:, 0] = bluntness * .92
    offset = depth * .0010 * (1 - .87 * bluntness)

    # A single dry seam follows the jaw. The cheek and mandible meet under it.
    seam_height = -.046 - .0036 * fade(.146, .202, f) + .0032 * fade(.201, .215, f)
    seam_height += .0010 * np.sin(np.clip((f - .132) / .083, 0, 1) * np.pi)
    ending = fade(.118, .139, f)
    seam = (1 - fade(.00055, .0021, abs(u - seam_height))) * ending
    lip = (1 - fade(.001, .003, abs(u - seam_height - .0032))) * ending
    chin = fade(.44, .93, -vertical) * fade(.121, .197, f)
    color = mix(color, np.array([.132, .143, .166]), chin * .23)
    color = mix(color, np.array([.069, .067, .067]), seam * .86)
    offset += lip * .00068 - seam * .00172

    # Eye sockets face forward over the outside of the raised cheek.
    x = (f - .168) / .0125
    y = (across - .400 + .18 * x) / .139
    socket = 1 - fade(.77, 1.32, np.hypot(x, y))
    brow = (1 - fade(.22, .76, abs(y - 1))) * (1 - fade(.68, 1.24, abs(x)))
    pupil = 1 - fade(.081, .20, abs(x + .065 * y))
    iris = 1 - fade(.63, .91, np.hypot(x * 1.56, y * 1.10))
    cheek = fade(.130, .157, f) * (1 - fade(.168, .186, f))
    cheek *= fade(-.34, -.11, across) * (1 - fade(.35, .64, across))
    points[:, 1] += np.sign(l) * .0044 * cheek
    points[:, 0] += .0028 * cheek * fade(-.21, .42, across)
    offset += .0038 * brow - .0028 * socket + .00082 * iris
    color = mix(color, np.array([.058, .061, .067]), socket * .98)
    color = mix(color, np.array([.55, .34, .116]), iris)
    color = mix(color, np.array([.038, .032, .027]), iris * pupil)

    # Shallow diagonal nares sit on the two planar sides of the muzzle.
    nx = (f - .2035) / .007
    ny = (across - .51 + nx * .30) / .139
    nare_distance = np.hypot(nx, ny)
    nostril = 1 - fade(.43, 1.08, nare_distance)
    rim = fade(.75, 1.03, nare_distance) * (1 - fade(1.07, 1.41, nare_distance))
    offset += .00042 * rim - nostril * .00178
    color = mix(color, np.array([.055, .055, .062]), nostril * .93)

    nose_ridge = (1 - fade(.032, .18, abs(across - (.63 + (f - .160) * 5.6))))
    nose_ridge *= fade(.142, .165, f) * (1 - fade(.202, .216, f))
    forehead = fade(.80, .97, vertical) * fade(.110, .126, f) * (1 - fade(.161, .186, f))
    fracture = 1 - fade(.00055, .00175, np.abs(f - (.143 - .22 * abs(l))))
    crest = forehead * (1 - .75 * fracture)
    offset += .0019 * nose_ridge + .0031 * crest
    color += (crest * .89 + nose_ridge * .54)[:, None] * np.array([.045, .049, .056])

    scar = 1 - fade(.0005, .0019, abs(f - (.139 + .020 * (across - .31))))
    scar *= (l < 0) * fade(.27, .44, across) * (1 - fade(.94, 1.14, across))
    color = mix(color, np.array([.254, .218, .208]), scar * .64)
    offset -= .00125 * scar

    points += surface * offset[:, None]
    caps = np.array([[stations[0] - .001, 0, (top[0] + base[0]) * .5],
                     [stations[-1] + .0003, 0, (top[-1] + base[-1]) * .5]])
    points = np.vstack((points, caps))
    color = np.vstack((color, [.160, .169, .184], [.164, .173, .188]))
    append(points, lifted_head(points), color, ring_faces(len(stations), sides))
