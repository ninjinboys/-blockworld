"use strict";

const continent = (() => {
  const bounds = { minX: -48000, maxX: 48000, minY: -33200, maxY: 33200, width: 96000, height: 66400 };
  const tileSize = 960;
  const tilesPerSide = 16;
  const step = tileSize / tilesPerSide;
  const waterLevel = .92;
  const tau = Math.PI * 2;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (n) => { const t = clamp(n, 0, 1); return t * t * (3 - 2 * t); };

  function noise(x, y, period) {
    function corner(col, row) {
      const seed = Math.imul(col + 137, 374761393) + Math.imul(row + 619, 668265263);
      return ((Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0) / 4294967296);
    }
    const u = x / period, v = y / period;
    const col = Math.floor(u), row = Math.floor(v);
    const sx = smooth(u - col), sy = smooth(v - row);
    return mix(mix(corner(col, row), corner(col + 1, row), sx),
      mix(corner(col, row + 1), corner(col + 1, row + 1), sx), sy);
  }

  function biome(name, ground, map, trees, herbs, cover) {
    return { name, ground, map, trees, herbs, cover };
  }

  // Coordinates are in the hunter's existing movement units. Positive y is south.
  const habitats = {
    plain: biome("風渡りの平原", "#98965d", "#a4a56c", .09, .82, "meadow"),
    forest: biome("深緑の森", "#465843", "#506d50", .58, .74, "woods"),
    steppe: biome("西の大草原", "#aa9b61", "#b2a575", .046, .71, "meadow"),
    slate: biome("東の灰石原", "#686969", "#929085", .027, .21, "rock"),
    volcano: biome("黒熔火山", "#4a3c38", "#886054", .009, .035, "lava"),
    gorge: biome("蒼雷渓谷", "#4f6360", "#57817c", .093, .38, "rock"),
    snow: biome("白銀雪原", "#dbe3e5", "#c9e1eb", .035, .08, "snow"),
    dunes: biome("赤砂大砂漠", "#c18855", "#d1a46d", .006, .035, "dunes"),
    marsh: biome("霧谷の湿地", "#59694f", "#7c8f68", .13, .85, "marsh"),
    coast: biome("蒼海沿岸", "#b3a079", "#c2ae86", .023, .32, "sand"),
    cave: biome("深層洞窟", "#3d3d41", "#766981", 0, .015, "cave"),
    pines: biome("北西の松林", "#526c58", "#63826a", .52, .56, "pines"),
    plateau: biome("北の雲見高原", "#929577", "#a8ae8b", .088, .76, "meadow"),
    north: biome("北の風見丘", "#a1a376", "#b6b58a", .12, .82, "meadow"),
    south: biome("南の黄金原", "#a89a62", "#bdb37d", .066, .93, "meadow"),
    upland: biome("南の風切り原", "#a49060", "#ad9e76", .057, .54, "meadow"),
    west: biome("西の風よけ林", "#56684d", "#607d60", .42, .64, "woods"),
    ridge: biome("東の岩稜", "#746f64", "#948a78", .062, .27, "rock"),
    crystal: biome("白晶山脈", "#becacb", "#c1d8e3", .024, .07, "snow"),
    summit: biome("天峰山脈", "#9aa7aa", "#abbfc9", .016, .09, "snow"),
    emerald: biome("翠影の森", "#3b5342", "#4b755c", .62, .75, "woods"),
    miasma: biome("瘴気の谷", "#6d6651", "#867c58", .14, .40, "marsh"),
    blackwood: biome("黒樹の森", "#464c41", "#586457", .49, .42, "pines"),
    firewood: biome("炎樹の密林", "#676448", "#8a8052", .42, .63, "woods"),
    fens: biome("濁流の湿原", "#65745a", "#819674", .077, .83, "marsh"),
    iceisle: biome("極氷群島", "#dce6e8", "#d4e9f0", 0, .017, "snow"),
    eastisle: biome("東海の火山島", "#5f4a42", "#987266", .005, .04, "lava"),
    northsea: biome("北海", "#758c98", "#54768d", 0, 0, "sea"),
    westsea: biome("西方大海", "#4c686d", "#34556d", 0, 0, "sea"),
    eastsea: biome("東海", "#5e7075", "#3f6e84", 0, 0, "sea"),
    southsea: biome("南海", "#667770", "#47818a", 0, 0, "sea"),
    outersea: biome("外洋無帰還域", "#405963", "#2a475f", 0, 0, "sea"),
  };
  const landRegions = [
    ["plain", 800, 1050, 5350, 4250],
    ["steppe", -8300, 1050, 9700, 7900],
    ["dunes", -24600, 950, 13100, 13900],
    ["forest", 5000, 5700, 6700, 4890],
    ["west", -6000, -4610, 4750, 3900],
    ["north", -2440, -3640, 5740, 3420],
    ["pines", -12500, -10200, 8300, 6500],
    ["blackwood", -6400, -9760, 4900, 3700],
    ["plateau", 6220, -10300, 5800, 4230],
    ["snow", 400, -17750, 11900, 6900],
    ["crystal", -8240, -15900, 6900, 4770],
    ["summit", 15300, -14300, 7390, 6200],
    ["slate", 18600, 1340, 7040, 6050],
    ["volcano", 27200, 3520, 7210, 6580],
    ["ridge", 16200, -6300, 6470, 5550],
    ["south", -2600, 8500, 7350, 5400],
    ["upland", -13100, 11900, 8790, 6100],
    ["emerald", -6900, 16150, 5870, 4670],
    ["marsh", 3800, 13400, 6300, 4890],
    ["fens", 10100, 16000, 4860, 4630],
    ["miasma", 8230, 9370, 3590, 2750],
    ["firewood", 17500, 10500, 6700, 4830],
  ].map(([id, x, y, width, height]) => ({ id, x, y, width, height, ...habitats[id] }));

  // Alternating headlands and bays around the mainland, plus separate offshore chains.
  const mainland = [-1300, -760, 38800, 23000];
  const coastProfile = [.95, 1.04, 1.05, .92, .84, .91, 1.03, 1.08, .99, .89, .96, 1.01, .95, .86, .93, 1.02,
    1.00, 1.03, 1.09, .98, .89, .94, .99, .92, .96, 1.05, .94, .86, .97, 1.04, .96, .89];
  const islands = [
    [-10100, -25800, 2800, 1960, "iceisle"], [-5050, -28000, 2050, 1050, "iceisle"],
    [100, -27650, 2910, 1670, "iceisle"], [4310, -29300, 1540, 980, "iceisle"],
    [41950, -13200, 2470, 1750, "eastisle"], [43300, -6360, 2370, 1920, "eastisle"],
    [44000, 3370, 2330, 1510, "eastisle"], [41300, 9260, 3010, 2100, "eastisle"],
    [-27000, 20350, 2740, 1800, "coast"], [12800, 26100, 2750, 1230, "coast"],
  ].map(([x, y, width, height, id]) => ({ id, x, y, width, height, ...habitats[id] }));

  function shore(x, y) {
    const nx = (x - mainland[0]) / mainland[2], ny = (y - mainland[1]) / mainland[3];
    const angle = Math.atan2(ny, nx);
    const index = ((angle + tau) % tau) * coastProfile.length / tau;
    const left = Math.floor(index);
    const band = mix(coastProfile[left], coastProfile[(left + 1) % coastProfile.length], smooth(index - left));
    let distance = (band + .013 * Math.sin(angle * 39 + .6) + .008 * Math.cos(angle * 63 - 1.7) -
      Math.hypot(nx, ny)) * 23800;
    let island = null;
    if (distance <= 360) {
      for (const candidate of islands) {
        const dx = x - candidate.x, dy = y - candidate.y;
        if (Math.abs(dx) > candidate.width + 3300 || Math.abs(dy) > candidate.height + 3300) continue;
        const a = Math.atan2(dy, dx);
        const d = (1 + .089 * Math.cos(a * 3 + candidate.x) + .035 * Math.sin(a * 7) -
          Math.hypot(dx / candidate.width, dy / candidate.height)) * Math.min(candidate.width, candidate.height);
        if (d > distance) {
          distance = d;
          island = candidate;
        }
      }
    }
    return { distance, island };
  }

  function southernBank(x) {
    let low = 14000, high = 25200;
    for (let i = 0; i < 21; i++) {
      const y = (low + high) / 2;
      if (shore(x, y).distance > 0) low = y;
      else high = y;
    }
    return low;
  }

  const portShore = southernBank(-1260);
  const forgeWalls = [
    [-81,50,0,8,100,124], [81,50,0,8,100,124], [0,50,59,162,100,8],
    [-63,50,-59,42,100,8], [63,50,-59,42,100,8],
  ];
  const forgeFurniture = [[-54,27,38,37,54,30], [45,18,19,45,36,22], [-14,14,27,18,28,18]];
  const forgeOffsets = { halven: [320, -160], elgard: [236, 129], nordia: [204, -218], ravon: [236, 129] };
  const camps = [
    ["halven", "開拓都市ハルヴェン", 322, 584, "frontier"],
    ["elgard", "王都エルガルド", 3670, -5250, "capital"],
    ["nordia", "北方都市ノルディア", 1880, -15100, "snow"],
    ["fold", "鉱山都市フォルド", 13960, -5970, "mine"],
    ["radum", "砂漠都市ラドゥム", -21020, 3270, "sand"],
    ["salck", "港湾都市サルク", -1260, portShore - 480, "port"],
    ["ravon", "火山都市レイヴォン", 21420, -1620, "forge"],
  ].map(([id, name, x, y, style]) => {
    const [dx, dy] = forgeOffsets[id] ?? [188, 99];
    return { id, name, x, y, style, board: { x: x + 90, y: y - 26 }, reach: 142,
      forge: { x: x + dx, y: y + dy, facing: Math.sign(dy), walls: forgeWalls, furniture: forgeFurniture } };
  });

  function curve(points, interval = 185) {
    const trace = [points[0]];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[Math.max(i - 1, 0)], b = points[i];
      const c = points[i + 1], d = points[Math.min(i + 2, points.length - 1)];
      const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / interval);
      for (let j = 1; j <= n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        const point = [0, 1].map(axis => .5 * (2 * b[axis] + (c[axis] - a[axis]) * t +
          (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t2 +
          (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t3));
        if (b.length > 2) point.push(mix(b[2], c[2], t));
        trace.push(point);
      }
    }
    return trace;
  }

  const roads = [
    [[-21020,3270],[-18700,2190],[-16070,-225],[-12200,-1680],[-9350,-1980],[-6640,-850],[-3630,-780],[-1320,210],[412,558],[2690,420],[5390,178],[8360,-680],[11000,-1100],[14590,-440],[17880,-930],[21420,-1620],[24650,-887],[26700,870],[29200,2270],[31700,2990]],
    [[412,558],[1170,-1320],[2730,-3180],[3760,-5276],[4560,-7340],[3600,-9490],[2780,-11850],[1970,-15126],
      [420,-15820],[-40,-17110],[-2080,-18800],[-3920,-19800]],
    [[3760,-5276],[5880,-5910],[8060,-6670],[10300,-7100],[12030,-6820],[14050,-5996],
      [15350,-6830],[17470,-6780],[19400,-4060],[21510,-1646]],
    [[1970,-15126],[3850,-13740],[6120,-14740],[8710,-15530],[9060,-17350],[10600,-18580],[12230,-18540],
      [13620,-17950],[14820,-16500],[16770,-12980],[15780,-9850],[14050,-5996]],
    [[-18700,2190],[-16900,5320],[-14900,7550],[-12000,8620],[-8940,7890],[-5830,6710],[-2780,6270],[-960,4730],[130,2500],[412,558]],
    [[-12200,-1680],[-13900,-4870],[-13600,-7620],[-10570,-9240],[-7810,-9390],[-4890,-8010],[-2140,-6120],[760,-5430],[3760,-5276]],
    [[412,558],[1760,2070],[3350,3650],[5850,4250],[7360,5730],[7600,7920],[8310,9820],[10400,10820],[12400,11200],[14630,12070],[17120,10870],[19900,8250],[24000,6330],[27200,5680],[29200,2270]],
    [[-960,4730],[-2920,7970],[-3270,10730],[-4320,13700],[-3970,16370],[-2400,18420],[-1170,portShore - 506]],
    [[7600,7920],[5480,9010],[3320,9880],[2760,11800],[1710,13960],[1360,16800],[530,18520],[-1170,portShore - 506]],
    [[-12000,8620],[-15400,11130],[-14750,14570],[-11600,16550],[-8100,18080],[-5190,18930],[-2400,18420]],
    [[21420,-1620],[21480,-4530],[23560,-6480],[26680,-6030],[28030,-3530],[29800,-1250],[31700,2990]],
    [[-21020,3270],[-24400,1050],[-27400,-1960],[-28600,-5100],[-26300,-7650],[-22400,-6940],[-18800,-4240],[-16070,-225]],
    [[14050,-5996],[13170,-5350],[12500,-4620],[12330,-3960],[12500,-3670],[13010,-3690],[13400,-3760]],
    [[14590,-440],[15810,-1230],[17380,-2210],[18140,-3350],[18050,-4140],[17960,-4550],[17490,-4330],[17000,-4210]],
    [[17470,-6780],[17320,-6430],[17030,-6110],[16540,-5790],[16140,-5600]],
  ].map((points, i) => ({ points: curve(points, 245), main: i < 4, width: i < 4 ? 88 : 60 }));

  const rivers = [
    { gorge: true, depth: 412, bank: 710, points: curve([[11400,-17700,112],[12550,-12800,165],[9820,-9910,222],
      [10300,-7100,274],[7890,-3900,305],[11000,-1100,423],[12400,1450,650],[10100,4600,556],[13000,7600,477],
      [12400,11200,325],[11230,15800,310],[15000,19820,430],[18100,25400,472]]) },
    { gorge: true, depth: 225, bank: 470, points: curve([[19900,-10400,95],[17810,-8720,145],[15600,-8490,202],
      [13000,-8970,215],[10250,-8090,230]]) },
    { depth: 126, bank: 240, points: curve([[3840,7150,58],[2820,9440,83],[3300,11500,135],[1650,12800,113],
      [2930,14950,212],[2020,16380,198],[3420,18000,211],[3260,22060,312]]) },
    { depth: 100, bank: 190, points: curve([[6110,11300,64],[5320,13500,122],[6500,14600,157],[8240,15500,205],
      [10000,15540,183],[11230,15800,180]]) },
    { depth: 102, bank: 225, points: curve([[-6370,-7800,63],[-5020,-5580,92],[-3000,-4070,90],[-2440,-1460,101],
      [-3840,1160,95],[-3120,4190,119],[-4360,6950,204],[-4410,10400,125],[-5880,13800,197],[-6730,21200,267]]) },
  ];
  const ponds = [
    [3870, 12570, 1210, 860, 117], [5270, 15250, 1340, 980, 104], [8610, 17320, 1460, 1170, 119],
    [1500, -17020, 830, 610, 100], [-20010, 3630, 480, 360, 64],
  ];
  const fords = [[11000,-1100,1080], [10300,-7100,940], [12400,11200,920], [15190,-8470,760]];

  const tunnels = [
    { points: curve([[12500,-3670,204],[13010,-3690,193],[13400,-3760,154],[14100,-3950,230],[15070,-4190,486],
      [15990,-4120,285],[17000,-4210,148],[17490,-4330,194],[17960,-4550,224]], 130) },
    { points: curve([[14100,-3950,205],[14530,-3210,224],[15190,-3090,306],[15840,-3480,236],[15990,-4120,254]], 130) },
    { points: curve([[15070,-4190,350],[15040,-4770,244],[15490,-5250,191],[16140,-5600,138],
      [16540,-5790,179],[17030,-6110,215]], 130) },
  ];
  const caveEntrances = [
    [13400,-3760,-.98,.20], [17000,-4210,.96,-.28], [16140,-5600,.87,-.49],
  ];
  const lavaFlows = [
    { points: curve([[27950,3240,765],[28460,3600,340],[28700,4160,146],[28590,4720,103],[28880,5150,66]], 135) },
    { points: curve([[28140,3110,540],[28780,2750,130],[29100,2220,69],[29590,1940,49]], 135) },
    { points: curve([[24490,1560,335],[24690,1930,134],[25040,2370,73]], 135) },
  ];

  function indexLines(lines, spread, binSize = 1860) {
    const cells = new Map();
    for (const line of lines) {
      for (let i = 1; i < line.points.length; i++) {
        const a = line.points[i - 1], b = line.points[i];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const segment = { a, b, dx, dy, length: dx * dx + dy * dy, line };
        const margin = Math.max(a[2] ?? 0, b[2] ?? 0) + spread;
        for (let col = Math.floor((Math.min(a[0], b[0]) - margin) / binSize); col <= Math.floor((Math.max(a[0], b[0]) + margin) / binSize); col++) {
          for (let row = Math.floor((Math.min(a[1], b[1]) - margin) / binSize); row <= Math.floor((Math.max(a[1], b[1]) + margin) / binSize); row++) {
            const key = col + "," + row;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(segment);
          }
        }
      }
    }
    return (x, y) => {
      const cell = cells.get(Math.floor(x / binSize) + "," + Math.floor(y / binSize));
      if (!cell) return null;
      let best, offset, centerX, centerY, width, score = Infinity;
      for (const { a, b, dx, dy, length, line } of cell) {
        const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / length, 0, 1);
        const px = a[0] + t * dx, py = a[1] + t * dy;
        const reach = a[2] === undefined ? line.width : mix(a[2], b[2], t);
        const gap = Math.hypot(x - px, y - py);
        if (gap - reach >= score) continue;
        best = line; offset = gap; centerX = px; centerY = py; width = reach; score = gap - reach;
      }
      return { line: best, gap: offset, x: centerX, y: centerY, width, edge: score };
    };
  }

  const nearestRoad = indexLines(roads, 290);
  const nearestRiver = indexLines(rivers, 1040);
  const nearestCave = indexLines(tunnels, 760, 1100);
  const nearestLava = indexLines(lavaFlows, 110, 1000);

  function lavaHeat(x, y) {
    const flow = nearestLava(x, y);
    return flow ? 1 - smooth((flow.gap / flow.width - .42) / .77) : 0;
  }

  function caveAt(x, y) {
    const tunnel = nearestCave(x, y);
    if (!tunnel || tunnel.gap > tunnel.width * 1.55) return null;
    let open = false, exposed = 0;
    for (const [px, py, dx, dy] of caveEntrances) {
      if (Math.hypot(tunnel.x - px, tunnel.y - py) > 1170) continue;
      const along = (tunnel.x - px) * dx + (tunnel.y - py) * dy;
      open ||= along > -235;
      exposed = Math.max(exposed, smooth(along / 1060));
    }
    const spread = tunnel.gap / tunnel.width;
    return { spread, exposed, covered: !open && spread < 1.34,
      floor: 154 + 29 * Math.sin((x - 13500) / 910) + 16 * Math.cos(y / 365) };
  }

  function ceilingAt(x, y) {
    const cave = caveAt(x, y);
    if (!cave?.covered) return null;
    return cave.floor + 242 + 150 * (1 - smooth(cave.spread / 1.38)) + 17 * Math.sin(x / 245 + y / 290);
  }

  function coastBiome(x, y) {
    if (Math.abs(x) > 45900 || Math.abs(y) > 31200) return "outersea";
    if (y < -13000) return "northsea";
    if (x > 24000 && y < 15700) return "eastsea";
    if (x < -24900 && y < 15000) return "westsea";
    return "southsea";
  }

  function regionAt(x, y) {
    const coast = shore(x, y);
    if (coast.distance < 0) return coastBiome(x, y);
    if (coast.island && coast.island.id !== "coast") return coast.island.id;
    const cave = caveAt(x, y);
    if (cave?.covered && cave.spread < .94) return "cave";
    const channel = nearestRiver(x, y);
    if (channel?.line.gorge && channel.edge < 1300 && coast.distance > 580) return "gorge";
    if (coast.distance < 670) return y < -14000 ? "snow" : "coast";
    const wx = x + 460 * Math.sin(y / 1720) + 210 * Math.sin(y / 477 + x / 2300);
    const wy = y + 490 * Math.sin(x / 1980 + .6) + 190 * Math.sin(x / 401 - y / 2110);
    let closest = "plain", score = 1.07;
    for (const zone of landRegions) {
      const dx = (wx - zone.x) / zone.width, dy = (wy - zone.y) / zone.height;
      const radial = dx * dx + dy * dy;
      if (radial >= score) continue;
      score = radial;
      closest = zone.id;
    }
    return closest;
  }

  const peaks = [
    [-13900,-14460,4600,5280,720],[-10280,-16900,4900,4800,1120],[-6930,-17600,3900,4350,1360],[-3930,-15300,3480,4150,1020],
    [10710,-16870,5400,4050,875],[13960,-14710,4700,4850,1240],[17050,-16600,4330,4930,1600],[19100,-12600,3910,4190,1120],
    [13200,-6810,2500,2600,310],[14900,-4040,3230,2480,510],[16200,-5100,2700,3440,486],[19300,-4900,3000,3480,630],
    [24430,1560,3650,4030,850],[28000,3200,4350,4620,1340],[31680,1450,3110,4400,980],
    [18100,7640,4100,2350,369],[-23700,-2590,5500,3900,340],[-28200,4400,4200,5600,287],
    [-13250,13100,3200,5220,424],[-5500,13600,4350,3790,231],[42820,-6380,2300,1750,566],[41710,9070,2540,1800,692],
    [1750,-1510,1810,1140,147],[2690,2060,1720,1150,182],[5320,936,1710,1960,275],
    [1860,-470,1190,660,206],[2040,1530,1070,670,116],[-1060,1760,1090,700,128],
    [-22200,6810,1950,1240,303],[-26050,8150,1760,1590,352],[-24830,9400,1050,940,257],
  ];
  const peakSectors = new Map();
  const peakSectorSize = 4100;
  for (const peak of peaks) {
    const [x, y, width, height] = peak;
    for (let row = Math.floor((y - height - 265) / peakSectorSize);
      row <= Math.floor((y + height + 265) / peakSectorSize); row++) {
      for (let col = Math.floor((x - width - 215) / peakSectorSize);
        col <= Math.floor((x + width + 215) / peakSectorSize); col++) {
        const key = row * 128 + col;
        if (!peakSectors.has(key)) peakSectors.set(key, []);
        peakSectors.get(key).push(peak);
      }
    }
  }
  const noPeaks = [];

  function hill(x, y, cx, cy, width, height) {
    const m = ((x - cx) / width) ** 2 + ((y - cy) / height) ** 2;
    return m < 1 ? (1 - m) ** 2 : 0;
  }

  function landform(x, y, workedRoad = false) {
    const low = noise(x + 340, y, 1970), fold = noise(x, y + 792, 585);
    const north = smooth((-y - 6400 + Math.sin(x / 2510) * 1310) / 8810);
    const desert = smooth((-x - 11000 + Math.sin(y / 1950) * 2400) / 6400);
    let height = 55 + low * 116 + (fold - .5) * 46 + north * (165 + low * 169);
    if (desert > 0) {
      // Dunes bend and bunch under a shifting wind. The leeward face is steeper.
      const line = x * .0062 + y * .0036 + noise(x + 850, y, 1280) * 4.8;
      const crest = .5 + .5 * Math.sin(line + .48 * Math.sin(line - .5));
      height += desert * (31 + (42 + 67 * low) *
        mix(crest ** 2, .5, workedRoad ? .81 : 0));
    }
    const axial = (fold - .5) * 430, cross = (low - .5) * 530;
    const sector = Math.floor(y / peakSectorSize) * 128 + Math.floor(x / peakSectorSize);
    for (const [px, py, rx, ry, peak] of peakSectors.get(sector) ?? noPeaks) {
      const rough = peak > 450 && !workedRoad;
      height += peak * hill(x + (rough ? axial : 0), y + (rough ? cross : 0), px, py, rx, ry);
    }
    height -= 940 * hill(x, y, 28030, 3220, 1440, 1490);
    height -= 285 * hill(x, y, 24530, 1600, 765, 881);
    height += 180 * hill(x, y, 6360, -9750, 4220, 3420);
    height += 125 * hill(x, y, 4890, 6280, 3400, 2150);
    height -= 45 * hill(x, y, 1450, 625, 2300, 670);
    return Math.max(21, height);
  }

  function terrace(height, interval, bedding) {
    const layer = (height + bedding) / interval;
    const floor = Math.floor(layer);
    return interval * (floor + smooth((layer - floor - .24) / .58) - layer);
  }

  function groundRelief(x, y, height) {
    const broken = noise(x - 470, y + 630, 360);
    const slate = Math.max(hill(x, y, 18200, 1300, 8120, 7020),
      hill(x, y, 16900, -7010, 6380, 5010));
    const high = smooth((height - 315) / 630);
    const stone = Math.max(high, slate);
    const lowRelief = (broken - .5) * 32 + (noise(x, y, 189) - .5) * 17;
    if (stone === 0) return lowRelief;
    const bedding = x * .072 - y * .043 + (broken - .5) * 36;
    const strata = terrace(height, 79, bedding);
    const ribs = 1 - Math.abs(2 * noise(x + y * .39, y - x * .33, 770) - 1);
    // Rock highlands have eroded ribs and layered strata. Soft soil keeps gentler folds.
    return lowRelief + stone * (strata * .58 + (ribs ** 2 - .39) * (64 + 42 * high));
  }

  const campLevels = camps.map(camp => camp.style === "port" ? 36 : landform(camp.x, camp.y));
  function waterBank(x, y, coast) {
    if (coast.distance < 0) {
      const depth = -coast.distance;
      const shelf = noise(x + 120, y - 510, 1720);
      const shoal = (noise(x, y, 380) - .5) * 18 * smooth(depth / 195);
      const channels = depth > 310 ? (noise(x + y * .47, y, 1070) - .5) * 81 * smooth((depth - 310) / 1050) : 0;
      return { edge: coast.distance,
        depth: Math.max(0, 92 * smooth(depth / (285 + shelf * 215)) + shoal + channels +
          450 * smooth((depth - 235 - 165 * shelf) / 1650) + 390 * smooth((depth - 1800) / 5300)) };
    }
    let channel = null;
    const flow = nearestRiver(x, y);
    if (flow && flow.edge < flow.line.bank) {
      channel = { edge: flow.edge, bank: flow.line.bank, gorge: flow.line.gorge,
        depth: flow.line.depth * smooth(-flow.edge / (flow.width * .80)) };
    }
    for (const [cx, cy, width, height, depth] of ponds) {
      if (Math.abs(x - cx) > width + 310 || Math.abs(y - cy) > height + 310) continue;
      const dx = (x - cx) / width, dy = (y - cy) / height;
      const angle = Math.atan2(dy, dx);
      const edge = (Math.hypot(dx, dy) - 1 - .11 * Math.cos(angle * 3 + cx)) * height;
      if (edge < 280 && (!channel || edge < channel.edge)) channel = { edge, bank: 280, depth: depth * smooth(-edge / 265) };
    }
    return channel;
  }

  function rawHeight(x, y) {
    const coast = shore(x, y);
    const bank = waterBank(x, y, coast);
    const road = nearestRoad(x, y);
    let ford = 0;
    if (bank?.gorge) {
      for (const [fx, fy, radius] of fords) ford = Math.max(ford, hill(x, y, fx, fy, radius, radius * 1.15));
    }
    if (bank && bank.edge <= 0) {
      const shallow = bank.gorge ? smooth(ford * 1.7) : coast.distance >= 0 && road ?
        1 - smooth((road.gap - 38) / (road.width + 58)) : 0;
      const bed = bank.depth * (1 + .10 * (noise(x, y, 333) - .5));
      return waterLevel - mix(bed, Math.min(18, bed), shallow);
    }
    const grade = road ? 1 - smooth((road.gap - road.width * .25) / (road.width + 160)) : 0;
    let land = landform(x, y);
    land += groundRelief(x, y, land) * (1 - grade * .94);
    if (grade > 0) land = mix(land, landform(road.x, road.y, true), grade * .84);
    if (bank && bank.edge < bank.bank) {
      const rise = bank.edge / bank.bank;
      land = mix(waterLevel + Math.min(bank.edge, 150) * .14, land, smooth(rise));
      if (bank.gorge) {
        const weathering = noise(x - y * .19, y, 725);
        const ridge = Math.sin(Math.PI * smooth(rise)) ** 1.35;
        const ledge = terrace(rise * 474, 91, 27 * weathering);
        const face = 320 + 335 * weathering + ledge * 2.35;
        land += ridge * face * (1 - Math.max(grade, smooth(ford * 1.3)));
      }
    }
    if (coast.distance < 660) {
      const shoreWidth = 250 + 385 * noise(x + 437, y, 2050);
      const shoreRise = smooth(coast.distance / shoreWidth);
      const rock = smooth((land - 235) / 285) * (1 - grade);
      const ledge = terrace(coast.distance * .43, 47, 19 * noise(x, y, 490));
      const beach = waterLevel + coast.distance * .084 + rock * ledge * smooth(coast.distance / 135);
      land = mix(beach, land, shoreRise);
    }
    const cave = caveAt(x, y);
    if (cave) {
      const valley = (1 - smooth((cave.spread - .61) / .86)) * (1 - cave.exposed);
      land = mix(land, cave.floor, valley);
    }
    for (let i = 0; i < camps.length; i++) {
      const camp = camps[i];
      const px = x - camp.x, py = y - camp.y;
      if (Math.abs(px) > 650 || Math.abs(py) > 570) continue;
      const terrace = 1 - smooth((Math.hypot(px / 650, py / 570) - .43) / .57);
      land = mix(land, campLevels[i], terrace);
      const workshopEdge = Math.max(Math.abs(x - camp.forge.x) - 90, Math.abs(y - camp.forge.y) - 78);
      if (workshopEdge < 45) land = mix(campLevels[i], land, smooth(workshopEdge / 45));
    }
    return land;
  }

  const heightTiles = new Map();
  function tileHeights(col, row) {
    const key = col + "," + row;
    if (heightTiles.has(key)) return heightTiles.get(key);
    const samples = new Float32Array((tilesPerSide + 1) ** 2);
    for (let j = 0; j <= tilesPerSide; j++) {
      for (let i = 0; i <= tilesPerSide; i++) {
        samples[j * (tilesPerSide + 1) + i] = rawHeight(col * tileSize + i * step, row * tileSize + j * step);
      }
    }
    if (heightTiles.size >= 160) heightTiles.delete(heightTiles.keys().next().value);
    heightTiles.set(key, samples);
    return samples;
  }

  function heightAt(x, y) {
    const col = Math.floor(x / tileSize), row = Math.floor(y / tileSize);
    const heights = tileHeights(col, row);
    const u = (x - col * tileSize) / step, v = (y - row * tileSize) / step;
    const i = Math.min(tilesPerSide - 1, Math.floor(u)), j = Math.min(tilesPerSide - 1, Math.floor(v));
    const fx = u - i, fy = v - j, stride = tilesPerSide + 1, index = j * stride + i;
    const east = heights[index + 1], south = heights[index + stride];
    // Use the same triangle diagonal as the streamed ground mesh.
    return fx + fy <= 1 ? heights[index] * (1 - fx - fy) + east * fx + south * fy :
      heights[index + stride + 1] * (fx + fy - 1) + east * (1 - fy) + south * (1 - fx);
  }

  function waterDepth(x, y) {
    return Math.max(0, waterLevel - heightAt(x, y));
  }

  function roadGap(x, y) { return nearestRoad(x, y)?.gap ?? Infinity; }
  function fieldShade(x, y) { return .89 + .21 * noise(x + 37, y, 320) + .10 * (noise(x, y, 123) - .5); }

  function makeSettlements() {
    const finishes = {
      frontier: [0xb6a179, 0x665039], capital: [0xbcb6a0, 0x465967], snow: [0xc7c7ba, 0x435568],
      mine: [0x857971, 0x594c42], sand: [0xc4a26b, 0x9c6948], port: [0xd0b68b, 0x3c5562], forge: [0x81756d, 0x6d4231],
    };
    const settlements = camps.map((camp, i) => {
      const walls = [], roofs = [], towers = [];
      const [wall, roof] = finishes[camp.style];
      let seed = 70 + i * 74;
      const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      const centerX = camp.x - 90, centerY = camp.y + 288;
      for (const side of [-1, 1]) {
        for (let row = 0; row < (camp.style === "capital" ? 3 : 2); row++) {
          for (let col = 0; col < 3; col++) {
          const x = centerX + side * (128 + col * 130), z = centerY + row * 145 + (random() - .5) * 20;
          const wide = 82 + random() * 20, depth = 62 + random() * 19;
          const height = 75 + random() * 26 + (camp.style === "capital" ? 16 : 0);
          if (roadGap(x, z) < 78 || waterDepth(x, z) > 1 ||
              (camp.style !== "port" && Math.hypot(x - centerX, z - centerY) > (camp.style === "capital" ? 396 : 346))) continue;
          walls.push([x, height * .42, z, wide, height, depth, wall]);
          if (camp.style !== "sand") roofs.push([x, height + 6, z, wide * 1.08, 26, depth * 1.08, roof, Math.PI / 4]);
          else walls.push([x, height * .96, z, wide * 1.06, 10, depth * 1.06, roof]);
          }
        }
      }
      const rings = camp.style === "capital" ? [235, 337, 468] : camp.style === "port" ? [] : [415];
      for (const r of rings) {
        for (let i = 0; i < 28; i++) {
          const a = i * tau / 28;
          const x = centerX + Math.cos(a) * r, z = centerY + Math.sin(a) * r;
          if ((Math.sin(a) < -.78 && Math.abs(Math.cos(a)) < .37) || roadGap(x, z) < 86 ||
              (Math.abs(x - camp.forge.x) < 115 && Math.abs(z - camp.forge.y) < 90)) continue;
          walls.push([x, 17, z, r * .251, 38, 18, wall, -a + Math.PI / 2]);
          if (i % 5 === 0) {
            towers.push([x, 35, z, 45, 74, 45, wall]);
            roofs.push([x, 86, z, 43, 25, 43, roof, Math.PI / 4]);
          }
        }
      }
      if (camp.style === "port") {
        towers.push([camp.x + 190, 67, camp.y + 262, 49, 139, 49, 0xcdc6a8]);
        towers.push([camp.x + 190, 143, camp.y + 262, 53, 19, 53, 0xa07040]);
        roofs.push([camp.x + 190, 161, camp.y + 262, 53, 25, 53, 0x524135]);
        for (let j = 0; j < 16; j++) {
          const z = camp.y + 355 + j * 16, x = camp.x - 235;
          walls.push([x, 14 - heightAt(x, z), z, 58, 9, 17, 0x7a6241]);
          if (j % 3 === 0) walls.push([x - 21, 4 - heightAt(x - 21, z), z, 8, 38, 8, 0x523d29]);
        }
      }
      if (camp.style === "mine" || camp.style === "forge") {
        for (const side of [-1, 1]) {
          const x = centerX + side * 278, z = centerY + 229;
          towers.push([x, 80, z, 37, 170, 37, 0x4d4642]);
          towers.push([x, 159, z, 45, 11, 45, 0x746255]);
        }
      }
      const { forge } = camp;
      const workshop = [...forge.walls, ...forge.furniture].map(([x, y, z, w, h, d]) =>
        [x * forge.facing + forge.x, y, z * forge.facing + forge.y, w, h, d]);
      return { walls, roofs, towers, camp, solidWalls: walls.concat(workshop), x: camp.x, z: camp.y };
    });
    for (const [x, z, angle] of [[13400, -3760, -1.27], [17000, -4210, -1.35], [16140, -5600, -1.03],
      [15580, -3860, .21], [6960, 6620, -.3], [6320, -9940, -.6]]) {
      const y = heightAt(x, z);
      const ruins = [[x, 123, z, 187, 23, 36, 0x746e68, angle, .03]];
      for (const side of [-1, 1]) {
        const px = x + Math.cos(angle) * side * 76, pz = z - Math.sin(angle) * side * 76;
        ruins.push([px, y - heightAt(px, pz) + 55, pz, 24, 116, 34, 0x80796e, angle]);
      }
      settlements.push({ walls: ruins, roofs: [], towers: [], x, z });
    }
    return settlements;
  }

  const settlements = makeSettlements();

  function workshopAt(x, y) {
    return camps.find(({ forge }) => Math.abs(x - forge.x) < 76 && Math.abs(y - forge.y) < 52);
  }

  function blocked(x, y, radius) {
    for (const site of settlements) {
      if (Math.abs(x - site.x) > 770 + radius || Math.abs(y - site.z) > 805 + radius) continue;
      for (const [cx, low, cy, width, height, depth, angle = 0] of site.solidWalls ?? site.walls) {
        if (low - height / 2 > 53 || low + height / 2 < 15 || Math.abs(cx - x) > width + radius ||
            Math.abs(cy - y) > width + depth + radius) continue;
        const dx = x - cx, dy = y - cy;
        const u = dx * Math.cos(angle) - dy * Math.sin(angle), v = dx * Math.sin(angle) + dy * Math.cos(angle);
        const ex = Math.max(Math.abs(u) - width / 2, 0), ey = Math.max(Math.abs(v) - depth / 2, 0);
        if (ex * ex + ey * ey < radius * radius) return true;
      }
      for (const [cx, , cy, width] of site.towers) {
        if (Math.hypot(x - cx, y - cy) < width / 2 + radius) return true;
      }
    }
    return false;
  }

  const hunts = {
    branch: [1440, 520, 2.25], ember: [-8150, 730, 0], scarlet: [19030, 2510, Math.PI],
    ironjaw: [15120, -4170, Math.PI], magragan: [27320, 4740, Math.PI], zegrado: [12370, 1580, -Math.PI / 2],
    alsgar: [-4390, -14430, .11],
    boar: [2030, 1230, Math.PI], wolf: [-3520, -1960, 0], bear: [4530, 4420, Math.PI],
    chameleon: [5620, 5410, Math.PI], scorpion: [-23170, 1770, 0], shark: [-24770, 7370, 0],
    armadillo: [16720, -6210, Math.PI], hyena: [-9400, 4120, 0],
    croc: [4710, 13170, Math.PI / 2], crab: [-2820, southernBank(-2820) - 275, -Math.PI / 2],
    frog: [6140, 13980, -1], salamander: [25160, 2170, Math.PI], beetle: [27520, 1590, Math.PI],
    sabertooth: [2310, -17250, Math.PI / 2], owl: [5510, -16460, Math.PI / 2],
  };

  const labels = landRegions.filter(zone => zone.id !== "plain").concat([
    { id: "plain", name: habitats.plain.name, x: -620, y: 2790 },
    { id: "gorge", name: habitats.gorge.name, x: 11120, y: 3170 },
    { id: "cave", name: habitats.cave.name, x: 15620, y: -4130 },
    { id: "coast", name: habitats.coast.name, x: -8080, y: 21100 },
    { id: "iceisle", name: habitats.iceisle.name, x: -5020, y: -27350 },
    { id: "eastisle", name: habitats.eastisle.name, x: 41750, y: -5120 },
    { id: "northsea", name: habitats.northsea.name, x: 19100, y: -27200 },
    { id: "westsea", name: habitats.westsea.name, x: -42400, y: -12600 },
    { id: "eastsea", name: habitats.eastsea.name, x: 42500, y: 15980 },
    { id: "southsea", name: habitats.southsea.name, x: -1280, y: 28300 },
  ]);

  return { bounds, habitats, camps, hunts, labels, roads, tunnels, tileSize, tilesPerSide, step, waterLevel,
    regionAt, rawHeight, heightAt, tileHeights, waterDepth, nearestRoad, roadGap, nearestRiver, ceilingAt, fieldShade,
    lavaHeat, settlements, blocked, workshopAt };
})();
