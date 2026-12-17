import * as THREE from "./vendor/three.module.min.js";
import { buildWilds } from "./wilds.js?v=forge1";
import { buildBeast, buildHunter, group, loadBeastTextures, part } from "./models.js?v=forge1";
import { hunterArmory, poseHunterWeapon } from "./hunter-weapons-3d.js?v=forge1";
import { buildFauna } from "./fauna-models.js?v=wildlife-body1";
import { buildEmberjaw, poseEmberjaw } from "./emberjaw.js?v=wildlife-walk1";
import { buildScarlet } from "./scarlet-wyvern.js?v=scarlet-hunt1";

import { buildCamp } from "./settlement.js?v=2";

const TAU = Math.PI * 2;
const rock = new THREE.DodecahedronGeometry(1, 1);
const shotUp = new THREE.Vector3(0, 1, 0);
const shotDirection = new THREE.Vector3();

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
  const contact = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade.clone(),64);
  contact.material.opacity = .65;
  contact.count = 0;
  contact.frustumCulled = false;
  contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(contact);
  return {
    hunter: part(scene, plane, shade, 0, 0.18, 0, 56, 1, 43),
    beast: (parent) => part(parent, plane.clone(), shade, 0, 0.2, 0, 267, 1, 141),
    contact,
  };
}

function magraganImpactEffect(scene) {
  const root = group(scene);
  root.visible = false;
  const fill = new THREE.MeshBasicMaterial({ color: 0xd73e24, transparent: true, depthWrite: false });
  const rim = new THREE.MeshBasicMaterial({ color: 0xff8b49, transparent: true, depthWrite: false });
  for (const [shape, material, height] of [
    [new THREE.RingGeometry(0, 1, 48, 6), fill, 0.76],
    [new THREE.RingGeometry(0.92, 1, 48), rim, 0.85],
  ]) {
    const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
    mesh.position.y = height;
    mesh.renderOrder = 2;
    root.add(mesh);
  }
  return { root, fill, rim };
}

function groundEffects(scene) {
  const arcs = [.38, 1.04, 1.8, Math.PI].map(angle => new THREE.RingGeometry(41, 67, 32, 1, -angle, angle * 2).rotateX(-Math.PI / 2));
  const slash = part(scene, arcs[1],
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
  const arrows = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .46, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 19);
  arrows.frustumCulled = false;
  arrows.count = 0;
  scene.add(arrows);
  const dustMaterial = new THREE.SpriteMaterial({ map: breathTexture(true), transparent: true, depthWrite: false });
  const dust = Array.from({ length: 22 }, () => {
    const puff = new THREE.Sprite(dustMaterial.clone());
    puff.visible = false;
    scene.add(puff);
    return puff;
  });
  return { slash, arcs, prints, sparks, dust, arrows };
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

function updateHunter(hunter, armory, shade, player, time) {
  hunter.root.position.set(player.x, 0, player.y);
  hunter.root.rotation.y = -player.angle;
  const swimming = player.swimming;
  const paddling = swimming && (player.moving || player.swimInput || player.dodge > 0);
  const step = time * (swimming ? 8.7 : 10.5 + player.weapon.pace * .015);
  const duck = player.dodge > 0 && !swimming;
  const evade = player.weapon.evade.style;
  const roll = evade === "roll";
  const dodgePhase = duck ? 1 - player.dodge / player.dodgeDuration : 1;
  const dodgeStep = Math.sin(dodgePhase * Math.PI);
  const dodgeSide = Math.sin(player.dodgeAngle - player.angle);
  const attacking = player.attack > 0;
  const stroke = Math.sin(step);
  hunter.body.rotation.x = 0;
  hunter.body.rotation.y = 0;
  if (swimming) {
    const lean = (player.submerged ? 1.31 : .97) - .27 * player.swimInput + (paddling ? .06 * stroke : 0);
    hunter.body.position.set(-Math.sin(lean) * 37, 36 - 37 * Math.cos(lean) + Math.sin(step * .5) * 1.5, 0);
    hunter.body.rotation.z = -lean;
  } else {
    hunter.body.position.set(0, player.moving ? Math.abs(stroke) * 2.7 : Math.sin(time * 2.5) * .55, 0);
    hunter.body.rotation.z = player.health === 0 ? 1.3 : player.moving ? -.17 : -.045;
    if (duck) {
      const [height, lean, sway] = evadePoses[evade];
      hunter.body.position.y = dodgeStep * height;
      hunter.body.rotation.z = roll ? -dodgePhase * TAU : dodgeStep * lean;
      hunter.body.rotation.x = dodgeStep * dodgeSide * sway;
      if (evade === "pivot" || evade === "reel") hunter.body.rotation.y = dodgeSide * dodgeStep * -.84;
    } else if (player.slip) {
      const weight = Math.sin(Math.PI * THREE.MathUtils.smoothstep(time, player.slip.start, player.slip.end));
      const weave = player.weapon.id === "gauntlets";
      hunter.body.position.y -= weight * (weave ? 12 : 6);
      hunter.body.rotation.x = weight * (weave ? .52 * Math.sign(Math.sin(player.slip.angle - player.angle)) : 0);
      hunter.body.rotation.z += weight * (weave ? -.16 : .41);
    }
  }
  for (const arm of hunter.forearms) arm.rotation.set(0, 0, .48);
  for (const arm of hunter.arms) arm.rotation.x = 0;
  hunter.mantle.rotation.z = swimming ? -.52 - stroke * .11 : player.moving ? -0.24 - stroke * .14 : -0.08;
  hunter.helm.rotation.y = player.guard ? -0.08 : 0;
  hunter.helm.rotation.z = swimming ? .42 : 0;
  hunter.root.visible = !(player.hurt > 0.35 && !player.guard && Math.sin(player.hurt * 47) > 0.5);
  const strideAngle = duck ? player.dodgeAngle - player.angle : player.moving ? player.moveAngle - player.angle : 0;
  const swing = player.swing;
  const anchored = !swimming && !duck && (player.stance || player.guard || player.charge && player.weapon.id === "greatsword" || attacking && swing.planted);
  hunter.legs.forEach((leg, i) => {
    const gait = duck ? dodgeStep * (i ? -1 : 1) :
      (swimming ? paddling : player.moving) ? Math.sin(step + i * Math.PI) : 0;
    const side = i === 0 ? -1 : 1;
    leg.position.z = side * (anchored ? 8.5 : 6.7);
    leg.rotation.z = gait * Math.cos(strideAngle) * (swimming ? .34 : .62) - side * .13 + (anchored ? .18 : 0);
    leg.rotation.x = gait * Math.sin(strideAngle) * .39 - (anchored ? side * .13 : 0);
    hunter.knees[i].rotation.z = -Math.max(0, gait) * (swimming ? .48 : .83) - (swimming ? .37 : anchored ? .36 : .13);
  });
  hunter.arms[0].rotation.z = player.guard ? 1.12 : swimming ? .53 - stroke * .28 : player.moving ? -stroke * 0.25 : 0.22;
  hunter.arms[0].rotation.y = player.guard ? -0.94 : -0.11;
  const swordArm = hunter.arms[1];
  const restAngle = swimming ? .37 + stroke * .29 : player.moving ? stroke * .20 : .02;
  const gear = armory(player.weapon.id, player.weapon.crafted, player, time);
  for (const node of gear.nodes) node.visible = !player.carving;
  if (player.weapon.id !== "sword") {
    poseHunterWeapon(hunter, gear, player, time, stroke);
  } else if (attacking && swing.pose === "shieldJab") {
    const weight = Math.sin(Math.PI * THREE.MathUtils.smoothstep(swing.duration - player.attack, 0, swing.duration));
    hunter.arms[0].rotation.z = .73 + weight * 1.03;
    hunter.arms[0].rotation.y = -.61 - weight * .6;
    swordArm.rotation.set(0, .35, .4);
    hunter.body.rotation.z -= weight * .26;
  } else if (attacking && swing.special) {
    const elapsed = swing.duration - player.attack;
    const windupEnds = swing.hits[0] - .10;
    const cutEnds = swing.hits[0] + swing.window;
    const windup = THREE.MathUtils.smoothstep(elapsed, 0, windupEnds);
    const cut = THREE.MathUtils.smoothstep(elapsed, windupEnds, cutEnds);
    const settle = 1 - THREE.MathUtils.smoothstep(elapsed, cutEnds, swing.duration);
    swordArm.rotation.z = restAngle + ((swimming ? 1.2 : 1.72) * windup - 1.45 * cut) * settle;
    swordArm.rotation.y = -.14 + (-1.73 * windup + 3.17 * cut) * settle;
    hunter.body.rotation.z += (.14 * windup - .34 * cut) * settle;
  } else {
    swordArm.rotation.z = attacking ? (swimming ? 1.28 : .68) : restAngle;
    const sweep = swing.pose === "swordStep" ? -1 : 1;
    swordArm.rotation.y = attacking ? sweep * (-1.38 + (1 - player.attack / swing.duration) * 2.96) : -.14;
    if (attacking && swing.pose === "swordStep") hunter.body.rotation.z -= .16;
  }

  hunter.knife.visible = !!player.carving;
  if (player.carving) {
    const progress = THREE.MathUtils.clamp(1 - (player.carving.end - time) / .95, 0, 1);
    const reach = THREE.MathUtils.smoothstep(progress, 0, .32);
    const cut = Math.sin(progress * Math.PI * 5) * reach;
    if (!swimming) {
      hunter.body.position.y -= reach * 11;
      hunter.body.rotation.z -= reach * .35;
      hunter.legs[0].rotation.z += reach * .69;
      hunter.knees[0].rotation.z -= reach * .79;
      hunter.legs[1].rotation.z -= reach * .43;
      hunter.knees[1].rotation.z -= reach * .49;
    }
    hunter.arms[0].rotation.set(0, -.49, .64);
    hunter.arms[1].rotation.set(0, .25 - .18 * cut, .54 + .25 * cut);
    hunter.forearms[1].rotation.z = .68 + .22 * cut;
    hunter.knife.rotation.z = -.86 + .19 * cut;
  }

  shade.position.set(player.x, 0.18, player.y);
  shade.rotation.y = -player.angle;
  shade.visible = !swimming;
}

const evadePoses = {
  roll: [13, 0, .09], shoulder: [-11, -.72, .44], retreat: [2, .38, .19], skate: [-9, -.28, -.62],
  hop: [10, .28, .16], orbit: [-4, -.42, -.51], archer: [15, -.21, .43], drag: [-10, .47, .22],
  reel: [-4, .22, -.57], kickback: [-12, .66, .22], wall: [-6, -.36, -.28], weave: [-17, -.51, .72], pivot: [2, -.28, -.39],
};

function updateBeastShadow(shadow, beast) {
  if (beast.quest.fauna) {
    const radius = beast.quest.radius;
    const profile = beast.quest.sections;
    const length = profile.at(-1)[0] - profile[0][0] + radius;
    shadow.visible = !beast.faunaState.buried && beast.faunaState.altitude < 73;
    shadow.scale.set(length, 1, radius * 2.3);
    shadow.position.set(beast.x, .18, beast.y);
    shadow.rotation.y = -beast.angle;
    return;
  }
  const isEmber = beast.kind === "ember";
  const isScarlet = beast.kind === "scarlet";
  const isIronjaw = beast.quest.jaw;
  const size = beast.quest.size ?? 1;
  if (beast.kind === "zegrado") {
    shadow.visible = !beast.swimming;
    shadow.scale.set(818, 1, 290);
    shadow.position.set(beast.x, .2, beast.y);
    shadow.rotation.y = -beast.angle;
    return;
  }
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
  const walking = running || (beast.wild ? beast.walking : ["approach", "stalk"].includes(beast.phase));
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

function updateMagraganImpact(effect, flash, fieldTime) {
  effect.root.visible = !!flash && fieldTime < flash.until;
  if (!effect.root.visible) return;
  const progress = (fieldTime - flash.at) / (flash.until - flash.at);
  const radius = flash.radius * (.33 + .67 * progress);
  effect.root.position.set(flash.x, 0, flash.y);
  effect.root.scale.set(radius, 1, radius);
  effect.fill.opacity = .38 * (1 - progress);
  effect.rim.opacity = .95 * (1 - progress);
}

const isGiant = actor => actor?.quest.jaw || actor?.kind === "magragan" || actor?.kind === "zegrado";

function updateGround(marks, player, beast, fieldTime, tracks, particles, object, tint, terrainAt) {
  const slash = marks.slash;
  const swing = player.swing;
  const elapsed = swing.duration - player.attack;
  const impact = swing.pose.startsWith("hammer") || swing.pose.startsWith("shield") || swing.pose.startsWith("stake");
  const fist = swing.pose.startsWith("punch");
  const hit = player.attack > 0 && !swing.shot && !fist ? swing.hits.find(at => elapsed >= at && elapsed < at + .105) : undefined;
  slash.visible = hit !== undefined;
  if (slash.visible) {
    const radians = swing.arc;
    slash.geometry = marks.arcs[radians > 2.6 ? 3 : radians > 1.4 ? 2 : radians < .68 || impact ? 0 : 1];
    slash.position.set(player.x, player.elevation + (player.swimming ? 44 : impact ? 24 : 30), player.y);
    const falling = swing.pose === "overhead" || swing.pose === "hammer" || swing.pose === "axe";
    const rising = swing.pose === "axeReturn" || swing.pose === "hammerLift";
    slash.rotation.set(0, -player.angle, falling ? -.82 : rising ? .42 : player.swimming ? -.24 : 0, "YXZ");
    const range = swing.reach / 65;
    slash.scale.set(range, range, range * (impact ? .7 : 1));
    slash.material.color.setHex(impact ? 0xf3b771 : swing.pose.startsWith("chain") ? 0xd5ded8 : swing.special ? 0xffb66a : 0xffe2a7);
    slash.material.opacity = (1 - THREE.MathUtils.smoothstep(elapsed, hit, hit + .105)) * (swing.special ? .73 : .52);
  }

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
  let puffCount = 0;
  for (const spark of particles.slice(-100)) {
    if (spark.time <= 0) continue;
    const life = spark.time / spark.max;
    if (spark.dust) {
      const puff = marks.dust[puffCount];
      if (puff) {
        puffCount++;
        const age = 1 - life;
        const size = spark.size * (.82 + age * 1.95);
        puff.visible = true;
        puff.position.set(spark.x, terrainAt(spark.x, spark.y) + 11 + 34 * age, spark.y);
        puff.scale.set(size, size * .62, 1);
        puff.material.color.set(spark.color);
        puff.material.opacity = Math.min(1, 13 * age) * life * .88;
      }
      continue;
    }
    object.position.set(spark.x, (spark.elevation ?? terrainAt(spark.x,spark.y)+5)+Math.sin(life*Math.PI)*30, spark.y);
    object.scale.setScalar(spark.size * (0.65 + life * 0.42));
    object.rotation.y = fieldTime + count;
    object.updateMatrix();
    marks.sparks.setMatrixAt(count, object.matrix);
    marks.sparks.setColorAt(count++, tint.set(spark.color));
  }
  marks.sparks.count = count;
  for (let i = puffCount; i < marks.dust.length; i++) marks.dust[i].visible = false;
  if (count) {
    marks.sparks.instanceMatrix.needsUpdate = true;
    marks.sparks.instanceColor.needsUpdate = true;
  }
}

function drawHunterProjectiles(batch, shots, transform, tint) {
  let count = 0;
  for (const shot of shots) {
    if (count >= batch.instanceMatrix.count) break;
    const length = shot.streak + shot.size * 4;
    transform.position.set(shot.x - shot.dx * length * .4, shot.elevation - shot.dz * length * .4, shot.y - shot.dy * length * .4);
    transform.scale.set(shot.size, length, shot.size);
    transform.quaternion.setFromUnitVectors(shotUp, shotDirection.set(shot.dx, shot.dz, shot.dy));
    transform.updateMatrix();
    batch.setMatrixAt(count, transform.matrix);
    batch.setColorAt(count++, tint.set(shot.color));
  }
  batch.count = count;
  if (count) batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true;
}

export async function createHuntScene({ canvas, effects, land, tileTrees, isWater, nearbyTrees, nightfall }) {
  const details = await loadBeastTextures();
  const mobile = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const wilds = buildWilds(scene, land, tileTrees, nightfall, mobile);
  const terrainAt=wilds.heightAt;
  const waterLevel = land.waterLevel;
  const shade = shadows(scene);
  const hunter = buildHunter(scene);
  const armory = hunterArmory(hunter);
  const marks = groundEffects(scene);
  const modelPool = [];
  const footPoint = new THREE.Vector3();
  const contactPose = new THREE.Object3D();
  const builders = {
    branch: (parent) => buildBeast(parent, details),
    ember: (parent) => buildEmberjaw(parent, details),
    scarlet: buildScarlet,
  };

  function addModel(kind, fauna = false) {
    const layer = group(scene);
    layer.visible = false;
    const rig = fauna ? buildFauna(layer, kind) : builders[kind](layer);
    rig.root.visible = true;
    const entry = {
      kind, layer, rig, shadow: shade.beast(layer),
      impact: kind === "magragan" ? magraganImpactEffect(layer) : null,
      flame: kind === "ember" ? fireEffects(layer) : null, animation: { rig, pose: {} }, owner: null,
    };
    modelPool.push(entry);
    return entry;
  }
  const campsites = land.camps.map(camp => {
    const campsite = buildCamp(scene, camp);
    campsite.position.y = terrainAt(camp.board.x, camp.board.y);
    const tent = campsite.children.find(node => node.isGroup);
    campsite.updateWorldMatrix(false, true);
    const tentOrigin = tent.getWorldPosition(new THREE.Vector3());
    tent.position.y += terrainAt(tentOrigin.x, tentOrigin.z) - campsite.position.y;
    return campsite;
  });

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
  let wasSubmerged = false;
  let wasInCave = false;
  let wasInWorkshop = false;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let effectsRatio = 1;
  let overlayDirty = false;
  let shadowTime = 0.08;
  let renderScale = 1;
  let previousFrame = 0;
  let slowFrames = 0;
  let fastFrames = 0;

  function resize(view) {
    const nextRatio = Math.min(view.ratio, mobile ? 1 : view.width < 920 ? 1.3 : 1.5);
    const nextEffectsRatio = Math.min(view.ratio, 1.5);
    if (!view.width || !view.height || (width === view.width && height === view.height &&
        pixelRatio === nextRatio && effectsRatio === nextEffectsRatio)) return;
    width = view.width;
    height = view.height;
    pixelRatio = nextRatio;
    effectsRatio = nextEffectsRatio;
    const aspect = width / height;
    cam.aspect = aspect;
    cam.fov = aspect < 0.8 ? 69 : 58;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio * renderScale);
    renderer.setSize(width, height, false);
    effects.width = Math.round(width * effectsRatio);
    effects.height = Math.round(height * effectsRatio);
    overlayDirty = false;
  }

  function adjustResolution() {
    const now = performance.now();
    const interval = now - previousFrame;
    previousFrame = now;
    if (interval > 1200) return;
    if (interval > (mobile ? 38 : 45)) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    fastFrames = interval < 23 ? fastFrames + 1 : 0;
    let next = renderScale;
    if (slowFrames >= 6) next = Math.max(.68, renderScale * .84);
    else if (fastFrames >= 150) next = Math.min(1, renderScale + .08);
    if (next === renderScale) return;
    renderScale = next;
    slowFrames = 0;
    fastFrames = 0;
    renderer.setPixelRatio(pixelRatio * renderScale);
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
    let closeFraming = 0;
    const portrait = cam.aspect < 0.8;
    const inCave = land.ceilingAt(player.x, player.y) !== null;
    const workshop = !player.swimming && land.workshopAt(player.x, player.y)?.forge;
    if (wasSubmerged !== player.submerged || wasInCave !== inCave || wasInWorkshop !== Boolean(workshop)) ready = false;
    wasSubmerged = player.submerged;
    wasInCave = inCave;
    wasInWorkshop = Boolean(workshop);
    if (workshop) {
      const { clamp } = THREE.MathUtils;
      const x = clamp(player.x - cos * 68, workshop.x - 70, workshop.x + 70);
      const z = clamp(player.y - sin * 68, workshop.y - 49, workshop.y + 49);
      cameraTarget.set(x, terrainAt(workshop.x, workshop.y) + 85, z);
      if (ready) cam.position.lerp(cameraTarget, 1 - Math.exp(-Math.max(dt, .01) * 15));
      else cam.position.copy(cameraTarget);
      lookAt.set(player.x, player.elevation + 33, player.y);
      cam.lookAt(lookAt);
      ready = true;
      return;
    }
    const extraSize = (beast?.quest.size ?? 1) - 1;
    const altitude = beast?.flight?.altitude ?? beast?.faunaState?.altitude ?? 0;
    if (altitude > 14) {
      const x = beast.x - player.x;
      const z = beast.y - player.y;
      const { smoothstep } = THREE.MathUtils;
      aerialFraming = smoothstep(altitude, 14, 158) *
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
      const center = beast.kind === "zegrado" ? 138 : beast.kind === "magragan" ? 38 : 0;
      const bodyDistance = Math.hypot(x + Math.cos(beast.angle) * center, z + Math.sin(beast.angle) * center);
      closeFraming = (1 - smoothstep(bodyDistance, 116, 255)) * (1 - .65 * aerialFraming);
      giantFraming = Math.max(giantFraming, .68 * closeFraming);
    }
    if (player.submerged) {
      const boom = (portrait ? 220 : 195) + 93 * giantFraming + 156 * closeFraming;
      const lead = portrait ? 70 : 89;
      const ceiling = waterLevel - 7;
      const start = Math.max(terrainAt(player.x, player.y) + 13, Math.min(ceiling, player.elevation + 36));
      const height = Math.min(ceiling, start + (camera.pitch - .41) * 108 + 53 * closeFraming);
      const sideways = portrait ? 16 : 30;
      cameraTarget.set(player.x, start, player.y);
      // Keep the eye on the wet side of the bank as the swimmer crosses a shelf.
      for (let i = 1; i <= 10; i++) {
        const progress = i / 10;
        const x = player.x - (cos * boom + sin * sideways) * progress;
        const z = player.y - (sin * boom - cos * sideways) * progress;
        const floor = terrainAt(x, z) + 13;
        if (floor >= ceiling || !isWater(x, z)) break;
        cameraTarget.set(x, Math.max(floor, THREE.MathUtils.lerp(start, height, progress)), z);
      }
      if (ready) cam.position.lerp(cameraTarget, 1 - Math.exp(-Math.max(dt, .01) * 15));
      else cam.position.copy(cameraTarget);
      const floor = terrainAt(cam.position.x, cam.position.z) + 12;
      if (floor >= ceiling || !isWater(cam.position.x, cam.position.z)) cam.position.copy(cameraTarget);
      else cam.position.y = Math.max(floor, Math.min(ceiling, cam.position.y));
      lookAt.set(player.x + cos * lead, player.elevation + 43 + 37 * closeFraming - (camera.pitch - .47) * 100, player.y + sin * lead);
      cam.lookAt(lookAt);
      ready = true;
      return;
    }
    const desiredBoom = (portrait ? 278 : 242) + 112 * aerialFraming + 114 * closeFraming +
      (65 + (portrait ? 405 : 270) * extraSize) * giantFraming;
    const boom = inCave ? Math.min(345, desiredBoom * .77) : desiredBoom;
    const behind = Math.cos(camera.pitch) * boom;
    const side = cam.aspect < 0.8 ? 15 : 34;
    const ground = player.elevation;
    const rise = Math.sin(camera.pitch) * boom;
    const jolt = shake * Math.sin(performance.now() * 0.072) * 9;
    cameraPivot.set(player.x, ground + 39, player.y);
    cameraTarget.set(player.x - cos * behind - sin * side, ground + 36 + rise + jolt, player.y - sin * behind + cos * side);
    cameraTarget.y = Math.max(cameraTarget.y, terrainAt(cameraTarget.x, cameraTarget.z) + 36);
    const trees = nearbyTrees(player.x, player.y, boom + 95);
    const clearance = treeClearance(cameraPivot, cameraTarget, trees);
    cameraTarget.lerp(cameraPivot, 1 - clearance);
    if (inCave) {
      for (let i = 1; i <= 10; i++) {
        const progress = i / 10;
        const x = THREE.MathUtils.lerp(cameraPivot.x, cameraTarget.x, progress);
        const y = THREE.MathUtils.lerp(cameraPivot.y, cameraTarget.y, progress);
        const z = THREE.MathUtils.lerp(cameraPivot.z, cameraTarget.z, progress);
        const ceiling = land.ceilingAt(x, z);
        if (y >= terrainAt(x, z) + 16 && (ceiling === null || y < ceiling - 16)) continue;
        cameraTarget.lerp(cameraPivot, 1 - (i - 1) / 10);
        break;
      }
    }
    const lead = portrait ? 77 : 97;
    const giantLift = (50 + (portrait ? 95 : 65) * extraSize) * giantFraming * clearance;
    lookAt.set(player.x + cos * lead, ground + 48 + 83 * aerialFraming +
      giantLift, player.y + sin * lead);
    if (ready) cam.position.lerp(cameraTarget, 1 - Math.exp(-Math.max(dt, 0.01) * 17));
    else cam.position.copy(cameraTarget);
    cam.position.y = Math.max(cam.position.y, terrainAt(cam.position.x, cam.position.z) + 28);
    if (ready) cam.position.lerp(cameraPivot, 1 - treeClearance(cameraPivot, cam.position, trees));
    cam.position.y = Math.max(cam.position.y, terrainAt(cam.position.x, cam.position.z) + 28);
    const ceiling = land.ceilingAt(cam.position.x, cam.position.z);
    if (inCave && ceiling !== null) cam.position.y = Math.min(cam.position.y, ceiling - 18);
    cam.lookAt(lookAt);
    ready = true;
  }

  function project(x, y, z) {
    point.set(x, y, z).project(cam);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, visible: point.z < 1 };
  }

  function drawOverlay(beast, floaters, fieldTime, flash) {
    const showMark = beast && (!beast.seen || beast.phase === "flee");
    if (!showMark && !floaters.length && flash <= 0 && !overlayDirty) return;
    overlay.setTransform(effectsRatio, 0, 0, effectsRatio, 0, 0);
    overlay.clearRect(0, 0, width, height);
    overlayDirty = Boolean(showMark || floaters.length || flash > 0);
    if (flash > 0) {
      overlay.fillStyle = "rgba(167,53,30," + flash * 0.53 + ")";
      overlay.fillRect(0, 0, width, height);
    }
    if (showMark) {
      const markerHeight = beast.kind === "zegrado" ? 260 : beast.kind === "scarlet" ? 156 + beast.flight.altitude :
        beast.kind === "ember" ? 241 : isGiant(beast) ? 218 * beast.quest.size + (beast.flight?.altitude ?? 0) : 126;
      const projected = project(beast.x, (beast.elevation ?? terrainAt(beast.x,beast.y))+markerHeight, beast.y);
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
      const pos = project(label.x, (label.elevation ?? terrainAt(label.x,label.y)+85)+(0.8-label.time)*55, label.y);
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
    async prepareIronjaw(kind, size) {
      const { loadIronjaw } = await import("./ironjaw/field-model.js?v=jaw-hunts1");
      const asset = await loadIronjaw(kind, size);
      builders[kind] = asset.build;
      return asset;
    },
    async prepareMagragan(size) {
      const { loadMagragan } = await import("./magragan/field-model.js?v=apex-moves1");
      const asset = await loadMagragan(size);
      builders.magragan = asset.build;
      return asset;
    },
    async prepareZegrado() {
      const { loadZegrado } = await import("./zegrado/field-model.js?v=apex-moves1");
      const asset = await loadZegrado();
      builders.zegrado = asset.build;
      return asset;
    },
    heightAt: terrainAt,
    resize,
    resetCamera() {
      ready = false;
      shadowTime = 0.08;
      previousFrame = slowFrames = fastFrames = 0;
    },
    render({ player, beast, wildlife, camera, fieldTime, tracks, particles, floaters, hunterProjectiles, shake, flash, dt }) {
      if (!width || !height) return;
      adjustResolution();
      for (const campsite of campsites) {
        campsite.visible = Math.hypot(player.x - campsite.position.x, player.y - campsite.position.z) < 1600;
      }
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
      const airBeast = local.find(actor => (actor.flight?.altitude ?? actor.faunaState?.altitude ?? 0) > 14);
      const cameraBeast = airBeast ?? local.find(actor => isGiant(actor) && actor.phase !== "down");
      positionCamera(player, cameraBeast, camera, shake, dt);
      updateHunter(hunter, armory, shade.hunter, player, fieldTime);
      if (player.swimming) hunter.root.position.y = player.elevation;
      else groundActor(hunter.root,player,18);
      drape(shade.hunter);
      updateGround(marks, player, beast, fieldTime, tracks, particles, transform, tint, terrainAt);
      drawHunterProjectiles(marks.arrows, hunterProjectiles, transform, tint);
      transform.quaternion.identity();
      let footprintCount = 0;
      for (const actor of local) {
        const entry = modelPool.find(model => model.owner === actor) ??
          modelPool.find(model => model.owner === null && model.kind === actor.kind) ?? addModel(actor.kind, actor.quest.fauna);
        entry.owner = actor;
        entry.layer.visible = true;
        const footprint = actor.quest.radius ?? (actor.kind === "branch" ? 43 : isGiant(actor) ? 78 * actor.quest.size : 58);
        const tilt = (actor.flight?.altitude ?? actor.faunaState?.altitude ?? 0) > 35 ? 0 : 1;
        if (actor.quest.fauna) {
          groundActor(entry.rig.root,actor,footprint,tilt);
          entry.rig.pose(actor,fieldTime,terrainAt);
          const { legs,root,body } = entry.rig;
          if (legs.length && body.visible && actor.phase!=="down" && !actor.inWater && actor.faunaState.altitude<15) {
            root.updateMatrixWorld(true);
            contactPose.quaternion.copy(root.quaternion);
            for (const leg of legs) {
              footPoint.setFromMatrixPosition(leg.paw.matrixWorld);
              const floor = terrainAt(footPoint.x,footPoint.z);
              const lift = footPoint.y-floor-leg.foot.y*root.scale.x;
              const strength = 1-THREE.MathUtils.smoothstep(lift,1,6.4);
              if (strength<=.04) continue;
              const pad = Math.max(5,leg.padWidth*2.12)*root.scale.x*strength;
              contactPose.position.set(footPoint.x,floor+.60,footPoint.z);
              contactPose.scale.set(pad*1.32,1,pad);
              contactPose.updateMatrix();
              shade.contact.setMatrixAt(footprintCount++,contactPose.matrix);
            }
          }
        }
        else if (actor.kind === "scarlet") poseScarlet(entry.animation, actor, fieldTime);
        else if (actor.kind === "ember") poseEmberjaw(entry.rig, actor, fieldTime, dt);
        else if (isGiant(actor)) entry.rig.pose(actor, fieldTime, dt);
        else poseBranchBeast(entry.rig, actor, fieldTime);
        if (actor.kind === "zegrado") entry.rig.effects(actor, fieldTime, cam, waterLevel);
        else if (!actor.quest.fauna) groundActor(entry.rig.root,actor,footprint,tilt);
        entry.rig.lightArc?.(actor, fieldTime, terrainAt);
        updateBeastShadow(entry.shadow, actor);
        drape(entry.shadow);
        if (entry.impact) {
          updateMagraganImpact(entry.impact, actor.magmaFlash, fieldTime);
          drape(entry.impact.root);
        }
        if (entry.flame) updateFlame(entry.flame, entry.rig, actor, fieldTime, cam, transform, tint, terrainAt);
      }
      shade.contact.count = footprintCount;
      if (footprintCount) shade.contact.instanceMatrix.needsUpdate = true;
      transform.quaternion.identity();
      wilds.update(cam, player, local[0], fieldTime);
      shadowTime += dt;
      if (!mobile && shadowTime >= 0.075) {
        renderer.shadowMap.needsUpdate = true;
        shadowTime = 0;
      }
      renderer.render(scene, cam);
      drawOverlay(beast, floaters, fieldTime, flash);
    },
  };
}
