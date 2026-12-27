import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {destinationInfo,walkable} from '../design/carrier-navigation.mjs';
const data=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url)));const original=JSON.stringify(data),view=threeLayerView(data);
assert.deepEqual(Object.keys(view.geometries),['lower','middle','upper']);
let count=0;
for(const geo of Object.values(view.geometries)){
 assert(walkable(geo,geo.spawn.x,geo.spawn.z));
 for(const room of geo.rooms){const info=destinationInfo(view,geo,room.id,geo.spawn);assert(info&&Number.isFinite(info.distance));assert(view.portals.some(d=>d.room===room.id&&d.deck===geo.deck));count++;}
}
assert.equal(count,26);assert.equal(JSON.stringify(data),original);
console.log('PASS: three floor presentation adapters, safe starting passages, all 26 room destinations, immutable input. No browser rendering verification.');
