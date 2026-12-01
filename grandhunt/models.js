import * as THREE from "./vendor/three.module.min.js";
import { randomSequence } from "./wilds.js?v=iron5";

const tau = Math.PI * 2;
const sphere = new THREE.SphereGeometry(1, 16, 10);
const box = new THREE.BoxGeometry(1, 1, 1);
const slate = new THREE.DodecahedronGeometry(1, 0);
const up = new THREE.Vector3(0, 1, 0);

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

export function part(parent, geometry, finish, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(geometry, finish);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = !finish.transparent;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function grain(seed, fibers) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const brush = canvas.getContext("2d");
  const random = randomSequence(seed);
  brush.fillStyle = "#c9c9c9";
  brush.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4100; i++) {
    brush.fillStyle = random() > 0.54 ? "#ffffff4d" : "#302b254f";
    const length = fibers ? 3 + random() * 15 : 1 + random() * 4.5;
    brush.fillRect(random() * 256, random() * 256, length, fibers ? 0.75 : 0.7 + random() * 2.2);
  }
  const result = new THREE.CanvasTexture(canvas);
  result.colorSpace = THREE.SRGBColorSpace;
  result.wrapS = result.wrapT = THREE.RepeatWrapping;
  result.anisotropy = 4;
  return result;
}

function surface(color, map, roughness, metalness = 0, bumpScale = 0.8) {
  return new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale, roughness, metalness });
}

function loft(profile, segments = 16, angularPower = 1) {
  const points = [], uv = [], faces = [];
  const stride = segments + 1;
  for (let i = 0; i < profile.length; i++) {
    const [x, y, radiusY, radiusZ] = profile[i];
    for (let j = 0; j <= segments; j++) {
      const angle = j / segments * tau;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      points.push(x, y + Math.sign(sin) * Math.abs(sin) ** angularPower * radiusY,
        Math.sign(cos) * Math.abs(cos) ** angularPower * radiusZ);
      uv.push(i / (profile.length - 1), j / segments);
      if (i < profile.length - 1 && j < segments) {
        const a = i * stride + j;
        faces.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
      }
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  mesh.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  return mesh;
}

function swept(parent, finish, path, radii, sides = 9) {
  const curve = new THREE.CatmullRomCurve3(path.map(point => new THREE.Vector3(...point)));
  const count = (path.length - 1) * 4;
  const frames = curve.computeFrenetFrames(count, false);
  const vertices = [], uv = [], faces = [];
  const center = new THREE.Vector3();
  const point = new THREE.Vector3();
  const stride = sides + 1;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    curve.getPointAt(t, center);
    const section = Math.min(path.length - 2, Math.floor(t * (path.length - 1)));
    const r = THREE.MathUtils.lerp(radii[section], radii[section + 1], t * (path.length - 1) - section);
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * tau;
      point.copy(center).addScaledVector(frames.normals[i], Math.cos(angle) * r)
        .addScaledVector(frames.binormals[i], Math.sin(angle) * r);
      vertices.push(point.x, point.y, point.z);
      uv.push(t, j / sides);
      if (i < count && j < sides) {
        const a = i * stride + j;
        faces.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  mesh.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  return part(parent, mesh, finish, 0, 0, 0, 1, 1, 1);
}

function bladeGeometry() {
  const positions = [
    -0.84, -0.45, -0.88,  -0.84, -0.45, 0.88,  0.31, -0.56, 0.69,  1, -0.43, 0,  0.31, -0.56, -0.69,
    -0.49, 0.19, -0.66,  -0.49, 0.19, 0.66,  0.32, 0.38, 0.49,  0.32, 0.38, -0.49, -0.1, 0.82, 0,
  ];
  const indices = [
    0, 5, 6, 0, 6, 1, 1, 6, 7, 1, 7, 2, 2, 7, 3, 3, 8, 4, 4, 8, 5, 4, 5, 0,
    5, 9, 6, 6, 9, 7, 7, 9, 3, 3, 9, 8, 8, 9, 5, 0, 1, 2, 0, 2, 3, 0, 3, 4,
  ];
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("uv", new THREE.Float32BufferAttribute(positions.flatMap((value, i) => i % 3 === 0 ? [(value + 1) / 2, (positions[i + 2] + 1) / 2] : []), 2));
  for (let i = 0; i < indices.length; i += 3) {
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  }
  mesh.setIndex(indices);
  const flat = mesh.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
const plateGeometry = bladeGeometry();

function bevel(outline, depth, trim) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: trim, bevelSize: trim, bevelSegments: 1, steps: 1 });
}

function garment(parent, finish, side) {
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute([
    -4, 0, side * 7, -9, 0, side * 1, -8, 0, side * 11, -10, -13, side * 2,
    -12, -16, side * 8, -9, -10, side * 13,
  ], 3));
  mesh.setAttribute("uv", new THREE.Float32BufferAttribute([0.5, 1, 0, 1, 1, 1, 0, 0, 0.66, 0, 1, 0.18], 2));
  mesh.setIndex([0, 1, 3, 0, 3, 4, 0, 4, 5, 0, 5, 2]);
  mesh.computeVertexNormals();
  return part(parent, mesh, finish, 0, 0, 0, 1, 1, 1);
}

export function buildHunter(scene) {
  const root = group(scene);
  const body = group(root);
  const clothMap = grain(273, true);
  const steelMap = grain(773, false);
  const linen = surface(0x444847, clothMap, 0.97);
  const hide = surface(0x49352a, steelMap, 0.91);
  const mantleFinish = surface(0x40625b, clothMap, 0.95);
  mantleFinish.side = THREE.DoubleSide;
  const iron = surface(0x596771, steelMap, 0.51, 0.54, 0.34);
  const rim = surface(0x89928d, steelMap, 0.49, 0.57, 0.25);
  const bronze = surface(0x866e45, steelMap, 0.52, 0.42, 0.2);
  const edge = surface(0xb4c4c9, null, 0.29, 0.68);

  part(body, sphere, linen, 0, 51, 0, 8, 13, 11.2);
  part(body, sphere, hide, 0, 38, 0, 7.3, 6.6, 9.8);
  const backPlate = part(body, plateGeometry, iron, -4.5, 53, 0, 12, 6, 11.6);
  backPlate.rotation.z = -1.39;
  for (let row = 0; row < 4; row++) {
    const lamella = part(body, plateGeometry, row === 0 ? rim : iron, -5.7, 54 - row * 4.2, 0, 5.8, 3.8, 11.1 - row * 0.6);
    lamella.rotation.z = Math.PI / 2;
  }
  const scarf = part(body, sphere, mantleFinish, -1.6, 62, 0, 6.3, 3.5, 8.7);
  scarf.rotation.z = -0.16;
  const strap = part(body, box, hide, -7, 50, 0, 2.7, 25.7, 3.6);
  strap.rotation.x = 0.41;
  part(body, box, bronze, -8.5, 44, -3, 1.8, 4.1, 4.3);
  part(body, sphere, hide, -4, 40, 0, 7.8, 2, 11);

  const mantle = group(body, -0.5, 42, 0);
  for (const side of [-1, 1]) {
    garment(mantle, mantleFinish, side);
    part(body, sphere, hide, -2, 37.2, side * 10.6, 4.1, 5.6, 3.4);
  }

  const helm = group(body, 0.5, 66, 0);
  part(helm, sphere, linen, 0, 2, 0, 4.6, 4, 4.6);
  part(helm, sphere, iron, -0.6, 6.3, 0, 5.65, 7.1, 5.7);
  const visor = part(helm, plateGeometry, iron, 3.25, 5.45, 0, 4.9, 4.2, 5.8);
  visor.rotation.z = -0.49;
  part(helm, box, surface(0x1f2526, null, 0.95), 6.85, 7, 0, 0.8, 1.25, 7);
  part(helm, sphere, rim, -0.7, 11, 0, 5.5, 2.9, 0.95);
  part(helm, sphere, bronze, -3.7, 4, 0, 2.4, 2.1, 6.02);

  const legs = [];
  const knees = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const leg = group(body, 0, 38, side * 6.7);
    part(leg, sphere, linen, 0, -8, 0, 4.9, 10.1, 4.7);
    const upperPad = part(leg, plateGeometry, iron, 2, -8.5, side * 1.6, 5.2, 3.4, 4.25);
    upperPad.rotation.z = -1.27;
    const knee = group(leg, 1.3, -17.6, 0);
    part(knee, sphere, iron, 1.9, -0.2, 0, 3.8, 4.4, 3.6);
    part(knee, sphere, hide, -0.4, -9.1, 0, 3.63, 7.9, 3.47);
    const greave = part(knee, plateGeometry, rim, 2.5, -8, 0, 6.5, 2.65, 2.9);
    greave.rotation.z = -1.42;
    part(knee, sphere, hide, 2.3, -16.6, 0, 5.5, 2.8, 3.6);
    legs.push(leg);
    knees.push(knee);

    const arm = group(body, -0.6, 57, side * 10.7);
    part(arm, sphere, linen, 0.7, -5.5, side, 4.3, 6.8, 4.1);
    for (let plate = 0; plate < 3; plate++) {
      const shoulder = part(arm, plateGeometry, plate === 0 ? rim : iron, -1, 0.7 - plate * 2.8, side * (0.9 + plate * 0.9),
        5.8 - plate * 0.6, 3.8 - plate * 0.83, 5.3 - plate * 0.32);
      shoulder.rotation.x = side * 0.31;
    }
    const forearm = group(arm, 2, -10, side * 0.8);
    forearm.rotation.z = 0.48;
    part(forearm, sphere, hide, 2.1, -4.5, 0, 3.1, 6.3, 3.5);
    part(forearm, plateGeometry, iron, 3.1, -5.2, side * 1.8, 3.4, 2.3, 4.3).rotation.z = -0.9;
    part(forearm, sphere, linen, 4.2, -9.3, 0, 3.35, 3.8, 3.45);
    arms.push(arm);

    if (side > 0) {
      const sword = group(forearm, 6, -9.3, 0);
      sword.rotation.y = -0.41;
      part(sword, box, hide, 0, 0, 0, 8, 2.65, 2.9);
      part(sword, box, bronze, 5, 0, 0, 1.8, 11, 3.2);
      part(sword, bevel([[5, -2.45], [39, -2.3], [52, 0], [40, 2.6], [5, 2.85]], 1.05, 0.45), edge, 0, 0, -0.5, 1, 1, 1);
      part(sword, box, iron, 24, 0.4, 0.63, 31.5, 0.44, 0.4);
    } else {
      const shield = group(forearm, 4, -4, -6.1);
      shield.rotation.y = -0.15;
      const kite = bevel([[-11, 7], [-6, 12], [6, 12], [11, 7], [8.5, -7], [0, -17], [-8.5, -7]], 1.35, 0.62);
      part(shield, kite, rim, 0, 0, 0, 1, 1, 1);
      part(shield, kite, mantleFinish, 0, 0, -1.15, 0.86, 0.86, 0.65);
      part(shield, box, hide, 0, -1.4, -1.9, 2.2, 23, 1.2);
      part(shield, sphere, iron, 0, 2, -2.76, 4.3, 4.5, 2);
      for (const [x, y] of [[-8, 7], [8, 7], [-6, -6], [6, -6], [0, -13]]) {
        part(shield, sphere, bronze, x, y, -1.45, 1.03, 1.12, 0.9);
      }
    }
  }
  return { root, body, legs, knees, arms, mantle, helm };
}

export function buildBeast(scene) {
  const root = group(scene);
  const body = group(root);
  const skinMap = grain(711, true);
  const rockMap = grain(417, false);
  const skin = surface(0x574f46, skinMap, 0.94, 0, 0.93);
  const belly = surface(0x765646, skinMap, 0.97, 0, 1);
  const joint = surface(0x322e29, skinMap, 0.97, 0, 1);
  const charcoal = surface(0x454b4b, rockMap, 0.88, 0.05, 1.65);
  const seam = surface(0x857454, rockMap, 0.82, 0.05, 1.3);
  const shale = surface(0x777b70, rockMap, 0.87, 0.04, 1.6);
  const horn = surface(0x8a8067, rockMap, 0.83, 0.01, 1.08);
  const tip = surface(0xb4a889, rockMap, 0.77, 0.01, 0.8);
  const mouth = surface(0x332421, null, 0.71);
  const eye = new THREE.MeshStandardMaterial({ color: 0xfbc66b, emissive: 0xbb751d, emissiveIntensity: 0.74 });

  part(body, loft([[-115, 49, 1, 2], [-97, 51, 18, 19], [-74, 57, 29, 34], [-42, 59, 31, 39],
    [-13, 60, 35, 48], [20, 62, 38, 53], [49, 58, 33, 45], [71, 54, 22, 28], [81, 51, 9, 12]], 22, 0.81),
  skin, 0, 0, 0, 1, 1, 1);
  part(body, loft([[-95, 42, 1, 2], [-65, 41, 15, 27], [-18, 40, 20, 40], [24, 40, 21, 40], [68, 43, 13, 22], [80, 45, 1, 2]], 16),
    belly, 0, 0, 0, 1, 1, 1);

  const dorsal = [
    [-82, 78, 14, 8, 21], [-61, 85, 17, 12, 26], [-36, 89, 19, 16, 31],
    [-11, 94, 20, 16, 34], [14, 97, 23, 18, 37], [40, 89, 18, 15, 30], [61, 79, 14, 10, 24],
  ];
  for (const [i, [x, y, sx, sy, sz]] of dorsal.entries()) {
    const worn = i % 3 === 0 ? shale : charcoal;
    part(body, plateGeometry, worn, x, y, 0, sx, sy, sz).rotation.y = 0.07 * Math.sin(i);
    for (const side of [-1, 1]) {
      const flank = part(body, plateGeometry, i % 2 ? charcoal : seam, x - 8, y - 13, side * sz * 0.88,
        sx * 1.22, sy * 0.85, sz * 0.63);
      flank.rotation.set(side * 0.73, side * 0.32, 0.31);
    }
  }
  for (const side of [-1, 1]) {
    for (let fan = 0; fan < 4; fan++) {
      const ridge = part(body, plateGeometry, fan === 0 ? shale : charcoal, 36 - 18 * fan, 77 + 2 * fan,
        side * (45 - fan * 2), 33 - fan * 1.7, 14.5 + fan, 15 + fan * 1.4);
      ridge.rotation.set(side * 0.86, side * 0.67, -0.34);
    }
  }

  const head = group(body, 68, 57, 0);
  part(head, loft([[-25, 4, 11, 11], [-12, 9, 22, 27], [5, 10, 23, 32], [29, 1, 17, 27],
    [44, -4, 13, 22], [60, -7, 9.7, 16], [65, -7, 6.2, 12], [68, -7, 0.5, 1]], 18, 0.56),
    skin, 0, 0, 0, 1, 1, 1);
  part(head, plateGeometry, shale, 28, 12, 0, 34, 12, 26).rotation.z = -0.32;
  part(head, plateGeometry, charcoal, 55, -0.8, 0, 13, 6, 17).rotation.z = -0.27;
  const jaw = group(head, -3, -9, 0);
  part(jaw, loft([[0, -4, 1, 2], [9, -6, 6, 22], [25, -8.5, 7.4, 24],
    [47, -8.3, 5, 20], [63, -7.8, 3.8, 13], [68, -7, 1, 2]], 14, 0.52), belly, 0, 0, 0, 1, 1, 1);
  part(jaw, sphere, mouth, 39, -4.2, 0, 28, 3.8, 17);
  for (const side of [-1, 1]) {
    part(head, sphere, joint, 53, -4.8, side * 15.2, 3.8, 2.1, 1.4);
    part(head, sphere, joint, 24, 6.6, side * 26.6, 8.4, 4.1, 3.1);
    const slit = part(head, sphere, eye, 27.1, 7, side * 28.0, 3.5, 1.8, 1.25);
    slit.rotation.z = -0.31;
    part(head, plateGeometry, shale, 21, 13, side * 23.6, 19, 6, 8.7).rotation.set(side * 0.26, side * 0.36, -0.21);
    part(head, plateGeometry, charcoal, 6, -1.7, side * 25, 19.9, 8.7, 9).rotation.set(side * 0.3, -side * 0.37, 0.11);
    const main = [[-7, 3, side * 22], [6, 7, side * 32], [25, 8, side * 46], [45, 13, side * 52], [67, 23, side * 49]];
    swept(head, horn, main, [9.5, 8.9, 6.8, 4, 0.18]);
    swept(head, tip, [[22, 8, side * 44], [28, 17, side * 52], [37, 27, side * 58]], [4.8, 2.9, 0.15]);
    for (let tooth = 0; tooth < 4; tooth++) {
      const x = 32 + 7.5 * tooth;
      const z = side * (24 - tooth * 2.7);
      swept(head, tip, [[x, -7.5, z], [x + 1.2, -12.5, z], [x - 0.4, -16.1, z * 0.99]], [1.85, 1.04, 0.05], 5);
    }
  }

  const legs = [], knees = [], feet = [];
  for (const front of [true, false]) {
    for (const side of [-1, 1]) {
      const leg = group(body, front ? 40 : -72, front ? 62 : 53, side * (front ? 36 : 26));
      part(leg, sphere, skin, front ? -4 : 3, -10, side * 5, front ? 23 : 24, 23, front ? 19 : 17);
      part(leg, plateGeometry, charcoal, -2, -1, side * 12, 24, 14, 15).rotation.set(side * 0.42, side * 0.35, -0.42);
      const kneeX = front ? 2 : 15;
      const kneeY = front ? -30 : -23;
      swept(leg, skin, [[-4, -7, 0], [kneeX, kneeY + 8, side * 8], [kneeX, kneeY, side * 9]], [14, 11.5, 9.6]);
      const knee = group(leg, kneeX, kneeY, side * 9);
      part(knee, sphere, joint, -1.7, -1.7, 0, 10.6, 9.5, 9.2);
      part(knee, plateGeometry, shale, 6.4, -4.1, side * 4.3, 12.2, 9.1, 10.1).rotation.z = -0.8;
      const footX = front ? 12 : -12;
      swept(knee, skin, [[0, 0, 0], [footX * 0.55, -16, side * 2], [footX, -26, side * 4]], [9.3, 8.7, 8.6]);
      const foot = group(knee, footX, -25.3, side * 4);
      part(foot, sphere, joint, 3.3, -1.1, 0, 13, 6, 11.8);
      for (const offset of [-7, 0, 7]) {
        swept(foot, shale, [[5, -0.7, offset], [13.4, -1.1, offset], [18.2, -4.1, offset * 1.11]], [3.9, 2.2, 0.12], 6);
      }
      legs.push(leg);
      knees.push(knee);
      feet.push(foot);
    }
  }

  const tail = [];
  const radii = [20, 16.2, 13.6, 9.8, 7.2, 4.1, 1.05];
  const span = [31, 27, 25, 22, 20, 18];
  let parent = body, x = -98, y = 52;
  for (let i = 0; i < span.length; i++) {
    const section = group(parent, x, y, 0);
    const fall = i < 3 ? -4.1 : 1;
    swept(section, skin, [[3.3, 0, 0], [-span[i] * 0.5, fall / 2, 0], [-span[i] - 1.3, fall, 0]],
      [radii[i], (radii[i] + radii[i + 1]) * 0.51, radii[i + 1]]);
    const scute = part(section, plateGeometry, i % 2 ? shale : charcoal,
      -span[i] * 0.5, radii[i] * 0.71, 0, span[i] * 0.64, radii[i] * 0.54, radii[i] * 0.99);
    scute.rotation.z = 0.22;
    if (i > 2) part(section, slate, seam, -span[i] * 0.85, radii[i] * 0.57, 0, 5.4, 5, 5.4);
    tail.push(section);
    parent = section;
    x = -span[i];
    y = fall;
  }
  return { root, body, head, jaw, legs, knees, feet, tail, eye };
}
