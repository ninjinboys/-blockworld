import * as THREE from "./vendor/three.module.min.js";

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const sphere = new THREE.SphereGeometry(1, 12, 8);
const rock = new THREE.DodecahedronGeometry(1, 0);
const cone = new THREE.ConeGeometry(1, 1, 7);
const trunk = new THREE.CylinderGeometry(0.65, 1, 1, 7);
const box = new THREE.BoxGeometry(1, 1, 1);
const branch = new THREE.CylinderGeometry(1, 1, 1, 6);
const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });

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

function hunterModel(scene) {
  const root = group(scene);
  const body = group(root);
  const wool = material(0x545044);
  const cloak = material(0x3d7770);
  const edge = material(0x68918a);
  const metal = material(0x8b9f96);
  const leather = material(0x493329);
  const bronze = material(0xa9844e);
  const face = material(0xcb9f72);

  part(body, sphere, wool, 0, 37, 0, 11, 15, 15);
  part(body, box, leather, 0, 29, 0, 21, 5, 27);
  part(body, box, bronze, 11, 29, 0, 4, 6, 7);
  const mantle = part(body, sphere, cloak, -9, 35, 0, 5, 22, 16);
  mantle.rotation.z = -0.2;
  part(body, box, edge, -13, 40, 0, 3, 20, 4);
  part(body, sphere, face, 2, 56, 0, 8.3, 10, 7.8);
  part(body, sphere, cloak, -1, 59, 0, 8.8, 10, 8.5);
  part(body, sphere, metal, 1, 63, 0, 9.4, 5.7, 8.8);
  part(body, box, leather, 9, 56, 0, 2, 4, 8);

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = group(body, 0, 28, side * 7.7);
    part(leg, box, wool, 0, -7, 0, 8, 15, 7);
    part(leg, box, leather, 0, -20, 0, 7, 13, 7);
    part(leg, box, leather, 3, -25, 0, 12, 5, 8);
    legs.push(leg);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = group(body, 0, 45, side * 15);
    part(arm, sphere, metal, 0, 0, 0, 7, 6, 7);
    part(arm, box, wool, 2, -7, 0, 7, 13, 7);
    part(arm, box, leather, 6, -14, 0, 12, 6, 6);
    arms.push(arm);
  }
  const sword = group(arms[1], 10, -14, 0);
  sword.rotation.y = -0.45;
  part(sword, box, leather, 0, 0, 0, 10, 4, 4);
  part(sword, box, bronze, 5, 0, 0, 4, 11, 5);
  const blade = part(sword, box, metal, 23, 0, 0, 33, 4.5, 2.5);
  blade.material = new THREE.MeshStandardMaterial({ color: 0xdbe8d8, roughness: 0.41 });
  part(sword, cone, blade.material, 42, 0, 0, 2.8, 6, 2).rotation.z = -Math.PI / 2;
  const shield = group(arms[0], 8, -10, -4);
  const shieldFace = part(shield, new THREE.CylinderGeometry(12, 10, 3, 6), bronze, 0, 0, 0, 1, 1, 1);
  shieldFace.rotation.x = Math.PI / 2;
  const shieldCenter = part(shield, new THREE.CylinderGeometry(9, 8, 4, 6), cloak, 0, 0, -1, 1, 1, 1);
  shieldCenter.rotation.x = Math.PI / 2;
  part(shield, sphere, metal, 0, 0, -3, 4, 4, 2);
  return { root, body, legs, arms, mantle };
}

function beastModel(scene) {
  const root = group(scene);
  const body = group(root);
  const fur = material(0x665141);
  const mane = material(0x3b3931);
  const bark = material(0x767660);
  const barkLight = material(0x949173);
  const antler = material(0xb1a37c);
  const hoof = material(0x2d2d28);
  const snout = material(0x8a7361);
  const eye = new THREE.MeshStandardMaterial({ color: 0xffb64b, emissive: 0xcb6d10, emissiveIntensity: 0.8 });
  part(body, sphere, fur, -7, 42, 0, 43, 25, 23);
  part(body, sphere, mane, 16, 47, 0, 25, 30, 26);
  part(body, sphere, fur, -32, 40, 0, 25, 22, 21);
  limb(body, mane, [-44, 43, 0], [-63, 32, 2], 3.6);

  for (let i = 0; i < 5; i++) {
    const x = -39 + i * 13;
    part(body, rock, i % 2 ? barkLight : bark, x, 56 + i * 2.5, 0, 15, 13, 20).rotation.y = i * 0.6;
    for (const side of [-1, 1]) {
      part(body, rock, bark, x + 4, 49 + i * 1.6, side * 16, 15, 11, 9).rotation.x = side * -0.35;
    }
  }

  const head = group(body, 25, 52, 0);
  part(head, sphere, mane, 5, 1, 0, 19, 19, 19);
  part(head, sphere, snout, 20, -7, 0, 21, 12, 15);
  part(head, sphere, hoof, 35, -7, 0, 7, 10, 10);
  for (const side of [-1, 1]) {
    part(head, sphere, fur, 1, 12, side * 12, 7, 8, 5).rotation.x = side * 0.52;
    part(head, sphere, eye, 20, 3, side * 12, 3, 2.7, 1.8);
    const horn = [
      [5, 13, side * 12], [0, 29, side * 19], [-11, 44, side * 28],
      [-25, 53, side * 33], [-42, 57, side * 40],
    ];
    for (let i = 1; i < horn.length; i++) limb(head, antler, horn[i - 1], horn[i], 5.2 - i * 0.82);
    limb(head, antler, horn[1], [13, 41, side * 23], 2.5);
    limb(head, antler, horn[2], [-5, 59, side * 33], 2.8);
    limb(head, antler, horn[3], [-25, 71, side * 41], 2.3);
  }

  const legs = [];
  for (const x of [-30, 23]) {
    for (const side of [-1, 1]) {
      const leg = group(body, x, 34, side * 15);
      part(leg, sphere, fur, -2, -4, 0, 9, 14, 7);
      limb(leg, mane, [-3, -10, 0], [1, -27, 0], 4.5);
      part(leg, box, hoof, 3, -30, 0, 12, 8, 10);
      legs.push(leg);
    }
  }
  return { root, body, head, legs, eye };
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function instanceBatch(scene, geometry, items, doubleSide = false) {
  const paint = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  const mesh = new THREE.InstancedMesh(geometry, paint, items.length);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  items.forEach(([x, y, z, sx, sy, sz, color, turn = 0], index) => {
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.rotation.y = turn;
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, tint.set(color));
  });
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

function landscape(scene, terrain, world, grass, trees, inForest, pathY) {
  const random = randomSequence(7393);
  const canvasTexture = new THREE.CanvasTexture(terrain);
  canvasTexture.colorSpace = THREE.SRGBColorSpace;
  canvasTexture.anisotropy = 4;
  const ground = part(scene, new THREE.PlaneGeometry(world.width, world.height), new THREE.MeshLambertMaterial({ map: canvasTexture }), world.width / 2, 0, world.height / 2, 1, 1, 1);
  ground.rotation.x = -Math.PI / 2;
  const outskirts = part(scene, new THREE.PlaneGeometry(7800, 7800), new THREE.MeshLambertMaterial({ color: 0x67724a }), world.width / 2, -0.35, world.height / 2, 1, 1, 1);
  outskirts.rotation.x = -Math.PI / 2;

  const hills = [];
  for (let i = 0; i < 32; i++) {
    const angle = i / 32 * TAU;
    const distance = 1740 + random() * 630;
    hills.push([world.width / 2 + Math.cos(angle) * distance, -92, world.height / 2 + Math.sin(angle) * distance,
      210 + random() * 240, 180 + random() * 270, 180 + random() * 260, i % 3 ? 0x688575 : 0x829284, angle]);
  }
  instanceBatch(scene, rock, hills);

  const outerTrees = [];
  for (let i = 0; i < 170; i++) {
    const x = -470 + random() * (world.width + 940);
    const y = -520 + random() * (world.height + 1040);
    if (x > -60 && x < world.width + 55 && y > -65 && y < world.height + 55) continue;
    if (x < 360 && random() < 0.58) continue;
    outerTrees.push({ x, y, size: 20 + random() * 43, radius: 15, turn: random() * TAU });
  }
  const bark = [];
  const boughs = [];
  const needles = [0x314b37, 0x3e563b, 0x526045, 0x3d5544, 0x53674b];
  for (const tree of [...trees, ...outerTrees]) {
    const height = tree.size * 2.65 + 25;
    const radius = tree.radius * 0.58;
    bark.push([tree.x, height * 0.3, tree.y, radius, height * 0.6, radius, 0x554b36, tree.turn]);
    for (let i = 0; i < 3; i++) {
      const width = tree.size * (0.85 - i * 0.17);
      boughs.push([tree.x, height * (0.49 + i * 0.21), tree.y, width, height * 0.57, width,
        needles[Math.floor(random() * needles.length)], tree.turn + i * 0.32]);
    }
  }
  instanceBatch(scene, trunk, bark);
  instanceBatch(scene, cone, boughs);

  const rocks = [];
  for (let i = 0; i < 170; i++) {
    const x = random() * world.width;
    const y = random() * world.height;
    if (Math.abs(y - pathY(x)) < 39) continue;
    const size = 2.5 + random() * 7;
    rocks.push([x, size * 0.28, y, size * 1.5, size * 0.8, size, i % 3 ? 0x777f68 : 0x929176, random() * TAU]);
  }
  instanceBatch(scene, rock, rocks);

  const grassGeometry = new THREE.BufferGeometry();
  grassGeometry.setAttribute("position", new THREE.Float32BufferAttribute([
    -1, 0, 0, -0.2, 0, 0, -0.8, 0.73, -0.2,
    -0.4, 0, 0, 0.34, 0, 0, 0.18, 1.0, 0.2,
    0.18, 0, 0.15, 0.78, 0, 0.15, 1.05, 0.66, 0.38,
  ], 3));
  grassGeometry.computeVertexNormals();
  const clumps = [];
  grass.forEach((plant, i) => {
    if (i % 2 !== 0) return;
    const forest = inForest(plant.x, plant.y);
    const color = forest ? (plant.tone > 0.56 ? 0x748753 : 0x536840) : (plant.tone > 0.6 ? 0xb8a86b : 0x889451);
    clumps.push([plant.x, 0.1, plant.y, 2 + plant.height * 0.28, plant.height * 1.25 + 2, 4, color, plant.phase]);
  });
  instanceBatch(scene, grassGeometry, clumps, true);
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb2c2af);
  scene.fog = new THREE.FogExp2(0xb2c2af, 0.00072);
  scene.add(new THREE.HemisphereLight(0xe5eddf, 0x675338, 2.05));
  const sun = new THREE.DirectionalLight(0xffe3b7, 2.2);
  sun.position.set(440, 630, -540);
  scene.add(sun);

  landscape(scene, terrain, world, grass, trees, inForest, pathY);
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

  function resize(view) {
    const nextRatio = Math.min(view.ratio, 1.5);
    if (!view.width || !view.height || (width === view.width && height === view.height && dpr === nextRatio)) return;
    width = view.width;
    height = view.height;
    dpr = nextRatio;
    const aspect = width / height;
    cam.aspect = aspect;
    cam.fov = aspect < 0.8 ? 69 : 58;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    effects.width = Math.round(width * dpr);
    effects.height = Math.round(height * dpr);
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
    resetCamera() { ready = false; },
    render({ player, beast, camera, fieldTime, tracks, particles, floaters, shake, flash, dt }) {
      if (!width || !height) return;
      updateModels(hunter, monster, shade, player, beast, fieldTime);
      updateGround(marks, player, beast, fieldTime, tracks, particles, transform, tint);
      positionCamera(player, camera, shake, dt);
      renderer.render(scene, cam);
      drawOverlay(beast, floaters, fieldTime, flash);
    },
  };
}
