"use strict";

const hunterProjectiles = [];
const guardHeld = () => touch.guard || keys.has("KeyK");

function equipHunter(weapon, crystal = "fire") {
  Object.assign(player, {
    weapon, crystal, core: weapon.id === "cannon" ? crystalCores[crystal] : null,
    swing: weapon.normal, attack: 0, attackId: 0, nextStrike: 0, charge: null,
    guard: false, dodge: 0, momentum: 0, momentumAt: fieldTime, gainedMomentum: false,
    parryUntil: 0, riposteUntil: 0, chainOpen: false, weaponFocus: 0, rounds: 3, reloadAt: 0, heat: 0,
  });
  equippedWeaponLabel.textContent = weapon.name;
  const action = weapon.guard?.label ?? weapon.action;
  guardButton.hidden = !action;
  if (action) {
    guardButton.textContent = action;
    const use = weapon.id === "chain" ? "を切り替える" : weapon.guard?.parry ? "（攻撃に合わせて押す）" : "（長押し）";
    guardButton.setAttribute("aria-label", action + use);
  }
  specialButton.setAttribute("aria-label", "必殺技「" + weapon.special.name + "」");
  specialButton.title = weapon.special.name;
}

function selectedWeaponMove(special) {
  const weapon = player.weapon;
  if (special) return weapon.special;
  return player.chainOpen ? weapon.extended : weapon.normal;
}

function weaponStamina(move) {
  const linked = player.weapon.id === "twinblades" && player.momentum >= 3 && !move.special;
  return move.stamina + (linked ? 2 : 0);
}

function weaponReady(move) {
  const { weapon, stamina, momentum, rounds, heat, crystal } = player;
  return stamina >= weaponStamina(move) && momentum >= (move.requires ?? 0) &&
    (weapon.id !== "crossbow" || rounds >= (move.rounds ?? 1)) &&
    (weapon.id !== "cannon" || heat + move.heat * (crystalCores[crystal].cool ?? 1) <= 1);
}

function addWeaponMomentum(amount) {
  if (!player.weapon.gauge) return;
  player.momentum = Math.min(player.weapon.gauge.max, player.momentum + amount);
  player.momentumAt = fieldTime;
}

function pressWeaponGuard() {
  if (player.stunned > 0 || player.attack > 0 || player.dodge > 0 || player.charge) return;
  if (player.weapon.id === "chain") player.chainOpen = !player.chainOpen;
  if (player.weapon.guard?.parry) player.parryUntil = fieldTime + player.weapon.guard.parry;
}

function beginHunterAttack(special = false, input = null) {
  if (state !== "play" || player.attack > 0 || player.dodge > 0 || player.stunned > 0 || player.charge) return;
  const weapon = player.weapon;
  if (guardHeld() && weapon.guard && !weapon.guard.attack && fieldTime >= player.riposteUntil) return;
  const move = selectedWeaponMove(special);
  if (!weaponReady(move)) return;
  if (move.hold && input !== null) player.charge = { move, input, started: fieldTime };
  else startHunterMove(move, 0);
}

function releaseHunterAttack(input, cancel = false) {
  const charge = player?.charge;
  if (!charge || charge.input !== input) return;
  player.charge = null;
  if (!cancel && state === "play" && player.stunned <= 0 && weaponReady(charge.move)) {
    const ratio = (fieldTime - charge.started) / charge.move.hold;
    const level = Number(ratio >= .32) + Number(ratio >= .64) + Number(ratio >= .96);
    startHunterMove(charge.move, level);
  }
}

function startHunterMove(move, chargeLevel) {
  const { weapon, momentum, swimming, crystal } = player;
  const riposte = fieldTime < player.riposteUntil;
  const braced = weapon.id === "crossbow" && guardHeld();
  const core = weapon.id === "cannon" ? crystalCores[crystal] : null;
  const tempo = !move.special && weapon.gauge?.tempo && momentum >= weapon.gauge.max ? weapon.gauge.tempo : 1;
  const timing = tempo * (swimming ? 1 + (9 - weapon.swim) * .043 : 1) * (riposte && weapon.id === "lance" ? .68 : 1);
  const aim = moveDirection()?.angle ?? (move.shot ? camera.yaw : player.angle);
  const reach = move.reach * (core?.range ?? 1) * (braced ? 1.13 : 1) * (swimming ? .744 + weapon.swim * .0285 : 1) *
    (weapon.id === "glaive" && momentum >= 3 ? 1.14 : 1);
  const target = move.shot ? aimHunterShot(reach, aim) : battleTarget(weapon.id === "sword" ? 104 : Math.max(104, reach + 28));
  const point = target?.section;
  player.angle = point ? direction(player, point) : aim;
  player.guard = Boolean(weapon.guard?.attack && guardHeld());
  player.swing = {
    ...move, reach, core, braced, chargeLevel,
    aimPitch: move.shot && point ? Math.atan2(point.elevation - hunterCombatHeight(), distance(player, point)) : 0,
    name: riposte && !move.special && weapon.id === "lance" ? "迎撃槍" : riposte && !move.special && weapon.id === "longblade" ? "見切返し" : move.name,
    duration: move.duration * timing, hits: move.hits.map(hit => hit * timing),
    speed: braced ? 0 : move.speed ?? 172,
    damageScale: move.damageScale * (1 + (move.chargePower ?? 0) * chargeLevel / 3) *
      (riposte ? 1.25 : 1) * (braced ? 1.21 : 1) * (core?.power ?? 1),
  };
  player.attack = player.swing.duration;
  player.attackId++;
  player.nextStrike = 0;
  player.gainedMomentum = false;
  player.stamina -= weaponStamina(move);
  if (move.requires) player.momentum -= move.requires;
  player.riposteUntil = 0;
  if (move.special) note(113, .42, "triangle", .10, 0, 202);
  else if (!move.shot) note(move.stun ? 156 : 208, .13, "triangle", .075, 0, 63);
}

function updateHunterWeapon(dt) {
  const { weapon, charge } = player;
  if (charge && fieldTime - charge.started > charge.move.hold + .42) releaseHunterAttack(charge.input);
  if (weapon.gauge?.expire && fieldTime - player.momentumAt > weapon.gauge.expire && !player.attack) {
    if (player.momentum > 0) addWeaponMomentum(-1);
  }
  if (player.reloadAt && fieldTime >= player.reloadAt) {
    player.rounds = 3;
    player.reloadAt = 0;
  }
  if (weapon.id === "cannon") player.heat = Math.max(0, player.heat - dt * (player.attack > 0 ? .14 : .43));
  const chargingWeapon = (weapon.id === "stake" || weapon.id === "cannon") && guardHeld() &&
    !player.attack && !player.dodge && !player.stunned && player.momentum < weapon.gauge.max;
  player.weaponFocus = chargingWeapon ? player.weaponFocus + dt : 0;
  if (player.weaponFocus >= .67) {
    addWeaponMomentum(1);
    player.weaponFocus = 0;
  }
  return chargingWeapon;
}

function resolveHunterStrikes(attackBefore) {
  if (attackBefore <= 0) return;
  const move = player.swing;
  const spent = move.duration - player.attack;
  const from = move.duration - attackBefore;
  while (player.nextStrike < move.hits.length && state === "play") {
    const at = move.hits[player.nextStrike];
    if (spent < at) break;
    const end = Math.min(at + (move.window ?? .12), move.hits[player.nextStrike + 1] ?? move.duration);
    if (move.shot) fireHunterShot(move);
    else if (from <= end && !landWeaponStrike(move) && spent < end) break;
    player.nextStrike++;
  }
}

function landWeaponStrike(move) {
  const targets = move.sweep ? [...battleTargets(move.reach, move)].sort((a, b) => a.section.gap - b.section.gap) :
    [battleTarget(move.reach, move)].filter(Boolean);
  let landed = false;
  for (const { actor, section } of targets) {
    if (state !== "play") break;
    if (move.bind && section.gap > 70) {
      const angle = direction(player, section);
      const height = hunterCombatHeight();
      if (clearWeaponPath(player.x, player.y, height, Math.cos(angle), Math.sin(angle), 0, section.gap) < section.gap) continue;
    }
    landed = true;
    damageBeast(actor, section, move, player);
  }
  return landed;
}

function weaponDamage(actor, section, move, base, origin) {
  const part = section.part ?? "body";
  const broadside = part === "tail" || part === "wing";
  const optimal = move.reaping && section.gap > move.reach * .36;
  const partDamage = (move.partDamage ?? 0) + (move.core?.partDamage ?? 0) + (optimal && broadside ? 35 : 0);
  const broken = actor.weaponParts?.[part] < 0;
  if (partDamage > 0 && !broken) {
    actor.weaponParts ??= Object.create(null);
    const accumulated = (actor.weaponParts[part] ?? 0) + partDamage;
    const toughness = 37 + actor.quest.danger * 16;
    actor.weaponParts[part] = accumulated < toughness ? accumulated : -1;
    if (accumulated >= toughness && actor.health > 0) {
      floating("部位破壊", section.x, section.y - 8, "#ffc88b", player.swimming ? section.elevation + 20 : undefined);
      burst(section.x, section.y, 10, "#b8a590", 110, player.swimming ? section.elevation : undefined);
    }
  }
  const armored = (actor.kind === "ironjaw" || actor.kind === "magragan" || actor.kind === "zegrado") && base === 15;
  const multiplier = 1 + (broken ? .23 : 0) + (armored ? (move.pierceArmor ?? 0) * .45 : 0);
  const reaping = move.reaping && section.gap < 37 ? .64 : optimal && broadside ? 1.29 : 1;
  const damage = Math.round(base * move.damageScale * multiplier * reaping);
  const guarded = actor.quest.fauna ? faunaGuardDamage(actor, section, damage, origin) : damage;
  return Math.max(1, Math.round(guarded + (damage - guarded) * (broken ? 1 : move.pierceArmor ?? 0)));
}

function onWeaponContact(actor, section, move) {
  const gauge = player.weapon.gauge;
  if (gauge && gauge.gainOnHit !== false && !move.special && !player.gainedMomentum) {
    addWeaponMomentum(1);
    player.gainedMomentum = true;
  }
  if (move.core?.returnStamina) player.stamina = Math.min(100, player.stamina + move.core.returnStamina);
  if (actor.health <= 0) return;
  if (move.core?.chill) actor.weaponChillUntil = fieldTime + move.core.chill;
  const head = section.part === "head" || section.part === "jaw" || section.part === "horn";
  const impact = (head ? move.stun ?? 0 : 0) + (move.core?.stun ?? 0);
  const giant = actor.quest.danger >= 7;
  if (impact > 0) {
    actor.weaponImpact = (fieldTime < actor.weaponImpactUntil ? actor.weaponImpact : 0) + impact;
    actor.weaponImpactUntil = fieldTime + 9;
    const resistance = (giant ? 4 : 2.3) + (actor.weaponStuns ?? 0) * .85;
    if (actor.weaponImpact >= resistance) {
      actor.weaponImpact = 0;
      actor.weaponStuns = (actor.weaponStuns ?? 0) + 1;
      actor.weaponStaggerUntil = fieldTime + (giant ? .66 : 1.57);
      floating("気絶", section.x, section.y - 8, "#ffe4a4", player.swimming ? section.elevation : undefined);
    }
  }
  const limb = !head && (section.part !== "body" || section.offset < -25);
  if (move.bind && limb) {
    actor.weaponBinds = (fieldTime < actor.weaponBindBuildUntil ? actor.weaponBinds : 0) + move.bind;
    actor.weaponBindBuildUntil = fieldTime + 6;
    if (actor.weaponBinds >= (giant ? 4 : 2)) {
      actor.weaponBinds = 0;
      actor.weaponBindUntil = fieldTime + (giant ? .85 : 2.15);
      floating("絡縛", section.x, section.y - 8, "#d8e8b4", player.swimming ? section.elevation : undefined);
    }
  }
}

function* shotSections(actor) {
  const base = actor.elevation ?? heightAt(actor.x, actor.y);
  const lift = (actor.kind === "magragan" ? actor.flight?.extra : actor.flight?.altitude) ?? actor.faunaState?.altitude ?? 0;
  const cos = Math.cos(actor.angle), sin = Math.sin(actor.angle);
  for (const [offset, radius, side = 0, part = offset < -58 ? "tail" : "body", height = 39] of actor.motion?.sections ?? actor.quest.sections) {
    yield { x: actor.x + offset * cos - side * sin, y: actor.y + offset * sin + side * cos,
      elevation: base + lift + height, part, offset, radius };
  }
}

function aimHunterShot(reach, facing) {
  let target = null;
  for (const actor of [beast, ...wildlife]) {
    if (!actor || actor.phase === "down" || actor.faunaState?.buried || distance(player, actor) > reach + beastReach(actor)) continue;
    for (const section of shotSections(actor)) {
      const bearing = Math.abs(angleDelta(direction(player, section), facing));
      const gap = Math.hypot(player.x - section.x, player.y - section.y, hunterCombatHeight() - section.elevation);
      const score = gap * .55 + bearing * 260;
      if (gap > reach || bearing > .72 || score >= (target?.score ?? Infinity)) continue;
      target = { section, score };
    }
  }
  return target;
}

// Sample the same terrain and obstacles used by the hunter, including trunks and tunnel ceilings.
function clearWeaponPath(x, y, elevation, dx, dy, dz, span) {
  const samples = Math.max(1, Math.ceil(span / 14));
  for (let i = 1; i <= samples; i++) {
    const step = span * i / samples;
    const px = x + dx * step, py = y + dy * step, pz = elevation + dz * step;
    const floor = heightAt(px, py), roof = continent.ceilingAt(px, py);
    if (pz <= floor + 2 || (roof !== null && pz >= roof) ||
        (pz < floor + 83 && continent.blocked(px, py, 2)) ||
        nearbyTrees(px, py, 25).some(tree => Math.hypot(tree.x - px, tree.y - py) < tree.radius + 1 &&
          pz <= heightAt(tree.x, tree.y) + tree.height * .79)) return step;
  }
  return span + 1;
}

function fireHunterShot(move) {
  const { shot, core } = move;
  const origin = { x: player.x, y: player.y };
  const elevation = hunterCombatHeight();
  const target = aimHunterShot(move.reach, player.angle)?.section;
  const yaw = target ? direction(player, target) : player.angle;
  const pitch = target ? Math.atan2(target.elevation - elevation, distance(player, target)) : 0;
  move.aimPitch = pitch;
  const color = core?.color ?? (move.special ? "#ffce83" : "#fff1c8");
  if (player.weapon.id === "crossbow") {
    player.rounds -= move.rounds ?? 1;
    if (player.rounds === 0) player.reloadAt = fieldTime + 1.62;
  }
  if (core) {
    player.heat = Math.min(1, player.heat + move.heat * (core.cool ?? 1));
    if (!move.special) addWeaponMomentum(1);
  }
  for (const spread of core?.spread ? [0, -core.spread, core.spread] : [0]) {
    const dx = Math.cos(yaw + spread) * Math.cos(pitch), dy = Math.sin(yaw + spread) * Math.cos(pitch);
    hunterProjectiles.push({
      ...origin, elevation, origin, remaining: move.reach, dx, dy, dz: Math.sin(pitch),
      speed: shot.velocity * (player.submerged && !core ? .74 : 1), size: shot.size * (spread ? .66 : 1),
      color, hitsLeft: shot.pierce ?? 1, actors: new Set(), move,
    });
  }
  burst(player.x + Math.cos(yaw) * 18, player.y + Math.sin(yaw) * 18, core ? 9 : 3, color, 72, elevation);
  note(core ? 117 : 257, core ? .21 : .09, "triangle", .10, 0, 75);
}

function shotContact(projectile, section, span) {
  const x = section.x - projectile.x, y = section.y - projectile.y, z = section.elevation - projectile.elevation;
  const advance = x * projectile.dx + y * projectile.dy + z * projectile.dz;
  const sideways = x * x + y * y + z * z - advance * advance;
  const radius = section.radius + projectile.size;
  if (sideways > radius * radius) return Infinity;
  const radiusAlong = Math.sqrt(radius * radius - sideways);
  const contact = Math.max(0, advance - radiusAlong);
  return contact <= span && advance + radiusAlong >= 0 ? contact : Infinity;
}

function updateHunterShots(dt) {
  for (let i = hunterProjectiles.length - 1; i >= 0 && state === "play"; i--) {
    const shot = hunterProjectiles[i];
    const step = Math.min(shot.remaining, shot.speed * dt);
    if (step <= 0) continue;
    const wall = clearWeaponPath(shot.x, shot.y, shot.elevation, shot.dx, shot.dy, shot.dz, step);
    const limit = Math.min(step, wall);
    const contacts = [];
    for (const actor of [beast, ...wildlife]) {
      if (!actor || actor.phase === "down" || actor.faunaState?.buried || shot.actors.has(actor) ||
          distance(shot, actor) > beastReach(actor) + limit) continue;
      let first = Infinity, part;
      for (const section of shotSections(actor)) {
        const hit = shotContact(shot, section, limit);
        if (hit < first) { first = hit; part = section; }
      }
      if (part && first < wall) contacts.push({ actor, part, first });
    }
    contacts.sort((a, b) => a.first - b.first);
    for (const { actor, part, first } of contacts) {
      if (state !== "play" || !shot.hitsLeft) break;
      shot.hitsLeft--;
      shot.actors.add(actor);
      damageBeast(actor, { ...part, gap: distance(shot.origin, part), hitX: shot.x + shot.dx * first,
        hitY: shot.y + shot.dy * first, hitZ: shot.elevation + shot.dz * first }, shot.move, shot.origin);
    }
    if (wall <= step || !shot.hitsLeft || step >= shot.remaining) {
      if (wall <= step && shot.hitsLeft) burst(shot.x + shot.dx * wall, shot.y + shot.dy * wall, 4, shot.color,
        54, shot.elevation + shot.dz * wall);
      hunterProjectiles.splice(i, 1);
    } else {
      shot.x += shot.dx * step;
      shot.y += shot.dy * step;
      shot.elevation += shot.dz * step;
      shot.remaining -= step;
    }
  }
}

function combatResource() {
  const { weapon, charge, crystal, momentum, rounds, reloadAt, chainOpen, heat } = player;
  if (charge) {
    const level = Math.min(3, Math.floor((fieldTime - charge.started) / charge.move.hold * 3.125));
    return `${weapon.id === "bow" ? "引き絞り" : "蓄勢"} ${level}/3`;
  }
  if (weapon.id === "crossbow") return reloadAt ? "装填中" : `${guardHeld() ? "固定　" : ""}${rounds}/3`;
  if (weapon.id === "chain") return chainOpen ? "展開" : "連結";
  if (weapon.id === "cannon") {
    const core = crystalCores[crystal];
    const cost = momentum >= 2 ? weapon.special.heat : weapon.normal.heat;
    return `${core.name} ${momentum}/2${heat + cost * (core.cool ?? 1) > 1 ? "・冷却" : ""}`;
  }
  return weapon.gauge ? `${weapon.gauge.name} ${momentum}/${weapon.gauge.max}` : "";
}
