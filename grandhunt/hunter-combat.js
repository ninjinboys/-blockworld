"use strict";

const hunterProjectiles = [];
const guardHeld = () => touch.guard || keys.has("KeyK");

function equipHunter(weapon, crystal = "fire") {
  crystal = weapon.forgeCore ?? crystal;
  Object.assign(player, {
    weapon, crystal, core: weapon.id === "cannon" ? crystalCores[crystal] : null,
    swing: weapon.normal, attack: 0, attackId: 0, nextStrike: 0, charge: null,
    guard: false, dodge: 0, momentum: 0, momentumAt: fieldTime, gainedMomentum: false,
    parryUntil: 0, riposteUntil: 0, chainOpen: false, chainSwitch: 0, weaponFocus: 0,
    rounds: 3, reloadAt: 0, heat: 0, actionAt: null, braced: false, heldAttack: null, queuedMove: null,
    comboStep: 0, comboUntil: 0, readyUntil: 0, hitPause: 0, slip: null, partFocus: null, stance: "",
    forgedCharge: 0, forgedLastContact: -Infinity, forgedAwakeUntil: 0, forgedCoolUntil: 0, lastEvadeAt: -Infinity,
  });
  equippedWeaponLabel.textContent = weapon.name;
  const action = weapon.guard?.label ?? weapon.action;
  guardButton.hidden = !action;
  if (action) {
    guardButton.textContent = action;
    const use = weapon.id === "chain" ? "を切り替える" : weapon.guard?.parry ? "（攻撃に合わせて押す）" :
      weapon.id === "crossbow" ? "（長押しで固定・短く押して装填）" : weapon.auxiliary && !weapon.repeatAction ? "" : "（長押し）";
    guardButton.setAttribute("aria-label", action + use);
  }
  const evadeButton = byId("screen-dodge");
  evadeButton.textContent = weapon.evade.label;
  evadeButton.toggleAttribute("data-wide", weapon.evade.label.length > 3);
  evadeButton.setAttribute("aria-label", weapon.evade.label + "（回避）");
  specialButton.setAttribute("aria-label", "必殺技「" + weapon.special.name + "」");
  specialButton.title = weapon.special.name;
}

function chooseHunterMove(command, movement) {
  const weapon = player.weapon;
  if (command === "special") return { move: weapon.special };
  if (command === "action") return { move: weapon.auxiliary };
  if (player.dodge > 0) return { move: weapon.fromEvade };
  if (fieldTime < player.riposteUntil && weapon.counter) return { move: weapon.counter };
  if (guardHeld() && weapon.guarded && player.momentum >= (weapon.guarded.requires ?? 0)) return { move: weapon.guarded };
  if (movement && weapon.directional) return { move: weapon.directional };
  const first = player.chainOpen ? weapon.extended : weapon.normal;
  const followups = player.chainOpen ? weapon.extendedFollowups : weapon.followups;
  const step = fieldTime < player.comboUntil && followups ? player.comboStep % (followups.length + 1) : 0;
  return { move: step ? followups[step - 1] : first, step: step + 1 };
}

function weaponStamina(move) {
  const linked = player.weapon.id === "twinblades" && player.momentum >= 3 && !move.special;
  return move.stamina + (linked ? 2 : 0);
}

function weaponReady(move) {
  const { weapon, stamina, momentum, rounds, heat, crystal } = player;
  return stamina >= weaponStamina(move) && momentum >= (move.requires ?? 0) &&
    (weapon.id !== "crossbow" || (!player.reloadAt && rounds >= (move.rounds ?? 1))) &&
    (weapon.id !== "cannon" || heat + move.heat * (crystalCores[crystal].cool ?? 1) <= 1);
}

function addWeaponMomentum(amount) {
  if (!player.weapon.gauge) return;
  player.momentum = clamp(player.momentum + amount, 0, player.weapon.gauge.max);
  player.momentumAt = fieldTime;
}

function canCancelHunterMove() {
  if (!player.attack) return true;
  if (player.hitPause > 0) return false;
  const { swing, weapon } = player;
  const spent = swing.duration - player.attack;
  return spent >= Math.max(swing.hits.at(-1) + .05, swing.duration * (swing.commit ?? (weapon.quickCancel ? .42 : .64)));
}

function pressWeaponGuard() {
  if (state !== "play" || player.stunned > 0) return;
  if (!player.carving?.saving) player.carving = null;
  const { weapon } = player;
  if (weapon.id === "crossbow") player.actionAt = fieldTime;
  if (weapon.auxiliary) {
    requestHunterMove("action");
    return;
  }
  if (player.dodge > 0 || !canCancelHunterMove()) return;
  if (weapon.id === "chain" && fieldTime >= player.chainSwitch) {
    player.attack = 0;
    player.chainOpen = !player.chainOpen;
    player.chainSwitch = fieldTime + .24;
    player.comboStep = 0;
    note(214, .12, "triangle", .07, 0, 136);
  }
  if (weapon.id === "greatsword") player.charge = null;
  if (weapon.guard?.parry && !player.charge) {
    const aim = battleTarget(123)?.section;
    if (aim) player.angle = direction(player, aim);
    const sign = Math.sin(angleDelta(moveDirection()?.angle ?? player.angle + Math.PI / 2, player.angle)) < 0 ? -1 : 1;
    const [distance, offset] = weapon.guard.slip;
    player.attack = 0;
    player.parryUntil = fieldTime + weapon.guard.parry;
    player.slip = { start: fieldTime, end: player.parryUntil, angle: player.angle + offset * sign, distance };
    player.queuedMove = null;
  } else if (weapon.quickCancel && guardHeld() && weapon.guard) {
    player.attack = 0;
  }
}

function releaseWeaponGuard(cancel = false) {
  if (!player) return;
  if (!cancel && state === "play" && player.weapon.id === "crossbow" && player.actionAt !== null &&
      fieldTime - player.actionAt < .28 && !player.attack && !player.dodge && !player.stunned &&
      !player.reloadAt && player.rounds < 3) {
    player.reloadAt = fieldTime + 1.12;
    note(169, .13, "triangle", .08, 0, 113);
  }
  player.actionAt = null;
  player.braced = false;
}

function beginHunterAttack(special = false, input = null) {
  if (state !== "play") return;
  if (!special && player.weapon.repeat && input !== null) player.heldAttack = input;
  requestHunterMove(special ? "special" : "normal", input);
}

function requestHunterMove(command, input = null, buffer = true) {
  if (state !== "play" || player.stunned > 0 || (player.dodge && command !== "normal")) return false;
  if (!player.carving?.saving) player.carving = null;
  const { weapon, charge } = player;
  if ((charge && !(weapon.id === "bow" && command === "action")) ||
      (weapon.guard && !weapon.guard.attack && fieldTime >= player.riposteUntil &&
        (weapon.guard.parry ? fieldTime < player.parryUntil : guardHeld()))) return false;
  if (player.attack > 0 || fieldTime < player.chainSwitch) {
    if (buffer && player.attack <= .24) player.queuedMove = { command, input, until: fieldTime + .31 };
    return false;
  }
  if (player.dodge > 0 && (player.evadeAttacked || !weapon.fromEvade)) return false;
  const { move, step } = chooseHunterMove(command, moveDirection());
  if (!move || !weaponReady(move)) return false;
  player.queuedMove = null;
  if (move.hold && input !== null) {
    player.charge = { move, input, started: fieldTime, level: 0 };
  } else {
    const chargeLevel = charge?.level ?? 0;
    player.charge = null;
    if (player.dodge > 0) player.evadeAttacked = true;
    startHunterMove(move, chargeLevel, step);
  }
  return true;
}

function releaseHunterAttack(input, cancel = false) {
  if (player?.heldAttack === input) player.heldAttack = null;
  if (player?.queuedMove?.input === input) {
    if (cancel) player.queuedMove = null;
    else player.queuedMove.input = null;
  }
  const charge = player?.charge;
  if (!charge || charge.input !== input) return;
  player.charge = null;
  if (!cancel && state === "play" && player.stunned <= 0 && weaponReady(charge.move)) {
    startHunterMove(charge.move, charge.level);
  }
}

function startHunterMove(move, chargeLevel, step = 0) {
  const { weapon, momentum, swimming, crystal } = player;
  const forged = forgedAttack(move);
  const series = forged?.recipe.series;
  const braced = player.braced && weapon.id === "crossbow";
  const core = weapon.id === "cannon" ? crystalCores[crystal] : null;
  const tempo = !move.special && weapon.gauge?.tempo && momentum >= weapon.gauge.max ? weapon.gauge.tempo : 1;
  const timing = tempo * (swimming ? 1 + (9 - weapon.swim) * .043 : 1) * (forged?.tempo ?? 1);
  const remainingWindup = move.hold ? chargeLevel / 3 * Math.max(0, move.hits[0] - (move.shot ? .07 : .16)) : 0;
  const aim = move.shot ? camera.yaw : move.manual && player.guard ? player.angle : moveDirection()?.angle ?? player.angle;
  const reach = move.reach * (core?.range ?? 1) * (braced ? 1.13 : 1) * (swimming ? .744 + weapon.swim * .0285 : 1) *
    (weapon.id === "glaive" && momentum >= 3 ? 1.14 : 1) * (forged?.reach ?? 1);
  const aimReach = Math.max(104, reach + 30);
  const assist = weapon.id === "sword" ? null : { ...move, reach: aimReach, arc: move.manual ? .32 : 1.42, facing: aim };
  const target = move.shot ? aimHunterShot(reach, aim) : battleTarget(aimReach, assist);
  const point = target?.section;
  const difference = point ? angleDelta(direction(player, point), aim) : 0;
  player.angle = aim + (move.manual ? clamp(difference, -.16, .16) : difference);
  player.guard = Boolean(weapon.guard?.attack && guardHeld());
  player.swing = {
    ...move, reach, core, braced, chargeLevel, forged,
    partDamage: (move.partDamage ?? 0) + (series?.partDamage ?? 0) + (series?.elements?.includes("earth") ? 14 : 0),
    pierceArmor: Math.max(move.pierceArmor ?? 0, series?.pierce ?? 0),
    stun: (move.stun ?? 0) + (series?.stun ?? 0),
    bind: move.bind ? move.bind + (series?.bind ?? 0) : undefined,
    prepared: move.hold && chargeLevel ? .48 + .17 * chargeLevel : 0,
    aimPitch: move.shot && point ? Math.atan2(point.elevation - hunterCombatHeight(), distance(player, point)) : 0,
    duration: (move.duration - remainingWindup) * timing, hits: move.hits.map(hit => (hit - remainingWindup) * timing),
    speed: braced || move.planted && chargeLevel >= 2 ? 0 : move.speed ?? 172,
    advance: braced && move.advance ? [move.advance[0] * .4, ...move.advance.slice(1)] : move.advance,
    damageScale: move.damageScale * (1 + (move.chargePower ?? 0) * chargeLevel / 3) *
      (braced ? 1.21 : 1) * (core?.power ?? 1) * (forged?.power ?? 1),
  };
  player.attack = player.swing.duration;
  player.attackId++;
  player.nextStrike = 0;
  player.comboStep = step;
  player.comboUntil = fieldTime + player.attack + .50;
  player.readyUntil = fieldTime + player.attack + 1.24;
  player.hitPause = 0;
  player.slip = null;
  player.gainedMomentum = false;
  player.stamina -= weaponStamina(move);
  if (move.requires) player.momentum -= move.requires;
  player.riposteUntil = 0;
  if (move.special) note(113, .42, "triangle", .10, 0, 202);
  else if (!move.shot) note(move.stun ? 156 : 208, .13, "triangle", .075, 0, 63);
}

function updateHunterWeapon(dt) {
  const { weapon, charge } = player;
  if (weapon.crafted?.kind === "ember" && fieldTime - player.forgedLastContact > 1.3) {
    player.forgedCharge = Math.max(0, player.forgedCharge - dt * .94);
  }
  if (charge && charge.level < 3) {
    const level = Math.min(3, Math.floor((fieldTime - charge.started) / charge.move.hold * 3.125));
    if (level > charge.level) note(weapon.id === "bow" ? 288 + 55 * level : 85 + 36 * level, .09, "triangle", .065);
    charge.level = level;
  }
  if (weapon.gauge?.expire && fieldTime - player.momentumAt > weapon.gauge.expire && !player.attack) {
    if (player.momentum > 0) addWeaponMomentum(-1);
  }
  if (player.reloadAt && fieldTime >= player.reloadAt) {
    player.rounds = 3;
    player.reloadAt = 0;
  }
  const standing = !player.attack && !player.dodge && !player.stunned;
  player.braced = weapon.id === "crossbow" && guardHeld() && player.actionAt !== null &&
    fieldTime - player.actionAt >= .28 && !player.reloadAt && !player.dodge && !player.stunned;
  const working = (weapon.id === "stake" || weapon.id === "cannon") && guardHeld() && standing;
  const cooling = working && weapon.id === "cannon" && player.heat > .25;
  const setting = weapon.id === "crossbow" && guardHeld() && player.actionAt !== null && standing;
  player.stance = cooling ? "cooling" : working ? "charge" : player.reloadAt ? "reload" :
    player.braced ? "brace" : setting ? "setting" : "";
  if (weapon.id === "cannon") player.heat = Math.max(0, player.heat - dt * (cooling ? .86 : player.attack > 0 ? .13 : .32));
  player.weaponFocus = working && !cooling && player.momentum < weapon.gauge.max ? player.weaponFocus + dt : 0;
  if (player.weaponFocus >= (weapon.id === "stake" ? .56 : .82)) {
    addWeaponMomentum(1);
    player.weaponFocus = 0;
  }
}

function continueHunterMoves() {
  if (state !== "play" || player.attack > 0 || player.charge) return;
  const queued = player.queuedMove;
  if (queued && (fieldTime >= player.chainSwitch || fieldTime >= queued.until)) {
    player.queuedMove = null;
    if (fieldTime < queued.until && requestHunterMove(queued.command, queued.input, false)) return;
  }
  if (player.heldAttack !== null) requestHunterMove("normal", null, false);
  else if (player.weapon.repeatAction && guardHeld()) requestHunterMove("action", null, false);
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
  const armored = (actor.quest.jaw || actor.kind === "magragan" || actor.kind === "zegrado") && base === 15;
  const multiplier = 1 + (broken ? .23 : 0) + (armored ? (move.pierceArmor ?? 0) * .45 : 0);
  const reaping = move.reaping && section.gap < 37 ? .64 : optimal && broadside ? 1.29 : 1;
  const elements = move.forged?.recipe.series.elements;
  const affinity = forgeSeries[actor.kind]?.elements ?? [];
  const opposing = elements?.includes("dark") && actor.kind === "alsgar" || elements?.includes("light") && actor.kind === "ironjaw";
  const same = elements?.length && elements.every(key => affinity.includes(key));
  const elemental = (opposing ? 1.26 : same ? 1.025 : elements?.length ? 1.105 : 1) +
    (move.forged?.radiant ? .30 * (opposing ? .26 : same ? .025 : .105) : 0);
  const discharge = move.forged?.discharge && !move.forged.contacted ? (move.forged.recipe.kind === "magragan" ? .72 : .40) : 0;
  const damage = Math.round(base * (move.damageScale * multiplier * reaping * elemental + discharge));
  const guarded = actor.quest.fauna ? faunaGuardDamage(actor, section, damage, origin) : damage;
  return Math.max(1, Math.round(guarded + (damage - guarded) * (broken ? 1 : move.pierceArmor ?? 0)));
}

function onWeaponContact(actor, section, move) {
  const gauge = player.weapon.gauge;
  if (player.weapon.id === "axe") player.partFocus = { actor, part: section.part };
  if (gauge && gauge.gainOnHit !== false && !move.special && !move.requires && !player.gainedMomentum) {
    addWeaponMomentum(1);
    player.gainedMomentum = true;
  }
  if (move.core?.returnStamina) player.stamina = Math.min(100, player.stamina + move.core.returnStamina);
  onForgedContact(actor, section, move);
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

function forgedAttack(move) {
  const recipe = player.weapon.crafted;
  if (!recipe) return null;
  const { kind, series } = recipe;
  const charged = player.forgedCharge >= 5;
  const energized = kind === "zegrado" && charged;
  const postEvade = kind === "scarlet" && fieldTime - player.lastEvadeAt < 1.35;
  const heat = kind === "ember" ? 1 + player.forgedCharge * .041 : 1;
  const awakened = kind === "ironjaw" && fieldTime < player.forgedAwakeUntil ? 1.21 : 1;
  const elements = series.elements ?? [];
  const radiant = kind === "alsgar" && fieldTime < player.forgedAwakeUntil;
  return {
    recipe, radiant, power: series.power * heat * awakened * (postEvade ? 1.22 : 1) * (energized ? 1.08 : 1) * (radiant ? 1.10 : 1),
    tempo: (series.tempo ?? 1) * (energized ? .84 : 1) / (radiant ? 1.10 : 1),
    reach: (postEvade ? 1.16 : 1) * (elements.includes("water") && player.swimming ? 1.14 : 1) * (kind === "owl" ? 1.1 : 1),
    color: forgeAffinity[elements[0]]?.color ?? (kind === "magragan" ? "#ffae58" : null),
    discharge: charged && move.special && (kind === "magragan" || kind === "zegrado"),
  };
}

function onForgedEvade() {
  player.lastEvadeAt = fieldTime;
  if (player.weapon.crafted?.kind === "zegrado") player.forgedCharge = Math.min(5, player.forgedCharge + .7);
}

function onForgedContact(actor, section, move) {
  const forged = move.forged;
  if (!forged) return;
  const { kind, series } = forged.recipe;
  if (series.elements?.includes("ice")) actor.weaponChillUntil = fieldTime + 1.65;
  if (series.poison && actor.health > 0 && fieldTime >= (actor.weaponPoisonUntil ?? 0)) {
    actor.weaponPoison = (fieldTime < (actor.weaponPoisonBuildUntil ?? 0) ? actor.weaponPoison ?? 0 : 0) + (move.special || move.requires ? 2 : 1);
    actor.weaponPoisonBuildUntil = fieldTime + 9;
    if (actor.weaponPoison >= 3 + (actor.weaponPoisonings ?? 0) + Number(actor.quest.danger >= 7)) {
      actor.weaponPoison = 0;
      actor.weaponPoisonings = (actor.weaponPoisonings ?? 0) + 1;
      actor.weaponPoisonUntil = fieldTime + 6;
      actor.weaponPoisonTick = fieldTime + .85;
      floating("毒", section.x, section.y - 10, "#ccb2e8", section.hitZ);
    }
  }
  if (forged.contacted) return;
  forged.contacted = true;
  if (kind === "alsgar" && fieldTime >= player.forgedCoolUntil) {
    const strong = move.special || move.chargeLevel >= 3 || move.requires || (player.weapon.counter && move.name === player.weapon.counter.name);
    if (strong && player.forgedCharge >= 5) {
      player.forgedCharge = 0;
      player.forgedAwakeUntil = fieldTime + 8;
      player.forgedCoolUntil = player.forgedAwakeUntil + 35;
      burst(section.x, section.y, 15, forged.color, 165, section.hitZ);
      floating("煌脈活性", section.x, section.y - 13, forged.color, section.hitZ);
    } else player.forgedCharge = Math.min(5, player.forgedCharge + 1);
  }
  if (forged.discharge) {
    player.forgedCharge = 0;
    if (kind === "magragan") player.forgedCoolUntil = fieldTime + 4.5;
    const { hitX = section.x, hitY = section.y, hitZ } = section;
    burst(hitX, hitY, 24, forged.color, 215, hitZ ?? (player.swimming ? section.elevation : undefined));
    floating(kind === "magragan" ? "爆熱" : "放電", hitX, hitY - 9, forged.color, hitZ);
    shake = Math.max(shake, .24);
  } else if (kind === "ember" || kind === "zegrado" || kind === "ironjaw" && fieldTime >= player.forgedAwakeUntil ||
      kind === "magragan" && fieldTime >= player.forgedCoolUntil) {
    player.forgedLastContact = fieldTime;
    player.forgedCharge = Math.min(5, player.forgedCharge + 1);
    if (kind === "ironjaw" && player.forgedCharge >= 5) {
      player.forgedCharge = 0;
      player.forgedAwakeUntil = fieldTime + 9;
      floating(forged.recipe.ability, section.x, section.y - 13, forged.color, section.hitZ);
    }
  }
}

function updatePoison(actor) {
  if (!(fieldTime < actor.weaponPoisonUntil && fieldTime >= actor.weaponPoisonTick)) return false;
  actor.weaponPoisonTick = fieldTime + 1;
  const damage = actor.quest.danger >= 7 ? 21 : 5;
  actor.health = Math.max(0, actor.health - damage);
  floating(String(damage), actor.x, actor.y, "#ccb2e8", actor.kind === "zegrado" ? actor.elevation + 28 : undefined);
  if (actor.health > 0) return false;
  actor.weaponPoisonUntil = 0;
  finishBeastDefeat(actor);
  return true;
}

function forgedWeaponResource() {
  const kind = player.weapon.crafted?.kind;
  if ((kind === "ironjaw" || kind === "alsgar") && fieldTime < player.forgedAwakeUntil) return player.weapon.crafted.ability;
  if (kind === "magragan" && fieldTime < player.forgedCoolUntil) return "排熱中";
  const label = kind === "zegrado" ? "蓄電" : kind === "magragan" || kind === "ember" ? "蓄熱" : kind === "ironjaw" ? "闇脈" : kind === "alsgar" ? "煌脈" : "";
  return label && player.forgedCharge > 0 ? `${label} ${Math.ceil(player.forgedCharge)}/5` : "";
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
  const facing = shot.channel ? player.angle + clamp(angleDelta(camera.yaw, player.angle), -.32, .32) :
    move.pose === "drawStep" || move.pose === "drawSpread" ? camera.yaw : player.angle;
  const target = aimHunterShot(move.reach, facing)?.section;
  const yaw = target ? direction(player, target) : facing;
  const pitch = target ? Math.atan2(target.elevation - elevation, distance(player, target)) : 0;
  move.aimPitch = pitch;
  const color = move.forged?.color ?? core?.color ?? (move.special ? "#ffce83" : "#fff1c8");
  if (player.weapon.id === "crossbow") {
    player.rounds -= move.rounds ?? 1;
    if (player.rounds === 0) player.reloadAt = fieldTime + 1.62;
  }
  if (core && player.nextStrike === 0) {
    player.heat = Math.min(1, player.heat + move.heat * (core.cool ?? 1));
    if (!move.special) addWeaponMomentum(1);
  }
  const fan = shot.spread ?? core?.spread;
  for (const spread of fan ? [0, -fan, fan] : [0]) {
    const dx = Math.cos(yaw + spread) * Math.cos(pitch), dy = Math.sin(yaw + spread) * Math.cos(pitch);
    hunterProjectiles.push({
      ...origin, elevation, origin, remaining: move.reach, dx, dy, dz: Math.sin(pitch),
      speed: shot.velocity * (player.submerged && !core ? .74 : 1), size: shot.size * (spread ? .66 : 1),
      color, streak: shot.channel ? 86 : 14, hitsLeft: shot.pierce ?? 1, actors: new Set(), move,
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
    return `${weapon.id === "bow" ? "引き絞り" : "蓄勢"} ${charge.level}/3`;
  }
  if (weapon.id === "crossbow") return reloadAt ? "装填中" :
    `${player.braced ? "固定　" : player.stance === "setting" ? "固定中　" : ""}${rounds}/3`;
  if (weapon.id === "chain") return chainOpen ? "展開" : "連結";
  if (weapon.id === "cannon") {
    const core = crystalCores[crystal];
    const cost = momentum >= 2 ? weapon.special.heat : weapon.normal.heat;
    const status = player.stance === "charge" && momentum < 2 ? "・蓄積" :
      player.stance === "cooling" || heat + cost * (core.cool ?? 1) > 1 ? "・冷却" : "";
    return `${core.name} ${momentum}/2${status}`;
  }
  return weapon.gauge ? `${weapon.gauge.name} ${momentum}/${weapon.gauge.max}` : player.attack > 0 ? player.swing.name : "";
}
