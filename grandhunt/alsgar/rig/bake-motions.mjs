import { fieldPoseAuthor, poseCurve } from "../../apex-motion.js";
import { kneeDirections, legChains, roarClip } from "../../ironjaw/roar.js";
import { biteHeadChain, downBiteClip } from "../../ironjaw/down-bite.js";

import { bakeSkeletalMotions } from "../../bake-skeletal-motions.mjs";

const filename = process.argv[2];
bakeSkeletalMotions(filename, filename, (root, clips) => {
  const author = fieldPoseAuthor(root, clips, legChains, biteHeadChain);

  const release = author.clip("RadiantRelease", 6.35, (rig, time) => {
    const brace = poseCurve(time, 0, 0, .59, .45, 1.32, 1, 1.63, .86, 2.07, .48, 3.30, .51, 4.1, .31, 5.8, 0);
    const lift = poseCurve(time, 1.27, 0, 1.62, .83, 1.87, 1, 2.25, .70, 3.48, .59, 4.3, 0);
    const spent = poseCurve(time, 3.78, 0, 4.37, .94, 4.65, 1, 5.32, .51, 6.35, 0);
    const left = poseCurve(time, .31, 0, .64, 1, 5.53, 1, 5.81, 0);
    const right = poseCurve(time, .67, 0, .98, 1, 5.98, 1, 6.29, 0);
    rig.shift("pelvis", .052 * (left - right), -.147 * brace - .065 * spent, -.060 * brace + .036 * lift);
    rig.turn("pelvis", .126 * brace + .09 * spent);
    rig.turn("spine", .059 * brace - .15 * lift);
    rig.turn("chest", .079 * brace - .154 * lift + .13 * spent);
    rig.turn("neck", -.059 * brace - .13 * lift + .16 * spent);
    rig.turn("head", .08 * brace - .17 * lift - .06 * spent);
    rig.turn("jaw", .49 * lift + .13 * spent);
    for (let i = 1; i <= 5; i++) {
      const swell = poseCurve(time - i * .105, 1.02, 0, 1.73, .66, 2.2, 1, 2.94, .40, 3.92, 0);
      rig.turn("tail0" + i, -.097 * swell, .045 * swell);
    }
    const leftStep = poseCurve(time, .31, 0, .49, .039, .64, 0, 5.53, 0, 5.68, .037, 5.81, 0);
    const rightStep = poseCurve(time, .67, 0, .83, .038, .98, 0, 5.98, 0, 6.13, .036, 6.29, 0);
    rig.foot("L", -.11 * left, leftStep, 0, 0, kneeDirections.L);
    rig.foot("R", .11 * right, rightStep, 0, 0, kneeDirections.R);
  });

  const lightFang = author.clip("LightFang", 2.30, (rig, time) => {
    const source = poseCurve(time, 0, 0, .44, .53, .62, .80, .83, 1.04, 1.35, 1.75, 2.30, 2.60);
    rig.load("Bite", source);
    const load = poseCurve(time, .07, 0, .43, 1, .58, .88, .70, 0);
    const snap = poseCurve(time, .54, 0, .73, 1, .82, .96, 1.07, .38, 1.41, 0);
    rig.shift("pelvis", 0, -.042 * load - .053 * snap, -.066 * load + .08 * snap);
    rig.turn("chest", -.07 * load + .11 * snap);
    rig.turn("neck", -.10 * load + .17 * snap);
    rig.turn("head", .07 * load + .065 * snap);
    rig.turn("jaw", .27 * load - .16 * snap);
    const planted = poseCurve(time, 0, 0, .17, 1, 1.46, 1, 2.07, 0);
    if (planted > 0) {
      rig.foot("L", -.044 * planted, 0, 0, 0, kneeDirections.L);
      rig.foot("R", .051 * planted, 0, 0, 0, kneeDirections.R);
    }
  });

  const crown = author.clip("RadiantCollapse", 6.62, (rig, time) => {
    const load = poseCurve(time, 0, 0, .47, .58, 1.18, 1, 1.58, 1, 1.82, .25, 2.04, 0);
    const strike = poseCurve(time, 1.63, 0, 1.83, .53, 1.98, 1, 2.08, .89, 2.32, .43, 2.78, 0);
    const recoil = poseCurve(time, 2.02, 0, 2.23, 1, 2.64, .61, 3.17, 0);
    const spent = poseCurve(time, 2.23, 0, 2.84, .85, 3.21, 1, 4.11, .72, 4.75, .53, 5.20, .47, 6.62, 0);
    const inhale = .028 * spent * Math.sin(Math.max(0, time - 2.38) * 7.2);
    const gape = poseCurve(time, .6, 0, 1.63, .29, 1.83, .78, 1.92, .56, 2.00, .015, 2.18, .035, 2.65, .11, 4.9, .12, 6.62, 0);
    rig.shift("pelvis", 0, -.122 * load - .154 * strike - .12 * spent - .022 * recoil,
      -.137 * load + .25 * strike + .049 * spent - .092 * recoil);
    rig.turn("pelvis", .14 * load + .17 * strike + .16 * spent - .11 * recoil);
    rig.turn("spine", .128 * strike + .085 * spent);
    rig.turn("chest", -.095 * load + .14 * strike + .14 * spent + inhale - .14 * recoil);
    rig.turn("neck", -.16 * load + .11 * strike + .082 * spent - .15 * recoil);
    rig.turn("head", -.094 * load - .215 * strike - .028 * spent + .15 * recoil);
    rig.turn("jaw", gape + inhale);
    rig.turn("forearmL", -.24 * load + .39 * strike + .18 * spent, 0, .11 * strike);
    rig.turn("forearmR", -.21 * load + .37 * strike + .18 * spent, 0, -.12 * strike);
    for (let i = 1; i <= 5; i++) {
      const tail = poseCurve(time - i * .044, 1.20, 0, 1.89, .62, 2.17, 1, 2.56, -.40, 3.29, 0);
      rig.turn("tail0" + i, -.16 * tail, (.05 + i * .013) * tail);
    }
    for (const [side, sign, start] of [["L", -1, .25], ["R", 1, .58]]) {
      const step = poseCurve(time, start, 0, start + .33, 1, 5.55 + start, 1, 5.9 + start, 0);
      const lift = poseCurve(time, start, 0, start + .16, .039, start + .33, 0,
        5.55 + start, 0, 5.72 + start, .034, 5.9 + start, 0);
      const advance = poseCurve(time, 1.63 + start * .26, 0, 1.90 + start * .18, 1, 5.55 + start, 1, 5.9 + start, 0);
      const push = poseCurve(time, 1.63 + start * .26, 0, 1.77 + start * .21, .044, 1.90 + start * .18, 0);
      rig.foot(side, sign * .102 * step, lift + push, (side === "L" ? .15 : .089) * advance, 0, kneeDirections[side]);
    }
  });

  return [roarClip(author), ...clips.filter(clip => clip.name.startsWith("DownBite")).map(clip => downBiteClip(author, clip)),
    release, lightFang, crown];
});
