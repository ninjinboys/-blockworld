import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const cut=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function harness(){
 const els={},handlers={};
 const c=vm.createContext({mode:'',viewRevision:0,writes:0,
 s:{type:1,coins:1000,weapon:0,owned:[0,1],parts:[0,3],fit:{装甲:0},loadouts:[{name:'preset',weapon:1,fit:{推進:3}}]},
 weapons:[['standard'],['rail']],esc:String,btn:(id,text)=>text,
 $:id=>els[id]??=( {value:'saved',textContent:'',disabled:false}),
 on:(id,fn)=>handlers[id]=fn,
 panel:mode=>{c.mode=mode;c.viewRevision++},
 save:()=>c.writes++,fitting:()=>{c.mode='fitting';c.viewRevision++}});
 vm.runInContext(cut('const parts=[','const stat=')+cut('const loadoutLoad=','const maxShield=')+cut('function loadoutError(','function partPreview('),c);
 return {c,handlers};
}
for(const action of ['storeLoadout0','applyLoadout0','renameLoadout0'])for(const transition of ['reopen','other-save','leave']){
 const {c,handlers}=harness();c.loadouts();const stale=handlers[action];
 if(transition==='reopen')c.loadouts();
 if(transition==='other-save')c.s=JSON.parse(JSON.stringify(c.s));
 if(transition==='leave')c.fitting();
 const before=JSON.stringify(c.s);
 stale();assert.equal(JSON.stringify(c.s),before,action+' after '+transition);assert.equal(c.writes,0);
}
const {c,handlers}=harness();
c.loadouts();handlers.applyLoadout0();
assert.equal(c.s.weapon,1);assert.equal(c.s.fit.推進,3);assert.equal(c.writes,1);
c.s.fit={装甲:0};handlers.storeLoadout0();assert.equal(c.s.loadouts[0].fit.装甲,0);assert.equal(c.writes,2);
c.s.fit.推進=3;assert.equal(c.s.loadouts[0].fit.推進,undefined,'stored fit is a snapshot');
c.s.owned=[0];c.loadouts();const before=JSON.stringify(c.s);handlers.applyLoadout0();assert.equal(JSON.stringify(c.s),before);assert.equal(c.writes,2);
console.log('PASS: nine stale loadout actions rejected, current store/apply, snapshot copy, unowned weapon rejection; UI/storage doubles');

const renamed=harness();renamed.c.loadouts();
const originalFit=JSON.stringify(renamed.c.s.loadouts[0].fit),currentFit=JSON.stringify(renamed.c.s.fit);
renamed.c.$('loadoutName0').value='  偵察用  ';
renamed.handlers.renameLoadout0();
assert.equal(renamed.c.s.loadouts[0].name,'偵察用');
assert.equal(renamed.c.s.loadouts[0].weapon,1);
assert.equal(JSON.stringify(renamed.c.s.loadouts[0].fit),originalFit);
assert.equal(JSON.stringify(renamed.c.s.fit),currentFit);
assert.equal(renamed.c.s.weapon,0);assert.equal(renamed.c.s.coins,1000);
assert.equal(renamed.c.writes,1);
renamed.c.$('loadoutName0').value='   ';renamed.handlers.renameLoadout0();
assert.equal(renamed.c.writes,1);assert.equal(renamed.c.s.loadouts[0].name,'偵察用');
assert.equal(renamed.c.$('renameLoadout1').disabled,true);
renamed.handlers.renameLoadout1();assert.equal(renamed.c.writes,1);
renamed.c.$('loadoutName0').value='abcdefghijklmnopqrst';renamed.handlers.renameLoadout0();
assert.equal(renamed.c.s.loadouts[0].name,'abcdefghijklmnop');
console.log('PASS: name-only update preserves preset/live equipment and coins; empty and absent entries rejected; name capped');
