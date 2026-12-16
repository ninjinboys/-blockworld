"use strict";

const faunaHazards = [];
const faunaRush = { rush: 320, lunge: 228, erupt: 215, roll: 296, drag: 240, hop: 154, uppercut: 340, swoop: 285 };
const faunaAir = { lunge: 30, erupt: 49, hop: 101, swoop: 88 };
const faunaShot = {
  tongue: ["#c18d7c", .12], jet: ["#91dbee", .20], splash: ["#b0e7e9", .48],
  ember: ["#ff903a", .33], gust: ["#d4eadc", .64],
};
const faunaRadial = { slam: 139, hop: 82 };

function resetFauna(actor) {
  actor.faunaState = { action: null, progress: 0, altitude: 0, buried: actor.kind === "shark",
    camouflage: 0, shots: 0, pinnedUntil: 0 };
}

function populateFaunaPack(actors, leader, random) {
  if (!leader.quest.pack) return;
  leader.pack = leader.home;
  leader.leader = leader.kind === "wolf";
  const turn = random() * Math.PI * 2;
  const count = random() < .66 ? leader.quest.pack : 2;
  for (let index = 1; index < count; index++) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = turn + (attempt + index * 3.75) * .88;
      const radius = 95 + 22 * index + attempt * 9;
      const x = leader.x + Math.cos(angle) * radius;
      const y = leader.y + Math.sin(angle) * radius;
      if (!validFaunaHome(leader.quest, x, y) || actors.some(actor => distance({ x, y }, actor) < 74)) continue;
      const member = wildSpawn(leader.kind, { x, y }, angle);
      member.pack = leader.pack;
      actors.push(member);
      break;
    }
  }
}

function validFaunaHome(quest, x, y) {
  const point = { x, y };
  const clearance = quest.radius + 9;
  return x > world.minX + 90 && x < world.maxX - 90 && y > world.minY + 90 && y < world.maxY - 90 &&
    !nearestCamp(x, y, 440) && quest.habitats.includes(habitatAt(x, y)) && !isWater(x, y) &&
    !nearbyTrees(x, y, clearance + 72).some(tree => distance(point, tree) < clearance + tree.radius);
}

function seedFaunaHabitats() {
  const random = randomGenerator(wildSeed ^ 4784231);
  for (const kind of Object.keys(faunaRoster)) {
    const quest = quests[kind];
    const [x, y, angle] = quest.spawn;
    const start = random() * tau;
    const homeAngle = angle + random() - .5;
    for (let index = 0; index < 42; index++) {
      const yaw = start + index * 2.4;
      const radius = 375 + index * 13;
      const px = x + radius * Math.cos(yaw);
      const py = y + radius * Math.sin(yaw);
      if (!validFaunaHome(quest, px, py) || wildlifeNear({ x: px, y: py }, 235)) continue;
      const residents = wildlifeCell(Math.floor(px / wildCellSize), Math.floor(py / wildCellSize));
      const actor = wildSpawn(kind, { x: px, y: py }, homeAngle);
      residents.push(actor);
      populateFaunaPack(residents, actor, random);
      break;
    }
  }
}

function scavengeFauna(actor, dt) {
  const corpse = [...questCorpses.values(), ...wildlife].find(other => other.kind !== "hyena" &&
    other.phase === "down" && distance(actor, other) < 470 && distance(actor.home, other) < 575);
  if (!corpse) {
    if (actor.phase === "scavenge" || actor.phase === "feeding") {
      actor.phase = "idle";
      actor.walkDetour = null;
      actor.roamTimer = .7;
    }
    return false;
  }
  const offset = actor.homeAngle * 2;
  const target = { x: corpse.x + Math.cos(offset) * 59, y: corpse.y + Math.sin(offset) * 59 };
  if (distance(actor, target) > 20) {
    if (actor.phase !== "scavenge") actor.walkDetour = null;
    actor.phase = "scavenge";
    steerWalkBeast(actor, target, 102, dt);
  } else {
    actor.phase = "feeding";
    aimBeast(actor, corpse, 5, dt);
  }
  return true;
}

function faunaGuardDamage(actor, section, damage, from) {
  if (actor.phase === "recover") return damage;
  if (actor.kind === "armadillo" && actor.faunaState.action === "roll") return Math.round(damage * .32);
  if (actor.kind !== "crab") return damage;
  const bearing = angleDelta(direction(actor, from), actor.angle);
  return (section.part === "shield" || (bearing < -.24 && bearing > -1.72)) ? Math.round(damage * .42) : damage;
}

function chooseFaunaMove(actor, dist) {
  const moves = actor.quest.moves;
  if (actor.kind === "wolf") {
    const busy = actor.pack && wildlife.some(other => other !== actor && other.pack === actor.pack &&
      (other.phase === "windup" || other.phase === "active"));
    if (busy) return;
  }
  if (actor.kind === "scorpion" && fieldTime < actor.faunaState.pinnedUntil) {
    return moves.find(move => move[0] === "sting" && dist < move[5]);
  }
  if (actor.kind === "bear" && actor.attackCount % 3 === 1) {
    const log = moves.find(move => move[0] === "log");
    const tree = nearbyTrees(actor.x, actor.y, 168).find(candidate => distance(candidate, actor) < 133);
    if (tree && dist < log[5]) return log;
  }
  const available = moves.filter(([name, , , , , reach]) =>
    name !== "log" && dist < reach && (!(name in faunaShot) || dist > 88 || actor.kind === "chameleon") &&
    (!(name in faunaRush) || dist > 68 || actor.kind === "shark"));
  return available[actor.attackCount % available.length];
}

function faunaPursuit(actor, dt, dist) {
  let target = player;
  let speed = actor.quest.speed;
  const side = actor.turn;
  if (actor.kind === "croc" && !isWater(actor.x, actor.y) && dist > 148) {
    const river = continent.nearestRiver(actor.x, actor.y);
    const yaw = river ? direction(actor, river) : direction(actor, player);
    for (const shift of [0, .65, -.65, 1.38, -1.38]) {
      const water = { x: actor.x + Math.cos(yaw + shift) * 112, y: actor.y + Math.sin(yaw + shift) * 112 };
      if (!isWater(water.x, water.y)) continue;
      target = water;
      break;
    }
  } else if (actor.kind === "wolf" || actor.kind === "hyena" || actor.kind === "crab") {
    const yaw = direction(player, actor) + side * (actor.kind === "wolf" ? .64 : .97);
    const radius = actor.kind === "crab" ? 112 : actor.kind === "hyena" ? 84 : 111;
    target = { x: player.x + Math.cos(yaw) * radius, y: player.y + Math.sin(yaw) * radius };
    if (dist > 245) target = player;
  } else if (actor.kind === "croc" && isWater(actor.x, actor.y)) speed *= 1.6;
  const travel = distance(actor, target);
  if (target !== player && (actor.kind === "crab" || actor.kind === "hyena")) {
    if (actor.wild) {
      steerWildBeast(actor, target, speed, dt, 7, player);
      return;
    }
    aimBeast(actor, player, 7, dt);
    if (travel > 13) {
      const yaw = direction(actor, target);
      const stride = Math.min(travel, speed*dt);
      const start = { x: actor.x, y: actor.y };
      solidMove(actor, Math.cos(yaw)*stride, Math.sin(yaw)*stride, actor.quest.radius);
      actor.pace += distance(actor, start)*.085;
    }
  } else if (travel > 16) steerWalkBeast(actor, target, speed, dt, 7);
  else aimBeast(actor, player, 6, dt);
}

function faunaConnect(actor, reach, spread, radial = false) {
  const gap = distance(actor, player);
  const angle = Math.abs(angleDelta(direction(actor, player), actor.angle));
  if (gap > reach + 10 || (!radial && gap > actor.quest.radius + 12 && angle > spread)) return false;
  const before = player.health;
  const { action, move } = actor.faunaState;
  if (action in faunaShot) {
    const vx = (player.x - actor.x) / (gap || 1);
    const vy = (player.y - actor.y) / (gap || 1);
    const center = { x: (actor.x + player.x)/2, y: (actor.y + player.y)/2 };
    const blocked = nearbyTrees(center.x,center.y,gap/2+53).some(tree => {
      const dx = tree.x-actor.x, dy = tree.y-actor.y;
      const along = dx*vx+dy*vy;
      return along > actor.quest.radius && along < gap && Math.abs(dx*vy-dy*vx) < tree.radius;
    });
    if (blocked) return false;
  }
  hurtPlayer(actor, Math.round(move[4] * (actor.leader ? 1.16 : 1)), actor);
  if (player.health >= before || state !== "play") return false;
  if (action === "sting") {
    player.poisonUntil = fieldTime + 4.4;
    player.poisonTick = fieldTime + .85;
    floating("毒", player.x, player.y - 40, "#dcb9e4");
  }
  if (actor.kind === "sabertooth" && action === "bite") {
    player.chillUntil = fieldTime + 3;
    floating("冷え", player.x, player.y - 42, "#cdf5ff");
  }
  if (action === "drag" || action === "swallow" || actor.kind === "scorpion" && action === "pincer") {
    const yaw = direction(player, actor);
    const drag = action === "drag" ? 78 : 56;
    solidMove(player, Math.cos(yaw) * drag, Math.sin(yaw) * drag, 13);
    if (action === "pincer") actor.faunaState.pinnedUntil = fieldTime + 3;
    player.stunned = action === "swallow" ? .54 : .4;
  }
  return true;
}

function faunaDischarge(actor, tint, reach, action) {
  const end = Math.max(40, Math.min(reach, distance(actor, player)));
  for (let along = 51; along <= end + 18; along += 25) {
    const x = actor.x + Math.cos(actor.angle) * along;
    const y = actor.y + Math.sin(actor.angle) * along;
    burst(x, y, action === "tongue" ? 2 : 5, tint, 44 + along * .37);
    if (action === "ember" && along > 65 && !isWater(x, y)) {
      faunaHazards.push({ x, y, actor, remaining: 2.65, sparks: 0 });
    }
  }
}

function updateFaunaEffects(dt) {
  if (player.poisonUntil > fieldTime && player.poisonTick <= fieldTime) {
    player.poisonTick = fieldTime + .9;
    player.health = Math.max(0, player.health - 3);
    floating("−3", player.x, player.y - 23, "#dcb9e4");
    if (!player.health) {
      endHunt(false);
      return;
    }
  }
  for (let index = faunaHazards.length - 1; index >= 0; index--) {
    const patch = faunaHazards[index];
    patch.remaining -= dt;
    patch.sparks -= dt;
    if (patch.remaining <= 0) {
      faunaHazards.splice(index, 1);
      continue;
    }
    if (patch.sparks <= 0) {
      burst(patch.x, patch.y, 2, "#ef7532", 39);
      patch.sparks = .18;
    }
    if (fieldTime >= (player.scorchAt ?? 0) && distance(player, patch) < 27 && player.hurt <= 0) {
      player.scorchAt = fieldTime + .8;
      const source = { ...patch.actor, tagged: false };
      hurtPlayer(source, 7, patch);
      if (state !== "play") return;
    }
  }
}

function removeFaunaHazards(actor) {
  for (let i = faunaHazards.length - 1; i >= 0; i--) {
    if (faunaHazards[i].actor === actor) faunaHazards.splice(i, 1);
  }
}

function finishFaunaMove(actor) {
  const motion = actor.faunaState;
  actor.phase = "recover";
  actor.timer = motion.move[3];
  motion.startAltitude = motion.altitude;
  motion.progress = 0;
  motion.buried = false;
}

function updateFaunaBeast(actor, dt, dist) {
  const motion = actor.faunaState;
  if (actor.kind === "croc") actor.inWater = isWater(actor.x, actor.y);
  if (actor.kind === "chameleon") {
    const concealed = actor.phase === "idle" || actor.phase === "approach";
    motion.camouflage = clamp(motion.camouflage + dt * (concealed ? 1.15 : -3.55), 0, 1);
  }
  if (actor.phase === "recover") {
    motion.progress = clamp(1 - actor.timer / motion.move[3], 0, 1);
    motion.altitude = motion.startAltitude * (1 - smoothProgress(motion.progress));
    if (actor.timer <= 0) {
      actor.phase = "approach";
      motion.action = null;
      motion.progress = 0;
      motion.buried = actor.kind === "shark";
    }
    return;
  }
  if (actor.phase === "windup") {
    motion.progress = clamp(1 - actor.timer / motion.move[1], 0, 1);
    if (motion.progress < .75) aimBeast(actor, player, 6.4, dt);
    if (motion.action === "swoop") motion.altitude = 135 * smoothProgress(motion.progress);
    if (motion.action === "erupt" && motion.progress > .78) motion.buried = false;
    if (actor.timer <= 0) {
      actor.phase = "active";
      actor.timer = motion.move[2];
      actor.tagged = false;
      motion.progress = 0;
    }
    return;
  }
  if (actor.phase === "active") {
    const { action, move } = motion;
    const p = motion.progress = clamp(1 - actor.timer / move[2], 0, 1);
    const speed = faunaRush[action];
    if (action === "swoop") motion.altitude = 135 * (1 - smoothProgress(p / .86));
    else if (faunaAir[action]) motion.altitude = Math.sin(p * Math.PI) * faunaAir[action];
    if (speed) {
      const before = { x: actor.x, y: actor.y };
      walkBeast(actor, speed * (.76 + .32 * Math.sin(p * Math.PI)), dt);
      if (distance(before, actor) < speed * dt * .16 && ["rush", "roll", "uppercut"].includes(action)) {
        burst(actor.x, actor.y, 10, "#c7a779", 67);
        finishFaunaMove(actor);
        return;
      }
    }
    const shot = faunaShot[action];
    if (shot && p > .23 && !motion.shots) {
      faunaDischarge(actor, shot[0], move[5], action);
      motion.shots++;
    }
    const contact = speed ? p > .18 && motion.altitude < 57 : p >= .24 && p < .88;
    if (!actor.tagged && contact) {
      const reach = speed ? actor.quest.sections.at(-1)[0] + actor.quest.sections.at(-1)[1] + 9 : move[5];
      if ((!shot || motion.shots) && (action !== "hop" || p > .77)) {
        faunaConnect(actor, faunaRadial[action] ?? reach, shot?.[1] ?? 1.06, action in faunaRadial || action === "roll");
      }
    }
    if ((action === "slam" || action === "hop" || action === "erupt" || action === "uppercut") && p > .77 && !motion.shots) {
      burst(actor.x + Math.cos(actor.angle) * 53, actor.y + Math.sin(actor.angle) * 53,
        14, action === "uppercut" ? "#ed9850" : "#bba484", 135);
      motion.shots++;
    }
    if (actor.timer <= 0) finishFaunaMove(actor);
    return;
  }

  if (dist > actor.quest.alert && !actor.engaged) return;
  const move = chooseFaunaMove(actor, dist);
  if (move && Math.abs(angleDelta(direction(actor, player), actor.angle)) < 1.12) {
    actor.phase = "windup";
    actor.timer = move[1];
    actor.attackCount++;
    actor.turn = actor.attackCount % 2 ? 1 : -1;
    Object.assign(motion, { action: move[0], move, progress: 0, shots: 0 });
    return;
  }
  actor.phase = "approach";
  if (move) aimBeast(actor, player, 7, dt);
  else faunaPursuit(actor, dt, dist);
}
