import * as THREE from "./vendor/three.module.min.js";

export function poseCurve(time, ...keys) {
  for (let i = 2; i < keys.length; i += 2) {
    if (time > keys[i]) continue;
    const progress = THREE.MathUtils.smoothstep(time, keys[i - 2], keys[i]);
    return THREE.MathUtils.lerp(keys[i - 1], keys[i + 1], progress);
  }
  return keys.at(-1);
}

// Two-bone IK keeps the supporting toes at their original contact while
// the hips load and the other leg moves. All targets are in model space.
function footSolver(upper, lower, foot, toe) {
  const target = foot.getWorldPosition(new THREE.Vector3());
  const rest = target.clone();
  const orientation = foot.getWorldQuaternion(new THREE.Quaternion());
  const toeOffset = toe?.getWorldPosition(new THREE.Vector3()).sub(rest);
  const toeAxis = new THREE.Vector3(1, 0, 0);
  const pitchedToe = new THREE.Vector3();
  const toeRotation = new THREE.Quaternion();
  const hip = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3();
  const axis = new THREE.Vector3(), pole = new THREE.Vector3(), solved = new THREE.Vector3();
  const before = new THREE.Vector3(), after = new THREE.Vector3();
  const rotation = new THREE.Quaternion(), parent = new THREE.Quaternion();

  function aim(bone, from, to) {
    rotation.setFromUnitVectors(from.normalize(), to.normalize());
    bone.quaternion.copy(bone.parent.getWorldQuaternion(parent).invert()
      .multiply(rotation).multiply(bone.getWorldQuaternion(rotation)));
    bone.updateWorldMatrix(false, true);
  }

  return (x, y, z, pitch, kneeDirection) => {
    upper.getWorldPosition(hip);
    lower.getWorldPosition(knee);
    foot.getWorldPosition(ankle);
    const a = hip.distanceTo(knee), b = knee.distanceTo(ankle);
    target.set(rest.x + x, rest.y + y, rest.z + z);
    // Roll the ankle around the toe so a pushing foot can keep its contact.
    if (pitch && toeOffset) {
      toeRotation.setFromAxisAngle(toeAxis, pitch);
      target.add(toeOffset).sub(pitchedToe.copy(toeOffset).applyQuaternion(toeRotation));
    }
    axis.subVectors(target, hip);
    const reach = THREE.MathUtils.clamp(axis.length(), Math.abs(a - b) + .001, a + b - .001);
    axis.normalize();
    if (kneeDirection) pole.fromArray(kneeDirection);
    else pole.subVectors(knee, hip);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (a * a - b * b + reach * reach) / (2 * reach);
    solved.copy(hip).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    target.copy(hip).addScaledVector(axis, reach);
    aim(upper, before.subVectors(knee, hip), after.subVectors(solved, hip));
    foot.getWorldPosition(ankle);
    aim(lower, before.subVectors(ankle, solved), after.subVectors(target, solved));
    foot.quaternion.copy(foot.parent.getWorldQuaternion(parent).invert().multiply(toeRotation).multiply(orientation));
    foot.updateWorldMatrix(false, true);
    toeRotation.identity();
  };
}

// Write full skeleton tracks once at load. The renderer and collision
// sampler then use the same clip, including the planted feet.
export function fieldPoseAuthor(model, animations, limbChains) {
  const joints = new Map();
  model.traverse(node => { if (node.isBone) joints.set(node.name, node); });
  const channels = new Map();
  const append = (name, value, Track, size) => {
    channels.set(name, { value, Track, size, bind: value.toArray?.() ?? [...value] });
  };
  for (const [name, bone] of joints) {
    append(name + ".position", bone.position, THREE.VectorKeyframeTrack, 3);
    append(name + ".quaternion", bone.quaternion, THREE.QuaternionKeyframeTrack, 4);
  }
  for (const { tracks } of animations) for (const track of tracks) {
    if (!track.name.endsWith(".morphTargetInfluences") || channels.has(track.name)) continue;
    const { nodeName } = THREE.PropertyBinding.parseTrackName(track.name);
    const node = model.getObjectByName(nodeName);
    append(track.name, node.morphTargetInfluences, THREE.NumberKeyframeTrack, node.morphTargetInfluences.length);
  }
  const tracks = new Map(animations.map(clip => [clip.name,
    new Map(clip.tracks.filter(track => channels.has(track.name)).map(track => [track.name, track.createInterpolant()]))]));
  const vector = new THREE.Vector3(), quaternion = new THREE.Quaternion(), delta = new THREE.Quaternion();
  const parent = new THREE.Quaternion(), world = new THREE.Quaternion();
  const angles = new THREE.Euler();
  function load(source, time, weight = 1, filter = () => true) {
    const inputs = tracks.get(source);
    for (const [name, channel] of channels) {
      if (!filter(name)) continue;
      const data = inputs?.get(name)?.evaluate(time) ?? channel.bind;
      const { value } = channel;
      if (value.isQuaternion) value.slerp(quaternion.fromArray(data), weight);
      else if (value.isVector3) value.lerp(vector.fromArray(data), weight);
      else for (let i = 0; i < value.length; i++) value[i] += (data[i] - value[i]) * weight;
    }
    model.updateMatrixWorld(true);
  }
  load("Idle", 0);
  const feet = new Map(Object.entries(limbChains).map(([side, names]) => [side,
    footSolver(...names.map(name => joints.get(name)))]));
  const rig = {
    load,
    shift(name, x, y, z) {
      const joint = joints.get(name);
      joint.position.add(vector.set(x, y, z));
      joint.updateWorldMatrix(true, true);
    },
    turn(name, pitch, yaw = 0, roll = 0) {
      const bone = joints.get(name);
      angles.set(pitch, yaw, roll, "YXZ");
      delta.setFromEuler(angles);
      bone.quaternion.copy(bone.parent.getWorldQuaternion(parent).invert()
        .multiply(delta).multiply(bone.getWorldQuaternion(world)));
      bone.updateWorldMatrix(false, true);
    },
    foot(side, x = 0, y = 0, z = 0, pitch = 0, kneeDirection) {
      feet.get(side)(x, y, z, pitch, kneeDirection);
    },
  };

  function clip(name, duration, pose) {
    const steps = Math.ceil(duration * 36);
    const times = Float32Array.from({ length: steps + 1 }, (_, i) => i / steps * duration);
    const output = Array.from(channels, ([name, channel]) => ({
      ...channel, name, sample: new Float32Array((steps + 1) * channel.size),
    }));
    times.forEach((seconds, i) => {
      load("Idle", 0);
      pose(rig, seconds);
      for (const { value, sample, size } of output) {
        if (value.toArray) value.toArray(sample, i * size);
        else sample.set(value, i * size);
      }
    });
    load(null, 0);
    return new THREE.AnimationClip(name, duration, output.map(({ name, Track, sample }) => new Track(name, times, sample)));
  }
  // Leave the source at bind pose for the collision anchors.
  load(null, 0);
  return { clip };
}
