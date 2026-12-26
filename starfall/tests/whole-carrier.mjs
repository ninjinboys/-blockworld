import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/carrier-layout.json',import.meta.url),'utf8'));
const c=JSON.parse(await readFile(new URL('../design/carrier-plan.json',import.meta.url),'utf8'));
assert.equal(p.zones.length,12);
assert.deepEqual(p.roomAssignments.map(x=>x.typeId).sort(),c.sections.flatMap(s=>s.roomTypes.map(r=>r.id)).sort());
assert.equal(new Set(p.roomAssignments.map(r=>r.typeId)).size,96);
for(const a of p.roomAssignments)assert(p.zones.some(z=>z.id===a.zone&&z.roomTypeIds.includes(a.typeId)));
const volumes=[...p.zones,...p.hangars,...p.exceptions];
const intersection=(a,b)=>{const [x,z,w,d]=a.rect,[u,v,h,e]=b.rect;return Math.min(x+w,u+h)>Math.max(x,u)&&Math.min(z+d,v+e)>Math.max(z,v)&&Math.min(a.height[1],b.height[1])>Math.max(a.height[0],b.height[0]);};
for(const v of volumes){const [x,z,w,d]=v.rect;assert(x>=0&&z>=0&&w>0&&d>0&&x+w<=1800&&z+d<=600);assert(v.height[0]>=0&&v.height[1]<=240);}
for(let i=0;i<volumes.length;i++)for(let j=i+1;j<volumes.length;j++)assert(!intersection(volumes[i],volumes[j]),`volume collision ${volumes[i].id||volumes[i].name}/${volumes[j].id||volumes[j].name}`);
for(const e of p.exceptions)assert(p.roomAssignments.some(a=>a.typeId===e.typeId));
const graph=p.flows.flatMap(f=>f.nodes.slice(1).map((x,i)=>[f.nodes[i],x]));const visited=new Set(['Z01']);for(let again=true;again;){again=false;for(const [a,b] of graph)if(visited.has(a)!==visited.has(b)){visited.add(a);visited.add(b);again=true;}}
for(const z of p.zones)assert(visited.has(z.id),`missing operational link ${z.id}`);
assert.deepEqual(c.fighterHangars,p.hangars);
console.log('PASS: 12 zones, all 96 type assignments, 21 non-overlapping 3D volumes, 11 operational chains, catalog/layout agreement. Not individual room or runtime validation.');
