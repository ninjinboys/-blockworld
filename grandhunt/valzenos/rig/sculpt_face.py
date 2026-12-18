"""The continuous skull, mandible and facial details for both Valzenos poses."""

import numpy as np
from scipy.interpolate import PchipInterpolator


UPPER = [
    # Forward, half-width, crown, and underside in the four-foot stance.
    (.080, .028, -.012, -.061),
    (.101, .038, -.001, -.055),
    (.122, .047, .005, -.053),
    (.136, .050, .003, -.049),
    (.151, .049, .000, -.047),
    (.163, .046, -.006, -.045),
    (.174, .036, -.014, -.044),
    (.191, .026, -.019, -.045),
    (.205, .023, -.023, -.046),
    (.214, .019, -.026, -.047),
    (.221, .010, -.030, -.047),
    (.223, .002, -.035, -.044),
]

LOWER = [
    (.094, .021, -.055, -.073),
    (.115, .037, -.050, -.080),
    (.134, .042, -.049, -.082),
    (.151, .034, -.048, -.071),
    (.169, .027, -.047, -.063),
    (.186, .022, -.048, -.060),
    (.199, .018, -.049, -.057),
    (.209, .014, -.050, -.056),
    (.213, .007, -.051, -.054),
    (.216, .002, -.052, -.0535),
]


def fade(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, weight):
    return a + (b - a) * weight[:, None]


def lifted_head(points, jaw=False):
    """Turn skull and mandible around the same hinge in the spread pose."""
    out = points.copy()
    f, _, u = points.T
    hinge_f, hinge_up = .116, -.049
    twist = np.radians(11 if not jaw else 10)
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


def skin_loft(profile, upper, resolution=None):
    """Loft cut cross-sections and fit the eye sockets and facial scales."""
    data = np.array(profile)
    rows, sides = resolution or ((118, 144) if upper else (74, 100))
    stations = np.linspace(data[0, 0], data[-1, 0], rows)
    width, top, lower = PchipInterpolator(data[:, 0], data[:, 1:], axis=0)(stations).T
    angle = np.tile(np.arange(sides) * (2 * np.pi / sides), rows)
    f = np.repeat(stations, sides)
    w = np.repeat(width, sides)
    hi = np.repeat(top, sides)
    lo = np.repeat(lower, sides)
    height = (hi - lo) * .5
    vertical = np.sin(angle)
    horizontal = np.cos(angle)
    upper_side = (vertical + 1) * .5
    # The flatter palate meets a beveled cheek. Preserve a broad skull behind the eyes.
    crown = np.sign(vertical) * abs(vertical) ** (.86 if upper else .84)
    breadth = np.sign(horizontal) * abs(horizontal) ** .85
    l = w * breadth * (1 - (.085 if upper else .12) * upper_side)
    u = (hi + lo) * .5 + height * crown
    points = np.column_stack((f, l, u))
    across = np.arcsin(np.clip(vertical, -1, 1))
    surface = np.column_stack((np.zeros(len(f)), horizontal, vertical))
    # Close-set polygonal scale borders, stretched along the jaw.
    lattice_f = f * 250 + .16 * np.sin(across * 23)
    lattice_l = angle * 11 + .28 * np.sin(f * 97)
    cells = np.sin(np.pi * lattice_f) ** 2 + np.sin(np.pi * lattice_l) ** 2
    scales = fade(.68, 1.93, cells)
    striation = np.sin(f * 810 + angle * 26) * np.sin(f * 340 - angle * 57)
    volume = .00088 * scales + .00025 * striation
    skin = np.array([.151, .166, .188]) if upper else np.array([.154, .162, .175])
    variations = .90 + .21 * scales + .054 * np.sin(f * 83 + angle * 3.2) + .045 * striation
    color = skin * variations[:, None]
    gum = 1 - fade(.07, .35, (vertical + 1) * .5 if upper else (1 - vertical) * .5)
    color = mix(color, np.array([.064, .054, .055]), gum * (.63 if upper else .43))
    lip = (1 - fade(.026, .140, np.abs(vertical - (-.57 if upper else .61)))) * fade(.103, .140, f)
    color = mix(color, np.array([.068, .070, .077]), lip * .83)

    if upper:
        # Small eyes recessed under solid brows. The front edges of the sockets
        # are wider than the muzzle so the gaze reads from directly ahead.
        x = (f - .168) / .0135
        y = (across - .50 + .12 * x) / .149
        socket = np.hypot(x, y)
        inset = 1 - fade(.70, 1.32, socket)
        brow = (1 - fade(.18, .70, np.abs(y - .99))) * (1 - fade(.73, 1.23, np.abs(x)))
        lid = (1 - fade(.73, .97, np.hypot(x * 1.03, y * 1.22)))
        iris = 1 - fade(.54, .82, np.hypot(x * 1.65, y * 1.15))
        pupil = 1 - fade(.075, .19, np.abs(x + .065 * y))
        volume += .0030 * brow - .00210 * inset + .00076 * iris
        # A forward cheek break angles the eye socket toward the hunter.
        cheek = fade(.142, .164, f) * (1 - fade(.174, .190, f))
        cheek *= fade(.10, .32, across) * (1 - fade(.65, .88, across))
        points[:, 1] += np.sign(l) * .0032 * cheek
        points[:, 0] += .0032 * cheek * fade(.25, .75, across)
        color = mix(color, np.array([.051, .054, .059]), inset * .97)
        color = mix(color, np.array([.104, .096, .081]), lid)
        color = mix(color, np.array([.63, .388, .136]), iris)
        color = mix(color, np.array([.044, .036, .029]), iris * pupil)
        # Angled nostrils are shallow slits in the wedge, above the lip seam.
        nx = (f - .211) / .0066
        ny = (across - .58 + nx * .22) / .135
        nostril = 1 - fade(.43, 1.12, np.hypot(nx, ny))
        volume -= .00155 * nostril
        color = mix(color, np.array([.045, .046, .051]), nostril * .91)
        # Iron-gray plates blend into the pebbled muzzle instead of sitting over the eyes.
        ridge = fade(.80, .98, vertical) * fade(.101, .125, f) * (1 - fade(.179, .210, f))
        crown_marks = 1 - fade(.075, .22, abs(np.sin((f + .09 * abs(l)) * 240)))
        color += np.array([.044, .047, .052]) * (ridge * (1 - crown_marks * .60))[:, None]
        volume += .0029 * ridge * (1 - .48 * crown_marks)
        # An angled bony ridge runs from either brow into the nostril line.
        line = abs(across - (.84 + (f - .152) * 5.5))
        bones = (1 - fade(.025, .14, line)) * fade(.127, .148, f) * (1 - fade(.191, .207, f))
        volume += .0025 * bones
        color += np.array([.048, .047, .049]) * bones[:, None]
        cut = (1 - fade(.00056, .0021, abs(f - (.133 + .018 * (across - .41)))))
        cut *= (l < 0) * fade(.57, .71, across) * (1 - fade(1.03, 1.21, across))
        volume -= cut * .0018
        color = mix(color, np.array([.26, .222, .207]), cut * .76)

    if not upper:
        volume *= .57
        color += np.array([.027, .029, .030]) * (fade(.142, .201, f) * (1 - gum))[:, None]
    points += surface * volume[:, None]
    caps = np.array([[stations[0] - .001, 0, (top[0] + lower[0]) * .5],
                     [stations[-1] + .001, 0, (top[-1] + lower[-1]) * .5]])
    return (np.vstack((points, caps)), np.vstack((color, skin, skin * .93)),
            ring_faces(rows, sides))


def teeth(append):
    # A few short teeth catch the light along the mouth seam. The bite reads
    # through the broad jaws, with the roots seated inside the upper palate.
    for sign in (-1, 1):
        for i, (f, l) in enumerate([(.148, .029), (.162, .0275), (.175, .024), (.185, .022),
                                    (.192, .017), (.202, .0155), (.209, .0125)]):
            length = (.0052, .0075, .0034, .0043, .0036, .0020, .0019)[i]
            points = []
            rows, sides = 5, 10
            for t in np.linspace(0, 1, rows):
                radius = (.0026 if i == 1 else .0021) * (1 - t ** 1.35) + .00010
                angle = np.arange(sides) * 2 * np.pi / sides
                points.extend(zip(f - .002 * t * t + np.sin(angle) * radius,
                                  sign * (l - .00065 * t) + np.cos(angle) * radius,
                                  np.full(sides, -.0397 - .0044 * i / 6 - length * t)))
            points.extend([(f, sign * l, -.0382 - .0044 * i / 6),
                           (f - .002, sign * (l - .00065), -.0397 - .0044 * i / 6 - length - .0003)])
            points = np.asarray(points)
            tone = np.array([.51, .470, .386])
            color = np.tile(tone, (len(points), 1))
            append(points, lifted_head(points), color, ring_faces(rows, sides))


def sculpt_face(append):
    for upper, sections in ((True, UPPER), (False, LOWER)):
        points, color, faces = skin_loft(sections, upper)
        if not upper:
            points[:, 2] += .0045 * fade(.126, .204, points[:, 0])
        append(points, lifted_head(points, jaw=not upper), color, faces)
    # Recessed connective tissue closes the back of the mouth across the hinge.
    gum_profile = [(.098, .013, -.047, -.064), (.117, .028, -.046, -.065),
                   (.150, .032, -.045, -.061), (.181, .024, -.045, -.057),
                   (.202, .016, -.047, -.055), (.213, .003, -.048, -.054)]
    gums, _, faces = skin_loft(gum_profile, False, (38, 48))
    angle_mix = fade(-.060, -.046, gums[:, 2])
    spread = mix(lifted_head(gums, jaw=True), lifted_head(gums), angle_mix)
    gums_color = np.tile([.073, .048, .048], (len(gums), 1))
    append(gums, spread, gums_color, faces)
    teeth(append)
