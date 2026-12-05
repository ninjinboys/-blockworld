import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { cloneRig } from "../skinned-rig.js?v=1";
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

function fieldClips(animations) {
  const clips = new Map(), travel = new Map();
  const swim = animations.find(clip => clip.name === "Swim");
  const isLimb = track => /^(Fore|Hind)/.test(track.name);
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
    if (clip.name === "Swim") continue;
    const limbs = swim.tracks.filter(isLimb).map(track => track.clone().scale(clip.duration / swim.duration));
    const submerged = new THREE.AnimationClip(clip.name + "Water", clip.duration, [...clip.tracks.filter(track => !isLimb(track)), ...limbs]);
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
    const { discharge, charge, beam } = actor.zegrado;
    const alive = actor.phase !== "down";
    const pulse = alive ? Math.min(1, discharge * 4) : 0;
    armor.material.emissiveIntensity = baseline * (alive ? 1 : .12);
    seams(clip === "Charge" || clip === "SkyRoar" ? time * 1.45 : -3, alive ? charge * .65 + pulse : 0);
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
    } else if (pulse && clip === "TailSweep") {
      fin.getWorldPosition(to);
      ribbons.bolt(joints[8], to, pulse, 16, 4.5);
    } else if (pulse && clip === "ThunderBind" && beam) {
      to.set(beam.x, beam.elevation, beam.y);
      ribbons.bolt(head, to, pulse, 26, 6.5);
      ribbons.bolt(bite, to, pulse * .72, 19, 3.5);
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
  const { scene, animations } = await new GLTFLoader().loadAsync(new URL("./zegrado.glb?v=zegrado-black1", import.meta.url).href);
  const bounds = new THREE.Box3().setFromObject(scene);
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
