import { poseCurve } from "../apex-motion.js?v=ostelgar-roar2";

export const legChains = {
  L: ["thighL", "shinL", "hockL", "toeL"],
  R: ["thighR", "shinR", "hockR", "toeR"],
};

export const roarCommit = .49;
export const roarPushOff = .79;
export const roarImpact = .99;
export const roarRearPlant = 1.49;
const duration = 2.84;
const stride = { Roar: .77, RoarShort: .44, RoarBraced: 0 };

export function roarTravel(time, clip = "Roar") {
  return poseCurve(time, .53, 0, 1.17, stride[clip]);
}

export function roarClip(author, clip = "Roar") {
  const step = stride[clip];
  const braced = step === 0;
  const backLift = .08 + .10 * step / stride.Roar;
  return author.clip(clip, duration, (rig, t) => {
    const load = poseCurve(t, 0, 0, .22, .48, .47, 1, .56, .92, .77, 0);
    const drive = poseCurve(t, .48, 0, .73, .72, .89, 1, 1.03, .83, 1.35, .32, 1.81, 0);
    const absorb = poseCurve(t, .91, 0, roarImpact, .48, 1.075, 1, 1.24, .62, 1.67, .24, 2.15, 0);
    const low = poseCurve(t, 0, 0, .28, .25, .55, .44, .85, .82, 1.04, 1, 1.40, .91, 1.80, .64, 2.48, 0);
    const voice = poseCurve(t, 0, 0, .52, .11, .81, .20, roarImpact, .96, 1.09, 1,
      1.32, .80, 1.48, .94, 1.75, .61, 2.22, 0);
    const growl = voice * Math.sin((t - roarImpact) * 33) * .018;
    const travel = roarTravel(t, clip);

    rig.shift("pelvis", .091 * load - .059 * absorb, -.143 * load + .020 * drive - .087 * absorb - .039 * low,
      -.131 * load + (braced ? .050 : .113) * drive + .022 * absorb);
    rig.turn("pelvis", .045 * load + .109 * low + .081 * absorb, 0, .158 * load - .085 * absorb);
    rig.turn("spine", -.088 * load + .093 * low + .055 * drive, 0, -.054 * load + .038 * absorb);
    rig.turn("chest", -.040 * load + .091 * low + .044 * voice + growl, 0, -.067 * load + .022 * absorb);
    rig.turn("neck", -.045 * load + .019 * drive - .174 * absorb + growl);
    rig.turn("head", .036 * load - .174 * low - .154 * drive - .174 * voice - growl);
    rig.turn("jaw", .568 * voice + .025 * low + growl);
    rig.turn("forearmL", -.37 * load + .33 * drive + .29 * absorb, 0, .22 * voice);
    rig.turn("forearmR", -.34 * load + .25 * drive + .18 * absorb, 0, -.17 * voice);
    for (let i = 1; i <= 5; i++) {
      const recoil = poseCurve(t - i * .049, 0, 0, .44, -.25, .81, .74, 1.10, -.69, 1.44, -.31, 2.31, 0);
      rig.turn("tail0" + i, recoil * .20, recoil * (.16 + i * .011));
    }

    const reach = braced ? .115 : step;
    const gather = braced ? poseCurve(t, 1.77, 0, 2.19, 1) : 0;
    const backswing = poseCurve(t, .28, 0, .50, .057, .73, 0);
    const lead = reach * (poseCurve(t, roarCommit, 0, roarImpact, 1) - gather) - backswing;
    const leadLift = poseCurve(t, .27, 0, .51, .146, .70, .228, .86, .129, roarImpact, 0) +
      (braced ? poseCurve(t, 1.77, 0, 1.96, .074, 2.19, 0) : 0);
    const leadPitch = poseCurve(t, .30, 0, .53, .24, .73, .33, .88, -.16, roarImpact, 0);
    const rearPitch = braced ? 0 : poseCurve(t, .52, 0, roarPushOff, .64, 1.02, .48, roarRearPlant, 0);
    const rear = braced ? 0 : poseCurve(t, roarPushOff, 0, roarRearPlant, step);
    const rearLift = braced ? 0 : poseCurve(t, roarPushOff, 0, .98, backLift, 1.17, backLift * .82, roarRearPlant, 0);

    // Each planted toe holds its world position while the torso advances.
    rig.foot("L", -.075 * leadLift, leadLift, lead - travel, leadPitch);
    rig.foot("R", 0, rearLift, rear - travel, rearPitch);
    rig.turn("toeL", -leadPitch);
    rig.turn("toeR", -rearPitch);
  });
}
