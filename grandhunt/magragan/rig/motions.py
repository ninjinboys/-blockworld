"""Joint placement and key poses for the Magragan GLB. Units are GLB units and radians."""

from dataclasses import dataclass, field
from math import cos, pi, sin, sqrt, tau

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation


JOINTS = {
    'Root': (None, (0., 0., 0.)),
    'Pelvis': ('Root', (0., 1.93, -.75)),
    'Chest': ('Pelvis', (0., 2.45, .67)),
    'Neck': ('Chest', (0., 2.75, 1.65)),
    'Head': ('Neck', (0., 2.70, 2.51)),
    'Jaw': ('Head', (0., 2.34, 2.97)),
    'TailBase': ('Pelvis', (0., 2.16, -1.18)),
    'TailMid': ('TailBase', (0., 2.05, -2.04)),
    'TailOuter': ('TailMid', (0., 1.76, -3.02)),
    'TailFan': ('TailOuter', (0., 1.34, -4.05)),
}
SIDES = (('R', 1), ('L', -1))
WING_PARTS = ('Shoulder', 'Elbow', 'Wrist', 'Wingtip')
LEG_PARTS = ('Thigh', 'Shin', 'Foot')
FOLDED = {}
for side, sign in SIDES:
    parent = 'Chest'
    for part, opened, folded in zip(
        WING_PARTS,
        ((1.22, 3.02, .53), (2.42, 3.30, .97), (3.58, 3.65, .66), (4.49, 4.00, -1.27)),
        ((1.16, 3.03, .40), (1.64, 3.16, .12), (1.96, 3.63, -1.33), (2.27, 3.86, -2.73)),
    ):
        name = part + side
        JOINTS[name] = (parent, (sign * opened[0], *opened[1:]))
        FOLDED[name] = np.array((sign * folded[0], *folded[1:]))
        parent = name
    parent = 'Pelvis'
    for part, (x, y, z) in zip(LEG_PARTS, ((.99, 1.99, -.77), (1.02, 1.24, -.59), (1.14, .44, -1.13))):
        JOINTS[part + side] = (parent, (sign * x, y, z))
        parent = part + side

PIVOTS = {name: np.array(pivot) for name, (_, pivot) in JOINTS.items()}
TAIL = ('TailBase', 'TailMid', 'TailOuter', 'TailFan')


def smooth(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def curve(*knots):
    return PchipInterpolator(*zip(*knots))


def transform(p, r=None):
    m = np.eye(4)
    m[:3, 3] = p
    if r is not None:
        m[:3, :3] = r
    return m


def unit(v):
    return v / np.linalg.norm(v)


def aim(source, target):
    a, b = unit(source), unit(target)
    axis = np.cross(a, b)
    sine = np.linalg.norm(axis)
    if sine < 1.e-8:
        return np.eye(3)
    return Rotation.from_rotvec(axis * np.arctan2(sine, a @ b) / sine).as_matrix()


@dataclass
class Pose:
    shift: tuple = (0., 0., 0.)
    spread: float = 0.
    bends: dict = field(default_factory=dict)
    feet: dict = field(default_factory=dict)

    def turn(self, name, pitch=0., yaw=0., roll=0.):
        self.bends[name] = (pitch, yaw, roll)

    def wing(self, side, lift, sweep=0., hinge=0., lag=0.):
        sign = dict(SIDES)[side]
        self.turn('Shoulder' + side, -.11 * lift, sign * sweep, sign * lift)
        self.turn('Elbow' + side, .10 * lift, sign * (.16 * sweep + .19 * hinge), sign * hinge)
        self.turn('Wrist' + side, .22 * lag, -sign * .18 * sweep, sign * lag)
        self.turn('Wingtip' + side, -.16 * lag, sign * .07 * hinge, sign * .65 * lag)

    def tail(self, t, yaw, pitch=.02):
        for i, joint in enumerate(TAIL):
            self.turn(joint, pitch * sin(tau * (t - .05 * i + .15)),
                      yaw * (.52 + .145 * i) * sin(tau * (t - .065 * i)))


def blend(a, b, weight):
    def interpolate(x, y):
        return tuple(np.asarray(x) * (1 - weight) + np.asarray(y) * weight)

    out = Pose(interpolate(a.shift, b.shift), a.spread * (1 - weight) + b.spread * weight)
    for name in a.bends.keys() | b.bends.keys():
        out.bends[name] = interpolate(a.bends.get(name, (0.,) * 3), b.bends.get(name, (0.,) * 3))
    for side in a.feet.keys() | b.feet.keys():
        out.feet[side] = interpolate(a.feet.get(side, (0.,) * 4), b.feet.get(side, (0.,) * 4))
    return out


def solve_leg(world, side, foot):
    names = [part + side for part in LEG_PARTS]
    rest_hip, rest_knee, rest_ankle = (PIVOTS[name] for name in names)
    pelvis = world['Pelvis'] @ transform(-PIVOTS['Pelvis'])
    hip = pelvis[:3, :3] @ rest_hip + pelvis[:3, 3]
    height, stride, outward, pitch = foot
    target = rest_ankle + (np.sign(rest_ankle[0]) * outward, height, stride)
    a, b = np.linalg.norm(rest_knee - rest_hip), np.linalg.norm(rest_ankle - rest_knee)
    axis = unit(target - hip)
    distance = np.clip(np.linalg.norm(target - hip), abs(a - b) + .001, a + b - .001)
    ankle = hip + axis * distance
    bend = rest_knee - rest_hip
    pole = unit(bend - axis * (axis @ bend))
    along = (a * a - b * b + distance * distance) / (2 * distance)
    knee = hip + axis * along + pole * sqrt(max(0., a * a - along * along))
    world[names[0]] = transform(hip, aim(rest_knee - rest_hip, knee - hip))
    world[names[1]] = transform(knee, aim(rest_ankle - rest_knee, ankle - knee))
    world[names[2]] = transform(ankle, Rotation.from_euler('x', pitch).as_matrix())


def frame(pose):
    world = {'Root': transform(pose.shift)}
    for name, (parent, _) in JOINTS.items():
        if name == 'Root' or name[: -1] in LEG_PARTS:
            continue
        rest = PIVOTS[name]
        pivot = rest * pose.spread + FOLDED[name] * (1 - pose.spread) if name in FOLDED else rest
        r = Rotation.from_euler('xyz', pose.bends.get(name, (0., 0., 0.))).as_matrix()
        delta = world[parent] @ transform(-PIVOTS[parent])
        world[name] = delta @ transform(pivot + r @ (rest - pivot), r)
    for side, _ in SIDES:
        solve_leg(world, side, pose.feet.get(side, (0., 0., 0., 0.)))
    return np.stack([np.linalg.solve(world[parent], world[name]) if parent else world[name]
                     for name, (parent, _) in JOINTS.items()])


def idle(t):
    swell = .5 - .5 * cos(tau * t)
    glance = sin(tau * t)
    p = Pose((.014 * glance, .018 * swell, 0.))
    p.turn('Chest', -.042 * swell, 0., -.012 * glance)
    p.turn('Neck', .023 * swell, .060 * glance)
    p.turn('Head', .009 * swell, .020 * glance, -.010 * glance)
    p.turn('Jaw', .011 * swell)
    p.tail(t, .037, .008)
    for side, sign in SIDES:
        p.wing(side, .021 * swell + sign * .010 * glance, .015 * swell, -.018 * swell, .017 * swell)
    return p


def step(phase, stride=.62, stance=.65, clearance=.21):
    phase %= 1.
    if phase < stance:
        return (0., stride * (.5 - phase / stance), 0., 0.)
    s = (phase - stance) / (1 - stance)
    lift = sin(pi * s) ** 2
    return (clearance * lift, stride * (smooth(0, 1, s) - .5), .037 * lift, .32 * lift * sin(tau * s))


def walk(t):
    support = sin(tau * (t + .11))
    rise = .5 - .5 * cos(2 * tau * t + .24)
    p = Pose((.097 * support, -.138 + .058 * rise, -.023 * sin(2 * tau * t)))
    p.turn('Pelvis', .018, .038 * support, -.045 * support)
    p.turn('Chest', .015 + .034 * rise, -.045 * support, .036 * support)
    p.turn('Neck', -.027 - .029 * rise, .025 * support)
    p.turn('Head', -.014 + .018 * rise, -.016 * support, -.013 * support)
    p.tail(t - .095, .086, .020)
    for side, offset in (('R', 0.), ('L', .5)):
        p.feet[side] = step(t + offset)
        p.wing(side, .024 * sin(tau * (t + offset - .10)), .027, -.014, -.026 * support)
    return p


COIL = curve((0, 0), (.17, .52), (.27, 1), (.40, 0), (1, 0))
CALL = curve((0, 0), (.22, 0), (.37, .93), (.53, 1), (.68, .77), (.84, .17), (1, 0))


def roar(t):
    load, call = float(COIL(t)), float(CALL(t))
    shake = .014 * sin(tau * 4.4 * t) * call
    p = Pose((-.026 * call, -.10 * load - .021 * call, -.12 * load), .15 * call)
    p.turn('Pelvis', .062 * load - .049 * call)
    p.turn('Chest', .100 * load - .112 * call, .034 * call)
    p.turn('Neck', .107 * load - .205 * call, -.039 * call)
    p.turn('Head', .048 * load - .080 * call + shake, -.025 * call)
    p.turn('Jaw', .414 * call)
    for side, sign in SIDES:
        p.wing(side, .126 * call - .039 * load + sign * shake, -.104 * call, .084 * call, -.040 * call)
    for i, joint in enumerate(TAIL):
        p.turn(joint, .031 * call, (.042 + .018 * i) * (load - call))
    return p


WINDUP = curve((0, 0), (.13, .20), (.31, 1), (.43, .40), (.53, 0), (1, 0))
LUNGE = curve((0, 0), (.32, 0), (.47, 1), (.55, .81), (.70, .44), (1, 0))
SNAP = curve((0, 0), (.21, .13), (.41, 1), (.50, .02), (.67, .09), (1, 0))


def bite(t):
    wind, strike, jaw = map(float, (WINDUP(t), LUNGE(t), SNAP(t)))
    p = Pose((-.055 * wind + .055 * strike, -.088 * wind - .173 * strike, -.139 * wind + .312 * strike))
    p.turn('Pelvis', -.027 * wind + .052 * strike, -.059 * wind + .040 * strike)
    p.turn('Chest', -.066 * wind + .101 * strike)
    p.turn('Neck', -.158 * wind - .081 * jaw + .116 * strike)
    p.turn('Head', -.030 * wind + .034 * strike)
    p.turn('Jaw', .38 * jaw)
    for i, joint in enumerate(TAIL):
        p.turn(joint, -.062 * strike, (.050 + .016 * i) * (wind - .77 * strike))
    for side, sign in SIDES:
        p.wing(side, -.101 * strike + sign * .048 * wind, .033 * wind, .040 * strike, -.027 * strike)
    return p


SLAM_LOAD = curve((0, 0), (.14, .31), (.36, 1), (.46, .65), (.55, 0), (1, 0))
SLAM_HIT = curve((0, 0), (.40, 0), (.54, 1), (.63, .72), (.79, .18), (1, 0))
SLAM_OPEN = curve((0, 0), (.34, .63), (.49, .70), (.65, .46), (1, 0))


def wing_slam(t):
    load, hit, spread = map(float, (SLAM_LOAD(t), SLAM_HIT(t), SLAM_OPEN(t)))
    p = Pose((-.119 * load + .24 * hit, -.086 * load - .19 * hit, -.115 * load + .13 * hit), spread)
    p.turn('Pelvis', .04 * hit, -.072 * load + .105 * hit, .057 * load - .074 * hit)
    p.turn('Chest', .069 * hit, -.183 * load + .228 * hit, .13 * load - .26 * hit)
    p.turn('Neck', -.090 * hit, .107 * load - .18 * hit, .035 * hit)
    p.turn('Head', .12 * hit, .048 * load)
    p.turn('Jaw', .096 * hit)
    p.wing('R', .54 * load - .55 * hit, .31 * load - .16 * hit, .23 * load - .16 * hit, -.22 * hit)
    p.wing('L', -.08 * load + .21 * hit, .25 * spread, -.11 * hit, .14 * hit)
    for i, joint in enumerate(TAIL):
        p.turn(joint, .030 * load - .068 * hit, (.13 + .012 * i) * (load - hit))
    return p


# A long lifting stroke and a short, forceful downstroke.
BEAT = curve((0, .21), (.17, .44), (.35, .47), (.49, -.12), (.63, -.47), (.82, -.27), (1, .21))


def fly(t):
    beat = float(BEAT(t))
    air = 1.13 - .17 * cos(tau * (t - .15))
    glide = sin(tau * (t - .16))
    p = Pose((.055 * glide, air, .075 * sin(tau * t)), 1.)
    p.turn('Pelvis', -.045 * glide, 0., .055 * glide)
    p.turn('Chest', .059 * beat, .023 * glide, -.018 * glide)
    p.turn('Neck', -.043 * beat, -.018 * glide)
    p.turn('Head', .018 * beat, -.015 * glide)
    p.tail(t - .15, .041, .060)
    for side, sign in SIDES:
        p.wing(side, beat + .036 * sign * glide, .08 + .16 * beat,
               .14 * sin(tau * (t - .20)), .17 * sin(tau * (t - .33)))
        p.feet[side] = (air + .46 + .043 * sign * glide, -.45 + .10 * beat, -.115, .68 + .09 * glide)
    return p


SPREAD = curve((0, 0), (.18, .10), (.35, .76), (.53, 1), (1, 1))
LIFT = curve((0, 0), (.32, -.259), (.47, -.201), (.56, .065), (.74, .91), (1, 1.14))
LAUNCH_WING = curve((0, 0), (.22, .22), (.44, .54), (.63, -.43), (.79, -.23), (1, .21))
TOES = curve((0, 0), (.52, 0), (.61, .23), (.77, .97), (1, 1))


def takeoff(t):
    spread, lift, stroke, toes = map(float, (SPREAD(t), LIFT(t), LAUNCH_WING(t), TOES(t)))
    p = Pose((-.033 * stroke, lift, .20 * toes), spread)
    p.turn('Pelvis', .085 * (spread - toes) - .21 * toes)
    p.turn('Chest', .092 * (spread - toes) - .104 * toes)
    p.turn('Neck', -.092 * spread + .10 * toes)
    p.turn('Head', -.039 * spread)
    p.turn('Jaw', .084 * (spread - toes))
    for i, joint in enumerate(TAIL):
        p.turn(joint, .115 * toes * (.80 + .07 * i), -.025 * spread)
    for side, sign in SIDES:
        p.wing(side, stroke + sign * .035 * spread, -.09 * spread, .25 * stroke, -.105 * stroke)
        p.feet[side] = (toes * (.50 + max(lift, 0.)) + sign * .032 * toes, -.45 * toes, -.115 * toes, .80 * toes)
    return blend(p, fly(0), smooth(.78, 1., t))


DESCENT = curve((0, 1.03), (.24, .68), (.42, .23), (.52, -.17), (.63, -.28), (.76, -.13), (1, 0))
BRAKE = curve((0, .21), (.19, .36), (.36, .47), (.50, .19), (.65, -.075), (1, 0))
FOLD = curve((0, 1), (.50, 1), (.63, .86), (.80, .23), (1, 0))


def landing(t):
    air, brake, spread = map(float, (DESCENT(t), BRAKE(t), FOLD(t)))
    flare = sin(pi * smooth(.07, .67, t))
    compress = smooth(.39, .58, t) * (1 - smooth(.65, 1., t))
    p = Pose((.06 * compress, air, -.08 * flare + .105 * compress), spread)
    p.turn('Pelvis', -.08 * flare + .029 * compress, .049 * compress)
    p.turn('Chest', -.16 * flare + .17 * compress)
    p.turn('Neck', .10 * flare - .098 * compress)
    p.turn('Head', -.055 * compress)
    for i, joint in enumerate(TAIL):
        p.turn(joint, -.142 * flare + .061 * compress, -.021 * i * compress)
    for side, sign in SIDES:
        tuck = 1 - smooth(.12, .44 + sign * .027, t)
        height = max(0., air) * (1 - smooth(.32, .49 + sign * .027, t)) + tuck * .46
        p.feet[side] = (height, -.45 * tuck, -.115 * tuck, .68 * tuck - .14 * flare * (1 - tuck))
        p.wing(side, brake + .046 * sign * flare, -.31 * flare + .09 * compress,
               .20 * flare - .19 * compress, .16 * flare)
    return blend(fly(0), p, smooth(0, .16, t))


CLIPS = {
    'Idle': (4.0, idle),
    'Walk': (1.78, walk),
    'Roar': (2.92, roar),
    'Bite': (1.55, bite),
    'WingSlam': (2.36, wing_slam),
    'Takeoff': (2.4, takeoff),
    'Fly': (1.68, fly),
    'Land': (2.73, landing),
}
