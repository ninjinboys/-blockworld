import assert from 'node:assert/strict';
import {mapViewport} from '../design/map-viewport.mjs';
for(const scale of [1,2,4,8])for(const x of [0,100,1200,2300,2400])for(const z of [0,100,1600,3100,3200]){
 const v=mapViewport(scale,{x,z});assert.equal(v.scale,scale);
 assert(v.x<=0&&v.x+240*scale>=240);assert(v.y<=0&&v.y+320*scale>=320);
 const px=x*.1*scale+v.x,py=z*.1*scale+v.y;assert(px>=0&&px<=240&&py>=0&&py<=320);
 if(x===1200&&z===1600){assert.equal(px,120);assert.equal(py,160);}
}
assert.deepEqual(mapViewport(NaN,null),{scale:1,x:0,y:0});assert.equal(mapViewport(99,{}).scale,8);assert.equal(mapViewport(-1,{}).scale,1);
console.log('PASS: uniform map zoom, edge clamping, visible pilot and invalid input fallback. No browser rendering verification.');
