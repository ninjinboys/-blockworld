import * as THREE from "./vendor/three.module.min.js";
import { detailedSurface, group, loft, part, swept } from "./models.js?v=ember11";
import { randomSequence } from "./wilds.js?v=frontier10";

const sphere = new THREE.SphereGeometry(1, 18, 12);
const HIP = { x: -26, y: 106 };
const THIGH = 51;
const SHIN = 52;

function featherGeometry() {
  const vertices = [], colors = [], uvs = [], indices = [];
  const soot = new THREE.Color(0x303237), bronze = new THREE.Color(0xd8965d);
  const ribs = [-1, -0.51, 0, 0.65, 1];
  for (let row = 0; row <= 18; row++) {
    const t = row / 18;
    const width = Math.max(0.007, Math.sin(Math.PI * t ** 0.76) * 0.44) * (row % 3 === 1 ? 0.88 : 1);
    for (const side of ribs) {
      const bend = t * t * 0.22;
      vertices.push(-t, Math.sin(t * Math.PI * 0.82) * 0.37 - side ** 2 * width * 0.22,
        bend + side * width * (side < 0 ? 0.8 : 1.04));
      const band = t < 0.55 ? 0.2 + t * 0.33 : t < 0.87 ? 0.76 : 0.44;
      const color = soot.clone().lerp(bronze, band + (side === 0 ? 0.18 : 0));
      colors.push(color.r, color.g, color.b);
      uvs.push(t, (side + 1) * 0.5);
    }
    if (row === 18) continue;
    for (let side = 0; side < ribs.length - 1; side++) {
      const i = row * ribs.length + side;
      const next = i + ribs.length;
      indices.push(i, next, i + 1, i + 1, next, next + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function featherGrain() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const random = randomSequence(31498);
  ctx.fillStyle = "#e0d7cf";
  ctx.fillRect(0, 0, 256, 128);
  for (let x = -48; x < 262; x += 2) {
    ctx.strokeStyle = random() > 0.64 ? "#ffefd1b0" : "#362c2880";
    ctx.lineWidth = 0.45 + random() * 0.85;
    ctx.beginPath();
    ctx.moveTo(x + 23, 0);
    ctx.quadraticCurveTo(x + 8, 33, x, 64);
    ctx.quadraticCurveTo(x + 12, 91, x + 32, 128);
    ctx.stroke();
  }
  ctx.fillStyle = "#e9d4baa6";
  ctx.fillRect(0, 63, 256, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildEmberjaw(scene, details) {
  const root = group(scene);
  const body = group(root);
  const skin = detailedSurface(0xa5b9b5, details.hide, null, 0.77, 1.0);
  const dark = detailedSurface(0x869d9c, details.hide, null, 0.80, 0.94);
  const belly = detailedSurface(0xc5aa82, details.hide, null, 0.86, 0.86);
  const ash = detailedSurface(0x9caaa7, details.shale, null, 0.70, 0.91);
  const ridge = detailedSurface(0xa0b4c8, details.shale, null, 0.68, 1.03, true);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xdec8a1, roughness: 0.58 });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x42211e, roughness: 0.88 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffba53, emissive: 0xd57a17, emissiveIntensity: 0.75 });
  const black = new THREE.MeshBasicMaterial({ color: 0x131512 });
  const ember = new THREE.MeshStandardMaterial({ color: 0xa94a25, emissive: 0xfb4916, emissiveIntensity: 0.12 });
  const barbs = featherGrain();
  const plume = new THREE.MeshStandardMaterial({ map: barbs, bumpMap: barbs, bumpScale: 0.5,
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.82 });
  const feather = featherGeometry();
  const rnd = randomSequence(87641);
  const mane = [];
  const shape = (parent, profile, skinMaterial, count = 20, power = 1) =>
    part(parent, loft(profile, count, power), skinMaterial, 0, 0, 0, 1, 1, 1);
  const ellipsoid = (parent, material, x, y, z, sx, sy, sz) =>
    part(parent, sphere, material, x, y, z, sx, sy, sz);

  shape(body, [[-81,108,4,5],[-62,109,20,24],[-40,111,28,35],[-14,105,32,38],
    [13,106,34,33],[33,113,30,29],[51,120,22,23],[72,130,18,19],[83,132,6,9]], skin, 26, 0.85);
  shape(body, [[-69,98,3,8],[-46,95,15,24],[-9,89,21,29],[17,92,20,25],
    [35,101,17,22],[56,110,13,19],[79,123,5,10]], belly);

  const head = group(body, 50, 130, 0);
  shape(head, [[-26,4,7,11],[-15,9,15,17],[-4,11,22,25],[15,9,26,30],[31,7,25,27],
    [48,4,20,23],[63,1,15,19],[77,2,14,16],[86,0,9,13],[90,-2,4,8],[91,-2,0.5,1]], dark, 26, 0.65);
  shape(head, [[-13,26,1,2],[-2,27,7,13],[16,30,9,19],[31,27,7,15],
    [48,20,6,12],[66,14,4,8],[84,12,3,5],[89,9,1,1]], ridge, 16, 0.67);
  const jaw = group(head, 3, -15, 0);
  shape(jaw, [[-5,0,3,4],[4,-5,9,18],[19,-9,13,25],[32,-10,12,24],
    [55,-10,8,18],[73,-8,5,13],[85,-7,3,8],[87,-7,1,2]], belly, 24, 0.62);
  ellipsoid(jaw, mouth, 47, -3.5, 0, 28, 4.6, 16);
  swept(jaw, ember, [[15,-3,0],[31,-2,1],[47,-3,0],[58,-4,-1]], [5.7,6.2,3.5,0.3]);
  const nozzle = group(head, 84, -18, 0);
  const throat = group(body, 44, 112, 0);
  for (const side of [-1, 1]) {
    swept(head, ridge, [[-22,16,side*15],[-8,23,side*23],[10,24,side*27],[25,18,side*28],
      [40,14,side*23],[55,11,side*20]], [1,5.8,6.7,4.7,2.8,0.4], 11);
    swept(head, ash, [[-17,-8,side*17],[3,-6,side*25],[18,-4,side*29],
      [34,-7,side*26],[48,-10,side*19]], [0.4,4.2,5.2,3.6,0.3]);
    ellipsoid(head, black, 23, 11, side * 28, 10.1, 5.5, 3.3).rotation.z = -0.23;
    ellipsoid(head, eye, 24, 11.2, side * 30, 4.5, 3.3, 2.0);
    ellipsoid(head, black, 25, 11.2, side * 31.7, 1.1, 2.85, 0.7).rotation.z = -0.21;
    ellipsoid(head, ivory, 22.8, 12.7, side * 31.6, 0.85, 0.7, 0.55);
    ellipsoid(head, black, 76, 4.4, side * 15.1, 5.8, 2.2, 1.4).rotation.z = -0.24;
    swept(head, dark, [[68,5,side*14],[76,7,side*16],[82,5,side*14]], [0.4,1.9,0.4], 6);
    swept(head, mouth, [[8,-7,side*23],[30,-15,side*26],[54,-15,side*21],
      [73,-13,side*14],[85,-8,side*9]], [0.8,2.6,2.2,1.5,0.15], 7);
    for (let i = 0; i < 10; i++) {
      const x = 23 + i * 6.25;
      const z = side * (24.8 - i * 1.28);
      const gum = -15 + Math.max(0, i - 5) * 1.2;
      const length = i === 1 || i === 5 ? 11.4 : 5.9 + rnd() * 2.8;
      swept(head, ivory, [[x,gum,z],[x+0.4,gum-length*0.49,z],[x-2,gum-length,z*0.98]],
        [2.45,1.55,0.07], 6);
      if (i < 8) swept(jaw, ivory, [[x+1,-3,z*0.91],[x+1.8,0.2,z*0.91],[x-0.1,3.5,z*0.89]], [1.8,1,0.08], 5);
    }
    for (let i = 0; i < 6; i++) {
      const x = 5.2 * i - 19, z = 32 - i * 1.23, y = i * 1.5;
      swept(throat, ridge, [[x-8,y+7,side*(z-1)],[x-5,y-1,side*z],[x+3,y-10,side*(z-4)]], [0.5,3.1,0.5], 7);
      swept(throat, ember, [[x-5,y+4,side*(z+0.7)],[x-2,y-3,side*(z+0.6)],[x+4,y-10,side*(z-3)]],
        [0.24,1.58,0.11], 7);
    }

    const arm = group(body, 40, 97, 17 * side);
    arm.rotation.z = -0.12;
    swept(arm, skin, [[0,0,0],[-5,-12,side*3],[2,-23,side*7],[15,-19,side*7]], [8,6,4.5,3.3]);
    for (const digit of [-2.7, 2.7]) {
      swept(arm, ivory, [[12,-20,side*7+digit],[20,-18,side*7+digit],[23,-21,side*7+digit]], [2.2,1.6,0.1], 5);
    }

    for (const index of [0, 1, 2]) {
      for (let i = 0; i < 9; i++) {
        const x = 36 - 12.2 * i + index * 2;
        const fall = 1 - i / 12;
        const y = 138 + index * 4 - Math.max(0, i - 2) * 1.2;
        const tuft = part(body, feather, plume, x, y, side * (24 - index * 8),
          32 + fall * 14 + rnd() * 11, 34 + index * 14 + fall * 9, 12 + rnd() * 9);
        const pitch = -0.11 - rnd() * 0.12 - index * 0.14;
        tuft.rotation.set(side * (0.56 - index * 0.15), side * (0.36 - index * 0.11), pitch);
        mane.push({ tuft, pitch, index, offset: i * 0.69 + side * 0.84 });
      }
    }
    for (const i of [0, 1, 2]) {
      const tuft = part(head, feather, plume, 8 - 7 * i, 24 - i * 2, side * (15 + 2 * i),
        43 - i * 5, 56 - i * 11, 13 - i);
      const pitch = -0.43 + i * 0.06;
      tuft.rotation.set(side * 0.29, side * 0.34, pitch);
      mane.push({ tuft, pitch, index: 2 - i, offset: 1.4 + i * 0.5 });
    }
  }

  const legs = [-1, 1].map((side) => {
    const z = side * 26;
    const thigh = group(body, HIP.x, HIP.y, z);
    ellipsoid(thigh, skin, -3, -15, side * 2, 22, 32, 15);
    swept(thigh, skin, [[0,-5,0],[2,-26,0],[1,-41,0],[0,-THIGH,0]], [19,17,12,10], 12);
    const shin = group(body);
    swept(shin, dark, [[0,0,0],[-1,-19,0],[0,-35,0],[0,-SHIN,0]], [10,8,6.4,6.3], 12);
    const foot = group(body);
    swept(foot, dark, [[0,7,0],[0,-1,0],[7,-9,0],[16,-10,0]], [6.5,8,10,9], 10);
    for (const toe of [-8, 0, 8]) {
      swept(foot, ash, [[7,-10,toe*0.58],[17,-11,toe],[25-Math.abs(toe)*0.32,-12,toe*1.13]], [4,3.8,2.7], 7);
      swept(foot, ivory, [[22-Math.abs(toe)*0.32,-10,toe*1.12],[29-Math.abs(toe)*0.48,-11,toe*1.17],
        [31-Math.abs(toe)*0.56,-15,toe*1.2]], [3.3,2.2,0.1], 7);
    }
    swept(thigh, ridge, [[-6,-4,side*12],[-10,-14,side*17],[-7,-25,side*15],[-3,-35,side*11]],
      [0.4,5.3,4.8,0.4]);
    swept(shin, ash, [[6,-3,side*2],[7,-19,side*3],[5,-36,side*4],[3,-46,side*2]], [1,4.6,3.2,0.3]);
    return { thigh, shin, foot, z };
  });

  const tail = [];
  const radii = [19, 16, 12, 8.2, 5.2, 2.8, 0.5];
  const spans = [34, 35, 33, 30, 27, 23];
  let parent = body, x = -63, y = 111;
  for (const [i, span] of spans.entries()) {
    const joint = group(parent, x, y, 0);
    const rise = i < 4 ? -1.5 - i * 1.8 : -5 + i * 2;
    swept(joint, i < 2 ? skin : dark, [[4,0,0],[-span*0.5,rise*0.46,0],[-span-2,rise,0]],
      [radii[i], (radii[i] + radii[i+1]) * 0.5, radii[i+1]], 12);
    if (i < 4) {
      for (const side of [-1, 1]) {
        part(joint, feather, plume, -7, radii[i] * 0.78, side * radii[i] * 0.37,
          span * 1.41, 54 - i * 8, 13 - i * 2).rotation.set(side * 0.39, side * 0.19, -0.31);
      }
    }
    tail.push(joint);
    parent = joint;
    x = -span;
    y = rise;
  }
  root.visible = false;
  return { root, body, head, jaw, throat, eye, ember, legs, tail, mane, nozzle };
}

function poseLeg(leg, ankleX, ankleY) {
  const dx = ankleX - HIP.x, dy = ankleY - HIP.y;
  const distance = Math.min(THIGH + SHIN - 0.1, Math.hypot(dx, dy));
  const turn = Math.atan2(dx, -dy);
  const upper = turn + Math.acos((THIGH**2 + distance**2 - SHIN**2) / (2 * THIGH * distance));
  const kneeX = HIP.x + Math.sin(upper) * THIGH, kneeY = HIP.y - Math.cos(upper) * THIGH;
  leg.thigh.rotation.z = upper;
  leg.shin.position.set(kneeX, kneeY, leg.z);
  leg.shin.rotation.z = Math.atan2(ankleX - kneeX, kneeY - ankleY);
  leg.foot.position.set(ankleX, ankleY, leg.z);
}

export function poseEmberjaw(model, beast, time, dt) {
  const { root, body, head, jaw, throat, eye, ember, legs, tail, mane } = model;
  const { phase } = beast;
  const down = phase === "down", fire = phase === "fire";
  const heating = phase === "fireWindup";
  const loadingBite = phase === "biteWindup";
  const charge = phase === "charge" || phase === "windup";
  const activeRun = phase === "charge" || phase === "flee" || phase === "bite";
  const movement = activeRun || phase === "approach";
  const gait = beast.pace * 0.57;
  const inhale = heating ? THREE.MathUtils.smoothstep(1 - beast.timer / beast.quest.fire.windup, 0, 0.85) : 0;
  const recoil = fire ? THREE.MathUtils.smoothstep(beast.timer / beast.quest.fire.duration, 0.48, 1) : 0;
  const roar = phase === "roar" ? Math.sin(Math.PI * (1 - beast.timer / beast.quest.roarDuration) ** 0.74) : 0;
  const blend = model.actor === beast ? 1 - Math.exp(-dt * 15) : 1;
  model.actor = beast;
  const set = (object, key, value) => { object[key] = THREE.MathUtils.lerp(object[key], value, blend); };
  root.position.set(beast.x, 0, beast.y);
  root.rotation.y = -beast.angle;
  set(body.position, "y", down ? 44 : (movement ? 4.5 * Math.abs(Math.sin(gait)) : 1.7 * Math.sin(time * 3))
    - (charge ? 8 : phase === "stuck" ? 32 : 0));
  set(body.rotation, "x", down ? 1.42 : phase === "stuck" ? -0.53 : movement ? Math.cos(gait) * 0.042 : 0);
  set(body.rotation, "z", charge ? -0.11 : inhale * 0.085 - recoil * 0.07 + roar * 0.15);
  set(head.position, "x", 50 + (phase === "bite" ? 8 : 0) - inhale * 9 + recoil * 4.5);
  set(head.rotation, "z", down ? -0.32 : heating ? 0.07 + 0.24 * inhale : fire ? -0.34 - recoil * 0.16 :
    loadingBite ? -0.24 : phase === "bite" ? -0.46 : charge ? -0.21 : roar * 0.23 + 0.036 * Math.sin(time * 2));
  set(head.rotation, "y", phase === "stuck" ? Math.sin(time * 12) * 0.12 : 0);
  set(jaw.rotation, "z", down ? -0.14 : fire ? -0.69 - recoil * 0.16 : heating ? -0.21 - inhale * 0.18 :
    loadingBite ? -0.39 - (1 - Math.min(1, beast.timer / 0.64)) * 0.37 :
    phase === "bite" ? -0.018 : -0.07 - roar * 0.58 - 0.032 * Math.sin(time * 4));
  throat.scale.set(1, 1 + inhale * 0.16, 1 + inhale * 0.075);
  set(ember, "emissiveIntensity", fire ? 4.7 : heating ? 0.6 + 3.9 * inhale + Math.sin(time * 24) * 0.25 :
    beast.enraged ? 0.57 : 0.08);
  eye.emissiveIntensity = down ? 0.045 : beast.hit > 0 ? 2.2 : beast.enraged ? 1.23 : 0.81;
  for (const { tuft, pitch, index, offset } of mane) {
    const ripple = Math.sin(time * (activeRun ? 16 : 7) - offset) * (activeRun ? 0.072 : 0.033);
    tuft.rotation.z = pitch + ripple - inhale * (0.09 + index * 0.08) + recoil * 0.19 - roar * 0.19;
  }
  for (const [i, leg] of legs.entries()) {
    const stride = gait + i * Math.PI;
    const lift = movement ? Math.max(0, Math.cos(stride)) * (activeRun ? 23 : 12) : 0;
    const reach = movement ? Math.sin(stride) * (activeRun ? 32 : 21) : i * 5 - 2;
    poseLeg(leg, -28 + reach, 15 + lift - (down ? 0 : body.position.y));
    leg.foot.rotation.z = movement ? lift * 0.012 : 0;
  }
  for (const [i, joint] of tail.entries()) {
    joint.rotation.y = Math.sin(time * (activeRun ? 5.5 : 2) - i * 0.52) * (charge ? 0.044 : 0.12);
    joint.rotation.z = Math.sin(time * 2.1 - i * 0.52) * 0.039 + (charge ? 0.037 : 0);
  }
}
