import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {threeLayerVolumes} from '../design/three-layer-volumes.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url),'utf8'));
const original=JSON.stringify(plan),view=threeLayerView(plan);
let rooms=0,doors=0;
const contains=(r,p)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
for(const [deck,geo] of Object.entries(view.geometries)){
 const before=JSON.stringify(geo),volumes=threeLayerVolumes(geo);
 for(const v of volumes){
  rooms++;assert(v.height>3);assert(geo.elevation+v.height<(deck==='lower'?360:deck==='middle'?680:900));
  const openings=geo.doors.filter(d=>d.room===v.id);
  assert.equal(v.headers.length,openings.length);
  for(const d of openings){
   doors++;
   // Each opening is clear at head height, but closed above its 3m lintel.
   for(const offset of [-d.width/2+.1,0,d.width/2-.1]){
    const p=[...d.point];p[1-d.axis]+=offset;
    assert(!v.walls.some(r=>contains(r,p)),`${v.name}: doorway blocked`);
    const h=v.headers.find(h=>contains(h.rect,p));assert(h,`${v.name}: missing lintel`);
    assert.equal(h.bottom,3);assert.equal(h.bottom+h.height,v.height);
   }
  }
  assert(v.walls.every(r=>r.every(Number.isFinite)&&r[2]>0&&r[3]>0));
 }
 assert.equal(JSON.stringify(geo),before);
}
assert.equal(rooms,26);assert.equal(doors,58); // 49 openings, 9 shared walls represented on both sides.
assert.equal(JSON.stringify(plan),original);
assert.throws(()=>threeLayerVolumes({rooms:[{id:'x',name:'unplanned'}],doors:[]}),/Missing department height/);
console.log('PASS 26 provisional envelopes, 58 wall-side lintels, doorway headroom and layer clearance. No browser/structural validation.');
