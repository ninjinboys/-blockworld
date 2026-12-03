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

export function terrainShade(x,z) {
  return 0.91 + 0.17*hills(x,z,240) + 0.075*(hills(x+21,z-14,94)-0.5);
}

export function createHeightfield(world, bounds, lake, lakeRadius, trailGap) {
  const { minX,minY,width,height } = bounds;
  const cols=Math.ceil(width/76), rows=Math.ceil(height/76);
  const dx=width/cols,dz=height/rows;
  const samples=new Float32Array((cols+1)*(rows+1));
  const source = (x,z) => {
    const broad = hills(x,z,1030);
    const hollow = hills(x+390,z-740,440);
    const grading = 0.42+0.58*ease((trailGap(x,z)-22)/72);
    const ridge = ease((-z-390)/2440)*(45+41*hills(x,z,1500)) +
      ease((x-4570)/3170)*(28+43*hollow);
    const land = 12+67*broad+ridge+(28*(hollow-0.49)+12*(hills(x,z,194)-0.5))*grading;
    const nx=(x-lake.x)/lake.width,nz=(z-lake.y)/lake.height;
    const shoreline = Math.hypot(nx,nz)/lakeRadius(Math.atan2(nz,nx));
    const basin = shoreline < 1 ? mix(-21,0.05,ease(shoreline)) : mix(0.05,land,ease((shoreline-1)/0.84));
    const beyond = Math.hypot(Math.max(world.minX-x,x-world.maxX,0),Math.max(world.minY-z,z-world.maxY,0));
    const mountain = 110+630*hills(x+628,z,930)+140*hills(x,z,382);
    return mix(basin,mountain,ease((beyond-160)/1830));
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
