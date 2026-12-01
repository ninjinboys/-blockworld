import * as THREE from "./vendor/three.module.min.js";
import { detailedSurface, group, loft, part, swept } from "./models.js?v=hide16";
import { randomSequence } from "./wilds.js?v=frontier10";

const sphere = new THREE.SphereGeometry(1, 18, 12);
const HIP = { x: -47, y: 126 };
const THIGH = 53;
const SHIN = 46;
const HOCK = 27;

// Cross-sections run from the tapered tail to the base of the skull.
const profile = [
  [-321,80,0.2,0.3],[-311,85,3.5,3.3],[-298,93,6,5.4],[-284,103,8.2,7],
  [-270,113,10,9],[-254,121,12,10],[-240,128,14,12],[-224,134,16,13],
  [-209,139,18,15],[-193,143,21,17],[-177,145,24,20],[-161,146,26,22],
  [-146,146,28,24],[-130,144,31,27],[-115,141,35,31],[-102,140,39,36],
  [-90,138,43,39],[-77,134,47,44],[-63,132,48,47],[-48,131,47,48],
  [-33,128,43,45],[-18,127,42,42],[-4,127,44,41],[7,128,46,41],
  [18,131,48,43],[29,136,46,41],[40,142,39,35],[50,147,31,29],
  [61,150,26,24],[72,151,24,23],[84,152,22,21],[95,153,16,16],[104,152,6,8],
];

function smoothLoftSeam(geometry, sides) {
  const normals = geometry.getAttribute("normal");
  const smooth = new THREE.Vector3(), other = new THREE.Vector3();
  for (let first = 0; first + sides < normals.count; first += sides + 1) {
    const last = first + sides;
    smooth.fromBufferAttribute(normals, first).add(other.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, smooth.x, smooth.y, smooth.z);
    normals.setXYZ(last, smooth.x, smooth.y, smooth.z);
  }
}

function hideGeometry(sections, sides, contour, colors, textureLength, trunk = false) {
  const geometry = loft(sections, sides, contour);
  const [dark, middle, pale] = colors.map(color => new THREE.Color(color));
  const tint = new THREE.Color();
  const values = [];
  const uv = geometry.getAttribute("uv");
  const position = geometry.getAttribute("position");
  for (const [ring, [x, centerY]] of sections.entries()) {
    for (let step = 0; step <= sides; step++) {
      const angle = step * Math.PI * 2 / sides;
      const height = Math.sin(angle);
      const side = Math.cos(angle);
      const hip = Math.exp(-((x + 65) ** 2) / 1500);
      const collar = Math.exp(-((x - 19) ** 2) / 550);
      const tail = 1 - THREE.MathUtils.smoothstep(x, -215, -75);
      const coatDepth = trunk ? hip * 0.45 + collar * 0.53 + tail * 0.46 : 0;
      const stripe = Math.sin(x * 0.113 + height * 8 + side * 0.33);
      const dorsal = THREE.MathUtils.smoothstep(height + 0.17 * stripe + coatDepth, -0.18, 0.69);
      const under = THREE.MathUtils.smoothstep(-height, 0.08, 0.91) * (x > -137 ? 0.87 : 0.37);
      const mottle = Math.cos(x * 0.041 + height * 5) * Math.cos(angle * 4 - x * 0.035);
      const mottling = 0.96 + 0.13 * mottle;
      tint.copy(middle).lerp(pale, under).lerp(dark, dorsal).multiplyScalar(mottling);
      const i = ring * (sides + 1) + step;
      if (trunk) {
        const fold = Math.cos(0.22 * x - 7 * height + 0.9 * Math.sin(3 * height));
        const pleat = Math.abs(side) ** 3 * (0.032 * collar + 0.02 * hip) * fold;
        position.setXYZ(i, x, centerY + (position.getY(i) - centerY) * (1 + pleat), position.getZ(i) * (1 + pleat));
        tint.multiplyScalar(1 + pleat * 3.5);
      }
      values.push(tint.r, tint.g, tint.b);
      uv.setX(i, (x - sections[0][0]) / textureLength);
    }
  }
  if (trunk) geometry.computeVertexNormals();
  smoothLoftSeam(geometry, sides);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}

function buildTrunk(body, finish) {
  const sides = 32;
  const length = profile.at(-1)[0] - profile[0][0];
  const geometry = hideGeometry(profile, sides, 0.9, [0x3b3942, 0xae8b8d, 0xe0bab2], length, true);
  const mesh = new THREE.SkinnedMesh(geometry, finish);
  body.add(mesh);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const torso = new THREE.Bone();
  torso.name = "torso";
  mesh.add(torso);
  const neck = new THREE.Bone();
  neck.name = "neck";
  neck.position.set(20, 128, 0);
  torso.add(neck);
  const tailPoints = [[-99,140],[-145,146],[-192,143],[-239,128],[-282,104]];
  let parent = torso, parentX = 0, parentY = 0;
  const tail = tailPoints.map(([x, y], index) => {
    const joint = new THREE.Bone();
    joint.name = "tail-" + (index + 1);
    joint.position.set(x - parentX, y - parentY, 0);
    parent.add(joint);
    parent = joint;
    parentX = x;
    parentY = y;
    return joint;
  });

  const anchors = tailPoints.map(([x], i) => ({ x, bone: i + 2 })).reverse();
  anchors.push({ x: -67, bone: 0 }, { x: -4, bone: 0 }, { x: 76, bone: 1 });
  const indices = [];
  const weights = [];
  for (const [x] of profile) {
    const upper = anchors.findIndex(anchor => anchor.x >= x);
    const right = anchors[upper] ?? anchors.at(-1);
    const left = anchors[upper === 0 ? 0 : upper - 1] ?? right;
    const balance = left === right ? 0 : THREE.MathUtils.smoothstep(x, left.x, right.x);
    for (let step = 0; step <= sides; step++) {
      indices.push(left.bone, right.bone, 0, 0);
      weights.push(1 - balance, balance, 0, 0);
    }
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  mesh.bind(new THREE.Skeleton([torso, neck, ...tail]));
  return { neck, tail, tailPoints };
}

function coatGeometry() {
  const positions = [], uvs = [], indices = [];
  for (let row = 0; row <= 9; row++) {
    const t = row / 9;
    const width = Math.max(0.005, Math.sin(Math.PI * (t ** 0.61)) * 0.38) * (row % 3 === 1 ? 0.85 : 1);
    for (const side of [-1, 0, 1]) {
      const tip = t * t;
      positions.push(-t, Math.sin(t * 2.7) * 0.23 - Math.abs(side) * width * 0.27,
        side * width + tip * 0.21);
      uvs.push(t, (side + 1) / 2);
    }
    if (row === 9) continue;
    for (let side = 0; side < 2; side++) {
      const i = row * 3 + side;
      indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function coatMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const random = randomSequence(31498);
  // Narrow, opaque roots split into individual hairs at the outer silhouette.
  for (let strand = 0; strand < 260; strand++) {
    const start = random() * 8 - 6;
    const y = random() * 106 - 5;
    const middle = 0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, Math.max(0, y / 96)));
    const end = 192 * middle * (0.67 + 0.38 * random());
    const bend = 5 + random() * 13;
    const value = Math.round(32 + random() * 43);
    ctx.strokeStyle = `rgb(${value},${value - 1},${value + 3})`;
    ctx.lineWidth = 0.7 + random() * 2.3;
    ctx.beginPath();
    ctx.moveTo(start, y);
    ctx.bezierCurveTo(43, y + 0.5 * bend, 105, y - bend, end, y - bend * 0.61);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.38, roughness: 0.94, side: THREE.DoubleSide });
}

function addCoat(parent, geometry, material, rings, baseX, baseY, random) {
  const columns = [-1.35,-1.18,-1,-0.83,-0.64,-0.46,-0.28,-0.1,0.1,0.28,0.46,0.64,0.83,1,1.18,1.35];
  const strands = new THREE.InstancedMesh(geometry, material, rings.length * columns.length);
  strands.castShadow = true;
  strands.receiveShadow = true;
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  let index = 0;
  for (const [x, y, high, wide] of rings) {
    const length = 9 + high * 0.48;
    for (const angle of columns) {
      const offset = angle + (random() - 0.5) * 0.17;
      transform.position.set(x - baseX + (random() - 0.5) * 9,
        y - baseY + Math.cos(offset) * high * 0.985, Math.sin(offset) * wide * 0.99);
      const shoulder = Math.exp(-((x - 24) ** 2) / 1200);
      const lay = Math.abs(offset);
      transform.rotation.set(offset, offset * (0.12 + shoulder * 0.16),
        -0.065 - random() * 0.14 + lay * (0.09 + shoulder * 0.18));
      transform.scale.set(length * (0.73 + random() * 0.46), length * (0.23 + random() * 0.26),
        wide * 0.40 + random() * 2.5);
      transform.updateMatrix();
      strands.setMatrixAt(index, transform.matrix);
      strands.setColorAt(index++, tint.setScalar(0.61 + random() * 0.39));
    }
  }
  strands.computeBoundingSphere();
  parent.add(strands);
}

// One surface crosses the knee and heel. The broad thigh narrows continuously
// into the calf, and the long metatarsus carries the weight onto the toes.
function buildLeg(body, side, hide, feetSkin, nails) {
  const calfEnd = THIGH + SHIN;
  const ankle = calfEnd + HOCK;
  const rings = [
    [29,-3,4,4],[24,-3,15,11],[17,-1,23,15],[6,-1,29,19],[-8,-3,33,21],
    [-20,-4,32,22],[-32,-2,28,20],[-43,1,22,17],[-52,3,17,15],[-58,3,15,14],
    [-65,2,14,13],[-73,-1,16,13],[-82,-3,15,12],[-92,-4,11.5,10],
    [-102,-3,8.8,8.5],[-111,-2,8.4,8],[-117,-3,9.5,9],[-123,-2,8.6,7.7],
    [-132,0,7.3,7.1],[-141,1,7.8,7.8],[-148,2,9.6,9],[-154,2,5,6],
  ].reverse();
  const sides = 24;
  const legLengthScale = ankle / 146;
  const geometry = loft(rings.map(([h, x, deep, wide]) => [h * legLengthScale, -x, deep, wide]), sides, 0.94);
  geometry.rotateZ(Math.PI / 2);
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const colors = [], weights = [], indices = [];
  const shank = new THREE.Color(0x4b4951), muscle = new THREE.Color(0xbea09e);
  const hip = new THREE.Color(0x675d69), tint = new THREE.Color();
  for (const [ring, [height]] of rings.entries()) {
    const depth = -height * legLengthScale;
    const kneeBlend = THREE.MathUtils.smoothstep(depth, THIGH - 17, THIGH + 16);
    const heelBlend = THREE.MathUtils.smoothstep(depth, calfEnd - 9, calfEnd + 9);
    const footBlend = THREE.MathUtils.smoothstep(depth, ankle - 7, ankle + 4);
    for (let col = 0; col <= sides; col++) {
      const i = ring * (sides + 1) + col;
      const a = col * Math.PI * 2 / sides;
      const muscleLine = Math.cos(a * 3 + depth * 0.033);
      const belly = Math.exp(-((depth - 29) ** 2) / 610);
      pos.setX(i, pos.getX(i) + 2.8 * Math.sin(a) * muscleLine * belly);
      pos.setZ(i, pos.getZ(i) + side * (1 - THREE.MathUtils.smoothstep(depth, -10, 41)) * -8 +
        Math.cos(a) * 1.6 * belly * muscleLine);
      const tendons = Math.sin(4 * a + depth * 0.074) * Math.cos(2 * a - depth * 0.036);
      const dark = THREE.MathUtils.smoothstep(depth + 9 * tendons, 47, 96);
      const upper = 1 - THREE.MathUtils.smoothstep(depth + tendons * 12, -5, 37);
      tint.copy(muscle).lerp(hip, upper * 0.89).lerp(shank, dark);
      tint.multiplyScalar(0.96 + 0.065 * muscleLine * belly + Math.sin(a + 1) * 0.03);
      colors.push(tint.r, tint.g, tint.b);
      uv.setX(i, depth / 113);
      indices.push(0, 1, 2, 3);
      weights.push(1 - kneeBlend, kneeBlend - heelBlend, heelBlend - footBlend, footBlend);
    }
  }
  geometry.computeVertexNormals();
  smoothLoftSeam(geometry, sides);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, hide);
  const z = side * 40;
  mesh.position.set(HIP.x, HIP.y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  body.add(mesh);
  const thigh = new THREE.Bone(), shin = new THREE.Bone(), heel = new THREE.Bone(), foot = new THREE.Bone();
  mesh.add(thigh);
  thigh.add(shin);
  shin.position.y = -THIGH;
  shin.add(heel);
  heel.position.y = -SHIN;
  heel.add(foot);
  foot.position.y = -HOCK;
  mesh.updateWorldMatrix(true, true);
  mesh.bind(new THREE.Skeleton([thigh, shin, heel, foot]));
  swept(foot, feetSkin, [[-2,4,0],[1,-2,0],[9,-8,0],[18,-10,0]], [8.1,9.8,12.1,10.7], 12);
  for (const toe of [-12, 0, 12]) {
    const spread = Math.abs(toe);
    swept(foot, feetSkin, [[9,-9,toe*0.48],[20,-10,toe],[36-spread*0.36,-12,toe*1.22]], [5.8,4.8,3.4], 9);
    swept(foot, nails, [[32-spread*0.31,-10,toe*1.17],[40-spread*0.42,-11,toe*1.26],
      [45-spread*0.4,-17,toe*1.35]], [4,2.8,0.08], 8);
  }
  return { thigh, shin, heel, foot, z };
}

// The corner of the mouth stretches between the fixed cheek and rotating jaw.
function mouthCorner(head, material, side) {
  const columns = 6;
  const positions = new THREE.Float32BufferAttribute((columns + 1) * 3 * 3, 3);
  const triangles = [];
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < 2; j++) {
      const k = i * 3 + j;
      triangles.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setIndex(triangles);
  const cheek = new THREE.Mesh(geometry, material);
  cheek.frustumCulled = false;
  head.add(cheek);
  return angle => {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i <= columns; i++) {
      const t = i / columns;
      const topX = -7 + 29 * t, topY = -21 + 3.5 * t;
      const localX = -7 + 29 * t, localY = -3 - 1.8 * t;
      const bottomX = 2 + localX * c - localY * s;
      const bottomY = -19 + localX * s + localY * c;
      for (let row = 0; row < 3; row++) {
        const v = row * 0.5;
        positions.setXYZ(3 * i + row, THREE.MathUtils.lerp(topX, bottomX, v) - (row === 1 ? 3.5 * t : 0),
          THREE.MathUtils.lerp(topY, bottomY, v), side * (23 + 2.7 * Math.sin(Math.PI * t) - 2 * v));
      }
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

// The rim of each cheek rises to the brow and drops onto a flat snout.
// Each section specifies the skull roof, bony rim, lip and half-width.
const skullSections = [
  [-29,15,4,-15,14], [-24,20,8,-20,18], [-18,24,12,-23,24],
  [-11,26,16,-24,28], [-4,28,20,-23,30.5], [3,30,22,-21,31.5],
  [9,31,23,-20,32], [15,30.5,23,-19,31], [21,29,21,-18,29.5],
  [27,26,17,-16.5,27], [34,23,14,-15.5,24.5], [42,20,12,-15,22],
  [51,18,10,-15,20.5], [61,17,9,-15.5,19], [69,16.5,9,-16.5,18],
  [75,16,9,-17,17.5], [80,15,8,-17.5,16.5], [85,13,7,-17,15],
  [88,10,5,-16,12.5], [90,7,2,-13,9], [91,2,-3,-10,4.9], [91.6,-4,-5,-7,0.8],
];

function skullGeometry() {
  const sides = 64;
  const vertices = [], uv = [], colors = [], indices = [];
  const stone = new THREE.Color(0x69616a);
  const hide = new THREE.Color(0xbb9284);
  const lip = new THREE.Color(0x845c59);
  const tint = new THREE.Color();
  const point = new THREE.Vector3();
  const { lerp, smoothstep } = THREE.MathUtils;
  // Unwrap the end of the snout on its own plane so its scales keep their
  // shape as the cheek rings converge at the tip.
  const tipRing = skullSections.findIndex(([x]) => x === 85);
  const rings = skullSections.length + 1;
  for (let ring = 0; ring < rings; ring++) {
    const snoutEnd = ring > tipRing;
    const [x, crownY, browY, lipY, width] = skullSections[snoutEnd ? ring - 1 : ring];
    const cheekY = lerp(browY, lipY, 0.68);
    const nearSide = [
      [lipY - 1, 0], [lipY, width * 0.62], [lipY + 2, width * 0.80],
      [cheekY, width * 0.86], [lerp(cheekY, browY, 0.67), width * 0.96],
      [browY, width], [crownY - (crownY - browY) * 0.24, width * 0.49], [crownY, 0],
    ];
    const section = nearSide.concat(nearSide.slice(1, -1).reverse().map(([y, z]) => [y, -z]));
    const curve = new THREE.CatmullRomCurve3(
      section.map(([y, z]) => new THREE.Vector3(x, y, z)), true, "catmullrom", 0.23,
    );
    for (let col = 0; col <= sides; col++) {
      curve.getPointAt(col / sides, point);
      const { y, z } = point;
      const exposed = smoothstep(Math.abs(z) / width, 0.45, 0.88);
      const orbit = Math.exp(-(((x - 13.5) / 8.8) ** 2 + ((y - 17 + (x - 13.5) * 0.31) / 6.1) ** 2));
      const temple = Math.exp(-(((x + 5) / 10) ** 2 + ((y - 2) / 9) ** 2));
      const nose = Math.exp(-(((x - 77) / 7.2) ** 2 + ((y - 5) / 4) ** 2));
      const brow = Math.exp(-(((x - 9) / 13) ** 2 + ((y - 24 + (x - 9) * 0.19) / 3.7) ** 2));
      const ridge = Math.exp(-(((x - 36) / 28) ** 2 + ((y - 4 + (x - 36) * 0.05) / 2.8) ** 2));
      const relief = 2.15 * brow + 2.1 * ridge - 6.8 * orbit - 4.1 * temple - 2.9 * nose;
      vertices.push(x, y, z + Math.sign(z) * exposed * relief);
      if (snoutEnd) uv.push(0.56 + z / 92, 0.43 + y / 108);
      else uv.push((x + 29) / 121, col / sides);
      const cap = smoothstep(y - browY, -13, 3) * (0.66 + 0.34 * Math.sin(x * 0.053 + y * 0.064) ** 2);
      const gum = 1 - smoothstep(y - lipY, 1, 8);
      tint.copy(hide).lerp(stone, cap).lerp(lip, 0.66 * gum);
      tint.multiplyScalar(1 - exposed * (0.65 * orbit + 0.26 * temple + 0.49 * nose));
      colors.push(tint.r, tint.g, tint.b);
      if (ring !== tipRing && ring < rings - 1 && col < sides) {
        const a = ring * (sides + 1) + col;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const last = (rings - 1) * (sides + 1);
  const tip = vertices.length / 3;
  vertices.push(91.7, -5.7, 0);
  uv.push(0.56, 0.43 - 5.7 / 108);
  colors.push(...colors.slice(last * 3, last * 3 + 3));
  for (let col = 0; col < sides; col++) indices.push(tip, last + col + 1, last + col);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  smoothLoftSeam(geometry, sides);
  const normals = geometry.getAttribute("normal");
  const tipNormal = new THREE.Vector3();
  for (let col = 0; col <= sides; col++) {
    const a = tipRing * (sides + 1) + col, b = a + sides + 1;
    point.fromBufferAttribute(normals, a).add(tipNormal.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, point.x, point.y, point.z);
    normals.setXYZ(b, point.x, point.y, point.z);
  }
  return geometry;
}

function skinSurface(color, maps, roughness, relief, vertexColors = false) {
  const material = detailedSurface(color, maps, maps.map, roughness, relief);
  material.vertexColors = vertexColors;
  if (maps.roughnessMap) {
    material.roughnessMap = maps.roughnessMap;
    material.roughness = 1;
  }
  material.bumpScale = 0.5;
  return material;
}

export function buildEmberjaw(scene, details) {
  const root = group(scene);
  const body = group(root);
  const scales = details["ember-scales"];
  const folds = details["ember-folds"];
  const hide = skinSurface(0xffffff, details["ember-torso"], 0.79, 1.22, true);
  const headSkin = skinSurface(0xffffff, scales, 0.73, 1.14, true);
  const flexSkin = skinSurface(0xffffff, folds, 0.79, 1.19, true);
  const skin = skinSurface(0xb59393, scales, 0.75, 0.97);
  const dark = skinSurface(0x57545d, scales, 0.88, 0.92);
  const jawSkin = skinSurface(0xffffff, folds, 0.82, 1.1, true);
  const nails = detailedSurface(0x5d5c61, details.shale, null, 0.74, 0.58);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xd8c4a4, roughness: 0.66 });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x422324, roughness: 0.69 });
  const gum = new THREE.MeshStandardMaterial({ color: 0x633a3e, side: THREE.DoubleSide, roughness: 0.67 });
  const tongue = new THREE.MeshStandardMaterial({ color: 0x8c4a48, roughness: 0.51 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xf2a14c, emissive: 0x8e3b14, emissiveIntensity: 0.66, roughness: 0.28 });
  const black = new THREE.MeshBasicMaterial({ color: 0x1a1518 });
  const ember = new THREE.MeshStandardMaterial({ color: 0xa65238, emissive: 0xf74e1b, emissiveIntensity: 0.08 });
  const random = randomSequence(87641);
  const { neck, tail, tailPoints } = buildTrunk(body, hide);
  const plume = coatMaterial();
  const bristle = coatGeometry();
  const bodyCoat = profile.filter(([x]) => x >= -90 && x <= 7);
  const neckCoat = profile.filter(([x]) => x > 7 && x <= 50);
  addCoat(body, bristle, plume, bodyCoat, 0, 0, random);
  addCoat(neck, bristle, plume, neckCoat, neck.position.x, neck.position.y, random);
  for (const [i, joint] of tail.entries()) {
    const [pivotX, pivotY] = tailPoints[i];
    const lower = i === tail.length - 1 ? -315 : (pivotX + tailPoints[i + 1][0]) / 2;
    const upper = i === 0 ? -90 : (pivotX + tailPoints[i - 1][0]) / 2;
    const rings = profile.filter(([x]) => x >= lower && x < upper);
    addCoat(joint, bristle, plume, rings, pivotX, pivotY, random);
  }

  const head = group(neck, 59, 26, 0);
  head.scale.set(0.71, 0.74, 0.74);
  const ellipsoid = (parent, material, x, y, z, sx, sy, sz) =>
    part(parent, sphere, material, x, y, z, sx, sy, sz);
  part(head, skullGeometry(), headSkin, 0, 0, 0, 1, 1, 1);
  const jaw = group(head, 2, -19, 0);
  const mandible = [
    [-15,-2,2,13],[-11,-5,6,20],[-6,-9,9,24],[2,-11,11,25],[9,-12,12,25],
    [16,-10,11,24],[24,-8,10,22],[34,-6,8,19],[45,-5,7,16],[56,-5,7,15],
    [68,-5,6,14],[75,-5,5,13],[80,-4,5,10.5],[83,-4,3.8,8],[85,-4,2.6,4.5],[86,-4,0.4,0.5],
  ];
  part(jaw, hideGeometry(mandible, 36, 0.62, [0x7f5650, 0xb99080, 0xc5a29a], 112),
    jawSkin, 0, 0, 0, 1, 1, 1);
  ellipsoid(jaw, mouth, 41, 0, 0, 43, 2.3, 13);
  ellipsoid(head, mouth, 48, -17.5, 0, 39, 1.8, 12.8);
  swept(jaw, tongue, [[4,-2,0],[22,0,0],[40,0,0],[55,-1,0],[65,-1,0]], [5.4,6.7,5.6,3.8,0.3]);
  const nozzle = group(head, 83, -20, 0);
  const throat = group(neck, 35, 15, 0);
  const dewlap = [
    [-27,-4,4,8],[-18,-8,12,18],[-8,-10,16,21],[4,-10,16,21],
    [17,-8,12,19],[27,-5,9,16],[34,-3,4,8],
  ];
  part(neck, hideGeometry(dewlap, 26, 0.84, [0x795e63, 0xac8785, 0xc69f99], 128),
    flexSkin, 39, 11, 0, 1, 1, 1);
  const arms = [];
  const mouthCorners = [-1, 1].map(side => mouthCorner(head, gum, side));

  const toothRow = [
    [16,-19,21.6,5.5], [22,-17.8,20.8,7], [28,-16.3,19.6,8.5],
    [35,-15.4,17.9,9.4], [43,-14.7,16.5,11.2], [51,-14.7,15.1,8.7], [58,-15.1,14.3,8.2],
    [64,-15.6,13.3,7.5], [70,-16,12.8,6.8], [75,-16.5,12,6.2],
    [80,-17,10.7,5.4], [84,-16.3,8.5,4.8], [87,-15.5,5.3,3.7],
  ];
  for (const side of [-1, 1]) {
    const socket = group(head, 13.5, 16.3, side * 25.25);
    socket.rotation.y = side * 0.24;
    socket.rotation.z = -0.27;
    ellipsoid(socket, black, 0, 0, 0, 5.4, 2.7, 1.25);
    ellipsoid(socket, eye, 0.8, 0, side * 1.02, 2.65, 2.18, 0.86);
    ellipsoid(socket, black, 1.4, -0.10, side * 1.84, 1.24, 1.35, 0.19);
    const nostril = ellipsoid(head, black, 77, 5, side * 14.25, 4.4, 1.85, 1.22);
    nostril.rotation.z = -0.48;
    for (const [i, [x, gumY, width, topLength]] of toothRow.entries()) {
      const exposedFang = i === 3 || i === 4;
      const z = (width - (exposedFang ? 0.85 : 2.7)) * side;
      const length = topLength * (0.96 + random() * 0.08);
      const radius = 1.5 + length * 0.085;
      swept(head, ivory, [[x,gumY,z],[x-0.25,gumY-length*0.52,z],[x-length*0.22,gumY-length,z*0.97]],
        [radius,radius*0.65,0.05], 8);
      const lowerLength = length * 0.48;
      const lowerZ = z * 0.86;
      const lowerX = x - 4.5;
      if (i < toothRow.length - 1) swept(jaw, ivory,
        [[lowerX,-1.4,lowerZ],[lowerX+0.15,lowerLength*0.43,lowerZ],[lowerX-1.3,lowerLength,lowerZ*0.94]],
        [radius*0.76,radius*0.46,0.05], 7);
    }

    // Heat shows through shallow folds under the throat as it winds up.
    for (let fold = 0; fold < 4; fold++) {
      const x = -14 + fold * 6, y = -14 - fold * 1.3;
      const z = side * (24 - fold * 1.1);
      swept(throat, ember, [[x-5,y+5,z],[x,y,z*0.95],[x+4,y-4,z*0.73]], [0.27,1.67,0.1], 7);
    }

    const arm = group(body, 23, 119, side * 30);
    swept(arm, skin, [[1,1,0],[-5,-12,side*5],[-3,-25,side*7],[7,-31,side*9],[15,-32,side*10]], [11,9,7,5,4.1], 10);
    for (const digit of [-3, 2.7]) {
      swept(arm, nails, [[14,-32,side*10+digit],[21,-35,side*10+digit],[20,-39,side*9+digit]], [2.65,1.6,0.04], 6);
    }
    arms.push(arm);
  }

  const legs = [-1, 1].map(side => buildLeg(body, side, flexSkin, dark, nails));
  root.visible = false;
  return { root, body, neck, head, jaw, mouthCorners, throat, eye, ember, legs, arms, tail, nozzle };
}

function poseLeg(leg, ankleX, ankleY, footPitch) {
  const heelAngle = 0.31 + footPitch * 0.37;
  const heelX = ankleX - Math.sin(heelAngle) * HOCK;
  const heelY = ankleY + Math.cos(heelAngle) * HOCK;
  const dx = heelX - HIP.x, dy = heelY - HIP.y;
  const distance = THREE.MathUtils.clamp(Math.hypot(dx, dy), THIGH - SHIN + 0.1, THIGH + SHIN - 0.1);
  const turn = Math.atan2(dx, -dy);
  const upper = turn + Math.acos((THIGH ** 2 + distance ** 2 - SHIN ** 2) / (2 * THIGH * distance));
  const kneeX = Math.sin(upper) * THIGH, kneeY = -Math.cos(upper) * THIGH;
  const shinAngle = Math.atan2(Math.sin(turn) * distance - kneeX, kneeY + Math.cos(turn) * distance);
  leg.thigh.rotation.z = upper;
  leg.shin.rotation.z = shinAngle - upper;
  leg.heel.rotation.z = heelAngle - shinAngle;
  leg.foot.rotation.z = footPitch - heelAngle;
}

export function poseEmberjaw(model, beast, time, dt) {
  const { root, body, neck, head, jaw, throat, eye, ember, legs, arms, tail } = model;
  const { phase } = beast;
  const down = phase === "down";
  const fallen = phase === "stuck";
  const fire = phase === "fire";
  const heating = phase === "fireWindup";
  const biting = phase === "bite";
  const windingBite = phase === "biteWindup";
  const charging = phase === "charge";
  const crouch = phase === "windup" || charging;
  const running = charging || phase === "flee" || biting;
  const movement = running || phase === "approach";
  const gait = beast.pace * 0.43;
  const inhale = heating ? THREE.MathUtils.smoothstep(1 - beast.timer / beast.quest.fire.windup, 0, 0.88) : 0;
  const recoil = fire ? THREE.MathUtils.smoothstep(beast.timer / beast.quest.fire.duration, 0.46, 1) : 0;
  const roar = phase === "roar" ? Math.sin(Math.PI * (1 - beast.timer / beast.quest.roarDuration) ** 0.74) : 0;
  const blend = model.actor === beast ? 1 - Math.exp(-dt * 13.5) : 1;
  model.actor = beast;
  const set = (target, key, value) => { target[key] = THREE.MathUtils.lerp(target[key], value, blend); };

  root.position.set(beast.x, 0, beast.y);
  root.rotation.y = -beast.angle;
  set(body.position, "y", down ? 58 : fallen ? -41 :
    (movement ? 5 * Math.abs(Math.sin(gait)) : 1.9 * Math.sin(time * 2.4)) - (crouch ? 11 : 0));
  set(body.rotation, "x", down ? 1.43 : fallen ? -0.62 : movement ? Math.cos(gait) * 0.042 : 0);
  set(body.rotation, "z", crouch ? -0.105 : -0.044 + inhale * 0.085 - recoil * 0.055 + roar * 0.24);
  set(neck.rotation, "z", down ? -0.29 : fallen ? -0.35 : crouch ? -0.21 :
    biting ? -0.34 : fire ? -0.17 - recoil * 0.11 : -0.11 + inhale * 0.30 + roar * 0.53 + 0.027 * Math.sin(time * 2.4));
  set(neck.rotation, "y", fallen ? Math.sin(time * 11) * 0.095 : 0);
  set(head.rotation, "z", down ? -0.15 : fire ? -0.22 : windingBite ? -0.09 :
    biting ? -0.14 : -0.055 + roar * 0.20 - inhale * 0.06 + 0.012 * Math.sin(time * 3.1));
  set(jaw.rotation, "z", down ? -0.13 : fire ? -0.66 - recoil * 0.16 :
    heating ? -0.1 - inhale * 0.25 : windingBite ? -0.38 - (1 - Math.min(1, beast.timer / 0.64)) * 0.3 :
    biting ? 0.046 : 0.068 - roar * 0.99 - 0.012 * Math.sin(time * 2.6));
  if (model.lastJawAngle !== jaw.rotation.z) {
    for (const updateCorner of model.mouthCorners) updateCorner(jaw.rotation.z);
    model.lastJawAngle = jaw.rotation.z;
  }
  throat.visible = heating || fire;
  throat.scale.set(1, 1 + inhale * 0.07, 1 + inhale * 0.075);
  set(ember, "emissiveIntensity", fire ? 4.4 : heating ? 0.6 + 4 * inhale : beast.enraged ? 0.36 : 0.07);
  eye.emissiveIntensity = down ? 0.03 : beast.hit > 0 ? 1.7 : beast.enraged ? 1.13 : 0.66;

  for (const [i, leg] of legs.entries()) {
    const stride = gait + i * Math.PI;
    const lift = movement ? Math.max(0, Math.cos(stride)) ** 1.5 * (running ? 25 : 13) : 0;
    const reach = movement ? Math.sin(stride) * (running ? 42 : 34) : i * 24 - 12;
    const stance = -49 + reach + (crouch ? 9 : 0);
    let height = 17 + lift - body.position.y;
    if (fallen || down) height = 24 + i * 8;
    else height += Math.sin(body.rotation.x) * leg.z - Math.sin(body.rotation.z) * stance;
    poseLeg(leg, stance, height, lift * 0.011 - body.rotation.z);
    arms[i].rotation.z = -0.19 + roar * 0.45 - recoil * 0.17 + (movement ? 0.14 * Math.sin(stride) : 0);
  }
  for (const [i, joint] of tail.entries()) {
    joint.rotation.y = Math.sin(time * (running ? 5.1 : 1.8) - i * 0.58) * (charging ? 0.047 : 0.085) + (i > 1 ? -0.047 : 0);
    joint.rotation.z = (i < 3 ? -0.06 * (roar + inhale * 0.7) : 0) + Math.sin(time * 2.2 - i * 0.54) * 0.036;
  }
}
