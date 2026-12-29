import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const elements={};let interactions=0;
const c=vm.createContext({$:id=>elements[id]??={style:{}},s:{name:'TEST',assist:true},near:false,nearbyFacility:null,nearbyPublic:null,first:false,rule:0,fire:false,boost:false,keys:{},stick:[0,0],
 btn:(id,label)=>label,view:(mode,html)=>c.html=html,ui:{insertAdjacentHTML(){}},on(){},captureControlPointer:()=>true,interact:()=>interactions++,carrierUnread:()=>true,toggle(){},pause(){},cycleTarget(){},useSupport(){}});
vm.runInContext(src.slice(src.indexOf('function controls(battle)'),src.indexOf('function toggle',src.indexOf('function controls(battle)')))+src.slice(src.indexOf('function updateDeckAction()'),src.indexOf('function walk(')),c);
c.controls(false);assert(!c.html.includes('進む'));assert.equal(elements.act.style.display,'none');
const down=()=>elements.act.onpointerdown({pointerId:1,preventDefault(){}}),up=()=>elements.act.onpointerup({pointerId:1});
down();assert.equal(c.fire,false);assert.equal(interactions,0);up();
for(const [field,value,label] of [['near',true,'搭乗'],['nearbyFacility',0,'利用'],['nearbyPublic',0,'会話']]){
 c.near=false;c.nearbyFacility=c.nearbyPublic=null;c[field]=value;c.updateDeckAction();assert.equal(elements.act.textContent,label);assert.equal(elements.act.style.display,'');down();up();assert.equal(c.fire,false);
}
assert.equal(interactions,3);c.near=false;c.nearbyFacility=c.nearbyPublic=null;c.updateDeckAction();assert.equal(elements.act.style.display,'none');
c.controls(true);assert(c.html.includes('射撃'));down();assert.equal(c.fire,true);up();assert.equal(c.fire,false);
assert(src.includes('let forward=boost?1:-y'));console.log('PASS: no forward button, contextual interactions, no foot fire movement, battle firing retained (DOM doubles)');
