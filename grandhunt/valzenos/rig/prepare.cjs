// Run with meshoptimizer 0.24.0 available to Node:
// node prepare.cjs tripo-source.glb prepared
const fs = require("node:fs");
const path = require("node:path");
const { MeshoptDecoder, MeshoptSimplifier } = require("meshoptimizer");

async function prepare(source, output) {
  const bytes = fs.readFileSync(source);
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength));
  const binary = bytes.subarray(28 + jsonLength);
  const [primitive] = gltf.meshes[0].primitives;
  await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);

  function decode(index, TypedArray) {
    const accessor = gltf.accessors[index];
    const { EXT_meshopt_compression: compressed } = gltf.bufferViews[accessor.bufferView].extensions;
    const { count, byteStride, byteOffset, byteLength, mode, filter } = compressed;
    const output = new Uint8Array(count * byteStride);
    MeshoptDecoder.decodeGltfBuffer(output, count, byteStride,
      binary.subarray(byteOffset, byteOffset + byteLength), mode, filter);
    return new TypedArray(output.buffer, accessor.byteOffset ?? 0, accessor.count * (accessor.type === "VEC3" ? 3 : 1));
  }

  const sourcePositions = decode(primitive.attributes.POSITION, Float32Array);
  const sourceIndices = decode(primitive.indices, Uint32Array);
  const [indices] = MeshoptSimplifier.simplify(sourceIndices, sourcePositions, 3, 690000, .003);
  const [mapping, count] = MeshoptSimplifier.compactMesh(indices);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < mapping.length; i++) {
    if (mapping[i] >= count) continue;
    positions.set(sourcePositions.subarray(i * 3, i * 3 + 3), mapping[i] * 3);
  }

  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, "positions.f32"), Buffer.from(positions.buffer));
  fs.writeFileSync(path.join(output, "triangles.u32"), Buffer.from(indices.buffer));
}

prepare(...process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
