import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";

export const legChains = {
  L: ["thighL", "shinL", "hockL", "toeL"],
  R: ["thighR", "shinR", "hockR", "toeR"],
};

// Model-space knee poles. A planted leg keeps folding forward when the
// hips move across the line between the original hip and ankle.
export const kneeDirections = { L: [-.065, 0, 1], R: [.065, 0, 1] };

const leftPlant = .64;
const rightPlant = .91;

export const roarTimeScale = 1.5;
export const roarAimUntil = .29 * roarTimeScale;
export const roarLeftPlant = leftPlant * roarTimeScale;
export const roarImpact = roarLeftPlant + .56;

export function roarClip(author) {
  const duration = roarImpact + (2.73 - rightPlant) * roarTimeScale;
  return author.clip("Roar", duration, (rig, seconds) => {
    // Give the transfer between planted feet its own beat.
    let t = seconds / roarTimeScale;
    if (seconds >= roarImpact) {
      t = rightPlant + (seconds - roarImpact) / roarTimeScale;
    } else if (seconds > roarLeftPlant) {
      const progress = (seconds - roarLeftPlant) / (roarImpact - roarLeftPlant);
      t = leftPlant + (rightPlant - leftPlant) * progress;
    }
    const gather = poseCurve(t, .15, 0, .41, .65, .65, 1, .82, .90, rightPlant, .73, 1.06, 0);
    const sink = poseCurve(t, rightPlant, 0, 1.04, 1, 1.23, .74, 1.60, .59, 1.85, .49, 2.43, 0);
    const press = poseCurve(t, rightPlant, 0, 1.09, 1, 1.35, .87, 1.54, .98, 1.86, .62, 2.38, 0);
    const voice = poseCurve(t, .37, 0, .70, .13, .83, .22, rightPlant, .82, 1.04, 1,
      1.25, .81, 1.48, .94, 1.79, .61, 2.19, 0);
    const breath = voice * Math.sin((t - rightPlant) * 30) * .019;
    const rightLoad = poseCurve(t, .18, 0, .43, 1, leftPlant, 0, 2.24, 0, 2.40, .72, 2.61, 0);
    const leftLoad = poseCurve(t, leftPlant, 0, .77, 1, rightPlant, 0, 1.92, 0, 2.07, .72, 2.24, 0);
    const balance = rightLoad - leftLoad;

    rig.shift("pelvis", .057 * balance, -.086 * gather - .151 * sink - .010 * press,
      -.063 * gather + .089 * press + .022 * sink);
    rig.turn("pelvis", .037 * gather + .118 * sink + .041 * press, 0, -.037 * balance);
    rig.turn("spine", -.095 * gather + .106 * press + .018 * sink);
    rig.turn("chest", -.070 * gather + .133 * press + .024 * voice + breath);
    rig.turn("neck", .055 * gather - .185 * sink - .042 * press + breath);
    rig.turn("head", .012 * gather - .176 * press - .174 * voice - breath);
    rig.turn("jaw", .571 * voice + .025 * sink + breath);
    rig.turn("forearmL", -.29 * gather + .38 * press + .18 * sink, 0, .22 * voice);
    rig.turn("forearmR", -.23 * gather + .30 * press + .17 * sink, 0, -.17 * voice);

    for (let i = 1; i <= 5; i++) {
      const recoil = poseCurve(t - i * .040, .25, 0, .68, .46, 1.02, -.61, 1.32, -.35, 1.66, .17, 2.37, 0);
      rig.turn("tail0" + i, .10 * recoil - .036 * press, recoil * (.09 + i * .012));
    }

    // Alternate support as the feet open sideways, then hold both contacts.
    const spread = .126;
    const leftSpread = poseCurve(t, .36, 0, leftPlant - .014, 1, 2.27, 1, 2.55, 0);
    const rightSpread = poseCurve(t, .68, 0, rightPlant - .014, 1, 1.99, 1, 2.20, 0);
    const leftLift = poseCurve(t, .33, 0, .47, .066, .56, .037, leftPlant, 0) +
      poseCurve(t, 2.24, 0, 2.40, .043, 2.57, 0);
    const rightLift = poseCurve(t, .664, 0, .77, .063, .85, .032, rightPlant, 0) +
      poseCurve(t, 1.96, 0, 2.09, .043, 2.22, 0);
    rig.foot("L", -spread * leftSpread, leftLift, 0, 0, kneeDirections.L);
    rig.foot("R", spread * rightSpread, rightLift, 0, 0, kneeDirections.R);
  });
}
