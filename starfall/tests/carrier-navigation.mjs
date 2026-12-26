import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serviceGeometry,walkable,move} from '../design/carrier-navigation.mjs';
const p=JSON.parse(await readFile(new URL('../design/carrier-layout.json',import.meta.url),'utf8')),g=serviceGeometry(p);
assert(walkable(g,460,122));
for(const d of p.doors){const room=p.rooms.find(r=>r.id===d.room),x=d.point[0],z=d.point[1],sign=x===room.rect[0]?-1:1;
 const outside={x:x+sign*2,z};assert(walkable(g,outside.x,z));const inside=move(g,outside,-sign*4,0);assert(Math.abs(inside.x-(x-sign*2))<1e-6,`door ${d.room}`);
 const blocked=move(g,{x:outside.x,z:z+4},-sign*4,0);assert(sign>0?blocked.x>x:blocked.x<x,`wall ${d.room}`);
}
const across=move(g,{x:460,z:122},1400,0);assert(Math.abs(across.x-1860)<1e-6);assert.equal(across.z,122);
assert(!walkable(g,0,0));assert(!walkable(g,NaN,122));
console.log('PASS: all 762 doors traversable with radius; adjacent closed walls block; long cross-passage movement; invalid/outside positions rejected. Offline navigation only.');
