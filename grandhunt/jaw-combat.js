"use strict";

const jawModes = {
  dark: { threshold: 100, duration: 30, drain: 2.4, attack: 1.25, tempo: 1.15, fatigue: 3.25, restart: 25,
    fangCost: 9, crusherCost: 24, crusherDamage: 88, color: "#bc85ff" },
  light: { threshold: 70, duration: 12, drain: 5, attack: 1.35, tempo: 1.25, fatigue: 4.8, restart: 30,
    fangCost: 10, crusherCost: 35, crusherDamage: 92, color: "#ffdc8a" },
};

function gainJawEnergy(actor, amount) {
  const power = actor.jawPower;
  if (power && !power.remaining && !power.fatigue && actor.phase !== "jawRelease") {
    power.energy = Math.min(100, power.energy + amount * (actor.weaponParts?.chest < 0 ? .75 : 1));
  }
}

function jawDamage(actor, damage) {
  return actor.jawPower?.remaining > 0 ? Math.round(damage * jawModes[actor.quest.jaw].attack) : damage;
}

function updateJawPower(actor, dt, dist) {
  const { jawPower: power } = actor;
  const mode = jawModes[actor.quest.jaw];
  actor.jawPulse = Math.max(0, (actor.jawPulse ?? 0) - dt * 1.6);
  power.cooldown = Math.max(0, power.cooldown - dt);
  if (power.remaining > 0) {
    power.remaining = Math.max(0, power.remaining - dt);
    power.energy = Math.max(0, power.energy - mode.drain * dt);
    if (!power.remaining || power.energy <= 15) {
      power.remaining = 0;
      power.energy = 15;
      power.fatigue = true;
      power.cooldown = mode.restart;
    }
  } else if (!power.fatigue && dist < 490 * actor.quest.size) {
    gainJawEnergy(actor, dt * (actor.phase === "idle" ? 2.5 : 1.5));
  }
}

function beginJawSpecial(actor, move) {
  const asset = jawAssets.get(actor.kind);
  const attack = asset.attacks[move === "fatigue" ? "release" : move];
  const { clip } = attack;
  const mode = jawModes[actor.quest.jaw];
  actor.jawSpecial = { move, ...attack, powered: actor.jawPower.remaining > 0 };
  actor.phase = move === "fatigue" ? "recover" : move === "release" ? "jawRelease" : "jawWindup";
  actor.ironPath = null;
  actor.apexGuard = null;
  actor.ironClosePressure = 0;
  actor.tagged = false;
  if (move === "crusher") {
    actor.jawPower.usedCrusher = true;
    actor.jawPower.energy -= mode.crusherCost;
  } else if (move === "fang") {
    actor.jawPower.energy -= mode.fangCost;
    actor.jawPower.usedFang = true;
    actor.jawPower.fangAt = fieldTime + (actor.quest.jaw === "light" ? 5.6 : 8.0);
  }
  setIronjawMotion(actor, clip, move === "fatigue" ? asset.durations[clip] - 2.05 : 0);
  if (move !== "fatigue") note(move === "release" ? 53 : 82, .37, "triangle", .12, 0, 36);
}

function pickJawSpecial(actor, dist) {
  const mode = jawModes[actor.quest.jaw];
  const power = actor.jawPower;
  const scale = actor.quest.size;
  if (power.fatigue) {
    beginJawSpecial(actor, "fatigue");
    return true;
  }
  if (actor.phase !== "approach" || actor.timer > 0 || dist > 314 * scale) return false;
  if (!power.remaining && !power.cooldown && power.energy >= mode.threshold) {
    beginJawSpecial(actor, "release");
    return true;
  }
  const light = actor.quest.jaw === "light";
  const bearing = Math.abs(angleDelta(direction(actor, player), actor.angle));
  // A hunter directly underneath is handled by the existing stomp, crush or overhead bite.
  if (dist < 69 * scale || bearing > .63) return false;
  if (power.remaining && (power.usedFang || dist < 111 * scale) && !power.usedCrusher && power.energy >= mode.crusherCost &&
      dist >= 90 * scale && dist <= (light ? 259 : 163) * scale) {
    beginJawSpecial(actor, "crusher");
    return true;
  }
  if ((power.remaining || light && power.energy >= 48 && !power.cooldown) &&
      power.energy >= mode.fangCost && fieldTime >= (power.fangAt ?? 0) && dist >= 107 * scale && dist < 248 * scale) {
    beginJawSpecial(actor, "fang");
    return true;
  }
  return false;
}

function playJawSpecial(actor, dt, dist) {
  const { move, clip, pulseAt, introEnd, impacts, waveRange, powered } = actor.jawSpecial;
  const { durations } = jawAssets.get(actor.kind);
  const mode = jawModes[actor.quest.jaw];
  const previous = actor.motion.time;
  const power = actor.jawPower;
  if (move === "fatigue") {
    advanceIronjawMotion(actor, clip, dt * 2.05 / mode.fatigue);
    if (actor.motion.time >= durations[clip]) {
      power.fatigue = false;
      finishJawSpecial(actor, .22);
    }
    return;
  }

  const aimUntil = move === "crusher" ? .40 : .27;
  if (previous < aimUntil) aimBeast(actor, player, 3.6, Math.min(dt, aimUntil - previous));
  if (move === "release") {
    advanceIronjawMotion(actor, clip, dt);
    const time = actor.motion.time;
    actor.jawPulse = Math.max(actor.jawPulse ?? 0, .8 * smoothProgress(time / pulseAt));
    if (previous < pulseAt && time >= pulseAt) {
      power.remaining = mode.duration;
      power.usedCrusher = power.usedFang = false;
      burst(actor.x, actor.y, 12, mode.color, 115, heightAt(actor.x, actor.y) + 92);
      note(50, .48, "sawtooth", .09, 0, 27);
      shake = Math.max(shake, .33 * Math.max(0, 1 - dist / 900));
    }
    if (time >= introEnd) finishJawSpecial(actor, .20);
    return;
  }

  const impact = impacts.find(hit => hit + .16 >= previous) ?? impacts.at(-1);
  const delta = previous < impacts.at(-1) + .20 ?
    apexAttackDelta(previous, impact, dt, powered ? mode.tempo : 1) : dt;
  advanceIronjawMotion(actor, clip, delta);
  const time = actor.motion.time;
  for (const [index, hit] of impacts.entries()) {
    const end = hit + .11, start = hit - .04;
    if (time < start || previous >= end) continue;
    const origin = jawAssets.get(actor.kind).sample(clip, hit).find(section => section[3] === "jaw");
    const mouth = sectionPosition(actor, origin);
    if (previous < start) {
      actor.phase = "jawStrike";
      actor.tagged = false;
      actor.jawPulse = move === "crusher" ? 1.47 : 1;
      const ground = heightAt(mouth.x, mouth.y);
      burst(mouth.x, mouth.y, move === "crusher" ? 25 : 10, mode.color, 175, ground + origin[4] * .81);
      if (move === "crusher") burst(mouth.x, mouth.y, 17, "#88786f", 151, ground, true);
      note(move === "crusher" ? 70 : 124, move === "crusher" ? .32 : .13, "triangle", .16, 0, 36);
      shake = Math.max(shake, (move === "crusher" ? .59 : .22) * Math.max(0, 1 - dist / 830));
      if (waveRange) actor.jawWave = { ...mouth, angle: actor.angle, at: fieldTime, reach: waveRange,
        previous: 0, damage: Math.round((move === "crusher" ? 48 : 27) * (powered ? mode.attack : 1)), hit: false };
    }
    if (!actor.tagged && state === "play") {
      const from = jawAssets.get(actor.kind).sample(clip, Math.max(start, previous));
      const to = jawAssets.get(actor.kind).sample(clip, Math.min(end, time));
      const damage = move === "crusher" ? mode.crusherDamage : [58, 57, 68][index];
      // The release can run out during a move, after its energy has already been committed.
      sweptBeastContact(actor, from, to, ["head", "jaw"], powered ? Math.round(damage * mode.attack) : damage);
    }
  }
  if (time >= impacts.at(-1) + .22) actor.phase = "recover";
  if (time >= durations[clip]) finishJawSpecial(actor, .27);
}

function finishJawSpecial(actor, delay) {
  actor.jawSpecial = null;
  endIronjawAction(actor, delay);
}

function updateJawWave(actor) {
  const wave = actor.jawWave;
  if (!wave) return;
  const life = (fieldTime - wave.at) / .46;
  if (life >= 1) {
    actor.jawWave = null;
    return;
  }
  const distance = wave.reach * life;
  const dx = player.x - wave.x, dy = player.y - wave.y;
  const cos = Math.cos(wave.angle), sin = Math.sin(wave.angle);
  const forward = dx * cos + dy * sin, across = -dx * sin + dy * cos;
  if (!wave.hit && !actor.tagged && forward >= wave.previous - 21 && forward <= distance + 21 &&
      Math.abs(across) <= 31 + distance * .38 &&
      Math.abs(heightAt(player.x, player.y) - heightAt(wave.x, wave.y)) < 87) {
    hurtPlayer(actor, wave.damage, wave);
    wave.hit = actor.tagged;
  }
  wave.previous = distance;
}
