import { poseCurve } from "../apex-motion.js?v=ostelgar-bite-grab1";
import { kneeDirections } from "./roar.js?v=ostelgar-roar-pace1";

const leftPlant = .68;
const rightPlant = 1.04;
const impact = 1.62;
const neckBend = [0, 1, 0];

export const biteHeadChain = ["chest", "neck", "head"];
export const downBitePlants = [["L", leftPlant], ["R", rightPlant]];
export const downBiteTargets = { DownBite: .507, DownBiteReach: .662 };

// Skull, jaw hinge, and front tooth rows in the standing model's YZ plane.
const skull = [.844, .790];
const hinge = [.770, .755];
const upperTeeth = [.725, 1.10];
const lowerTeeth = [.650, 1.10];
export const mouthHeight = (upperTeeth[0] + lowerTeeth[0]) / 2;

function rotate(y, z, pitch) {
  const sine = Math.sin(pitch), cosine = Math.cos(pitch);
  return [y * cosine - z * sine, y * sine + z * cosine];
}

export function placeMouth(rig, height, forward, pitch, gape, balance = 0) {
  const [upperY, upperZ] = rotate(upperTeeth[0] - skull[0], upperTeeth[1] - skull[1], pitch);
  const [hingeY, hingeZ] = rotate(hinge[0] - skull[0], hinge[1] - skull[1], pitch);
  const [lowerY, lowerZ] = rotate(lowerTeeth[0] - hinge[0], lowerTeeth[1] - hinge[1], pitch + gape);
  // Follow the opening between the teeth as the jaw turns about its hinge.
  rig.placeHead(.017 * balance, height - skull[0] - (upperY + hingeY + lowerY) / 2,
    forward - skull[1] - (upperZ + hingeZ + lowerZ) / 2, pitch, neckBend);
  rig.turn("jaw", gape);
}

export function downBiteClip(author, source) {
  const { name, userData } = source;
  const captureForward = downBiteTargets[name];
  const extraReach = captureForward - downBiteTargets.DownBite;
  const clip = author.clip(name, 3.22, (rig, t) => {
    const brace = poseCurve(t, .30, 0, 1.14, 1, 2.07, 1, 2.67, 0);
    const drop = brace * poseCurve(t, 1.17, 0, impact, 1);
    const lift = brace * poseCurve(t, impact + .11, 0, 2.07, 1);
    const close = brace * poseCurve(t, 1.42, 0, impact, 1);
    const gape = poseCurve(t, .78, 0, 1.14, .68, 1.39, .68, 1.52, .46, 1.58, .20, impact, 0);
    const rightLoad = poseCurve(t, .18, 0, .40, 1, leftPlant, 0, 2.73, 0, 2.88, .78, 3.14, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .86, 1, rightPlant, 0, 2.36, 0, 2.52, .78, 2.73, 0);
    const balance = rightLoad - leftLoad;

    rig.shift("pelvis", .050 * balance, -.003 * brace - .066 * drop + .046 * lift, (-.249 + extraReach) * brace);
    rig.turn("pelvis", .007 * brace + .151 * drop - .090 * lift, 0, -.027 * balance);
    rig.turn("spine", .019 * brace + .151 * drop - .105 * lift);

    // Set the open jaws directly above the target. The bite travels down
    // through that point before the closed mouth is lifted away.
    const height = mouthHeight + (.48 - mouthHeight) * brace - .349 * drop + .168 * lift;
    const forward = upperTeeth[1] + (captureForward - upperTeeth[1]) * brace - .018 * lift;
    const pitch = .69 * brace + .30 * close - .05 * lift;
    placeMouth(rig, height, forward, pitch, gape, balance);

    rig.turn("forearmL", -.18 * brace + .32 * drop, 0, .08 * drop);
    rig.turn("forearmR", -.18 * brace + .32 * drop, 0, -.08 * drop);
    rig.turn("tail01", -.10 * brace - .148 * drop + .09 * lift);
    rig.turn("tail02", .062 * drop);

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
