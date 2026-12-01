import * as THREE from "./vendor/three.module.min.js";
import { detailedSurface, group, loft, part, swept } from "./models.js?v=ember11";
import { randomSequence } from "./wilds.js?v=frontier10";

const sphere = new THREE.SphereGeometry(1, 18, 12);
const claw = new THREE.ConeGeometry(1, 1, 7);
const HIP = { x: -26, y: 106 };
const THIGH = 51;
const SHIN = 52;

function featherGeometry() {
  const vertices = [], colors = [], indices = [];
  const soot = new THREE.Color(0x151b20), bronze = new THREE.Color(0xbb8051);
  for (let row = 0; row <= 8; row++) {
    const t = row / 8;
    const width = Math.max(0.008, Math.sin(Math.PI * t ** 0.64) * 0.49);
    for (const side of [-1, 0, 1]) {
      vertices.push(-t, t * (2 - t) * 0.2 + Math.abs(side) * width * 0.14, side * width);
      const band = t > 0.69 ? (row % 2 ? 0.86 : 0.58) : 0.12 + t * 0.32;
      const color = soot.clone().lerp(bronze, band + (side === 0 ? 0.11 : 0));
      colors.push(color.r, color.g, color.b);
    }
    if (row === 8) continue;
    for (let side = 0; side < 2; side++) {
      const i = row * 3 + side;
      indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildEmberjaw(scene, details) {
  const root = group(scene);
  const body = group(root);
  const skin = detailedSurface(0xa6b09b, details.hide, null, 0.86, 1.4);
  const dark = detailedSurface(0x768782, details.hide, null, 0.84, 1.05);
  const belly = detailedSurface(0xc6ae85, details.hide, null, 0.90, 0.91);
  const ash = detailedSurface(0x9ba9a9, details.shale, null, 0.87, 1.1);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xcab89a, roughness: 0.73 });
  const mouth = new THREE.MeshStandardMaterial({ color: 0x42211e, roughness: 0.88 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffba53, emissive: 0xd57a17, emissiveIntensity: 0.75 });
  const black = new THREE.MeshBasicMaterial({ color: 0x131512 });
  const ember = new THREE.MeshStandardMaterial({ color: 0xa94a25, emissive: 0xfb4916, emissiveIntensity: 0.12 });
  const plume = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  const feather = featherGeometry();
  const rnd = randomSequence(87641);
  const shape = (parent, profile, skinMaterial, count = 20, power = 1) =>
    part(parent, loft(profile, count, power), skinMaterial, 0, 0, 0, 1, 1, 1);
  const ellipsoid = (parent, material, x, y, z, sx, sy, sz) =>
    part(parent, sphere, material, x, y, z, sx, sy, sz);

  shape(body, [[-81,108,3,4],[-62,109,19,23],[-38,110,28,35],[-7,106,32,38],
    [24,108,25,32],[47,117,23,25],[70,127,19,20],[79,130,6,8]], skin, 24, 0.86);
  shape(body, [[-69,98,3,8],[-46,97,14,26],[-11,93,20,31],[20,96,17,28],
    [42,103,13,23],[63,111,12,19],[77,117,5,10]], belly);

  const head = group(body, 52, 126, 0);
  shape(head, [[-20,-1,13,15],[-7,5,19,22],[12,4,26,27],[30,5,25,29],
    [44,7,20,26],[62,3,16,21],[76,-1,12,17],[82,-3,6,12],[85,-4,1,2]], dark, 24, 0.62);
  const jaw = group(head, 5, -14, 0);
  shape(jaw, [[-4,-1,4,5],[7,-7,9,21],[23,-10,12,26],[43,-10,10,23],
    [62,-9,7,17],[76,-7,4,12],[81,-6,1,1]], belly, 22, 0.69);
  ellipsoid(jaw, mouth, 47, -3.5, 0, 28, 4.6, 16);
  ellipsoid(jaw, ember, 35, -1.9, 0, 15, 2.9, 9);
  const throat = group(body, 47, 111, 0);
  for (const side of [-1, 1]) {
    ellipsoid(head, ash, 14, 9, side * 19, 27, 14, 7).rotation.z = 0.08;
    ellipsoid(head, dark, 45, 10, side * 19, 28, 12, 6).rotation.z = -0.23;
    ellipsoid(head, ash, 30, 17, side * 23.5, 16, 6.3, 6).rotation.z = -0.22;
    ellipsoid(head, mouth, 29, 8.5, side * 26.7, 9, 5.8, 3.9);
    ellipsoid(head, eye, 31, 9, side * 29, 4.9, 3.4, 2.15);
    ellipsoid(head, black, 32, 9, side * 30.9, 1.25, 2.9, 0.6);
    ellipsoid(head, black, 72, 1.6, side * 16, 4.3, 2.3, 1.5).rotation.z = -0.2;
    swept(head, mouth, [[12,-5,side*20],[30,-12,side*27],[53,-14,side*21],[77,-12,side*12]], [1,2.2,1.9,0.5], 6);
    for (let i = 0; i < 9; i++) {
      const x = 28 + i * 5.8;
      const z = side * (24.5 - i * 1.32);
      const length = i === 1 || i === 3 ? 8.8 : 4.8 + rnd() * 2.4;
      const tooth = part(head, claw, ivory, x, -12.5 - length * 0.27, z, 1.65, length, 1.35);
      tooth.rotation.z = Math.PI - 0.25;
      if (i < 7) part(jaw, claw, ivory, x + 1.8, -2.7, z * 0.94, 1.3, 4.7, 1.2).rotation.z = 0.13;
    }
    for (let i = 0; i < 4; i++) {
      ellipsoid(throat, ember, 4 * i - 11, -1.8 + i * 1.5, side * (21 - i * 0.87), 4.8, 3.6, 1.5).rotation.z = 0.65;
    }

    const arm = group(body, 40, 97, 17 * side);
    arm.rotation.z = -0.12;
    swept(arm, skin, [[0,0,0],[-5,-12,side*3],[2,-23,side*7],[15,-19,side*7]], [8,6,4.5,3.3]);
    for (const digit of [-2.7, 2.7]) {
      swept(arm, ivory, [[12,-20,side*7+digit],[20,-18,side*7+digit],[23,-21,side*7+digit]], [2.2,1.6,0.1], 5);
    }

    for (let i = 0; i < 13; i++) {
      const x = 52 - i * 9.4;
      const arch = Math.sin((i + 2) / 17 * Math.PI);
      const tuft = part(body, feather, plume, x, 130 + arch * 7 - i * 0.23,
        side * (11 + arch * 12), 26 + rnd() * 13, 62 + rnd() * 50, 12 + rnd() * 8);
      tuft.rotation.set(side * 0.42, side * 0.2, -0.26 - rnd() * 0.24);
    }
    for (let i = 0; i < 8; i++) {
      const tuft = part(body, feather, plume, 55 - i * 13, 145 - i * 0.42, side * 6,
        32 + rnd() * 12, 115 + rnd() * 45, 13 + rnd() * 5);
      tuft.rotation.set(-side * 0.23, side * 0.18, -0.43 - rnd() * 0.24);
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
  return { root, body, head, jaw, throat, eye, ember, legs, tail };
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

export function poseEmberjaw(model, beast, time) {
  const { root, body, head, jaw, throat, eye, ember, legs, tail } = model;
  const { phase } = beast;
  const down = phase === "down", fire = phase === "fire";
  const heating = phase === "fireWindup";
  const bite = phase === "bite" || phase === "biteWindup";
  const charge = phase === "charge" || phase === "windup";
  const activeRun = phase === "charge" || phase === "flee" || phase === "bite";
  const movement = activeRun || phase === "approach";
  const gait = beast.pace * 0.57;
  root.position.set(beast.x, 0, beast.y);
  root.rotation.y = -beast.angle;
  body.position.y = down ? 45 : (movement ? 3 * Math.abs(Math.sin(gait)) : 1.2 * Math.sin(time * 3))
    - (charge ? 8 : phase === "stuck" ? 16 : 0);
  body.rotation.x = down ? 1.42 : phase === "stuck" ? -0.29 : movement ? Math.cos(gait) * 0.032 : 0;
  body.rotation.z = charge ? -0.10 : heating ? 0.08 : 0;
  head.rotation.z = down ? -0.25 : heating ? 0.18 : fire ? -0.34 : bite ? -0.42 : charge ? -0.18 : 0.036 * Math.sin(time * 2);
  head.rotation.y = phase === "stuck" ? Math.sin(time * 12) * 0.08 : 0;
  jaw.rotation.z = down ? -0.14 : fire ? -0.72 : heating ? -0.36 : phase === "biteWindup" ? -0.58 :
    phase === "bite" ? -0.03 : -0.09 - 0.035 * Math.sin(time * 4);
  throat.scale.set(1, heating ? 1.4 : 1, heating ? 1.07 : 1);
  ember.emissiveIntensity = fire ? 3.9 : heating ? 1.6 + Math.sin(time * 24) * 0.55 : beast.enraged ? 0.62 : 0.12;
  eye.emissiveIntensity = down ? 0.06 : beast.hit > 0 ? 2.2 : 0.75;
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
