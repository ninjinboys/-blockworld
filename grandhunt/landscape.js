// A single sampled heightfield drives both the visible ground and contacts.
const mix = (a, b, t) => a + (b-a)*t;
const clamp = (x, a, b) => Math.max(a,Math.min(b,x));
const ease = (x) => { const t=clamp(x,0,1); return t*t*(3-2*t); };

function hash(x, z) {
  let n = Math.imul(x ^ 18331, 374761393) + Math.imul(z ^ 9051, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function hills(x,z, period) {
  const u=x/period,v=z/period;
  const i=Math.floor(u),j=Math.floor(v),fx=ease(u-i),fz=ease(v-j);
  return mix(mix(hash(i,j),hash(i+1,j),fx),mix(hash(i,j+1),hash(i+1,j+1),fx),fz);
}

export function terrainShade(x, z) {
  return 0.89 + 0.19 * hills(x, z, 290) + 0.08 * (hills(x + 21, z - 14, 99) - 0.5);
}

function hill(x, z, centerX, centerZ, width, depth) {
  return Math.exp(-(((x - centerX) / width) ** 2 + ((z - centerZ) / depth) ** 2));
}

function landform(x, z) {
  const warp = 2 * hills(x + 621, z - 794, 1250) - 1;
  const folds = 2 * hills(x - 490, z + 818, 550) - 1;
  const meadow = 48 + 48 * hills(x + 208, z, 1160) + 23 * folds;

  // Low hills border the meadow and leave an open valley through the center.
  const westBank = 147 * hill(x, z, -410, -210, 930, 590);
  const forestRise = 173 * hill(x, z, 1580, 1105, 780, 470) +
    120 * hill(x, z, 2310, -45, 910, 510);
  const meadowValley = 28 * hill(x, z, 880, 545, 1250, 365);
  const northernFace = -1520 + 270 * Math.sin((x - 970) / 1080) + warp * 240;
  const northernShelf = ease((northernFace - z) / 1070) * (274 + 104 * hills(x, z, 1670));
  const northernPass = 130 * hill(x, z, 530, -1840, 490, 1020);

  // Parallel ridges flank the lake basin and open into the eastern lowlands.
  const eastRidge = 308 * hill(x, z, 4780 + 380 * Math.sin(z / 1180) + warp * 255, 1280, 770, 2160);
  const slateRidges = 194 * hill(x, z, 8040 + warp * 710, 45, 1230, 1960) +
    222 * hill(x, z, 10520 + warp * 740, 3780, 1710, 1450);
  const southernShoulder = 225 * ease((z - 3900 + warp * 520) / 1700) * (0.7 + 0.56 * hills(x, z, 1290));
  return meadow + westBank + forestRise - meadowValley + northernShelf - northernPass *
    ease((northernFace - z + 400) / 950) + eastRidge + slateRidges + southernShoulder;
}

export function createHeightfield(world, bounds, lake, lakeRadius, nearestTrail, camp) {
  const { minX, minY, width, height } = bounds;
  const cols = Math.ceil(width / 51), rows = Math.ceil(height / 51);
  const dx = width / cols, dz = height / rows;
  const samples = new Float32Array((cols + 1) * (rows + 1));
  const campHeight = landform(camp.x, camp.y);
  const source = (x, z) => {
    const { center, gap } = nearestTrail(x, z);
    const grade = 1 - ease(gap / 145);
    const base = landform(x, z);
    const trailBed = grade > 0 ? mix(base, landform(x, center), grade * 0.63) : base;
    const micro = (hills(x, z, 163) - 0.5) * 17 * (1 - 0.89 * grade);
    const campDistance = Math.hypot((x - camp.x) / 253, (z - camp.y) / 173);
    const land = mix(campHeight, trailBed + micro, ease((campDistance - 0.29) / 0.83));

    const nx = (x - lake.x) / lake.width, nz = (z - lake.y) / lake.height;
    const angle = Math.atan2(nz, nx);
    const bank = Math.hypot(nx, nz) - lakeRadius(angle);
    const shoreWidth = 1 / Math.hypot(Math.cos(angle) / lake.width, Math.sin(angle) / lake.height);
    const bankDistance = bank * shoreWidth;
    const coast = bankDistance < 0
      ? mix(0.7, -28, ease(-bankDistance / 210))
      : mix(0.7 + Math.min(bankDistance, 68) * 0.07, land, ease(bankDistance / 385));
    const beyond = Math.hypot(Math.max(world.minX - x, x - world.maxX, 0),
      Math.max(world.minY - z, z - world.maxY, 0));
    const skyline = 230 + 550 * hills(x + 628, z, 1590) + 170 * hills(x, z, 760);
    return mix(coast, skyline, ease((beyond - 260) / 2100));
  };
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=cols;i++) samples[j*(cols+1)+i]=source(minX+i*dx,minY+j*dz);
  }
  const rowWidth=cols+1;
  function at(x,z) {
    const u=clamp((x-minX)/dx,0,cols),v=clamp((z-minY)/dz,0,rows);
    const col=Math.min(Math.floor(u),cols-1),row=Math.min(Math.floor(v),rows-1);
    const i=row*rowWidth+col, fx=u-col, fz=v-row;
    const tr=samples[i+1],bl=samples[i+rowWidth];
    return fx+fz<=1
      ? samples[i]*(1-fx-fz)+tr*fx+bl*fz
      : samples[i+rowWidth+1]*(fx+fz-1)+tr*(1-fz)+bl*(1-fx);
  }
  return { cols, rows, samples, at };
}
