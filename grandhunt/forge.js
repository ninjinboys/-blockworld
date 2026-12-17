"use strict";

const materialBook = new Map();
for (const [kind, profile] of Object.entries(huntMaterials)) {
  profile.items = profile.items.map(([name, rarity], index) => {
    const id = `M${String(profile.number).padStart(3, "0")}-${String(index + 1).padStart(2, "0")}`;
    const item = { id, name, rarity, kind };
    materialBook.set(id, item);
    return item;
  });
  const parts = profile.items.slice(2, -1);
  const rarities = [...new Set(parts.map(item => item.rarity))].sort((a, b) => a - b);
  const middle = rarities.slice(1, -1);
  profile.carvePools = [profile.items.slice(0, 2),
    ...[rarities[0], middle[0] ?? rarities[0], middle.at(-1) ?? rarities.at(-1), rarities.at(-1)]
      .map(rarity => parts.filter(item => item.rarity === rarity)),
    profile.items.slice(-1),
  ];
}

const forgeAffinity = {
  fire: { name: "火", color: "#ff9461" }, water: { name: "水", color: "#78cde8" },
  earth: { name: "地", color: "#d9a772" }, wind: { name: "風", color: "#9dd6b7" },
  ice: { name: "氷", color: "#bbebff" }, thunder: { name: "雷", color: "#86cdff" },
  light: { name: "光", color: "#ffe6a2" },
  dark: { name: "闇", color: "#bb84e4" },
};

const forgeSeries = {
  branch: { palette: [0xdcd2b6, 0x64513b, 0x536044], shape: "bone", power: 1.05,
    ability: "森獣の息吹", detail: "納刀中のスタミナ回復が速くなる。" },
  boar: { palette: [0xd5bd9e, 0x4b3930, 0xb28954], shape: "bone", power: 1.07, partDamage: 16, detail: "部位破壊力が高い。" },
  wolf: { palette: [0xd5d9d1, 0x484e50, 0x9b9f8c], shape: "bone", power: 1.04, tempo: .91, detail: "連撃が素早くなる。" },
  hyena: { palette: [0xa89a75, 0x4e3c31, 0xcfba82], shape: "bone", power: 1.07, pierce: .30, detail: "硬い部位に攻撃を通しやすい。" },
  armadillo: { palette: [0xa19478, 0x4c4436, 0xc0a97b], shape: "shell", power: 1.09, guard: .80, detail: "防御時のスタミナ消費を抑える。" },
  ember: { palette: [0xd7be91, 0x442d26, 0xb85b39], shape: "bone", power: 1.07, elements: ["fire"],
    ability: "焦牙点火", detail: "攻撃を重ねると刃が加熱し、火属性の威力が上がる。" },
  bear: { palette: [0xc3ab8b, 0x453733, 0x9b754b], shape: "bone", power: 1.16, stun: .42, detail: "頭への打撃で気絶を狙いやすい。" },
  chameleon: { palette: [0x9bab7d, 0x283e31, 0x91a36b], shape: "scale", power: 1.08, bind: .65, detail: "展開した鎖刃の拘束力が上がる。" },
  scorpion: { palette: [0xc48f60, 0x51302a, 0x9d7361], shape: "shell", power: 1.10, poison: true, detail: "攻撃で毒を蓄積し、一定量で継続ダメージを与える。" },
  shark: { palette: [0xbe9c75, 0x514237, 0xc1834c], shape: "scale", power: 1.14, elements: ["earth"], detail: "地属性の刃で部位を壊しやすい。" },
  croc: { palette: [0x93a99d, 0x29433c, 0x74ad9d], shape: "scale", power: 1.13, guard: .88, elements: ["water"], detail: "水中でも突きが届きやすく、防御時の消費を抑える。" },
  crab: { palette: [0xbbb4a8, 0x6b4c3c, 0x6c9ba6], shape: "shell", power: 1.07, guard: .84, elements: ["water"], detail: "水中での間合いと防御を補う。" },
  frog: { palette: [0xb0b98b, 0x3d543f, 0x6dbccc], shape: "shell", power: 1.06, elements: ["water"], core: "water", detail: "水晶核を内蔵し、晶砲の発熱を抑える。" },
  salamander: { palette: [0x9d726a, 0x33272c, 0xdd6848], shape: "scale", power: 1.08, elements: ["fire"], detail: "火属性の連撃。" },
  beetle: { palette: [0x985e49, 0x3e261f, 0xfa814a], shape: "shell", power: 1.13, partDamage: 18, elements: ["fire"], detail: "灼角で装甲部位を穿ちやすい。" },
  sabertooth: { palette: [0xcadbdc, 0x536b78, 0xbde3ec], shape: "bone", power: 1.10, elements: ["ice"], detail: "氷属性で獲物の動きを鈍らせる。" },
  owl: { palette: [0xcecabf, 0x473d47, 0xa2c3ad], shape: "feather", power: 1.10, elements: ["wind"], detail: "風属性の矢が届く距離が伸びる。" },
  scarlet: { palette: [0xc6a07e, 0x252326, 0xb63c30], shape: "feather", power: 1.11, elements: ["fire", "wind"],
    ability: "烈風加速", detail: "回避直後の攻撃に風圧が加わる。" },
  ironjaw: { palette: [0xccc0ac, 0x202024, 0x9c73c0], shape: "shell", power: 1.26, tempo: 1.06, elements: ["dark"],
    ability: "闇脈解放", featuredAbility: "闇脈活性", towns: ["fold", "elgard"], detail: "攻撃で闇脈を蓄積し、満ちると一時的に物理攻撃が強くなる。" },
  alsgar: { palette: [0xe3d6ba, 0x8a919b, 0xffdf91], shape: "shell", power: 1.18, elements: ["light"],
    ability: "煌脈活性", towns: ["nordia", "elgard"], detail: "攻撃で蓄積し、強攻撃を当てると8秒間、威力と攻撃速度が上がる。" },
  magragan: { palette: [0x8b7770, 0x302a25, 0xe98d36], shape: "shell", power: 1.21, tempo: 1.10, partDamage: 16,
    ability: "爆熱機構", featuredAbility: "熔震蓄積", towns: ["ravon", "elgard"], detail: "蓄熱が満ちた状態で必殺技を当てると爆発。発動後は冷却が必要。" },
  zegrado: { palette: [0xa6b2bc, 0x172a40, 0x8bd6ff], shape: "scale", power: 1.14, tempo: .95, elements: ["thunder"], core: "thunder",
    ability: "極電駆動", featuredAbility: "極電循環", towns: ["salck", "elgard"], detail: "攻撃と回避で蓄電。満ちると攻撃速度が上がり、必殺技で放電する。" },
};

const gradeNames = ["", "I", "II", "III", "IV", "V"];
const heavyForgeTypes = new Set(["greatsword", "hammer", "lance", "axe", "stake", "shieldblade", "cannon", "crossbow"]);

function forgeRecipe(kind, type, name, component) {
  const profile = huntMaterials[kind];
  const series = forgeSeries[kind];
  const featured = component === undefined;
  const danger = kind === "branch" ? 1 : kind === "ember" ? 3 : kind === "scarlet" ? 5 : series.towns ? 7 : faunaRoster[kind].danger;
  const grade = danger <= 2 ? 2 : danger === 3 ? 3 : danger <= 5 ? 4 : 5;
  const heavy = heavyForgeTypes.has(type);
  const requirements = new Map();
  for (const [index, count] of [[0, heavy ? 2 + Number(grade === 5) : 1 + Number(grade === 5)],
    [1, grade === 5 ? 2 : 1], [(component ?? profile.body) - 1, 1]]) {
    const item = profile.items[index];
    requirements.set(item.id, Math.max(count, requirements.get(item.id) ?? 0));
  }
  return {
    id: `${kind}-${featured ? "featured" : type}`, kind, type, name, series,
    grade: gradeNames[grade], rarity: grade === 5 ? 7 : grade, requirements: [...requirements],
    ability: featured ? series.featuredAbility ?? series.ability : series.ability,
  };
}

function alsgarRecipe(type, name, parts) {
  const series = forgeSeries.alsgar;
  const items = huntMaterials.alsgar.items;
  const requirements = new Map();
  for (const [index, count] of [[1, 3], [2, 2], [9, 1], ...parts]) {
    const { id } = items[index - 1];
    requirements.set(id, (requirements.get(id) ?? 0) + count);
  }
  return { id: "alsgar-" + type, kind: "alsgar", type, name, series, grade: "V", rarity: 8,
    requirements: [...requirements], ability: series.ability };
}

const recipeBook = new Map([
  ...alsgarWeapons.map(([type, name, parts]) => alsgarRecipe(type, name, parts)),
  ...featuredWeapons.map(([kind, type, name]) => forgeRecipe(kind, type, name)),
  ...Object.entries(seriesWeapons).flatMap(([kind, weapons]) => weapons.map(([type, name, component]) => forgeRecipe(kind, type, name, component))),
].map(recipe => [recipe.id, recipe]));

function recipeAvailableAt(recipe, town) {
  return !recipe.series.towns || recipe.series.towns.includes(town.id);
}

function equipFromArmory(type, id) {
  const weapon = huntWeapons[type] ?? huntWeapons.sword;
  const recipe = recipeBook.get(id);
  if (!recipe || recipe.type !== weapon.id || !forgeProgress.stock.weapons.includes(id)) return weapon;
  const { guard } = weapon;
  return { ...weapon, name: recipe.name, crafted: recipe,
    forgeCore: recipe.kind === "alsgar" && weapon.id === "cannon" ? "light" : recipe.series.core,
    guard: guard && recipe.series.guard ? { ...guard, cost: Math.ceil(guard.cost * recipe.series.guard) } : guard };
}

function questMaterialReward(kind) {
  const { items, reward } = huntMaterials[kind];
  return reward.map((count, index) => [items[index].id, count]);
}

function carveMaterials(actor, random = Math.random) {
  const { items, body, breaks, carvePools } = huntMaterials[actor.kind];
  // Keep the featured weapon's key material available on a single carcass.
  // The six discovery bands and part breaks award additional materials.
  const stock = new Map();
  const add = (item, count = 1) => stock.set(item.id, (stock.get(item.id) ?? 0) + count);
  for (const item of new Set([items[0], items[1], items[body - 1]])) add(item);
  const chances = [.45, .75, .90, .97, .995, 1];
  for (let roll = 0; roll < (actor.quest.danger >= 7 ? 3 : 2); roll++) {
    const chance = random();
    const pool = carvePools[chances.findIndex(limit => chance < limit)];
    add(pool[Math.floor(random() * pool.length)]);
  }
  const taken = new Set();
  for (const [part, [regular, rare]] of Object.entries(breaks)) {
    if (!(actor.weaponParts?.[part] < 0) || taken.has(regular)) continue;
    taken.add(regular);
    add(items[(random() < .16 ? rare : regular) - 1]);
  }
  return [...stock];
}

function normalizeForgeStock(raw) {
  const materials = Object.create(null);
  for (const [id, count] of Object.entries(raw?.materials ?? {})) {
    if (materialBook.has(id) && Number.isSafeInteger(count) && count > 0) materials[id] = count;
  }
  const weapons = Array.isArray(raw?.weapons) ? [...new Set(raw.weapons.filter(id => recipeBook.has(id)))] : [];
  const saved = raw?.loadout;
  const type = Object.hasOwn(huntWeapons, saved?.type) ? saved.type : "sword";
  const variant = weapons.includes(saved?.variant) && recipeBook.get(saved.variant).type === type ? saved.variant : null;
  const crystal = Object.hasOwn(crystalCores, saved?.crystal) ? saved.crystal : "fire";
  return { materials, weapons, loadout: { type, variant, crystal } };
}

function createForgeProgress() {
  let stock = normalizeForgeStock(null);
  let persistent = true;
  const connection = new Promise(resolve => {
    try {
      const request = indexedDB.open("grandhunt-progress", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("stock");
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => { persistent = false; resolve(null); };
    } catch {
      persistent = false;
      resolve(null);
    }
  });

  async function transact(change) {
    const database = await connection;
    if (!database) return change ? change(stock) : true;
    return new Promise(resolve => {
      let transaction;
      try {
        transaction = database.transaction("stock", change ? "readwrite" : "readonly");
      } catch {
        resolve(false);
        return;
      }
      const shelf = transaction.objectStore("stock");
      const request = shelf.get("hunter");
      let next, result;
      request.onsuccess = () => {
        next = normalizeForgeStock(request.result);
        result = change ? change(next) : true;
        if (change && result === true) shelf.put(next, "hunter");
      };
      transaction.oncomplete = () => { stock = next; resolve(result); };
      transaction.onabort = () => resolve(false);
    });
  }

  return {
    get stock() { return stock; },
    get persistent() { return persistent; },
    refresh: () => transact(),
    grant: materials => transact(current => {
      for (const [id, amount] of materials) current.materials[id] = (current.materials[id] ?? 0) + amount;
      return true;
    }),
    craft: (recipe, town) => transact(current => {
      if (!recipeAvailableAt(recipe, town)) return "town";
      if (current.weapons.includes(recipe.id)) return "owned";
      if (recipe.requirements.some(([id, cost]) => (current.materials[id] ?? 0) < cost)) return "materials";
      for (const [id, cost] of recipe.requirements) current.materials[id] -= cost;
      current.weapons.push(recipe.id);
      return true;
    }),
    setLoadout: (weapon, crystal) => transact(current => {
      const id = weapon.crafted?.id;
      current.loadout = { type: weapon.id, variant: current.weapons.includes(id) ? id : null, crystal };
      return true;
    }),
  };
}

const forgeProgress = createForgeProgress();
