"use strict";

// Distances use the same field units as the hunter. Sections are measured from each rig's hips.
const faunaRoster = {
  boar: {
    name: "掘牙獣 ドルバク", species: "牙獣種", danger: 2, element: "無属性", hp: 152,
    habitats: ["plain", "south", "steppe"], spawn: [772, 1003, Math.PI], weight: 4, radius: 36, alert: 210, speed: 68,
    sections: [[-34,31],[12,43],[57,31,0,"head"],[82,19,0,"head"]],
    reward: "掘牙獣の牙 ×2・泥皮 ×1", advice: "前脚で地面を掻いたら横へ。突進が止まると脇腹が空きます。",
    moves: [["rush", .77, .55, 1.03, 24, 174], ["bite", .48, .23, .67, 16, 118]],
  },
  wolf: {
    name: "裂足獣 ヴェルク", species: "牙獣種", danger: 2, element: "無属性", hp: 91,
    habitats: ["plain", "west", "steppe", "north"], spawn: [-710,-285,0], weight: 3, pack: 3, radius: 21, alert: 207, speed: 120,
    sections: [[-22,21],[12,25],[49,15,0,"head"]], reward: "裂足獣の牙 ×1・走毛 ×2",
    advice: "包囲から外れ、一頭ずつ相手にすると足元を守れます。",
    moves: [["lunge", .41, .43, .60, 14, 151], ["bite", .32, .21, .48, 11, 86]],
  },
  bear: {
    name: "根起獣 ボルザム", species: "牙獣種", danger: 4, element: "無属性", hp: 289,
    habitats: ["forest", "pines", "plateau"], spawn: [2124,158,Math.PI], weight: 1, radius: 48, alert: 265, speed: 69,
    sections: [[-35,43],[5,48],[47,38],[78,28,0,"head"]], reward: "根起獣の鉤爪 ×2・前腕皮 ×1",
    advice: "上体を起こしたら後ろへ。両腕を地面に着いた直後は横から狙えます。",
    moves: [["slam", .91, .28, 1.08, 33, 153], ["swipe", .54, .30, .77, 23, 141], ["log", .88, .32, 1.13, 29, 190]],
  },
  chameleon: {
    name: "木隠竜 ミメロク", species: "爬竜種", danger: 4, element: "無属性", hp: 225,
    habitats: ["forest", "west", "pines"], spawn: [2250,1050,Math.PI], weight: 1, radius: 29, alert: 190, speed: 74,
    sections: [[-70,15],[-34,26],[12,33],[61,25,0,"head"]], reward: "木隠竜の擬態皮 ×2・舌筋 ×1",
    advice: "目の動きで位置を探し、伸びた舌を横へかわしてください。",
    moves: [["tongue", .8, .26, .91, 27, 259], ["lunge", .58, .44, .76, 20, 139]],
  },
  scorpion: {
    name: "砂鋏蠍 ザルケト", species: "鋏角種", danger: 4, element: "無属性", hp: 256,
    habitats: ["dunes"], spawn: [-3540,2720,0], weight: 3, radius: 38, alert: 237, speed: 90,
    sections: [[-49,32],[-1,41],[54,23,29,"claw"],[54,23,-29,"claw"]], reward: "砂鋏蠍の大鋏 ×2・毒針 ×1",
    advice: "鋏をかわして斜め後方へ。尾が起きたら横へ離れて毒針を避けます。",
    moves: [["pincer", .61, .29, .69, 19, 142], ["sting", .71, .25, .95, 23, 182]],
  },
  shark: {
    name: "砂潜竜 ラグシャ", species: "海竜種", danger: 4, element: "地", hp: 272,
    habitats: ["dunes"], spawn: [-4240,4050,0], weight: 2, radius: 38, alert: 300, speed: 132,
    sections: [[-87,21],[-43,32],[9,42],[62,42,0,"head"]], reward: "砂潜竜の掘吻 ×1・砂鱗 ×2",
    advice: "砂を割る背びれから横へ離れ、飛び出した直後を狙ってください。",
    moves: [["erupt", .85, .52, 1.33, 34, 187]],
  },
  armadillo: {
    name: "環殻獣 ロンドラ", species: "牙獣種", danger: 3, element: "無属性", hp: 187,
    habitats: ["ridge", "slate", "south", "dunes"], spawn: [5450,2630,Math.PI], weight: 3, radius: 30, alert: 144, speed: 52,
    sections: [[-42,26],[0,41,0,"shell"],[47,21,0,"head"]], reward: "環殻獣の帯殻 ×2・腹皮 ×1",
    advice: "転がりから横へ退き、体を開いたときの腹を狙えます。",
    moves: [["roll", .69, .83, 1.13, 28, 185], ["swipe", .43, .24, .70, 15, 111]],
  },
  hyena: {
    name: "残骨獣 ムルギ", species: "牙獣種", danger: 2, element: "無属性", hp: 100,
    habitats: ["steppe", "ridge", "upland", "slate"], spawn: [-2760,1500,0], weight: 3, pack: 3, radius: 22, alert: 176, speed: 113,
    sections: [[-26,22],[17,26],[48,21,0,"head"]], reward: "残骨獣の奥歯 ×1・斑毛 ×2",
    advice: "横から寄ってくる個体に向き直り、短い噛みつきの直後を狙います。",
    moves: [["snap", .37, .26, .51, 16, 107], ["lunge", .42, .34, .66, 14, 142]],
  },
  croc: {
    name: "淵鎧竜 グラゼム", species: "海竜種", danger: 4, element: "水", hp: 278,
    habitats: ["marsh", "coast"], spawn: [3670,1675,Math.PI/2], weight: 2, radius: 42, alert: 231, speed: 65,
    sections: [[-110,20],[-60,29],[-4,42],[53,37],[100,32,0,"head"]], reward: "淵鎧竜の額鱗 ×2・櫂尾皮 ×1",
    advice: "岸へ突っ込む顎を横へ避け、向き直るときの脇腹を狙います。",
    moves: [["drag", .63, .62, 1.03, 32, 185], ["swipe", .72, .31, .88, 24, 166]],
  },
  crab: {
    name: "片盾蟹 デルマク", species: "甲殻種", danger: 3, element: "水", hp: 195,
    habitats: ["coast"], spawn: [9010,5490,-Math.PI/2], weight: 4, radius: 31, alert: 182, speed: 81,
    sections: [[-38,27],[1,38],[47,30,-34,"shield"],[35,17,30,"claw"]],
    reward: "片盾蟹の盾鋏 ×1・石灰殻 ×2", advice: "大鋏を構えていない側へ。放水のあとは鋏が開きます。",
    moves: [["pincer", .61, .28, .74, 22, 139], ["splash", .61, .33, .92, 18, 178]],
  },
  frog: {
    name: "水嚢蛙 モウダ", species: "両生種", danger: 3, element: "水", hp: 183,
    habitats: ["marsh", "coast"], spawn: [2930,2605,-1], weight: 4, radius: 31, alert: 206, speed: 61,
    sections: [[-32,32],[1,42,0,"belly"],[47,29,0,"head"]], reward: "水嚢蛙の水袋 ×1・ぬめり皮 ×2",
    advice: "水袋が膨らんだら正面を外し、放水のあとに近づいてください。",
    moves: [["jet", .83, .39, 1.01, 22, 265], ["hop", .51, .64, .91, 21, 158], ["swallow", .62, .26, .79, 19, 113]],
  },
  salamander: {
    name: "灰這竜 ヴェムル", species: "両生種", danger: 3, element: "火", hp: 198,
    habitats: ["volcano", "slate"], spawn: [11270,1970,Math.PI], weight: 3, radius: 30, alert: 195, speed: 62,
    sections: [[-84,18],[-37,28],[10,35],[58,24,0,"head"]], reward: "灰這竜の耐熱皮 ×2・火嚢 ×1",
    advice: "燃える粘液を避けて横へ回り、喉袋が萎んだ隙を突きます。",
    moves: [["ember", .77, .30, 1.04, 20, 225], ["swipe", .53, .29, .71, 17, 126]],
  },
  beetle: {
    name: "熾角甲 ガンゼト", species: "甲虫種", danger: 4, element: "火", hp: 265,
    habitats: ["volcano"], spawn: [11630,420,Math.PI], weight: 3, radius: 39, alert: 265, speed: 67,
    sections: [[-48,39],[0,43],[55,29],[90,19,0,"horn"]], reward: "熾角甲の灼角 ×1・前胸殻 ×2",
    advice: "角が赤熱したら横へ離れ、角が地面に刺さる隙に脚を狙います。",
    moves: [["uppercut", .84, .55, 1.24, 32, 196], ["swipe", .54, .27, .69, 22, 132]],
  },
  sabertooth: {
    name: "雪刃獣 セイブロ", species: "牙獣種", danger: 4, element: "氷", hp: 252,
    habitats: ["snow"], spawn: [980,-3470,Math.PI/2], weight: 3, radius: 32, alert: 254, speed: 125,
    sections: [[-38,31],[8,38],[63,29,0,"head"]], reward: "雪刃獣の長牙 ×2・雪毛 ×1",
    advice: "低い飛びつきを横へかわし、着地して後脚を整える隙を狙います。",
    moves: [["lunge", .52, .55, .81, 29, 187], ["claws", .40, .44, .74, 23, 128], ["bite", .61, .23, .78, 30, 122]],
  },
  owl: {
    name: "夜帆鳥 ルーヴェン", species: "鳥竜種", danger: 4, element: "風", hp: 231,
    habitats: ["snow", "pines", "forest"], spawn: [2490,-3430,Math.PI/2], weight: 2, radius: 30, alert: 245, speed: 88,
    sections: [[-47,23],[3,34],[50,28,0,"head"]], reward: "夜帆鳥の風切羽 ×2・白顔羽 ×1",
    advice: "急降下から横に外れ、羽を広げて着地する隙を狙います。",
    moves: [["swoop", .90, .55, 1.30, 28, 191], ["gust", .64, .33, .93, 21, 218], ["talons", .45, .29, .72, 18, 104]],
  },
};

const faunaBiomes = {
  dunes: { name: "赤砂大砂漠", ground: "#b98759", map: "#c69558" },
  snow: { name: "白銀雪原", ground: "#d1dce0", map: "#c9e1e9" },
  volcano: { name: "黒熔火山", ground: "#574946", map: "#875d50" },
  coast: { name: "蒼海沿岸", ground: "#c0a982", map: "#cdb888" },
};
const coastWater = { x: 10100, y: 6870, width: 2170, height: 1140 };
const coastRadius = angle => 1 + .07 * Math.cos(angle * 5) + .055 * Math.sin(angle * 3);

function faunaBiomeAt(x, y) {
  if (x < -2240 + 165 * Math.sin(y / 520) && y > 2280 + 235 * Math.sin(x / 740)) return "dunes";
  if (x > -920 && x < 4620 && y < -2900 + 185 * Math.sin(x / 700)) return "snow";
  if (x > 10650 + 240 * Math.sin(y / 640) && y > -1120 && y < 3090) return "volcano";
  if (x > 7410 && y > 5120 + 160 * Math.sin(x / 730)) return "coast";
  return undefined;
}

function faunaNightfall(time) {
  const cycle = time % 460;
  const dusk = Math.min(1, Math.max(0, (cycle - 224) / 52));
  const dawn = Math.min(1, Math.max(0, (460 - cycle) / 52));
  const light = Math.min(dusk, dawn);
  return light * light * (3 - 2 * light);
}
