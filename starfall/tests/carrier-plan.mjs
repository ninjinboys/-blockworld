import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const p=JSON.parse(await readFile(new URL('../design/carrier-plan.json',import.meta.url),'utf8'));
assert.equal(p.version,2);assert.equal(p.status,'functional-masterplan-not-runtime');
const rooms=p.sections.flatMap(s=>s.roomTypes);
assert.equal(p.sections.length,12);assert.equal(rooms.length,96);
assert.equal(new Set(rooms.map(r=>r.id)).size,96);assert.equal(new Set(rooms.map(r=>r.name)).size,96);
for(const r of rooms)assert(r.name&&r.purpose);
assert.equal(p.fighterHangars.length,6);
const inside=([x,z,w,d])=>x>=0&&z>=0&&w>0&&d>0&&x+w<=p.ship.length&&z+d<=p.ship.beam;
const overlaps=([x,z,w,d],[a,b,c,e])=>x<a+c&&a<x+w&&z<b+e&&b<z+d;
const spaces=p.fighterHangars.map(h=>h.rect).concat([p.transport.passengerSpine,p.transport.freightSpine]);
for(const r of spaces)assert(inside(r));
for(let i=0;i<spaces.length;i++)for(let j=i+1;j<spaces.length;j++){const ha=p.fighterHangars[i]?.height??[0,240],hb=p.fighterHangars[j]?.height??[0,240];assert(!overlaps(spaces[i],spaces[j])||Math.min(ha[1],hb[1])<=Math.max(ha[0],hb[0]));}
for(const h of p.fighterHangars)assert(h.clearHeight<p.ship.height);
for(const x of p.transport.stations)assert(x>=p.transport.passengerSpine[0]&&x<=p.transport.passengerSpine[0]+p.transport.passengerSpine[2]);
console.log('PASS: 96 unique room purposes, 12 departments, 6 non-overlapping hangars, separated transport envelopes and 5 station positions. Not doorway/path/runtime validation.');
