import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const cut=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const c=vm.createContext({s:{type:1,coins:0,parts:[],fit:{}}});
vm.runInContext(cut('const parts=[','const stat=')+cut('const loadoutLoad=','const maxShield=')+cut('function partPreview(','let fittingRevision='),c);
assert.equal(c.partUnavailable(0),'コイン 180 C 不足');
c.s.coins=180;assert.equal(c.partUnavailable(0),'');
c.s.coins=0;c.s.parts=[0];assert.equal(c.partUnavailable(0),'');
c.s.fit={装甲:1,推進:4,索敵:7};c.s.parts=[1,4,7,10];
assert.equal(c.partUnavailable(10),'電力 3 不足');
c.s.parts=[];assert.equal(c.partUnavailable(10),'電力 3 不足 / コイン 640 C 不足');
c.s.coins=10000;c.s.fit={装甲:1,推進:4,索敵:7,防壁:9};
assert.equal(c.partUnavailable(2),'','replacement must subtract old category power');
for(let type=0;type<3;type++)for(let i=0;i<18;i++){
 c.s={type,coins:10000,parts:[],fit:{}};
 const before=JSON.stringify(c.s);
 assert.equal(c.partUnavailable(i),'');
 assert.equal(JSON.stringify(c.s),before);
}
console.log('PASS: equipment availability, exact deficits, owned parts, category replacement and all 54 frame/part combinations; no browser');

c.s={type:1,coins:1000,parts:[1,3],fit:{装甲:1,推進:3}};
assert.equal(c.partPreview(2),'換装後：電力 4 / 15　重量 2（-9）');
assert.equal(c.partPreview(1),'換装後：電力 6 / 15　重量 11（0）');
assert.equal(c.partPreview(4),'換装後：電力 8 / 15　重量 12（+1）');
for(let type=0;type<3;type++)for(let i=0;i<18;i++){
 c.s={type,coins:1000,parts:[],fit:{装甲:0,推進:3,索敵:6}};
 const before=JSON.stringify(c.s),preview=c.partPreview(i);
 vm.runInContext('s.fit={...s.fit,[parts['+i+'][0]]:'+i+'}',c);
 const actual=vm.runInContext("'換装後：電力 '+loadoutLoad(s.fit)+' / '+capacity()+'　重量 '+mass()",c);
 assert.ok(preview.startsWith(actual+'（'));
 c.s=JSON.parse(before);c.partPreview(i);assert.equal(JSON.stringify(c.s),before);
}
console.log('PASS: preview totals match applied equipment for 54 combinations; negative, zero, positive mass deltas');
