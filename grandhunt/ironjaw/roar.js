import { poseCurve } from "../apex-motion.js?v=ostelgar-stance1";

export const legChains = {
  L: ["thighL", "shinL", "hockL", "toeL"],
  R: ["thighR", "shinR", "hockR", "toeR"],
};

// Model-space knee poles. A planted leg keeps folding forward when the
// hips move across the line between the original hip and ankle.
export const kneeDirections = { L: [-.065, 0, 1], R: [.065, 0, 1] };

export const roarAimUntil = .29;
export const roarImpact = .91;

export function roarClip(author) {
  return author.clip("Roar", 2.73, (rig, t) => {
    const gather = poseCurve(t, .15, 0, .38, .55, .64, 1, .78, .89, .99, 0);
    const sink = poseCurve(t, .83, 0, roarImpact, .49, 1.01, 1, 1.22, .74, 1.60, .59, 1.85, .49, 2.43, 0);
    const press = poseCurve(t, .83, 0, roarImpact, .23, 1.08, 1, 1.32, .87, 1.51, .98, 1.86, .62, 2.38, 0);
    const voice = poseCurve(t, .37, 0, .70, .13, .83, .22, roarImpact, .82, 1.04, 1,
      1.25, .81, 1.48, .94, 1.79, .61, 2.19, 0);
    const breath = voice * Math.sin((t - roarImpact) * 30) * .019;

    rig.shift("pelvis", .017 * gather - .019 * press, -.119 * gather - .144 * sink - .012 * press,
      -.103 * gather + .169 * press + .034 * sink);
    rig.turn("pelvis", .037 * gather + .118 * sink + .041 * press, 0, .023 * gather - .019 * sink);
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

    // Keep the rear foot planted as the lead foot reaches and takes the load.
    const plant = poseCurve(t, .36, 0, roarImpact, 1, 1.98, 1, 2.56, 0);
    const lift = poseCurve(t, .34, 0, .61, .075, .77, .059, .86, .030, roarImpact, 0) +
      poseCurve(t, 1.98, 0, 2.25, .047, 2.56, 0);
    const pitch = poseCurve(t, .35, 0, .62, .12, .78, .07, roarImpact, 0);
    rig.foot("R", 0, 0, 0, 0, kneeDirections.R);
    rig.foot("L", 0, lift, .30 * plant, pitch, kneeDirections.L);
    rig.turn("toeL", -pitch);
  });
}
