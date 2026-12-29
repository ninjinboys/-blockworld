import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const handlers={};let saves=0,launches=0,movies=0,backs=0;
const c=vm.createContext({s:{coins:5000},mode:'sortie',viewRevision:0,raidOp:false,mainOp:false,echoOp:0,sector:0,
 SECTORS:['HOME','ONE'],WINGS:[['ALLY','DESC',0,['A','B','C']]],UPS:{repair:'修復'},OPS:[[0,0,0,['A']]],
 owned:()=>[0],open4:i=>i===1,threat:()=>0,up:k=>c.s.up?.[k]||0,btn:()=>'',on:(id,fn)=>handlers[id]=fn,
 panel:(mode)=>{c.mode=mode;c.viewRevision++},save:()=>saves++,launch:()=>launches++,movie:()=>movies++,board:()=>backs++});
vm.runInContext(src.slice(src.indexOf('function expBind()'),src.indexOf('function stage()'))+src.slice(src.indexOf('function armory()'),src.indexOf('let gauge=')),c);
for(const [open,id] of [['armory','urepair'],['wingRoom','w0'],['warMap','z1'],['expBind','echo']])for(const transition of ['reopen','leave','save']){
 c.s={coins:5000};c.mode='sortie';c[open]();const action=handlers[id],back=handlers.back;
 if(transition==='reopen'){c.viewRevision++;c[open]()}
 if(transition==='leave')c.mode='deck';
 if(transition==='save')c.s={...c.s};
 const state=JSON.stringify(c.s),counts=[saves,launches,movies,backs];action();if(open!=='expBind')back();
 assert.equal(JSON.stringify(c.s),state,open+'/'+transition);assert.deepEqual([saves,launches,movies,backs],counts);
}
c.s={coins:300};c.armory();handlers.urepair();assert.equal(c.s.coins,0);assert.equal(c.s.up.repair,1);
c.s={coins:299};c.armory();handlers.urepair();assert.equal(c.s.coins,299);assert.equal(c.s.up,undefined);
c.s={coins:5000,up:{repair:5}};c.armory();handlers.urepair();assert.equal(c.s.coins,5000);
c.s={coins:5000};c.wingRoom();handlers.w0();assert.equal(c.s.wing,0);
c.warMap();const count=launches;handlers.z0();assert.equal(launches,count);handlers.z1();assert.equal(launches,count+1);
console.log('PASS: expansion menus reject stale views/records; purchases, cost boundary, max level, wing and sector selection retained (UI/storage doubles)');
