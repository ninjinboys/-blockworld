import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const crushImpact = .99;
const sweepStart = .73;
const sweepEnd = 1.04;

export const closeAttackWindows = { bellyCrush: [crushImpact, 1.14], kick: [sweepStart, sweepEnd] };

function bellyCrushClip(author) {
  return author.clip("BellyCrush", 2.54, (rig, t) => {
    const gather = poseCurve(t, .08, 0, .45, 1, .65, .85, .86, 0);
    const sink = poseCurve(t, .55, 0, .79, .25, crushImpact, 1, 1.14, 1, 1.38, .88, 1.77, .53, 2.51, 0);
    // The chest and hips drop between the planted feet while the head stays up.
    rig.shift("pelvis", 0, .039 * gather - .349 * sink, -.060 * gather + .034 * sink);
    rig.turn("pelvis", -.06 * gather + .095 * sink);
    rig.turn("spine", -.08 * gather + .075 * sink);
    rig.turn("chest", -.04 * gather + .041 * sink);
    rig.turn("neck", -.08 * gather - .315 * sink);
    rig.turn("head", .09 * gather - .22 * sink);
    rig.turn("jaw", .15 * gather + .07 * sink);
    rig.turn("forearmL", -.26 * gather - .34 * sink, 0, -.19 * sink);
    rig.turn("forearmR", -.26 * gather - .34 * sink, 0, .19 * sink);
    rig.turn("tail01", .15 * gather - .33 * sink);
    rig.turn("tail02", -.09 * sink);
    rig.turn("tail03", .075 * sink);
    rig.foot("L", 0, 0, 0, 0, kneeDirections.L);
    rig.foot("R", 0, 0, 0, 0, kneeDirections.R);
  });
}

function kickClip(author, side, sign) {
  const support = side === "L" ? "R" : "L";
  return author.clip("Kick" + side, 2.07, (rig, t) => {
    const load = poseCurve(t, .07, 0, .44, 1, .63, .90, .94, .64, 1.34, .77, 1.95, 0);
    const sweep = poseCurve(t, .63, 0, sweepStart, .16, sweepEnd, 1, 1.15, .92, 1.49, .39, 1.89, 0);
    rig.shift("pelvis", sign * (-.107 * load + .047 * sweep), -.089 * load - .052 * sweep, -.029 * load);
    rig.turn("pelvis", -.10 * load + .17 * sweep, sign * (.11 * load + .24 * sweep), sign * (.22 * load - .09 * sweep));
    rig.turn("spine", -.07 * load + .05 * sweep, -sign * .15 * sweep, -sign * .11 * load);
    rig.turn("chest", .09 * sweep, -sign * .11 * load, sign * .12 * sweep);
    rig.turn("neck", .05 * load - .13 * sweep, sign * .15 * load);
    rig.turn("head", -.07 * sweep, sign * .08 * load);
    rig.turn("jaw", .17 * sweep);
    rig.turn("forearm" + side, -.32 * load + .49 * sweep, 0, sign * .20 * sweep);
    rig.turn("forearm" + support, .21 * load - .24 * sweep);
    for (let i = 1; i <= 5; i++) {
      const counter = poseCurve(t - i * .035, .16, 0, .57, .86, 1.03, -.68, 1.37, -.43, 1.86, 0);
      rig.turn("tail0" + i, .05 * counter, sign * .19 * counter);
    }

    const lift = poseCurve(t, .32, 0, .60, .154, sweepStart, .080, sweepEnd, .058, 1.39, .112, 1.92, 0);
    const fore = poseCurve(t, .34, 0, sweepStart, .105, sweepEnd, -.20, 1.17, -.19, 1.92, 0);
    rig.foot(support, 0, 0, 0, 0, kneeDirections[support]);
    rig.foot(side, sign * .257 * sweep, lift, fore, .32 * sweep - .13 * load, kneeDirections[side]);
  });
}

export function closeAttackClips(author) {
  return [bellyCrushClip(author), kickClip(author, "L", -1), kickClip(author, "R", 1)];
}
