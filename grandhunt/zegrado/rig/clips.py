"""Skeletal poses for the Zegrado model. Positions use the GLB's rest coordinates."""

from dataclasses import dataclass, field
from math import cos, pi, sin, sqrt, tau

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation


JOINTS = {
    "Root": (None, (0., 0., 0.)),
    "Pelvis": ("Root", (0., -.291, .082)),
    "Chest": ("Pelvis", (0., -.230, .510)),
    "NeckBase": ("Chest", (0., -.205, .803)),
    "Neck": ("NeckBase", (0., -.168, 1.046)),
    "Head": ("Neck", (0., -.128, 1.250)),
    "Jaw": ("Head", (0., -.149, 1.338)),
    "Tail1": ("Pelvis", (.007, -.321, -.157)),
    "Tail2": ("Tail1", (.016, -.354, -.371)),
    "Tail3": ("Tail2", (-.031, -.401, -.608)),
    "Tail4": ("Tail3", (-.056, -.423, -.832)),
    "Tail5": ("Tail4", (-.020, -.433, -1.048)),
}
TAIL = ("Tail1", "Tail2", "Tail3", "Tail4", "Tail5")
LEGS = {}
for side, sign in (("L", -1), ("R", 1)):
    for family, parent, points in (
        ("Fore", "Chest", ((.191, -.232, .611), (.320, -.447, .509),
                           (.338, -.565, .690), (.365, -.623, .807))),
        ("Hind", "Pelvis", ((.177, -.270, .114), (.304, -.453, .211),
                            (.350, -.561, .033), (.359, -.625, .156))),
    ):
        key = family + side
        chain = tuple(key + joint for joint in ("Upper", "Lower", "Foot", "Toes"))
        LEGS[key] = chain
        for name, (x, y, z) in zip(chain, points, strict=True):
            JOINTS[name] = (parent, (x * sign, y, z))
            parent = name

PIVOTS = {name: np.asarray(point) for name, (_, point) in JOINTS.items()}
REST_OFFSETS = {
    name: PIVOTS[name] - PIVOTS[parent] if parent else PIVOTS[name]
    for name, (parent, _) in JOINTS.items()
}
STRIDE_ORDER = ("HindL", "ForeL", "HindR", "ForeR")
WALK_DURATION = 4.65
HUNT_DURATION = 4.33


def ease(low, high, value):
    t = np.clip((value - low) / (high - low), 0., 1.)
    return t * t * (3. - 2. * t)


def envelope(t, start, rise, fall, end):
    return ease(start, rise, t) * (1. - ease(fall, end, t))


def curve(*knots):
    time, value = zip(*knots, strict=True)
    track = PchipInterpolator(time, value)
    return lambda t: float(track(np.clip(t, time[0], time[-1])))


def transform(t, r=None):
    matrix = np.eye(4)
    matrix[:3, 3] = t
    if r is not None:
        matrix[:3, :3] = r
    return matrix


def axis_rotation(before, after):
    a = before / np.linalg.norm(before)
    b = after / np.linalg.norm(after)
    perpendicular = np.cross(a, b)
    sine = np.linalg.norm(perpendicular)
    if sine < 1e-9:
        if a @ b > 0:
            return np.eye(3)
        cross = np.cross(a, np.eye(3)[np.argmin(np.abs(a))])
        return Rotation.from_rotvec(pi * cross / np.linalg.norm(cross)).as_matrix()
    return Rotation.from_rotvec(perpendicular * np.arctan2(sine, a @ b) / sine).as_matrix()


@dataclass
class Foot:
    offset: tuple = (0., 0., 0.)
    pitch: float = 0.
    yaw: float = 0.
    curl: float = 0.
    follows_body: bool = False


@dataclass
class Pose:
    shift: tuple = (0., 0., 0.)
    turns: dict = field(default_factory=dict)
    feet: dict = field(default_factory=dict)

    def turn(self, name, pitch=0., yaw=0., roll=0.):
        self.turns[name] = (pitch, yaw, roll)

    def whip(self, phase, strength, vertical=.012):
        for i, name in enumerate(TAIL):
            self.turn(name, vertical*sin(tau*(phase-.12*i)), strength*(.57+.15*i)*sin(tau*(phase-.135*i)))


def plane_basis(direction, normal):
    line = direction / np.linalg.norm(direction)
    return np.column_stack((line, np.cross(normal, line), normal))


def limb_rotation(before, after, rest_normal, normal):
    return plane_basis(after, normal) @ plane_basis(before, rest_normal).T


def leg_frame(world, key, target, soles):
    upper, lower, foot, toes = LEGS[key]
    parent, _ = JOINTS[upper]
    upper_rest, knee_rest, foot_rest = (PIVOTS[joint] for joint in (upper, lower, foot))
    upper_vector = knee_rest - upper_rest
    lower_vector = foot_rest - knee_rest
    upper_length = np.linalg.norm(upper_vector)
    lower_length = np.linalg.norm(lower_vector)
    parent_pose = world[parent]
    hip = (parent_pose @ np.r_[REST_OFFSETS[upper], 1.])[:3]

    paw = Rotation.from_euler("xyz", (target.pitch, target.yaw, 0.)).as_matrix()
    toe_turn = Rotation.from_rotvec((target.curl, 0., 0.)).as_matrix()
    ankle = foot_rest + target.offset
    if target.follows_body:
        ankle = (parent_pose @ np.r_[ankle - PIVOTS[parent], 1.])[:3]
        paw = parent_pose[:3, :3] @ paw
    else:
        pads, toe_share = soles[key]
        digit = pads - REST_OFFSETS[toes]
        soles_curled = pads + ((digit @ toe_turn.T) - digit) * toe_share
        ankle[1] += np.min(pads[:, 1]) - np.min(soles_curled @ paw[1])

    axis = ankle - hip
    distance = np.linalg.norm(axis)
    axis /= max(distance, 1e-9)
    distance = np.clip(distance, abs(upper_length - lower_length) + .002, upper_length + lower_length - .003)
    ankle = hip + axis * distance

    rest_reach = foot_rest - upper_rest
    rest_axis = rest_reach / np.linalg.norm(rest_reach)
    rest_bend = upper_vector - rest_axis * (upper_vector @ rest_axis)
    # Transport the original bend to the new limb axis. The shoulder and
    # shank use the same plane instead of independently twisting to aim.
    transported = axis_rotation(rest_reach, axis) @ rest_bend
    body_bend = parent_pose[:3, :3] @ rest_bend
    pole = transported * .75 + body_bend * .25
    pole -= axis * (pole @ axis)
    pole /= np.linalg.norm(pole)
    normal = np.cross(pole, axis)
    rest_normal = np.cross(rest_bend, rest_axis)
    rest_normal /= np.linalg.norm(rest_normal)

    along = (upper_length**2 - lower_length**2 + distance**2) / (2 * distance)
    knee = hip + along * axis + sqrt(max(0., upper_length**2 - along**2)) * pole
    world[upper] = transform(hip, limb_rotation(upper_vector, knee - hip, rest_normal, normal))
    world[lower] = transform(knee, limb_rotation(lower_vector, ankle - knee, rest_normal, normal))
    world[foot] = transform(ankle, paw)
    world[toes] = world[foot] @ transform(REST_OFFSETS[toes], toe_turn)


def frame(pose, soles):
    world = {"Root": transform(pose.shift)}
    leg_joints = {joint for chain in LEGS.values() for joint in chain}
    for joint, (parent, _) in JOINTS.items():
        if parent is None or joint in leg_joints:
            continue
        tilt = Rotation.from_euler("xyz", pose.turns.get(joint, (0., 0., 0.))).as_matrix()
        world[joint] = world[parent] @ transform(REST_OFFSETS[joint], tilt)

    for key in LEGS:
        leg_frame(world, key, pose.feet.get(key, Foot()), soles)
    return np.stack([
        np.linalg.solve(world[parent], world[joint]) if parent else world[joint]
        for joint, (parent, _) in JOINTS.items()
    ])


WALK_TRAVEL = curve(
    (0., 0.), (.33, .019), (.78, .080), (1.27, .153),
    (1.88, .251), (2.53, .357), (3.18, .458), (3.80, .547),
    (4.29, .596), (WALK_DURATION, .608),
)
HUNT_TRAVEL = curve(
    (0., 0.), (.61, -.054), (.87, -.025), (1.17, .041), (1.77, .207),
    (2.38, .399), (2.99, .587), (3.62, .748), (HUNT_DURATION, .827),
)
SWIM_TRAVEL = curve(
    (0., 0.), (.39, .044), (.90, .146), (1.63, .310),
    (2.39, .478), (3.14, .640), (3.76, .730), (4.30, .755),
)


def plant_schedule(travel, first, period, swing, stop):
    schedules = {}
    for i, key in enumerate(STRIDE_ORDER):
        steps = []
        leave = first + i * period / len(STRIDE_ORDER)
        while leave + swing <= stop:
            land = leave + swing
            # Pick a landing point ahead of the shoulder, then keep that
            # world point fixed until this leg lifts again.
            place = travel(land + (period - swing) * .55)
            steps.append((leave, land, place))
            leave += period
        schedules[key] = tuple(steps)
    return schedules


WALK_STEPS = plant_schedule(WALK_TRAVEL, .19, 1.46, .37, 4.60)
HUNT_STEPS = plant_schedule(HUNT_TRAVEL, .70, 1.08, .29, 4.29)


def step_at(t, steps, side, clearance):
    planted = 0.
    for leave, land, next_place in steps:
        if t < leave:
            break
        if t < land:
            phase = (t - leave) / (land - leave)
            lift = sin(pi * phase)**2
            # Ease into and out of the plant in all three directions.
            swing = phase**3 * (10. + phase * (-15. + 6. * phase))
            z = planted + (next_place - planted) * swing
            pitch = .19 * lift * sin(tau * phase)
            toes = -.24 * lift * sin(pi * phase)
            return Foot((side * .014 * lift, clearance * lift, z), pitch, curl=toes)
        planted = next_place
    return Foot((0., 0., planted))


def travel_gait(t, travel, steps, period, amount, clearance):
    phase = t / period
    sway = sin(tau * (phase - .06))
    rise = .5 - .5 * cos(2 * tau * phase - .37)
    p = Pose((.017 * amount * sway, amount * (-.027 + .016 * rise), travel(t)))
    p.turn("Pelvis", -.015 * amount, .045 * amount * sway, .035 * amount * sway)
    p.turn("Chest", .032 * amount, -.056 * amount * sway, -.047 * amount * sway)
    p.turn("NeckBase", -.026 * amount, .034 * amount * sway)
    p.turn("Neck", .018 * amount * rise, -.013 * amount * sway)
    p.turn("Head", -.018 * amount * rise, -.010 * amount * sway)
    p.whip(phase - .11, .070 * amount, .015 * amount)
    for key, path in steps.items():
        side = -1 if key.endswith("L") else 1
        p.feet[key] = step_at(t, path, side, clearance)
    return p


def walk(t):
    amount = envelope(t, .04, .49, 4.10, WALK_DURATION)
    return travel_gait(t, WALK_TRAVEL, WALK_STEPS, 1.46, amount, .052)


def idle(t):
    phase = t/4.8
    breath = .5-.5*cos(tau*phase)
    scan = sin(tau*phase)
    p = Pose((.007*scan, .009*breath, 0.))
    p.turn("Pelvis", -.009*breath, .012*scan)
    p.turn("Chest", -.043*breath, -.017*scan, -.013*scan)
    p.turn("NeckBase", .027*breath, .023*scan)
    p.turn("Neck", .010*breath, .025*scan)
    p.turn("Head", -.012*breath, .026*scan, .008*scan)
    p.whip(phase-.13,.034,.009)
    return p


def swim(t):
    phase = t / 2.04
    thrust = .19 + .81 * envelope(t, 0., .52, 3.48, 4.30)
    wave = sin(tau * phase)
    p = Pose((.034 * wave * thrust, .349 + .014 * thrust * sin(tau * (phase - .15)), SWIM_TRAVEL(t)))
    p.turn("Pelvis", .010, -.135 * thrust * sin(tau * (phase - .09)), .024 * thrust * wave)
    p.turn("Chest", -.015, .177 * thrust * sin(tau * (phase + .13)), -.039 * thrust * wave)
    p.turn("NeckBase", -.025, -.111 * thrust * sin(tau * (phase + .13)))
    p.turn("Neck", .014, .023 * thrust * wave)
    p.turn("Head", .006, -.031 * thrust * wave)
    p.whip(phase - .095, .264 * thrust, .026 * thrust)
    for key in LEGS:
        side = -1 if key.endswith("L") else 1
        fore = key.startswith("Fore")
        drift = sin(tau * (phase + .16 * side - (0. if fore else .29))) * thrust
        x = side * ((.028 if fore else .020) + .014 * drift)
        y = (.151 if fore else .152) + .012 * drift
        z = (-.131 if fore else -.144) - .024 * drift
        p.feet[key] = Foot((x, y, z), .132 + .093 * drift, .095 * side,
                          curl=.11 + .06 * drift, follows_body=True)
    return p


def charge(t):
    ready = envelope(t, .0, .92, 2.76, 3.65)
    pulse = .5-.5*cos(tau*2.2*t)
    p = Pose((0., -.049*ready, -.033*ready))
    p.turn("Pelvis", .039*ready)
    p.turn("Chest", -.061*ready-.016*ready*pulse)
    p.turn("NeckBase", .080*ready)
    p.turn("Neck", .067*ready)
    p.turn("Head", -.059*ready)
    p.turn("Jaw", .069*ready*(.48+.52*pulse))
    for i,name in enumerate(TAIL):
        brace = envelope(t,.50+.10*i,1.40+.13*i,2.77,3.67)
        p.turn(name,.040*brace,.028*ready*sin(tau*(1.1*t-.12*i)))
    return p


def thunder_fang(t):
    wind = envelope(t, .02, .49, .57, .78)
    hit = envelope(t, .58, .814, .855, 1.48)
    snap = envelope(t,.28,.743,.770,.843)
    p = Pose((-.051*wind+.031*hit,-.052*wind-.035*hit,-.095*wind+.163*hit))
    p.turn("Pelvis", .057*wind, -.082*wind+.057*hit)
    p.turn("Chest", -.077*wind+.136*hit, -.108*wind+.16*hit, .055*wind-.038*hit)
    p.turn("NeckBase", -.128*wind+.118*hit, .102*wind-.132*hit)
    p.turn("Neck", -.143*snap+.098*hit, .074*wind-.042*hit)
    p.turn("Head", -.085*snap+.052*hit)
    p.turn("Jaw", .57*snap+.036*hit)
    p.whip(t*.54,.095*(wind+hit),.044*hit)
    p.feet["ForeR"] = step_at(t, ((.52, .803, .157), (1.084, 1.60, 0.)), 1, .061)
    return p


RUSH_PATH = curve((0.,0.),(.34,-.068),(.52,-.035),(.72,.115),(.92,.315),
                  (1.11,.48),(1.29,.565),(1.47,.565),(2.25,.565))
RUSH_STEPS = {
    "ForeL": ((.40,.652,.160),(.80,1.025,.416),(1.105,1.362,.588)),
    "HindR": ((.429,.668,.197),(.847,1.060,.480),(1.208,1.490,.568)),
    "ForeR": ((.512,.774,.287),(.967,1.188,.535),(1.360,1.620,.565)),
    "HindL": ((.524,.800,.315),(.984,1.208,.550),(1.352,1.670,.565)),
}


def lightning_rush(t):
    load = envelope(t,0.,.34,.43,.66)
    run = envelope(t,.42,.64,1.13,1.41)
    stop = envelope(t,1.09,1.35,1.45,2.11)
    gait = sin(tau*2.37*(t-.41))*run
    p = Pose((.023*gait, -.099*load + .005*run - .058*stop + .027*abs(gait), RUSH_PATH(t)))
    p.turn("Pelvis", -.048*run+.056*stop, -.084*gait, .066*gait)
    p.turn("Chest", .103*load+.048*stop, .104*gait, -.081*gait)
    p.turn("NeckBase", .130*load+.087*run, -.054*gait)
    p.turn("Neck", -.082*run-.054*stop, .042*gait)
    p.turn("Head", -.084*load-.032*run)
    p.turn("Jaw", .077*run+.041*stop)
    p.whip(1.46*t-.11,.095*run+.039*stop,.028*run)
    p.feet = {
        key: step_at(t, RUSH_STEPS[key], -1 if key.endswith("L") else 1, .091)
        for key in LEGS
    }
    return p


SWEEP = curve((0.,0.),(.27,.35),(.65,1.),(.79,.81),(.99,-1.08),
              (1.15,-.88),(1.37,-.43),(1.62,.145),(2.27,0.))


def tail_sweep(t):
    coil = SWEEP(t)
    peak = envelope(t,.68,.91,1.12,1.54)
    p = Pose((-.086*coil,-.052*abs(coil),.035*peak))
    p.turn("Pelvis", -.052*peak, .263*coil, -.100*coil)
    p.turn("Chest", .033*peak, -.242*coil, .087*coil)
    p.turn("NeckBase", -.033*peak, -.086*coil)
    p.turn("Neck", .025*peak,.078*coil)
    p.turn("Head", -.016*peak,.044*coil)
    for i,(bone,power) in enumerate(zip(TAIL,(.26,.38,.41,.37,.28),strict=True)):
        following = SWEEP(t - .062*i)
        p.turn(bone, .061*peak-.016*following, power*following, -.011*coil)
    return p


def spine_burst(t):
    brace = envelope(t,.05,.86,1.29,2.68)
    arch = envelope(t,1.06,1.43,1.82,2.37)
    shake = sin(tau*5.3*t)*envelope(t,1.30,1.43,1.87,2.15)
    p = Pose((.011*shake,-.067*brace+.071*arch,-.062*brace))
    p.turn("Pelvis", .093*brace-.053*arch, 0., .034*shake)
    p.turn("Chest", -.172*arch+.066*brace, .019*shake,-.032*shake)
    p.turn("NeckBase", .183*brace-.057*arch)
    p.turn("Neck", .048*brace+.034*arch)
    p.turn("Head", -.162*brace+.027*shake)
    p.turn("Jaw", .29*arch)
    for i,name in enumerate(TAIL):
        p.turn(name,.058*arch-.030*brace, .046*shake*cos(.63*i))
    return p


def water_strike(t):
    dip = envelope(t,.13,.98,1.73,2.86)
    release = envelope(t,1.24,1.39,1.48,2.06)
    p = Pose((.030*dip, -.109*dip+.021*release, -.032*dip+.134*release))
    p.turn("Pelvis", -.036*dip,.043*dip)
    p.turn("Chest", .136*dip, -.081*dip, -.042*dip)
    p.turn("NeckBase", .214*dip, -.081*dip+.127*release)
    p.turn("Neck", .188*dip-.078*release, .065*release)
    p.turn("Head", -.268*dip+.061*release)
    p.turn("Jaw", .208*release)
    p.whip(t*.64,.158*dip,.033*dip)
    for i, bone in enumerate(TAIL):
        pitch, yaw, roll = p.turns[bone]
        rise = (.057, .036, .013, .009, .005)[i] * dip
        p.turn(bone, pitch + rise, yaw, roll)
    return p


BIND_PULSES = (1.01, 1.43, 1.85)


def thunder_bind(t):
    focus = envelope(t,.0,.64,1.99,2.85)
    pulse = sum(envelope(t,s-.075,s,s+.037,s+.19) for s in BIND_PULSES)
    p = Pose((-.018*focus, -.061*focus+.019*pulse, -.038*focus-.062*pulse))
    p.turn("Pelvis", .049*focus)
    p.turn("Chest", -.082*focus-.075*pulse, .041*focus)
    p.turn("NeckBase", -.087*focus+.086*pulse, -.051*focus)
    p.turn("Neck", .062*focus-.153*pulse)
    p.turn("Head", -.074*focus+.074*pulse)
    p.turn("Jaw", .249*pulse + .059*focus)
    p.whip(t*.95,.039*focus+.078*pulse,.016*pulse)
    return p


def sky_roar(t):
    gather = envelope(t,.05,1.13,1.38,1.79)
    call = envelope(t,1.21,1.75,2.13,2.62)
    fatigue = envelope(t,2.18,2.71,3.47,4.52)
    shake = .017*sin(tau*5.95*t)*call
    p = Pose((0., -.071*gather+.058*call-.079*fatigue, -.086*gather-.063*call))
    p.turn("Pelvis", .068*gather-.056*call, .013*shake)
    p.turn("Chest", .107*gather-.160*call+.076*fatigue, .038*shake)
    p.turn("NeckBase", .088*gather-.194*call+.125*fatigue)
    p.turn("Neck", -.204*call+.128*fatigue)
    p.turn("Head", -.061*call-.061*fatigue+shake)
    p.turn("Jaw", .577*call+.116*fatigue)
    for i, name in enumerate(TAIL):
        p.turn(name,.052*gather-.026*call+.020*fatigue, (.035+.018*i)*(gather-call-.46*fatigue))
    return p


def overcharge(t):
    surge = envelope(t, .72, 1.18, 3.65, HUNT_DURATION)
    p = travel_gait(t, HUNT_TRAVEL, HUNT_STEPS, 1.08, surge, .056)
    preload = envelope(t, .03, .65, .87, 1.09)
    p.shift = (p.shift[0], p.shift[1] - .058 * preload, p.shift[2])
    for name, pitch in (("Chest", .083), ("Head", -.124)):
        base, yaw, roll = p.turns[name]
        p.turn(name, base + pitch * preload, yaw, roll)
    p.turn("Jaw", .15 * preload + .061 * surge)
    return p


CLIPS = {
    "Idle": (4.8, idle),
    "Walk": (WALK_DURATION, walk),
    "Swim": (4.30, swim),
    "Charge": (3.72, charge),
    "ThunderFang": (1.67, thunder_fang),
    "LightningRush": (2.26, lightning_rush),
    "TailSweep": (2.32, tail_sweep),
    "SpineBurst": (2.83, spine_burst),
    "WaterStrike": (3.04, water_strike),
    "ThunderBind": (2.93, thunder_bind),
    "SkyRoar": (4.60, sky_roar),
    "Overcharge": (HUNT_DURATION, overcharge),
}
