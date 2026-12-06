import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const torsoTracks = /^(pelvis|spine|chest)\./;
const headTracks = /^(neck|head|jaw)\./;
const leftPlant = .68;
const rightPlant = 1.04;
const impact = 1.62;
const release = 1.30;
const hold = impact + .14;

export const downBitePlants = [["L", leftPlant], ["R", rightPlant]];

export function downBiteClip(author, source) {
  const { name, userData } = source;
  const sourceContact = userData.impactTime;
  const clip = author.clip(name, 3.22, (rig, t) => {
    const brace = poseCurve(t, .17, 0, .64, .72, rightPlant, .86, release, .66, impact, 0);
    const gather = poseCurve(t, .45, 0, .78, .20, 1.18, 1, release, 1, 1.47, .40, impact, 0);
    const lunge = poseCurve(t, release, 0, 1.49, .26, impact, 1, hold, 1, 2.02, .84, 2.58, 0);
    const snap = poseCurve(t, release, 0, 1.42, .18, 1.53, .69, impact, 1, hold, 1, 1.97, .86, 2.52, 0);
    const gape = poseCurve(t, .57, 0, .90, .32, 1.18, .86, 1.37, .94, 1.51, .66, 1.575, .31, impact, 0);
    const rightLoad = poseCurve(t, .18, 0, .40, 1, leftPlant, 0, 2.73, 0, 2.88, .78, 3.14, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .86, 1, rightPlant, 0, 2.36, 0, 2.52, .78, 2.73, 0);
    const balance = rightLoad - leftLoad;

    // The head starts the strike, then the torso follows it into the original contact pose.
    rig.load(name, sourceContact, lunge, track => torsoTracks.test(track));
    rig.load(name, sourceContact, snap, track => headTracks.test(track));
    rig.shift("pelvis", .050 * balance, -.041 * brace - .032 * gather, -.022 * brace - .076 * gather);
    rig.turn("spine", -.065 * brace - .164 * gather, 0, -.038 * balance);
    rig.turn("chest", -.126 * gather);
    rig.turn("neck", -.048 * brace - .345 * gather);
    rig.turn("head", -.165 * gather);
    rig.turn("jaw", gape);
    rig.turn("forearmL", -.14 * brace - .20 * gather + .14 * lunge, 0, .085 * lunge);
    rig.turn("forearmR", -.14 * brace - .20 * gather + .14 * lunge, 0, -.085 * lunge);
    rig.turn("tail01", -.244 * lunge + .086 * gather + .025 * brace);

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
