import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const leftPlant = .68;
const rightPlant = 1.04;
const impact = 1.62;
const strikeStart = 1.31;
const hold = impact + .14;

export const downBitePlants = [["L", leftPlant], ["R", rightPlant]];

export function downBiteClip(author, source) {
  const { name, userData } = source;
  const pullback = name === "DownBiteReach" ? .215 : .430;
  const clip = author.clip(name, 3.22, (rig, t) => {
    const aim = poseCurve(t, .30, 0, 1.27, 1, 1.93, 1, 2.65, 0);
    const press = poseCurve(t, strikeStart, 0, impact, 1, hold, 1, 2.23, 0);
    const gape = poseCurve(t, .79, 0, 1.29, .55, 1.40, .50, 1.53, .20, impact, 0);
    const rightLoad = poseCurve(t, .18, 0, .40, 1, leftPlant, 0, 2.73, 0, 2.88, .78, 3.14, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .86, 1, rightPlant, 0, 2.36, 0, 2.52, .78, 2.73, 0);
    const balance = rightLoad - leftLoad;

    // Bring the muzzle over the target during the crouch. On the way down,
    // transfer weight forward to keep the mouth above the same spot.
    rig.shift("pelvis", .050 * balance, -.092 * aim, -pullback * aim + .120 * press);
    rig.turn("pelvis", .044 * aim + .061 * press, 0, -.027 * balance);
    rig.turn("spine", .076 * aim + .069 * press);
    rig.turn("chest", .105 * aim + .045 * press);
    rig.turn("neck", .130 * aim + .090 * press);
    rig.turn("head", .052 * aim + .148 * press);
    rig.turn("jaw", gape);
    rig.turn("forearmL", -.24 * aim + .41 * press, 0, .09 * press);
    rig.turn("forearmR", -.24 * aim + .41 * press, 0, -.09 * press);
    rig.turn("tail01", -.19 * aim - .071 * press);
    rig.turn("tail02", .061 * aim + .085 * press);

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
