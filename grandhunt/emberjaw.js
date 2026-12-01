import * as THREE from "./vendor/three.module.min.js";
import { detailedSurface, group, loft, part, swept } from "./models.js?v=ember11";
import { randomSequence } from "./wilds.js?v=frontier10";

const sphere = new THREE.SphereGeometry(1, 18, 12);
const HIP = { x: -47, y: 126 };
const THIGH = 66;
const SHIN = 62;

// Cross-sections run from the tapered tail to the base of the skull.
const profile = [
  [-321,89,0.2,0.3],[-311,93,3,3],[-298,101,5.5,5.1],[-284,110,7,6.2],[-270,117,9,8.5],
  [-254,123,10.5,10],[-240,127,13,12],[-224,132,15,13],[-209,135,17,14],
  [-193,138,19,16],[-177,139,21,18],[-161,139,24,21],[-146,139,26,23],[-130,139,29,27],
  [-115,138,35,32],[-102,135,43,38],[-90,130,49,44],[-77,125,52,52],
  [-63,122,54,54],[-48,120,55,54],[-33,122,54,51],[-18,129,51,47],[-4,134,48,44],
  [7,139,46,42],[18,144,43,39],[29,150,38,35],[40,158,32,31],[48,169,26,27],
  [58,178,21,23],[69,181,14,18],[76,181,4,7],
];

function scaleTexture() {
  const size = 512, columns = 35, rows = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const random = randomSequence(65211);
  ctx.fillStyle = "#7a7778";
  ctx.fillRect(0, 0, size, size);
  const cells = Array.from({ length: columns * rows }, () => ({
    tint: 147 + Math.floor(random() * 51), x: random() - 0.5, y: random() - 0.5,
    points: Array.from({ length: 7 }, () => 0.86 + random() * 0.21),
  }));
  const dx = size / columns, dy = size / rows;
  for (let row = -1; row <= rows; row++) {
    for (let column = -1; column <= columns; column++) {
      const scale = cells[((row + rows) % rows) * columns + (column + columns) % columns];
      const x = (column + 0.5 + scale.x * 0.28 + (row & 1) * 0.5) * dx;
      const y = (row + 0.5 + scale.y * 0.18) * dy;
      const light = ctx.createLinearGradient(x - dx * 0.25, y - dy * 0.45, x + dx * 0.25, y + dy * 0.48);
      light.addColorStop(0, `rgb(${scale.tint + 19} ${scale.tint + 16} ${scale.tint + 14})`);
      light.addColorStop(0.42, `rgb(${scale.tint} ${scale.tint - 2} ${scale.tint - 4})`);
      light.addColorStop(1, `rgb(${scale.tint - 26} ${scale.tint - 29} ${scale.tint - 28})`);
      ctx.fillStyle = light;
      ctx.beginPath();
      for (const [i, radius] of scale.points.entries()) {
        const angle = i / scale.points.length * Math.PI * 2;
        const px = x + Math.cos(angle) * radius * dx * 0.59;
        const py = y + Math.sin(angle) * radius * dy * 0.59;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  for (let i = 0; i < 9400; i++) {
    ctx.fillStyle = random() < 0.5 ? "#29232826" : "#f2ddd128";
    ctx.fillRect(random() * size, random() * size, 0.5 + random() * 1.7, 0.6);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return { map, normalMap: null };
}

function hideGeometry(sections, sides, contour, colors) {
  const geometry = loft(sections, sides, contour);
  const [dark, middle, pale] = colors.map(color => new THREE.Color(color));
  const tint = new THREE.Color();
  const values = [];
  const uv = geometry.getAttribute("uv");
  for (const [ring, [x]] of sections.entries()) {
    for (let step = 0; step <= sides; step++) {
      const angle = step * Math.PI * 2 / sides;
      const height = Math.sin(angle);
      const dorsal = THREE.MathUtils.smoothstep(height + 0.15 * Math.sin(x * 0.095 + Math.cos(angle) * 3), 0.09, 0.88);
      const under = THREE.MathUtils.smoothstep(-height, 0.08, 0.91) * (x > -137 ? 0.87 : 0.37);
      const mottling = 0.98 + 0.075 * Math.cos(x * 0.106 + height * 6) * Math.cos(angle * 7 - x * 0.025);
      tint.copy(middle).lerp(pale, under).lerp(dark, dorsal).multiplyScalar(mottling);
      values.push(tint.r, tint.g, tint.b);
      uv.setX(ring * (sides + 1) + step, (x - sections[0][0]) / 137);
    }
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}

function buildTrunk(body, finish) {
  const sides = 32;
  const geometry = hideGeometry(profile, sides, 0.9, [0x464d59, 0xb09c80, 0xcfb59b]);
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
  const tailPoints = [[-99,134],[-145,139],[-192,138],[-239,128],[-282,111]];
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
  anchors.push({ x: -67, bone: 0 }, { x: -4, bone: 0 }, { x: 59, bone: 1 });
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
  const color = ctx.createLinearGradient(0, 0, 192, 0);
  color.addColorStop(0, "#282932");
  color.addColorStop(0.42, "#424956");
  color.addColorStop(0.78, "#535b66");
  color.addColorStop(1, "#363b46");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 192, 96);
  for (let x = -26; x <= 194; x += 2) {
    ctx.strokeStyle = random() > 0.59 ? "#d9d6cb59" : "#1618227d";
    ctx.lineWidth = 0.45 + random() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x + 17, 0);
    ctx.quadraticCurveTo(x + 3, 24, x, 48);
    ctx.quadraticCurveTo(x + 9, 72, x + 23, 96);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.45, roughness: 0.9, side: THREE.DoubleSide });
}

function addCoat(parent, geometry, material, rings, baseX, baseY, random) {
  const columns = [-0.94, -0.75, -0.57, -0.37, -0.18, 0, 0.18, 0.37, 0.57, 0.75, 0.94];
  const strands = new THREE.InstancedMesh(geometry, material, rings.length * columns.length);
  strands.castShadow = true;
  strands.receiveShadow = true;
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  let index = 0;
  for (const [x, y, high, wide, length] of rings) {
    for (const angle of columns) {
      const offset = angle + (random() - 0.5) * 0.17;
      transform.position.set(x - baseX + (random() - 0.5) * 9,
        y - baseY + Math.cos(offset) * high, Math.sin(offset) * wide);
      transform.rotation.set(offset, -offset * 0.34, -0.09 - random() * 0.18);
      transform.scale.set(length * (0.7 + random() * 0.56), length * (0.37 + random() * 0.3),
        wide * 0.29 + random() * 3);
      transform.updateMatrix();
      strands.setMatrixAt(index, transform.matrix);
      strands.setColorAt(index++, tint.setScalar(0.61 + random() * 0.39));
    }
  }
  strands.computeBoundingSphere();
  parent.add(strands);
}

export function buildEmberjaw(scene, details) {
  const root = group(scene);
  const body = group(root);
  const scales = scaleTexture();
  const hide = detailedSurface(0xffffff, scales, scales.map, 0.84, 0.62);
  hide.vertexColors = true;
  hide.bumpScale = 0.48;
  const skin = detailedSurface(0xa6998a, scales, scales.map, 0.83, 0.73);
  const dark = detailedSurface(0x55565c, scales, scales.map, 0.84, 0.74);
  const jawSkin = detailedSurface(0xbfa191, scales, scales.map, 0.84, 0.74);
  const scar = detailedSurface(0x534449, scales, scales.map, 0.88, 0.57);
  const nails = detailedSurface(0x5d5c61, details.shale, null, 0.74, 0.58);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xd8c4a4, roughness: 0.66 });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x512922, roughness: 0.84 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffbb62, emissive: 0x9c441c, emissiveIntensity: 0.66 });
  const black = new THREE.MeshBasicMaterial({ color: 0x1a1518 });
  const ember = new THREE.MeshStandardMaterial({ color: 0xa65238, emissive: 0xf74e1b, emissiveIntensity: 0.08 });
  const random = randomSequence(87641);
  const { neck, tail, tailPoints } = buildTrunk(body, hide);
  const plume = coatMaterial();
  const bristle = coatGeometry();
  addCoat(body, bristle, plume, [
    [-112,138,38,33,23],[-101,135,48,39,27],[-89,130,54,45,28],[-76,126,56,51,30],
    [-62,122,59,54,31],[-50,120,62,53,35],[-38,119,63,53,36],[-25,120,62,49,37],
    [-13,124,61,46,37],[0,130,58,43,38],[12,138,54,41,36],
  ], 0, 0, random);
  addCoat(neck, bristle, plume, [
    [21,143,48,37,37],[28,149,42,33,35],[37,157,37,29,34],[44,163,34,27,32],
    [52,174,28,25,28],[59,180,23,21,24],
  ], neck.position.x, neck.position.y, random);
  const tailCoat = [
    [[-124,139,33,27,25],[-114,138,38,32,25],[-103,135,43,36,27]],
    [[-173,139,25,19,24],[-159,139,27,21,25],[-144,139,30,24,27],[-132,139,33,25,27]],
    [[-219,133,19,13,23],[-203,136,21,16,24],[-184,139,24,17,25]],
    [[-266,118,12,8,18],[-249,125,15,10,21],[-232,130,17,12,24]],
  ];
  for (const [i, rings] of tailCoat.entries()) addCoat(tail[i], bristle, plume, rings, ...tailPoints[i], random);

  const head = group(neck, 33, 47, 0);
  head.scale.set(0.71, 0.74, 0.74);
  const ellipsoid = (parent, material, x, y, z, sx, sy, sz) =>
    part(parent, sphere, material, x, y, z, sx, sy, sz);
  const skull = [
    [-23,2,12,15],[-16,6,22,22],[-8,7,30,29],[1,7,34,32],[12,6,36,34],[23,3,33,33],
    [34,-1,27,30],[47,-5,22,27],[58,-5,20,24],[68,-6,18,22],[77,-7,15,20],
    [83,-8,12,16],[87,-9,8,12],[90,-10,4,7],[91,-10,1,2],
  ];
  part(head, hideGeometry(skull, 32, 0.81, [0x626876, 0xb09c88, 0xcbad93]), hide, 0, 0, 0, 1, 1, 1);
  const jaw = group(head, 2, -19, 0);
  const mandible = [
    [-10,-1,2,7],[-2,-7,9,17],[8,-11,15,25],[18,-13,17,28],[29,-15,16,27],[42,-15,13,24],
    [55,-14,11,21],[65,-13,9,19],[75,-11,8,16],[83,-9,6,12],[87,-7,3,7],[89,-6,1,2],
  ];
  part(jaw, loft(mandible, 28, 0.79), jawSkin, 0, 0, 0, 1, 1, 1);
  ellipsoid(jaw, mouth, 42, -5.5, 0, 35, 5.4, 19);
  swept(jaw, ember, [[13,-3,0],[27,-2,2],[44,-3,1],[57,-5,0]], [6.5,7.2,4.5,0.3]);
  const nozzle = group(head, 83, -24, 0);
  const throat = group(neck, 14, 11, 0);
  const arms = [];

  for (const side of [-1, 1]) {
    swept(head, jawSkin, [[-12,23,side*21],[3,29,side*27],[16,26,side*32],
      [30,19,side*31],[45,8,side*25]], [1.3,7.8,5.2,4,0.7], 11);
    swept(head, skin, [[-18,-13,side*16],[-7,-9,side*26],[8,-10,side*33],
      [24,-12,side*32],[42,-17,side*22]], [0.4,6,7.1,5,0.6], 11);
    ellipsoid(head, scar, 17, 13.5, side * 31.6, 10, 6.3, 4).rotation.z = -0.23;
    ellipsoid(head, eye, 18.4, 14, side * 34.7, 4.5, 3.21, 1.8);
    ellipsoid(head, black, 19.6, 14.1, side * 36.15, 1.35, 2.64, 0.6);
    ellipsoid(head, ivory, 17.4, 15.2, side * 36.15, 0.7, 0.62, 0.41);
    ellipsoid(head, black, 76.1, 0.2, side * 18.8, 5.5, 2.56, 1.43).rotation.z = -0.18;
    swept(head, skin, [[65,1,side*20],[72,3,side*20],[79,2,side*19]], [0.45,2.2,0.32], 7);
    swept(head, mouth, [[10,-19,side*26],[29,-22,side*26],[47,-23,side*24],
      [67,-22,side*20],[83,-19,side*13]], [1,3,2.3,1.5,0.2], 8);
    for (let tooth = 0; tooth < 11; tooth++) {
      const x = 22 + tooth * 5.85;
      const z = side * (25.5 - 0.62 * tooth - 0.029 * tooth * tooth);
      const gum = -22.5 + Math.max(0, tooth - 6) * 0.64;
      const length = tooth === 3 || tooth === 6 ? 10 : 4.6 + random() * 4.5;
      swept(head, ivory, [[x,gum,z],[x+0.55,gum-length*0.5,z],[x-2,gum-length,z*0.97]], [2.1,1.3,0.07], 6);
      if (tooth < 9) swept(jaw, ivory, [[x,-5,z*0.89],[x+1.7,-1,z*0.88],[x-0.3,2.1,z*0.86]],
        [1.6,0.89,0.07], 5);
    }

    // Heat shows through shallow folds under the throat as it winds up.
    for (let fold = 0; fold < 4; fold++) {
      const x = -16 + fold * 7, y = -29 + fold * 2;
      const z = side * (33 - fold * 2);
      swept(throat, ember, [[x-5,y+5,z],[x,y,z*0.95],[x+4,y-4,z*0.73]], [0.27,1.67,0.1], 7);
    }

    const arm = group(body, 32, 125, side * 28);
    swept(arm, skin, [[1,1,0],[-2,-13,side*4],[1,-29,side*8],[12,-29,side*10]], [11,8.5,6.3,4.7], 10);
    for (const digit of [-3, 2.7]) {
      swept(arm, nails, [[11,-29,side*10+digit],[18,-31,side*10+digit],[20,-36,side*9+digit]], [2.65,1.6,0.04], 6);
    }
    arms.push(arm);
  }

  const legs = [-1, 1].map(side => {
    const z = side * 44;
    const thigh = group(body, HIP.x, HIP.y, z);
    ellipsoid(thigh, skin, -4, -20, side * 3, 33, 45, 24);
    swept(thigh, skin, [[0,-5,0],[0,-27,0],[2,-45,0],[0,-THIGH,0]], [27,26,19,14], 15);
    const shin = group(body);
    ellipsoid(shin, dark, -4, -13, 0, 17, 24, 14);
    swept(shin, dark, [[0,0,0],[-2,-21,0],[1,-41,0],[0,-SHIN,0]], [14.1,14,9.5,9.4], 13);
    const foot = group(body);
    swept(foot, dark, [[-3,8,0],[2,-2,0],[9,-10,0],[19,-10,0]], [9.5,11,14,12], 12);
    for (const toe of [-11.8, 0, 11.8]) {
      const spread = Math.abs(toe);
      swept(foot, dark, [[9,-11,toe*0.53],[20,-11,toe],[35-spread*0.34,-12,toe*1.15]], [5.8,4.7,3.4], 8);
      swept(foot, nails, [[32-spread*0.31,-10,toe*1.11],[40-spread*0.42,-11,toe*1.2],
        [44-spread*0.4,-17,toe*1.26]], [4,2.8,0.08], 7);
    }
    return { thigh, shin, foot, z };
  });
  root.visible = false;
  return { root, body, neck, head, jaw, throat, eye, ember, legs, arms, tail, nozzle };
}

function poseLeg(leg, ankleX, ankleY) {
  const dx = ankleX - HIP.x, dy = ankleY - HIP.y;
  const requested = Math.hypot(dx, dy);
  const distance = THREE.MathUtils.clamp(requested, THIGH - SHIN + 0.1, THIGH + SHIN - 0.1);
  const turn = Math.atan2(dx, -dy);
  const upper = turn + Math.acos((THIGH ** 2 + distance ** 2 - SHIN ** 2) / (2 * THIGH * distance));
  const kneeX = HIP.x + Math.sin(upper) * THIGH, kneeY = HIP.y - Math.cos(upper) * THIGH;
  const footX = HIP.x + Math.sin(turn) * distance, footY = HIP.y - Math.cos(turn) * distance;
  leg.thigh.rotation.z = upper;
  leg.shin.position.set(kneeX, kneeY, leg.z);
  leg.shin.rotation.z = Math.atan2(footX - kneeX, kneeY - footY);
  leg.foot.position.set(footX, footY, leg.z);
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
  set(body.rotation, "z", crouch ? -0.08 : inhale * 0.053 - recoil * 0.055 + roar * 0.135);
  set(neck.rotation, "z", down ? -0.29 : fallen ? -0.35 : crouch ? -0.21 :
    biting ? -0.34 : fire ? -0.17 - recoil * 0.11 : inhale * 0.2 + roar * 0.27 + 0.02 * Math.sin(time * 2.4));
  set(neck.rotation, "y", fallen ? Math.sin(time * 11) * 0.095 : 0);
  set(head.rotation, "z", down ? -0.15 : fire ? -0.22 : windingBite ? -0.09 :
    biting ? -0.14 : -0.016 + roar * 0.21 - inhale * 0.09 + 0.015 * Math.sin(time * 3.1));
  set(jaw.rotation, "z", down ? -0.13 : fire ? -0.66 - recoil * 0.16 :
    heating ? -0.1 - inhale * 0.25 : windingBite ? -0.38 - (1 - Math.min(1, beast.timer / 0.64)) * 0.3 :
    biting ? -0.027 : -0.026 - roar * 0.72 - 0.017 * Math.sin(time * 2.6));
  throat.visible = heating || fire;
  throat.scale.set(1, 1 + inhale * 0.07, 1 + inhale * 0.075);
  set(ember, "emissiveIntensity", fire ? 4.4 : heating ? 0.6 + 4 * inhale : beast.enraged ? 0.36 : 0.07);
  eye.emissiveIntensity = down ? 0.03 : beast.hit > 0 ? 1.7 : beast.enraged ? 1.13 : 0.66;

  for (const [i, leg] of legs.entries()) {
    const stride = gait + i * Math.PI;
    const lift = movement ? Math.max(0, Math.cos(stride)) ** 1.5 * (running ? 25 : 13) : 0;
    const reach = movement ? Math.sin(stride) * (running ? 41 : 34) : i * 16 - 8;
    const stance = -45 + reach + (crouch ? 7 : 0);
    let height = 17 + lift - body.position.y;
    if (fallen || down) height = 24 + i * 8;
    else height += Math.sin(body.rotation.x) * leg.z - Math.sin(body.rotation.z) * stance;
    poseLeg(leg, stance, height);
    leg.foot.rotation.z = lift * 0.011 - body.rotation.z;
    arms[i].rotation.z = -0.19 + roar * 0.45 - recoil * 0.17 + (movement ? 0.14 * Math.sin(stride) : 0);
  }
  for (const [i, joint] of tail.entries()) {
    joint.rotation.y = Math.sin(time * (running ? 5.1 : 1.8) - i * 0.58) * (charging ? 0.047 : 0.085) + (i > 1 ? -0.047 : 0);
    joint.rotation.z = (i < 3 ? -0.06 * (roar + inhale * 0.7) : 0) + Math.sin(time * 2.2 - i * 0.54) * 0.036;
  }
}
