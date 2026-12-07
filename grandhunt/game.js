"use strict";

const byId = (id) => document.getElementById(id);
const stage = byId("game");
const canvas = byId("field");
const effects = byId("field-effects");
const stick = byId("move-stick");
const stickKnob = byId("stick-knob");
const specialButton = byId("screen-special");
const swimControls = byId("swim-controls");
const oxygenMeter = byId("oxygen");
const mapCanvas = byId("map");
const map = mapCanvas.getContext("2d");
const oldField = { minX: -1350, minY: -1050, maxX: 6200, maxY: 4100 };
const world = { minX: -5300, minY: -4100, maxX: 12700, maxY: 6700 };
const expansionTileSize = 760;
world.width = world.maxX - world.minX;
world.height = world.maxY - world.minY;
const surroundings = {
  minX: world.minX - 2500, minY: world.minY - 2500,
  width: world.width + 5000, height: world.height + 5000,
};
const huntingGround = { width: 1850, height: 1110 };
const habitats = {
  ...faunaBiomes,
  steppe: { name: "西の大草原", ground: "#a39666", map: "#aa8f58" },
  pines: { name: "北西の松林", ground: "#496758", map: "#4c7462" },
  plateau: { name: "北の雲見高原", ground: "#858a70", map: "#879375" },
  upland: { name: "南の風切り原", ground: "#aa8651", map: "#b59a60" },
  slate: { name: "東の灰石原", ground: "#7d827b", map: "#87938c" },
  plain: { name: "風渡りの平原", ground: "#94915b", map: "#8f8154" },
  forest: { name: "深緑の森", ground: "#4e6245", map: "#426550" },
  south: { name: "南の黄金原", ground: "#ad9157", map: "#a48b53" },
  marsh: { name: "霧谷の湿地", ground: "#687353", map: "#688976" },
  west: { name: "西の風よけ林", ground: "#5d7254", map: "#52734d" },
  north: { name: "北の風見丘", ground: "#999367", map: "#8e905e" },
  ridge: { name: "東の岩稜", ground: "#878678", map: "#818477" },
  ocean: { name: "蒼海", ground: "#64736a", map: "#2c617c" },
};
const tau = Math.PI * 2;
const view = { width: 0, height: 0, ratio: 1 };
const camera = { yaw: 0, pitch: 0.47 };
const camp = { x: 322, y: 584, board: { x: 412, y: 558 }, reach: 142 };
// The ★7 solo Deviljho hunt in Monster Hunter World sets the health benchmark.
const ironjawStats = { maxHealth: 8_888, damage: { bite: [62, 74], tail: [56, 68], rush: [70, 84] } };
const magraganPower = .9;
const magraganDamage = attack => ironjawStats.damage[attack].map(value => Math.round(value * magraganPower));
const quests = {
  branch: {
    name: "森角獣 セルバン", danger: 1, maxHealth: 170,
    spawn: [742, 607, 2.25],
    sections: [[-76, 33], [-24, 43], [28, 57], [66, 39], [108, 30]],
    reward: "枝角 ×1・厚い毛皮 ×2",
  },
  ember: {
    name: "焦牙竜 バルカドン", danger: 3, maxHealth: 225,
    sections: [[-300, 9], [-265, 12], [-226, 16], [-187, 22], [-145, 30], [-106, 40],
      [-60, 52], [-23, 48], [-43, 29, -43, "leftLeg"], [-43, 29, 43, "rightLeg"],
      [23, 42], [65, 28, 0, "throat"], [99, 23, 0, "throat"], [133, 14, 0, "throat"]],
    roarDuration: 0.92, fire: { start: 133, reach: 292, spread: 0.28, windup: 1.34, duration: 0.73 },
    reward: "焦牙竜の牙 ×1・灰羽 ×2",
  },
  scarlet: {
    name: "烈翼竜 アルヴォル", danger: 5, maxHealth: 255,
    sections: [[-260,13],[-223,12],[-181,14],[-140,18],[-98,23],[-53,33],[-43,22,-29,"leg"],
      [-43,22,29,"leg"],[0,36],[33,37],[18,22,-52,"wing"],[18,22,52,"wing"],
      [72,24,0,"neck"],[106,19,0,"head"],[133,12,0,"head"]],
    flightHeight: 176, impactRadius: 88,
    reward: "烈翼竜の翼膜 ×2・黒曜の鉤 ×1",
  },
  ironjaw: {
    name: "砕骨竜 オステルガル", danger: 7, ...ironjawStats,
    damage: { ...ironjawStats.damage, downBite: [50, 62], stomp: [43, 53], sideBite: [58, 70],
      bellyCrush: [48, 60], kick: [39, 50] },
    // About 20.6 m nose to tail with the hunter as a 1.75 m reference.
    size: 1.85,
    reward: "砕骨竜の重装甲 ×2・砕骨竜の牙 ×1",
  },
  magragan: {
    name: "爆震竜 マグラガン", danger: 7,
    maxHealth: Math.round(ironjawStats.maxHealth * magraganPower), size: 1.68, impactRadius: 156,
    damage: { bite: magraganDamage("bite"), wing: magraganDamage("tail"), blast: magraganDamage("rush"),
      scales: [48, 59], crush: [54, 65] },
    reward: "爆震竜の黒殻 ×2・熔鉱片 ×1",
  },
  zegrado: {
    name: "雷脊竜 ゼグラード", danger: 7, maxHealth: 8_400, size: 1.95, radius: 78,
    reward: "雷脊竜の黒装甲 ×2・蓄電棘 ×1",
  },
};
const questList = byId("quest-list");
const questFilter = byId("quest-filter");
const ironjawRushDuration = .69;
const ironjawRushSpeeds = [241, 269];
const ironjawStompRadius = 71;
let scene = null;
let ironjawAsset;
let ironjawLoad;
let ironjawRetryAt = 0;
let magraganAsset;
let magraganLoad;
let magraganRetryAt = 0;
let zegradoAsset;
let zegradoLoad;
let loading = false;
let accepting = false;
const keys = new Set();
const touch = { x: 0, y: 0, guard: false };
const swordSlash = { duration: .36, hitStart: .24, hitEnd: .12, reach: 65, stamina: 9, damageScale: 1 };
const swordSpecial = { duration: .88, hitStart: .42, hitEnd: .26, reach: 85, stamina: 38, damageScale: 2.4, special: true };
const swimPointers = new Map();
let stickPointer = null;
let cameraPointer = null;
let guardPointer = null;
const particles = [];
const floaters = [];
let state = "title";
let player;
let beast;
const wildCells = new Map();
let wildlife = [];
let wildSeed = 0;
let wildlifeCheck = 0;
let elapsed = 0;
let fieldTime = 0;
let shake = 0;
let flash = 0;
let lastFrame = performance.now();
let audio;
let soundOn = false;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const angleDelta = (target, origin) => Math.atan2(Math.sin(target - origin), Math.cos(target - origin));
const edge = (y) => 1008 + Math.sin(y * 0.008) * 82 + Math.cos(y * 0.017) * 20;
const lake = { x: 3390, y: 2210, width: 765, height: 371 };
const lakeRadius = (angle) => 1 + 0.12 * Math.sin(angle * 3 + 0.7) + 0.074 * Math.cos(angle * 5);
const maxOxygen = 55;
const floatOffset = 42;
const sea = {
  level: .92,
  shore(x) {
    const westBluff = 2650 * (1 - smoothProgress((x + 1980) / 2700));
    const eastHeadland = 970 * smoothProgress((x - 4000) / 4570);
    return 4710 + westBluff + eastHeadland + 166 * Math.sin((x - 720) / 845) + 64 * Math.sin(x / 313);
  },
};
const coastSteps = Math.ceil(surroundings.width / 38);
sea.outline = Array.from({ length: coastSteps + 1 }, (_, i) => {
  const x = surroundings.minX + i * surroundings.width / coastSteps;
  return [x, sea.shore(x)];
});
function shoreOutline(water, radius) {
  return Array.from({ length: 72 }, (_, index) => {
    const angle = index / 72 * tau;
    const curve = radius(angle);
    return [water.x + Math.cos(angle) * water.width * curve, water.y + Math.sin(angle) * water.height * curve];
  });
}
const lakeOutline = shoreOutline(lake, lakeRadius);
function inWater(x, y, water, radius) {
  const dx = (x - water.x) / water.width;
  const dy = (y - water.y) / water.height;
  return Math.hypot(dx, dy) < radius(Math.atan2(dy, dx));
}
function isWater(x, y) {
  return y > sea.shore(x) || inWater(x, y, lake, lakeRadius);
}
function waterDepth(x, y) {
  return isWater(x, y) ? Math.max(0, sea.level - scene.heightAt(x, y)) : 0;
}
function habitatAt(x, y) {
  const offshore = y - sea.shore(x);
  if (offshore > 0) return "ocean";
  if (offshore > -460) return "coast";
  const biome = faunaBiomeAt(x, y);
  if (biome) return biome;
  if (x < -1950 + Math.sin(y * 0.0021) * 280) return y < -460 + Math.sin(x * 0.002) * 610 ? "pines" : "steppe";
  if (y < -1510 + Math.sin(x * 0.0018) * 260) return "plateau";
  if (y > 4480 + Math.cos(x * 0.002) * 310) return "upland";
  if (x > 6700 + Math.cos(y * 0.003) * 335) return "slate";
  if (x < -625 && y < 415 + Math.sin(x * 0.01) * 135) return "west";
  if (y < -155 + Math.sin(x * 0.0013) * 123 && x < 2150) return "north";
  if (x > 4400 + Math.sin(y * 0.0027) * 183) return "ridge";
  if (Math.hypot((x - lake.x) / 1220, (y - lake.y) / 870) < 1) return "marsh";
  if (y > 1310 + Math.sin(x * 0.002) * 170 && x < 2450 + Math.sin(y * 0.004) * 190) return "south";
  return x > edge(y) ? "forest" : "plain";
}
function inForest(x, y) {
  const kind = habitatAt(x, y);
  return kind === "forest" || kind === "west" || kind === "pines";
}
const pathY = (x) => 568 + Math.sin(x * 0.0055 + 0.7) * 100 + Math.sin(x * 0.012) * 27 +
  1300 * smoothProgress((x - 1840) / 3900);
quests.ember.spawn = [-3270, pathY(-3270), Math.PI];
quests.ember.retreat = { x: -2600, y: pathY(-2600) };
quests.scarlet.spawn = [8128, pathY(8128), Math.PI];
quests.ironjaw.spawn = [5060, pathY(5060) + 35, Math.PI];
quests.magragan.spawn = [9430, pathY(9430) + 61, Math.PI];
quests.zegrado.spawn = [2360, sea.shore(2360) + 610, -Math.PI / 2];
for (const [kind, species] of Object.entries(faunaRoster)) {
  quests[kind] = { ...species, fauna: true, maxHealth: species.hp };
}
const faunaByHabitat = Object.fromEntries(Object.keys(habitats).map(habitat => [habitat,
  Object.keys(faunaRoster).filter(kind => faunaRoster[kind].habitats.includes(habitat))]));
function smoothProgress(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}
const lowerTrail = (x) => pathY(x) + Math.sin(clamp((x - 820) / 5000, 0, 1) * Math.PI) * 2030;
function shoreTrail(x) {
  const fraction = clamp((x - 2100) / 2600, 0, 1);
  return lowerTrail(2100) * (1 - fraction) + pathY(4700) * fraction - Math.sin(Math.PI * fraction) * 100;
}
function northTrail(x) {
  const fraction = (x + 1040) / 2070;
  return pathY(x) - Math.sin(Math.PI * fraction) ** 1.2 * 1120;
}
function trailLoop(start, end, offset) {
  return { start, end, height: (x) => pathY(x) + Math.sin(Math.PI * clamp((x - start) / (end - start), 0, 1)) * offset };
}
const trails = [
  { start: world.minX, end: world.maxX, height: pathY },
  { start: -1040, end: 1030, height: northTrail },
  { start: 820, end: 5820, height: lowerTrail },
  { start: 2100, end: 4700, height: shoreTrail },
  { start: 830, end: 2350, height: (x) => {
    const progress = smoothProgress((x - 830) / 1520);
    return lowerTrail(830) + (sea.shore(2350) - 93 - lowerTrail(830)) * progress;
  } },
  trailLoop(-5200, -910, -2640),
  trailLoop(1850, 9980, -4270),
  trailLoop(-3100, 11000, 4630),
  trailLoop(6690, 12620, 2430),
];
function nearestTrail(x, y) {
  let nearest = y;
  let gap = Infinity;
  for (const trail of trails) {
    if (x < trail.start || x > trail.end) continue;
    const center = trail.height(x);
    const distance = Math.abs(y - center);
    if (distance < gap) {
      nearest = center;
      gap = distance;
    }
  }
  return { center: nearest, gap };
}

const trailGap = (x, y) => nearestTrail(x, y).gap;

function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const treeBuckets = new Map();
const treeCellSize = 180;
function treeBucket(col, row) {
  return col + "," + row;
}

function nearbyTrees(x, y, radius = 87) {
  const nearby = [];
  for (let col = Math.floor((x - radius) / treeCellSize); col <= Math.floor((x + radius) / treeCellSize); col++) {
    for (let row = Math.floor((y - radius) / treeCellSize); row <= Math.floor((y + radius) / treeCellSize); row++) {
      const bucket = treeBuckets.get(treeBucket(col, row));
      if (!bucket) continue;
      for (const tree of bucket) {
        if (Math.abs(tree.x - x) <= radius && Math.abs(tree.y - y) <= radius) nearby.push(tree);
      }
    }
  }
  return nearby;
}

const treeCover = {
  plain: 0.13, forest: 0.63, west: 0.53, north: 0.20, south: 0.09, marsh: 0.22,
  dunes: 0.007, snow: 0.055, volcano: 0.01, coast: 0.024,
  ridge: 0.14, steppe: 0.085, pines: 0.56, plateau: 0.16, slate: 0.07, upland: 0.11,
};

function groveCover(x, y) {
  let cover = treeCover[habitatAt(x, y)] * 2;
  let pines = habitatAt(x, y) === "pines" ? 2 : 0;
  // Average around the point so a habitat boundary reads as a thinning grove.
  for (const r of [240, 510]) {
    for (let i = 0; i < 8; i++) {
      const angle = (i + (r === 240 ? 0 : 0.5)) * tau / 8;
      const kind = habitatAt(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      cover += treeCover[kind];
      if (kind === "pines" || kind === "snow") pines++;
    }
  }
  const variation = 0.055 * Math.sin(x / 497 + Math.sin(y / 432)) * Math.cos(y / 384);
  return { cover: cover / 18 + variation, pineChance: 0.16 + 0.72 * pines / 18 };
}

function plantWoodland() {
  const trees = [];
  const candidates = [];
  const spacing = 164;
  for (let col = Math.floor(world.minX / spacing); col <= Math.floor(world.maxX / spacing); col++) {
    for (let row = Math.floor(world.minY / spacing); row <= Math.floor(world.maxY / spacing); row++) {
      const seed = 72771 ^ Math.imul(col, 73856093) ^ Math.imul(row, 19349663);
      const random = randomGenerator(seed);
      const x = (col + 0.5 + (random() - 0.5) * 0.66) * spacing;
      const y = (row + 0.5 + (random() - 0.5) * 0.66) * spacing;
      if (x < world.minX || x > world.maxX || y < world.minY || y > world.maxY) continue;
      if (isWater(x, y) || trailGap(x, y) < 84) continue;
      if (Math.hypot((x - camp.x) / 260, (y - camp.y) / 190) < 1 ||
          Math.hypot((x + 3415) / 530, (y - pathY(x)) / 181) < 1) continue;
      const { cover, pineChance } = groveCover(x, y);
      if (random() >= cover) continue;
      const conifer = random() < pineChance;
      const stature = (random() + random()) * 0.5;
      const height = conifer ? 113 + stature * 74 : 102 + stature * 69;
      const width = height * (conifer ? 0.62 + random() * 0.09 : 0.75 + random() * 0.13);
      const radius = (conifer ? 0.068 : 0.087) * width + 4;
      const canopy = width * (conifer ? 0.49 : 0.63);
      candidates.push({ x, y, height, width, radius, canopy, conifer, turn: random() * tau, priority: random() });
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  for (const tree of candidates) {
    if (nearbyTrees(tree.x, tree.y, 190).some(other =>
      distance(tree, other) < Math.max(141, tree.canopy + other.canopy + 32))) continue;
    const key = treeBucket(Math.floor(tree.x / treeCellSize), Math.floor(tree.y / treeCellSize));
    if (!treeBuckets.has(key)) treeBuckets.set(key, []);
    treeBuckets.get(key).push(tree);
    trees.push(tree);
  }
  return trees;
}

const trees = plantWoodland();
const rng = randomGenerator(2311);
const wildRandom = randomGenerator(6441);
const expandedRandom = randomGenerator(6817);
const central = { x: 0, y: 0, width: oldField.maxX, height: oldField.maxY };
const western = { x: oldField.minX, y: oldField.minY, width: -oldField.minX, height: oldField.maxY - oldField.minY };
const northern = { x: 0, y: oldField.minY, width: oldField.maxX, height: -oldField.minY };

const grass = Array.from({ length: 4500 }, () => {
  const x = rng() * huntingGround.width;
  const y = rng() * huntingGround.height;
  return { x, y, height: 3 + rng() * 13, tone: rng(), phase: rng() * 7 };
}).filter((plant) => Math.abs(plant.y - pathY(plant.x)) > 22 + plant.tone * 31);

function coverWithGrass(random, region, attempts) {
  for (let i = 0; i < attempts; i++) {
    const x = region.x + random() * region.width;
    const y = region.y + random() * region.height;
    if (x >= 0 && x < huntingGround.width && y >= 0 && y < huntingGround.height) continue;
    if (trailGap(x, y) < 36 || isWater(x, y)) continue;
    const kind = habitatAt(x, y);
    if (kind === "ridge" && random() < 0.52) continue;
    grass.push({ x, y, height: 4 + random() * (kind === "marsh" ? 27 : 16), tone: random(), phase: random() * 7 });
  }
}
coverWithGrass(wildRandom, central, 28500);
coverWithGrass(expandedRandom, western, 7800);
coverWithGrass(expandedRandom, northern, 7200);

const terrainTiles = new Map();

function insideOldField(x, y) {
  return x >= oldField.minX && x <= oldField.maxX && y >= oldField.minY && y <= oldField.maxY;
}

function expandedTile(col, row) {
  const key = col + "," + row;
  if (terrainTiles.has(key)) return terrainTiles.get(key);
  const x = col * expansionTileSize;
  const y = row * expansionTileSize;
  const right = x + expansionTileSize;
  const bottom = y + expansionTileSize;
  if (right <= world.minX || bottom <= world.minY || x >= world.maxX || y >= world.maxY ||
      (insideOldField(x, y) && insideOldField(right, bottom))) {
    terrainTiles.set(key, null);
    return null;
  }
  const tile = { x, y, width: expansionTileSize, height: expansionTileSize, grass: [] };
  const herbCover = { slate: .52, dunes: .015, snow: .07, volcano: .015, coast: .16 };
  const random = randomGenerator(92187 ^ (col * 69371) ^ (row * 49123));
  function outsidePreviousMap(px, py) {
    return px >= world.minX && px <= world.maxX && py >= world.minY && py <= world.maxY && !insideOldField(px, py);
  }
  for (let j = 0; j < 830; j++) {
    const px = x + random() * expansionTileSize;
    const py = y + random() * expansionTileSize;
    if (!outsidePreviousMap(px, py) || trailGap(px, py) < 31) continue;
    const cover = herbCover[habitatAt(px, py)];
    if ((cover !== undefined && random() >= cover) || isWater(px, py)) continue;
    tile.grass.push({ x: px, y: py, height: 4 + random() * 22, tone: random(), phase: random() * 7 });
  }
  terrainTiles.set(key, tile);
  return tile;
}

const terrain = document.createElement("canvas");
terrain.width = 3072;
terrain.height = Math.round(terrain.width * surroundings.height / surroundings.width);
const atlas = document.createElement("canvas");
atlas.width = 720;
atlas.height = Math.round(atlas.width * world.height / world.width);
const fullAtlas = document.createElement("canvas");
fullAtlas.width = atlas.width;
fullAtlas.height = atlas.height;
let overview = false;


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

function terrainPath(g, trail) {
  g.beginPath();
  const steps = Math.ceil((trail.end - trail.start) / 17);
  let drawing = false;
  for (let i = 0; i <= steps; i++) {
    const x = trail.start + i / steps * (trail.end - trail.start);
    const y = trail.height(x);
    const dry = y < sea.shore(x) - 22;
    if (dry && drawing) g.lineTo(x, y);
    else if (dry) g.moveTo(x, y);
    drawing = dry;
  }
}

const groundColors = Object.fromEntries(Object.entries(habitats).map(([kind, { ground }]) => {
  const hex = Number.parseInt(ground.slice(1), 16);
  return [kind, [hex >> 16, (hex >> 8) & 255, hex & 255]];
}));
const soilOffsets = [[0, 0], [139, 17], [-157, -29], [24, 178], [-13, -163], [96, -129], [-93, 121]];

function habitatColor(x, y, colorKey) {
  const offshore = y - sea.shore(x);
  if (offshore > 0) {
    const depth = smoothProgress(offshore / 980);
    const pale = colorKey === "map" ? [70, 137, 147] : [168, 147, 111];
    const dark = colorKey === "map" ? [29, 68, 100] : [77, 97, 92];
    return "rgb(" + pale.map((value, i) => Math.round(value + (dark[i] - value) * depth)).join(",") + ")";
  }
  if (colorKey === "map") return habitats[habitatAt(x, y)].map;
  const color = [0, 0, 0];
  for (const [dx, dy] of soilOffsets) {
    const soil = groundColors[habitatAt(x + dx, y + dy)];
    for (let channel = 0; channel < 3; channel++) color[channel] += soil[channel];
  }
  const beyondX = Math.max(world.minX - x, x - world.maxX, 0);
  const beyondY = Math.max(world.minY - y, y - world.maxY, 0);
  const slope = smoothProgress((Math.hypot(beyondX, beyondY) - 220) / 1350);
  const rock = [118, 124, 119];
  const rgb = color.map((value, channel) => Math.round(value / soilOffsets.length * (1 - slope) + rock[channel] * slope));
  return "rgb(" + rgb.join(",") + ")";
}

function paintHabitat(g, colorKey, stride, region) {
  const palette = document.createElement("canvas");
  palette.width = Math.ceil(region.width / stride);
  palette.height = Math.ceil(region.height / stride);
  const brush = palette.getContext("2d");
  for (let row = 0; row < palette.height; row++) {
    for (let col = 0; col < palette.width; col++) {
      const x = region.minX + region.width * (col + 0.5) / palette.width;
      const y = region.minY + region.height * (row + 0.5) / palette.height;
      brush.fillStyle = habitatColor(x, y, colorKey);
      brush.fillRect(col, row, 1, 1);
    }
  }
  g.drawImage(palette, region.minX, region.minY, region.width, region.height);
}

function fitTerrainContext(g, canvas, region) {
  const sx = canvas.width / region.width;
  const sy = canvas.height / region.height;
  g.setTransform(sx, 0, 0, sy, -region.minX * sx, -region.minY * sy);
}

function paintTrail(g, trail) {
  const runs = [];
  let bank = [];
  const n = Math.ceil((trail.end-trail.start)/24);
  for (let i=0; i<=n; i++) {
    const x=trail.start+(trail.end-trail.start)*i/n;
    const y=trail.height(x);
    if (y > sea.shore(x) - 32) {
      if (bank.length > 1) runs.push(bank);
      bank = [];
      continue;
    }
    const shoulder=1+.17*Math.sin(x*.018+y*.011)+.12*Math.sin(x*.041-y*.023);
    bank.push({x,y,shoulder});
  }
  if (bank.length > 1) runs.push(bank);
  for (const [width,dirt] of [[43,"#91734822"],[30,"#9b7a4e40"],[21,"#aa896057"],[13,"#bd9d7064"]]) {
    for (const banks of runs) {
      g.beginPath();
      banks.forEach(({x,y,shoulder},i)=>{
        if(i===0)g.moveTo(x,y-width*shoulder);
        else g.lineTo(x,y-width*shoulder);
      });
      for(let i=banks.length-1;i>=0;i--){
        const {x,y,shoulder}=banks[i];
        g.lineTo(x,y+width*shoulder);
      }
      g.closePath();
      g.fillStyle=dirt;
      g.fill();
    }
  }
}

function paintTerrain() {
  const g = terrain.getContext("2d");
  fitTerrainContext(g, terrain, surroundings);
  paintHabitat(g, "ground", 54, surroundings);
  polygon(g, lakeOutline, "#60716b", "#85947355", 35);

  const random = randomGenerator(4947);
  for (let i = 0; i < 10000; i++) {
    const x = surroundings.minX + random() * surroundings.width;
    const y = surroundings.minY + random() * surroundings.height;
    const radius = 19 + random() * 135;
    const shade = g.createRadialGradient(x, y, 0, x, y, radius);
    const forest = inForest(x, y);
    shade.addColorStop(0, random() > 0.51 ? (forest ? "#85977839" : "#ceb0695e") : forest ? "#21393267" : "#51463056");
    shade.addColorStop(1, "#28382000");
    g.fillStyle = shade;
    g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  for (const trail of trails) {
    paintTrail(g,trail);
    for (let i = 0; i < 3200; i++) {
      const x = trail.start + random() * (trail.end - trail.start);
      const y = trail.height(x) + (random() - 0.5) * 84;
      const size = 0.8 + random() * 3.4;
      if (y > sea.shore(x)) continue;
      ellipse(g, x, y, size * 1.5, size, i % 3 ? "#61574a41" : "#e1c59a55", random() * tau);
    }
  }
  for (let i = 0; i < 186000; i++) {
    const x = surroundings.minX + random() * surroundings.width;
    const y = surroundings.minY + random() * surroundings.height;
    const length = random() * 5 + 1;
    g.fillStyle = random() > 0.5 ? "#f5d49225" : "#15221635";
    g.fillRect(x, y, length, length * 0.34);
  }
  for (let i = 0; i < 870; i++) {
    const x = oldField.minX + random() * (oldField.maxX - oldField.minX);
    const y = oldField.minY + random() * (oldField.maxY - oldField.minY);
    if (trailGap(x, y) < 31 || isWater(x, y)) continue;
    const size = 2 + random() * 7;
    ellipse(g, x + 2, y + 3, size * 1.4, size * 0.59, "#19221a66");
    polygon(g, [[x - size, y], [x - size * 0.4, y - size * 0.72], [x + size * 0.65, y - size * 0.66], [x + size, y + 1], [x, y + 3]], "#899079a4");
  }
}
paintTerrain();
function paintAtlas() {
  const g = atlas.getContext("2d");
  fitTerrainContext(g, atlas, world);
  paintHabitat(g, "map", 45, world);
  polygon(g, lakeOutline, "#446f83", "#95af9e", 14);
  line(g, sea.outline, "#a2cfc2", 23);
  for (const trail of trails) {
    terrainPath(g, trail);
    g.strokeStyle = "#ead6a7aa";
    g.lineWidth = 18;
    g.stroke();
  }
  for (const tree of trees) ellipse(g, tree.x, tree.y, 13, 13, "#b0ce9044");
}
paintAtlas();
{
  const g = fullAtlas.getContext("2d");
  g.drawImage(atlas, 0, 0);
  fitTerrainContext(g, fullAtlas, world);
  g.strokeStyle = "#f0d5a794";
  g.lineWidth = 58;
  for (const trail of trails) {
    terrainPath(g, trail);
    g.stroke();
  }
}

let fitFrame = 0;
let landscape;
function fit() {
  const viewport = window.visualViewport;
  const width = viewport?.width || window.innerWidth;
  const height = viewport?.height || window.innerHeight;
  stage.style.setProperty("--viewport-width", width + "px");
  stage.style.setProperty("--viewport-height", height + "px");
  stage.style.setProperty("--viewport-left", (viewport?.offsetLeft ?? 0) + "px");
  stage.style.setProperty("--viewport-top", (viewport?.offsetTop ?? 0) + "px");
  stage.toggleAttribute("data-landscape", width / height >= 4 / 3 && height <= 540);
  const wide = width > height;
  if (landscape !== undefined && landscape !== wide) clearInput();
  landscape = wide;
  view.width = canvas.clientWidth;
  view.height = canvas.clientHeight;
  view.ratio = Math.min(devicePixelRatio || 1, 2);
  scene?.resize(view);
}

function scheduleFit() {
  if (fitFrame) return;
  fitFrame = requestAnimationFrame(() => {
    fitFrame = 0;
    fit();
  });
}
window.addEventListener("resize", scheduleFit);
window.visualViewport?.addEventListener("resize", scheduleFit);
window.visualViewport?.addEventListener("scroll", scheduleFit);
screen.orientation?.addEventListener?.("change", scheduleFit);
fit();

const fullscreenButtons = document.querySelectorAll("[data-fullscreen]");
if (matchMedia("(any-pointer: coarse)").matches && document.fullscreenEnabled && stage.requestFullscreen) {
  for (const button of fullscreenButtons) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === stage) {
          await document.exitFullscreen();
        } else {
          await stage.requestFullscreen();
          if (document.fullscreenElement === stage) await screen.orientation?.lock?.("landscape");
        }
      } catch {
        // Manual rotation also works when a browser declines an orientation lock.
      }
    });
  }
  document.addEventListener("fullscreenchange", () => {
    const active = document.fullscreenElement === stage;
    for (const button of fullscreenButtons) {
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute("aria-label", active ? "全画面を終了する" : "全画面にする");
      if (button.closest(".cover-buttons")) button.textContent = active ? "全画面を終了" : "全画面";
    }
    scheduleFit();
  });
}

function clearInput() {
  keys.clear();
  swimPointers.clear();
  stickPointer = null;
  cameraPointer = null;
  stickKnob.style.transform = "";
  guardPointer = null;
  touch.x = 0;
  touch.y = 0;
  touch.guard = false;
}

function clearEncounter() {
  if (beast) removeFaunaHazards(beast);
  beast = null;
  elapsed = 0;
  shake = 0;
  flash = 0;
  particles.length = 0;
  floaters.length = 0;
  tracks.length = 0;
  lastTrackDistance = 0;
}

function startExploration() {
  clearEncounter();
  faunaHazards.length = 0;
  player = {
    x: camp.x, y: camp.y, angle: -0.06, health: 100, stamina: 100,
    elevation: scene.heightAt(camp.x, camp.y), oxygen: maxOxygen, swimming: false, submerged: false, swimInput: 0,
    attack: 0, attackId: 0, swing: swordSlash, dodge: 0, dodgeAngle: 0,
    hurt: 0, guard: false, stunned: 0, moving: false,
  };
  refreshWildlife();
  camera.yaw = 0;
  camera.pitch = 0.47;
  scene.resetCamera();
  setOverview(false);
  clearInput();
  byId("cover").hidden = true;
  byId("hud").hidden = false;
  resumeField();
}

const nearBoard = () => distance(player, camp.board) <= camp.reach;
const activeQuest = () => beast && beast.phase !== "down";

function openQuestBoard() {
  if (state !== "play" || !nearBoard()) return;
  state = "board";
  clearInput();
  updateQuestBoard();
  byId("quest-board").hidden = false;
  byId("hud").inert = true;
  byId("screen-controls").hidden = true;
  updateHud();
  byId("close-board").focus();
}

function updateQuestBoard() {
  const active = activeQuest();
  questList.hidden = !!active;
  byId("quest-filter-row").hidden = !!active;
  byId("abandon-quest").hidden = !active;
  byId("board-active").hidden = !active;
  if (active) byId("board-active").textContent = "受注中　" + beast.quest.name;
  byId("board-status").hidden = true;
}

function questSpawn(quest) {
  const [x, y] = quest.spawn;
  const habitat = habitatAt(x, y);
  const clearance = quest.size ? 48 * quest.size : 52;
  const candidates = [];
  for (const [dx, dy] of [[0,0],[-158,42],[153,-37],[-81,-72],[83,67],[-207,-61],[201,57],[64,-107],
    [64,255],[128,298],[-56,343],[143,-288]]) {
    const point = { x: x + dx, y: y + dy };
    if (habitatAt(point.x, point.y) !== habitat || distance(player, point) < 385) continue;
    if (quest === quests.zegrado ? waterDepth(point.x, point.y) < 235 : isWater(point.x, point.y)) continue;
    if (nearbyTrees(point.x, point.y, Math.max(140, clearance + 35)).some(tree => distance(point, tree) < tree.radius + clearance)) continue;
    candidates.push(point);
  }
  const separated = candidates.filter(point => !wildlifeNear(point, quest === quests.magragan ? 520 : 180));
  const pool = separated.length ? separated : candidates;
  return pool[Math.floor(Math.random() * pool.length)] ?? { x, y };
}

function createCreature(kind, x, y, angle, wild = false) {
  const quest = quests[kind];
  const maxHealth = wild && kind === "branch" ? 84 : quest.maxHealth;
  const creature = {
    kind, quest, x, y, angle, maxHealth, health: maxHealth, phase: "idle", wild,
    timer: 0, seen: false, fled: false, hit: 0, tagged: false,
    attackCount: 0, turn: 1, pace: 0, enraged: false,
    legs: { leftLeg: 0, rightLeg: 0 }, fireProgress: 0, fireAfterglow: 0,
  };
  if (quest.fauna) resetFauna(creature);
  if (kind === "scarlet") creature.flight = { altitude: 0, duration: 1, target: null, origin: null };
  if (kind === "ironjaw") creature.motion = { clip: "Idle", time: 0, sections: ironjawAsset?.sample("Idle", 0) };
  if (kind === "magragan") {
    creature.motion = { clip: "Idle", time: 0, sections: magraganAsset?.sample("Idle", 0).sections };
    creature.flight = { altitude: 0, extra: 0, target: null, origin: null, settling: false };
  }
  if (kind === "zegrado") resetZegrado(creature);
  return creature;
}

function prepareIronjaw() {
  if (ironjawAsset) return Promise.resolve(ironjawAsset);
  ironjawLoad ??= scene.prepareIronjaw(quests.ironjaw.size).then(asset => {
    asset.rushReach = ironjawRushSpeeds.map(speed => ironjawRushReach(asset, speed));
    ironjawAsset = asset;
    return asset;
  }).finally(() => { ironjawLoad = null; });
  return ironjawLoad;
}

function prepareMagragan() {
  if (magraganAsset) return Promise.resolve(magraganAsset);
  magraganLoad ??= scene.prepareMagragan(quests.magragan.size).then(asset => {
    const { wing } = asset.sample("WingSlam", asset.durations.WingSlam * .54);
    const lowest = Math.min(...wing.map(([, , y]) => y));
    const contacts = wing.filter(([, , y]) => y <= lowest + 61);
    const average = axis => contacts.reduce((sum, point) => sum + point[axis], 0) / contacts.length;
    asset.wingfall = { forward: average(0), side: average(1), radius: 112 };
    magraganAsset = asset;
    return asset;
  }).finally(() => { magraganLoad = null; });
  return magraganLoad;
}

function prepareZegrado() {
  if (zegradoAsset) return Promise.resolve(zegradoAsset);
  zegradoLoad ??= scene.prepareZegrado().then(asset => {
    zegradoAsset = asset;
    return asset;
  }).finally(() => { zegradoLoad = null; });
  return zegradoLoad;
}

async function acceptQuest(kind) {
  if (state !== "board" || accepting || activeQuest()) return;
  const quest = quests[kind];
  const close = byId("close-board");
  const buttons = Array.from(questList.querySelectorAll("button"));
  const status = byId("board-status");
  accepting = true;
  for (const button of [...buttons, close]) button.disabled = true;
  status.textContent = "依頼を受注中…";
  status.hidden = false;
  try {
    if (kind === "scarlet") await scene.prepareScarlet();
    if (kind === "ironjaw") await prepareIronjaw();
    if (kind === "magragan") await prepareMagragan();
    if (kind === "zegrado") await prepareZegrado();
    clearEncounter();
    const { x, y } = questSpawn(quest);
    beast = createCreature(kind, x, y, quest.spawn[2]);
    byId("beast-name").textContent = quest.name;
    setOverview(true);
    announce(quest.name + "の討伐を受注しました");
    resumeField();
  } catch (error) {
    console.error("Grand Hunt quest:", error);
    status.textContent = "対象の読み込みに失敗しました";
    close.focus();
  } finally {
    accepting = false;
    for (const button of [...buttons, close]) button.disabled = false;
  }
}

function endHunt(won) {
  state = won ? "won" : "lost";
  const minutes = Math.floor(elapsed / 60);
  const seconds = String(Math.floor(elapsed % 60)).padStart(2, "0");
  const result = won ? "報酬　" + beast.quest.reward + "\n狩猟時間　" + minutes + ":" + seconds : "";
  showModal(won ? "討伐成功" : "狩猟失敗", "野営地へ戻る", result);
  if (won) {
    note(392, 0.22, "triangle", 0.14);
    note(523, 0.29, "triangle", 0.13, 0.14);
    note(659, 0.44, "triangle", 0.12, 0.3);
  }
}

function showModal(title, action, copy = "") {
  clearInput();
  byId("modal-title").textContent = title;
  const details = byId("modal-copy");
  details.textContent = copy;
  details.hidden = !copy;
  byId("modal-primary").textContent = action;
  byId("explore").hidden = state !== "won";
  byId("return-camp").hidden = state !== "pause" || !!activeQuest() || nearBoard();
  byId("modal").hidden = false;
  byId("screen-controls").hidden = true;
  byId("modal-primary").focus();
}

function togglePause() {
  if (state === "play") {
    state = "pause";
    showModal("一時停止", "再開");
  } else if (state === "pause") {
    resumeField();
  }
}

function resumeField() {
  state = "play";
  byId("modal").hidden = true;
  byId("quest-board").hidden = true;
  byId("hud").inert = false;
  byId("screen-controls").hidden = false;
  updateHud();
  canvas.focus({ preventScroll: true });
}

function titleScreen() {
  clearInput();
  state = "title";
  byId("modal").hidden = true;
  byId("quest-board").hidden = true;
  byId("hud").inert = false;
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

let breathNoise;
function combatNoise() {
  if (!breathNoise) {
    breathNoise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = breathNoise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  return breathNoise;
}

function fireSound(released) {
  if (!soundOn || audio?.state !== "running") return;
  const now = audio.currentTime;
  const duration = released ? 0.71 : 0.88;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  source.buffer = combatNoise();
  filter.type = "lowpass";
  filter.Q.value = 0.65;
  filter.frequency.setValueAtTime(released ? 1550 : 170, now);
  filter.frequency.exponentialRampToValueAtTime(released ? 165 : 850, now + duration);
  envelope.gain.setValueAtTime(0.001, now);
  envelope.gain.exponentialRampToValueAtTime(released ? 0.32 : 0.17, now + (released ? 0.055 : 0.54));
  envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter).connect(envelope).connect(audio.destination);
  source.start(now);
  source.stop(now + duration);
  note(released ? 102 : 48, duration, "triangle", released ? 0.13 : 0.055, 0, released ? 39 : 115);
}

function ironjawRoarSound(dist, timeScale) {
  if (!soundOn || audio?.state !== "running") return;
  const now = audio.currentTime;
  const weight = Math.max(.22, 1 - dist / 1160);
  const duration = 1.17 * timeScale;
  const voice = audio.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(47, now);
  voice.frequency.exponentialRampToValueAtTime(69, now + .155 * timeScale);
  voice.frequency.setValueAtTime(56, now + .39 * timeScale);
  voice.frequency.exponentialRampToValueAtTime(38, now + duration);

  const grit = audio.createBufferSource();
  grit.buffer = combatNoise();
  grit.loop = true;
  const gritGain = audio.createGain();
  gritGain.gain.value = .42;
  const throat = audio.createBiquadFilter();
  throat.type = "bandpass";
  throat.Q.value = .85;
  throat.frequency.setValueAtTime(325, now);
  throat.frequency.exponentialRampToValueAtTime(145, now + duration);
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.exponentialRampToValueAtTime(.36 * weight, now + .075 * timeScale);
  envelope.gain.exponentialRampToValueAtTime(.15 * weight, now + .46 * timeScale);
  envelope.gain.exponentialRampToValueAtTime(.20 * weight, now + .57 * timeScale);
  envelope.gain.exponentialRampToValueAtTime(.001, now + duration);
  voice.connect(throat);
  grit.connect(gritGain).connect(throat);
  throat.connect(envelope).connect(audio.destination);
  voice.start(now);
  grit.start(now);
  voice.stop(now + duration);
  grit.stop(now + duration);
  note(102, .30, "sine", .25 * weight, 0, 34);
  note(51, 1.02 * timeScale, "triangle", .15 * weight, .026 * timeScale, 32);
}

function moveDirection() {
  const x = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft")) + touch.x;
  const y = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp")) + touch.y;
  const length = Math.hypot(x, y);
  if (length <= 0.12) return null;
  const forward = -y / Math.max(length, 1);
  const side = x / Math.max(length, 1);
  const cos = Math.cos(camera.yaw);
  const sin = Math.sin(camera.yaw);
  const worldX = cos * forward - sin * side;
  const worldY = sin * forward + cos * side;
  return { x: worldX, y: worldY, angle: Math.atan2(worldY, worldX) };
}

function constrain(actor, radius) {
  actor.x = clamp(actor.x, world.minX + radius + 12, world.maxX - radius - 12);
  actor.y = clamp(actor.y, world.minY + radius + 12, world.maxY - radius - 12);
}

function solidMove(actor, dx, dy, radius) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12));
  for (let i = 0; i < steps; i++) {
    const { x: previousX, y: previousY } = actor;
    actor.x += dx / steps;
    actor.y += dy / steps;
    constrain(actor, radius);
    if (actor.kind && actor.kind !== "zegrado" && waterDepth(actor.x, actor.y) > 59) {
      const limit = Math.max(59, waterDepth(previousX, previousY));
      if (waterDepth(actor.x, actor.y) > limit) {
        if (waterDepth(actor.x, previousY) <= limit) actor.y = previousY;
        else if (waterDepth(previousX, actor.y) <= limit) actor.x = previousX;
        else { actor.x = previousX; actor.y = previousY; }
      }
    }
    for (const tree of nearbyTrees(actor.x, actor.y, radius + 28)) {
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

const hunterCombatHeight = () => player.elevation + (player.swimming ? 39 : 43);

function nearestBeastSection(beast, target) {
  const dx = Math.cos(beast.angle);
  const dy = Math.sin(beast.angle);
  let nearest = null;
  const sections = beast.motion?.sections ?? beast.quest.sections;
  const vertical = target === player && (player.swimming || beast.kind === "zegrado");
  const base = vertical ? beast.elevation ?? scene.heightAt(beast.x, beast.y) : 0;
  const aim = vertical ? hunterCombatHeight() : 0;
  for (const [offset, radius, side = 0, part, height = 39] of sections) {
    const x = beast.x + dx * offset - dy * side;
    const y = beast.y + dy * offset + dx * side;
    const elevation = base + height;
    const gap = Math.hypot(target.x - x, target.y - y, vertical ? aim - elevation : 0) - radius;
    if (!nearest || gap < nearest.gap) nearest = { x, y, gap, part, elevation };
  }
  return nearest;
}

function sectionPosition(beast, [forward, , side = 0]) {
  const cos = Math.cos(beast.angle), sin = Math.sin(beast.angle);
  return { x: beast.x + cos * forward - sin * side, y: beast.y + sin * forward + cos * side };
}

// Let the body finish loading its weight before the fast contact, then
// settle into a slower recovery. The pose clock also drives the hit window.
function apexAttackDelta(time, impact, dt, speed = 1) {
  const rush = smoothProgress((time - impact + .24) / .24) * (1 - smoothProgress((time - impact - .12) / .25));
  const recovery = smoothProgress((time - impact - .34) / .31);
  return dt * speed * (.91 + .35 * rush - .12 * recovery);
}

function battleTarget(reach, swing = false) {
  let nearest = null;
  for (const actor of [beast, ...wildlife]) {
    if (!actor || actor.phase === "down" || actor.flight?.altitude > 26 || actor.faunaState?.buried || actor.faunaState?.altitude > 65 ||
        distance(player, actor) > (actor.kind === "ironjaw" ? ironjawAsset.reach :
          actor.kind === "magragan" ? magraganAsset.reach : actor.kind === "zegrado" ? zegradoAsset.reach : 340) + reach ||
        (swing && actor.phase === "flee")) continue;
    const section = nearestBeastSection(actor, player);
    if (section.gap >= reach || (nearest && section.gap >= nearest.section.gap)) continue;
    const bearing = Math.abs(angleDelta(direction(player, section), player.angle));
    if (swing && section.gap > 0 && bearing > 1.04) continue;
    nearest = { actor, section };
  }
  return nearest;
}

function separateHunter() {
  const body = battleTarget(13)?.section;
  if (!body) return;
  const angle = direction(body, player);
  const room = 13 - body.gap;
  solidMove(player, Math.cos(angle) * room, Math.sin(angle) * room, 13);
}

function attack(angle, swing = swordSlash) {
  if (state !== "play" || player.attack > 0 || player.dodge > 0 || player.stunned > 0 ||
      touch.guard || keys.has("KeyK") || player.stamina < swing.stamina) return;
  if (Number.isFinite(angle)) player.angle = angle;
  else {
    const body = battleTarget(104)?.section;
    if (body) player.angle = direction(player, body);
    else player.angle = moveDirection()?.angle ?? player.angle;
  }
  player.guard = false;
  player.swing = swing;
  player.attack = swing.duration;
  player.attackId++;
  player.stamina -= swing.stamina;
  if (swing.special) note(113, 0.42, "triangle", 0.10, 0, 202);
  else note(208, 0.13, "triangle", 0.075, 0, 63);
}

function dodge() {
  if (state !== "play" || player.dodge > 0 || player.stunned > 0 || player.stamina < 22) return;
  player.attack = 0;
  player.guard = false;
  player.dodge = 0.32;
  player.stamina -= 22;
  player.dodgeAngle = moveDirection()?.angle ?? player.angle;
  player.angle = player.dodgeAngle;
  burst(player.x, player.y + 8, 9, player.swimming ? "#a6e6f5" : "#d5bf7b", 90,
    player.swimming ? hunterCombatHeight() : undefined);
  note(144, 0.13, "sine", 0.08, 0, 46);
}

function burst(x, y, count, color, speed, elevation, dust = false) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * tau;
    const momentum = speed * (0.27 + Math.random() * 0.73);
    const time = (dust ? .48 : .26) + Math.random() * .32;
    const size = dust ? 24 + Math.random() * 24 : 1.4 + Math.random() * 3;
    particles.push({ x, y, elevation, dx: Math.cos(angle) * momentum, dy: Math.sin(angle) * momentum, time, max: time, size, color, dust });
  }
}

function floating(text, x, y, color, elevation) {
  floaters.push({ text, x, y, color, elevation, time: 0.8 });
}

function announce(text) {
  byId("announcement").textContent = text;
}

function hurtPlayer(beast, damage, contact) {
  if (player.hurt > 0 || player.dodge > 0.035 || beast.tagged) return;
  if (player.submerged && beast.kind !== "zegrado" && hunterCombatHeight() < scene.heightAt(beast.x, beast.y) - 27) return;
  const elevation = player.swimming ? hunterCombatHeight() : undefined;
  beast.tagged = true;
  const facing = Math.abs(angleDelta(direction(player, contact ?? nearestBeastSection(beast, player)), player.angle));
  const blocked = player.guard && facing < 1.35 && player.stamina >= 17;
  if (blocked) {
    player.stamina -= 17;
    player.hurt = 0.42;
    shake = 0.18;
    floating("防御", player.x, player.y - 23, "#f6dd95", elevation);
    burst(player.x, player.y, 13, "#f3dc9a", 150, elevation);
    note(278, 0.17, "triangle", 0.14, 0, 162);
    return;
  }
  if (beast.wild && beast.kind === "branch") damage = Math.ceil(damage * 0.56);
  player.health = Math.max(0, player.health - damage);
  player.hurt = 0.78;
  player.attack = 0;
  player.stunned = 0.2;
  flash = 0.26;
  shake = 0.28;
  const away = direction(beast, player);
  solidMove(player, Math.cos(away) * 29, Math.sin(away) * 29, 13);
  floating("−" + damage, player.x, player.y - 21, "#ffac8a", elevation);
  burst(player.x, player.y, 12, "#e08463", 108, elevation);
  note(149, 0.22, "triangle", 0.18, 0, 49);
  if (player.health <= 0) endHunt(false);
}

function strikeBeast() {
  if (player.lastHit === player.attackId) return;
  const swing = player.swing;
  const target = battleTarget(swing.reach, true);
  if (!target) return;
  const { actor: beast, section: body } = target;
  player.lastHit = player.attackId;
  const exposed = beast.phase === "stuck" || beast.phase === "landing" ||
    ((beast.quest.fauna || beast.kind === "ironjaw" || beast.kind === "magragan" || beast.kind === "zegrado") && beast.phase === "recover");
  const rear = Math.abs(angleDelta(direction(beast, player), beast.angle)) > 1.55;
  let damage = exposed ? 30 : rear ? 21 : 15;
  if (beast.kind === "ember") damage = hitEmberjaw(beast, body, exposed);
  if (beast.kind === "scarlet") {
    damage = exposed ? (body.part === "head" || body.part === "wing" ? 35 : 28) :
      body.part === "head" || body.part === "leg" ? 21 : 15;
  }
  if (beast.kind === "ironjaw" || beast.kind === "magragan") {
    const weakPoint = body.part === "head" || body.part === "jaw" || body.part === "leg" || body.part?.startsWith("foot") ||
      (beast.kind === "magragan" && body.part === "chest");
    damage = exposed ? (weakPoint ? 33 : 27) : weakPoint ? 21 : 15;
  }
  if (beast.kind === "zegrado") {
    const weakPoint = body.part === "head" || body.part === "limb";
    damage = exposed ? (weakPoint ? 34 : 26) : weakPoint ? 22 : 15;
  }
  damage = Math.round(damage * swing.damageScale);
  if (beast.quest.fauna) damage = faunaGuardDamage(beast, body, damage);
  beast.health = Math.max(0, beast.health - damage);
  if (beast.wild) {
    beast.engaged = true;
    beast.seen = true;
    if (beast.phase === "roam" || beast.phase === "returning") beast.phase = "idle";
  }
  beast.hit = 0.18;
  shake = swing.special ? 0.24 : exposed ? 0.17 : 0.1;
  const elevation = player.swimming || beast.kind === "zegrado" ? body.elevation : undefined;
  floating(String(damage), elevation === undefined ? beast.x : body.x,
    elevation === undefined ? beast.y - 27 : body.y, exposed ? "#ffe28b" : "#fff3d2", elevation);
  const impactDistance = Math.max(0, body.gap);
  const impactAngle = direction(player, body);
  burst(player.x + Math.cos(impactAngle) * impactDistance, player.y + Math.sin(impactAngle) * impactDistance,
    swing.special ? 25 : exposed ? 19 : 11, swing.special ? "#ffad69" : "#fdd894",
    165, player.swimming ? hunterCombatHeight() : undefined);
  note(exposed ? 143 : 193, 0.15, "triangle", 0.12, 0, 64);
  if (beast.health <= 0) {
    if (!beast.wild && !beast.fled && (beast.kind === "branch" || beast.kind === "ember")) {
      beast.health = 1;
      flee(beast);
      return;
    }
    beast.phase = "down";
    beast.apexGuard = null;
    if (beast.flight) beast.flight.altitude = 0;
    if (beast.kind === "magragan") {
      beast.magmaZone = null;
      setMagraganMotion(beast, "Idle", 0);
    }
    if (beast.kind === "zegrado") settleZegrado(beast);
    if (beast.wild) {
      beast.respawnAt = fieldTime + (beast.kind === "branch" ? 95 : 270);
      announce("野生の" + beast.quest.name + "を討伐しました");
    } else endHunt(true);
    return;
  }
  if (!beast.wild && beast.kind === "branch" && beast.health <= 96 && !beast.fled && beast.phase !== "stuck") flee(beast);
}

function flee(beast) {
  beast.phase = "flee";
  beast.fled = true;
  beast.timer = 0;
  announce(beast.quest.name + "が逃走中");
  note(95, 0.52, "triangle", 0.13, 0, 52);
}

function updateHunterWater(dt) {
  const floor = scene.heightAt(player.x, player.y);
  const afloat = waterDepth(player.x, player.y) >= floatOffset + 8;
  if (afloat) {
    const surface = sea.level - floatOffset;
    player.swimInput = Number(keys.has("KeyR") || swimPointers.has(1)) - Number(keys.has("KeyC") || swimPointers.has(-1));
    const previous = player.swimming ? player.elevation : surface;
    const lift = player.stunned > 0 ? 0 : player.swimInput * (player.attack > 0 ? 81 : 108);
    player.elevation = clamp(previous + lift * dt, floor + 8, surface);
  } else {
    player.elevation = floor;
    player.swimInput = 0;
    swimPointers.clear();
  }
  player.swimming = afloat;
  player.submerged = afloat && player.elevation + 49 < sea.level;
  player.oxygen = clamp(player.oxygen + (player.submerged ? -dt : dt * 19), 0, maxOxygen);
  if (player.oxygen <= 0 && player.submerged) {
    player.health = Math.max(0, player.health - 11 * dt);
    flash = Math.max(flash, .12);
    if (player.health <= 0) endHunt(false);
  }
}

function updatePlayer(dt) {
  const movement = moveDirection();
  const attackBefore = player.attack;
  player.attack = Math.max(0, player.attack - dt);
  player.hurt = Math.max(0, player.hurt - dt);
  player.stunned = Math.max(0, player.stunned - dt);
  player.moving = false;
  const waterResistance = player.swimming ? .79 : 1;
  if (player.dodge > 0) {
    player.dodge = Math.max(0, player.dodge - dt);
    solidMove(player, Math.cos(player.dodgeAngle) * 395 * waterResistance * dt,
      Math.sin(player.dodgeAngle) * 395 * waterResistance * dt, 13);
    updateHunterWater(dt);
    return;
  }

  player.guard = player.attack <= 0 && player.stunned <= 0 && (keys.has("KeyK") || touch.guard) && player.stamina >= 4;
  const guarding = player.guard ? battleTarget(245) : null;
  if (guarding) {
    const { actor, section } = guarding;
    player.angle = direction(player, actor.apexGuard ?? (actor.ironAction === "downBite" ? actor : section));
  }
  if (movement && player.stunned <= 0) {
    if (!guarding && player.attack <= 0) player.angle = movement.angle;
    const speed = (player.guard ? 128 : player.attack > 0 ? 172 : 223) * waterResistance *
      (fieldTime < (player.chillUntil ?? 0) ? .78 : 1);
    solidMove(player, movement.x * speed * dt, movement.y * speed * dt, 13);
    player.moveAngle = movement.angle;
    player.moving = true;
  }
  updateHunterWater(dt);
  if (state !== "play") return;
  if (player.moving) separateHunter();
  const { hitStart, hitEnd } = player.swing;
  if (attackBefore > 0 && player.attack <= hitStart && player.attack >= hitEnd) strikeBeast();
  if (player.attack <= 0) player.stamina = Math.min(100, player.stamina + (player.guard ? 8 : 27) * dt);
}

function aimBeast(beast, target, rate, dt) {
  const angle = direction(beast, target);
  beast.angle += clamp(angleDelta(angle, beast.angle), -rate * dt, rate * dt);
}

function walkBeast(beast, speed, dt, heading = beast.angle) {
  const { x, y } = beast;
  solidMove(beast, Math.cos(heading) * speed * dt, Math.sin(heading) * speed * dt, beastBodyRadius(beast));
  const travel = Math.hypot(beast.x - x, beast.y - y);
  beast.pace += (beast.wild ? travel : speed * dt) * .085;
  if (beast.wild) beast.walking = travel > .015;
  if (beast.kind === "ironjaw") {
    // Drive the baked gait from distance traveled to match its planted stride.
    const clip = speed >= 105 ? "Run" : "Walk";
    if (beast.wild && !beast.walking) advanceIronjawMotion(beast, "Idle", dt, true);
    else advanceIronjawMotion(beast, clip, travel / ironjawAsset.gait[clip], true);
  } else if (beast.kind === "magragan") {
    advanceMagraganMotion(beast, travel > .02 ? "Walk" : "Idle",
      travel > .02 ? travel / magraganAsset.stride : dt, true);
  }
}

function beastBodyRadius(beast) {
  return beast.quest.radius ?? (beast.quest.size ? 48 * beast.quest.size : 28);
}

function steerWalkBeast(beast, target, speed, dt, turnRate = 6) {
  if (beast.wild) return steerWildBeast(beast, target, speed, dt, turnRate);
  const base = direction(beast, target);
  const rotations = [0, 0.62, -0.62, 1.15, -1.15, 1.7, -1.7];
  const radius = beastBodyRadius(beast);
  const safe = rotations.find((rotation) => {
    const angle = base + rotation;
    const x = beast.x + Math.cos(angle) * (radius + 26);
    const y = beast.y + Math.sin(angle) * (radius + 26);
    const edge = radius + 13;
    if (x < world.minX + edge || x > world.maxX - edge || y < world.minY + edge || y > world.maxY - edge) return false;
    return !nearbyTrees(x, y, radius + 59).some(tree => distance({ x, y }, tree) < tree.radius + radius);
  });
  const angle = base + (safe ?? 0);
  aimBeast(beast, { x: beast.x + Math.cos(angle), y: beast.y + Math.sin(angle) }, turnRate, dt);
  walkBeast(beast, speed, dt);
}

function hitEmberjaw(beast, section, exposed) {
  if (exposed) return 29;
  const part = section.part;
  if (part === "throat" && beast.phase === "recover") return 26;
  const before = beast.legs[part];
  if (before === undefined) return 13;
  beast.legs[part] += 20;
  if (before < 60 && beast.legs[part] >= 60) {
    beast.phase = "stuck";
    beast.timer = 2.05;
    announce(beast.quest.name + "が転倒しました");
  }
  return 20;
}

function updateEmberjaw(beast, dt, dist) {
  const fire = beast.quest.fire;
  const recover = (time) => {
    beast.phase = "recover";
    beast.timer = time;
  };
  switch (beast.phase) {
    case "idle":
      if (dist < 340) {
        beast.phase = "roar";
        beast.timer = beast.quest.roarDuration;
        shake = Math.max(shake, 0.19);
        burst(beast.x, beast.y, 12, "#b29a72", 80);
        note(67, 0.67, "sawtooth", 0.083, 0.07, 38);
        note(112, 0.53, "triangle", 0.10, 0.12, 54);
      }
      break;
    case "roar":
      aimBeast(beast, player, 3.2, dt);
      if (beast.timer <= 0) {
        beast.phase = "approach";
        beast.timer = 0.18;
      }
      break;
    case "approach": {
      const gap = nearestBeastSection(beast, player).gap;
      if (dist < 390 && beast.timer <= 0 && (gap < 94 || beast.enraged)) {
        const useFire = beast.enraged && beast.attackCount % 3 === 0;
        beast.attackCount++;
        beast.phase = useFire ? "fireWindup" : gap < 46 ? "biteWindup" : "windup";
        beast.timer = useFire ? fire.windup : beast.phase === "biteWindup" ? 0.64 : 0.93;
        beast.tagged = false;
        if (useFire) fireSound(false);
        else note(80, 0.49, "triangle", 0.13, 0, 47);
      } else if (gap > 39) steerWalkBeast(beast, player, beast.enraged ? 152 : 126, dt);
      else aimBeast(beast, player, 4.3, dt);
      break;
    }
    case "biteWindup":
    case "windup":
    case "fireWindup": {
      const breathe = beast.phase === "fireWindup";
      if (beast.timer > (breathe ? 0.60 : 0.30)) aimBeast(beast, player, 7.8, dt);
      if (beast.timer > 0) break;
      const bite = beast.phase === "biteWindup";
      beast.phase = breathe ? "fire" : bite ? "bite" : "charge";
      beast.timer = breathe ? fire.duration : bite ? 0.24 : 0.54;
      if (breathe) {
        beast.fireProgress = 0;
        shake = Math.max(shake, Math.max(0, 1 - dist / 660) * 0.22);
        fireSound(true);
      } else note(110, 0.21, "triangle", 0.14, 0, 44);
      break;
    }
    case "bite":
    case "charge": {
      const bite = beast.phase === "bite";
      const injured = beast.legs.leftLeg >= 60 || beast.legs.rightLeg >= 60;
      const speed = bite ? 292 : injured ? 418 : 510;
      const fx = Math.cos(beast.angle), fy = Math.sin(beast.angle);
      const x = beast.x + fx * speed * dt, y = beast.y + fy * speed * dt;
      const snout = { x: x + fx * fire.start, y: y + fy * fire.start };
      const obstacle = nearbyTrees(snout.x, snout.y).find((tree) => distance(snout, tree) < tree.radius + 15);
      if (obstacle) {
        burst(obstacle.x, obstacle.y, bite ? 8 : 29, "#c6a376", 150);
        recover(bite ? 0.83 : 1.36);
        break;
      }
      walkBeast(beast, speed, dt);
      const fromCenter = (player.x - beast.x) * fx + (player.y - beast.y) * fy;
      if (fromCenter > (bite ? 45 : -13) && nearestBeastSection(beast, player).gap < 24) hurtPlayer(beast, bite ? 21 : 31);
      if (beast.timer <= 0) recover(bite ? 0.88 : 1.14);
      break;
    }
    case "fire": {
      const { start, reach, spread, duration } = fire;
      const mouth = { x: beast.x + Math.cos(beast.angle) * start, y: beast.y + Math.sin(beast.angle) * start };
      beast.fireProgress = Math.min(1, (1 - beast.timer / duration) * 2.65);
      const length = beast.fireProgress * reach;
      if (distance(mouth, player) <= length && Math.abs(angleDelta(direction(mouth, player), beast.angle)) < spread) hurtPlayer(beast, 37);
      if (beast.timer <= 0) {
        beast.fireAfterglow = 0.48;
        recover(1.62);
      }
      break;
    }
    case "flee":
      if (distance(beast, beast.quest.retreat) < 45) recover(1.15);
      else steerWalkBeast(beast, beast.quest.retreat, 180, dt);
      break;
    case "stuck":
    case "recover":
      if (beast.timer > 0) break;
      if (!beast.wild && !beast.fled && beast.health <= 81) {
        flee(beast);
      } else {
        if (!beast.enraged && beast.health <= 155) {
          beast.enraged = true;
          beast.attackCount = 0;
        }
        beast.phase = "approach";
        beast.timer = 0.3;
      }
      break;
  }
}

const scarletTiming = {
  roar: 1.02, takeoff: 1.14, airborne: 1.55, diveAim: 0.98, dive: 0.57,
  landing: 2.3, biteWindup: 0.62, bite: 0.3, recover: 1.07,
};

function scarletPhase(beast, phase, duration = scarletTiming[phase]) {
  beast.phase = phase;
  beast.timer = duration;
  beast.flight.duration = duration;
}

function clearLandingPoint(beast, target, clearance = 42, fallback) {
  const clear = point => !isWater(point.x, point.y) &&
    !nearbyTrees(point.x, point.y, clearance + 43).some(tree => distance(point, tree) < tree.radius + clearance);
  const point = { x: target.x, y: target.y };
  constrain(point, clearance + 3);
  if (clear(point)) return point;
  for (const radius of [65, 120, 190, 275, 420, 630]) {
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * tau;
      const candidate = { x: point.x + Math.cos(angle) * radius, y: point.y + Math.sin(angle) * radius };
      constrain(candidate, clearance + 3);
      if (clear(candidate)) return candidate;
    }
  }
  if (fallback) return fallback;
  const [x, y] = beast.quest.spawn;
  return { x, y };
}

function updateScarlet(beast, dt, dist) {
  const flight = beast.flight;
  const height = beast.quest.flightHeight;
  const progress = clamp(1 - beast.timer / flight.duration, 0, 1);
  switch (beast.phase) {
    case "idle":
      if (dist >= 345) break;
      scarletPhase(beast, "roar");
      note(86, 0.66, "sawtooth", 0.10, 0.04, 48);
      note(154, 0.43, "triangle", 0.13, 0.09, 86);
      shake = 0.17;
      break;
    case "roar":
      aimBeast(beast, player, 3.8, dt);
      if (beast.timer <= 0) scarletPhase(beast, "approach", 0.3);
      break;
    case "approach": {
      const gap = nearestBeastSection(beast, player).gap;
      if (dist < 390 && beast.timer <= 0) {
        const bite = beast.attackCount % 3 === 1 && gap < 62;
        beast.attackCount++;
        beast.tagged = false;
        if (bite) {
          scarletPhase(beast, "biteWindup");
          note(131, 0.36, "triangle", 0.14, 0, 57);
        } else {
          flight.target = null;
          scarletPhase(beast, "takeoff");
          burst(beast.x, beast.y, 16, "#b8a48f", 128);
          note(116, 0.47, "sawtooth", 0.065, 0, 71);
        }
      } else if (gap > 37) steerWalkBeast(beast, player, 118, dt);
      else aimBeast(beast, player, 4.6, dt);
      break;
    }
    case "biteWindup":
      if (beast.timer > 0.21) aimBeast(beast, player, 7, dt);
      if (beast.timer <= 0) scarletPhase(beast, "bite");
      break;
    case "bite": {
      walkBeast(beast, 185, dt);
      const facing = Math.abs(angleDelta(direction(beast, player), beast.angle));
      if (facing < 0.94 && nearestBeastSection(beast, player).gap < 24) hurtPlayer(beast, 21);
      if (beast.timer <= 0 && state === "play") scarletPhase(beast, "recover");
      break;
    }
    case "takeoff":
      flight.altitude = height * smoothProgress((progress - 0.18) / 0.82);
      if (beast.timer <= 0) scarletPhase(beast, "airborne");
      break;
    case "airborne": {
      const sign = beast.attackCount % 2 === 0 ? 1 : -1;
      const orbit = direction(player, beast) + sign * 0.73;
      aimBeast(beast, { x: player.x + Math.cos(orbit) * 285, y: player.y + Math.sin(orbit) * 285 }, 4.2, dt);
      beast.x += Math.cos(beast.angle) * 226 * dt;
      beast.y += Math.sin(beast.angle) * 226 * dt;
      constrain(beast, 45);
      flight.altitude = height + 9 * Math.sin(progress * tau);
      if (beast.timer <= 0) {
        flight.origin = { x: beast.x, y: beast.y };
        const angle = direction(beast, player);
        flight.target = clearLandingPoint(beast, { x: player.x - 27 * Math.cos(angle), y: player.y - 27 * Math.sin(angle) });
        flight.altitude = height;
        scarletPhase(beast, "diveAim");
        note(214, 0.7, "triangle", 0.16, 0, 68);
      }
      break;
    }
    case "diveAim":
      aimBeast(beast, flight.target, 7, dt);
      if (beast.timer <= 0) {
        beast.angle = direction(beast, flight.target);
        scarletPhase(beast, "dive");
        note(108, 0.39, "sawtooth", 0.12, 0, 34);
      }
      break;
    case "dive": {
      const travel = smoothProgress(progress);
      beast.x = flight.origin.x + (flight.target.x - flight.origin.x) * travel;
      beast.y = flight.origin.y + (flight.target.y - flight.origin.y) * travel;
      flight.altitude = height * (1 - progress ** 1.38);
      if (beast.timer > 0) break;
      const impact = distance(player, flight.target);
      if (impact < beast.quest.impactRadius) hurtPlayer(beast, 31);
      burst(beast.x, beast.y, 30, "#bea995", 210);
      shake = Math.max(shake, 0.3 * Math.max(0, 1 - impact / 520));
      note(58, 0.42, "triangle", 0.16, 0, 26);
      scarletPhase(beast, "landing");
      break;
    }
    case "landing":
    case "recover":
      if (beast.timer <= 0) scarletPhase(beast, "approach", 0.35);
      break;
  }
}

// Seconds within each clip. Recovery keeps playing the same clip.
const ironjawActions = {
  roar: { clip: "Roar", windup: "roar" },
  bite: { clip: "Bite", windup: "biteWindup", aimUntil: .43, active: [.69, .91], recovery: 1.02 },
  tail: { clip: "TailSweep", windup: "ironTailWindup", strike: "ironTail", active: [.78, 1.19], recovery: 1.30 },
  downBite: { clip: "DownBite", windup: "ironDownBiteWindup", strike: "ironDownBite", aimUntil: .32 },
  stomp: { clip: "StompL", windup: "ironStompWindup", strike: "ironStomp", active: [.90, .97], recovery: 1.17 },
  sideBite: { clip: "SideBiteL", windup: "ironSideWindup", active: [.68, 1.02], recovery: 1.16 },
  bellyCrush: { clip: "BellyCrush", windup: "ironBellyWindup", strike: "ironBellyCrush", recovery: 1.40 },
  kick: { clip: "KickL", windup: "ironKickWindup", strike: "ironKick", recovery: 1.24 },
};

function setIronjawMotion(beast, clip, time) {
  beast.motion.clip = clip;
  beast.motion.time = time;
  beast.motion.sections = ironjawAsset.sample(clip, time);
}

function advanceIronjawMotion(beast, clip, delta, loop = false) {
  const time = (beast.motion.clip === clip ? beast.motion.time : 0) + delta;
  const duration = ironjawAsset.durations[clip];
  setIronjawMotion(beast, clip, loop ? time % duration : Math.min(time, duration));
}

function beginIronjawAction(beast, action, clip = ironjawActions[action].clip) {
  beast.ironAction = action;
  beast.phase = ironjawActions[action].windup;
  beast.tagged = false;
  beast.ironClosePressure = 0;
  beast.apexGuard = null;
  if (action === "stomp") beast.apexGuard = ironjawFootfall(beast, clip, ironjawActions.stomp.active[0]);
  else if (action === "kick") {
    const [start, end] = ironjawAsset.closeAttackWindows.kick;
    beast.apexGuard = ironjawFootfall(beast, clip, (start + end) / 2);
  } else if (action === "bellyCrush" || action === "downBite") beast.apexGuard = { x: beast.x, y: beast.y };
  setIronjawMotion(beast, clip, 0);
  if (action === "roar") note(49, .50, "triangle", .10, 0, 37);
  else if (action !== "downBite") note(90, .47, "triangle", .14, 0, 39);
}

function endIronjawAction(beast, duration, phase = "approach") {
  beast.ironAction = null;
  beast.apexGuard = null;
  beast.phase = phase;
  beast.timer = duration;
}

function ironjawRushReach(asset, speed) {
  let reach = 0;
  for (let i = 0; i <= 30; i++) {
    const travel = speed * ironjawRushDuration * i / 30;
    const time = (travel / asset.gait.Run) % asset.durations.Run;
    for (const [forward, radius, , part] of asset.sample("Run", time)) {
      if (part !== "head" && part !== "jaw") continue;
      reach = Math.max(reach, forward + travel + (radius + 13));
    }
  }
  return reach;
}

function sweptContactPoint(beast, from, to, parts) {
  const cos = Math.cos(beast.angle);
  const sin = Math.sin(beast.angle);
  const dx = player.x - beast.x;
  const dy = player.y - beast.y;
  const forward = dx * cos + dy * sin;
  const across = -dx * sin + dy * cos;
  for (let index = 0; index < from.length; index++) {
    const [x, radius, z, part] = from[index];
    if (!parts.includes(part)) continue;
    const along = to[index][0] - x;
    const side = to[index][2] - z;
    const segment = along * along + side * side;
    const fraction = segment ? clamp(((forward - x) * along + (across - z) * side) / segment, 0, 1) : 0;
    const localX = x + along * fraction;
    const localZ = z + side * fraction;
    if (Math.hypot(forward - localX, across - localZ) > radius + 13) continue;
    return { x: beast.x + cos * localX - sin * localZ, y: beast.y + sin * localX + cos * localZ };
  }
  return null;
}

function sweptBeastContact(beast, from, to, parts, damage, guardOrigin) {
  if (beast.tagged) return;
  const contact = sweptContactPoint(beast, from, to, parts);
  if (contact) hurtPlayer(beast, damage, guardOrigin ?? contact);
}

function ironjawFootfall(beast, clip, time) {
  const foot = ironjawAsset.sample(clip, time).find(section => section[3] === "foot" + clip.at(-1));
  return sectionPosition(beast, foot);
}

function ironjawHitWindow(name) {
  if (name === "downBite") return [ironjawAsset.downBiteImpact, ironjawAsset.downBiteImpact + .075];
  return ironjawActions[name].active ?? ironjawAsset.closeAttackWindows[name];
}

function ironjawHitParts(name, clip) {
  if (name === "tail") return ["tail"];
  if (name === "bellyCrush") return ["body"];
  if (name === "kick") return ["foot" + clip.at(-1)];
  return ["head", "jaw"];
}

function ironjawHitPose(name, clip, time) {
  const pose = ironjawAsset.sample(clip, time);
  return name === "bellyCrush" ? ironjawAsset.bellySections(pose) : pose;
}

function playIronjawRoar(beast, dt, dist) {
  const { roarTimeScale, roarAimUntil, roarLeftPlant, roarImpact, durations } = ironjawAsset;
  const { clip, time: previous } = beast.motion;
  if (previous < roarAimUntil) aimBeast(beast, player, 4.3 / roarTimeScale, Math.min(dt, roarAimUntil - previous));
  advanceIronjawMotion(beast, clip, dt);
  const time = beast.motion.time;
  if (previous < roarLeftPlant && time >= roarLeftPlant) {
    const foot = sectionPosition(beast, beast.motion.sections.find(section => section[3] === "footL"));
    burst(foot.x, foot.y, 6, "#b2a18a", 104, undefined, true);
    note(76, .18, "triangle", .09 * Math.max(.18, 1 - dist / 940), 0, 37);
  }
  if (previous < roarImpact && time >= roarImpact) {
    const foot = sectionPosition(beast, beast.motion.sections.find(section => section[3] === "footR"));
    burst(foot.x, foot.y, 20, "#88735a", 182);
    burst(foot.x, foot.y, 12, "#c3ac87", 142, undefined, true);
    shake = Math.max(shake, .56 * Math.max(0, 1 - distance(player, foot) / 940));
    ironjawRoarSound(dist, roarTimeScale);
  }
  if (time >= durations[clip]) endIronjawAction(beast, beast.enraged ? .16 : .30);
}

function playIronjawAction(beast, dt, dist) {
  const name = beast.ironAction;
  if (name === "roar") {
    playIronjawRoar(beast, dt, dist);
    return;
  }
  const action = ironjawActions[name];
  const { clip, time: previous } = beast.motion;
  if (previous < (action.aimUntil ?? 0)) aimBeast(beast, player, 5, dt);
  const [start, end] = ironjawHitWindow(name);
  advanceIronjawMotion(beast, clip, apexAttackDelta(previous, start, dt, beast.enraged ? 1.13 : 1));
  const time = beast.motion.time;
  const downward = name === "downBite";
  if (downward) {
    for (const [side, plant] of ironjawAsset.downBitePlants) {
      if (previous >= plant || time < plant) continue;
      const foot = sectionPosition(beast, beast.motion.sections.find(section => section[3] === "foot" + side));
      burst(foot.x, foot.y, 8, "#b6a185", 102, undefined, true);
      note(72, .13, "triangle", .072 * Math.max(.18, 1 - dist / 640), 0, 39);
    }
  }
  if (previous < start && time >= start) {
    beast.phase = action.strike ?? "bite";
    if (downward) {
      note(148, .075, "triangle", .15, 0, 58);
      note(65, .19, "sine", .16, .012, 34);
    } else if (name === "stomp") {
      const foot = beast.apexGuard;
      burst(foot.x, foot.y, 32, "#b6a185", 214);
      const radius = ironjawStompRadius * beast.quest.size;
      if (distance(player, foot) <= radius) hurtPlayer(beast, beast.quest.damage.stomp[Number(beast.enraged)], foot);
      shake = Math.max(shake, .29 * Math.max(0, 1 - dist / 600));
      note(62, .30, "triangle", .16, 0, 32);
    } else if (name === "bellyCrush") {
      const torso = sectionPosition(beast, ironjawAsset.bellySections(beast.motion.sections)[1]);
      burst(torso.x, torso.y, 20, "#a99477", 123, undefined, true);
      note(64, .28, "triangle", .15, 0, 27);
    } else if (name === "kick") {
      note(132, .22, "triangle", .10, 0, 51);
    } else {
      note(name === "bite" ? 108 : 82, .22, "triangle", .14, 0, 43);
    }
    if (!downward) shake = Math.max(shake, .16 * Math.max(0, 1 - dist / 480));
  }
  if (name !== "stomp" && time >= start && previous < end && !beast.tagged) {
    const from = ironjawHitPose(name, clip, Math.max(start, previous));
    const to = ironjawHitPose(name, clip, Math.min(end, time));
    sweptBeastContact(beast, from, to, ironjawHitParts(name, clip), beast.quest.damage[name][Number(beast.enraged)], beast.apexGuard);
  }
  if (time >= (action.recovery ?? start + .26)) {
    beast.phase = "recover";
    beast.apexGuard = null;
  }
  if (time >= ironjawAsset.durations[clip]) endIronjawAction(beast, beast.enraged ? .16 : .30);
}

function ironjawCanReach(beast, name, clip) {
  const [start, end] = ironjawHitWindow(name);
  const parts = ironjawHitParts(name, clip);
  const steps = Math.ceil((end - start) * 30);
  let from = ironjawHitPose(name, clip, start);
  // Follow the actual strike path when picking an attack against a stationary hunter.
  for (let step = 1; step <= steps; step++) {
    const to = ironjawHitPose(name, clip, start + (end - start) * step / steps);
    if (sweptContactPoint(beast, from, to, parts)) return true;
    from = to;
  }
  return false;
}

function ironjawCloseAttack(beast) {
  const size = beast.quest.size;
  const dx = player.x - beast.x, dy = player.y - beast.y;
  const sin = Math.sin(beast.angle), cos = Math.cos(beast.angle);
  const forward = dx * cos + dy * sin, across = -dx * sin + dy * cos;
  const bites = Object.entries(ironjawAsset.downBiteTargets)
    .sort(([, a], [, b]) => Math.abs(forward - a) - Math.abs(forward - b))
    .map(([clip]) => ["downBite", clip]);
  const crush = ["bellyCrush", "BellyCrush"];
  const kick = ["kick", across >= 0 ? "KickL" : "KickR"];
  const stompTime = ironjawActions.stomp.active[0];
  const leftGap = distance(player, ironjawFootfall(beast, "StompL", stompTime));
  const rightGap = distance(player, ironjawFootfall(beast, "StompR", stompTime));
  const stomp = ["stomp", leftGap <= rightGap ? "StompL" : "StompR"];
  const choices = forward >= 43 * size ? [...bites, kick, crush, stomp] :
    Math.abs(across) >= 32 * size ? [kick, crush, stomp, ...bites] : [crush, ...bites, kick, stomp];
  if (forward < -66 * size) choices.push(["tail", "TailSweep"]);
  const reachable = choices.filter(([name, clip]) => name === "stomp" ?
    Math.min(leftGap, rightGap) <= ironjawStompRadius * size : ironjawCanReach(beast, name, clip));
  return reachable.find(([name]) => name !== beast.lastIronClose) ?? reachable[0];
}

function clearIronjawStep(from, to, radius) {
  const edge = radius + 13;
  for (const t of [.33, .67, 1]) {
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    if (x < world.minX + edge || x > world.maxX - edge || y < world.minY + edge || y > world.maxY - edge ||
        isWater(x, y) || nearbyTrees(x, y, radius + 35).some(tree => Math.hypot(tree.x - x, tree.y - y) < tree.radius + radius)) {
      return false;
    }
  }
  return true;
}

function beginIronjawFlank(beast, dist) {
  const size = beast.quest.size;
  const radius = beastBodyRadius(beast);
  const away = dist > 2 ? direction(player, beast) : beast.angle + Math.PI;
  const aroundHunter = (angle, distance) => ({
    x: player.x + Math.cos(angle) * distance,
    y: player.y + Math.sin(angle) * distance,
  });
  // Pick the route once, so a sidestep or dodge can throw off the follow-up.
  for (const side of [beast.turn, -beast.turn, 0]) {
    const stepOut = aroundHunter(away + .28 * side, Math.max(dist + 48, 132 * size));
    const flank = aroundHunter(away + .76 * side, Math.max(dist + 76, 198 * size));
    if (!clearIronjawStep(beast, stepOut, radius) || !clearIronjawStep(stepOut, flank, radius)) continue;
    beast.ironPath = [stepOut, flank];
    beast.turn *= -1;
    beast.ironPressure = 0;
    beast.phase = "ironFlank";
    beast.timer = 3.2;
    return true;
  }
  beast.ironFlankCooldown = .9;
  return false;
}

function updateIronjawFlank(beast, dt) {
  if (distance(beast, beast.ironPath[0]) < 31) beast.ironPath.shift();
  const target = beast.ironPath[0];
  if (!target || beast.timer <= 0) {
    beast.ironPath = null;
    beast.ironFlankCooldown = 2.5;
    endIronjawAction(beast, .92, "ironFace");
    return;
  }
  if (Math.abs(angleDelta(direction(beast, target), beast.angle)) > .95) {
    aimBeast(beast, target, 3.6, dt);
    advanceIronjawMotion(beast, "Idle", dt, true);
  } else {
    steerWalkBeast(beast, target, 150, dt, 3.6);
  }
}

function updateIronjaw(beast, dt, dist) {
  beast.ironFlankCooldown = Math.max(0, (beast.ironFlankCooldown ?? 0) - dt);
  beast.ironCloseCooldown = Math.max(0, (beast.ironCloseCooldown ?? 0) - dt);
  if (beast.ironAction) {
    playIronjawAction(beast, dt, dist);
    return;
  }

  const size = beast.quest.size;
  const rage = Number(beast.enraged);
  if (beast.phase === "approach" && !beast.enraged && beast.health <= beast.maxHealth * .43) {
    beast.enraged = true;
    announce("オステルガルが怒りました");
    beginIronjawAction(beast, "roar");
    return;
  }
  const repositioning = beast.phase === "ironFlank" || beast.phase === "ironFace";
  const underfoot = (repositioning || beast.phase === "approach") && dist < 111 * size;
  beast.ironClosePressure = underfoot ? (beast.ironClosePressure ?? 0) + dt : 0;
  if (!beast.ironCloseCooldown && beast.ironClosePressure >= .31 && (repositioning || beast.timer <= 0)) {
    const attack = ironjawCloseAttack(beast);
    if (attack) {
      const [action, clip] = attack;
      beast.ironPath = null;
      beast.ironPressure = 0;
      beast.lastIronClose = action;
      beast.ironCloseCooldown = ironjawAsset.durations[clip] + .68;
      beginIronjawAction(beast, action, clip);
      return;
    }
    // Reassess after a short turn if it cannot reach the hunter from this stance.
    beast.ironClosePressure = .19;
    if (!repositioning) {
      beast.phase = "ironFace";
      beast.timer = .24;
    }
  }
  switch (beast.phase) {
    case "idle":
      if (dist < 389 * size) beginIronjawAction(beast, "roar");
      else advanceIronjawMotion(beast, "Idle", dt, true);
      break;
    case "approach": {
      if (dist > 630 * size) {
        beast.phase = "idle";
        break;
      }
      const gap = nearestBeastSection(beast, player).gap;
      const relative = angleDelta(direction(beast, player), beast.angle);
      const bearing = Math.abs(relative);
      const atFlank = dist < 215 * size && bearing > 1.05 && bearing < 1.96 && gap < 64;
      beast.ironPressure = underfoot || atFlank ? (beast.ironPressure ?? 0) + dt : 0;
      if (!beast.ironFlankCooldown && beast.timer <= 0 && beast.ironPressure >= .56 &&
          (!underfoot || !beast.ironCloseCooldown) && beginIronjawFlank(beast, dist)) break;
      if (underfoot) {
        advanceIronjawMotion(beast, "Idle", dt, true);
        break;
      }
      if (beast.timer <= 0) {
        if (dist < 311 * size && gap < 96 && bearing > 1.96) {
          beginIronjawAction(beast, "tail");
          break;
        }
        if (dist >= 226 * size && dist <= ironjawAsset.rushReach[rage] && bearing < .65) {
          beast.phase = "ironRushWindup";
          beast.timer = beast.enraged ? .82 : .98;
          beast.tagged = false;
          setIronjawMotion(beast, "RushPrepare", 0);
          note(76, .47, "triangle", .16, 0, 43);
          break;
        }
        if (bearing >= .48 && bearing < 1.47 && dist > 124 * size && dist < 235 * size && gap < 130) {
          beginIronjawAction(beast, "sideBite", relative > 0 ? "SideBiteL" : "SideBiteR");
          break;
        }
        if (dist < 270 * size && bearing < .48) {
          beginIronjawAction(beast, "bite");
          break;
        }
      }
      if (gap > 46 && dist > 142 * size) {
        const speed = gap > 101 ? (beast.enraged ? 156 : 134) : (beast.enraged ? 68 : 54);
        steerWalkBeast(beast, player, speed, dt);
      } else {
        aimBeast(beast, player, beast.enraged ? 3.7 : 2.8, dt);
        advanceIronjawMotion(beast, "Idle", dt, true);
      }
      break;
    }
    case "ironFlank":
      updateIronjawFlank(beast, dt);
      break;
    case "ironFace":
      aimBeast(beast, player, 3.3, dt);
      advanceIronjawMotion(beast, "Idle", dt, true);
      if (beast.timer <= 0) endIronjawAction(beast, .27);
      break;
    case "ironRushWindup":
      if (beast.timer > .53) aimBeast(beast, player, 4.8, dt);
      setIronjawMotion(beast, "RushPrepare", ironjawAsset.durations.RushPrepare - Math.max(0, beast.timer) * (beast.enraged ? .98 / .82 : 1));
      if (beast.timer <= 0) {
        beast.phase = "ironRush";
        beast.timer = ironjawRushDuration;
        setIronjawMotion(beast, "Run", 0);
        note(112, .36, "sawtooth", .10, 0, 40);
      }
      break;
    case "ironRush": {
      const speed = ironjawRushSpeeds[rage];
      const radius = beastBodyRadius(beast);
      const next = { x: beast.x + Math.cos(beast.angle) * speed * dt, y: beast.y + Math.sin(beast.angle) * speed * dt };
      const obstacle = nearbyTrees(next.x, next.y, radius + 35).find(tree => distance(next, tree) < tree.radius + radius);
      if (obstacle) {
        burst(obstacle.x, obstacle.y, 29, "#b5a38b", 180);
        if (dist < 520) shake = Math.max(shake, .28);
        endIronjawAction(beast, 1.50, "recover");
        break;
      }
      walkBeast(beast, speed, dt);
      const { sections } = beast.motion;
      sweptBeastContact(beast, sections, sections, ["head", "jaw"], beast.quest.damage.rush[rage]);
      if (Math.random() < dt * 28) burst(beast.x, beast.y, 2, "#a6957f", 110);
      if (beast.timer <= 0) endIronjawAction(beast, beast.enraged ? .84 : 1.15, "recover");
      break;
    }
    case "recover":
      advanceIronjawMotion(beast, "Idle", dt, true);
      if (beast.timer <= 0) endIronjawAction(beast, .20);
      break;
  }
}

const magraganAirClips = new Set(["Takeoff", "Fly", "Land"]);
const magraganGroundMoves = {
  roar: { clip: "Roar", phase: "roar", impact: .36 },
  bite: { clip: "Bite", phase: "biteWindup", impact: .44 },
  wing: { clip: "WingSlam", phase: "magmaWingWindup", impact: .54 },
  crush: { clip: "WingCrush", phase: "magmaCrushWindup", impact: 1.20 / 2.28 },
  scales: { clip: "ScaleBurst", phase: "magmaScalesWindup", impact: 1.11 / 2.48 },
};
const magraganLift = 122;
const magraganTouchdown = .53;

function setMagraganMotion(beast, clip, time) {
  const { sections, lift } = magraganAsset.sample(clip, time);
  Object.assign(beast.motion, { clip, time, sections });
  const { flight } = beast;
  if (magraganAirClips.has(clip)) {
    flight.altitude = Math.max(0, flight.extra + lift);
  } else {
    flight.altitude = flight.extra = 0;
    flight.settling = false;
  }
}

function advanceMagraganMotion(beast, clip, delta, loop = false) {
  const elapsed = (beast.motion.clip === clip ? beast.motion.time : 0) + delta;
  const duration = magraganAsset.durations[clip];
  setMagraganMotion(beast, clip, loop ? elapsed % duration : Math.min(elapsed, duration));
  return beast.motion.time / duration;
}

function magraganWingMark(beast) {
  const { forward, side, radius } = magraganAsset.wingfall;
  const cos = Math.cos(beast.angle), sin = Math.sin(beast.angle);
  return { x: beast.x + cos * forward - sin * side, y: beast.y + sin * forward + cos * side, radius };
}

function magraganCrushZones(beast) {
  const move = magraganGroundMoves.crush;
  const points = magraganAsset.sample(move.clip, magraganAsset.durations[move.clip] * move.impact).wing;
  const middle = points.length / 2;
  return [points.slice(0, middle), points.slice(middle)].map(wing => wing
    .filter(([, , height]) => height < 100)
    .map(([forward, side, height]) => ({
      ...sectionPosition(beast, [forward, 0, side]),
      radius: height < 34 ? 104 : 79,
    })));
}

const closestWingZone = zones => zones.flat().reduce((near, zone) =>
  !near || distance(zone, player) - zone.radius < distance(near, player) - near.radius ? zone : near, null);

function beginMagraganMove(beast, name) {
  const move = magraganGroundMoves[name];
  beast.magmaMove = name;
  beast.phase = move.phase;
  beast.tagged = false;
  beast.lastMagmaMove = name;
  beast.apexGuard = null;
  setMagraganMotion(beast, move.clip, 0);
  if (name === "wing") beast.magmaZone = magraganWingMark(beast);
  if (name === "scales") {
    const sections = magraganAsset.sample(move.clip, magraganAsset.durations[move.clip] * move.impact).sections;
    const pelvis = sectionPosition(beast, sections[4]), chest = sectionPosition(beast, sections[5]);
    beast.magmaZone = { x: (pelvis.x + chest.x) / 2, y: (pelvis.y + chest.y) / 2, radius: 164 };
    beast.apexGuard = beast.magmaZone;
  } else if (name === "crush") {
    beast.crushZones = magraganCrushZones(beast);
    beast.apexGuard = closestWingZone(beast.crushZones);
  }
  note(name === "roar" ? 72 : 101, .45, "triangle", .13, 0, 42);
}

function magraganImpact(beast, zone, kind, dist) {
  beast.magmaZone = null;
  const blast = kind === "blast";
  beast.magmaFlash = { ...zone, at: fieldTime, until: fieldTime + (blast ? .51 : .31) };
  if (distance(player, zone) <= zone.radius) hurtPlayer(beast, beast.quest.damage[kind][Number(beast.enraged)], zone);
  burst(zone.x, zone.y, blast ? 36 : 24, "#f47a39", blast ? 267 : 178);
  burst(zone.x, zone.y, 19, "#ffd178", 153);
  shake = Math.max(shake, (blast ? .48 : .29) * Math.max(0, 1 - dist / 790));
  note(blast ? 55 : 76, .54, "triangle", .15, 0, 30);
}

function playMagraganMove(beast, dt, dist) {
  const name = beast.magmaMove;
  const { clip, impact } = magraganGroundMoves[name];
  const duration = magraganAsset.durations[clip];
  const before = beast.motion.time / duration;
  if (name !== "scales" && name !== "crush" && before < (name === "wing" ? .22 : .27)) {
    if (name === "wing") {
      const { forward, side } = magraganAsset.wingfall;
      const angle = direction(beast, player) - Math.atan2(side, forward);
      aimBeast(beast, { x: beast.x + Math.cos(angle), y: beast.y + Math.sin(angle) }, 2.35, dt);
      beast.magmaZone = magraganWingMark(beast);
    } else {
      aimBeast(beast, player, name === "bite" ? 3.0 : 1.8, dt);
    }
  }
  const progress = advanceMagraganMotion(beast, clip,
    apexAttackDelta(beast.motion.time, duration * impact, dt, beast.enraged && name !== "roar" ? 1.11 : 1));
  if (before < impact && progress >= impact) {
    if (name === "roar") {
      burst(beast.x, beast.y, 19, "#e39a58", 140);
      shake = Math.max(shake, .23 * Math.max(0, 1 - dist / 770));
      note(63, .95, "sawtooth", .10, .04, 33);
    } else if (name === "wing" || name === "scales") {
      beast.phase = "magmaWing";
      magraganImpact(beast, beast.magmaZone, name, dist);
    } else if (name === "crush") {
      beast.phase = "magmaWing";
      const contact = closestWingZone(beast.crushZones);
      if (contact) magraganImpact(beast, contact, name, dist);
      for (const zones of beast.crushZones) {
        const wing = zones.at(-1);
        if (wing) burst(wing.x, wing.y, 23, "#c09b74", 206);
      }
    } else {
      beast.phase = "bite";
      note(94, .23, "triangle", .12, 0, 41);
    }
  }
  if (name === "bite" && progress >= impact && before < .535) {
    const from = magraganAsset.sample(clip, Math.max(impact, before) * duration).sections;
    const to = magraganAsset.sample(clip, Math.min(.535, progress) * duration).sections;
    sweptBeastContact(beast, from, to, ["head", "jaw"], beast.quest.damage.bite[Number(beast.enraged)]);
  }
  if (name !== "roar" && progress >= .69) {
    beast.phase = "recover";
    beast.apexGuard = null;
  }
  if (progress >= 1) {
    beast.magmaMove = null;
    beast.phase = "recover";
    beast.timer = name === "roar" ? .3 : name === "crush" || name === "scales" ? .66 : .38;
  }
}

function beginMagraganFlight(beast) {
  beast.phase = "takeoff";
  beast.tagged = false;
  beast.lastMagmaMove = "flight";
  Object.assign(beast.flight, { extra: 0, target: null, origin: null });
  setMagraganMotion(beast, "Takeoff", 0);
  burst(beast.x, beast.y, 18, "#b6a08a", 110);
  note(88, .53, "sawtooth", .072, 0, 43);
}

function updateMagragan(beast, dt, dist) {
  const { flight } = beast;
  if (beast.magmaMove) {
    playMagraganMove(beast, dt, dist);
    return;
  }
  switch (beast.phase) {
    case "idle":
      if (dist < 585) beginMagraganMove(beast, "roar");
      else advanceMagraganMotion(beast, "Idle", dt, true);
      break;
    case "approach": {
      if (!beast.enraged && beast.health <= beast.maxHealth * .43) {
        beast.enraged = true;
        announce("マグラガンが赤熱しました");
        beginMagraganMove(beast, "roar");
        break;
      }
      const facing = Math.abs(angleDelta(direction(beast, player), beast.angle));
      const wing = magraganAsset.wingfall;
      const wingAngle = Math.abs(angleDelta(direction(beast, player) - Math.atan2(wing.side, wing.forward), beast.angle));
      const wingRange = Math.abs(dist - Math.hypot(wing.forward, wing.side)) < wing.radius * .86;
      if (dist < 671 && beast.timer <= 0) {
        const count = beast.attackCount++;
        const underbody = dist < 178 && nearestBeastSection(beast, player).gap < 47;
        if (underbody) beginMagraganMove(beast, beast.lastMagmaMove === "scales" ? "crush" : "scales");
        else if (dist < 339 && facing > .88 && beast.lastMagmaMove !== "crush") beginMagraganMove(beast, "crush");
        else if (count % 3 === 2 || dist > 526) beginMagraganFlight(beast);
        else if (wingRange && wingAngle < 1.92 && (count % 3 === 1 || facing > .80)) beginMagraganMove(beast, "wing");
        else if (facing < 1.03 && dist < 469) beginMagraganMove(beast, "bite");
        else beginMagraganFlight(beast);
        break;
      }
      if (nearestBeastSection(beast, player).gap > 33) steerWalkBeast(beast, player, beast.enraged ? 84 : 71, dt, 2.45);
      else {
        aimBeast(beast, player, 2.13, dt);
        advanceMagraganMotion(beast, "Idle", dt, true);
      }
      break;
    }
    case "takeoff": {
      const duration = magraganAsset.durations.Takeoff;
      const seconds = Math.min(duration, beast.motion.time + dt);
      const progress = seconds / duration;
      flight.extra = magraganLift * smoothProgress((progress - .56) / .44);
      setMagraganMotion(beast, "Takeoff", seconds);
      if (progress >= 1) {
        beast.phase = "airborne";
        beast.timer = beast.enraged ? 1.32 : 1.7;
        setMagraganMotion(beast, "Fly", 0);
      }
      break;
    }
    case "airborne": {
      const turn = direction(player, beast) + (beast.attackCount % 2 ? .85 : -.85);
      aimBeast(beast, { x: player.x + Math.cos(turn) * 334, y: player.y + Math.sin(turn) * 334 }, 2.2, dt);
      const speed = beast.enraged ? 211 : 191;
      beast.x += speed * Math.cos(beast.angle) * dt;
      beast.y += speed * Math.sin(beast.angle) * dt;
      constrain(beast, beastBodyRadius(beast));
      advanceMagraganMotion(beast, "Fly", dt, true);
      if (beast.timer <= 0) {
        flight.origin = { x: beast.x, y: beast.y };
        flight.target = clearLandingPoint(beast, player, beastBodyRadius(beast), beast.home);
        beast.magmaZone = { ...flight.target, radius: beast.quest.impactRadius };
        beast.phase = "magmaAim";
        beast.timer = beast.enraged ? 1.12 : 1.28;
        note(198, .75, "triangle", .13, 0, 65);
      }
      break;
    }
    case "magmaAim":
      aimBeast(beast, flight.target, 3.4, dt);
      advanceMagraganMotion(beast, "Fly", dt, true);
      if (beast.timer <= 0) {
        beast.angle = direction(beast, flight.target);
        beast.phase = "magmaDive";
        setMagraganMotion(beast, "Land", 0);
      }
      break;
    case "magmaDive": {
      const duration = magraganAsset.durations.Land;
      const seconds = Math.min(duration, beast.motion.time + dt);
      const travel = smoothProgress(seconds / (duration * magraganTouchdown));
      beast.x = flight.origin.x + (flight.target.x - flight.origin.x) * travel;
      beast.y = flight.origin.y + (flight.target.y - flight.origin.y) * travel;
      flight.extra = magraganLift * (1 - travel);
      setMagraganMotion(beast, "Land", seconds);
      if (travel >= 1) {
        magraganImpact(beast, beast.magmaZone, "blast", dist);
        flight.target = flight.origin = null;
        beast.phase = "landing";
      }
      break;
    }
    case "landing":
      if (advanceMagraganMotion(beast, "Land", dt) >= 1) {
        beast.phase = "recover";
        beast.timer = beast.enraged ? .49 : .78;
      }
      break;
    case "recover":
      advanceMagraganMotion(beast, "Idle", dt, true);
      if (beast.timer <= 0) {
        beast.phase = "approach";
        beast.timer = .42;
      }
      break;
  }
}

function stopMagraganPursuit(beast) {
  const { flight } = beast;
  beast.magmaMove = beast.magmaZone = null;
  beast.apexGuard = null;
  flight.target = flight.origin = null;
  if (flight.altitude > 20 && beast.motion.clip !== "Land") {
    flight.extra = flight.altitude - magraganAsset.sample("Land", 0).lift;
    setMagraganMotion(beast, "Land", 0);
  }
  flight.settling = beast.motion.clip === "Land";
  if (!flight.settling) setMagraganMotion(beast, "Idle", 0);
}

function settleMagragan(beast, dt) {
  const { flight } = beast;
  flight.extra *= Math.exp(-dt * 4.1);
  if (advanceMagraganMotion(beast, "Land", dt) >= 1) setMagraganMotion(beast, "Idle", 0);
}

function updateBeast(beast, dt) {
  beast.hit = Math.max(0, beast.hit - dt);
  beast.timer -= dt;
  const dist = distance(player, beast);
  if (dist < 365 * (beast.quest.size ?? 1)) beast.seen = true;
  if (beast.quest.fauna) {
    updateFaunaBeast(beast, dt, dist);
    return;
  }
  if (beast.kind === "ember") {
    beast.fireAfterglow = Math.max(0, beast.fireAfterglow - dt);
    updateEmberjaw(beast, dt, dist);
    return;
  }
  if (beast.kind === "scarlet") {
    updateScarlet(beast, dt, dist);
    return;
  }
  if (beast.kind === "ironjaw") {
    updateIronjaw(beast, dt, dist);
    return;
  }
  if (beast.kind === "magragan") {
    updateMagragan(beast, dt, dist);
    return;
  }
  if (beast.kind === "zegrado") {
    updateZegrado(beast, dt, dist);
    return;
  }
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
        steerWalkBeast(beast, waypoint, 172, dt);
      }
      break;
    }
    case "approach":
    case "stalk": {
      if (dist < 247 && beast.timer <= 0) {
        beast.attackCount++;
        beast.phase = nearestBeastSection(beast, player).gap < 48 && beast.attackCount % 3 === 0 ? "sweepWindup" : "windup";
        beast.timer = beast.phase === "sweepWindup" ? 0.68 : 0.92;
        beast.tagged = false;
        note(79, 0.48, "triangle", 0.15, 0, 45);
        return;
      }
      if (dist < 82) aimBeast(beast, player, 5, dt);
      else if (beast.phase === "stalk" && dist < 310) {
        const bearing = direction(player, beast) + 0.63 * beast.turn;
        steerWalkBeast(beast, {
          x: player.x + Math.cos(bearing) * 141,
          y: player.y + Math.sin(bearing) * 141,
        }, 145, dt);
      } else if (dist > 149 || beast.phase === "stalk") {
        steerWalkBeast(beast, player, 133, dt);
      } else {
        aimBeast(beast, player, 4, dt);
      }
      break;
    }
    case "windup":
    case "sweepWindup": {
      if (beast.timer > 0.31) aimBeast(beast, player, 7, dt);
      if (beast.timer > 0) break;
      if (beast.phase === "sweepWindup") {
        const bearing = Math.abs(angleDelta(direction(beast, player), beast.angle));
        if (dist < 162 && nearestBeastSection(beast, player).gap < 67 && bearing < 1.77) hurtPlayer(beast, 23);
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
      const fx = Math.cos(beast.angle);
      const fy = Math.sin(beast.angle);
      const x = beast.x + fx * speed * dt;
      const y = beast.y + fy * speed * dt;
      const horn = { x: x + fx * 108, y: y + fy * 108 };
      const tree = nearbyTrees(horn.x, horn.y).find((entry) => distance(horn, entry) < entry.radius + 35);
      if (tree) {
        beast.x = x;
        beast.y = y;
        constrain(beast, 29);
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
        const fromCenter = (player.x - beast.x) * fx + (player.y - beast.y) * fy;
        if (fromCenter >= -24 && nearestBeastSection(beast, player).gap < 14) hurtPlayer(beast, 30);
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
        if (!beast.wild && !beast.fled && beast.health <= 96) flee(beast);
        else {
          beast.phase = inForest(beast.x, beast.y) ? "stalk" : "approach";
          beast.timer = 0.95;
          beast.turn *= -1;
        }
      }
      break;
  }
}

const wildCellSize = 900;
const commonHabitats = new Set(["plain", "forest", "west", "north", "south", "pines", "plateau", "upland"]);
const rareHabitats = { steppe: "ember", slate: "scarlet" };
const ironjawHabitats = new Set(["ridge", "plateau"]);
const firstSelvanHome = { x: 852, y: 365 };

function wildPathClear(actor, target, stayOnLand = false) {
  const radius = beastBodyRadius(actor);
  const margin = radius + 13;
  if (target.x < world.minX + margin || target.x > world.maxX - margin ||
      target.y < world.minY + margin || target.y > world.maxY - margin) return false;
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const length = Math.hypot(dx, dy);
  if (length < .01) return true;

  if (stayOnLand) {
    const samples = Math.ceil(length / 35);
    for (let step = 1; step <= samples; step++) {
      const t = step / samples;
      if (isWater(actor.x + dx * t, actor.y + dy * t)) return false;
    }
  }
  const trees = nearbyTrees(actor.x + dx / 2, actor.y + dy / 2, length / 2 + radius + 68);
  return !trees.some(tree => {
    const tx = tree.x - actor.x;
    const ty = tree.y - actor.y;
    const progress = (tx * dx + ty * dy) / (length * length);
    // A tree behind the starting point cannot block a step away from it.
    if (progress <= 0) return false;
    const t = Math.min(1, progress);
    return Math.hypot(tx - dx * t, ty - dy * t) < tree.radius + radius + 4;
  });
}

function steerWildBeast(actor, target, speed, dt, turnRate, faceTarget = null) {
  const gap = distance(actor, target);
  if (gap <= 13) {
    actor.walkDetour = null;
    return false;
  }
  const patrol = actor.phase === "roam" || actor.phase === "returning" || actor.phase === "scavenge";
  const stayOnLand = patrol && !isWater(actor.x, actor.y);
  const bearing = direction(actor, target);
  const lookAhead = Math.min(gap, beastBodyRadius(actor) + 63);
  const routePoint = (angle, length) => ({ x: actor.x + Math.cos(angle) * length, y: actor.y + Math.sin(angle) * length });
  let detour = actor.walkDetour;
  if (detour && (distance(actor, detour) < 15 || !wildPathClear(actor, detour, stayOnLand))) detour = null;
  if (!detour && !wildPathClear(actor, routePoint(bearing, lookAhead), stayOnLand)) {
    const side = angleDelta(actor.angle, bearing) < 0 ? -1 : 1;
    for (const length of [lookAhead, Math.max(24, lookAhead * .58)]) {
      for (const turn of [.62, 1.12, 1.64, 2.2, Math.PI]) {
        for (const sign of [side, -side]) {
          const point = routePoint(bearing + sign * turn, length);
          if (wildPathClear(actor, point, stayOnLand)) {
            detour = point;
            break;
          }
        }
        if (detour) break;
      }
      if (detour) break;
    }
    if (!detour) return false;
  }

  actor.walkDetour = detour;
  const waypoint = detour ?? target;
  const heading = direction(actor, waypoint);
  aimBeast(actor, faceTarget ?? waypoint, turnRate, dt);
  if (!faceTarget && Math.abs(angleDelta(heading, actor.angle)) > .52) return true;

  const stepHeading = faceTarget ? heading : actor.angle;
  const stride = Math.min(speed * dt, distance(actor, waypoint) - 10);
  if (stride <= 0 || !wildPathClear(actor, routePoint(stepHeading, stride + 4), stayOnLand)) return false;
  walkBeast(actor, stride / dt, dt, stepHeading);
  return actor.walking;
}

function chooseRoamTarget(actor) {
  const stayOnLand = !isWater(actor.x, actor.y);
  const prefersHome = distance(actor, actor.home) > 165;
  const bias = prefersHome ? direction(actor, actor.home) : actor.angle + (Math.random() - .5) * 2.25;
  for (const length of [185, 108, 62]) {
    for (const turn of [0, .65, -.65, 1.25, -1.25, 1.95, -1.95, Math.PI]) {
      const angle = bias + turn;
      const target = { x: actor.x + Math.cos(angle)*length, y: actor.y + Math.sin(angle)*length };
      if (distance(target, actor.home) > 285 || distance(target, camp.board) < 245) continue;
      if (wildPathClear(actor, target, stayOnLand)) return target;
    }
  }
  return null;
}

function idleWildBeast(actor, dt) {
  if (actor.kind === "ironjaw") advanceIronjawMotion(actor, actor.enraged ? "Idle" : "Search", dt, true);
  else if (actor.kind === "magragan") advanceMagraganMotion(actor, "Idle", dt, true);
}

function roamWildBeast(actor, dt, restingOwl = false) {
  if (actor.phase !== "roam") actor.phase = restingOwl ? "roost" : "idle";
  actor.roamTimer -= dt;
  if (actor.phase !== "roam" && actor.roamTimer <= 0) {
    actor.roamTarget = chooseRoamTarget(actor);
    actor.walkDetour = null;
    if (actor.roamTarget) {
      actor.phase = "roam";
      actor.roamTimer = 9;
    } else actor.roamTimer = 1.25;
  }
  if (actor.phase === "roam") {
    const speed = clamp((actor.quest.speed ?? 78) * .59, 39, 69);
    if (actor.roamTimer > 0 && steerWildBeast(actor, actor.roamTarget, speed, dt, 2.7)) {
      if (!actor.walking) idleWildBeast(actor, dt);
      return;
    }
    actor.phase = restingOwl ? "roost" : "idle";
    actor.roamTarget = null;
    actor.walkDetour = null;
    actor.roamTimer = restingOwl ? 6 + Math.random() * 4 : .65 + Math.random() * 1.9;
  }
  idleWildBeast(actor, dt);
}

function wildSpawn(kind, home, angle) {
  const actor = createCreature(kind, home.x, home.y, angle, true);
  actor.home = home;
  actor.homeAngle = angle;
  actor.roamTimer = .15 + (angle / tau + 1) % 1 * 1.95;
  actor.walking = false;
  return actor;
}

function wildlifeCell(col, row) {
  const key = col + "," + row;
  if (wildCells.has(key)) return wildCells.get(key);
  const random = randomGenerator(wildSeed ^ Math.imul(col, 73856093) ^ Math.imul(row, 19349663));
  const actors = [];
  function sample(selectKind, roll = random) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const x = (col + 0.13 + roll() * 0.74) * wildCellSize;
      const y = (row + 0.13 + roll() * 0.74) * wildCellSize;
      if (x < world.minX + 90 || x > world.maxX - 90 || y < world.minY + 90 || y > world.maxY - 90) continue;
      const kind = selectKind(habitatAt(x, y), x, y);
      if (!kind || distance({ x, y }, camp.board) < 410 || isWater(x, y)) continue;
      if (actors.some(actor => distance({ x, y }, actor.home) < 270)) continue;
      const clearance = quests[kind].size ? 48 * quests[kind].size : 37;
      if (nearbyTrees(x, y, Math.max(94, clearance + 35)).some(tree => distance({ x, y }, tree) < tree.radius + clearance)) continue;
      const actor = wildSpawn(kind, { x, y }, roll() * tau);
      actors.push(actor);
      return actor;
    }
  }
  if (random() < 0.16) sample(habitat => rareHabitats[habitat]);
  if ((row < -1 || col >= 4) && random() < 0.035) sample(habitat => ironjawHabitats.has(habitat) ? "ironjaw" : null);
  if (col >= 8 && random() < 0.062) sample(habitat => habitat === "slate" ? "magragan" : null);
  const faunaRandom = randomGenerator(wildSeed ^ Math.imul(col, 31121981) ^ Math.imul(row, 780001) ^ 84371);
  if (faunaRandom() < .72) {
    const leader = sample(habitat => {
      const roster = faunaByHabitat[habitat];
      let roll = faunaRandom() * roster.reduce((weight, kind) => weight + faunaRoster[kind].weight, 0);
      return roster.find(kind => (roll -= faunaRoster[kind].weight) < 0);
    }, faunaRandom);
    if (leader) populateFaunaPack(actors, leader, faunaRandom);
  }
  const selvanRandom = randomGenerator(wildSeed ^ Math.imul(col, 56223) ^ Math.imul(row, 73987) ^ 99409);
  if (selvanRandom() < .25) {
    sample((habitat, x, y) => commonHabitats.has(habitat) && distance({ x, y }, firstSelvanHome) > 1050 ? "branch" : null, selvanRandom);
  }
  wildCells.set(key, actors);
  return actors;
}

function wildlifeNear(point, radius) {
  const left = Math.floor((point.x - radius) / wildCellSize);
  const right = Math.floor((point.x + radius) / wildCellSize);
  const top = Math.floor((point.y - radius) / wildCellSize);
  const bottom = Math.floor((point.y + radius) / wildCellSize);
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      if (wildlifeCell(col, row).some(other => other.phase !== "down" &&
          (distance(point, other.home) < radius || distance(point, other) < radius))) return true;
    }
  }
  return false;
}

function refreshWildlife() {
  const nearby = [];
  const column = Math.floor(player.x / wildCellSize);
  const row = Math.floor(player.y / wildCellSize);
  for (let y = row - 3; y <= row + 3; y++) {
    for (let x = column - 3; x <= column + 3; x++) {
      const outerRing = Math.abs(y - row) > 2 || Math.abs(x - column) > 2;
      if (outerRing && y >= -1 && x < 4) continue;
      const actors = wildlifeCell(x, y);
      actors.forEach((actor, index) => {
        if (outerRing && actor.kind !== "ironjaw" && actor.kind !== "magragan") return;
        const size = actor.quest.size ?? 1;
        if (actor.phase === "down" && fieldTime >= actor.respawnAt && distance(player, actor.home) > 890 + (size - 1) * 365) {
          const previous = actor;
          actor = wildSpawn(actor.kind, actor.home, actor.homeAngle);
          actor.pack = previous.pack;
          actor.leader = previous.leader;
          actors[index] = actor;
        }
        if (distance(player, actor) >= 1550 + (size - 1) * 365) return;
        if (actor.kind === "ironjaw" && !actor.motion.sections) {
          if (!ironjawAsset) {
            if (!ironjawLoad && fieldTime >= ironjawRetryAt) {
              prepareIronjaw().catch(error => {
                ironjawRetryAt = fieldTime + 20;
                console.warn("Grand Hunt Ironjaw:", error);
              });
            }
            return;
          }
          setIronjawMotion(actor, "Idle", 0);
        }
        if (actor.kind === "magragan" && !actor.motion.sections) {
          if (!magraganAsset) {
            if (!magraganLoad && fieldTime >= magraganRetryAt) {
              prepareMagragan().catch(error => {
                magraganRetryAt = fieldTime + 20;
                console.warn("Grand Hunt Magragan:", error);
              });
            }
            return;
          }
          setMagraganMotion(actor, "Idle", 0);
        }
        nearby.push(actor);
      });
    }
  }
  wildlife = nearby;
  wildlifeCheck = fieldTime + 0.32;
}

function startWildlife() {
  wildCells.clear();
  wildSeed = Math.floor(Math.random() * 0x7fffffff);
  // Keep one accessible Selvan near the camp.
  const column = Math.floor(firstSelvanHome.x / wildCellSize);
  const row = Math.floor(firstSelvanHome.y / wildCellSize);
  wildlifeCell(column, row).push(wildSpawn("branch", firstSelvanHome, 1.5));
  seedFaunaHabitats();
}

function updateWildlife(dt) {
  if (fieldTime >= wildlifeCheck) refreshWildlife();
  const shelter = distance(player, camp.board) < 190;
  for (const actor of wildlife) {
    if (state !== "play") break;
    if (actor.phase === "down") continue;
    actor.walking = false;
    const dist = distance(player, actor);
    const size = actor.quest.size ?? 1;
    if (actor.engaged && (shelter || dist > 690 * size || distance(actor, actor.home) > 715 + (size - 1) * 150)) {
      actor.engaged = false;
      actor.phase = "returning";
      actor.walkDetour = null;
      actor.timer = 0;
      actor.tagged = false;
      if (actor.flight) actor.flight.target = null;
      if (actor.quest.fauna) resetFauna(actor);
      if (actor.kind === "ironjaw") {
        actor.ironAction = null;
        actor.apexGuard = null;
        actor.ironPath = null;
        actor.ironPressure = 0;
        actor.ironFlankCooldown = 0;
        actor.ironClosePressure = 0;
        actor.ironCloseCooldown = 0;
      }
      if (actor.kind === "magragan") stopMagraganPursuit(actor);
    }
    if (actor.phase === "returning") {
      if (actor.flight?.settling) {
        settleMagragan(actor, dt);
        continue;
      }
      if (actor.flight) actor.flight.altitude = Math.max(0, actor.flight.altitude - 250 * dt);
      const returning = distance(actor, actor.home) > 34 &&
        steerWildBeast(actor, actor.home, actor.quest.size ? 57 : 86, dt, 3.1);
      if (!returning && !actor.flight?.altitude) {
        actor.phase = "idle";
        actor.roamTimer = .7;
        actor.walkDetour = null;
      }
      if (!actor.walking) idleWildBeast(actor, dt);
      continue;
    }
    const restingOwl = actor.kind === "owl" && faunaNightfall(fieldTime) < .5;
    const alertRange = restingOwl ? 111 : actor.quest.alert ?? (actor.quest.size ? 365 * size : actor.kind === "branch" ? 136 : 208);
    if (!shelter && (actor.engaged || dist < alertRange)) {
      if (!actor.engaged) {
        actor.engaged = true;
        actor.phase = "idle";
        actor.walkDetour = null;
      }
      updateBeast(actor, dt);
      continue;
    }
    if (dist > 1050) continue;
    if (actor.kind === "hyena" && scavengeFauna(actor, dt)) continue;
    roamWildBeast(actor, dt, restingOwl);
  }
}

function update(dt) {
  if (activeQuest()) elapsed += dt;
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt);
  updatePlayer(dt);
  if (state === "play") updateFaunaEffects(dt);
  if (state === "play" && activeQuest()) updateBeast(beast, dt);
  if (state === "play") updateWildlife(dt);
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

const phaseLabels = {
  flee: "逃走中",
};

function updateHud() {
  byId("hunter-health").style.transform = "scaleX(" + player.health / 100 + ")";
  byId("hunter-stamina").style.transform = "scaleX(" + player.stamina / 100 + ")";
  byId("health-number").textContent = Math.ceil(player.health) + " / 100";
  specialButton?.toggleAttribute("disabled", player.stamina < swordSpecial.stamina);
  oxygenMeter.hidden = !player.swimming && player.oxygen >= maxOxygen;
  swimControls.hidden = !player.swimming;
  if (!oxygenMeter.hidden) {
    oxygenMeter.toggleAttribute("data-low", player.oxygen < 12);
    const seconds = Math.ceil(player.oxygen);
    byId("oxygen-seconds").textContent = seconds + " 秒";
    byId("oxygen-meter").setAttribute("aria-valuenow", String(seconds));
    byId("oxygen-fill").style.transform = "scaleX(" + player.oxygen / maxOxygen + ")";
  }
  byId("zone").textContent = habitats[habitatAt(player.x, player.y)].name;
  const board = byId("open-board");
  board.hidden = state !== "play" || !nearBoard();
  let target = activeQuest() && beast.seen ? beast : null;
  let closest = target ? distance(player, target) : Infinity;
  for (const actor of wildlife) {
    if (actor.phase === "down") continue;
    const gap = distance(player, actor);
    if (gap < closest && gap < (actor.engaged ? 440 : 220) * (actor.quest.size ?? 1)) {
      target = actor;
      closest = gap;
    }
  }
  byId("target").hidden = !target;
  if (target) {
    byId("beast-name").textContent = (target.wild ? "野生の" : "") + target.quest.name;
    const phase = target.phase === "stuck" ? (target.kind === "ember" ? "転倒" : "角が抜けない") :
      phaseLabels[target.phase] || "";
    const rage = target.kind === "ironjaw" ? "怒り" : target.kind === "magragan" ? "赤熱" : target.kind === "zegrado" ? "極電" : "";
    byId("beast-status").textContent = rage && target.enraged ? [rage, phase].filter(Boolean).join(" · ") : phase;
  }
}

const tracks = [];
let lastTrackDistance = 0;
function recordTracks(dt) {
  if (beast?.phase !== "flee") return;
  lastTrackDistance += dt * 172;
  if (lastTrackDistance < 37) return;
  lastTrackDistance = 0;
  tracks.push({ x: beast.x, y: beast.y, angle: beast.angle, side: tracks.length % 2 ? -1 : 1 });
}

function drawMiniMap() {
  const w = mapCanvas.width;
  const h = mapCanvas.height;
  const areaWidth = overview ? world.width : Math.min(1490, world.width);
  const areaHeight = overview ? world.height : areaWidth * h / w;
  const left = overview ? world.minX : clamp(player.x - areaWidth * 0.5, world.minX, world.maxX - areaWidth);
  const top = overview ? world.minY : clamp(player.y - areaHeight * 0.5, world.minY, world.maxY - areaHeight);
  const sx = w / areaWidth;
  const sy = h / areaHeight;
  map.drawImage(overview ? fullAtlas : atlas, (left - world.minX) * atlas.width / world.width, (top - world.minY) * atlas.height / world.height,
    areaWidth * atlas.width / world.width, areaHeight * atlas.height / world.height, 0, 0, w, h);
  const cx = (camp.board.x - left) * sx, cy = (camp.board.y - top) * sy;
  if (cx >= 3 && cx <= w - 3 && cy >= 3 && cy <= h - 3) {
    polygon(map, [[cx, cy - 4], [cx + 4, cy + 3], [cx - 4, cy + 3]], "#b4e3c8", "#243e37", 1.2);
  }
  if (activeQuest()) {
    const x = clamp((beast.x - left) * sx, 5, w - 5), y = clamp((beast.y - top) * sy, 5, h - 5);
    polygon(map, [[x, y - 4], [x + 3.9, y], [x, y + 4], [x - 3.9, y]], "#e2ad60", "#43331e", 1.25);
  }
  const px = (player.x - left) * sx, py = (player.y - top) * sy;
  ellipse(map, px, py, 4.1, 4.1, "#25372b");
  ellipse(map, px, py, 2.6, 2.6, "#f6eed0");
}

function draw(dt) {
  if (!scene || state === "title" || !player) return;
  scene.render({ player, beast, wildlife, camera, fieldTime, tracks, particles, floaters, shake, flash, dt });
  drawMiniMap();
}

const moveKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
const controlKeys = new Set([...moveKeys, "KeyJ", "KeyK", "KeyL", "KeyE", "KeyC", "KeyR", "Space", "Escape"]);
const keyboardMap = new Map([
  ["w", "KeyW"], ["a", "KeyA"], ["s", "KeyS"], ["d", "KeyD"], ["j", "KeyJ"], ["k", "KeyK"], ["e", "KeyE"],
  ["c", "KeyC"], ["r", "KeyR"], ["l", "KeyL"],
  ["arrowup", "ArrowUp"], ["arrowleft", "ArrowLeft"], ["arrowdown", "ArrowDown"], ["arrowright", "ArrowRight"],
  [" ", "Space"], ["spacebar", "Space"], ["escape", "Escape"],
]);
function controlKey(event) {
  return controlKeys.has(event.code) ? event.code : keyboardMap.get(event.key?.toLowerCase());
}
window.addEventListener("keydown", (event) => {
  const key = controlKey(event);
  if ((key === "Escape" || key === "KeyE") && state === "board") {
    event.preventDefault();
    if (!accepting && !event.repeat) resumeField();
    return;
  }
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
  if (key === "KeyL") attack(undefined, swordSpecial);
  if (key === "Space") dodge();
  if (key === "KeyE") openQuestBoard();
});
window.addEventListener("keyup", (event) => keys.delete(controlKey(event)));
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "play") togglePause();
});

canvas.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.button !== 0 || cameraPointer) return;
  cameraPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
  canvas.setPointerCapture?.(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== cameraPointer?.id) return;
  const dx = event.clientX - cameraPointer.x;
  const dy = event.clientY - cameraPointer.y;
  cameraPointer.x = event.clientX;
  cameraPointer.y = event.clientY;
  cameraPointer.distance += Math.hypot(dx, dy);
  if (cameraPointer.distance < 5) return;
  camera.yaw += dx * 0.009;
  camera.pitch = clamp(camera.pitch - dy * 0.005, 0.20, 1.05);
});

function moveStick(event) {
  if (event.pointerId !== stickPointer) return;
  const bounds = stick.getBoundingClientRect();
  const dx = event.clientX - bounds.left - bounds.width / 2;
  const dy = event.clientY - bounds.top - bounds.height / 2;
  const travel = bounds.width * 0.33;
  const length = Math.max(travel, Math.hypot(dx, dy));
  touch.x = dx / length;
  touch.y = dy / length;
  stickKnob.style.transform = "translate(" + touch.x * travel + "px, " + touch.y * travel + "px)";
}
stick.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.button !== 0 || stickPointer !== null) return;
  stickPointer = event.pointerId;
  stick.setPointerCapture?.(event.pointerId);
  moveStick(event);
});
stick.addEventListener("pointermove", moveStick);

function releasePointer(event) {
  for (const [direction, id] of swimPointers) {
    if (id === event.pointerId) swimPointers.delete(direction);
  }
  if (event.pointerId === stickPointer) {
    stickPointer = null;
    touch.x = 0;
    touch.y = 0;
    stickKnob.style.transform = "";
  }
  if (event.pointerId === cameraPointer?.id) {
    const tapped = cameraPointer.distance < 5;
    cameraPointer = null;
    if (tapped && event.type === "pointerup" && event.pointerType === "mouse") attack();
  }
  if (event.pointerId === guardPointer) {
    guardPointer = null;
    touch.guard = false;
  }
}
for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(eventName, releasePointer);
}

const guard = byId("screen-guard");
guard.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.button !== 0 || guardPointer !== null) return;
  guardPointer = event.pointerId;
  touch.guard = true;
  guard.setPointerCapture?.(event.pointerId);
});
function bindAttackButton(button, swing) {
  button.addEventListener("pointerdown", event => {
    if (event.button === 0) attack(undefined, swing);
  });
  button.addEventListener("click", event => {
    if (!event.detail) attack(undefined, swing);
  });
}
bindAttackButton(byId("screen-attack"), swordSlash);
if (specialButton) bindAttackButton(specialButton, swordSpecial);
byId("screen-dodge").addEventListener("click", dodge);
for (const button of swimControls.querySelectorAll("button")) {
  const direction = Number(button.dataset.swim);
  button.addEventListener("pointerdown", (event) => {
    if (state !== "play" || !player.swimming || event.button !== 0 || swimPointers.has(direction)) return;
    swimPointers.set(direction, event.pointerId);
    button.setPointerCapture?.(event.pointerId);
  });
}
byId("oxygen-meter").setAttribute("aria-valuemax", String(maxOxygen));
async function launchExploration() {
  if (loading) return;
  const start = byId("start");
  const status = byId("load-status");
  loading = true;
  start.disabled = true;
  status.textContent = "3Dを準備中…";
  status.hidden = false;
  try {
    if (!scene) {
      const { createHuntScene } = await import("./field3d.js?v=touch-combat1");
      scene = await createHuntScene({ canvas, effects, terrain, world, surroundings, grass, trees, inForest, pathY, trailGap, nearestTrail, lake, lakeRadius, lakeOutline, isWater, nearbyTrees, expandedTile, expansionTileSize, oldField, camp, sea, nightfall: faunaNightfall });
    }
    fit();
    status.hidden = true;
    startWildlife();
    startExploration();
  } catch (error) {
    console.error("Grand Hunt 3D:", error);
    status.textContent = "3Dを起動できませんでした";
  } finally {
    loading = false;
    start.disabled = false;
  }
}
byId("start").addEventListener("click", launchExploration);
byId("open-board").addEventListener("click", openQuestBoard);
byId("close-board").addEventListener("click", () => {
  if (!accepting) resumeField();
});
byId("abandon-quest").addEventListener("click", () => {
  if (state !== "board" || accepting || !activeQuest()) return;
  clearEncounter();
  updateQuestBoard();
  announce("依頼を取り消しました");
  updateHud();
  (questList.querySelector("button:not([hidden])") ?? questFilter).focus();
});
for (const [kind, quest] of Object.entries(quests).sort(([, a], [, b]) => a.danger - b.danger)) {
  const button = document.createElement("button");
  const name = document.createElement("strong");
  const details = document.createElement("small");
  button.type = "button";
  button.dataset.quest = kind;
  button.dataset.danger = quest.danger;
  button.setAttribute("aria-label", quest.name + "の討伐を受注");
  name.textContent = quest.name + "の討伐";
  details.textContent = "危険度 " + quest.danger;
  button.append(name, details);
  button.addEventListener("click", () => acceptQuest(kind));
  questList.append(button);
}
questFilter.addEventListener("change", () => {
  const bounds = questFilter.value.split("-").map(Number);
  for (const button of questList.children) {
    const danger = Number(button.dataset.danger);
    button.hidden = danger < bounds[0] || danger > (bounds[1] ?? bounds[0]);
  }
});
byId("explore").addEventListener("click", () => {
  if (state === "won") resumeField();
});
function setOverview(full) {
  overview = full;
  byId("map-mode").textContent = full ? "全域" : "周辺";
  byId("map-toggle").setAttribute("aria-label", full ? "周辺地図に切り替える" : "全域地図に切り替える");
}
byId("map-toggle").addEventListener("click", () => setOverview(!overview));
canvas.addEventListener("webglcontextlost", () => {
  if (state === "play") togglePause();
});
byId("pause").addEventListener("click", togglePause);
byId("modal-primary").addEventListener("click", () => {
  if (state === "pause") togglePause();
  else if (state === "won" || state === "lost") startExploration();
});
byId("return-camp").addEventListener("click", () => {
  if (state === "pause" && !activeQuest()) startExploration();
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
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
