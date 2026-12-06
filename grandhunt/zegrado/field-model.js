import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { cloneRig } from "../skinned-rig.js?v=1";
import { fieldPoseAuthor, poseCurve } from "../apex-motion.js?v=apex-moves1";
import { animateSeams, electricRibbons } from "./effects.js?v=zegrado-sea1";

const anchors = [
  ["FinTip", .082, "tail"], ["Tail5", .105, "tail"], ["Tail4", .135, "tail"],
  ["Tail3", .142, "tail"], ["Tail2", .158, "tail"], ["Tail1", .181, "tail"],
  ["Pelvis", .23, "body"], ["Chest", .255, "body"], ["NeckBase", .176, "body"],
  ["Neck", .145, "head"], ["Head", .138, "head"], ["Jaw", .105, "head"], ["Muzzle", .079, "head"],
  ...["ForeL", "ForeR", "HindL", "HindR"].flatMap(leg => [
    [leg + "Lower", .115, "limb"], [leg + "Toes", .088, "limb"],
  ]),
];
const travelClips = new Set(["Walk", "Swim", "LightningRush", "Overcharge"]);
const sectionsStride = anchors.length * 3;
const isLimb = name => /^(Fore|Hind)/.test(name);

function fightClips(model, clips) {
  const paws = ["ForeL", "ForeR", "HindL", "HindR"];
  const legs = Object.fromEntries(paws.map(name => [name, [name + "Upper", name + "Lower", name + "Foot"]]));
  const author = fieldPoseAuthor(model, clips, legs);
  const added = [];
  for (const swimming of [false, true]) {
    const suffix = swimming ? "Water" : "";
    added.push(author.clip("BellyDive" + suffix, 2.62, (rig, t) => {
      const bend = poseCurve(t, 0, 0, .28, .34, .82, 1, 1.14, .69, 1.38, 0);
      const pulse = poseCurve(t, 0, 0, 1.03, 0, 1.24, 1, 1.38, .84, 1.64, .1, 2.45, 0);
      if (swimming) rig.load("Swim", .52 + t * .65, 1, isLimb);
      rig.shift("Root", .023 * bend - .036 * pulse, -.096 * bend + .057 * pulse, -.065 * bend + .093 * pulse);
      rig.turn("Pelvis", -.11 * bend + .17 * pulse, -.13 * bend, -.12 * bend);
      rig.turn("Chest", .22 * bend + .16 * pulse, .20 * bend, .28 * bend - .16 * pulse);
      rig.turn("NeckBase", .22 * bend + .12 * pulse, -.095 * bend, -.15 * bend);
      rig.turn("Neck", .20 * bend, .09 * pulse, -.09 * bend);
      rig.turn("Head", -.15 * bend + .20 * pulse);
      rig.turn("Jaw", .41 * pulse);
      for (let i = 1; i <= 5; i++) {
        const ripple = poseCurve(t - .047 * (i - 1), 0, 0, .84, -.55, 1.23, 1, 1.46, -.23, 2.09, 0);
        rig.turn("Tail" + i, (.13 + .011 * i) * ripple, (.17 + .029 * i) * ripple);
      }
      if (!swimming) for (const paw of paws) rig.foot(paw);
    }));
    for (const [side, sign] of [["L", -1], ["R", 1]]) {
      added.push(author.clip("Coil" + side + suffix, 2.18, (rig, t) => {
        const twist = poseCurve(t, 0, 0, .47, -.81, .73, -1, .89, -.79, 1.10, 1, 1.27, .88, 1.68, .18, 2.18, 0);
        const strain = poseCurve(t, 0, 0, .45, .36, .85, .64, 1.11, 1, 1.57, .24, 2.18, 0);
        if (swimming) rig.load("Swim", .45 + t * .61, 1, isLimb);
        rig.shift("Root", -sign * .047 * twist, -.082 * strain, -.057 * strain);
        rig.turn("Pelvis", -.076 * strain, -sign * .41 * twist, sign * .16 * twist);
        rig.turn("Chest", -.041 * strain, sign * .56 * twist, -sign * .24 * twist);
        rig.turn("NeckBase", .14 * strain, sign * .13 * twist);
        rig.turn("Head", -.04 * strain, -sign * .15 * twist);
        rig.turn("Jaw", .16 * strain);
        for (let i = 1; i <= 5; i++) {
          const coil = poseCurve(t - (i - 1) * .07, 0, 0, .60, -1, .83, -.8, 1.08, 1, 1.31, .74, 1.86, 0);
          rig.turn("Tail" + i, -.11 * strain * Math.sin(i * .6), -sign * (.27 + i * .035) * coil, sign * .10 * coil);
        }
        if (!swimming) for (const paw of paws) rig.foot(paw);
      }));
    }
  }
  const revised = clips.map(clip =>
    author.clip(clip.name, clip.duration, (rig, t) => {
      rig.load(clip.name, t);
      const swimming = clip.name === "Swim";
      const phase = Math.min(1, t / clip.duration);
      const envelope = Math.sin(phase * Math.PI);
      if (swimming || clip.name === "Walk") {
        const power = envelope ** 1.5 * Math.sin(t * (swimming ? 3.08 : 5.12) - .37);
        rig.turn("Chest", -.021 * power, .081 * power, -.083 * power);
        rig.turn("NeckBase", .028 * power, -.065 * power, .057 * power);
        rig.turn("Head", -.019 * power, -.019 * power);
        for (let i = 1; i <= 5; i++) {
          const whip = envelope * Math.sin(t * 3.08 - i * .62 - .37);
          rig.turn("Tail" + i, -.029 * whip, swimming ? (.043 + .012 * i) * whip : .027 * power);
        }
      } else {
        const force = poseCurve(phase, 0, 0, .21, .24, .51, 1, .71, .43, 1, 0);
        const rise = clip.name === "Charge" || clip.name === "SkyRoar" || clip.name === "SpineBurst";
        const hit = clip.name === "Idle" ? .26 : 1;
        rig.turn("Chest", (rise ? -.13 : .054) * force * hit);
        rig.turn("NeckBase", (rise ? .11 : -.048) * force * hit);
        for (let i = 1; i <= 5; i++) {
          const wake = envelope * Math.sin(t * 5.7 - i * .69);
          rig.turn("Tail" + i, .026 * wake * hit, .065 * wake * hit);
        }
      }
    }));
  return [...revised, ...added];
}

function fieldClips(animations) {
  const clips = new Map(), travel = new Map();
  const swim = animations.find(clip => clip.name === "Swim");
  const custom = new Set(animations.map(clip => clip.name));
  for (const source of animations) {
    const clip = source.clone();
    const position = clip.tracks.find(track => track.name === "Root.position");
    if (travelClips.has(clip.name)) {
      travel.set(clip.name, position.clone().createInterpolant());
      const rise = clip.name === "Swim" ? position.values[1] : 0;
      for (let i = 0; i < position.values.length; i += 3) {
        position.values[i + 1] -= rise;
        position.values[i + 2] = 0;
      }
    }
    clips.set(clip.name, clip);
    if (clip.name === "Swim" || clip.name.endsWith("Water") || custom.has(clip.name + "Water")) continue;
    const limbs = swim.tracks.filter(track => isLimb(track.name)).map(track => track.clone().scale(clip.duration / swim.duration));
    const submerged = new THREE.AnimationClip(clip.name + "Water", clip.duration, [...clip.tracks.filter(track => !isLimb(track.name)), ...limbs]);
    clips.set(submerged.name, submerged);
  }
  return { clips, travel };
}

function collisionFrames(model, clips, scale, sole) {
  const mixer = new THREE.AnimationMixer(model);
  const bones = anchors.map(([name]) => model.getObjectByName(name));
  const point = new THREE.Vector3();
  let reach = 0;
  const frames = new Map();
  for (const [name, clip] of clips) {
    const steps = Math.ceil(clip.duration * 24);
    const track = new Float32Array((steps + 1) * sectionsStride);
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play();
    action.paused = true;
    for (let i = 0; i <= steps; i++) {
      action.time = i / steps * clip.duration;
      mixer.update(0);
      model.updateMatrixWorld(true);
      let offset = i * sectionsStride;
      bones.forEach((bone, j) => {
        point.setFromMatrixPosition(bone.matrixWorld);
        track[offset++] = point.z * scale;
        track[offset++] = -point.x * scale;
        track[offset++] = (point.y + sole) * scale;
        reach = Math.max(reach, (Math.hypot(point.x, point.z) + anchors[j][1]) * scale);
      });
    }
    action.stop();
    frames.set(name, { steps, duration: clip.duration, track });
  }
  return {
    reach,
    sample(name, time) {
      const { steps, duration, track } = frames.get(name);
      const frame = THREE.MathUtils.clamp(time / duration, 0, 1) * steps;
      const lower = Math.min(steps - 1, Math.floor(frame)), t = frame - lower;
      let offset = lower * sectionsStride;
      const next = () => {
        const i = offset++;
        return THREE.MathUtils.lerp(track[i], track[i + sectionsStride], t);
      };
      return anchors.map(([, radius, part]) => [next(), radius * scale, next(), part, next()]);
    },
  };
}

function fieldLightning(layer, model) {
  const armor = model.getObjectByName("ArmorSeams");
  armor.material = armor.material.clone();
  armor.castShadow = false;
  const baseline = armor.material.emissiveIntensity;
  const seams = animateSeams(armor.material);
  const ribbons = electricRibbons(layer);
  const organs = Array.from({ length: 11 }, (_, index) => model.getObjectByName("Organ" + index));
  const joints = organs.map(() => new THREE.Vector3());
  const muzzle = model.getObjectByName("Muzzle"), jaw = model.getObjectByName("LowerMuzzle");
  const fin = model.getObjectByName("FinTip");
  const head = new THREE.Vector3(), bite = new THREE.Vector3();
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  return (actor, fieldTime, camera, surface) => {
    const { clip, time } = actor.motion;
    const { discharge, charge, beam, bellyArc } = actor.zegrado;
    const alive = actor.phase !== "down";
    const pulse = alive ? Math.min(1, discharge * 4) : 0;
    armor.material.emissiveIntensity = baseline * (alive ? 1 : .12);
    const bellyCharge = clip === "BellyDive" ? poseCurve(time, 0, 0, .49, .45, 1.2, 1, 1.45, .12, 2.62, 0) : 0;
    seams(clip === "Charge" || clip === "SkyRoar" || clip === "BellyDive" ? time * 1.45 : -3,
      alive ? charge * .65 + pulse + bellyCharge * .89 : 0);
    ribbons.begin(fieldTime, camera);
    const bodyArc = alive && (actor.enraged || clip === "Charge" || (clip === "LightningRush" && time > .4 && time < 1.55));
    if (bodyArc || pulse) {
      organs.forEach((organ, i) => organ.getWorldPosition(joints[i]));
      muzzle.getWorldPosition(head);
      jaw.getWorldPosition(bite);
    }
    if (bodyArc) {
      const energy = clip === "Charge" ? .33 * Math.sin(Math.min(1, time / 3.72) * Math.PI) : .46;
      for (let i = 0; i < joints.length - 1; i++) {
        const flicker = Math.max(0, Math.sin(fieldTime * 18 - i * .85));
        ribbons.bolt(joints[i], joints[i + 1], energy * flicker, 13, 2.4);
      }
    }
    if (pulse && (clip === "ThunderFang" || clip === "LightningRush")) {
      ribbons.bolt(head, bite, pulse, 8, 4.5);
    } else if (pulse && (clip === "TailSweep" || clip.startsWith("Coil"))) {
      fin.getWorldPosition(to);
      ribbons.bolt(joints[8], to, pulse, 16, 4.5);
    } else if (pulse && clip === "ThunderBind" && beam) {
      to.set(beam.x, beam.elevation, beam.y);
      ribbons.bolt(head, to, pulse, 26, 6.5);
      ribbons.bolt(bite, to, pulse * .72, 19, 3.5);
    } else if (pulse && clip === "BellyDive" && bellyArc) {
      from.set(bellyArc.x, bellyArc.elevation, bellyArc.y);
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7;
        const span = bellyArc.radius * (.68 + .12 * (i % 3));
        to.set(from.x + Math.cos(angle) * span, from.y + 5 * (i % 4), from.z + Math.sin(angle) * span);
        ribbons.bolt(joints[2 + i % 5], to, pulse, 21, 5.8);
      }
    } else if (pulse && ["SpineBurst", "WaterStrike", "SkyRoar"].includes(clip)) {
      const water = clip === "WaterStrike";
      const radius = water ? 382 : clip === "SkyRoar" ? 338 : 249;
      const spread = radius * Math.min(1, .55 + (1 - pulse) * .45);
      if (water) {
        from.set(head.x, surface + 1.6, head.z);
        ribbons.bolt(head, from, pulse, 8, 4.2);
      }
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + .25;
        if (!water) from.copy(joints[(i * 3) % joints.length]);
        to.set(from.x + Math.cos(a) * spread, water ? surface + 1.6 : from.y - 19 + (i % 4) * 12,
          from.z + Math.sin(a) * spread);
        ribbons.bolt(from, to, pulse * .83, water ? 23 : 31, 5);
      }
    }
    ribbons.finish();
  };
}

function buildRig(layer, source, clips, scale, sole) {
  const root = new THREE.Group();
  const model = cloneRig(source);
  const facing = new THREE.Group();
  facing.rotation.y = Math.PI / 2;
  facing.scale.setScalar(scale);
  model.position.y = sole;
  facing.add(model);
  root.add(facing);
  layer.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map([...clips].map(([name, clip]) => [name, mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1)]));
  let owner, active, previous, lastTick, fadeEnd, fall;
  return {
    root,
    effects: fieldLightning(layer, model),
    pose(actor, fieldTime, dt) {
      if (owner !== actor) {
        mixer.stopAllAction();
        owner = actor;
        active = previous = null;
        lastTick = fieldTime;
        fall = 0;
      }
      root.position.set(actor.x, actor.elevation, actor.y);
      root.rotation.y = -actor.angle;
      const next = actions.get(actor.motion.pose);
      if (active !== next) {
        previous?.stop();
        previous = active;
        active = next.reset().setEffectiveWeight(1).play();
        active.paused = true;
        if (previous) {
          previous.crossFadeTo(active, .17, false);
          fadeEnd = mixer.time + .17;
        }
      }
      active.time = actor.motion.time;
      mixer.update(Math.max(0, fieldTime - lastTick));
      lastTick = fieldTime;
      if (previous && mixer.time >= fadeEnd) {
        previous.stop();
        previous = null;
      }
      if (actor.phase === "down") fall = Math.min(1, fall + dt * 1.1);
      model.rotation.z = -1.19 * THREE.MathUtils.smoothstep(fall, 0, 1);
      root.updateMatrixWorld(true);
    },
  };
}

export async function loadZegrado() {
  const { scene, animations: source } = await new GLTFLoader().loadAsync(new URL("./zegrado.glb?v=zegrado-black1", import.meta.url).href);
  const bounds = new THREE.Box3().setFromObject(scene);
  const animations = fightClips(scene, source);
  // The 28 m body uses the same field scale as the other large monsters.
  const scale = 1160 / (bounds.max.z - bounds.min.z), sole = -bounds.min.y;
  const durations = Object.fromEntries(animations.map(clip => [clip.name, clip.duration]));
  const { clips, travel } = fieldClips(animations);
  return {
    durations,
    ...collisionFrames(scene, clips, scale, sole),
    travel: (clip, time) => travel.get(clip).evaluate(time)[2] * scale,
    coreHeight: (.655 - .23) * scale,
    build: layer => buildRig(layer, scene, clips, scale, sole),
  };
}
