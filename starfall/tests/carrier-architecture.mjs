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
console.log('PASS: 96 type IDs; six fighter hangars; hull bounds; no room/clear-route overlaps; 12 connected local passage networks; varied functional dimensions. Doors, lift connections, runtime and capacity NOT validated.');
