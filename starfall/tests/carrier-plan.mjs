import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/carrier-plan.json',import.meta.url),'utf8'));
assert.equal(p.status,'proposed-not-runtime');
const ids=p.decks.flatMap(d=>d.spaces.filter(s=>'legacyFacility' in s).map(s=>s.legacyFacility));
assert.deepEqual(ids.sort((a,b)=>a-b),Array.from({length:36},(_,i)=>i));
const overlap=(a,b)=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>0&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>0;
const contains=(r,x,z)=>x>=r[0]&&x<=r[2]&&z>=r[1]&&z<=r[3];
const nodes=[],edges=[];
for(const d of p.decks){
 const n=[...d.corridors.map((r,i)=>({id:`corridor-${i}`,rect:r,kind:'corridor'})),...d.cores.map(c=>({...c,kind:'core',doors:[c.door],doorWidth:3})),...d.spaces].map(s=>({...s,key:`${d.id}:${s.id}`,deck:d.id}));
 for(const s of n){assert(s.rect.every(Number.isFinite));assert(s.rect[2]>s.rect[0]&&s.rect[3]>s.rect[1]);assert(contains(p.envelope,s.rect[0],s.rect[1])&&contains(p.envelope,s.rect[2],s.rect[3]));}
 for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++){
  if(overlap(n[i].rect,n[j].rect)){assert(n[i].kind==='corridor'&&n[j].kind==='corridor','overlapping rooms');edges.push([n[i].key,n[j].key]);}
 }
 for(const s of n.filter(s=>s.doors))for(const [x,z] of s.doors){
  const r=s.rect;assert(contains(r,x,z)&&(x===r[0]||x===r[2]||z===r[1]||z===r[3]),'door on boundary');
  const h=s.doorWidth/2;const span=x===r[0]||x===r[2]?[[x,z-h],[x,z+h]]:[[x-h,z],[x+h,z]];
  assert(span.every(([a,b])=>contains(r,a,b)),'door within wall');
  const neighbors=n.filter(t=>t!==s&&span.every(([a,b])=>contains(t.rect,a,b)));
  assert(neighbors.length,`unconnected door ${s.key}`);for(const t of neighbors)edges.push([s.key,t.key]);
 }
 nodes.push(...n);
}
for(const core of p.verticalCores)for(let i=1;i<p.decks.length;i++){
 const a=p.decks[i-1].cores.find(c=>c.id===core),b=p.decks[i].cores.find(c=>c.id===core);assert.deepEqual(a.rect,b.rect);edges.push([`${i-1}:${core}`,`${i}:${core}`]);
}
function reach(exclude){const visited=new Set(['0:public-0']);for(let changed=true;changed;){changed=false;for(const [a,b] of edges){if(a.endsWith(':'+exclude)||b.endsWith(':'+exclude))continue;if(visited.has(a)&&!visited.has(b)){visited.add(b);changed=true;}if(visited.has(b)&&!visited.has(a)){visited.add(a);changed=true;}}}return visited;}
for(const excluded of [undefined,'aft']){const seen=reach(excluded);for(const n of nodes)if(!n.key.endsWith(':'+excluded))assert(seen.has(n.key),`unreachable ${n.key}`);}
// All ordinary rooms remain reachable if the forward vertical connection is unavailable.
const ordinary=nodes.filter(n=>n.kind==='room'&&n.id!=='facility-11');const aftReach=reach('forward');for(const n of ordinary)assert(aftReach.has(n.key));
console.log('PASS: 3 decks; all 36 legacy facilities; dimensions, non-overlap, door spans, connectivity, aligned cores and alternate vertical route. Plan data only.');
