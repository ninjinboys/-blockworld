import { poseCurve } from "../apex-motion.js?v=apex-moves1";

export const legChains = { L: ["thighL", "shinL", "hockL"], R: ["thighR", "shinR", "hockR"] };
export const roarStepStart = .36;
export const roarImpact = .94;
const duration = 2.68;
const stepLength = .286;

export function roarTravel(time) {
  return poseCurve(time, roarStepStart, 0, roarImpact, stepLength);
}

export function roarClip(author, braced = false) {
  return author.clip(braced ? "RoarBraced" : "Roar", duration, (rig, t) => {
    const load = poseCurve(t, 0, 0, .24, .58, .43, 1, .67, .63, roarImpact, 0);
    const lean = poseCurve(t, 0, 0, .23, .16, .49, .45, roarImpact, 1, 1.15, .9, 1.53, .81, 2.38, 0);
    const voice = poseCurve(t, 0, 0, .49, .04, .73, .18, roarImpact, .73, 1.10, 1, 1.25, .88, 1.40, .92, 1.61, .59, 2.04, 0);
    const rearLift = poseCurve(t, 0, 0, 1.46, 0, 1.78, .102, 2.18, 0);
    const leadLift = poseCurve(t, 0, 0, .26, 0, .60, .143, .75, .097, roarImpact, 0);
    const travel = braced ? 0 : roarTravel(t);
    const step = braced ? .067 : stepLength;
    const lead = poseCurve(t, roarStepStart, 0, .86, step, 1.70, step, 2.18, braced ? 0 : step);
    const follow = braced ? 0 : poseCurve(t, 1.46, 0, 2.18, stepLength);

    rig.shift("pelvis", .053 * load - .017 * lean, -.047 * load - .092 * lean, -.078 * load + .062 * lean);
    rig.turn("pelvis", .13 * lean, 0, .12 * load - .053 * lean);
    rig.turn("spine", .13 * lean, 0, -.045 * load);
    rig.turn("chest", .14 * lean + .033 * voice, 0, -.055 * load);
    rig.turn("neck", .10 * lean);
    rig.turn("head", -.49 * lean - .06 * voice);
    rig.turn("jaw", .52 * voice + .04 * lean);
    rig.turn("forearmL", -.27 * load + .28 * lean, 0, .13 * voice);
    rig.turn("forearmR", -.23 * load + .19 * lean, 0, -.14 * voice);
    for (let i = 1; i <= 5; i++) {
      const recoil = poseCurve(t - i * .036, 0, 0, .52, .27, 1.01, -.58, 1.38, -.21, 2.31, 0);
      rig.turn("tail0" + i, recoil * .16, recoil * (.11 + i * .012));
    }

    // Foot targets follow the step in world space. Subtract the travel
    // handled by the actor so each contact stays planted on the ground.
    const braceLift = braced ? poseCurve(t, 0, 0, 1.70, 0, 1.93, .042, 2.18, 0) : 0;
    rig.foot("L", 0, leadLift + braceLift, lead - travel);
    rig.foot("R", 0, braced ? 0 : rearLift, follow - travel);
  });
}
