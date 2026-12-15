"use strict";

function weaponMove(name, pose, duration, hits, reach, stamina, damageScale, options = {}) {
  return { name, pose, duration, hits, reach, stamina, damageScale, arc: 1.04, ...options };
}

const shieldGuard = { label: "盾", cost: 17, reduction: 1, arc: 1.35, speed: 128 };
const defaultEvade = { duration: .32, speed: 395, stamina: 22, style: "roll" };
const lightEvade = { duration: .25, speed: 490, stamina: 17, style: "step" };
const heavyEvade = { duration: .35, speed: 302, stamina: 25, style: "step" };

const huntWeapons = {
  greatsword: {
    name: "大剣", hint: "攻撃を長押しして蓄勢。離して重い振り下ろし。", swim: 4, evade: heavyEvade,
    guard: { ...shieldGuard, label: "受け", cost: 23, reduction: .66, speed: 94 },
    normal: weaponMove("重断斬", "overhead", .78, [.46], 95, 16, 2.14,
      { arc: .86, speed: 91, hold: .94, chargePower: .68 }),
    special: weaponMove("砕地断", "overhead", 1.12, [.67], 116, 35, 3.75,
      { arc: 1.17, speed: 68, hold: 1.12, chargePower: .56, partDamage: 24 }),
  },
  longblade: {
    name: "長刀", hint: "連斬と見切返しで刃勢を溜め、必殺の連撃へ。", swim: 6,
    gauge: { name: "刃勢", max: 3 },
    guard: { ...shieldGuard, label: "見切", cost: 9, parry: .23, speed: 155 },
    normal: weaponMove("流刃", "long", .42, [.17], 96, 9, 1.26, { arc: 1.25, speed: 182 }),
    special: weaponMove("天翔連閃", "long", .96, [.27, .48, .65], 120, 28, 1.28,
      { arc: 1.5, requires: 3, speed: 156, sweep: true }),
  },
  twinblades: {
    name: "双刃", hint: "左右の高速連撃。連動が高まると攻撃と回避が速くなる。", swim: 7, evade: lightEvade,
    gauge: { name: "連動", max: 3, tempo: .85, expire: 4.4 },
    normal: weaponMove("双牙斬", "dual", .40, [.10, .24], 52, 10, .72, { speed: 219 }),
    special: weaponMove("百牙乱舞", "dual", .97, [.14, .28, .42, .56, .73], 66, 31, .88,
      { arc: 1.32, requires: 3, speed: 173 }),
  },
  hammer: {
    name: "大槌", hint: "頭に打撃を重ねると気絶。必殺技は全身で叩きつける。", swim: 3,
    normal: weaponMove("重打", "hammer", .68, [.39], 78, 15, 1.92, { stun: 1, speed: 116 }),
    special: weaponMove("震天撃", "hammer", 1.02, [.63], 99, 33, 3.45, { arc: 1.47, sweep: true, stun: 2.1, speed: 84 }),
  },
  lance: {
    name: "重槍", hint: "盾を構えたまま刺突。防御直後の迎撃槍は速くなる。", swim: 9, evade: heavyEvade,
    guard: { ...shieldGuard, cost: 11, arc: 1.5, speed: 93, attack: true },
    normal: weaponMove("直槍", "thrust", .48, [.21], 121, 10, 1.32, { arc: .39, speed: 132 }),
    special: weaponMove("不動貫牙", "thrust", .92, [.47], 147, 31, 2.91, { arc: .36, speed: 103, pierceArmor: .31 }),
  },
  axe: {
    name: "戦斧", hint: "同じ部位を狙い、甲殻や装甲を砕いて弱点にする。", swim: 4, evade: heavyEvade,
    normal: weaponMove("断甲斬", "axe", .61, [.32], 87, 15, 1.75, { arc: .93, partDamage: 28, speed: 127 }),
    special: weaponMove("崩甲断", "axe", .98, [.59], 106, 32, 2.99, { arc: .86, partDamage: 65, speed: 98 }),
  },
  sword: {
    name: "片手剣", hint: "軽い斬撃と盾で、攻撃から防御・回避へ素早く移れる。", swim: 9, guard: shieldGuard,
    normal: weaponMove("連斬", "sword", .36, [.12], 65, 9, 1),
    special: weaponMove("瞬断斬", "sword", .88, [.46], 85, 38, 2.4, { window: .16 }),
  },
  scythe: {
    name: "大鎌", hint: "離れて大きく薙ぎ払う。刃の内側で尻尾や翼を引き裂く。", swim: 3,
    normal: weaponMove("円薙", "reap", .57, [.31], 136, 14, 1.46,
      { arc: 1.95, sweep: true, reaping: true, speed: 156 }),
    special: weaponMove("終月輪", "reap", .92, [.43, .64], 151, 32, 1.53,
      { arc: 2.48, sweep: true, reaping: true, partDamage: 15, speed: 129 }),
  },
  bow: {
    name: "弓", hint: "移動しながら射撃。攻撃を長押しして弦を引き絞る。", swim: 4, evade: lightEvade,
    normal: weaponMove("速射", "draw", .40, [.16], 620, 9, 1.16,
      { speed: 208, hold: .75, chargePower: .58, shot: { velocity: 1190, size: 1.8 } }),
    special: weaponMove("天穿矢", "draw", .78, [.43], 890, 29, 2.62,
      { speed: 171, hold: .92, chargePower: .49, shot: { velocity: 1590, size: 2.6, pierce: 2 } }),
  },
  crossbow: {
    name: "重弩", hint: "装填は3発。固定で射撃が強まり、必殺技は貫通する。", swim: 6, evade: heavyEvade,
    action: "固定",
    normal: weaponMove("重射", "aim", .70, [.23], 825, 11, 2.07,
      { speed: 102, shot: { velocity: 1600, size: 2.5 } }),
    special: weaponMove("破城射", "aim", 1.04, [.41], 1040, 28, 3.48,
      { speed: 70, shot: { velocity: 1810, size: 3.6, pierce: 3 }, rounds: 2 }),
  },
  chain: {
    name: "鎖刃", hint: "展開で間合いを切り替え、脚や尾を絡め取る。", swim: 3, action: "展開",
    normal: weaponMove("連結斬", "long", .43, [.19], 77, 9, 1.15, { speed: 178 }),
    extended: weaponMove("鎖伸刃", "chain", .54, [.27], 166, 13, 1.11,
      { arc: 1.62, sweep: true, bind: 1, speed: 154 }),
    special: weaponMove("千鎖葬", "chain", 1.03, [.40, .63, .80], 183, 35, 1.10,
      { arc: 2, sweep: true, bind: 1, speed: 133 }),
  },
  stake: {
    name: "撃杭", hint: "密着して装甲を穿つ。命中か充填の長押しで衝撃を蓄える。", swim: 7, evade: heavyEvade,
    action: "充填", gauge: { name: "衝撃", max: 3 },
    normal: weaponMove("杭突", "stake", .65, [.34], 49, 14, 1.99,
      { arc: .43, partDamage: 22, pierceArmor: .7, speed: 123 }),
    special: weaponMove("地核穿", "stake", .93, [.48], 57, 29, 4.75,
      { arc: .42, partDamage: 80, pierceArmor: .9, speed: 93, requires: 3 }),
  },
  shieldblade: {
    name: "盾刃", hint: "刃付き盾で攻防。受け止めた衝撃を反撃に使う。", swim: 6, evade: heavyEvade,
    gauge: { name: "衝撃", max: 3, gainOnHit: false },
    guard: { ...shieldGuard, label: "重壁", cost: 10, arc: 1.5, speed: 95, attack: true },
    normal: weaponMove("盾圧", "shield", .53, [.25], 64, 12, 1.47, { arc: .99, speed: 143, stun: .4 }),
    special: weaponMove("不壊反陣", "shield", .86, [.42], 98, 29, 3.40,
      { arc: 1.34, requires: 3, stun: 1.2, speed: 157, sweep: true }),
  },
  gauntlets: {
    name: "獣拳", hint: "密着して連打。流身で受け流すと闘勢が高まる。", swim: 8, evade: lightEvade,
    gauge: { name: "闘勢", max: 3, tempo: .82, expire: 4.8 },
    guard: { ...shieldGuard, label: "流身", cost: 7, parry: .26, speed: 167 },
    normal: weaponMove("双爪撃", "punch", .37, [.10, .23], 37, 8, .78, { arc: .78, speed: 211, stun: .24 }),
    special: weaponMove("百獣砕", "punch", .87, [.13, .26, .40, .55, .68], 46, 27, 1,
      { arc: .84, requires: 3, speed: 193, stun: .52 }),
  },
  glaive: {
    name: "旋刃槍", hint: "両端の刃で複数を巻き込む。連続命中で回転勢が高まる。", swim: 5,
    gauge: { name: "回転勢", max: 3, tempo: .89, expire: 5.2 },
    normal: weaponMove("双端斬", "spin", .58, [.21, .38], 111, 12, .88,
      { arc: 2.02, sweep: true, speed: 175 }),
    special: weaponMove("天輪陣", "spin", 1.02, [.28, .53, .75], 143, 32, 1.14,
      { arc: Math.PI, sweep: true, requires: 3, speed: 145 }),
  },
  cannon: {
    name: "晶砲", hint: "晶核で性質が変わる。蓄積で出力を溜め、射撃後は冷却。", swim: 7, evade: heavyEvade,
    action: "蓄積", gauge: { name: "出力", max: 2, gainOnHit: false },
    normal: weaponMove("晶射", "cannon", .83, [.37], 730, 14, 2.12,
      { speed: 85, heat: .4, shot: { velocity: 1280, size: 4.3 } }),
    special: weaponMove("終極晶砲", "cannon", 1.23, [.63], 1010, 38, 4.55,
      { speed: 51, heat: .75, requires: 2, shot: { velocity: 1530, size: 8, pierce: 2 } }),
  },
};

for (const [id, weapon] of Object.entries(huntWeapons)) {
  weapon.id = id;
  weapon.special.special = true;
}

const crystalCores = {
  fire: { name: "火晶核", color: "#ff9458", power: 1.16 },
  water: { name: "水晶核", color: "#73dbff", cool: .71 },
  thunder: { name: "雷晶核", color: "#d9abff", stun: .82 },
  ice: { name: "氷晶核", color: "#c2f4ff", chill: 2.8 },
  wind: { name: "風晶核", color: "#95f4bb", spread: .12, power: .65 },
  earth: { name: "地晶核", color: "#efb377", partDamage: 33 },
  light: { name: "光晶核", color: "#fff7bf", range: 1.24 },
  dark: { name: "闇晶核", color: "#bd91ff", returnStamina: 6 },
};
