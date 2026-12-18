"""Valzenos's layered skull, projected sockets and closed jaw."""

import numpy as np
from scipy.interpolate import PchipInterpolator


PROFILE = [
    # Forward, half-width, crown and jaw keel in the four-foot stance.
    (.080, .029, -.008, -.066),
    (.103, .041, .006, -.071),
    (.120, .048, .017, -.072),
    (.137, .050, .016, -.067),
    (.151, .051, .011, -.063),
    (.160, .047, .008, -.059),
    (.169, .039, .001, -.054),
    (.181, .031, -.008, -.051),
    (.193, .027, -.013, -.050),
    (.207, .025, -.018, -.049),
    (.221, .023, -.020, -.047),
    (.229, .021, -.023, -.045),
    (.234, .0165, -.027, -.043),
    (.237, .012, -.032, -.042),
    (.2385, .004, -.035, -.040),
    (.239, .001, -.037, -.0385),
]


def fade(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, weight):
    return a + (b - a) * weight[:, None]


def lifted_head(points):
    """Keep the skull and horns in one frame in the spread pose."""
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


def tessellation(x, y, period=None):
    """A staggered array of irregular raised scutes with seams between them."""
    ix, iy = np.floor(x), np.floor(y)
    nearest, second = np.full(len(x), np.inf), np.full(len(x), np.inf)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            gx, gy = ix + dx, iy + dy
            seed_y = gy if period is None else gy % period
            phase = seed_y * 71.17 + gx * 39.79
            h1 = np.sin(phase) * 3185.797
            h2 = np.sin(phase * 1.71 + 1.83) * 2539.185
            distance = (x - gx - .2 - .6 * (h1 % 1)) ** 2 + (y - gy - .2 - .6 * (h2 % 1)) ** 2
            second = np.minimum(second, np.maximum(nearest, distance))
            nearest = np.minimum(nearest, distance)
    return fade(.02, .28, second - nearest) * (1 - .20 * fade(.14, .59, nearest))


def sculpt_face(append):
    data = np.array(PROFILE)
    sides = 180
    stations = np.r_[np.linspace(data[0, 0], .219, 120, endpoint=False),
                     np.linspace(.219, data[-1, 0], 31)]
    width, top, base = PchipInterpolator(data[:, 0], data[:, 1:], axis=0)(stations).T
    theta = np.tile(np.arange(sides) * (2 * np.pi / sides), len(stations))
    f = np.repeat(stations, sides)
    w = np.repeat(width, sides)
    hi, lo = np.repeat(top, sides), np.repeat(base, sides)
    vertical, horizontal = np.sin(theta), np.cos(theta)
    around = np.arcsin(np.clip(vertical, -1, 1))
    flank = np.sign(horizontal)

    # A broad hinge and a narrower, descending muzzle. The lower cross-section
    # flattens into a jaw edge, while the top retains the thick sagittal roof.
    roof = np.interp(vertical, [-1, -.86, -.64, -.31, 0, .40, .66, .83, 1],
                     [-1, -.96, -.79, -.45, -.02, .46, .75, .90, 1])
    cheekbone = fade(-.58, -.36, vertical) * (1 - fade(-.21, .08, vertical))
    cheekbone *= fade(.105, .132, f) * (1 - fade(.169, .190, f))
    jaw_plane = 1 - (.085 + .10 * fade(.152, .219, f)) * fade(.31, 1, -vertical)
    l = w * np.sign(horizontal) * abs(horizontal) ** .74 * jaw_plane + flank * .0028 * cheekbone
    u = (hi + lo) * .5 + (hi - lo) * .5 * roof
    u += .0042 * fade(.151, .205, f) * fade(.22, .99, -vertical)
    wedge = (1 - fade(.17, .58, abs(horizontal))) * fade(.140, .168, f) * (1 - fade(.211, .233, f))
    u += wedge * .0035 * fade(.68, .99, vertical)
    points = np.column_stack((f, l, u))

    small_scutes = tessellation(f * 252 + .16 * np.sin(theta * 11), theta / (2 * np.pi) * 68, 68)
    top_plates = tessellation(f * 77 + .34 * vertical, l * 125 + .46 * np.sin(f * 62))
    bone = fade(.58, .89, vertical) * fade(.102, .123, f) * (1 - fade(.169, .195, f))
    bone += .36 * cheekbone
    bone = np.clip(bone, 0, 1)

    surface = np.column_stack((np.zeros(len(f)), horizontal, vertical))
    tip = fade(.222, .239, f)
    surface *= (1 - .69 * tip)[:, None]
    surface[:, 0] = tip * .95
    offset = small_scutes * .00092 * (1 - tip * .81) + top_plates * bone * .0030
    # Distinct osseous ridges run back from the orbit through the crown.
    ridge_center = .024 + (f - .144) * .102
    temporal_ridge = (1 - fade(.0027, .0078, abs(abs(l) - ridge_center)))
    temporal_ridge *= fade(.109, .123, f) * (1 - fade(.158, .177, f)) * fade(.57, .86, vertical)
    offset += temporal_ridge * .0043
    tint = np.array([.18, .185, .197])
    color = tint * (.89 + .14 * small_scutes + .14 * np.cos(theta + .20)
                    + .044 * np.sin(f * 97 + theta * 6))[:, None]
    color = mix(color, np.array([.254, .248, .242]), bone * (.09 + .61 * top_plates))
    color = mix(color, np.array([.260, .249, .240]), temporal_ridge * .37)
    color = mix(color, np.array([.160, .168, .181]), fade(.50, .96, -vertical) * .54)

    # A swept upper lip forms a shallow overhang over the thinner lower jaw.
    mouth_z = -.047 + .0047 * fade(.167, .221, f) + .0057 * fade(.219, .239, f)
    mouth_z -= .0052 * (1 - fade(.128, .175, f))
    rear_of_lip = fade(.114, .142, f)
    distance = u - mouth_z
    seam = (1 - fade(.00040, .00168, abs(distance))) * rear_of_lip
    lip = (1 - fade(.0010, .00355, abs(distance - .00265))) * rear_of_lip
    offset += lip * .0011 - seam * .0021
    color = mix(color, np.array([.069, .063, .062]), seam * .89)

    # Recess the socket behind an upper bony ledge. The taper ahead of the
    # eye makes both irises visible in the axial view without bulging eyes.
    eye_x = (f - .1655) / .0167
    eye_y = (around - .323 + .243 * eye_x) / .146
    socket_distance = np.hypot(eye_x, eye_y)
    socket = 1 - fade(.69, 1.32, socket_distance)
    iris = 1 - fade(.62, .90, np.hypot(eye_x * 1.47, eye_y * 1.17))
    pupil = 1 - fade(.08, .22, abs(eye_x + .11 * eye_y))
    bone_brow = ((1 - fade(.08, .70, abs(eye_y - .995)))
                 * (1 - fade(.70, 1.22, abs(eye_x))))
    orbit_ridge = (1 - fade(.06, .42, abs(eye_y + .83))) * (1 - fade(.48, 1.34, abs(eye_x)))
    surround = (1 - fade(.13, .50, abs(around - .19))) * fade(.123, .151, f) * (1 - fade(.175, .193, f))
    points[:, 1] += flank * .0044 * surround
    points[:, 0] += .0019 * surround * fade(.10, .64, around)
    points[:, 0] += .0047 * socket + .0014 * orbit_ridge
    offset += .0040 * bone_brow + .0018 * orbit_ridge - .0028 * socket + .00145 * iris
    color = mix(color, np.array([.081, .083, .089]), socket * .97)
    color = mix(color, np.array([.569, .364, .141]), iris)
    color = mix(color, np.array([.046, .036, .029]), iris * pupil)

    # Behind the nostrils, two diagonal planes converge into the bony bridge.
    nare_x = (f - .227) / .0067
    nare_y = (around - .45 + .32 * nare_x) / .150
    nare_distance = np.hypot(nare_x, nare_y)
    nare = 1 - fade(.51, 1.18, nare_distance)
    nare_rim = fade(.68, 1.02, nare_distance) * (1 - fade(1.22, 1.62, nare_distance))
    groove = (1 - fade(.018, .132, abs(around - (.74 + 7.1 * (f - .180)))))
    groove *= fade(.156, .171, f) * (1 - fade(.215, .232, f))
    offset += .00083 * nare_rim - .0024 * nare + .00205 * groove
    color = mix(color, np.array([.057, .058, .063]), nare * .95)
    color += groove[:, None] * np.array([.035, .037, .041])

    # One healed fracture runs across the temporal bone into the cheek scutes.
    scar = 1 - fade(.00064, .0019, abs(f - (.140 + .024 * (around - .42)
                                             + .0015 * np.sin(around * 26))))
    scar *= (l < 0) * fade(.17, .34, around) * (1 - fade(.97, 1.21, around))
    color = mix(color, np.array([.28, .228, .207]), scar * .58)
    offset -= scar * .00140

    points += surface * offset[:, None]
    caps = np.array([[stations[0] - .001, 0, (top[0] + base[0]) * .5],
                     [stations[-1] + .00035, 0, (top[-1] + base[-1]) * .5]])
    points = np.vstack((points, caps))
    color = np.vstack((color, [.160, .169, .184], [.177, .179, .187]))
    append(points, lifted_head(points), color, ring_faces(len(stations), sides))
