import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { cloneRig } from "../skinned-rig.js?v=1";
import { fieldPoseAuthor, poseCurve } from "../apex-motion.js?v=apex-moves1";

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

function fightClips(model, clips) {
  const author = fieldPoseAuthor(model, clips, { L: ["ThighL", "ShinL", "FootL"], R: ["ThighR", "ShinR", "FootR"] });
  const flight = clips.find(clip => clip.name === "Fly").duration;
  const wingTracks = name => /^(Shoulder|Elbow|Wrist|Wingtip)/.test(name) || name.endsWith(".morphTargetInfluences");
  const crush = author.clip("WingCrush", 2.28, (rig, t) => {
    const load = poseCurve(t, 0, 0, .22, .21, .76, 1, .96, .85, 1.17, 0, 2.28, 0);
    const strike = poseCurve(t, 0, 0, .91, 0, 1.20, 1, 1.40, .57, 1.88, 0);
    const spread = poseCurve(t, 0, 0, .67, .73, .94, .96, 1.20, .78, 1.54, .37, 2.17, 0);
    rig.load("Fly", flight * .24, spread, wingTracks);
    rig.shift("Root", 0, -.19 * load - .29 * strike, -.17 * load + .24 * strike);
    rig.turn("Pelvis", -.10 * load + .17 * strike);
    rig.turn("Chest", -.25 * load + .21 * strike);
    rig.turn("Neck", .20 * load + .12 * strike);
    rig.turn("Head", -.03 * load + .19 * strike);
    rig.turn("Jaw", .20 * strike);
    for (const [side, sign] of [["L", -1], ["R", 1]]) {
      rig.turn("Shoulder" + side, .18 * strike, sign * (.28 * load + .12 * strike), sign * (.44 * load - 1.35 * strike));
      rig.turn("Elbow" + side, -.14 * strike, sign * -.28 * strike, sign * (.19 * load - .29 * strike));
      rig.turn("Wrist" + side, .19 * strike, sign * -.14 * strike, sign * -.115 * strike);
      rig.turn("Wingtip" + side, .03 * strike, 0, sign * -.16 * strike);
      rig.foot(side, sign * .14 * Math.max(load, strike), .11 * poseCurve(t, 0, 0, .33, 1, .64, 0), .11 * strike);
    }
    rig.turn("TailBase", -.22 * strike + .09 * load);
    rig.turn("TailMid", -.12 * strike);
  });
  const scales = author.clip("ScaleBurst", 2.48, (rig, t) => {
    const squat = poseCurve(t, 0, 0, .26, .56, .67, 1, .93, .82, 1.19, 0);
    const flare = poseCurve(t, 0, 0, .75, 0, 1.03, 1, 1.18, .90, 1.50, .18, 2.0, 0);
    const settle = poseCurve(t, 0, 0, 1.01, 0, 1.18, 1, 1.36, .72, 2.27, 0);
    rig.load("Fly", flight * .28, .31 * flare, wingTracks);
    rig.shift("Root", 0, -.39 * squat + .22 * flare - .21 * settle, -.16 * squat + .18 * flare);
    rig.turn("Pelvis", .12 * squat - .19 * flare + .13 * settle);
    rig.turn("Chest", .20 * squat - .43 * flare + .19 * settle);
    rig.turn("Neck", .15 * squat -.22 * flare + .19 * settle);
    rig.turn("Head", .26 * squat -.19 * flare);
    rig.turn("Jaw", .34 * flare);
    rig.turn("TailBase", .18 * flare - .16 * settle);
    rig.turn("TailMid", .09 * flare - .11 * settle);
    for (const [side, sign] of [["L", -1], ["R", 1]]) {
      rig.turn("Shoulder" + side, .09 * squat, sign * -.16 * flare, sign * (.21 * flare - .10 * settle));
      rig.turn("Elbow" + side, 0, sign * -.10 * settle, sign * .24 * flare);
      rig.foot(side);
    }
  });
  const revised = clips.map(clip =>
    author.clip(clip.name, clip.duration, (rig, t) => {
      rig.load(clip.name, t);
      const progress = t / clip.duration;
      if (clip.name === "Walk") {
        const stride = Math.sin(progress * Math.PI * 2);
        rig.turn("Chest", .036 * Math.cos(progress * Math.PI * 4), -.038 * stride, .046 * stride);
        rig.turn("Neck", -.021, .032 * stride, -.038 * stride);
      } else if (clip.name === "Fly") {
        const stroke = poseCurve(progress, 0, 0, .34, .18, .61, -.17, 1, 0);
        for (const [side, sign] of [["L", -1], ["R", 1]]) {
          rig.turn("Shoulder" + side, 0, 0, sign * stroke);
          rig.turn("Wrist" + side, .08 * stroke, 0, sign * -stroke * .62);
          rig.turn("Wingtip" + side, -.07 * stroke, 0, sign * -stroke * .34);
        }
        rig.turn("TailBase", .15 * stroke);
      } else if (clip.name === "Land" || clip.name === "Takeoff") {
        const effort = poseCurve(progress, 0, 0, clip.name === "Land" ? .53 : .58, 1, 1, 0);
        rig.turn("Chest", (clip.name === "Land" ? .24 : -.18) * effort);
        rig.turn("Neck", -.17 * effort);
        rig.turn("TailFan", .16 * effort);
      } else if (clip.name === "WingSlam") {
        const force = poseCurve(progress, 0, 0, .37, .1, .54, 1, .82, 0);
        rig.turn("ShoulderR", .12 * force, -.11 * force, -.14 * force);
        rig.turn("WristR", .19 * force, .07 * force, .13 * force);
        rig.turn("TailFan", .13 * force, -.13 * force);
      } else {
        const crest = poseCurve(progress, 0, 0, .27, .19, .46, 1, .72, .43, 1, 0);
        const roar = clip.name === "Roar";
        rig.turn("Chest", (roar ? -.115 : .048) * crest);
        rig.turn("Neck", (roar ? -.15 : -.038) * crest);
        rig.turn("ShoulderR", 0, .079 * crest, (roar ? .18 : -.073) * crest);
        rig.turn("ShoulderL", 0, -.079 * crest, (roar ? -.18 : .073) * crest);
      }
    }));
  return [...revised, crush, scales];
}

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
  const right = wingRim.map(position => nearestVertex(body.geometry.attributes.position, position));
  const left = wingRim.map(([x, y, z]) => nearestVertex(body.geometry.attributes.position, [-x, y, z]));
  const frames = new Map();
  let reach = 0;
  for (const clip of animations) {
    const wings = clip.name === "WingCrush" ? [...right, ...left] : clip.name === "WingSlam" ? right : [];
    const steps = Math.ceil(clip.duration * 30);
    const action = mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1).play();
    action.paused = true;
    const stride = anchors.length * 2 + wings.length * 3 + 1;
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
      for (const vertex of wings) {
        body.getVertexPosition(vertex, point).applyMatrix4(body.matrixWorld);
        samples[offset++] = point.z * scale;
        samples[offset++] = -point.x * scale;
        samples[offset++] = point.y * scale;
      }
    }
    action.stop();
    frames.set(clip.name, { steps, stride, duration: clip.duration, samples, wingCount: wings.length });
  }
  function sample(name, time) {
    const { steps, stride, duration, samples, wingCount } = frames.get(name);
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
    const wing = Array.from({ length: wingCount }, () => [read(), read(), read()]);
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
      const charge = actor.magmaMove === "scales" ? 1 + 1.45 * poseCurve(actor.motion.time, 0, 0, 1.02, 1, 1.28, .41, 2.48, 0) : 1;
      const danger = (actor.magmaZone ? 1.22 : 1) * charge;
      for (const [material, emission] of heat) material.emissiveIntensity = emission * surge * danger * (1 - weight * .82);
    },
  };
}

export async function loadMagragan(size) {
  const { scene, animations: source } = await new GLTFLoader().loadAsync(
    new URL("./magragan.glb?v=magragan21", import.meta.url).href);
  const animations = fightClips(scene, source);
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
