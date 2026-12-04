export function cloneRig(source) {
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
