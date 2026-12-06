import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const leftPlant = .68;
const rightPlant = 1.04;
const impact = 1.62;

export const downBitePlants = [["L", leftPlant], ["R", rightPlant]];

export function downBiteClip(author, source) {
  const { name, userData } = source;
  const reach = name === "DownBiteReach";
  const hipRetreat = reach ? .115 : .285;
  const clip = author.clip(name, 3.22, (rig, t) => {
    const brace = poseCurve(t, .30, 0, 1.19, 1, 1.87, 1, 2.65, 0);
    const drive = brace * poseCurve(t, 1.21, 0, impact, 1);
    const extend = brace * poseCurve(t, 1.25, 0, 1.56, 1);
    const tiltMuzzle = brace * poseCurve(t, 1.38, 0, impact, 1);
    const followThrough = poseCurve(t, impact, 0, 1.77, 1, 2.14, 0);
    const gape = poseCurve(t, .81, 0, 1.28, .55, 1.36, .58, 1.47, .34, 1.56, .16, impact, 0);
    const rightLoad = poseCurve(t, .18, 0, .40, 1, leftPlant, 0, 2.73, 0, 2.88, .78, 3.14, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .86, 1, rightPlant, 0, 2.36, 0, 2.52, .78, 2.73, 0);
    const balance = rightLoad - leftLoad;

    // The knees take the weight as the breast drops. The neck unfolds from
    // the descending shoulder to carry the jaw forward into the bite.
    const pelvisPitch = .045 * brace + .095 * drive + .011 * followThrough;
    const spinePitch = .106 * brace + .121 * drive + .014 * followThrough;
    const chestPitch = .172 * brace + .110 * drive + .026 * followThrough;
    const neckPitch = .450 * brace - .260 * drive - .379 * extend - .104 * followThrough;
    const skullPitch = .465 * brace + .211 * tiltMuzzle - .031 * followThrough;
    rig.shift("pelvis", .050 * balance, -.013 * brace - .030 * drive - .006 * followThrough,
      -hipRetreat * brace + .033 * drive + .010 * followThrough);
    rig.turn("pelvis", pelvisPitch, 0, -.027 * balance);
    rig.turn("spine", spinePitch);
    rig.turn("chest", chestPitch);
    rig.turn("neck", neckPitch);
    rig.turn("head", skullPitch - pelvisPitch - spinePitch - chestPitch - neckPitch);
    rig.turn("jaw", gape);
    rig.turn("forearmL", -.30 * brace + .53 * drive, 0, .12 * drive);
    rig.turn("forearmR", -.30 * brace + .53 * drive, 0, -.12 * drive);
    rig.turn("tail01", -.12 * brace - .099 * drive);
    rig.turn("tail02", .041 * drive + .047 * followThrough);

    const leftSpread = poseCurve(t, .34, 0, leftPlant - .025, .125, 2.78, .125, 3.12, 0);
    const rightSpread = poseCurve(t, .72, 0, rightPlant - .025, .125, 2.40, .125, 2.70, 0);
    const leftLift = poseCurve(t, .32, 0, .49, .063, leftPlant, 0) +
      poseCurve(t, 2.75, 0, 2.92, .043, 3.14, 0);
    const rightLift = poseCurve(t, .71, 0, .87, .060, rightPlant, 0) +
      poseCurve(t, 2.37, 0, 2.53, .044, 2.72, 0);
    rig.foot("L", -leftSpread, leftLift, 0, 0, kneeDirections.L);
    rig.foot("R", rightSpread, rightLift, 0, 0, kneeDirections.R);
  });
  clip.userData = { ...userData, impactTime: impact };
  return clip;
}
