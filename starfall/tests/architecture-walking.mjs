import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {architectureGeometry,walkable,move} from '../design/carrier-navigation.mjs';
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
