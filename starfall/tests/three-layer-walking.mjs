import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerGeometry,walkable,move} from '../design/carrier-navigation.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url))),original=JSON.stringify(plan);
let openings=0,shared=0;
for(const deck of ['lower','middle','upper']){
 const geo=threeLayerGeometry(plan,deck),nodes=plan.circulation.nodes.filter(n=>n.deck===deck);
 assert(geo.rooms.every(r=>r.deck===deck));
 for(const r of geo.rooms){const [x,z,w,d]=r.rect;assert(walkable(geo,x+w/2,z+d/2),r.name);}
 for(const door of plan.circulation.links.filter(e=>e.deck===deck&&e.kind==='personnel-door')){
  const [x,z]=door.point,dx=door.axis===0?2:0,dz=door.axis===1?2:0;
  const a={x:x-dx/2,z:z-dz/2},b={x:x+dx/2,z:z+dz/2};
  assert(walkable(geo,a.x,a.z)&&walkable(geo,b.x,b.z),'door approaches '+JSON.stringify(door));
  const crossed=move(geo,a,dx,dz),back=move(geo,crossed,-dx,-dz);
  assert(Math.hypot(crossed.x-b.x,crossed.z-b.z)<1e-7,'blocked door');
  assert(Math.hypot(back.x-a.x,back.z-a.z)<1e-7,'blocked reverse');
  // Two metres along the boundary is beyond the 3m door aperture.
  const wall={x:x+(door.axis===1?2:0),z:z+(door.axis===0?2:0)};
  assert(!walkable(geo,wall.x,wall.z),'adjacent solid boundary missing');
  const start={x:wall.x-dx/2,z:wall.z-dz/2},stop=move(geo,start,dx,dz);
  assert(Math.hypot(stop.x-(start.x+dx),stop.z-(start.z+dz))>.5,'walk crossed closed wall');
  openings++;
  if([door.a,door.b].every(id=>nodes.find(n=>n.id===id).kind==='space'))shared++;
 }
 assert(!walkable(geo,-20,-20),'outside floor accepted');
}
assert.equal(JSON.stringify(plan),original,'adapter mutated plan');
assert.throws(()=>threeLayerGeometry(plan,'dock'));assert.throws(()=>threeLayerGeometry({...plan,version:5},'middle'));
console.log(`PASS: concept 06 ${openings} door roundtrips (${shared} shared-room walls), adjacent wall stops, room centers, deck isolation and immutable data. No browser, route, furniture, vertical or access-control verification.`);
