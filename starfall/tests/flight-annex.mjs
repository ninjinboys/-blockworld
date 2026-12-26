import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/flight-annex.json',import.meta.url),'utf8'));
const inside=([a,b,c,d],[x,z])=>x>=a&&x<=c&&z>=b&&z<=d;
const overlap=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
for(let i=0;i<p.rooms.length;i++){
 const r=p.rooms[i];for(const c of p.corridors)assert(!overlap(r.rect,c),`corridor crosses ${r.id}`);
 for(let j=i+1;j<p.rooms.length;j++)assert(!overlap(r.rect,p.rooms[j].rect));
 for(const d of r.doors){const b=r.rect;assert(inside(b,d));assert(d[0]===b[0]||d[0]===b[2]||d[1]===b[1]||d[1]===b[3]);assert(p.corridors.some(c=>inside(c,d)),`door ${r.id} disconnected`);}
}
// Corridor connectivity and door reachability, independent of room order.
const reached=new Set([0]);for(let changed=true;changed;){changed=false;for(let i=0;i<p.corridors.length;i++)if(!reached.has(i)&&[...reached].some(j=>{const a=p.corridors[i],b=p.corridors[j];return Math.min(a[2],b[2])>=Math.max(a[0],b[0])&&Math.min(a[3],b[3])>=Math.max(a[1],b[1]);})){reached.add(i);changed=true;}}
assert.equal(reached.size,p.corridors.length);
const floor=[...p.corridors,...p.rooms.map(r=>r.rect)];
for(const route of [p.route,p.returnRoute])for(let i=1;i<route.length;i++){
 const a=route[i-1],b=route[i];const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*10);
 for(let j=0;j<=n;j++){const point=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n];assert(floor.some(r=>inside(r,point)),'route leaves floor');}
 // At each room wall crossed by the segment, require an actual doorway.
 for(const room of p.rooms){const [l,t,r,bottom]=room.rect;
  for(const [axis,v,lo,hi] of [[0,l,t,bottom],[0,r,t,bottom],[1,t,l,r],[1,bottom,l,r]]){
   const delta=b[axis]-a[axis];if(!delta)continue;const f=(v-a[axis])/delta;if(f<=0||f>=1)continue;
   const q=a[1-axis]+(b[1-axis]-a[1-axis])*f;if(q<=lo||q>=hi)continue;
   assert(room.doors.some(d=>d[axis]===v&&Math.abs(d[1-axis]-q)<=room.doorWidth/2),`route crosses closed wall ${room.id}`);
  }
 }
}
assert.equal(p.rooms.length,13);
assert(!p.corridors.some(r=>(r[2]-r[0])>12&&(r[3]-r[1])>12),'no plaza-sized circulation');
console.log('PASS: 13 rooms, no room/corridor overlap, connected circulation, real door crossings for departure and return routes. Furniture/3D unverified.');
