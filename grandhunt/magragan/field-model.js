import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { cloneRig } from "../skinned-rig.js?v=1";

// These points use the GLB's bind-pose coordinates, with +Z toward the head.
const anchors = [
  ["TailFan", 0, 1.79, -4.59, .68, "tail"],
  ["TailOuter", 0, 1.91, -3.65, .72, "tail"],
  ["TailMid", 0, 2.16, -2.66, .59, "tail"],
  ["TailBase", 0, 2.20, -1.72, .64, "tail"],
  ["Pelvis", 0, 2.33, -.70, .89, "body"],
  ["Chest", 0, 2.41, .54, 1.04, "body"],
  ["Chest", 0, 2.11, 1.53, 1.00, "body"],
  ["Neck", 0, 1.71, 2.62, .88, "chest"],
  ["Head", 0, 2.44, 3.25, .52, "head"],
  ["Jaw", 0, 2.17, 3.86, .36, "jaw"],
  ["FootL", -1.33, .17, -.59, .42, "leg"],
  ["FootR", 1.33, .17, -.59, .42, "leg"],
];
const wingRim = [
  [2.41, 3.15, .93], [3.04, 3.02, .38], [3.65, 2.96, -.22],
  [4.14, 2.94, -1.30], [4.66, 3.10, -1.75], [4.92, 3.38, -1.79],
];

function nearestVertex(attribute, [x, y, z]) {
  let index = 0, limit = Infinity;
  for (let i = 0; i < attribute.count; i++) {
    const distance = (x - attribute.getX(i)) ** 2 + (y - attribute.getY(i)) ** 2 + (z - attribute.getZ(i)) ** 2;
    if (distance < limit) {
      limit = distance;
      index = i;
    }
  }
  return index;
}

function collisionTracks(model, animations, scale) {
  const mixer = new THREE.AnimationMixer(model);
  const body = model.getObjectByName("MagraganSkin").children.find(mesh => mesh.isSkinnedMesh);
  const root = model.getObjectByName("Root");
  const point = new THREE.Vector3();
  model.updateMatrixWorld(true);
  const skeleton = anchors.map(([name, x, y, z]) => {
    const bone = model.getObjectByName(name);
    if (!bone?.isBone) throw new Error("Magragan bone missing: " + name);
    return { bone, point: bone.worldToLocal(new THREE.Vector3(x, y, z)) };
  });
  const wing = wingRim.map(position => nearestVertex(body.geometry.attributes.position, position));
  const frames = new Map();
  let reach = 0;
  for (const clip of animations) {
    const steps = Math.ceil(clip.duration * 30);
    const action = mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1).play();
    action.paused = true;
    const stride = anchors.length * 2 + (clip.name === "WingSlam" ? wing.length * 3 : 0) + 1;
    const samples = new Float32Array((steps + 1) * stride);
    for (let i = 0; i <= steps; i++) {
      action.time = i / steps * clip.duration;
      mixer.update(0);
      model.updateMatrixWorld(true);
      let offset = i * stride;
      samples[offset++] = root.position.y * scale;
      for (const [j, joint] of skeleton.entries()) {
        point.copy(joint.point).applyMatrix4(joint.bone.matrixWorld);
        samples[offset++] = point.z * scale;
        samples[offset++] = -point.x * scale;
        reach = Math.max(reach, (Math.hypot(point.x, point.z) + anchors[j][4]) * scale);
      }
      if (clip.name !== "WingSlam") continue;
      for (const vertex of wing) {
        body.getVertexPosition(vertex, point).applyMatrix4(body.matrixWorld);
        samples[offset++] = point.z * scale;
        samples[offset++] = -point.x * scale;
        samples[offset++] = point.y * scale;
      }
    }
    action.stop();
    frames.set(clip.name, { steps, stride, duration: clip.duration, samples });
  }
  function sample(name, time) {
    const { steps, stride, duration, samples } = frames.get(name);
    const frame = THREE.MathUtils.clamp(time / duration, 0, 1) * steps;
    const lower = Math.min(steps - 1, Math.floor(frame));
    const fraction = frame - lower;
    let offset = lower * stride;
    const read = () => {
      const index = offset++;
      return THREE.MathUtils.lerp(samples[index], samples[index + stride], fraction);
    };
    const lift = read();
    const sections = anchors.map(([, , , , radius, part]) => [read(), radius * scale, read(), part]);
    const wing = name === "WingSlam" ? Array.from(wingRim, () => [read(), read(), read()]) : [];
    return { lift, sections, wing };
  }
  return { sample, reach };
}

function buildRig(parent, source, clips, scale) {
  const root = new THREE.Group();
  const facing = new THREE.Group();
  facing.rotation.y = Math.PI / 2;
  facing.scale.setScalar(scale);
  const model = cloneRig(source);
  const heat = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.material.emissiveMap && !mesh.material.name.startsWith("Amber behind")) {
      mesh.material = mesh.material.clone();
      heat.push([mesh.material, mesh.material.emissiveIntensity]);
      if (mesh.material.name === "Molten-orange seams") mesh.castShadow = false;
    }
  });
  facing.add(model);
  root.add(facing);
  parent.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(clips.map(clip => [clip.name, mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1)]));
  let owner, active, outgoing, lastTime = 0, fadeEnd = 0, collapse = 0;
  return {
    root,
    pose(actor, fieldTime, dt) {
      root.position.set(actor.x, 0, actor.y);
      facing.position.y = actor.flight.extra;
      if (owner !== actor) {
        mixer.stopAllAction();
        owner = actor;
        active = outgoing = null;
        lastTime = fieldTime;
        collapse = 0;
      }
      const next = actions.get(actor.motion.clip);
      if (active !== next) {
        outgoing?.stop();
        outgoing = active;
        active = next.reset().setEffectiveWeight(1).play();
        active.paused = true;
        if (outgoing) {
          outgoing.crossFadeTo(active, .14, false);
          fadeEnd = mixer.time + .14;
        }
      }
      active.time = actor.motion.time;
      mixer.update(Math.max(0, fieldTime - lastTime));
      lastTime = fieldTime;
      if (outgoing && mixer.time >= fadeEnd) {
        outgoing.stop();
        outgoing = null;
      }
      if (actor.phase === "down") collapse = Math.min(1, collapse + dt * 1.57);
      const weight = THREE.MathUtils.smoothstep(collapse, 0, 1);
      model.rotation.z = -1.24 * weight;
      model.position.y = weight * .56;
      const surge = actor.enraged ? 1.22 + .14 * Math.sin(fieldTime * 4) : 1;
      const danger = actor.magmaZone ? 1.22 : 1;
      for (const [material, emission] of heat) material.emissiveIntensity = emission * surge * danger * (1 - weight * .82);
    },
  };
}

export async function loadMagragan(size) {
  const { scene, animations } = await new GLTFLoader().loadAsync(
    new URL("./magragan.glb?v=magragan21", import.meta.url).href);
  const durations = Object.fromEntries(animations.map(clip => [clip.name, clip.duration]));
  for (const name of ["Idle", "Walk", "Roar", "Bite", "WingSlam", "Takeoff", "Fly", "Land"]) {
    if (!durations[name]) throw new Error("Magragan clip missing: " + name);
  }
  const scale = 61 * size;
  return {
    durations, stride: .62 * scale / (.65 * durations.Walk),
    ...collisionTracks(scene, animations, scale),
    build: parent => buildRig(parent, scene, animations, scale),
  };
}
