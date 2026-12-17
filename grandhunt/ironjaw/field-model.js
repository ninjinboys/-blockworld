import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { cloneRig } from "../skinned-rig.js?v=1";
import { fieldPoseAuthor, poseCurve } from "../apex-motion.js?v=ostelgar-bite-grab1";
import { legChains, roarClip, roarTimeScale, roarAimUntil, roarLeftPlant, roarImpact } from "./roar.js?v=ostelgar-roar-pace1";
import { biteHeadChain, downBiteClip, downBitePlants, downBiteTargets } from "./down-bite.js?v=ostelgar-bite-grab1";
import { closeAttackClips, closeAttackWindows } from "./close-attacks.js?v=ostelgar-close1";

import { crusherImpact, fangImpacts, releaseImpact } from "./special-motions.js?v=1";

const attacksByKind = {
  ironjaw: {
    release: { clip: "DarkRelease", pulseAt: releaseImpact, introEnd: 2.38 },
    fang: { clip: "DarkFangChain", impacts: fangImpacts },
    crusher: { clip: "BoneCrusher", impacts: [crusherImpact] },
  },
  alsgar: {
    release: { clip: "RadiantRelease", pulseAt: 1.60, introEnd: 2.35 },
    fang: { clip: "LightFang", impacts: [.74], waveRange: 88 },
    crusher: { clip: "RadiantCollapse", impacts: [1.99], waveRange: 142 },
  },
};

const baseScale = 175;
const sampleRate = 30;
const coordinates = 3;

// The anchor coordinates are in the GLB's standing pose, with +Z toward the head.
const anchors = [
  ["tail05", 0, .65, -1.60, 20, "tail"],
  ["tail05", 0, .65, -1.40, 22, "tail"],
  ["tail04", 0, .66, -1.17, 24, "tail"],
  ["tail03", 0, .71, -.92, 28, "tail"],
  ["tail02", 0, .72, -.65, 36, "tail"],
  ["pelvis", 0, .67, -.29, 49, "body"],
  ["spine", 0, .69, .02, 53, "body"],
  ["chest", 0, .71, .32, 47, "body"],
  ["thighL", -.197, .46, .015, 23, "leg"],
  ["thighR", .197, .46, .015, 23, "leg"],
  ["neck", 0, .77, .59, 37, "body"],
  ["head", 0, .77, .88, 32, "head"],
  ["head", 0, .74, 1.07, 27, "head"],
  ["jaw", 0, .63, 1.04, 25, "jaw"],
  ["toeL", null, 0, 0, 18, "footL"],
  ["toeR", null, 0, 0, 18, "footR"],
];

const bellyAnchors = ["pelvis", "spine"].map(name => anchors.findIndex(([bone]) => bone === name));

function bellySections(pose) {
  // Keep the contact inside the torso between the legs.
  return bellyAnchors.map(index => {
    const [forward, radius, side, part, height] = pose[index];
    return [forward, radius * .81, side, part, height];
  });
}

function fightClips(model, clips, special) {
  const author = fieldPoseAuthor(model, clips, legChains, biteHeadChain);
  const added = [];
  for (const [side, sign] of [["L", -1], ["R", 1]]) {
    const planted = side === "L" ? "R" : "L";
    added.push(author.clip("Stomp" + side, 1.88, (rig, t) => {
      const load = poseCurve(t, 0, 0, .23, .7, .61, 1, .77, .63, .91, 0, 1.88, 0);
      const kick = poseCurve(t, 0, 0, .23, 0, .67, 1, .75, .91, .90, 0, 1.88, 0);
      const sink = poseCurve(t, 0, 0, .81, 0, .92, 1, 1.16, .62, 1.70, 0, 1.88, 0);
      const reach = poseCurve(t, 0, 0, .69, .27, .90, 1, 1.31, 1, 1.76, 0, 1.88, 0);
      rig.shift("pelvis", sign * (-.088 * load + .058 * sink), -.058 * load - .119 * sink, -.071 * load + .041 * sink);
      rig.turn("pelvis", -.14 * load + .30 * sink, -.13 * sign * load, sign * (.21 * load - .16 * sink));
      rig.turn("chest", -.18 * load + .25 * sink, sign * .09 * load, sign * -.11 * load);
      rig.turn("neck", -.18 * load + .17 * sink, sign * .18 * load, 0);
      rig.turn("jaw", .12 * load + .10 * sink);
      rig.turn("forearm" + side, -.14 * load + .25 * sink, 0, sign * .28 * load);
      for (let i = 1; i <= 5; i++) {
        const follow = poseCurve(t - i * .038, 0, 0, .62, .24, .94, -.21, 1.48, 0);
        rig.turn("tail0" + i, follow * .42, follow * sign * .78, 0);
      }
      rig.foot(planted);
      rig.foot(side, sign * .046 * reach, .246 * kick, -.040 * reach);
    }));
    added.push(author.clip("SideBite" + side, 1.95, (rig, t) => {
      const source = poseCurve(t, 0, 0, .58, .53, .77, .78, 1.02, 1, 1.95, 2.60);
      rig.load("Bite", source);
      const sweep = poseCurve(t, 0, 0, .48, -.59, .60, -.54, .81, 1, .96, .94, 1.24, .62, 1.86, 0);
      rig.shift("pelvis", sign * .062 * sweep, -.025 * Math.abs(sweep), 0);
      rig.turn("spine", 0, sign * .25 * sweep, sign * .09 * sweep);
      rig.turn("chest", .05 * sweep, sign * .38 * sweep, sign * -.10 * sweep);
      rig.turn("neck", -.08 * Math.abs(sweep), sign * .43 * sweep, sign * -.05 * sweep);
      rig.turn("head", -.08 * Math.abs(sweep), sign * .24 * sweep, 0);
      rig.turn("tail01", 0, -sign * .20 * sweep, 0);
      rig.turn("tail02", 0, -sign * .17 * sweep, 0);
      rig.foot(planted);
      rig.foot(side, sign * .044 * Math.max(0, sweep), .07 * Math.max(0, sweep - .42), .041 * Math.max(0, sweep));
    }));
  }
  added.push(author.clip("RushPrepare", .98, (rig, t) => {
    const crouch = poseCurve(t, 0, 0, .35, .56, .74, 1, .98, .79);
    rig.shift("pelvis", 0, -.108 * crouch, -.093 * crouch);
    rig.turn("pelvis", .22 * crouch);
    rig.turn("spine", .17 * crouch);
    rig.turn("chest", .14 * crouch);
    rig.turn("neck", -.27 * crouch);
    rig.turn("head", -.14 * crouch);
    rig.turn("jaw", .11 * crouch);
    for (let i = 1; i <= 5; i++) rig.turn("tail0" + i, -(.055 + i * .018) * crouch);
    rig.foot("L");
    rig.foot("R");
  }));
  const revised = clips.map(clip => {
    const { name, duration } = clip;
    if (special.has(name)) return clip;
    if (name === "Roar") return roarClip(author);
    if (name === "DownBite" || name === "DownBiteReach") return downBiteClip(author, clip);
    const adjusted = author.clip(name, duration, (rig, t) => {
      rig.load(name, t);
      const phase = t / duration;
      if (name === "Walk" || name === "Run") {
        const stride = Math.sin(phase * Math.PI * 2);
        const weight = name === "Run" ? 1 : .65;
        rig.turn("spine", .056 * weight * Math.cos(phase * Math.PI * 4), .063 * weight * stride, -.061 * weight * stride);
        rig.turn("neck", -.06 * weight * Math.abs(stride), -.064 * weight * stride, .036 * weight * stride);
        rig.turn("forearmL", -.26 * weight * stride);
        rig.turn("forearmR", .26 * weight * stride);
        for (let i = 1; i <= 5; i++) rig.turn("tail0" + i, 0, .067 * weight * Math.sin(phase * Math.PI * 2 - i * .52));
      } else if (name === "Idle" || name === "Search") {
        const breath = Math.sin(Math.PI * phase) ** 2;
        rig.turn("chest", -.085 * breath, 0, .028 * Math.sin(phase * Math.PI * 2));
        rig.turn("neck", .052 * breath);
      } else {
        const contact = name === "TailSweep" ? .94 : .76;
        const load = poseCurve(t, 0, 0, contact - .50, .22, contact - .21, 1, contact + .04, 0);
        const follow = poseCurve(t, 0, 0, contact - .03, 0, contact + .16, 1, Math.min(duration, contact + .81), 0);
        rig.turn("forearmL", -.28 * load + .32 * follow, 0, .17 * load);
        rig.turn("forearmR", -.22 * load + .23 * follow, 0, -.22 * load);
        if (name !== "TailSweep") {
          for (let i = 1; i <= 5; i++) {
            const response = poseCurve(t - i * .032, 0, 0, contact - .23, -.16, contact + .22, .22, duration - .15, 0);
            rig.turn("tail0" + i, response * .32, response * .39);
          }
        }
      }
    });
    adjusted.userData = clip.userData;
    return adjusted;
  });
  return [...revised, ...added, ...closeAttackClips(author)];
}

function sampleSections(model, clips, size, light) {
  const scale = baseScale * size;
  const mixer = new THREE.AnimationMixer(model);
  model.updateMatrixWorld(true);
  const joints = anchors.map(([name, x, y, z]) => {
    const bone = model.getObjectByName(name);
    if (!bone?.isBone) throw new Error("Ironjaw bone missing: " + name);
    return { bone, point: x === null ? new THREE.Vector3() : bone.worldToLocal(new THREE.Vector3(x, y, z)) };
  });
  const point = new THREE.Vector3();
  const tracks = new Map();
  let reach = 0;
  for (const clip of clips) {
    const steps = Math.ceil(clip.duration * sampleRate);
    const frames = new Float32Array((steps + 1) * joints.length * coordinates);
    const action = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    action.paused = true;
    for (let frame = 0; frame <= steps; frame++) {
      action.time = frame / steps * clip.duration;
      mixer.update(0);
      model.updateMatrixWorld(true);
      for (const [index, { bone, point: local }] of joints.entries()) {
        point.copy(local).applyMatrix4(bone.matrixWorld);
        const slot = (frame * joints.length + index) * coordinates;
        frames[slot] = point.z * scale;
        frames[slot + 1] = -point.x * scale;
        frames[slot + 2] = point.y * scale;
        reach = Math.max(reach, Math.hypot(frames[slot], frames[slot + 1]) + anchors[index][4] * size);
      }
    }
    action.stop();
    tracks.set(clip.name, { steps, frames, duration: clip.duration });
  }
  function sample(name, seconds) {
    const { steps, frames, duration } = tracks.get(name);
    const frame = THREE.MathUtils.clamp(seconds / duration, 0, 1) * steps;
    const first = Math.min(steps - 1, Math.floor(frame));
    const mix = frame - first;
    return anchors.map(([bone, , , , radius, part], index) => {
      const slot = (first * anchors.length + index) * coordinates;
      const next = slot + anchors.length * coordinates;
      return [
        THREE.MathUtils.lerp(frames[slot], frames[next], mix),
        radius * size,
        THREE.MathUtils.lerp(frames[slot + 1], frames[next + 1], mix),
        light && bone === "chest" ? "chest" : part,
        THREE.MathUtils.lerp(frames[slot + 2], frames[next + 2], mix),
      ];
    });
  }
  return { sample, reach };
}

function makeLightArc(parent) {
  const group = new THREE.Group();
  group.visible = false;
  const arcs = [];
  for (const [depth, color] of [[0, 0xfff2c5], [-12, 0xffae4a]]) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(.71, 1, 36, 3, .16, Math.PI * 1.69),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending }));
    arc.position.z = depth;
    arc.rotation.z = depth * .04;
    group.add(arc);
    arcs.push(arc);
  }
  parent.add(group);
  return (actor, time, groundAt) => {
    const wave = actor.jawWave;
    group.visible = Boolean(wave);
    if (!wave) return;
    const life = THREE.MathUtils.clamp((time - wave.at) / .46, 0, 1);
    const x = wave.x + Math.cos(wave.angle) * wave.reach * life;
    const y = wave.y + Math.sin(wave.angle) * wave.reach * life;
    group.position.set(x, groundAt(x, y) + 42, y);
    group.rotation.y = Math.PI / 2 - wave.angle;
    const spread = 26 + wave.reach * .42 * life;
    group.scale.set(spread, spread * .69, 1);
    for (const [index, arc] of arcs.entries()) arc.material.opacity = .70 * (1 - life) ** 1.5 / (index + 1);
  };
}

function buildRig(parent, source, clips, size, light) {
  const root = new THREE.Group();
  const facing = new THREE.Group();
  facing.rotation.y = Math.PI / 2;
  facing.scale.setScalar(baseScale * size);
  const model = cloneRig(source);
  const seams = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (/(?:energy|light) in armor seams$/.test(mesh.material.name)) {
      mesh.material = mesh.material.clone();
      mesh.castShadow = false;
      seams.push({ material: mesh.material, idle: mesh.material.emissiveIntensity });
    }
    // The shadow pass can reuse a bone texture across frames. Refresh it
    // before drawing the body so its pose stays in sync with the eyes and seams.
    if (mesh.isSkinnedMesh && mesh.castShadow) mesh.onBeforeRender = () => mesh.skeleton.update();
  });
  facing.add(model);
  root.add(facing);
  parent.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(clips.map(clip => [clip.name, mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1)]));
  let owner, active, outgoing;
  let blendEnd = 0;
  let lastTime = 0;
  let fall = 0;
  return {
    root,
    lightArc: light ? makeLightArc(parent) : null,
    pose(actor, fieldTime, frameTime) {
      root.position.set(actor.x, 0, actor.y);
      const reassigned = actor !== owner;
      if (reassigned) {
        mixer.stopAllAction();
        owner = actor;
        active = outgoing = undefined;
        fall = 0;
      }
      const { clip, time } = actor.motion;
      const next = actions.get(clip);
      if (next !== active) {
        outgoing?.stop();
        outgoing = active;
        active = next.reset().setEffectiveWeight(1).play();
        active.paused = true;
        if (outgoing) {
          outgoing.crossFadeTo(active, .13, false);
          blendEnd = mixer.time + .13;
        }
      }
      active.time = time;
      mixer.update(reassigned ? 0 : Math.max(0, fieldTime - lastTime));
      if (outgoing && mixer.time >= blendEnd) {
        outgoing.stop();
        outgoing = undefined;
      }
      lastTime = fieldTime;
      if (actor.phase === "down") fall = Math.min(1, fall + frameTime * 2.15);
      const weight = THREE.MathUtils.smoothstep(fall, 0, 1);
      model.rotation.z = weight * 1.48;
      model.position.y = weight * .275;
      for (const { material, idle } of seams) {
        const light = actor.kind === "alsgar";
        const pulse = actor.jawPulse ?? 0;
        const release = actor.jawPower?.remaining > 0;
        const rage = actor.enraged ? 1.38 + .16 * Math.sin(fieldTime * 4) : 1;
        material.emissiveIntensity = (idle * (light ? 1 : rage) + (light ? 1.8 : 1.35) * Number(release) +
          pulse * (light ? 4.3 : 3.1)) * (1 - weight * .8);
      }
    },
  };
}

export async function loadIronjaw(kind, size) {
  const light = kind === "alsgar";
  const attacks = attacksByKind[kind];
  const uri = light ? "../alsgar/alsgar.glb?v=1" : "./ironjaw-special.glb?v=1";
  const { scene, animations: source } = await new GLTFLoader().loadAsync(new URL(uri, import.meta.url).href);
  const special = new Set(Object.values(attacks).map(({ clip }) => clip));
  const animations = fightClips(scene, source, special);
  const durations = Object.fromEntries(animations.map(clip => [clip.name, clip.duration]));
  for (const name of ["Idle", "Walk", "Run", "Search", "Roar", "Bite", "TailSweep", "DownBite", "DownBiteReach",
    "BellyCrush", "KickL", "KickR", ...special]) {
    if (!durations[name]) throw new Error("Ironjaw clip missing: " + name);
  }
  const closeBite = animations.find(clip => clip.name === "DownBite");
  const reachBite = animations.find(clip => clip.name === "DownBiteReach");
  const downBiteImpact = closeBite.userData?.impactTime;
  if (!(downBiteImpact > 0 && downBiteImpact + .075 < Math.min(closeBite.duration, reachBite.duration)) ||
      reachBite.userData?.impactTime !== downBiteImpact) {
    throw new Error("Ironjaw downward bite is missing its impact time");
  }
  return {
    durations, attacks, downBiteImpact, downBitePlants, closeAttackWindows, bellySections,
    downBiteTargets: Object.fromEntries(Object.entries(downBiteTargets).map(([clip, z]) => [clip, z * baseScale * size])),
    roarTimeScale, roarAimUntil, roarLeftPlant, roarImpact,
    gait: { Walk: .308 * baseScale * size / (.662 * 1.68), Run: .330 * baseScale * size / (.446 * .92) },
    ...sampleSections(scene, animations, size, light),
    build: parent => buildRig(parent, scene, animations, size, light),
  };
}
