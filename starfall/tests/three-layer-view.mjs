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


// Compact the actual walkable deck, not just room labels or the SVG outline.
const upper=view.geometries.upper;
for(const [x,z,w,h] of upper.floor){assert(x>=950&&x+w<=1450);assert(z>=2025&&z+h<=2475);}
for(const point of [[800,2200],[1600,2200],[1200,1950],[1200,2600]])assert(!walkable(upper,...point),'discarded upper deck remains walkable');
assert(walkable(upper,1200,2200,4),'vertical connection lost');
console.log('PASS: upper floor footprint within 500m by 450m; former surrounding floor removed; transit pad preserved.');
