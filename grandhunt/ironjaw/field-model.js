import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";

const baseScale = 175;
const sampleRate = 30;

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
];

function sampleSections(model, clips, size) {
  const scale = baseScale * size;
  const mixer = new THREE.AnimationMixer(model);
  model.updateMatrixWorld(true);
  const joints = anchors.map(([name, x, y, z]) => {
    const bone = model.getObjectByName(name);
    if (!bone?.isBone) throw new Error("Ironjaw bone missing: " + name);
    return { bone, point: bone.worldToLocal(new THREE.Vector3(x, y, z)) };
  });
  const point = new THREE.Vector3();
  const tracks = new Map();
  let reach = 0;
  for (const clip of clips) {
    const steps = Math.ceil(clip.duration * sampleRate);
    const frames = new Float32Array((steps + 1) * joints.length * 2);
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
        const slot = (frame * joints.length + index) * 2;
        frames[slot] = point.z * scale;
        frames[slot + 1] = -point.x * scale;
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
    return anchors.map(([, , , , radius, part], index) => {
      const slot = (first * anchors.length + index) * 2;
      const next = slot + anchors.length * 2;
      return [
        THREE.MathUtils.lerp(frames[slot], frames[next], mix),
        radius * size,
        THREE.MathUtils.lerp(frames[slot + 1], frames[next + 1], mix),
        part,
      ];
    });
  }
  return { sample, reach };
}

function cloneRig(source) {
  const copy = source.clone(true);
  const nodes = new Map();
  function pair(original, clone) {
    nodes.set(original, clone);
    original.children.forEach((child, index) => pair(child, clone.children[index]));
  }
  pair(source, copy);
  for (const [original, clone] of nodes) {
    if (!original.isSkinnedMesh) continue;
    const skeleton = original.skeleton.clone();
    skeleton.bones = original.skeleton.bones.map(bone => nodes.get(bone));
    clone.bind(skeleton, original.bindMatrix);
    clone.frustumCulled = false;
    clone.castShadow = original.geometry.index.count > 3000;
    clone.receiveShadow = true;
  }
  return copy;
}

function buildRig(parent, source, clips, size) {
  const root = new THREE.Group();
  const facing = new THREE.Group();
  facing.rotation.y = Math.PI / 2;
  facing.scale.setScalar(baseScale * size);
  const model = cloneRig(source);
  const seams = [];
  model.traverse(mesh => {
    if (mesh.isMesh && mesh.material.name === "Ironjaw | energy in armor seams") {
      mesh.material = mesh.material.clone();
      mesh.castShadow = false;
      seams.push({ material: mesh.material, idle: mesh.material.emissiveIntensity });
    }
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
        material.emissiveIntensity = idle * (actor.enraged ? 1.45 + .23 * Math.sin(fieldTime * 5) : 1) * (1 - weight * .8);
      }
    },
  };
}

export async function loadIronjaw(size) {
  const { scene, animations } = await new GLTFLoader().loadAsync(
    new URL("./ironjaw-motion.glb?v=weightedmotion1", import.meta.url).href);
  const durations = Object.fromEntries(animations.map(clip => [clip.name, clip.duration]));
  for (const name of ["Idle", "Walk", "Run", "Search", "Roar", "Bite", "TailSweep"]) {
    if (!durations[name]) throw new Error("Ironjaw clip missing: " + name);
  }
  return {
    durations,
    gait: { Walk: .308 * baseScale * size / (.662 * 1.68), Run: .330 * baseScale * size / (.446 * .92) },
    ...sampleSections(scene, animations, size),
    build: parent => buildRig(parent, scene, animations, size),
  };
}
