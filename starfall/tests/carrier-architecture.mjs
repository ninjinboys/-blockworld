import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/carrier-architecture.json',import.meta.url),'utf8'));
const catalog=JSON.parse(await readFile(new URL('../design/carrier-plan.json',import.meta.url),'utf8'));
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const contact=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])>=Math.max(a[0],b[0])&&Math.min(a[1]+a[3],b[1]+b[3])>=Math.max(a[1],b[1]);
assert.equal(p.version,5);
assert.deepEqual(p.rooms.map(r=>r.id).sort(),catalog.sections.flatMap(s=>s.roomTypes.map(t=>t.id)).sort());
assert.equal(p.additionalHangars.length+1,6);
const spaces=[...p.rooms,...p.docks,...p.gates,...p.additionalHangars];
for(const a of [...spaces,...p.passages]){
 const [x,z,w,d]=a.rect;assert([x,z,w,d].every(Number.isFinite)&&w>0&&d>0);
 assert(x>=0&&z>=0&&x+w<=2400&&z+d<=1600,`bounds ${a.id}`);
 // The chamfered hull, not just its bounding rectangle.
 for(const [px,pz] of [[x,z],[x+w,z],[x,z+d],[x+w,z+d]]) assert(px+pz>=300&&px-pz<=2100&&pz-px<=1300&&px+pz<=3700,`hull ${a.id}`);
}
for(let i=0;i<spaces.length;i++)for(const b of spaces.slice(i+1))assert(spaces[i].deck!==b.deck||!overlap(spaces[i].rect,b.rect),`spaces overlap ${spaces[i].id} ${b.id}`);
for(const r of spaces)for(const h of p.passages)assert(r.deck!==h.deck||!overlap(r.rect,h.rect),`passage cuts ${r.id}`);
for(const d of p.departments){
 const halls=p.passages.filter(h=>h.department===d.id),seen=new Set([0]);
 for(let again=true;again;){again=false;for(let i=0;i<halls.length;i++)if(!seen.has(i)&&[...seen].some(j=>contact(halls[i].rect,halls[j].rect))){seen.add(i);again=true;}}
 assert.equal(seen.size,halls.length,`local passage disconnected ${d.id}`);
}
// Corridors are conceptual clear strips, not a claim of completed door/elevator routes.
for(const route of p.routes)for(let i=1;i<route.points.length;i++){
 const a=route.points[i-1],b=route.points[i],w=route.width;
 assert(a[0]===b[0]||a[1]===b[1]);
 const rect=a[0]===b[0]?[a[0]-w/2,Math.min(a[1],b[1]),w,Math.abs(a[1]-b[1])]:[Math.min(a[0],b[0]),a[1]-w/2,Math.abs(a[0]-b[0]),w];
 for(const r of spaces)assert(route.deck!==r.deck||!overlap(rect,r.rect),`route ${route.id} crosses ${r.id}`);
}
// A restored grid would retain IDs but lose distinct dimensions and internal shapes.
assert(new Set(p.rooms.map(r=>r.rect.slice(2).join(','))).size>65);
const room=id=>p.rooms.find(r=>r.id===id);
assert(room('T03-01').rect[2]*room('T03-01').rect[3]>room('T03-04').rect[2]*room('T03-04').rect[3]*8);
assert(room('T07-01').deck===room('T02-08').deck);
assert(room('T05-01').rect[0]>1800);
assert(room('T08-01').deck!==room('T03-01').deck);
for(const c of p.cores)assert.deepEqual(c.decks,Object.keys(p.levels));
console.log('PASS: 96 type IDs; six fighter hangars; hull bounds; no room/clear-route overlaps; 12 connected local passage networks; varied functional dimensions. Base geometry only; access checks follow.');
// Verify actual shared-wall personnel openings and the horizontal network on every deck.
const interior=[...p.rooms,...p.additionalHangars];
const floorById=new Map(p.walkFloors.map(f=>[f.id,f]));
const inside=(r,x,z)=>x>=r[0]&&x<=r[0]+r[2]&&z>=r[1]&&z<=r[1]+r[3];
for(const f of p.walkFloors)for(const r of spaces)assert(f.deck!==r.deck||!overlap(f.rect,r.rect),`new floor cuts ${r.id}: ${f.id}`);
for(const r of interior){
 const ds=p.portals.filter(d=>d.room===r.id);assert(ds.length,`missing door ${r.id}`);
 for(const d of ds){
  const f=floorById.get(d.floor);assert(f&&f.deck===r.deck);
  assert(d.width>=2.4);const axis=d.axis,other=1-axis;
  assert([r.rect[axis],r.rect[axis]+r.rect[axis+2]].includes(d.point[axis]));
  for(const offset of [-d.width/2,d.width/2]){const point=[...d.point];point[other]+=offset;assert(inside(r.rect,...point)&&inside(f.rect,...point),`invalid opening ${d.id}`);}
  // Sample a 0.6m-diameter person crossing the seam at normal incidence.
  const sign=d.point[axis]===r.rect[axis]?-1:1;
  for(let step=-10;step<=10;step++){
   const centre=[...d.point];centre[axis]+=step*.1*sign;
   for(let n=0;n<16;n++){const x=centre[0]+.3*Math.cos(n*Math.PI/8),z=centre[1]+.3*Math.sin(n*Math.PI/8);assert(inside(r.rect,x,z)||inside(f.rect,x,z),`door clearance ${d.id}`);}
  }
 }
}
// A corner-only contact must not make two corridors appear reachable.
const joins=(a,b)=>{const x=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),z=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);return (x>=.6&&z>=0)||(z>=.6&&x>=0);};
for(const deck of Object.keys(p.levels)){
 const fs=p.walkFloors.filter(f=>f.deck===deck);
 const seen=new Set([0]);
 for(let changed=true;changed;){changed=false;for(let i=0;i<fs.length;i++)if(!seen.has(i)&&[...seen].some(j=>joins(fs[i].rect,fs[j].rect))){seen.add(i);changed=true;}}
 // Rescue bay's dedicated intake meets the main network through the treatment room's two doors.
 const doors=p.portals.filter(d=>d.deck===deck);let changed=true;
 while(changed){changed=false;
  for(const r of interior.filter(r=>r.deck===deck)){
   const links=doors.filter(d=>d.room===r.id).map(d=>fs.findIndex(f=>f.id===d.floor));
   if(links.some(i=>seen.has(i)))for(const i of links)if(!seen.has(i)){seen.add(i);changed=true;}
  }
  for(let i=0;i<fs.length;i++)if(!seen.has(i)&&[...seen].some(j=>joins(fs[i].rect,fs[j].rect))){seen.add(i);changed=true;}
 }
 assert.equal(seen.size,fs.length,`${deck} disconnected: ${fs.filter((f,i)=>!seen.has(i)).map(f=>f.id)}`);
 for(const c of p.cores){const [x,z]=c.point;assert(fs.some(f=>inside(f.rect,x,z)),`landing ${deck}/${c.id}`);for(const r of spaces.filter(r=>r.deck===deck))assert(!overlap([x-6,z-6,12,12],r.rect),`lift inside ${r.id}`);}
}
assert.equal(p.portals.filter(d=>d.room==='T07-01').length,2);
console.log(`PASS: ${interior.length} spaces / ${p.portals.length} personnel doors, 0.6m clearance at openings, all four horizontal floor networks and 12 lift landings. Vertical travel and runtime remain unverified.`);
