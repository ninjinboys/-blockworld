import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {architectureGeometry,walkable,move,locateRoom,destinationInfo} from '../design/carrier-navigation.mjs';
const p=JSON.parse(await readFile(new URL('../design/carrier-architecture.json',import.meta.url),'utf8'));
let count=0;
for(const deck of Object.keys(p.levels)){
 const g=architectureGeometry(p,deck);assert(walkable(g,g.spawn.x,g.spawn.z));
 assert(g.rooms.every(r=>r.deck===deck));assert.equal(g.elevation,p.levels[deck]);
 for(const d of p.portals.filter(q=>q.deck===deck)){
  const r=g.rooms.find(q=>q.id===d.room),axis=d.axis,sign=d.point[axis]===r.rect[axis]?-1:1;
  const start=[...d.point];start[axis]+=sign;const delta=[0,0];delta[axis]=-2*sign;
  const from={x:start[0],z:start[1]},to=move(g,from,...delta);
  assert(Math.abs(to.x-(from.x+delta[0]))<1e-7&&Math.abs(to.z-(from.z+delta[1]))<1e-7,`blocked door ${d.id}`);
  // Same crossing beside the opening must stop at its actual generated wall.
  start[1-axis]+=d.width/2+1;const wall=move(g,{x:start[0],z:start[1]},...delta);
  assert(Math.abs((axis===0?wall.x:wall.z)-start[axis])<1,`wall leaked ${d.id}`);
  count++;
 }
 for(const c of p.cores)assert(walkable(g,...c.point),`landing ${deck}/${c.id}`);
 const original={...g.spawn};assert.deepEqual(move(g,original,Infinity,0),original);assert.deepEqual(move(g,original,NaN,0),original);assert.deepEqual(move(g,original,1e9,0),original);
 assert(!walkable(g,0,0));assert(!walkable(g,NaN,0));assert(!walkable(g,300,800,Infinity));
 // Overviews include the dock floors; walking must not silently treat them as navigable.
 if(deck==='dock')assert(!walkable(g,1000,500));
}
assert.throws(()=>architectureGeometry(p,'unknown'));
console.log(`PASS: ${count} current-plan door crossings and adjacent solid walls; four isolated decks, 12 landings, excluded dock voids and bounded invalid movement. Offline movement, not browser play.`);
// Five isolated support samples miss a concave corner and a gap between samples.
const corner={floor:[[-2,-2,2,4],[-2,-2,4,2]],walls:[]};
assert(!walkable(corner,-.2,-.2),'body overhangs concave floor corner');
const gap={floor:[[0,0,.35,1],[.36,0,.64,1]],walls:[]};
assert(!walkable(gap,.5,.5),'body spans an unsupported floor slit');
const joined={floor:[[0,0,.35,1],[.35,0,.65,1]],walls:[]};
assert(walkable(joined,.5,.5),'seam between touching floor rectangles must remain traversable');
const overlapping={floor:[[0,0,.6,1],[.4,0,.6,1]],walls:[]};
assert(walkable(overlapping,.5,.5));
assert(walkable(joined,.35,.5,0));
const slid=move(corner,{x:-.5,z:-.5},1,1);
assert(walkable(corner,slid.x,slid.z),'diagonal movement left supported floor');
console.log('PASS: full conservative body footprint at concave corners, narrow gaps, joined/overlapping floors and diagonal movement.');
// Confirm this is reachable geometry in the current plan, not only synthetic fixtures.
const inRect=(r,x,z,pad=0)=>x>=r[0]-pad&&x<=r[0]+r[2]+pad&&z>=r[1]-pad&&z<=r[1]+r[3]+pad;
const legacySupport=(g,x,z)=>[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([a,b])=>g.floor.some(r=>inRect(r,x+a,z+b)))&&!g.walls.some(r=>inRect(r,x,z,.3));
for(const deck of Object.keys(p.levels)){
 const g=architectureGeometry(p,deck);let defect=null;
 search:for(const r of g.floor)for(const x of [r[0],r[0]+r[2]])for(const z of [r[1],r[1]+r[3]])for(const dx of [-.2,.2])for(const dz of [-.2,.2]){
  if(legacySupport(g,x+dx,z+dz)&&!walkable(g,x+dx,z+dz)){defect=[x+dx,z+dz];break search;}
 }
 assert(defect,`missing real-plan regression fixture for ${deck}`);
 console.log(`Confirmed old floor-overhang acceptance on ${deck} at ${defect.join(',')}; new predicate rejects it.`);
}

for(const deck of Object.keys(p.levels)){
 const g=architectureGeometry(p,deck),before=JSON.stringify(p),pos={...g.spawn};
 for(const r of g.rooms){
  const centre={x:r.rect[0]+r.rect[2]/2,z:r.rect[1]+r.rect[3]/2};
  assert.equal(locateRoom(g,centre)?.id,r.id);
  const target=destinationInfo(p,g,r.id,pos);assert(target&&Number.isFinite(target.distance));
  assert(p.portals.some(d=>d.room===r.id&&d.deck===deck&&d.point.every((v,i)=>v===target.point[i])));
  assert(destinationInfo(p,g,r.id,centre).arrived);
  target.point[0]=-123;assert.equal(JSON.stringify(p),before,'guide mutated layout');
 }
 assert.deepEqual(pos,g.spawn);assert.equal(locateRoom(g,{x:NaN,z:800}),null);
 const other=p.rooms.find(r=>r.deck!==deck);assert.equal(destinationInfo(p,g,other.id,pos),null);
 assert.equal(destinationInfo(p,g,'missing',pos),null);
 assert.equal(destinationInfo(p,g,g.rooms[0].id,{x:Infinity,z:0}),null);
}
const medical=architectureGeometry(p,'aviation');
for(const door of p.portals.filter(d=>d.room==='T07-01')){
 const info=destinationInfo(p,medical,'T07-01',{x:door.point[0],z:door.point[1]});assert.equal(info.distance,0);
}
console.log('PASS: room identity, same-deck destinations, nearest of two medical entrances, immutable layout/position and invalid guide inputs. UI rendering remains unverified.');
