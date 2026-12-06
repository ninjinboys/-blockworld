"use strict";

const zegradoMoves = {
  Charge: {},
  ThunderFang: { window: [.68, .94], parts: ["head"], damage: [48, 58] },
  LightningRush: { window: [.55, 1.48], parts: ["head", "body"], damage: [57, 68], travel: true },
  Overcharge: { window: [1.02, 3.62], parts: ["head", "body"], damage: [56, 66], travel: true },
  TailSweep: { window: [.78, 1.23], parts: ["tail"], damage: [45, 56] },
  SpineBurst: { impacts: [1.46, 1.79], radius: 249, height: 148, damage: [38, 48] },
  WaterStrike: { impacts: [1.41], radius: 382, height: 93, damage: [50, 60] },
  ThunderBind: { impacts: [1.01, 1.43, 1.85], damage: [18, 22] },
  SkyRoar: { impacts: [1.78], radius: 338, height: 174, damage: [63, 75] },
  BellyDive: { impacts: [1.24], damage: [45, 57] },
  CoilL: { window: [.94, 1.44], parts: ["tail"], damage: [48, 59] },
  CoilR: { window: [.94, 1.44], parts: ["tail"], damage: [48, 59] },
};

function zegradoPose(beast, clip, time) {
  const pose = beast.swimming && clip !== "Swim" ? clip + "Water" : clip;
  beast.motion = { clip, pose, time, sections: zegradoAsset.sample(pose, time) };
}

function zegradoHeight(beast, target, dt) {
  const floor = scene.heightAt(beast.x, beast.y);
  const depth = waterDepth(beast.x, beast.y);
  beast.swimming = depth > (beast.swimming ? 144 : 169);
  if (!beast.swimming) {
    beast.elevation = floor;
    return;
  }
  const core = zegradoAsset.coreHeight;
  const shelf = smoothProgress((229 - depth) / 85);
  const surface = sea.level - core - 29;
  const ceiling = surface + Math.max(0, floor - surface) * shelf;
  const bottom = Math.min(ceiling, floor - 47);
  const desired = target === undefined ? ceiling : clamp(target - core + (ceiling - surface), bottom, ceiling);
  beast.elevation = clamp(beast.elevation + clamp(desired - beast.elevation, -124 * dt, 146 * dt), bottom, ceiling);
}

function resetZegrado(beast) {
  beast.elevation = scene.heightAt(beast.x, beast.y);
  beast.zegrado = { home: { x: beast.x, y: beast.y }, charge: 0, discharge: 0, surges: 0, beam: null, closeTime: 0 };
  zegradoHeight(beast, undefined, 4);
  zegradoPose(beast, beast.swimming ? "Swim" : "Idle", 0);
}

function settleZegrado(beast) {
  beast.zegrado.discharge = 0;
  beast.enraged = false;
  zegradoPose(beast, "Idle", 0);
}

function zegradoPosition(origin, [forward, , side, , height]) {
  const cos = Math.cos(origin.angle), sin = Math.sin(origin.angle);
  return { x: origin.x + cos * forward - sin * side, y: origin.y + sin * forward + cos * side,
    elevation: origin.elevation + height };
}

function zegradoAssetDelta(clip, before, after, wrapped = false) {
  const end = zegradoAsset.travel(clip, after);
  const start = zegradoAsset.travel(clip, before);
  return end - start + (wrapped ? zegradoAsset.travel(clip, zegradoAsset.durations[clip]) : 0);
}

function zegradoStep(beast, target, speed, dt, vertical) {
  let clip = beast.swimming ? "Swim" : speed ? "Walk" : "Idle";
  if (speed && target) {
    const heading = direction(beast, target);
    const radius = beastBodyRadius(beast);
    const safe = beast.swimming ? 0 : [0, beast.turn * .86, -beast.turn * .86].find(offset => {
      const x = beast.x + Math.cos(heading + offset) * (radius + 49);
      const y = beast.y + Math.sin(heading + offset) * (radius + 49);
      return !nearbyTrees(x, y, radius + 50).some(tree => distance(tree, { x, y }) < radius + tree.radius);
    });
    const yaw = heading + (safe ?? 0);
    const delta = angleDelta(yaw, beast.angle);
    beast.angle += clamp(delta, -1, 1) * dt * (beast.swimming ? 3.3 : 3.7);
    const duration = zegradoAsset.durations[clip];
    const mean = zegradoAsset.travel(clip, duration) / duration;
    const time = beast.motion.clip === clip ? beast.motion.time : 0;
    const advanced = time + dt * speed / mean * Math.max(.38, Math.cos(delta));
    const next = advanced % duration;
    const step = zegradoAssetDelta(clip, time, next, advanced >= duration);
    solidMove(beast, Math.cos(beast.angle) * step, Math.sin(beast.angle) * step, radius);
    zegradoHeight(beast, vertical, dt);
    if (beast.swimming === (clip === "Swim")) {
      zegradoPose(beast, clip, next);
      return;
    }
    clip = beast.swimming ? "Swim" : "Walk";
  } else zegradoHeight(beast, vertical, dt);
  const clock = (beast.motion.clip === clip ? beast.motion.time : 0) + dt * (clip === "Swim" ? .72 : 1);
  zegradoPose(beast, clip, clock % zegradoAsset.durations[clip]);
}

function beginZegradoMove(beast, clip) {
  beast.phase = "strike";
  beast.tagged = false;
  beast.zegrado.beam = null;
  beast.zegrado.bellyArc = null;
  beast.zegrado.closeTime = 0;
  beast.zegrado.lastMove = clip;
  beast.zegrado.discharge = 0;
  beast.zegrado.aimHeight = hunterCombatHeight();
  beast.apexGuard = clip === "BellyDive" ? { x: beast.x, y: beast.y } : null;
  zegradoPose(beast, clip, 0);
  if (clip === "SkyRoar" || clip === "Charge") note(86, .67, "triangle", .13, 0, 41);
}

function zegradoContact(beast, before, move, damage) {
  const target = { x: player.x, y: player.y, elevation: hunterCombatHeight() };
  for (const [i, section] of beast.motion.sections.entries()) {
    const [, radius, , part] = section;
    if (!move.parts.includes(part)) continue;
    const a = zegradoPosition(before, before.sections[i]), b = zegradoPosition(beast, section);
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.elevation - a.elevation;
    const length = dx * dx + dy * dy + dz * dz;
    const t = length ? clamp(((target.x - a.x) * dx + (target.y - a.y) * dy + (target.elevation - a.elevation) * dz) / length, 0, 1) : 0;
    const contact = { x: a.x + dx * t, y: a.y + dy * t, elevation: a.elevation + dz * t };
    if (Math.hypot(contact.x - target.x, contact.y - target.y, contact.elevation - target.elevation) > radius + 20) continue;
    hurtPlayer(beast, damage, contact);
    return;
  }
}

function zegradoBurst(beast, clip, move, damage) {
  const head = zegradoPosition(beast, beast.motion.sections[12]);
  const { zegrado } = beast;
  zegrado.discharge = .36;
  const height = hunterCombatHeight();
  if (clip === "BellyDive") {
    const pelvis = zegradoPosition(beast, beast.motion.sections[6]);
    const chest = zegradoPosition(beast, beast.motion.sections[7]);
    const x = (pelvis.x + chest.x) / 2, y = (pelvis.y + chest.y) / 2;
    const core = (pelvis.elevation + chest.elevation) / 2;
    const floor = scene.heightAt(x, y);
    const low = Math.max(floor + 24, core - (beast.swimming ? 217 : 163));
    const high = Math.max(low, core + 39);
    const elevation = clamp(zegrado.aimHeight, low, high);
    const radius = beast.swimming ? 173 : 151;
    zegrado.bellyArc = { x, y, elevation, radius };
    if (distance(player, zegrado.bellyArc) <= radius && Math.abs(height - elevation) <= (beast.swimming ? 74 : 59)) {
      hurtPlayer(beast, damage, beast.apexGuard);
    }
    burst(x, y, 22, "#8cd9ff", 186, elevation);
    shake = Math.max(shake, .26 * Math.max(0, 1 - distance(player, zegrado.bellyArc) / 480));
    return;
  }
  if (clip === "ThunderBind") {
    const cos = Math.cos(beast.angle), sin = Math.sin(beast.angle);
    const dx = player.x - head.x, dy = player.y - head.y;
    const ahead = dx * cos + dy * sin;
    const range = 350;
    zegrado.beam = { x: head.x + cos * range, y: head.y + sin * range, elevation: zegrado.aimHeight };
    const aim = head.elevation + (zegrado.aimHeight - head.elevation) * clamp(ahead / range, 0, 1);
    if (ahead < -12 || ahead > range || Math.abs(dx * sin - dy * cos) > 35 || Math.abs(height - aim) > 47) return;
    beast.tagged = false;
    const health = player.health;
    hurtPlayer(beast, damage, head);
    if (player.health < health) player.stunned = Math.max(player.stunned, .56);
    return;
  }
  const water = clip === "WaterStrike";
  const contact = water ? head : beast;
  const elevation = water ? sea.level : beast.elevation + zegradoAsset.coreHeight;
  if (water && (!isWater(head.x, head.y) || !isWater(player.x, player.y))) return;
  if (distance(contact, player) <= move.radius && Math.abs(height - elevation) < move.height) {
    hurtPlayer(beast, damage, contact);
  }
}

function playZegradoMove(beast, dt) {
  const { clip, time, sections } = beast.motion;
  const move = zegradoMoves[clip];
  const { zegrado } = beast;
  const duration = zegradoAsset.durations[clip];
  const impact = move.window?.[0] ?? move.impacts?.[0] ?? 1.52;
  const next = Math.min(duration, time + apexAttackDelta(time, impact, dt, beast.enraged && clip !== "SkyRoar" ? 1.22 : 1.08));
  const before = { x: beast.x, y: beast.y, elevation: beast.elevation, angle: beast.angle, sections };
  const fixed = clip === "BellyDive" || clip.startsWith("Coil");
  if (!fixed && time < (clip === "ThunderBind" ? .77 : clip === "LightningRush" ? .49 : .52)) {
    aimBeast(beast, player, clip === "TailSweep" ? 1.4 : 3.6, dt);
    zegrado.aimHeight = hunterCombatHeight();
  }
  if (move.travel) {
    const swimThrust = beast.swimming && next > move.window[0] && time < move.window[1] ? dt * 103 : 0;
    const step = zegradoAssetDelta(clip, time, next) + swimThrust;
    solidMove(beast, Math.cos(beast.angle) * step, Math.sin(beast.angle) * step, beastBodyRadius(beast));
  }
  const height = clip === "WaterStrike" ? undefined : zegrado.aimHeight;
  zegradoHeight(beast, height, dt);
  zegradoPose(beast, clip, next);
  const damage = move.damage?.[Number(beast.enraged)];
  if (move.window && next >= move.window[0] && time <= move.window[1]) {
    zegrado.discharge = .3;
    if (!beast.tagged) zegradoContact(beast, before, move, damage);
  }
  if (move.impacts?.some(impact => time < impact && next >= impact)) {
    zegradoBurst(beast, clip, move, damage);
    note(clip === "SkyRoar" ? 94 : 131, .26, "sawtooth", .06, 0, 36);
  }
  if (next < duration) return;
  if (clip === "Charge") {
    zegrado.charge = 1;
    zegrado.surges = 0;
    beast.enraged = true;
  } else if (clip === "SkyRoar") {
    zegrado.charge = 0;
    beast.enraged = false;
  } else if (beast.enraged) zegrado.surges++;
  else zegrado.charge = Math.min(1, zegrado.charge + .26);
  beast.apexGuard = null;
  beast.phase = "recover";
  beast.timer = clip === "SkyRoar" ? 1.75 : clip === "BellyDive" ? 1.14 : clip === "Charge" ? .28 : beast.enraged ? .47 : .79;
}

function updateZegrado(beast, dt, dist) {
  const { zegrado } = beast;
  zegrado.discharge = Math.max(0, zegrado.discharge - dt);
  if (beast.phase === "strike") {
    playZegradoMove(beast, dt);
    return;
  }
  if (beast.phase === "recover" && beast.timer > 0) {
    zegradoStep(beast, null, 0, dt, player.swimming ? hunterCombatHeight() : undefined);
    return;
  }
  if (dist > 1020 || (distance(beast, zegrado.home) > 1360 && dist > 480)) {
    beast.phase = "idle";
    const center = zegrado.home;
    const angle = fieldTime * .105;
    const point = { x: center.x + Math.cos(angle) * 159, y: center.y + Math.sin(angle) * 138 };
    zegradoStep(beast, point, dist < 1550 && distance(beast, point) > 35 ? 96 : 0, dt);
    return;
  }
  if (beast.phase === "idle" && dist > 650) {
    zegradoStep(beast, null, 0, dt);
    return;
  }
  beast.phase = "approach";
  const body = nearestBeastSection(beast, player);
  const bearing = angleDelta(direction(beast, player), beast.angle);
  const front = Math.abs(bearing);
  const pelvis = zegradoPosition(beast, beast.motion.sections[6]);
  const chest = zegradoPosition(beast, beast.motion.sections[7]);
  const bodyCenter = { x: (pelvis.x + chest.x) / 2, y: (pelvis.y + chest.y) / 2 };
  const heightGap = hunterCombatHeight() - (pelvis.elevation + chest.elevation) / 2;
  const underbody = distance(bodyCenter, player) < (beast.swimming ? 158 : 140) && Math.abs(heightGap) < 355;
  zegrado.closeTime = underbody ? zegrado.closeTime + dt : 0;
  const attack = beast.attackCount % 6;
  let move;
  if (!beast.enraged && (zegrado.charge >= 1 || beast.health < beast.maxHealth * .52 && zegrado.charge >= .65) && dist < 470) move = "Charge";
  else if (beast.enraged && zegrado.surges >= 3 && dist < 345) move = "SkyRoar";
  else if (zegrado.closeTime >= .34 && (heightGap < -53 || zegrado.lastMove !== "BellyDive")) move = "BellyDive";
  else if (zegrado.closeTime >= .34) move = bearing > 0 ? "CoilL" : "CoilR";
  else if (underbody) {
    zegradoStep(beast, null, 0, dt, player.swimming ? hunterCombatHeight() : undefined);
    return;
  } else if (body.gap < 44 && (body.part === "tail" || front > 1.47)) {
    move = body.part === "tail" ? (attack % 2 ? "TailSweep" : bearing > 0 ? "CoilL" : "CoilR") : "SpineBurst";
  }
  else if (body.gap < 61 && front < .88) move = "ThunderFang";
  else if (player.swimming && !player.submerged && beast.swimming && attack === 2 && dist < 415) move = "WaterStrike";
  else if (front < .53 && dist < 682 && dist > 270 && attack !== 3) {
    move = beast.enraged && zegrado.surges === 0 ? "Overcharge" : "LightningRush";
  } else if (front < .48 && dist < 570 && attack === 3) move = "ThunderBind";
  if (move) {
    if (move !== "Charge" && move !== "SkyRoar") beast.attackCount++;
    beginZegradoMove(beast, move);
    return;
  }
  const targetHeight = player.swimming ? hunterCombatHeight() : undefined;
  const heading = direction(player, beast) + (dist < 360 ? .84 * beast.turn : 0);
  const target = dist < 360 ? { x: player.x + Math.cos(heading) * 285, y: player.y + Math.sin(heading) * 285 } : player;
  const speed = (beast.swimming ? 219 : 152) * (beast.enraged ? 1.28 : 1);
  zegradoStep(beast, target, speed, dt, targetHeight);
}
