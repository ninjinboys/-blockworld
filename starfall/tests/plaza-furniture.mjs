import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {threeLayerView} from '../design/three-layer-view.mjs';
import {move,walkable} from '../design/carrier-navigation.mjs';
const plan=JSON.parse(await readFile(new URL('../design/carrier-three-layer.json',import.meta.url))),view=threeLayerView(plan),g=view.geometries.middle;
assert.equal(g.furniture.filter(i=>i.kind==='bench').length,8);assert.equal(g.furniture.filter(i=>i.kind==='planter').length,4);
for(const item of g.furniture){const [x,z,w,d]=item.rect;assert(x>750&&z>1150&&x+w<1650&&z+d<2150);assert(!walkable(g,x+w/2,z+d/2));const start={x:x+w/2,z:z-2},end=move(g,start,0,d+4);assert(end.z<z,'walked through furniture');}
const end=move(g,{x:1200,z:1200},0,900);assert(Math.abs(end.z-2100)<1e-6,'central plaza route obstructed');
assert.equal(view.geometries.lower.furniture.length,0);assert.equal(view.geometries.upper.furniture.length,0);
console.log('PASS: eight benches/four planters, blocking footprints, clear central plaza route and deck isolation. No browser appearance test.');
