import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/carrier-layout.json',import.meta.url),'utf8'));
const c=JSON.parse(await readFile(new URL('../design/carrier-plan.json',import.meta.url),'utf8'));
assert.equal(p.version,4);assert.equal(p.ship.beam,1600);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const contains=(r,pt)=>pt[0]>=r[0]&&pt[0]<=r[0]+r[2]&&pt[1]>=r[1]&&pt[1]<=r[1]+r[3];
const contact=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])>=Math.max(a[0],b[0])&&Math.min(a[1]+a[3],b[1]+b[3])>=Math.max(a[1],b[1]);
for(const d of p.docks){
 const v=d.vessel;assert.equal(v.length,800);assert.equal(v.beam,240);
 assert(contains(d.rect,[v.rect[0],v.rect[1]])&&contains(d.rect,[v.rect[0]+v.rect[2],v.rect[1]+v.rect[3]]));
 assert.equal(v.rect[0]-d.rect[0],d.clearance.fore);assert.equal(d.rect[0]+d.rect[2]-v.rect[0]-v.rect[2],d.clearance.aft);
 assert.equal(v.rect[1]-d.rect[1],d.clearance.port);assert.equal(d.rect[1]+d.rect[3]-v.rect[1]-v.rect[3],d.clearance.starboard);
 assert(d.gate.rect[3]>=v.beam+60);assert(d.gate.height[1]-d.gate.height[0]>=v.height+80);
 assert.equal(d.gate.rect[0],0);assert.equal(d.gate.rect[0]+d.gate.rect[2],d.rect[0]);
 assert(v.vertical[0]>=d.height[0]&&v.vertical[1]<=d.height[1]);
}
const volumes=[...p.rooms,...p.docks,...p.fighterHangars,...p.plants,...p.dockSupportRooms];
for(const v of volumes){const [x,z,w,d]=v.rect;assert(x>=0&&z>=0&&x+w<=2400&&z+d<=1600);assert(v.height[0]>=0&&v.height[1]<=650);}
for(let i=0;i<volumes.length;i++)for(let j=i+1;j<volumes.length;j++)assert(!overlap(volumes[i].rect,volumes[j].rect)||Math.min(volumes[i].height[1],volumes[j].height[1])<=Math.max(volumes[i].height[0],volumes[j].height[0]),`volume collision ${volumes[i].id} ${volumes[j].id}`);
for(const r of p.rooms)for(const c of p.corridors)assert(!overlap(r.rect,c.rect),`passage through room ${r.id}`);
for(const d of p.doors){const r=p.rooms.find(r=>r.id===d.room),hall=p.corridors.find(c=>c.id===d.corridor);assert(r&&hall);assert([r.rect[0],r.rect[0]+r.rect[2]].includes(d.point[0]));for(const dz of [-d.width/2,d.width/2]){assert(contains(r.rect,[d.point[0],d.point[1]+dz]));assert(contains(hall.rect,[d.point[0],d.point[1]+dz]));}}
const visited=new Set([0]);for(let changed=true;changed;){changed=false;for(let i=0;i<p.corridors.length;i++)if(!visited.has(i)&&[...visited].some(j=>contact(p.corridors[i].rect,p.corridors[j].rect))){visited.add(i);changed=true;}}
assert.equal(visited.size,p.corridors.length);assert.equal(p.doors.length,p.rooms.length);
const allIds=new Set(volumes.map(v=>v.id));assert.equal(p.roomAssignments.length,96);assert.equal(new Set(p.roomAssignments.map(r=>r.typeId)).size,96);
for(const a of p.roomAssignments)assert(allIds.has(a.spaceId));
assert.deepEqual(p.roomAssignments.map(a=>a.typeId).sort(),c.sections.flatMap(s=>s.roomTypes.map(r=>r.id)).sort());
const crossed=p.rooms.filter(r=>r.rect[0]<430&&430<r.rect[0]+r.rect[2]);assert.equal(crossed.length,29);
// New plan must actually reject the former two-room cross section.
assert(crossed.length>2);assert.equal(p.modules.length,48);assert.equal(p.rooms.length,762);
console.log('PASS v4: 2 capital ships and approach clearance; 762 rooms; all 96 types; connected corridor/door network; 29 rooms across A–A; disjoint 3D volumes. Plan only.');
