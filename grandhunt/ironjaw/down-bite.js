import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";
import { kneeDirections } from "./roar.js?v=ostelgar-side-step1";

const biteChain = /^(pelvis|spine|chest|neck|head|jaw)\./;

export function downBiteClip(author, source) {
  const { name, duration, userData } = source;
  const impact = userData.impactTime;
  const clip = author.clip(name, duration, (rig, t) => {
    const brace = poseCurve(t, .16, 0, .48, 1, .59, .88, .87, 0);
    const drop = poseCurve(t, .53, 0, impact, 1, impact + .11, 1, duration - .20, 0);
    const gape = poseCurve(t, .33, 0, .71, .59, .85, .49, .935, .22, impact, 0);

    // Preserve the original bite position at contact for each reach.
    // The legs and tail take their pose from the standing rig.
    rig.load(name, impact, drop, track => biteChain.test(track));
    rig.shift("pelvis", 0, -.031 * brace, -.022 * brace);
    rig.turn("spine", -.072 * brace);
    rig.turn("neck", -.049 * brace);
    rig.turn("jaw", gape);
    rig.turn("forearmL", -.14 * brace + .14 * drop, 0, .085 * drop);
    rig.turn("forearmR", -.14 * brace + .14 * drop, 0, -.085 * drop);
    rig.turn("tail01", -.244 * drop + .025 * brace);
    rig.foot("L", 0, 0, 0, 0, kneeDirections.L);
    rig.foot("R", 0, 0, 0, 0, kneeDirections.R);
  });
  clip.userData = userData;
  return clip;
}
