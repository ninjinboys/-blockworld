"use strict";

const byId = (id) => document.getElementById(id);
const stage = byId("game");
const canvas = byId("field");
const ctx = canvas.getContext("2d");
const mapCanvas = byId("map");
const map = mapCanvas.getContext("2d");
const world = { width: 1850, height: 1110 };
const maxHealth = 170;
const tau = Math.PI * 2;
const view = { width: 0, height: 0, ratio: 1, scale: 1, x: 0, y: 0 };
const keys = new Set();
const touch = { x: 0, y: 0, guard: false };
const heldDirections = new Map();
let shortStep = null;
let guardPointer = null;
const particles = [];
const floaters = [];
let state = "title";
let player;
let beast;
let elapsed = 0;
let fieldTime = 0;
let shake = 0;
let flash = 0;
let banner = "";
let bannerTime = 0;
let lastHint = "";
let lastFrame = performance.now();
let audio;
let soundOn = false;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const angleDelta = (target, origin) => Math.atan2(Math.sin(target - origin), Math.cos(target - origin));
const edge = (y) => 1008 + Math.sin(y * 0.008) * 82 + Math.cos(y * 0.017) * 20;
const inForest = (x, y) => x > edge(y);
const pathY = (x) => 568 + Math.sin(x * 0.0055 + 0.7) * 100 + Math.sin(x * 0.012) * 27;

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const rng = randomGenerator(2311);
const trees = [
  { x: 1258, y: 493, size: 48 },
  { x: 1325, y: 658, size: 56 },
  { x: 1460, y: 443, size: 67 },
  { x: 1561, y: 631, size: 50 },
  { x: 961, y: 254, size: 35 },
];
for (let i = 0; i < 270; i++) {
  const x = 900 + rng() * 940;
  const y = 28 + rng() * 1054;
  const size = 23 + rng() * 36;
  if (!inForest(x + 18, y) || (x < 1400 && Math.abs(y - pathY(x)) < 76)) continue;
  if (Math.hypot(x - 1370, y - 557) < 77) continue;
  if (trees.some((tree) => Math.hypot(tree.x - x, tree.y - y) < 62)) continue;
  trees.push({ x, y, size });
}
trees.sort((a, b) => a.y - b.y);
for (const tree of trees) {
  tree.radius = 13 + tree.size * 0.16;
  tree.hue = Math.round(rng() * 20);
  tree.turn = rng() * tau;
}

const grass = Array.from({ length: 4500 }, () => {
  const x = rng() * world.width;
  const y = rng() * world.height;
  return { x, y, height: 3 + rng() * 13, tone: rng(), phase: rng() * 7 };
}).filter((plant) => Math.abs(plant.y - pathY(plant.x)) > 22 + plant.tone * 31);

const terrain = document.createElement("canvas");
terrain.width = world.width;
terrain.height = world.height;

function ellipse(g, x, y, rx, ry, color, angle = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, tau);
  g.fill();
}

function polygon(g, points, color, outline, width = 1) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (const point of points.slice(1)) g.lineTo(...point);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = width;
    g.stroke();
  }
}

function line(g, points, color, width = 1) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (const point of points.slice(1)) g.lineTo(...point);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.stroke();
}

function terrainPath(g, offset = 0) {
  g.beginPath();
  for (let x = -20; x <= world.width + 20; x += 14) {
    if (x === -20) g.moveTo(x, pathY(x) + offset);
    else g.lineTo(x, pathY(x) + offset);
  }
}

function paintTerrain() {
  const g = terrain.getContext("2d");
  const color = g.createLinearGradient(0, 0, world.width, 300);
  color.addColorStop(0, "#7c793d");
  color.addColorStop(0.5, "#686d39");
  color.addColorStop(0.65, "#434c31");
  color.addColorStop(1, "#2b392a");
  g.fillStyle = color;
  g.fillRect(0, 0, world.width, world.height);

  const random = randomGenerator(4947);
  for (let i = 0; i < 510; i++) {
    const x = random() * world.width;
    const y = random() * world.height;
    const radius = 19 + random() * 135;
    const shade = g.createRadialGradient(x, y, 0, x, y, radius);
    const forest = inForest(x, y);
    shade.addColorStop(0, random() > 0.49 ? (forest ? "#8c93613a" : "#c0aa5440") : "#192a2755");
    shade.addColorStop(1, "#28382000");
    g.fillStyle = shade;
    g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  terrainPath(g);
  g.lineWidth = 105;
  g.strokeStyle = "#b4a56824";
  g.stroke();
  g.lineWidth = 62;
  g.strokeStyle = "#a899624b";
  g.stroke();
  g.lineWidth = 37;
  g.strokeStyle = "#b4a16b50";
  g.stroke();

  for (let i = 0; i < 17500; i++) {
    const x = random() * world.width;
    const y = random() * world.height;
    const length = random() * 5 + 1;
    g.fillStyle = random() > 0.5 ? "#f5d49225" : "#15221635";
    g.fillRect(x, y, length, length * 0.34);
  }
  for (let i = 0; i < 177; i++) {
    const x = random() * world.width;
    const y = random() * world.height;
    if (Math.abs(y - pathY(x)) < 31) continue;
    const size = 2 + random() * 7;
    ellipse(g, x + 2, y + 3, size * 1.4, size * 0.59, "#19221a66");
    polygon(g, [[x - size, y], [x - size * 0.4, y - size * 0.72], [x + size * 0.65, y - size * 0.66], [x + size, y + 1], [x, y + 3]], "#899079a4");
  }
  for (const tree of trees) {
    ellipse(g, tree.x + 18, tree.y + 17, tree.size * 1.31, tree.size * 0.46, "#18241b6a", 0.42);
    ellipse(g, tree.x, tree.y + 2, tree.radius + 4, tree.radius * 0.62, "#141f17a4");
    line(g, [[tree.x - 17, tree.y + 7], [tree.x - 3, tree.y], [tree.x + 14, tree.y + 8]], "#574c32", 4);
  }
}
paintTerrain();

function fit() {
  const viewport = window.visualViewport;
  if (viewport?.width > 0 && viewport.height > 0) {
    stage.style.setProperty("--viewport-width", viewport.width + "px");
    stage.style.setProperty("--viewport-height", viewport.height + "px");
    stage.style.setProperty("--viewport-left", viewport.offsetLeft + "px");
    stage.style.setProperty("--viewport-top", viewport.offsetTop + "px");
  }
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  view.ratio = Math.min(devicePixelRatio || 1, 2);
  const fieldWidth = clamp(650 + view.width * 0.55, 850, 1200);
  const zoom = Math.min(view.width / fieldWidth, view.height / 600, 1.35);
  view.scale = Math.max(0.34, view.width / (world.width + 220), zoom);
  const width = Math.round(view.width * view.ratio);
  const height = Math.round(view.height * view.ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
window.addEventListener("resize", fit);
window.visualViewport?.addEventListener("resize", fit);
window.visualViewport?.addEventListener("scroll", fit);
fit();

function clearInput() {
  keys.clear();
  heldDirections.clear();
  shortStep = null;
  guardPointer = null;
  touch.x = 0;
  touch.y = 0;
  touch.guard = false;
}

function startHunt() {
  player = {
    x: 322, y: 584, angle: -0.06, health: 100, stamina: 100,
    attack: 0, attackId: 0, dodge: 0, dodgeAngle: 0,
    hurt: 0, guard: false, stunned: 0, moving: false,
  };
  beast = {
    x: 715, y: 588, angle: 2.92, health: maxHealth, phase: "idle",
    timer: 0, seen: false, fled: false, hit: 0, tagged: false,
    attackCount: 0, turn: 1, pace: 0,
  };
  elapsed = 0;
  shake = 0;
  flash = 0;
  bannerTime = 0;
  lastHint = "";
  particles.length = 0;
  floaters.length = 0;
  tracks.length = 0;
  lastTrackDistance = 0;
  clearInput();
  state = "play";
  byId("cover").hidden = true;
  byId("modal").hidden = true;
  byId("hud").hidden = false;
  byId("screen-controls").hidden = false;
  byId("target").hidden = true;
  updateHud();
  canvas.focus({ preventScroll: true });
}

function endHunt(won) {
  state = won ? "won" : "lost";
  const minutes = Math.floor(elapsed / 60);
  const seconds = String(Math.floor(elapsed % 60)).padStart(2, "0");
  showModal(won ? "討伐成功" : "狩猟失敗",
    won ? "報酬　枝角 ×1・厚い毛皮 ×2\n狩猟時間　" + minutes + ":" + seconds : "突進の予兆が出たら横へ回避。\n森では太い木を盾にできます。",
    "もう一度狩る");
  if (won) {
    note(392, 0.22, "triangle", 0.14);
    note(523, 0.29, "triangle", 0.13, 0.14);
    note(659, 0.44, "triangle", 0.12, 0.3);
  }
}

function showModal(title, copy, action) {
  clearInput();
  byId("modal-title").textContent = title;
  byId("modal-copy").textContent = copy;
  byId("modal-primary").textContent = action;
  byId("modal").hidden = false;
  byId("screen-controls").hidden = true;
  byId("modal-primary").focus();
}

function togglePause() {
  if (state === "play") {
    state = "pause";
    showModal("狩猟を中断", "準備ができたら狩りを再開できます。", "狩りを再開");
  } else if (state === "pause") {
    state = "play";
    byId("modal").hidden = true;
    byId("screen-controls").hidden = false;
    canvas.focus({ preventScroll: true });
  }
}

function titleScreen() {
  clearInput();
  state = "title";
  byId("modal").hidden = true;
  byId("cover").hidden = false;
  byId("hud").hidden = true;
  byId("screen-controls").hidden = true;
  byId("start").focus();
}

function note(frequency, duration, type, volume, delay = 0, end = frequency) {
  if (!audio || audio.state !== "running" || !soundOn) return;
  const at = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, at);
  oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + duration);
}

function moveDirection() {
  const x = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft")) + touch.x;
  const y = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp")) + touch.y;
  const length = Math.hypot(x, y);
  return length > 0.12 ? { x: x / Math.max(length, 1), y: y / Math.max(length, 1), angle: Math.atan2(y, x) } : null;
}

function constrain(actor, radius) {
  actor.x = clamp(actor.x, radius + 12, world.width - radius - 12);
  actor.y = clamp(actor.y, radius + 12, world.height - radius - 12);
}

function solidMove(actor, dx, dy, radius) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12));
  for (let i = 0; i < steps; i++) {
    actor.x += dx / steps;
    actor.y += dy / steps;
    constrain(actor, radius);
    for (const tree of trees) {
      const x = actor.x - tree.x;
      const y = actor.y - tree.y;
      const separation = Math.hypot(x, y);
      const limit = radius + tree.radius;
      if (separation >= limit) continue;
      const angle = Math.atan2(y, x);
      actor.x = tree.x + Math.cos(angle) * limit;
      actor.y = tree.y + Math.sin(angle) * limit;
    }
    constrain(actor, radius);
  }
}

function attack(angle) {
  if (state !== "play" || player.attack > 0 || player.dodge > 0 || player.stunned > 0 ||
      touch.guard || keys.has("KeyK") || player.stamina < 9) return;
  if (Number.isFinite(angle)) player.angle = angle;
  else if (distance(player, beast) < 156) player.angle = direction(player, beast);
  player.guard = false;
  player.attack = 0.36;
  player.attackId++;
  player.stamina -= 9;
  note(208, 0.13, "triangle", 0.075, 0, 63);
}

function dodge() {
  if (state !== "play" || player.dodge > 0 || player.stunned > 0 || player.stamina < 22) return;
  player.attack = 0;
  player.guard = false;
  player.dodge = 0.32;
  player.stamina -= 22;
  player.dodgeAngle = moveDirection()?.angle ?? player.angle;
  player.angle = player.dodgeAngle;
  burst(player.x, player.y + 8, 9, "#d5bf7b", 90);
  note(144, 0.13, "sine", 0.08, 0, 46);
}

function burst(x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * tau;
    const momentum = speed * (0.27 + Math.random() * 0.73);
    const time = 0.26 + Math.random() * 0.32;
    particles.push({ x, y, dx: Math.cos(angle) * momentum, dy: Math.sin(angle) * momentum, time, max: time, size: 1.4 + Math.random() * 3, color });
  }
}

function floating(text, x, y, color) {
  floaters.push({ text, x, y, color, time: 0.8 });
}

function announce(text) {
  banner = text;
  bannerTime = 2.4;
  byId("announcement").textContent = text;
}

function hurtPlayer(damage) {
  if (player.hurt > 0 || player.dodge > 0.035 || beast.tagged) return;
  beast.tagged = true;
  const facing = Math.abs(angleDelta(direction(player, beast), player.angle));
  const blocked = player.guard && facing < 1.35 && player.stamina >= 17;
  if (blocked) {
    player.stamina -= 17;
    player.hurt = 0.42;
    shake = 0.18;
    floating("防御", player.x, player.y - 23, "#f6dd95");
    burst(player.x, player.y, 13, "#f3dc9a", 150);
    note(278, 0.17, "triangle", 0.14, 0, 162);
    return;
  }
  player.health = Math.max(0, player.health - damage);
  player.hurt = 0.78;
  player.attack = 0;
  player.stunned = 0.2;
  flash = 0.26;
  shake = 0.28;
  const away = direction(beast, player);
  solidMove(player, Math.cos(away) * 29, Math.sin(away) * 29, 13);
  floating("−" + damage, player.x, player.y - 21, "#ffac8a");
  burst(player.x, player.y, 12, "#e08463", 108);
  note(149, 0.22, "triangle", 0.18, 0, 49);
  if (player.health <= 0) endHunt(false);
}

function strikeBeast() {
  const dist = distance(player, beast);
  const bearing = Math.abs(angleDelta(direction(player, beast), player.angle));
  if (beast.phase === "flee" || dist > 105 || bearing > 1.04 || beast.lastAttack === player.attackId) return;
  beast.lastAttack = player.attackId;
  const exposed = beast.phase === "stuck";
  const rear = Math.abs(angleDelta(direction(beast, player), beast.angle)) > 1.55;
  const damage = exposed ? 30 : rear ? 21 : 15;
  beast.health = Math.max(0, beast.health - damage);
  beast.hit = 0.18;
  shake = exposed ? 0.17 : 0.1;
  floating(String(damage), beast.x, beast.y - 27, exposed ? "#ffe28b" : "#fff3d2");
  burst(beast.x + (player.x - beast.x) * 0.45, beast.y + (player.y - beast.y) * 0.45, exposed ? 19 : 11, "#fdd894", 165);
  note(exposed ? 143 : 193, 0.15, "triangle", 0.12, 0, 64);
  if (beast.health <= 0) {
    if (!beast.fled) {
      beast.health = 1;
      flee();
      return;
    }
    beast.phase = "down";
    endHunt(true);
    return;
  }
  if (beast.health <= 96 && !beast.fled && beast.phase !== "stuck") flee();
}

function flee() {
  beast.phase = "flee";
  beast.fled = true;
  beast.timer = 0;
  announce("枝角獣が森へ逃げていく");
  note(95, 0.52, "triangle", 0.13, 0, 52);
}

function updatePlayer(dt) {
  const movement = moveDirection();
  const attackBefore = player.attack;
  player.attack = Math.max(0, player.attack - dt);
  player.hurt = Math.max(0, player.hurt - dt);
  player.stunned = Math.max(0, player.stunned - dt);
  player.moving = false;
  if (player.dodge > 0) {
    player.dodge = Math.max(0, player.dodge - dt);
    solidMove(player, Math.cos(player.dodgeAngle) * 395 * dt, Math.sin(player.dodgeAngle) * 395 * dt, 13);
    return;
  }

  player.guard = player.attack <= 0 && player.stunned <= 0 && (keys.has("KeyK") || touch.guard) && player.stamina >= 4;
  if (player.guard && beast.seen) player.angle = direction(player, beast);
  if (movement && player.attack <= 0 && player.stunned <= 0) {
    if (!player.guard || !beast.seen) player.angle = movement.angle;
    const speed = player.guard ? 128 : 223;
    solidMove(player, movement.x * speed * dt, movement.y * speed * dt, 13);
    player.moving = true;
  }
  if (attackBefore > 0 && player.attack <= 0.24 && player.attack >= 0.12) strikeBeast();
  if (player.attack <= 0) player.stamina = Math.min(100, player.stamina + (player.guard ? 8 : 27) * dt);
}

function aimBeast(target, rate, dt) {
  const angle = direction(beast, target);
  beast.angle += clamp(angleDelta(angle, beast.angle), -rate * dt, rate * dt);
}

function walkBeast(speed, dt) {
  solidMove(beast, Math.cos(beast.angle) * speed * dt, Math.sin(beast.angle) * speed * dt, 28);
  beast.pace += speed * dt * 0.085;
}

function steerWalkBeast(target, speed, dt) {
  const base = direction(beast, target);
  const rotations = [0, 0.62, -0.62, 1.15, -1.15, 1.7, -1.7];
  const safe = rotations.find((rotation) => {
    const angle = base + rotation;
    const x = beast.x + Math.cos(angle) * 54;
    const y = beast.y + Math.sin(angle) * 54;
    if (x < 41 || x > world.width - 41 || y < 41 || y > world.height - 41) return false;
    return !trees.some((tree) => Math.hypot(x - tree.x, y - tree.y) < tree.radius + 28);
  });
  const angle = base + (safe ?? 0);
  aimBeast({ x: beast.x + Math.cos(angle), y: beast.y + Math.sin(angle) }, 6, dt);
  walkBeast(speed, dt);
}

function updateBeast(dt) {
  beast.hit = Math.max(0, beast.hit - dt);
  beast.timer -= dt;
  const dist = distance(player, beast);
  if (dist < 365) beast.seen = true;
  switch (beast.phase) {
    case "idle":
      if (dist < 322) {
        beast.phase = "approach";
        beast.timer = 0.6;
      }
      break;
    case "flee": {
      const waypoint = beast.x < 1075 ? { x: 1100, y: pathY(1080) } : { x: 1370, y: 557 };
      if (distance(beast, waypoint) < 28 && beast.x >= 1075) {
        beast.phase = "stalk";
        beast.timer = 1.12;
      } else {
        steerWalkBeast(waypoint, 172, dt);
      }
      break;
    }
    case "approach":
    case "stalk": {
      if (dist < 247 && beast.timer <= 0) {
        beast.attackCount++;
        beast.phase = dist < 95 && beast.attackCount % 3 === 0 ? "sweepWindup" : "windup";
        beast.timer = beast.phase === "sweepWindup" ? 0.68 : 0.92;
        beast.tagged = false;
        note(79, 0.48, "triangle", 0.15, 0, 45);
        return;
      }
      if (dist < 82) aimBeast(player, 5, dt);
      else if (beast.phase === "stalk" && dist < 310) {
        const bearing = direction(player, beast) + 0.63 * beast.turn;
        steerWalkBeast({
          x: player.x + Math.cos(bearing) * 141,
          y: player.y + Math.sin(bearing) * 141,
        }, 145, dt);
      } else if (dist > 149 || beast.phase === "stalk") {
        steerWalkBeast(player, 133, dt);
      } else {
        aimBeast(player, 4, dt);
      }
      break;
    }
    case "windup":
    case "sweepWindup": {
      if (beast.timer > 0.31) aimBeast(player, 7, dt);
      if (beast.timer > 0) break;
      if (beast.phase === "sweepWindup") {
        const bearing = Math.abs(angleDelta(direction(beast, player), beast.angle));
        if (dist < 113 && bearing < 1.77) hurtPlayer(23);
        burst(beast.x, beast.y + 9, 19, "#d3aa74", 111);
        beast.phase = "recover";
        beast.timer = 1.08;
      } else {
        beast.phase = "charge";
        beast.timer = 0.64;
        note(113, 0.29, "triangle", 0.13, 0, 46);
      }
      break;
    }
    case "charge": {
      const speed = 515;
      const x = beast.x + Math.cos(beast.angle) * speed * dt;
      const y = beast.y + Math.sin(beast.angle) * speed * dt;
      const tree = trees.find((entry) => Math.hypot(x - entry.x, y - entry.y) < entry.radius + 29);
      if (tree) {
        beast.phase = "stuck";
        beast.timer = 2.65;
        shake = 0.34;
        burst(tree.x, tree.y, 35, "#bb9f63", 210);
        announce("角が木に刺さった！");
        note(107, 0.32, "triangle", 0.18, 0, 42);
      } else {
        beast.x = x;
        beast.y = y;
        constrain(beast, 29);
        beast.pace += dt * 35;
        if (distance(player, beast) < 59) hurtPlayer(30);
        if (Math.random() < dt * 37) burst(beast.x, beast.y + 9, 2, "#d2aa69", 89);
        if (x !== beast.x || y !== beast.y || beast.timer <= 0) {
          beast.phase = "recover";
          beast.timer = 1.22;
        }
      }
      break;
    }
    case "recover":
    case "stuck":
      if (beast.timer <= 0) {
        if (!beast.fled && beast.health <= 96) flee();
        else {
          beast.phase = inForest(beast.x, beast.y) ? "stalk" : "approach";
          beast.timer = 0.95;
          beast.turn *= -1;
        }
      }
      break;
  }
}

function update(dt) {
  elapsed += dt;
  bannerTime = Math.max(0, bannerTime - dt);
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt);
  updatePlayer(dt);
  if (shortStep) {
    shortStep.time -= dt;
    if (shortStep.time <= 0) {
      shortStep = null;
      syncDirectionButtons();
    }
  }
  if (state === "play") updateBeast(dt);
  for (const spark of particles) {
    spark.x += spark.dx * dt;
    spark.y += spark.dy * dt;
    spark.dx *= 1 - dt * 2;
    spark.dy *= 1 - dt * 2;
    spark.time -= dt;
  }
  while (particles.length && particles[0].time <= 0) particles.shift();
  for (const label of floaters) {
    label.y -= 34 * dt;
    label.time -= dt;
  }
  while (floaters.length && floaters[0].time <= 0) floaters.shift();
  updateHud();
}

function updateHud() {
  byId("hunter-health").style.transform = "scaleX(" + player.health / 100 + ")";
  byId("hunter-stamina").style.transform = "scaleX(" + player.stamina / 100 + ")";
  byId("health-number").textContent = Math.ceil(player.health) + " / 100";
  byId("beast-health").style.transform = "scaleX(" + beast.health / maxHealth + ")";
  const forest = inForest(player.x, player.y);
  byId("zone").textContent = forest ? "深緑の森" : "風渡りの平原";
  byId("target").hidden = !beast.seen;
  const phases = { windup: "突進の予兆", sweepWindup: "角なぎ払い", charge: "突進", stuck: "角が抜けない", flee: "逃走中", recover: "隙あり" };
  byId("beast-status").textContent = phases[beast.phase] || "";
  const hint = bannerTime > 0 ? banner : !beast.seen ? "金色の印を頼りに枝角獣を探す" :
    forest ? "太い木のそばで突進を誘う" : beast.fled ? "足跡をたどって森へ向かう" : "突進を横にかわし、振り向く前に攻撃";
  if (hint !== lastHint) {
    byId("hint").textContent = hint;
    lastHint = hint;
  }
}

function visible(x, y, margin = 80) {
  return x >= view.x - margin && y >= view.y - margin &&
    x <= view.x + view.width / view.scale + margin && y <= view.y + view.height / view.scale + margin;
}

function drawGrass() {
  const tones = ["#3c4a2d99", "#b9a456a0", "#a49f5c89", "#e6c477a0"];
  for (const plant of grass) {
    if (!visible(plant.x, plant.y, 19)) continue;
    const { x, y, height, tone, phase } = plant;
    const monsterDist = Math.hypot(x - beast.x, y - beast.y);
    const playerDist = Math.hypot(x - player.x, y - player.y);
    if (view.scale < 0.65 && phase > 3.5 && monsterDist >= 90 && playerDist >= 39) continue;
    const bend = monsterDist < 90 ? (x - beast.x) * (90 - monsterDist) * 0.009 :
      playerDist < 39 ? (x - player.x) * (39 - playerDist) * 0.02 : 0;
    const wind = Math.sin(fieldTime * 2 + phase) * height * 0.2 + bend;
    ctx.beginPath();
    ctx.moveTo(x - height * 0.25, y);
    ctx.quadraticCurveTo(x - height * 0.21, y - height * 0.5, x - height * 0.43 + wind, y - height * 0.72);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + wind * 0.42, y - height * 0.55, x + height * 0.11 + wind, y - height);
    ctx.moveTo(x + height * 0.25, y);
    ctx.quadraticCurveTo(x + height * 0.34, y - height * 0.37, x + height * 0.55 + wind, y - height * 0.62);
    ctx.strokeStyle = tones[Math.floor(tone * 4)];
    ctx.lineWidth = tone > 0.75 ? 1.5 : 1;
    ctx.stroke();
    if (tone > 0.91) ellipse(ctx, x + height * 0.11 + wind, y - height, 1.2, 1.9, "#efd18ca0", -0.5);
  }
}

const tracks = [];
let lastTrackDistance = 0;
function recordTracks(dt) {
  if (beast.phase !== "flee") return;
  lastTrackDistance += dt * 172;
  if (lastTrackDistance < 37) return;
  lastTrackDistance = 0;
  tracks.push({ x: beast.x, y: beast.y, angle: beast.angle, side: tracks.length % 2 ? -1 : 1 });
}

function drawTracks() {
  for (const track of tracks) {
    if (!visible(track.x, track.y)) continue;
    ctx.save();
    ctx.translate(track.x, track.y);
    ctx.rotate(track.angle);
    ellipse(ctx, -4, track.side * 12 - 2, 6, 2.5, "#3a2e20ad", -0.16);
    ellipse(ctx, -4, track.side * 12 + 3, 6, 2.5, "#3a2e20ad", 0.16);
    line(ctx, [[-9, track.side * 12 + 6], [-2, track.side * 12 + 6]], "#d4b57b70");
    ctx.restore();
  }
}

function drawAntlers() {
  const branches = [
    [[34, -13], [30, -28], [17, -38], [1, -43], [-13, -51]],
    [[22, -35], [23, -46], [16, -57]],
    [[9, -40], [7, -51], [-1, -59]],
    [[34, 9], [31, 24], [17, 35], [0, 37], [-14, 43]],
    [[23, 31], [22, 43], [14, 51]],
    [[10, 36], [3, 47], [-4, 53]],
  ];
  for (const branch of branches) line(ctx, branch, "#29261d", 6);
  for (const [index, branch] of branches.entries()) line(ctx, branch, index % 3 === 0 ? "#c1a574" : "#b19465", index % 3 === 0 ? 3.5 : 2.2);
}

function drawBeast() {
  if (!visible(beast.x, beast.y)) return;
  const dead = beast.phase === "down";
  const warning = beast.phase === "windup" || beast.phase === "sweepWindup";
  const heave = Math.sin(fieldTime * 3.2) * (dead ? 0 : 1.4);
  ctx.save();
  ctx.translate(beast.x, beast.y);
  ctx.rotate(beast.angle);
  if (dead) ctx.globalAlpha = 0.76;
  ellipse(ctx, -6, 13, 52, 31, "#15201891", -0.12);
  ellipse(ctx, 0, 7, 48, 26, "#181b1470");
  for (const [x, y, stepOffset] of [[-31, -17, 0], [-27, 17, 2.6], [17, -16, 2.6], [20, 18, 0]]) {
    const gait = Math.sin(beast.pace + stepOffset) * (dead ? 0 : beast.phase === "charge" ? 10 : 5);
    line(ctx, [[x - 6, y * 0.6], [x - 2 + gait * 0.6, y * 1.28], [x + 4 + gait, y * 1.45]], "#26291f", 10);
    ellipse(ctx, x + 4 + gait, y * 1.45, 7, 4, "#4f4934");
  }
  line(ctx, [[-39, 1], [-49, -2 + Math.sin(fieldTime * 4) * 3], [-54, -5]], "#3b3b2a", 4);
  polygon(ctx, [[-48, -8], [-38, -22], [-12, -24], [1, -28], [28, -20], [37, -5], [34, 17], [16, 24], [-12, 22], [-33, 20], [-47, 11]],
    beast.hit > 0 ? "#be8763" : "#60513b", "#2c3024", 2.8);
  const spine = [[-42, -9], [-32, -20], [-12, -21], [0, -26], [17, -22], [26, -14], [31, -5], [14, -8], [-2, -4], [-21, -7], [-33, -3]];
  polygon(ctx, spine, beast.hit > 0 ? "#d8a67c" : "#8f8056", "#453d2a");
  for (let i = 0; i < 4; i++) {
    const x = -35 + i * 11;
    polygon(ctx, [[x - 5, -11], [x + 2, -16 - i * 1.4], [x + 10, -11], [x + 8, 3], [x + 2, 11], [x - 5, 3]], i % 2 ? "#78785a" : "#6b6d50", "#4d523b", 1.1);
    line(ctx, [[x - 2, -6], [x + 2, -11], [x + 7, -8]], "#a99b6fbb", 1.1);
  }
  polygon(ctx, [[16, -17], [27, -21], [39, -12 + heave], [45, 3 + heave], [35, 14], [20, 14], [26, 1]], "#625f45", "#3e3f30", 2);
  drawAntlers();
  polygon(ctx, [[28, -13], [42, -12 + heave], [54, -7 + heave], [57, 2 + heave], [51, 9 + heave], [37, 10], [28, 4]], "#887a55", "#433c2d", 2);
  polygon(ctx, [[33, -12], [43, -11 + heave], [50, -6 + heave], [37, -4]], "#b49a69");
  ellipse(ctx, 52, 2 + heave, 5, 5, "#282c21");
  ellipse(ctx, 42, -7 + heave, 2.4, 1.6, warning ? "#fff2a6" : "#e9a257");
  ellipse(ctx, 42, 7 + heave, 2.1, 1.4, warning ? "#fff2a6" : "#e9a257");
  for (let i = 0; i < 6; i++) {
    const x = -37 + i * 9;
    line(ctx, [[x, 12], [x - 4, 17], [x + 1, 20]], "#a286535c", 1.4);
  }
  ctx.restore();
}

function drawPlayer() {
  const rolling = player.dodge > 0;
  const swinging = player.attack > 0;
  const walk = player.moving ? Math.sin(fieldTime * 22) * 5 : 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  if (view.scale < 0.65) {
    ctx.beginPath();
    ctx.ellipse(0, 1, 24, 17, 0, 0, tau);
    ctx.strokeStyle = "#f4e8b4b0";
    ctx.lineWidth = 1 / view.scale;
    ctx.stroke();
  }
  if (rolling) ctx.scale(0.78, 0.86);
  if (player.hurt > 0 && !player.guard && Math.sin(player.hurt * 50) > 0) ctx.globalAlpha = 0.56;
  ellipse(ctx, -3, 5, 21, 13, "#18201880");
  line(ctx, [[-8, -5], [-15 + walk, -8]], "#252720", 6);
  line(ctx, [[-8, 5], [-15 - walk, 8]], "#252720", 6);
  polygon(ctx, [[-6, -10], [-18 + walk * 0.36, -12], [-15, 2], [-20 - walk * 0.36, 10], [-4, 10], [4, 5], [4, -6]], "#3e625a", "#233f38", 2);
  line(ctx, [[-12, -8], [-8, -1], [-13, 5]], "#739183", 1.4);
  ellipse(ctx, -1, 0, 11, 8, "#96734b");
  ellipse(ctx, 1, 0, 8.2, 7, "#b9a67b");
  ellipse(ctx, 1, -2, 6.2, 5.3, "#dcc89f");
  line(ctx, [[5, -5], [7, -1], [6, 3]], "#705f45", 1.7);

  const swordAngle = swinging ? -0.88 + (1 - player.attack / 0.36) * 2.5 : 0.86;
  ctx.save();
  ctx.translate(4, 9);
  ctx.rotate(swordAngle);
  line(ctx, [[-3, 0], [6, 0]], "#5a4031", 4);
  line(ctx, [[5, -5], [5, 5]], "#b38a55", 2.4);
  polygon(ctx, [[6, -2.6], [30, -2.8], [35, 0], [29, 3], [6, 2.8]], "#dce2ca", "#626f65");
  line(ctx, [[8, -1.5], [29, -1.5]], "#f8f7e2", 1.25);
  ctx.restore();

  ctx.save();
  ctx.translate(player.guard ? 13 : 2, player.guard ? -1 : -11);
  if (player.guard) ctx.rotate(Math.PI * 0.5);
  polygon(ctx, [[-8, -6], [0, -9], [8, -6], [7, 3], [0, 9], [-7, 3]], "#cca76e", "#413d2b", 1.5);
  polygon(ctx, [[-5, -4], [0, -6], [5, -4], [4, 2], [0, 6], [-4, 2]], "#5c6449");
  ellipse(ctx, 0, 0, 2, 2, "#ead9a4");
  ctx.restore();

  if (swinging && player.attack < 0.26 && player.attack > 0.075) {
    ctx.globalAlpha = Math.min(1, player.attack * 4);
    ctx.beginPath();
    ctx.arc(0, 0, 57, swordAngle - 1.0, swordAngle + 0.24);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f6dda48a";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 55, swordAngle - 0.48, swordAngle + 0.24);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fff4ce";
    ctx.stroke();
  }
  ctx.restore();
}

function drawTree(tree) {
  const { x, y, size, turn, hue } = tree;
  const near = Math.min(distance(player, tree), distance(beast, tree));
  ctx.save();
  ctx.translate(x, y);
  polygon(ctx, [[-12, 4], [-7, -13], [-4, -size * 0.76], [8, -size * 0.83], [11, 2], [16, 7], [4, 6], [0, 12], [-4, 7]], "#594b31", "#303522", 1.8);
  line(ctx, [[2, 7], [6, -3], [4, -21], [6, -size * 0.61]], "#ab9360a1", 2.4);
  ctx.globalAlpha = clamp((near - 26) / 65, 0.27, 1);
  const random = randomGenerator(Math.round(x * 100 + y));
  const foliage = [
    [-8, -size * 1.04, size * 0.72],
    [-size * 0.42, -size * 0.72, size * 0.54],
    [size * 0.37, -size * 0.71, size * 0.6],
    [7, -size * 1.39, size * 0.5],
  ];
  for (const [cx, cy, radius] of foliage) {
    const points = Array.from({ length: 14 }, (_, i) => {
      const angle = turn + i * tau / 14;
      const edge = radius * (0.83 + random() * 0.25);
      return [cx + Math.cos(angle) * edge, cy + Math.sin(angle) * edge * 0.78];
    });
    polygon(ctx, points, "hsl(" + (89 + hue) + " 27% " + (24 + random() * 12) + "%)", "#263b29", 1.4);
    for (let i = 0; i < 9; i++) {
      const angle = random() * tau;
      const reach = radius * random() * 0.76;
      const branchX = cx + Math.cos(angle) * reach;
      const branchY = cy + Math.sin(angle) * reach * 0.7;
      line(ctx, [[branchX - 5, branchY + 2], [branchX, branchY - 2], [branchX + 5, branchY + 1]],
        i < 5 ? "#b5bb7350" : "#152c225e", 1.2);
    }
  }
  ctx.restore();
}

function drawWarning() {
  if (beast.phase !== "windup" && beast.phase !== "sweepWindup") return;
  const strength = 0.48 + Math.sin(fieldTime * 22) * 0.13;
  ctx.save();
  ctx.translate(beast.x, beast.y);
  ctx.rotate(beast.angle);
  ctx.globalAlpha = strength;
  if (beast.phase === "windup") {
    const gradient = ctx.createLinearGradient(24, 0, 375, 0);
    gradient.addColorStop(0, "#ed823f82");
    gradient.addColorStop(1, "#eea76819");
    polygon(ctx, [[24, -38], [364, -36], [376, 0], [364, 36], [24, 38]], gradient);
    for (let x = 97; x < 350; x += 62) line(ctx, [[x - 10, -11], [x, 0], [x - 10, 11]], "#ffba75", 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 112, -1.77, 1.77);
    ctx.lineTo(0, 0);
    ctx.fillStyle = "#fba95c61";
    ctx.fill();
    ctx.strokeStyle = "#ffbf7a";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMarker() {
  if (beast.seen && beast.phase !== "flee") return;
  const x = clamp((beast.x - view.x) * view.scale, 24, view.width - 24);
  const top = Math.min(122, view.height * 0.28);
  const bottom = Math.min(105, view.height * 0.24);
  const y = clamp((beast.y - view.y - 75) * view.scale, top, view.height - bottom);
  const bump = Math.sin(fieldTime * 3.5) * 3;
  ctx.save();
  ctx.translate(x, y + bump);
  polygon(ctx, [[0, -10], [10, 0], [0, 10], [-10, 0]], "#312b1c", "#f1d488", 1.6);
  polygon(ctx, [[0, -4], [4, 0], [0, 4], [-4, 0]], "#f4d488");
  ctx.restore();
}

function drawMiniMap() {
  const w = mapCanvas.width;
  const h = mapCanvas.height;
  map.clearRect(0, 0, w, h);
  map.save();
  map.scale(w / world.width, h / world.height);
  map.fillStyle = "#77744a";
  map.fillRect(0, 0, world.width, world.height);
  map.beginPath();
  map.moveTo(world.width, 0);
  for (let y = 0; y <= world.height; y += 10) map.lineTo(edge(y), y);
  map.lineTo(world.width, world.height);
  map.fillStyle = "#3c593f";
  map.fill();
  terrainPath(map);
  map.strokeStyle = "#e1c0808c";
  map.lineWidth = 22;
  map.stroke();
  for (const tree of trees) ellipse(map, tree.x, tree.y, 11, 11, "#9cb2854d");
  polygon(map, [[beast.x, beast.y - 48], [beast.x + 41, beast.y], [beast.x, beast.y + 48], [beast.x - 41, beast.y]], "#e2ad60", "#43331e", 13);
  ellipse(map, player.x, player.y, 39, 42, "#25372b");
  ellipse(map, player.x, player.y, 25, 28, "#f6eed0");
  map.restore();
}

function cameraOrigin(position, visibleLength, worldLength) {
  if (visibleLength >= worldLength) return (worldLength - visibleLength) / 2;
  return clamp(position - visibleLength / 2, 0, worldLength - visibleLength);
}

function drawLandscape(width, height) {
  // Extend the scenery around the playable field when the camera reaches beyond its edges.
  const lastColumn = Math.ceil((view.x + width) / world.width);
  const lastRow = Math.ceil((view.y + height) / world.height);
  for (let row = Math.floor(view.y / world.height); row < lastRow; row++) {
    for (let column = Math.floor(view.x / world.width); column < lastColumn; column++) {
      const flipX = column % 2 !== 0;
      const flipY = row % 2 !== 0;
      ctx.save();
      ctx.translate((column + Number(flipX)) * world.width, (row + Number(flipY)) * world.height);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(terrain, 0, 0);
      if (row || column) {
        ctx.fillStyle = "#18241955";
        ctx.fillRect(0, 0, world.width, world.height);
      }
      ctx.restore();
    }
  }
}

function draw() {
  if (state === "title" || !player) return;
  const width = view.width;
  const height = view.height;
  const scale = view.scale;
  const fieldWidth = width / scale;
  const fieldHeight = height / scale;
  view.x = cameraOrigin(player.x, fieldWidth, world.width);
  view.y = cameraOrigin(player.y, fieldHeight, world.height);
  ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
  ctx.fillStyle = "#202b1f";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 23, (Math.random() - 0.5) * shake * 23);
  ctx.scale(scale, scale);
  ctx.translate(-view.x, -view.y);
  drawLandscape(fieldWidth, fieldHeight);
  drawTracks();
  drawGrass();
  drawWarning();

  const actors = trees.filter((tree) => visible(tree.x, tree.y, tree.size * 2.1)).map((tree) => ({ y: tree.y, draw: () => drawTree(tree) }));
  actors.push({ y: player.y, draw: drawPlayer }, { y: beast.y, draw: drawBeast });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  for (const spark of particles) {
    if (spark.time <= 0) continue;
    ctx.globalAlpha = spark.time / spark.max;
    ellipse(ctx, spark.x, spark.y, spark.size, spark.size * 0.69, spark.color);
  }
  ctx.globalAlpha = 1;
  for (const label of floaters) {
    ctx.globalAlpha = Math.min(1, label.time * 3);
    ctx.font = "bold " + Math.max(18, 12 / scale) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = Math.max(3, 2 / scale);
    ctx.strokeStyle = "#242820";
    ctx.strokeText(label.text, label.x, label.y);
    ctx.fillStyle = label.color;
    ctx.fillText(label.text, label.x, label.y);
  }
  ctx.restore();
  const vignette = ctx.createRadialGradient(width * 0.5, height * 0.46, Math.min(width, height) * 0.26, width / 2, height / 2, Math.hypot(width, height) / 1.77);
  vignette.addColorStop(0, "#14251a00");
  vignette.addColorStop(1, "#0d1a125c");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  if (flash > 0) {
    ctx.fillStyle = "rgba(124,30,17," + flash * 0.69 + ")";
    ctx.fillRect(0, 0, width, height);
  }
  drawMarker();
  drawMiniMap();
}

const moveKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
const controlKeys = new Set([...moveKeys, "KeyJ", "KeyK", "Space", "Escape"]);
const keyboardMap = new Map([
  ["w", "KeyW"], ["a", "KeyA"], ["s", "KeyS"], ["d", "KeyD"], ["j", "KeyJ"], ["k", "KeyK"],
  ["arrowup", "ArrowUp"], ["arrowleft", "ArrowLeft"], ["arrowdown", "ArrowDown"], ["arrowright", "ArrowRight"],
  [" ", "Space"], ["spacebar", "Space"], ["escape", "Escape"],
]);
function controlKey(event) {
  return controlKeys.has(event.code) ? event.code : keyboardMap.get(event.key?.toLowerCase());
}
window.addEventListener("keydown", (event) => {
  const key = controlKey(event);
  if (key === "Escape" && (state === "play" || state === "pause")) {
    event.preventDefault();
    if (!event.repeat) togglePause();
    return;
  }
  if (state !== "play" || !key) return;
  event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === "KeyJ") attack();
  if (key === "Space") dodge();
});
window.addEventListener("keyup", (event) => keys.delete(controlKey(event)));
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "play") togglePause();
});

canvas.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.pointerType === "touch" || event.button !== 0) return;
  const x = view.x + event.offsetX / view.scale;
  const y = view.y + event.offsetY / view.scale;
  attack(Math.hypot(x - beast.x, y - beast.y) < 68 ? direction(player, beast) : direction(player, { x, y }));
});

const vectors = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
const minimumStepTime = 0.1;

function syncDirectionButtons() {
  let x = 0;
  let y = 0;
  for (const press of heldDirections.values()) {
    x += press.x;
    y += press.y;
  }
  if (!heldDirections.size && shortStep) {
    x = shortStep.x;
    y = shortStep.y;
  }
  touch.x = clamp(x, -1, 1);
  touch.y = clamp(y, -1, 1);
}

const screenControls = byId("screen-controls");
for (const button of screenControls.querySelectorAll("[data-direction]")) {
  const [x, y] = vectors[button.dataset.direction];
  button.addEventListener("pointerdown", (event) => {
    if (state !== "play" || event.button !== 0) return;
    shortStep = null;
    heldDirections.set(event.pointerId, { x, y, started: elapsed });
    button.setPointerCapture?.(event.pointerId);
    syncDirectionButtons();
  });
  button.addEventListener("click", (event) => {
    if (state !== "play" || event.detail !== 0) return;
    shortStep = { x, y, time: minimumStepTime };
    syncDirectionButtons();
  });
}

function releaseScreenButton(event) {
  const press = heldDirections.get(event.pointerId);
  if (press) {
    heldDirections.delete(event.pointerId);
    const remaining = minimumStepTime - (elapsed - press.started);
    if (event.type === "pointerup" && remaining > 0 && !heldDirections.size) {
      shortStep = { x: press.x, y: press.y, time: remaining };
    }
    syncDirectionButtons();
  }
  if (guardPointer === event.pointerId) {
    guardPointer = null;
    touch.guard = false;
  }
}
for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(eventName, releaseScreenButton);
}

const guard = byId("screen-guard");
guard.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.button !== 0 || guardPointer !== null) return;
  guardPointer = event.pointerId;
  touch.guard = true;
  guard.setPointerCapture?.(event.pointerId);
});
byId("screen-attack").addEventListener("click", () => attack());
byId("screen-dodge").addEventListener("click", dodge);
byId("start").addEventListener("click", startHunt);
byId("pause").addEventListener("click", togglePause);
byId("modal-primary").addEventListener("click", () => {
  if (state === "pause") togglePause();
  else startHunt();
});
byId("menu").addEventListener("click", titleScreen);
byId("sound").addEventListener("click", async () => {
  const AudioClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioClass) return;
  if (!audio) audio = new AudioClass();
  if (soundOn) soundOn = false;
  else {
    try {
      await audio.resume();
      soundOn = audio.state === "running";
    } catch {
      soundOn = false;
    }
  }
  byId("sound").textContent = soundOn ? "音 ON" : "音 OFF";
  byId("sound").setAttribute("aria-label", soundOn ? "音をオフにする" : "音をオンにする");
  byId("sound").setAttribute("aria-pressed", String(soundOn));
  if (soundOn) note(330, 0.12, "triangle", 0.09);
});

function frame(time) {
  const dt = clamp((time - lastFrame) / 1000, 0, 0.037);
  lastFrame = time;
  if (state === "play") {
    fieldTime += dt;
    update(dt);
    recordTracks(dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
