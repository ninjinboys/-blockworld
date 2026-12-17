import { poseCurve } from "../apex-motion.js?v=ostelgar-bite-grab1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";
import { mouthHeight, placeMouth } from "./down-bite.js?v=ostelgar-special1";

export const releaseImpact = 1.60;
export const fangImpacts = [.58, 1.07, 1.65];
export const crusherImpact = 1.86;

export function darkAttackClips(author) {
  const release = author.clip("DarkRelease", 6.5, (rig, t) => {
    const gather = poseCurve(t, 0, 0, .46, .46, 1.37, 1, releaseImpact, .88, 1.94, 0);
    const surge = poseCurve(t, 1.26, 0, releaseImpact, 1, 1.87, .93, 2.37, .60, 3.55, .53, 4.09, .31, 4.60, 0);
    const spent = poseCurve(t, 4.03, 0, 4.73, 1, 5.17, .93, 5.68, .63, 6.5, 0);
    const roll = poseCurve(t, 0, 0, .25, 1, .60, 0, .84, -1, 1.11, 0);
    const breath = (surge * .026 + spent * .033) * Math.sin(t * 7);
    rig.shift("pelvis", .068 * roll, -.112 * gather - .153 * surge - .135 * spent, -.141 * gather + .082 * surge);
    rig.turn("pelvis", .17 * gather + .10 * surge + .13 * spent, 0, -.09 * roll);
    rig.turn("spine", -.11 * gather + .16 * surge + .13 * spent);
    rig.turn("chest", -.22 * gather + .052 * surge + .13 * spent + breath);
    rig.turn("neck", -.07 * gather - .20 * surge + .071 * spent - breath);
    rig.turn("head", .09 * gather + .074 * surge - .08 * spent);
    rig.turn("jaw", .15 * gather + .37 * surge + .14 * spent + breath);
    rig.turn("forearmL", -.20 * gather + .39 * surge + .15 * spent, 0, .21 * surge);
    rig.turn("forearmR", -.20 * gather + .39 * surge + .15 * spent, 0, -.21 * surge);
    for (let i = 1; i <= 5; i++) {
      const lash = poseCurve(t - i * .067, .68, 0, 1.37, .45, 1.73, -.79, 2.27, -.44, 2.87, .21, 3.61, 0);
      rig.turn("tail0" + i, lash * .22 - .057 * gather, lash * .12);
    }
    const left = poseCurve(t, .31, 0, .61, 1, 5.71, 1, 6.10, 0);
    const right = poseCurve(t, .72, 0, 1.10, 1, 6.14, 1, 6.50, 0);
    const leftLift = poseCurve(t, .31, 0, .45, .065, .61, 0, 5.71, 0, 5.87, .043, 6.10, 0);
    const rightLift = poseCurve(t, .72, 0, .89, .072, 1.10, 0, 6.14, 0, 6.30, .047, 6.50, 0);
    rig.foot("L", -.146 * left, leftLift, 0, 0, kneeDirections.L);
    rig.foot("R", .146 * right, rightLift, 0, 0, kneeDirections.R);
  });

  const fangs = author.clip("DarkFangChain", 3.48, (rig, t) => {
    const [first, second, last] = fangImpacts;
    const turn = poseCurve(t, 0, 0, .25, -.46, first, -.90, .84, .31, second, 1,
      1.32, .53, last, -.07, 2.05, -.14, 2.74, 0);
    const drive = poseCurve(t, 0, 0, .36, -.37, first, .64, .78, .10, .91, -.27, second, .74,
      1.26, .19, 1.47, -.42, last, 1, 1.83, .91, 2.12, .47, 2.71, 0);
    const finalDrop = poseCurve(t, 1.40, 0, last, 1, 1.98, .84, 2.35, .56, 3.10, 0);
    const jaw = poseCurve(t, 0, 0, .45, .69, first, .02, .67, 0, .93, .64, second, .015,
      1.19, .025, 1.48, .74, last, .025, 1.91, .03, 2.37, .15, 3.25, 0);
    const lift = poseCurve(t, 0, 0, .38, .74, first, .02, .88, .81, second, .04, 1.47, 1, last, 0);
    rig.shift("pelvis", .108 * turn, -.061 * Math.abs(drive) - .095 * finalDrop, .121 * drive);
    rig.turn("pelvis", .085 * drive, .15 * turn, -.13 * turn);
    rig.turn("spine", .090 * drive + .101 * finalDrop, .17 * turn, -.070 * turn);
    rig.turn("chest", -.12 * lift + .10 * drive, .27 * turn, -.045 * turn);
    rig.turn("neck", -.19 * lift + .102 * drive + .12 * finalDrop, .34 * turn, .077 * turn);
    rig.turn("head", -.12 * lift + .11 * finalDrop - .066 * drive, .13 * turn);
    rig.turn("jaw", jaw);
    rig.turn("forearmL", .27 * drive + .20 * turn, 0, .19 * finalDrop);
    rig.turn("forearmR", .26 * drive - .20 * turn, 0, -.19 * finalDrop);
    for (let i = 1; i <= 5; i++) {
      const follow = poseCurve(t - i * .035, 0, 0, first, .68, second, -.76, 1.38, -.45, 1.89, .39, 2.84, 0);
      rig.turn("tail0" + i, -.082 * finalDrop, .20 * follow);
    }
    const left = poseCurve(t, .14, 0, .46, 1, 2.72, 1, 3.05, 0);
    const right = poseCurve(t, .66, 0, .95, 1, 3.01, 1, 3.46, 0);
    const leftLift = poseCurve(t, .14, 0, .28, .073, .46, 0, 2.72, 0, 2.86, .046, 3.05, 0);
    const rightLift = poseCurve(t, .66, 0, .80, .067, .95, 0, 3.01, 0, 3.20, .047, 3.46, 0);
    rig.foot("L", -.131 * left, leftLift, .028 * left, 0, kneeDirections.L);
    rig.foot("R", .138 * right, rightLift, .063 * right, 0, kneeDirections.R);
  });

  const crusher = author.clip("BoneCrusher", 6.30, (rig, t) => {
    const load = poseCurve(t, 0, 0, .50, .40, 1.08, .91, 1.48, 1, crusherImpact, .12, 2.13, 0);
    const drop = poseCurve(t, 1.49, 0, 1.71, .25, crusherImpact, 1, 2.15, .91, 2.64, .67, 3.19, .20, 3.66, 0);
    const drag = poseCurve(t, crusherImpact, 0, 2.26, 1, 2.71, .92, 3.35, 0);
    const spent = poseCurve(t, 2.46, 0, 3.12, 1, 3.58, .89, 4.49, .64, 5.19, .37, 6.30, 0);
    const yaw = poseCurve(t, 0, 0, .37, .81, .73, 0, .86, -.52, 1.10, 0);
    rig.shift("pelvis", .069 * yaw, -.074 * load - .269 * drop - .122 * spent,
      -.176 * load + .028 * drop - .126 * drag - .072 * spent);
    rig.turn("pelvis", -.113 * load + .29 * drop + .12 * spent, 0, -.069 * yaw);
    rig.turn("spine", -.171 * load + .173 * drop + .115 * spent);
    const height = mouthHeight + .419 * load - .527 * drop - .189 * spent;
    const forward = 1.10 - .238 * load - .417 * drop - .188 * drag - .19 * spent;
    const gape = poseCurve(t, .36, 0, 1.10, .44, 1.60, .79, 1.77, .54, crusherImpact, 0, 2.68, .09, 3.15, .16, 6.30, 0);
    placeMouth(rig, height, forward, -.43 * load + 1.21 * drop + .37 * spent, gape);
    rig.turn("forearmL", -.38 * load + .44 * drop + .19 * spent, 0, .26 * drop);
    rig.turn("forearmR", -.38 * load + .44 * drop + .19 * spent, 0, -.26 * drop);
    for (let i = 1; i <= 5; i++) {
      const recoil = poseCurve(t - i * .045, 1.20, 0, 1.52, -.53, 1.96, 1, 2.44, .39, 2.94, -.28, 3.50, 0);
      rig.turn("tail0" + i, -.135 * recoil - .078 * drop + .07 * load, .092 * recoil);
    }
    const left = poseCurve(t, .27, 0, .69, 1, 5.33, 1, 5.74, 0);
    const right = poseCurve(t, .66, 0, 1.10, 1, 5.81, 1, 6.22, 0);
    const leftLift = poseCurve(t, .27, 0, .44, .079, .69, 0, 5.33, 0, 5.52, .040, 5.74, 0);
    const rightLift = poseCurve(t, .66, 0, .85, .077, 1.10, 0, 5.81, 0, 6.02, .041, 6.22, 0);
    rig.foot("L", -.178 * left, leftLift, 0, 0, kneeDirections.L);
    rig.foot("R", .178 * right, rightLift, 0, 0, kneeDirections.R);
  });
  return [release, fangs, crusher];
}
