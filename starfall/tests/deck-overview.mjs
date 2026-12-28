import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {deckOverview} from '../design/deck-overview.mjs';
import {envelopeHeights} from '../design/three-layer-volumes.mjs';
import {mapViewport} from '../design/map-viewport.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url)));
const view=threeLayerView(plan),original=JSON.stringify(view);
for(const aspect of [0.3,0.5625,1,1.7778,3])for(const geo of Object.values(view.geometries)){
 const f=deckOverview(geo,aspect),angle=Math.min(55*Math.PI/360,Math.atan(Math.tan(55*Math.PI/360)*aspect));
 for(const room of geo.rooms){const [x,z,w,d]=room.rect;
  for(const px of [x,x+w])for(const pz of [z,z+d])for(const py of [geo.elevation,geo.elevation+envelopeHeights[room.name]])
   assert(Math.hypot(px-f.center.x,py-f.center.y,pz-f.center.z)<f.distance*Math.sin(angle),'room corner outside orbit-safe view sphere');
 }
 const m=mapViewport(f.mapZoom,f.center);
 for(const [x,z,w,d] of geo.floor)for(const px of [x,x+w])for(const pz of [z,z+d]){
  const sx=px*.1*m.scale+m.x,sy=pz*.1*m.scale+m.y;
  assert(sx>=0&&sx<=240&&sy>=0&&sy<=320,'deck clipped from default map');
 }
}
const upper=deckOverview(view.geometries.upper),middle=deckOverview(view.geometries.middle);
assert.deepEqual(upper.center,{x:1200,y:689,z:2250});assert.equal(upper.mapZoom,4);
assert(upper.distance<middle.distance/3);assert.equal(middle.mapZoom,1);
assert.equal(deckOverview(view.geometries.upper,NaN).distance,upper.distance);
assert.throws(()=>deckOverview({floor:[]}));assert.equal(JSON.stringify(view),original);
console.log('PASS: all deck corners fit orbit-safe sphere at five screen ratios; default map fits floor bounds; upper centered and enlarged; immutable geometry. Mathematical checks, not browser rendering.');
