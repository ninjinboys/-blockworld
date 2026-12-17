import { readFileSync, writeFileSync } from "node:fs";
import { AnimationClip, Bone, Group, PropertyBinding, QuaternionKeyframeTrack, VectorKeyframeTrack } from "./vendor/three.module.min.js";

export function bakeSkeletalMotions(sourcePath, outputPath, authorClips) {
  const glb = readFileSync(sourcePath);
  const documentSize = glb.readUInt32LE(12);
  const document = JSON.parse(glb.subarray(20, 20 + documentSize));
  const binary = glb.subarray(28 + documentSize);
  const byIndex = new Map();
  const root = new Group();

  for (const index of document.skins[0].joints) {
    const source = document.nodes[index];
    const bone = new Bone();
    bone.name = PropertyBinding.sanitizeNodeName(source.name);
    if (source.translation) bone.position.fromArray(source.translation);
    if (source.rotation) bone.quaternion.fromArray(source.rotation);
    if (source.scale) bone.scale.fromArray(source.scale);
    byIndex.set(index, bone);
  }
  for (const [index, bone] of byIndex) {
    for (const child of document.nodes[index].children ?? []) bone.add(byIndex.get(child));
  }
  root.add(byIndex.get(document.skins[0].skeleton));
  root.updateMatrixWorld(true);

  function trackData(index) {
    const { bufferView, byteOffset = 0, count, componentType, type } = document.accessors[index];
    const view = document.bufferViews[bufferView];
    const components = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    if (!components || componentType !== 5126 || view.byteStride) throw new Error("Unexpected source animation accessor");
    return new Float32Array(binary.buffer, binary.byteOffset + view.byteOffset + byteOffset, count * components).slice();
  }

  const clips = document.animations.map(({ name, channels, samplers }) => new AnimationClip(name, -1, channels.map(channel => {
    const { input, output } = samplers[channel.sampler];
    const bone = byIndex.get(channel.target.node);
    const rotation = channel.target.path === "rotation";
    const Track = rotation ? QuaternionKeyframeTrack : VectorKeyframeTrack;
    return new Track(bone.name + (rotation ? ".quaternion" : ".position"), trackData(input), trackData(output));
  })));
  const added = authorClips(root, clips);
  const byName = new Map([...byIndex].map(([index, bone]) => [bone.name, index]));
  const chunks = [binary];
  let offset = binary.length;
  function append(values, type, components, bounds) {
    const buf = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
    const bufferView = document.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length }) - 1;
    chunks.push(buf);
    offset += buf.length;
    return document.accessors.push({ bufferView, componentType: 5126, count: values.length / components, type, ...bounds }) - 1;
  }

  for (const clip of added) {
    const times = clip.tracks[0].times;
    const input = append(times, "SCALAR", 1, { min: [times[0]], max: [times.at(-1)] });
    const samplers = [], channels = [];
    for (const track of clip.tracks) {
      const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name);
      const rotation = propertyName === "quaternion";
      const output = append(track.values, rotation ? "VEC4" : "VEC3", rotation ? 4 : 3);
      channels.push({ sampler: samplers.length, target: { node: byName.get(nodeName), path: rotation ? "rotation" : "translation" } });
      samplers.push({ input, output, interpolation: "LINEAR" });
    }
    const animation = { name: clip.name, samplers, channels };
    const previous = document.animations.findIndex(entry => entry.name === clip.name);
    if (previous < 0) document.animations.push(animation);
    else document.animations[previous] = animation;
  }
  document.buffers[0].byteLength = offset;
  const json = JSON.stringify(document);
  const bytes = Buffer.byteLength(json);
  const jsonChunk = Buffer.alloc(Math.ceil(bytes / 4) * 4, 32);
  jsonChunk.write(json);
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonChunk.length + offset, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  writeFileSync(outputPath, Buffer.concat([header, jsonChunk, binHeader, ...chunks]));
  console.log(document.animations.map(({ name }) => name).join(", "));
}
