// Continuous route evidence for concept 06; old layout 05 is not used. Does not launch a browser or alter saves.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {walkable,move} from '../design/carrier-navigation.mjs';
import {threeLayerView} from '../design/three-layer-view.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url),'utf8'));
const inside=(r,p)=>p.x>=r[0]&&p.x<=r[0]+r[2]&&p.z>=r[1]&&p.z<=r[1]+r[3];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const presentation=threeLayerView(plan),original=JSON.stringify(plan);
let tested=0,totalDistance=0;
for(const deck of Object.keys(presentation.levels)){
 const g=presentation.geometries[deck],nodes=[],lookup=new Map(),edges=[];
 const node=(x,z)=>{if(!walkable(g,x,z))return -1;const key=`${x.toFixed(8)},${z.toFixed(8)}`;if(lookup.has(key))return lookup.get(key);const i=nodes.length;nodes.push({x,z});lookup.set(key,i);edges.push(new Set());return i;};
 const floors=plan.circulation.nodes.filter(f=>f.deck===deck&&f.kind==='passage');
 const centres=floors.map(f=>node(f.rect[0]+f.rect[2]/2,f.rect[1]+f.rect[3]/2));
 const start=node(g.spawn.x,g.spawn.z);assert(start>=0);
 const goals=g.rooms.map(r=>({id:r.id,node:node(r.rect[0]+r.rect[2]/2,r.rect[1]+r.rect[3]/2)}));
 for(const core of presentation.cores.filter(c=>c.decks.includes(deck)))goals.push({id:core.id,node:node(...core.point)});
 // Junctions come from actual floor overlap; corner-only contact is excluded.
 for(let i=0;i<floors.length;i++)for(let j=i+1;j<floors.length;j++){
  const a=floors[i].rect,b=floors[j].rect,x=Math.max(a[0],b[0]),z=Math.max(a[1],b[1]);
  const w=Math.min(a[0]+a[2],b[0]+b[2])-x,d=Math.min(a[1]+a[3],b[1]+b[3])-z;
  if(w>=0&&d>=0&&(w>=.6||d>=.6))node(x+w/2,z+d/2);
 }
 const clear=(a,b)=>{
  const forward=move(g,a,b.x-a.x,b.z-a.z);if(distance(forward,b)>1e-6)return false;
  const back=move(g,b,a.x-b.x,a.z-b.z);return distance(back,a)<1e-6;
 };
 const link=(a,b)=>{edges[a].add(b);edges[b].add(a);};
 const connect=(a,b)=>{
  if(a<0||b<0||a===b||edges[a].has(b))return;
  if(clear(nodes[a],nodes[b])){link(a,b);return;}
  // A corridor corner needs a turn, not a diagonal shortcut through its wall.
  for(const bend of [{x:nodes[a].x,z:nodes[b].z},{x:nodes[b].x,z:nodes[a].z}]){
   if(walkable(g,bend.x,bend.z)&&clear(nodes[a],bend)&&clear(bend,nodes[b])){
    const c=node(bend.x,bend.z);link(a,c);link(c,b);return;
   }
  }
 };
 // Cross each actual opening, then connect its inside endpoint to the room centre.
 for(const door of presentation.portals.filter(d=>d.deck===deck)){
  const r=g.rooms.find(r=>r.id===door.room),axis=door.axis,sign=door.point[axis]===r.rect[axis]?-1:1;
  const outer=[...door.point],inner=[...door.point];outer[axis]+=sign;inner[axis]-=sign;
  const out=node(...outer),into=node(...inner);assert(out>=0&&into>=0,`door endpoints ${door.id}`);
  connect(out,into);connect(into,goals.find(q=>q.id===r.id).node);
 }
 const junctionCount=nodes.length;
 for(let i=0;i<floors.length;i++)for(let j=0;j<junctionCount;j++)if(inside(floors[i].rect,nodes[j]))connect(centres[i],j);
 const previous=new Map([[start,null]]),queue=[start];
 for(let i=0;i<queue.length;i++)for(const n of edges[queue[i]])if(!previous.has(n)){previous.set(n,queue[i]);queue.push(n);}
 const missing=goals.filter(q=>q.node<0||!previous.has(q.node));
 assert.equal(missing.length,0,`${deck}: no verified continuous route to ${missing.map(q=>q.id).join(', ')}`);
 // Replay from spawn without teleporting between legs. Also walk the same route back.
 for(const goal of goals){
  const route=[];for(let n=goal.node;n!==null;n=previous.get(n))route.push(n);route.reverse();
  let pos={...g.spawn};
  for(const n of [...route.slice(1),...route.slice(0,-1).reverse()]){
   const target=nodes[n],before={...pos};pos=move(g,pos,target.x-pos.x,target.z-pos.z);
   assert(distance(pos,target)<1e-6,`${deck}/${goal.id} stopped before waypoint ${n}`);
   assert(walkable(g,pos.x,pos.z));totalDistance+=distance(before,pos);
  }
  assert(distance(pos,g.spawn)<1e-6);tested++;
 }
 console.log(`PASS ${deck}: ${goals.length} room centres / boarding pads reached from the configured passage start and returned with the movement kernel.`);
}
assert.equal(tested,30);
assert.equal(JSON.stringify(plan),original);
console.log(`PASS ${tested} round trips; ${Math.round(totalDistance)} simulated metres. No timing/play-duration, rendering, furniture or vertical travel claims.`);
