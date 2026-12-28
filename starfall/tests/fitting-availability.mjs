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

const elements={},handlers={};
Object.assign(c,{
 mode:'',writes:0,btn:(id,text)=>'<button id="'+id+'">'+text+'</button>',
 $:id=>elements[id]??={disabled:false},
 on:(id,fn)=>handlers[id]=fn,
 panel:(mode,title,html)=>{c.mode=mode;c.screen=html},
 save:()=>c.writes++,loadouts:()=>{},deck:()=>{c.mode='deck'}
});
vm.runInContext(cut('let fittingRevision=','let nearbyFacility='),c);
c.s={type:1,coins:180,parts:[],fit:{}};
c.fitting();
assert.equal(elements.part0.disabled,false);
assert.equal(elements.part3.disabled,true);
assert.ok(c.screen.includes('コイン 40 C 不足'));
const unavailable=handlers.part3,oldPurchase=handlers.part0;
unavailable();assert.equal(c.s.coins,180);assert.equal(c.writes,0);
oldPurchase();assert.equal(c.s.coins,0);assert.equal(c.s.fit.装甲,0);assert.equal(c.writes,1);
assert.ok(c.screen.includes('搭載中'));
const purchased=JSON.stringify(c.s);oldPurchase();assert.equal(JSON.stringify(c.s),purchased);assert.equal(c.writes,1);
handlers.remove0();assert.equal(c.s.fit.装甲,undefined);assert.ok(c.s.parts.includes(0));
assert.equal(elements.part0.disabled,false);
handlers.part0();assert.equal(c.s.coins,0);assert.equal(c.s.fit.装甲,0);assert.equal(c.s.parts.length,1);
c.s={type:1,coins:10000,parts:[1,4,7],fit:{装甲:1,推進:4,索敵:7}};
c.fitting();
assert.equal(elements.part10.disabled,true);
assert.ok(c.screen.includes('電力 3 不足'));
const state=JSON.stringify(c.s),writes=c.writes;handlers.part10();
assert.equal(JSON.stringify(c.s),state);assert.equal(c.writes,writes);
handlers.part2();assert.equal(c.s.fit.装甲,2);assert.equal(c.s.fit.推進,4);assert.equal(c.s.fit.索敵,7);assert.equal(c.s.coins,9640);
const closed=handlers.part0;handlers.back();const after=JSON.stringify(c.s);closed();assert.equal(JSON.stringify(c.s),after);
console.log('PASS: actual fitting UI callbacks: disabled reasons, exact charge, stale purchase, removal, free refit, power rejection, category preservation, exit');
