import { poseCurve } from "../apex-motion.js?v=ostelgar-roar2";

export const legChains = {
  L: ["thighL", "shinL", "hockL", "toeL"],
  R: ["thighR", "shinR", "hockR", "toeR"],
};

export const roarAimUntil = .29;
export const roarImpact = .87;

export function roarClip(author) {
  return author.clip("Roar", 2.73, (rig, t) => {
    const gather = poseCurve(t, .15, 0, .38, .55, .66, 1, .76, .9, .94, 0);
    const sink = poseCurve(t, .78, 0, roarImpact, .63, .96, 1, 1.17, .68, 1.56, .58, 1.83, .49, 2.43, 0);
    const press = poseCurve(t, .69, 0, .83, .22, .99, 1, 1.28, .83, 1.47, .96, 1.85, .53, 2.38, 0);
    const voice = poseCurve(t, .37, 0, .70, .13, .79, .22, roarImpact, .82, .99, 1,
      1.20, .81, 1.43, .94, 1.75, .61, 2.17, 0);
    const breath = voice * Math.sin((t - roarImpact) * 30) * .019;

    rig.shift("pelvis", .070 * gather - .043 * sink, -.114 * gather - .138 * sink - .015 * press,
      -.099 * gather + .091 * press + .025 * sink);
    rig.turn("pelvis", .037 * gather + .118 * sink + .041 * press, 0, .098 * gather - .084 * sink);
    rig.turn("spine", -.095 * gather + .106 * press + .018 * sink, 0, -.042 * gather + .039 * sink);
    rig.turn("chest", -.070 * gather + .133 * press + .024 * voice + breath, 0, -.045 * gather + .030 * sink);
    rig.turn("neck", .055 * gather - .185 * sink - .042 * press + breath);
    rig.turn("head", .012 * gather - .176 * press - .174 * voice - breath);
    rig.turn("jaw", .571 * voice + .025 * sink + breath);
    rig.turn("forearmL", -.29 * gather + .38 * press + .18 * sink, 0, .22 * voice);
    rig.turn("forearmR", -.23 * gather + .30 * press + .17 * sink, 0, -.17 * voice);

    for (let i = 1; i <= 5; i++) {
      const recoil = poseCurve(t - i * .040, .25, 0, .67, .46, .98, -.61, 1.28, -.35, 1.63, .17, 2.33, 0);
      rig.turn("tail0" + i, .10 * recoil - .036 * press, recoil * (.09 + i * .012));
    }

    // Hold the right foot through the stomp and the weight transfer. The
    // left foot stays in its wider stance until the chest has settled.
    const plant = poseCurve(t, .34, 0, .81, 1, 1.95, 1, 2.51, 0);
    const lift = poseCurve(t, .33, 0, .63, .091, .74, .077, .83, .038, roarImpact, 0) +
      poseCurve(t, 1.95, 0, 2.24, .052, 2.51, 0);
    const pitch = poseCurve(t, .35, 0, .61, .20, .76, .12, roarImpact, 0);
    rig.foot("R");
    rig.foot("L", -.049 * plant, lift, .124 * plant, pitch);
    rig.turn("toeL", -pitch);
  });
}
