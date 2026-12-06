import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const biteChain = /^(pelvis|spine|chest|neck|head|jaw)\./;
const leftPlant = .68;
const rightPlant = 1.04;
const impact = 1.39;

export const downBitePlants = [["L", leftPlant], ["R", rightPlant]];

export function downBiteClip(author, source) {
  const { name, userData } = source;
  const duration = 3.06;
  const clip = author.clip(name, duration, (rig, t) => {
    const brace = poseCurve(t, .17, 0, .64, .78, rightPlant, 1, 1.21, 0);
    const drop = poseCurve(t, rightPlant, 0, 1.20, .31, impact, 1, impact + .12, 1, 2.49, 0);
    const gape = poseCurve(t, .48, 0, .99, .45, 1.20, .56, 1.34, .22, impact, 0);
    const rightLoad = poseCurve(t, .18, 0, .40, 1, leftPlant, 0, 2.58, 0, 2.72, .78, 2.98, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .86, 1, rightPlant, 0, 2.20, 0, 2.36, .78, 2.57, 0);
    const balance = rightLoad - leftLoad;

    // Keep the two original mouth targets while giving the feet time to plant.
    rig.load(name, userData.impactTime, drop, track => biteChain.test(track));
    rig.shift("pelvis", .050 * balance, -.044 * brace, -.022 * brace);
    rig.turn("spine", -.072 * brace, 0, -.038 * balance);
    rig.turn("neck", -.049 * brace);
    rig.turn("jaw", gape);
    rig.turn("forearmL", -.14 * brace + .14 * drop, 0, .085 * drop);
    rig.turn("forearmR", -.14 * brace + .14 * drop, 0, -.085 * drop);
    rig.turn("tail01", -.244 * drop + .025 * brace);

    const leftSpread = poseCurve(t, .34, 0, leftPlant - .025, .125, 2.62, .125, 2.96, 0);
    const rightSpread = poseCurve(t, .72, 0, rightPlant - .025, .125, 2.24, .125, 2.54, 0);
    const leftLift = poseCurve(t, .32, 0, .49, .063, leftPlant, 0) +
      poseCurve(t, 2.59, 0, 2.76, .043, 2.98, 0);
    const rightLift = poseCurve(t, .71, 0, .87, .060, rightPlant, 0) +
      poseCurve(t, 2.21, 0, 2.37, .044, 2.56, 0);
    rig.foot("L", -leftSpread, leftLift, 0, 0, kneeDirections.L);
    rig.foot("R", rightSpread, rightLift, 0, 0, kneeDirections.R);
  });
  clip.userData = { ...userData, impactTime: impact };
  return clip;
}
