import * as THREE from "./vendor/three.module.min.js";
import { buildWilds, randomSequence } from "./wilds.js?v=wilds4";

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const sphere = new THREE.SphereGeometry(1, 20, 12);
const rock = new THREE.DodecahedronGeometry(1, 1);
const cone = new THREE.ConeGeometry(1, 1, 7);
const box = new THREE.BoxGeometry(1, 1, 1);
const branch = new THREE.CylinderGeometry(0.69, 1, 1, 9);
const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...options });

function group(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function part(parent, geometry, appearance, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(geometry, appearance);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = !appearance.transparent;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function limb(parent, appearance, start, end, radius) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const delta = b.sub(a);
  const length = delta.length();
  const mesh = part(parent, branch, appearance, ...a.addScaledVector(delta, 0.5), radius, length, radius);
  mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  return mesh;
}

function surfaceMap(seed, texture) {
  const bitmap = document.createElement("canvas");
  bitmap.width = bitmap.height = 256;
  const brush = bitmap.getContext("2d");
  const random = randomSequence(seed);
  brush.fillStyle = "#e1e1e1";
  brush.fillRect(0, 0, 256, 256);
  if (texture === "weave") {
    brush.fillStyle = "#17171725";
    for (let y = 1; y < 256; y += 4) brush.fillRect(0, y, 256, 1);
    for (let x = 2; x < 256; x += 4) brush.fillRect(x, 0, 1, 256);
  }
  for (let i = 0; i < 4800; i++) {
    const x = random() * 256;
    const y = random() * 256;
    brush.fillStyle = random() > 0.49 ? "#ffffff51" : "#28282842";
    const length = texture === "fur" ? 3 + random() * 12 : 1 + random() * 3;
    const height = texture === "stone" ? 1 + random() * 2.6 : 0.8;
    brush.fillRect(x, y, length, height);
  }
  const map = new THREE.CanvasTexture(bitmap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 3;
  return map;
}

function capeGeometry(start, end) {
  const points = [];
  const uv = [];
  const faces = [];
  const columns = 12;
  const rows = 7;
  for (let row = 0; row <= rows; row++) {
    const t = start + (end - start) * row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = 2 * col / columns - 1;
      const flare = 12 + t * 8;
      const fold = Math.cos(u * Math.PI * 4.2) * (0.4 + t * 2);
      points.push(-6 - t * 8 + u * u * 4 + fold, -t * 35 + u * u * 2, u * flare);
      uv.push((u + 1) / 2, 1 - t);
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col;
        const b = a + columns + 1;
        faces.push(a, b, a + 1, b, b + 1, a + 1);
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

function forgedShape(outline, thickness, bevel) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: 1, steps: 1 });
}

function hunterModel(scene) {
  const root = group(scene);
  const body = group(root);
  const weave = surfaceMap(201, "weave");
  const grain = surfaceMap(271, "stone");
  const wool = material(0x625a4d, { map: weave, bumpMap: weave, bumpScale: 0.32 });
  const cloak = material(0x375e59, { map: weave, bumpMap: weave, bumpScale: 0.48, side: THREE.DoubleSide });
  const edge = material(0x94a091, { roughness: 0.65, metalness: 0.35 });
  const metal = material(0x687b78, { map: grain, metalness: 0.53, roughness: 0.48 });
  const leather = material(0x654934, { map: grain, bumpMap: grain, bumpScale: 0.48 });
  const bronze = material(0xb69258, { metalness: 0.45, roughness: 0.42, side: THREE.DoubleSide });
  const face = material(0xcb9f72);

  part(body, sphere, wool, 0, 37, 0, 11, 15, 15);
  part(body, box, leather, 0, 29, 0, 21, 5, 27);
  part(body, box, bronze, 11, 29, 0, 4, 6, 7);
  const mantle = group(body, -4, 49, 0);
  mantle.rotation.z = -0.2;
  part(mantle, capeGeometry(0, 1), cloak, 0, 0, 0, 1, 1, 1);
  part(mantle, capeGeometry(0.88, 0.94), bronze, -0.38, 0, 0, 1, 1, 1);
  part(mantle, capeGeometry(0.957, 0.98), edge, -0.45, 0, 0, 1, 1, 1);
  part(body, sphere, cloak, -4, 46, 0, 11, 7, 16);
  const strap = part(body, box, leather, 8, 39, -2, 5, 25, 3.5);
  strap.rotation.x = 0.51;
  for (const side of [-1, 1]) {
    part(body, sphere, leather, -1, 27, side * 13, 5, 6, 3);
    part(body, sphere, bronze, -1, 30, side * 15, 2, 1.4, 1.1);
  }
  part(body, sphere, face, 2, 56, 0, 8.3, 10, 7.8);
  part(body, sphere, cloak, -1, 59, 0, 8.8, 10, 8.5);
  part(body, sphere, metal, 1, 63, 0, 9.6, 6.7, 8.9);
  part(body, sphere, bronze, 1, 64.2, 0, 9.65, 6, 1.25);
  part(body, box, metal, 7.8, 58, 0, 5, 2.6, 11);
  part(body, box, leather, 9.4, 57, 0, 1.7, 1.6, 7.7);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = group(body, 0, 28, side * 7.7);
    part(leg, sphere, wool, 0, -7, 0, 4.6, 9, 4.5);
    part(leg, sphere, leather, 0, -20, 0, 4.5, 7.3, 4.1);
    part(leg, sphere, leather, 3, -25, 0, 7, 3.3, 4.4);
    part(leg, sphere, edge, 3.2, -12.5, 0, 3.5, 3.8, 3.6);
    legs.push(leg);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = group(body, 0, 45, side * 15);
    part(arm, sphere, metal, -1, 1, side * 0.8, 8.8, 5.3, 7);
    part(arm, sphere, edge, 0.1, -1.6, side * 2, 7.6, 3.9, 5.6);
    part(arm, sphere, wool, 2, -7, 0, 4.4, 7, 4.4);
    part(arm, sphere, leather, 6, -14, 0, 6.6, 4.0, 3.8);
    part(arm, sphere, bronze, -3, 0, side * 6.2, 1.35, 1.35, 1.35);
    arms.push(arm);
  }
  const sword = group(arms[1], 10, -14, 0);
  sword.rotation.y = -0.45;
  part(sword, box, leather, 0, 0, 0, 10, 4, 4);
  part(sword, box, bronze, 5, 0, 0, 4, 11, 5);
  part(sword, sphere, bronze, -6, 0, 0, 2.8, 3, 2.8);
  const steel = material(0xd3dbd1, { metalness: 0.62, roughness: 0.32 });
  const cuttingEdge = forgedShape([[7, -3.6], [33, -3.6], [48, 0], [33, 3.6], [7, 3.6]], 1.35, 0.65);
  part(sword, cuttingEdge, steel, 0, 0, -0.7, 1, 1, 1);
  part(sword, box, metal, 24, 0, 1, 29, 0.9, 0.6);
  const shield = group(arms[0], 8, -10, -4);
  const kite = forgedShape([[-12, 6], [-8, 11], [0, 13], [8, 11], [12, 6], [9, -6], [0, -15], [-9, -6]], 1.6, 0.7);
  part(shield, kite, bronze, 0, 0, -1.5, 1, 1, 1);
  part(shield, kite, cloak, 0, 0, -2.5, 0.79, 0.84, 0.5);
  part(shield, sphere, metal, 0, 1, -3.4, 4.3, 4.8, 2);
  for (const [x, y] of [[-9, 7], [9, 7], [-7, -6], [7, -6], [0, -12]]) {
    part(shield, sphere, edge, x, y, -2.1, 1.2, 1.2, 1.2);
  }
  return { root, body, legs, arms, mantle };
}

function beastModel(scene) {
  const root = group(scene);
  const body = group(root);
  const pelt = surfaceMap(406, "fur");
  const grain = surfaceMap(520, "stone");
  const fur = material(0x84634b, { map: pelt, bumpMap: pelt, bumpScale: 1.05 });
  const mane = material(0x484033, { map: pelt, bumpMap: pelt, bumpScale: 1 });
  const furEdge = material(0x665341, { map: pelt, bumpMap: pelt, bumpScale: 0.78 });
  const bark = material(0x696956, { map: grain, bumpMap: grain, bumpScale: 1.35, flatShading: true });
  const barkLight = material(0x898671, { map: grain, bumpMap: grain, bumpScale: 1.15, flatShading: true });
  const antler = material(0xb9a075, { map: grain, bumpMap: grain, bumpScale: 0.65 });
  const hornTip = material(0xe0cba1, { roughness: 0.73 });
  const hoof = material(0x2d2d28);
  const snout = material(0xa0836b, { map: pelt, bumpMap: pelt, bumpScale: 0.38 });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffb64b, emissive: 0xcb6d10, emissiveIntensity: 0.8 });
  part(body, sphere, fur, -9, 42, 0, 47, 25, 23);
  part(body, sphere, mane, 13, 48, 0, 29, 31, 25);
  part(body, sphere, fur, -32, 40, 0, 25, 22, 21);
  limb(body, mane, [-46, 43, 0], [-66, 32, 2], 4);
  part(body, sphere, furEdge, -63, 33, 2, 8, 5, 4.5).rotation.z = 0.35;

  for (let i = 0; i < 6; i++) {
    const x = -44 + i * 12.5;
    part(body, rock, i % 2 ? barkLight : bark, x, 57 + i * 2.8, 0, 15, 10 + i, 19 + i * 0.6).rotation.z = -0.28;
    part(body, rock, barkLight, x + 2, 66 + i * 3.45, 0, 9.4, 5.9, 10.3).rotation.y = i * 0.84;
    for (const side of [-1, 1]) {
      const plate = part(body, rock, bark, x + 4, 51 + i * 1.55, side * 17.8, 14, 10.5, 8.9);
      plate.rotation.set(side * -0.57, side * (i % 2 ? 0.23 : 0.48), -0.21);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const tuft = part(body, cone, i % 2 ? furEdge : mane, 15 - i * 7.9, 37 + i * 1.7, side * (21 - i * 0.6), 6.4, 24 - i * 2, 6);
      tuft.rotation.set(side * 0.39, 0, Math.PI + 0.4);
    }
  }

  const head = group(body, 25, 52, 0);
  part(head, sphere, mane, 2, 2, 0, 19, 21, 16);
  part(head, sphere, furEdge, 11, 2.2, 0, 22, 16, 14).rotation.z = -0.38;
  part(head, sphere, snout, 27, -8, 0, 16, 10, 11);
  part(head, sphere, mane, 25, -13, 0, 17, 5.8, 9.5);
  part(head, sphere, hoof, 39, -7.5, 0, 5.2, 6.8, 9.1);
  part(head, rock, barkLight, 8, 14, 0, 10.2, 5.9, 12.4).rotation.z = -0.24;
  for (const side of [-1, 1]) {
    part(head, sphere, fur, -3, 13, side * 15, 5.9, 10.1, 3.1).rotation.x = side * 1.07;
    part(head, sphere, snout, -1.8, 15, side * 18.6, 2.6, 6.3, 2.2).rotation.x = side * 0.98;
    part(head, sphere, hoof, 21, 2.8, side * 12.2, 4.8, 3.9, 2.9);
    part(head, sphere, eye, 21.8, 2.4, side * 14.3, 2.7, 2, 1.6);
    part(head, rock, bark, 20, 7.1, side * 12.1, 9.5, 4.4, 4.1).rotation.z = -0.36;
    const horn = [
      [5, 13, side * 11], [2, 30, side * 18], [-8, 45, side * 31],
      [-26, 56, side * 41], [-44, 65, side * 47],
    ];
    for (let i = 1; i < horn.length; i++) {
      const radius = 6.2 - i * 1.06;
      limb(head, antler, horn[i - 1], horn[i], radius);
      part(head, sphere, antler, ...horn[i], radius * 0.8, radius * 0.8, radius * 0.8);
    }
    limb(head, hornTip, horn[1], [12, 48, side * 24], 2.7);
    limb(head, antler, horn[2], [-9, 62, side * 32], 3.2);
    limb(head, hornTip, [-9, 62, side * 32], [-16, 78, side * 35], 2.1);
    limb(head, hornTip, horn[3], [-26, 76, side * 44], 2.35);
    limb(head, hornTip, horn[4], [-58, 73, side * 48], 1.65);
  }

  const legs = [];
  for (const x of [-30, 23]) {
    for (const side of [-1, 1]) {
      const leg = group(body, x, 34, side * 15);
      part(leg, sphere, fur, -2, -4, 0, 10, 15, 7.5);
      const knee = x < 0 ? -6 : 3;
      limb(leg, mane, [-4, -8, 0], [knee, -19, 0], 6);
      limb(leg, furEdge, [knee, -18, 0], [2, -29, 0], 4.2);
      part(leg, rock, hoof, 4, -30, -2.5, 6, 4.3, 3.4);
      part(leg, rock, hoof, 4, -30, 2.5, 6, 4.3, 3.4);
      legs.push(leg);
    }
  }
  return { root, body, head, legs, eye };
}

function shadows(scene) {
  const bitmap = document.createElement("canvas");
  bitmap.width = bitmap.height = 64;
  const ctx = bitmap.getContext("2d");
  const falloff = ctx.createRadialGradient(32, 32, 5, 32, 32, 31);
  falloff.addColorStop(0, "#141810b0");
  falloff.addColorStop(1, "#14181000");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(bitmap);
  const shade = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return {
    hunter: part(scene, plane, shade, 0, 0.18, 0, 56, 1, 43),
    beast: part(scene, plane, shade, 0, 0.2, 0, 140, 1, 83),
  };
}

function groundEffects(scene) {
  const warning = group(scene);
  const warningMaterial = new THREE.MeshBasicMaterial({ color: 0xe49850, transparent: true, opacity: 0.36, depthWrite: false });
  part(warning, new THREE.PlaneGeometry(330, 75).rotateX(-Math.PI / 2), warningMaterial, 185, 0.56, 0, 1, 1, 1);
  const arrow = new THREE.Shape();
  arrow.moveTo(-24, -14);
  arrow.lineTo(8, -14);
  arrow.lineTo(8, -25);
  arrow.lineTo(32, 0);
  arrow.lineTo(8, 25);
  arrow.lineTo(8, 14);
  arrow.lineTo(-24, 14);
  arrow.closePath();
  const chevron = new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2);
  for (let x = 105; x <= 315; x += 70) {
    part(warning, chevron, warningMaterial, x, 0.65, 0, 0.66, 1, 0.66);
  }
  const sweep = part(scene, new THREE.CircleGeometry(113, 34, -1.77, 3.54).rotateX(-Math.PI / 2), warningMaterial, 0, 0.55, 0, 1, 1, 1);
  const slash = part(scene, new THREE.RingGeometry(41, 67, 26, 1, -1.04, 2.08).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffdb90, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, 26, 0, 1, 1, 1);
  const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x56402a, transparent: true, opacity: 0.76, depthWrite: false }), 256);
  prints.count = 0;
  prints.frustumCulled = false;
  scene.add(prints);
  const sparks = new THREE.InstancedMesh(rock, new THREE.MeshBasicMaterial({ color: 0xffffff }), 100);
  sparks.frustumCulled = false;
  sparks.count = 0;
  scene.add(sparks);
  return { warning, warningMaterial, sweep, slash, prints, sparks };
}

function updateModels(hunter, monster, shade, player, beast, time) {
  hunter.root.position.set(player.x, 0, player.y);
  hunter.root.rotation.y = -player.angle;
  hunter.body.position.y = player.moving ? Math.abs(Math.sin(time * 13)) * 2.4 : Math.sin(time * 2.8) * 0.4;
  hunter.body.rotation.z = player.dodge > 0 ? -(1 - player.dodge / 0.32) * TAU : player.health === 0 ? 1.3 : 0;
  if (player.dodge > 0) hunter.body.position.y = 22;
  hunter.mantle.rotation.z = player.moving ? -0.34 - Math.sin(time * 12) * 0.12 : -0.22;
  hunter.root.visible = !(player.hurt > 0.35 && !player.guard && Math.sin(player.hurt * 47) > 0.5);
  hunter.legs.forEach((leg, index) => {
    leg.rotation.z = player.moving ? Math.sin(time * 13 + index * Math.PI) * 0.58 : 0;
  });
  hunter.arms[0].rotation.z = player.guard ? 0.86 : 0.08;
  hunter.arms[0].rotation.y = player.guard ? -0.73 : 0;
  hunter.arms[1].rotation.z = player.attack > 0 ? 0.71 : player.moving ? Math.sin(time * 13) * 0.2 : 0.04;
  hunter.arms[1].rotation.y = player.attack > 0 ? -1.56 + (1 - player.attack / 0.36) * 2.98 : -0.08;

  const stopped = ["idle", "windup", "sweepWindup", "recover", "stuck", "down"].includes(beast.phase);
  const down = beast.phase === "down";
  const braced = beast.phase === "windup" || beast.phase === "charge";
  monster.root.position.set(beast.x, 0, beast.y);
  monster.root.rotation.y = -beast.angle;
  monster.body.rotation.x = down ? 1.18 : 0;
  monster.body.position.y = down ? -4 : Math.sin(time * 3) * 1.4 + (stopped ? 0 : Math.abs(Math.sin(beast.pace)) * 4);
  monster.head.rotation.z = braced ? -0.23 : beast.phase === "stuck" ? -0.11 : Math.sin(time * 2.7) * 0.045;
  monster.head.rotation.y = beast.phase === "stuck" ? Math.sin(time * 15) * 0.08 : 0;
  monster.eye.emissiveIntensity = beast.hit > 0 ? 2.6 : braced ? 1.95 : down ? 0.1 : 0.8;
  monster.legs.forEach((leg, index) => {
    leg.rotation.z = stopped ? 0 : Math.sin(beast.pace + index * Math.PI / 2) * (braced ? 0.6 : 0.36);
  });
  shade.hunter.position.set(player.x, 0.18, player.y);
  shade.hunter.rotation.y = -player.angle;
  shade.beast.position.set(beast.x, 0.2, beast.y);
  shade.beast.rotation.y = -beast.angle;
}

function updateGround(marks, player, beast, fieldTime, tracks, particles, object, tint) {
  marks.warning.visible = beast.phase === "windup";
  marks.sweep.visible = beast.phase === "sweepWindup";
  marks.warningMaterial.opacity = 0.32 + Math.sin(fieldTime * 19) * 0.095;
  marks.warning.position.set(beast.x, 0, beast.y);
  marks.warning.rotation.y = -beast.angle;
  marks.sweep.position.set(beast.x, 0.55, beast.y);
  marks.sweep.rotation.y = -beast.angle;
  marks.slash.visible = player.attack > 0.07 && player.attack < 0.27;
  marks.slash.position.set(player.x, 30, player.y);
  marks.slash.rotation.y = -player.angle;
  marks.slash.material.opacity = Math.min(player.attack * 2.25, 0.52);

  let count = 0;
  for (const track of tracks.slice(-128)) {
    const sideX = -Math.sin(track.angle);
    const sideZ = Math.cos(track.angle);
    for (const split of [-3.7, 3.7]) {
      const side = track.side * 12 + split;
      object.position.set(track.x + sideX * side, 0.48, track.y + sideZ * side);
      object.rotation.y = -track.angle;
      object.scale.set(7, 1, 2.8);
      object.updateMatrix();
      marks.prints.setMatrixAt(count++, object.matrix);
    }
  }
  marks.prints.count = count;
  if (count) marks.prints.instanceMatrix.needsUpdate = true;

  count = 0;
  for (const spark of particles.slice(-100)) {
    if (spark.time <= 0) continue;
    const life = spark.time / spark.max;
    object.position.set(spark.x, 5 + Math.sin(life * Math.PI) * 30, spark.y);
    object.scale.setScalar(spark.size * (0.65 + life * 0.42));
    object.rotation.y = fieldTime + count;
    object.updateMatrix();
    marks.sparks.setMatrixAt(count, object.matrix);
    marks.sparks.setColorAt(count++, tint.set(spark.color));
  }
  marks.sparks.count = count;
  if (count) {
    marks.sparks.instanceMatrix.needsUpdate = true;
    marks.sparks.instanceColor.needsUpdate = true;
  }
}

export function createHuntScene({ canvas, effects, terrain, world, grass, trees, inForest, pathY }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const wilds = buildWilds(scene, terrain, world, grass, trees, inForest, pathY);
  const shade = shadows(scene);
  const hunter = hunterModel(scene);
  const monster = beastModel(scene);
  const marks = groundEffects(scene);

  const cam = new THREE.PerspectiveCamera(62, 1, 3, 4200);
  const lookAt = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const transform = new THREE.Object3D();
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  const overlay = effects.getContext("2d");
  let ready = false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let shadowTime = 0.06;
  let renderScale = 1;
  let previousFrame = 0;
  let slowFrames = 0;

  function resize(view) {
    const nextRatio = Math.min(view.ratio, view.width < 920 ? 1.3 : 1.5);
    if (!view.width || !view.height || (width === view.width && height === view.height && dpr === nextRatio)) return;
    width = view.width;
    height = view.height;
    dpr = nextRatio;
    const aspect = width / height;
    cam.aspect = aspect;
    cam.fov = aspect < 0.8 ? 69 : 58;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(dpr * renderScale);
    renderer.setSize(width, height, false);
    effects.width = Math.round(width * dpr);
    effects.height = Math.round(height * dpr);
  }

  function adjustResolution() {
    const now = performance.now();
    const interval = now - previousFrame;
    previousFrame = now;
    if (interval > 65 && interval < 4000) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames < 6 || renderScale <= 0.7) return;
    renderScale = Math.max(0.67, renderScale * 0.8);
    slowFrames = 0;
    renderer.setPixelRatio(dpr * renderScale);
  }

  function positionCamera(player, camera, shake, dt) {
    const cos = Math.cos(camera.yaw);
    const sin = Math.sin(camera.yaw);
    const boom = cam.aspect < 0.8 ? 267 : 236;
    let behind = Math.cos(camera.pitch) * boom;
    for (const tree of trees) {
      const x = player.x - tree.x;
      const z = player.y - tree.y;
      const along = x * cos + z * sin;
      const across = Math.abs(z * cos - x * sin);
      if (along > 24 && along < behind && across < tree.radius + 22) {
        behind = Math.min(behind, along - 19);
      }
    }
    const rise = Math.sin(camera.pitch) * boom;
    const side = cam.aspect < 0.8 ? 15 : 34;
    const jolt = shake * Math.sin(performance.now() * 0.072) * 9;
    cameraTarget.set(player.x - cos * behind - sin * side, 43 + rise + jolt, player.y - sin * behind + cos * side);
    const lead = cam.aspect < 0.8 ? 69 : 92;
    lookAt.set(player.x + cos * lead, 35, player.y + sin * lead);
    if (ready) cam.position.lerp(cameraTarget, 1 - Math.exp(-Math.max(dt, 0.01) * 17));
    else cam.position.copy(cameraTarget);
    cam.lookAt(lookAt);
    ready = true;
  }

  function project(x, y, z) {
    point.set(x, y, z).project(cam);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, visible: point.z < 1 };
  }

  function drawOverlay(beast, floaters, fieldTime, flash) {
    overlay.setTransform(dpr, 0, 0, dpr, 0, 0);
    overlay.clearRect(0, 0, width, height);
    if (flash > 0) {
      overlay.fillStyle = "rgba(167,53,30," + flash * 0.53 + ")";
      overlay.fillRect(0, 0, width, height);
    }
    if (!beast.seen || beast.phase === "flee") {
      const projected = project(beast.x, 126, beast.y);
      if (projected.visible) {
        const x = Math.max(22, Math.min(width - 22, projected.x));
        const top = Math.min(width <= 620 ? 144 : 119, height * 0.4);
        const bottom = height - Math.min(125, height * 0.27);
        const y = Math.max(top, Math.min(bottom, projected.y)) + Math.sin(fieldTime * 3.7) * 4;
        overlay.save();
        overlay.translate(x, y);
        overlay.rotate(Math.PI / 4);
        overlay.fillStyle = "#372e1c";
        overlay.strokeStyle = "#f0cf87";
        overlay.lineWidth = 2;
        overlay.fillRect(-8, -8, 16, 16);
        overlay.strokeRect(-8, -8, 16, 16);
        overlay.fillStyle = "#ffe4aa";
        overlay.fillRect(-3, -3, 6, 6);
        overlay.restore();
      }
    }
    for (const label of floaters) {
      const pos = project(label.x, 85 + (0.8 - label.time) * 55, label.y);
      if (!pos.visible) continue;
      overlay.globalAlpha = Math.min(1, label.time * 3);
      overlay.font = "bold 18px sans-serif";
      overlay.textAlign = "center";
      overlay.strokeStyle = "#291f18";
      overlay.fillStyle = label.color;
      overlay.lineWidth = 3;
      overlay.strokeText(label.text, pos.x, pos.y);
      overlay.fillText(label.text, pos.x, pos.y);
    }
    overlay.globalAlpha = 1;
  }

  return {
    resize,
    resetCamera() {
      ready = false;
      shadowTime = 0.06;
    },
    render({ player, beast, camera, fieldTime, tracks, particles, floaters, shake, flash, dt }) {
      if (!width || !height) return;
      adjustResolution();
      updateModels(hunter, monster, shade, player, beast, fieldTime);
      updateGround(marks, player, beast, fieldTime, tracks, particles, transform, tint);
      positionCamera(player, camera, shake, dt);
      wilds.update(cam, player, beast, fieldTime);
      shadowTime += dt;
      if (shadowTime >= 0.05) {
        renderer.shadowMap.needsUpdate = true;
        shadowTime = 0;
      }
      renderer.render(scene, cam);
      drawOverlay(beast, floaters, fieldTime, flash);
    },
  };
}
