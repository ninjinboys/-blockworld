import * as THREE from "./vendor/three.module.min.js";
import { buildWilds } from "./wilds.js?v=contours2";
import { buildBeast, buildHunter, group, loadBeastTextures, part } from "./models.js?v=hide16";
import { buildEmberjaw, poseEmberjaw } from "./emberjaw.js?v=wildlife1";
import { buildScarlet } from "./scarlet-wyvern.js?v=scarlet-hunt1";

const TAU = Math.PI * 2;
const rock = new THREE.DodecahedronGeometry(1, 1);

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
  const plane = new THREE.PlaneGeometry(1, 1, 10, 7).rotateX(-Math.PI / 2);
  return {
    hunter: part(scene, plane, shade, 0, 0.18, 0, 56, 1, 43),
    beast: (parent) => part(parent, plane.clone(), shade, 0, 0.2, 0, 267, 1, 141),
  };
}

function buildCamp(scene, camp) {
  const root = group(scene, camp.board.x, 0, camp.board.y);
  root.rotation.y = -Math.PI / 2;
  const wood = new THREE.MeshStandardMaterial({ color: 0x63442d, roughness: 0.97 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0xc9b38a, roughness: 0.96, side: THREE.DoubleSide });
  const box = new THREE.BoxGeometry(1,1,1);
  for (const x of [-27,27]) part(root, box, wood, x, 29, 0, 7, 58, 7);
  part(root, box, wood, 0, 47, 0, 65, 35, 5);

  const paper = document.createElement("canvas");
  paper.width = 320;
  paper.height = 160;
  const ink = paper.getContext("2d");
  ink.fillStyle = "#cfbc8c";
  ink.fillRect(0,0,320,160);
  ink.strokeStyle = "#765734";
  ink.lineWidth = 5;
  ink.strokeRect(12,12,296,136);
  ink.fillStyle = "#373021";
  ink.textAlign = "center";
  ink.font = "bold 46px 'Noto Sans JP', sans-serif";
  ink.fillText("狩猟依頼",160,105);
  const sign = new THREE.CanvasTexture(paper);
  sign.colorSpace = THREE.SRGBColorSpace;
  part(root, new THREE.PlaneGeometry(53,26), new THREE.MeshStandardMaterial({ map: sign, roughness: 1 }), 0, 47, 2.65, 1,1,1);

  const tent = group(root, -95, 0, -27);
  for (const side of [-1,1]) {
    const panel = part(tent, new THREE.PlaneGeometry(54,76), canvas, side*17, 20, 0, 1,1,1);
    panel.rotation.x = -Math.PI/2;
    panel.rotateY(side*0.88);
  }
  part(tent, box, wood, 0, 20, 35, 3,40,3);
  part(tent, box, wood, 0, 20, -35, 3,40,3);
  part(root, box, wood, 50, 7, -12, 19,14,18);
  part(root, box, wood, 56, 1.8, -9, 21,3.6,20);
  return root;
}

function beastEffects(scene, fire) {
  const warning = group(scene);
  const warningMaterial = new THREE.MeshBasicMaterial({ color: 0xe49850, transparent: true, opacity: 0.36, depthWrite: false });
  part(warning, new THREE.PlaneGeometry(360, 116, 14, 5).rotateX(-Math.PI / 2), warningMaterial, 264, 0.56, 0, 1, 1, 1);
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
  for (let x = 151; x <= 420; x += 72) {
    part(warning, chevron, warningMaterial, x, 0.65, 0, 0.66, 1, 0.66);
  }
  const sweep = part(scene, new THREE.RingGeometry(0, 162, 40, 7, -1.77, 3.54).rotateX(-Math.PI / 2), warningMaterial, 0, 0.55, 0, 1, 1, 1);
  const fireCone = part(scene, new THREE.RingGeometry(0, fire.reach, 38, 9, -fire.spread, fire.spread * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf36b35, transparent: true, opacity: 0.34, depthWrite: false }),
    0, 0.61, 0, 1, 1, 1);
  const diveZone = group(scene);
  const diveFill = new THREE.MeshBasicMaterial({ color: 0xe66e34, transparent: true, opacity: 0.27, depthWrite: false });
  const diveRim = new THREE.MeshBasicMaterial({ color: 0xffb96c, transparent: true, opacity: 0.87, depthWrite: false });
  for (const [shape, material] of [[new THREE.RingGeometry(0, 1, 48, 6), diveFill], [new THREE.RingGeometry(0.92, 1, 48), diveRim]]) {
    const mark = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
    mark.position.y = material === diveRim ? 0.85 : 0.76;
    mark.renderOrder = 2;
    diveZone.add(mark);
  }
  return { warning, warningMaterial, sweep, fireCone, diveZone, diveFill, diveRim };
}

function groundEffects(scene) {
  const slash = part(scene, new THREE.RingGeometry(41, 67, 26, 1, -1.04, 2.08).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffdb90, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, 26, 0, 1, 1, 1);
  const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x56402a, transparent: true, opacity: 0.76, depthWrite: false }), 384);
  prints.count = 0;
  prints.frustumCulled = false;
  scene.add(prints);
  const sparks = new THREE.InstancedMesh(rock, new THREE.MeshBasicMaterial({ color: 0xffffff }), 100);
  sparks.frustumCulled = false;
  sparks.count = 0;
  scene.add(sparks);
  return { slash, prints, sparks };
}

const fireBillboard = new THREE.PlaneGeometry(1, 1);

function breathTexture(smoke) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const stamp = (x, y, radius, center, middle) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, center);
    glow.addColorStop(0.65, middle);
    glow.addColorStop(1, "#ffffff00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 96, 96);
  };
  if (smoke) {
    stamp(48, 48, 45, "#5a483f70", "#7e72662e");
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.39996, ring = 12 + i;
      stamp(48 + Math.cos(angle) * ring, 48 + Math.sin(angle) * ring, 12 + i,
        i % 3 ? "#76655c55" : "#4139305b", "#6b493318");
    }
  } else {
    stamp(48, 48, 42, "#fffffff8", "#ff781950");
    stamp(34, 51, 29, "#fffffff0", "#ffb45c5d");
    stamp(64, 44, 22, "#ffe1a2e0", "#fb632858");
    stamp(60, 62, 17, "#ffba57ba", "#fd45292d");
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function fireEffects(scene) {
  const particles = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const flame = particles(fireBillboard, new THREE.MeshBasicMaterial({
    map: breathTexture(false), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), 43);
  const smoke = particles(fireBillboard, new THREE.MeshBasicMaterial({
    map: breathTexture(true), transparent: true, depthWrite: false, opacity: 0.69,
  }), 18);
  const embers = particles(rock, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 27);
  flame.renderOrder = 13;
  smoke.renderOrder = 12;
  const glow = new THREE.PointLight(0xff6d2e, 0, 244, 1);
  scene.add(glow);
  return { flame, smoke, embers, glow, source: new THREE.Vector3() };
}

function updateFlame(effects, monster, beast, time, cam, matrix, tint, terrainAt) {
  const { flame, smoke, embers, glow, source } = effects;
  const firing = beast?.phase === "fire";
  const heating = beast?.phase === "fireWindup";
  const fade = beast?.kind === "ember" ? beast.fireAfterglow / 0.48 : 0;
  const cooling = fade > 0;
  flame.visible = firing;
  smoke.visible = firing || cooling;
  embers.visible = firing || cooling || heating;
  glow.intensity = 0;
  if (!embers.visible) return;

  const { start, reach, spread, windup } = beast.quest.fire;
  const heat = heating ? Math.max(0, 1 - beast.timer / windup) : 0;
  const length = beast.fireProgress * reach;
  const forwardX = Math.cos(beast.angle), forwardZ = Math.sin(beast.angle);
  monster.nozzle.getWorldPosition(source);
  glow.position.copy(source);
  glow.position.x += forwardX * (firing ? 27 : 5);
  glow.position.z += forwardZ * (firing ? 27 : 5);
  glow.intensity = (firing ? 315 + Math.sin(time * 35) * 72 : heating ? 125 * heat ** 2 : fade * 30);

  const nozzleHeight = source.y - terrainAt(source.x,source.z);
  function place(distance, width, height, attach) {
    const x = beast.x + forwardX * (start + distance) - forwardZ * width;
    const z = beast.y + forwardZ * (start + distance) + forwardX * width;
    const px = THREE.MathUtils.lerp(x, source.x, attach), pz = THREE.MathUtils.lerp(z, source.z, attach);
    matrix.position.set(px, height+terrainAt(px,pz), pz);
  }
  if (firing) {
    for (let i = 0; i < flame.count; i++) {
      const pulse = (i * 0.618 + time * (2.2 + i % 4 * 0.15)) % 1;
      const distance = length * pulse;
      const taper = distance / reach;
      const core = i < 24;
      const jitter = Math.sin(i * 24.3 + time * 16);
      const width = jitter * distance * (core ? 0.055 : Math.tan(spread) * 0.53);
      const height = THREE.MathUtils.lerp(nozzleHeight, 20, taper) + Math.sin(i * 5.76 + time * 20) * (3 + 13 * taper);
      place(distance, width, height, Math.max(0, 1 - distance / 75));
      const size = (core ? 10 : 14) + taper * (core ? 29 : 49);
      matrix.quaternion.copy(cam.quaternion);
      matrix.rotateZ(jitter);
      matrix.scale.set(size * (1.6 + taper * 0.52), size, 1);
      matrix.updateMatrix();
      flame.setMatrixAt(i, matrix.matrix);
      flame.setColorAt(i, tint.setHex(core ? (i % 4 ? 0xffb048 : 0xffe490) : (i % 3 ? 0xd23e0b : 0xfa6418)));
    }
    flame.instanceMatrix.needsUpdate = true;
    flame.instanceColor.needsUpdate = true;
  }
  if (smoke.visible) {
    smoke.material.opacity = firing ? 0.63 : fade * 0.56;
    for (let i = 0; i < smoke.count; i++) {
      const p = (i * 0.725 + (firing ? time : time + beast.fireAfterglow) * 0.81) % 1;
      const distance = length * (0.49 + p * 0.49);
      const drift = firing ? 0 : (1 - fade) * 47;
      const side = Math.sin(i * 14.33 + time * 4) * (12 + distance * 0.19 + drift);
      place(distance, side, 43 + p * 64 + drift, 0);
      matrix.quaternion.copy(cam.quaternion);
      matrix.rotateZ(i * 0.84 + time * 0.2);
      matrix.scale.setScalar(21 + p * 48 + drift * 0.8);
      matrix.updateMatrix();
      smoke.setMatrixAt(i, matrix.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  }

  embers.count = heating ? Math.floor(heat * 13) : 27;
  for (let i = 0; i < embers.count; i++) {
    const p = (i * 0.618 + time * (1.5 + 0.11 * (i % 5))) % 1;
    const distance = length * (0.19 + p * 0.8);
    const swirl = Math.sin(i * 14.7 + time * 10);
    if (heating) {
      matrix.position.copy(source);
      matrix.position.x += forwardX * (5 + p * 32) - forwardZ * swirl * p * 15;
      matrix.position.z += forwardZ * (5 + p * 32) + forwardX * swirl * p * 15;
      matrix.position.y += p * (15 + p * 23);
    } else {
      place(distance, swirl * distance * 0.196, THREE.MathUtils.lerp(nozzleHeight, 30, distance / reach) + p * p * 50, 0);
    }
    const size = (0.7 + (i % 4) * 0.31) * (cooling && !firing ? fade : 1 - p * 0.51);
    matrix.rotation.set(i, time * 4.5, swirl);
    matrix.scale.set(size * 2.25, size, size);
    matrix.updateMatrix();
    embers.setMatrixAt(i, matrix.matrix);
    embers.setColorAt(i, tint.setHex(i % 3 ? 0xff7d28 : 0xffbc66));
  }
  embers.instanceMatrix.needsUpdate = true;
  if (embers.count) embers.instanceColor.needsUpdate = true;
}

function updateHunter(hunter, shade, player, time) {
  hunter.root.position.set(player.x, 0, player.y);
  hunter.root.rotation.y = -player.angle;
  const step = time * 13.8;
  const duck = player.dodge > 0;
  const attacking = player.attack > 0;
  hunter.body.position.y = duck ? 15 : player.moving ? Math.abs(Math.sin(step)) * 2.7 : Math.sin(time * 2.5) * 0.55;
  hunter.body.rotation.z = duck ? -(1 - player.dodge / 0.32) * TAU : player.health === 0 ? 1.3 : player.moving ? -0.17 : -0.045;
  hunter.mantle.rotation.z = player.moving ? -0.24 - Math.sin(step) * 0.14 : -0.08;
  hunter.helm.rotation.y = player.guard ? -0.08 : 0;
  hunter.root.visible = !(player.hurt > 0.35 && !player.guard && Math.sin(player.hurt * 47) > 0.5);
  hunter.legs.forEach((leg, i) => {
    const gait = player.moving ? Math.sin(step + i * Math.PI) : 0;
    leg.rotation.z = gait * 0.62 + (i === 0 ? 0.13 : -0.13);
    hunter.knees[i].rotation.z = -Math.max(0, gait) * 0.83 - 0.13;
  });
  hunter.arms[0].rotation.z = player.guard ? 1.12 : player.moving ? -Math.sin(step) * 0.25 : 0.22;
  hunter.arms[0].rotation.y = player.guard ? -0.94 : -0.11;
  hunter.arms[1].rotation.z = attacking ? 0.68 : player.moving ? Math.sin(step) * 0.20 : 0.02;
  hunter.arms[1].rotation.y = attacking ? -1.44 + (1 - player.attack / 0.36) * 3.05 : -0.14;

  shade.position.set(player.x, 0.18, player.y);
  shade.rotation.y = -player.angle;
}

function updateBeastShadow(shadow, beast) {
  const isEmber = beast.kind === "ember";
  const isScarlet = beast.kind === "scarlet";
  const isIronjaw = beast.kind === "ironjaw";
  const size = beast.quest.size ?? 1;
  if (beast.kind === "magragan") {
    const airborne = THREE.MathUtils.smoothstep(beast.flight.altitude, 12, 225);
    const offset = 31 * size;
    shadow.scale.set(455 * size, 1, (162 + 145 * airborne) * size);
    shadow.position.set(beast.x - offset * Math.cos(beast.angle), .2, beast.y - offset * Math.sin(beast.angle));
    shadow.rotation.y = -beast.angle;
    return;
  }
  const shadowOffset = (isScarlet ? 61 : isEmber ? 75 : isIronjaw ? 45 : 37) * size;
  shadow.visible = !isScarlet || beast.flight.altitude < 48;
  shadow.scale.set((isScarlet ? 397 : isEmber ? 425 : isIronjaw ? 485 : 267) * size, 1,
    (isScarlet ? 134 : isEmber ? 177 : isIronjaw && beast.phase === "down" ? 213 : 141) * size);
  shadow.position.set(beast.x-shadowOffset*Math.cos(beast.angle), 0.2, beast.y-shadowOffset*Math.sin(beast.angle));
  shadow.rotation.y = -beast.angle;
}

function poseScarlet(scarlet, beast, time) {
  const { rig } = scarlet;
  rig.root.position.set(beast.x, 0, beast.y);
  rig.root.rotation.y = -beast.angle;
  const actorChanged = scarlet.actor !== beast;
  const dt = actorChanged ? 0 : time - scarlet.time;
  if (!actorChanged && scarlet.phase === beast.phase && dt < 0.03) return;
  const progress = THREE.MathUtils.clamp(1 - beast.timer / beast.flight.duration, 0, 1);
  const smooth = (from, to) => THREE.MathUtils.smoothstep(progress, from, to);
  const altitude = beast.flight.altitude;
  const wingbeat = Math.sin(time * 8);
  const walking = !actorChanged && beast.pace !== scarlet.pace;
  const target = { spread: walking ? 0.10 : 0.035, flap: 0, gape: 0.02, thrust: 0, neckLift: 0.03, fall: 0 };
  switch (beast.phase) {
    case "roar":
      target.gape = 0.77 * Math.sin(progress * Math.PI);
      target.spread = 0.24 + target.gape * 0.35;
      target.neckLift = 0.20;
      break;
    case "takeoff":
      target.spread = 0.04 + 0.96 * smooth(0,0.64);
      target.flap = smooth(0.15,0.70) * 0.42 * wingbeat;
      target.neckLift = 0.12;
      break;
    case "airborne":
      target.spread = 1; target.flap = wingbeat * 0.37; target.neckLift = 0.10;
      break;
    case "diveAim":
      target.spread = 0.93; target.flap = wingbeat * 0.27; target.gape = 0.14; target.thrust = -0.14;
      break;
    case "dive":
      target.spread = 0.73 + 0.27 * smooth(0.48,1);
      target.flap = -0.31 + 0.49 * smooth(0.48,1);
      target.gape = 0.22;
      target.thrust = -0.57 * (1-smooth(0.53,1));
      break;
    case "landing":
      target.spread = 0.08 + 0.92 * (1-smooth(0.06,0.42));
      target.flap = 0.15 * (1-smooth(0.05,0.34));
      target.thrust = -0.18 * (1-smooth(0.07,0.37));
      break;
    case "biteWindup":
      target.gape = 0.59 * smooth(0.05,0.82);
      target.thrust = 0.18;
      break;
    case "bite":
      target.gape = 0.48 * (1-smooth(0.10,0.63));
      target.thrust = -0.30;
      break;
    case "down":
      target.fall = 1;
      target.spread = 0.36;
      target.gape = 0.12;
      break;
  }
  const blend = actorChanged || beast.phase === "down" ? 1 : 1-Math.exp(-Math.max(dt,0.016)*12);
  for (const name of Object.keys(target)) {
    scarlet.pose[name] = THREE.MathUtils.lerp(scarlet.pose[name] ?? target[name], target[name], blend);
  }
  rig.update(time, walking ? "walk" : "idle", {
    ...scarlet.pose, altitude, flight: Math.min(altitude / 88, 1), stride: beast.pace * 0.51,
  });
  scarlet.actor = beast;
  scarlet.phase = beast.phase;
  scarlet.pace = beast.pace;
  scarlet.time = time;
}

function poseBranchBeast(monster, beast, time) {
  const running = beast.phase === "charge" || beast.phase === "flee";
  const walking = running || ["approach", "stalk", "roam", "returning"].includes(beast.phase);
  const braced = beast.phase === "windup" || beast.phase === "sweepWindup" || beast.phase === "charge";
  const down = beast.phase === "down";
  const pace = beast.pace * 0.61;
  const weight = walking ? Math.abs(Math.sin(pace + 0.5)) * (running ? 5.7 : 2.8) : 0;
  monster.root.position.set(beast.x, 0, beast.y);
  monster.root.rotation.y = -beast.angle;
  monster.body.position.y = down ? 11 : (braced ? -3.5 : Math.sin(time * 2.6) * 1.45) + weight;
  monster.body.rotation.x = down ? 1.36 : walking ? Math.sin(pace) * 0.025 : 0;
  monster.head.rotation.z = braced ? -0.18 : beast.phase === "stuck" ? -0.10 : Math.sin(time * 2.4) * 0.035;
  monster.head.rotation.y = beast.phase === "stuck" ? Math.sin(time * 12) * 0.073 : 0;
  monster.jaw.rotation.z = down ? -0.06 : braced ? -0.23 - Math.sin(time * 16) * 0.035 : -0.10 - Math.sin(time * 2.6) * 0.03;
  monster.eye.emissiveIntensity = down ? 0.04 : beast.hit > 0 ? 2.4 : braced ? 1.65 : 0.74;
  monster.legs.forEach((leg, i) => {
    const phase = pace + (i === 0 || i === 3 ? 0 : Math.PI) + (i > 1 ? 0.23 : 0.0);
    const stride = walking ? Math.sin(phase) : 0;
    leg.rotation.z = stride * (running ? 0.44 : 0.25);
    monster.knees[i].rotation.z = Math.max(0, -stride) * (running ? 0.49 : 0.26);
    monster.feet[i].rotation.z = Math.max(0, stride) * -0.24;
  });
  monster.tail.forEach((joint, i) => {
    joint.rotation.y = Math.sin(time * (walking ? 4.2 : 1.42) - i * 0.65) * (running ? 0.16 : 0.103);
    joint.rotation.z = -0.019 + Math.sin(time * 1.9 - i * 0.7) * 0.044;
  });

}

function updateBeastEffects(marks, beast, fieldTime) {
  const phase = beast.phase;
  marks.warning.visible = phase === "windup" || phase === "ironRushWindup";
  marks.sweep.visible = phase === "sweepWindup";
  marks.warningMaterial.opacity = 0.32 + Math.sin(fieldTime * 19) * 0.095;
  if (marks.warning.visible) {
    marks.warning.position.set(beast.x, 0, beast.y);
    marks.warning.rotation.y = -beast.angle;
    if (phase === "ironRushWindup") {
      const { start, end, halfWidth } = beast.rushWarning;
      const lengthScale = (end - start) / 360;
      const offset = start - 84 * lengthScale;
      marks.warning.scale.set(lengthScale, 1, halfWidth / 58);
      marks.warning.position.x += Math.cos(beast.angle) * offset;
      marks.warning.position.z += Math.sin(beast.angle) * offset;
    }
  }
  if (marks.sweep.visible) {
    marks.sweep.position.set(beast.x, 0.55, beast.y);
    marks.sweep.rotation.y = -beast.angle;
  }
  marks.fireCone.visible = phase === "fireWindup";
  if (marks.fireCone.visible) {
    const start = beast.quest.fire.start;
    marks.fireCone.position.set(beast.x + Math.cos(beast.angle) * start, 0.61, beast.y + Math.sin(beast.angle) * start);
    marks.fireCone.rotation.y = -beast.angle;
    marks.fireCone.material.opacity = 0.27 + Math.sin(fieldTime * 21) * 0.09;
  }
  if (beast.kind === "magragan") {
    const flash = !beast.magmaZone && beast.magmaFlash?.until > fieldTime ? beast.magmaFlash : null;
    const zone = beast.magmaZone ?? flash;
    marks.diveZone.visible = !!zone;
    if (zone) {
      const progress = flash ? (fieldTime - flash.at) / (flash.until - flash.at) : 0;
      const radius = zone.radius * (flash ? .33 + .67 * progress : 1);
      marks.diveZone.position.set(zone.x, 0, zone.y);
      marks.diveZone.scale.set(radius, 1, radius);
      marks.diveFill.opacity = flash ? .38 * (1 - progress) : .33 + .075 * Math.sin(fieldTime * 23);
      marks.diveRim.opacity = flash ? .95 * (1 - progress) : .93;
    }
    return;
  }
  marks.diveZone.visible = (phase === "diveAim" || phase === "dive") && !!beast.flight?.target;
  if (marks.diveZone.visible) {
    const { x, y } = beast.flight.target;
    marks.diveZone.position.set(x, 0, y);
    marks.diveZone.scale.set(beast.quest.impactRadius, 1, beast.quest.impactRadius);
    marks.diveFill.opacity = 0.24 + Math.sin(fieldTime * 20) * 0.065;
  }
}

const isGiant = actor => actor?.kind === "ironjaw" || actor?.kind === "magragan";

function updateGround(marks, player, beast, fieldTime, tracks, particles, object, tint, terrainAt) {
  marks.slash.visible = player.attack > 0.07 && player.attack < 0.27;
  marks.slash.position.set(player.x, terrainAt(player.x,player.y)+30, player.y);
  marks.slash.rotation.y = -player.angle;
  marks.slash.material.opacity = Math.min(player.attack * 2.25, 0.52);

  let count = 0;
  for (const track of tracks.slice(-128)) {
    const sideX = -Math.sin(track.angle);
    const sideZ = Math.cos(track.angle);
    for (const split of beast?.kind === "ember" ? [-5.4, 0, 5.4] : [-3.7, 3.7]) {
      const side = track.side * (beast?.kind === "ember" ? 24 : 12) + split;
      const px=track.x+sideX*side,pz=track.y+sideZ*side;
      object.position.set(px,terrainAt(px,pz)+0.8,pz);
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
    object.position.set(spark.x, terrainAt(spark.x,spark.y)+5+Math.sin(life*Math.PI)*30, spark.y);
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

export async function createHuntScene({ canvas, effects, terrain, world, surroundings, grass, trees, inForest, pathY, trailGap, nearestTrail, lake, lakeRadius, lakeOutline, inLake, nearbyTrees, expandedTile, expansionTileSize, oldField, camp, emberFire }) {
  const details = await loadBeastTextures();
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const wilds = buildWilds(scene, terrain, world, surroundings, grass, trees, inForest, pathY, details.shale.map, trailGap, nearestTrail, lake, lakeRadius, lakeOutline, inLake, expandedTile, expansionTileSize, oldField, camp);
  const terrainAt=wilds.heightAt;
  const shade = shadows(scene);
  const hunter = buildHunter(scene);
  const marks = groundEffects(scene);
  const modelPool = [];
  const builders = {
    branch: (parent) => buildBeast(parent, details),
    ember: (parent) => buildEmberjaw(parent, details),
    scarlet: buildScarlet,
  };

  function addModel(kind) {
    const layer = group(scene);
    layer.visible = false;
    const rig = builders[kind](layer);
    rig.root.visible = true;
    const entry = {
      kind, layer, rig, shadow: shade.beast(layer), warnings: beastEffects(layer, emberFire),
      flame: kind === "ember" ? fireEffects(layer) : null, animation: { rig, pose: {} }, owner: null,
    };
    if (kind === "ironjaw") {
      entry.warnings.warningMaterial.color.setHex(0xb68bf0);
    } else if (kind === "magragan") {
      entry.warnings.diveFill.color.setHex(0xd73e24);
      entry.warnings.diveRim.color.setHex(0xff8b49);
    }
    modelPool.push(entry);
    return entry;
  }
  const campsite = buildCamp(scene, camp);
  campsite.position.y = terrainAt(camp.board.x,camp.board.y);
  const tent = campsite.children.find(node => node.isGroup);
  campsite.updateWorldMatrix(false,true);
  const tentOrigin = tent.getWorldPosition(new THREE.Vector3());
  tent.position.y += terrainAt(tentOrigin.x,tentOrigin.z)-campsite.position.y;

  const surfacePoint = new THREE.Vector3();
  const forward = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  function groundActor(root, actor, footprint, tilt = 1) {
    const cosine=Math.cos(actor.angle), sine=Math.sin(actor.angle);
    const x=actor.x,z=actor.y;
    const grade=(dx,dz) => THREE.MathUtils.clamp((
      terrainAt(x+dx*footprint,z+dz*footprint)-terrainAt(x-dx*footprint,z-dz*footprint)
    )/(2*footprint),-.24,.24)*tilt;
    forward.set(cosine,grade(cosine,sine),sine).normalize();
    side.set(-sine,grade(-sine,cosine),cosine).normalize();
    up.crossVectors(side,forward).normalize();
    side.crossVectors(forward,up);
    root.position.y=terrainAt(x,z);
    root.quaternion.setFromRotationMatrix(basis.makeBasis(forward,up,side));
  }

  function drape(mesh) {
    if (!mesh.visible) return;
    if (mesh.isGroup) {
      for (const element of mesh.children) drape(element);
      return;
    }
    mesh.updateWorldMatrix(true,false);
    const vertices = mesh.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++) {
      surfacePoint.set(vertices.getX(i),0,vertices.getZ(i)).applyMatrix4(mesh.matrixWorld);
      vertices.setY(i, terrainAt(surfacePoint.x,surfacePoint.z));
    }
    vertices.needsUpdate=true;
    mesh.geometry.computeBoundingSphere();
  }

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

  function cameraObstacle(eye, target, tree, centerHeight, radius, verticalRadius) {
    const x = (eye.x - tree.x) / radius;
    const y = (eye.y - centerHeight) / verticalRadius;
    const z = (eye.z - tree.y) / radius;
    const dx = (target.x - eye.x) / radius;
    const dy = (target.y - eye.y) / verticalRadius;
    const dz = (target.z - eye.z) / radius;
    const length = dx * dx + dy * dy + dz * dz;
    const closest = -(x * dx + y * dy + z * dz) / length;
    if (closest <= 0) return 1;
    const distanceSquared = (x + dx * closest) ** 2 + (y + dy * closest) ** 2 + (z + dz * closest) ** 2;
    if (distanceSquared >= 1) return 1;
    return THREE.MathUtils.clamp(closest - Math.sqrt((1 - distanceSquared) / length), 0.16, 1);
  }

  const cameraPivot = new THREE.Vector3();
  function treeClearance(eye, target, trees) {
    let clearance = 1;
    for (const tree of trees) {
      const ground = terrainAt(tree.x, tree.y);
      const height = tree.height;
      clearance = Math.min(clearance,
        cameraObstacle(eye, target, tree, ground + height * 0.38, tree.radius + 15, height * 0.6),
        cameraObstacle(eye, target, tree, ground + height * 0.82, tree.canopy + 12, height * 0.47));
    }
    return clearance;
  }

  function positionCamera(player, beast, camera, shake, dt) {
    const cos = Math.cos(camera.yaw);
    const sin = Math.sin(camera.yaw);
    let aerialFraming = 0;
    let giantFraming = 0;
    const portrait = cam.aspect < 0.8;
    const extraSize = (beast?.quest.size ?? 1) - 1;
    if (beast?.flight?.altitude > 14) {
      const x = beast.x - player.x;
      const z = beast.y - player.y;
      const { smoothstep } = THREE.MathUtils;
      aerialFraming = smoothstep(beast.flight.altitude, 14, 158) *
        (1 - smoothstep(Math.hypot(x,z), 440, 1000)) * smoothstep(x*cos+z*sin, -100, 50);
    }
    if (isGiant(beast)) {
      const x = beast.x - player.x;
      const z = beast.y - player.y;
      const dist = Math.hypot(x, z);
      const { smoothstep } = THREE.MathUtils;
      const size = beast.quest.size;
      giantFraming = (1 - smoothstep(dist, 250 * size, 670 * size)) *
        smoothstep((x * cos + z * sin) / Math.max(1, dist), -.05, .68) * (1 - .55 * aerialFraming);
    }
    const boom = (portrait ? 278 : 242) + 112 * aerialFraming +
      (65 + (portrait ? 405 : 270) * extraSize) * giantFraming;
    const behind = Math.cos(camera.pitch) * boom;
    const side = cam.aspect < 0.8 ? 15 : 34;
    const ground = terrainAt(player.x, player.y);
    const rise = Math.sin(camera.pitch) * boom;
    const jolt = shake * Math.sin(performance.now() * 0.072) * 9;
    cameraPivot.set(player.x, ground + 39, player.y);
    cameraTarget.set(player.x - cos * behind - sin * side, ground + 36 + rise + jolt, player.y - sin * behind + cos * side);
    cameraTarget.y = Math.max(cameraTarget.y, terrainAt(cameraTarget.x, cameraTarget.z) + 36);
    const trees = nearbyTrees(player.x, player.y, boom + 95);
    const clearance = treeClearance(cameraPivot, cameraTarget, trees);
    cameraTarget.lerp(cameraPivot, 1 - clearance);
    const lead = portrait ? 77 : 97;
    const giantLift = (50 + (portrait ? 95 : 65) * extraSize) * giantFraming * clearance;
    lookAt.set(player.x + cos * lead, ground + 48 + 83 * aerialFraming +
      giantLift, player.y + sin * lead);
    if (ready) cam.position.lerp(cameraTarget, 1 - Math.exp(-Math.max(dt, 0.01) * 17));
    else cam.position.copy(cameraTarget);
    cam.position.y = Math.max(cam.position.y, terrainAt(cam.position.x, cam.position.z) + 28);
    if (ready) cam.position.lerp(cameraPivot, 1 - treeClearance(cameraPivot, cam.position, trees));
    cam.position.y = Math.max(cam.position.y, terrainAt(cam.position.x, cam.position.z) + 28);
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
    if (beast && (!beast.seen || beast.phase === "flee")) {
      const markerHeight = beast.kind === "scarlet" ? 156 + beast.flight.altitude :
        beast.kind === "ember" ? 241 : isGiant(beast) ? 218 * beast.quest.size + (beast.flight?.altitude ?? 0) : 126;
      const projected = project(beast.x, terrainAt(beast.x,beast.y)+markerHeight, beast.y);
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
      const pos = project(label.x, terrainAt(label.x,label.y)+85+(0.8-label.time)*55, label.y);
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
    prepareScarlet() {
      if (!modelPool.some(entry => entry.kind === "scarlet")) addModel("scarlet");
    },
    async prepareIronjaw(size) {
      const { loadIronjaw } = await import("./ironjaw/field-model.js?v=magragan-hunt1");
      const asset = await loadIronjaw(size);
      builders.ironjaw = asset.build;
      return asset;
    },
    async prepareMagragan(size) {
      const { loadMagragan } = await import("./magragan/field-model.js?v=magragan-hunt1");
      const asset = await loadMagragan(size);
      builders.magragan = asset.build;
      return asset;
    },
    resize,
    resetCamera() {
      ready = false;
      shadowTime = 0.06;
    },
    render({ player, beast, wildlife, camera, fieldTime, tracks, particles, floaters, shake, flash, dt }) {
      if (!width || !height) return;
      adjustResolution();
      campsite.visible = Math.hypot(player.x - camp.board.x, player.y - camp.board.y) < 1600;
      const local = wildlife.map(actor => ({ actor, distance: Math.hypot(actor.x-player.x, actor.y-player.y) }))
        .filter(({ actor, distance }) => distance < 1260 + ((actor.quest.size ?? 1) - 1) * 365)
        .sort((a, b) => Number(!!b.actor.engaged)-Number(!!a.actor.engaged) || a.distance-b.distance)
        .slice(0,6).map(entry => entry.actor);
      if (beast && Math.hypot(beast.x-player.x, beast.y-player.y) < 1400 + ((beast.quest.size ?? 1) - 1) * 365) local.unshift(beast);
      const selected = new Set(local);
      for (const entry of modelPool) {
        entry.layer.visible = false;
        if (!selected.has(entry.owner)) entry.owner = null;
      }
      const airBeast = local.find(actor => actor.flight?.altitude > 14);
      const cameraBeast = airBeast ?? local.find(actor => isGiant(actor) && actor.phase !== "down");
      positionCamera(player, cameraBeast, camera, shake, dt);
      updateHunter(hunter, shade.hunter, player, fieldTime);
      groundActor(hunter.root,player,18);
      drape(shade.hunter);
      updateGround(marks, player, beast, fieldTime, tracks, particles, transform, tint,terrainAt);
      for (const actor of local) {
        const entry = modelPool.find(model => model.owner === actor) ??
          modelPool.find(model => model.owner === null && model.kind === actor.kind) ?? addModel(actor.kind);
        entry.owner = actor;
        entry.layer.visible = true;
        if (actor.kind === "scarlet") poseScarlet(entry.animation, actor, fieldTime);
        else if (actor.kind === "ember") poseEmberjaw(entry.rig, actor, fieldTime, dt);
        else if (isGiant(actor)) entry.rig.pose(actor, fieldTime, dt);
        else poseBranchBeast(entry.rig, actor, fieldTime);
        const footprint = actor.kind === "branch" ? 43 : isGiant(actor) ? 78 * actor.quest.size : 58;
        groundActor(entry.rig.root, actor, footprint, actor.flight?.altitude > 35 ? 0 : 1);
        updateBeastShadow(entry.shadow, actor);
        drape(entry.shadow);
        updateBeastEffects(entry.warnings, actor, fieldTime);
        const {warning,sweep,fireCone,diveZone}=entry.warnings;
        for(const decal of [warning,sweep,fireCone,diveZone]) drape(decal);
        if (entry.flame) updateFlame(entry.flame, entry.rig, actor, fieldTime, cam, transform, tint, terrainAt);
      }
      transform.quaternion.identity();
      wilds.update(cam, player, local[0], fieldTime);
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
