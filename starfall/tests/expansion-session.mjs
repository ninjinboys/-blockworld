import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const handlers={};let saves=0,launches=0,movies=0,backs=0;
const c=vm.createContext({s:{coins:5000},mode:'sortie',viewRevision:0,raidOp:false,mainOp:false,echoOp:0,sector:0,
 SECTORS:['HOME','ONE'],WINGS:[['ALLY','DESC',0,['A','B','C']]],UPS:{repair:'修復'},OPS:Array.from({length:8},(_,i)=>['OP'+i,i%3,0,['BRIEF'+i],['AFTER'+i]]),esc:String,
 owned:()=>[0],open4:i=>i===1,threat:()=>0,up:k=>c.s.up?.[k]||0,btn:(id,label)=>label,on:(id,fn)=>handlers[id]=fn,
 panel:(mode,title,html)=>{c.mode=mode;c.viewRevision++;c.html=html},save:()=>saves++,launch:()=>launches++,movie:(lines,done)=>{movies++;c.lines=lines;c.done=done;c.mode='movie';c.viewRevision++},board:()=>backs++});
vm.runInContext(src.slice(src.indexOf('function expBind()'),src.indexOf('function stage()'))+src.slice(src.indexOf('function upgradeEffect('),src.indexOf('let gauge=')),c);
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

for(let level=0;level<=5;level++){
 assert(c.upgradeEffect('crit',level).includes((6*level)+'%'));
 assert(c.upgradeEffect('magnet',level).includes((80+40*level)+' m'));
 assert(c.upgradeEffect('chip',level).includes((100-10*level)+'%'));
 assert(c.upgradeEffect('greed',level).includes((10*level)+'%'));
 assert(c.upgradeEffect('repair',level).includes('HP '+Math.ceil(level/2)));
 if(level)assert(c.upgradeEffect('drone',level).includes('威力 '+15*level));
}
c.s={coins:299};c.armory();assert(c.html.includes('現在：約1秒ごとにHP 0 回復'));assert(c.html.includes('次：約1秒ごとにHP 1 回復'));assert(c.html.includes('あと 1 C'));
c.s={coins:5000,up:{repair:5}};c.armory();assert(c.html.includes('最大強化'));assert(!c.html.includes('次：'));
console.log('PASS: all six upgrade descriptions at levels 0–5, current/next effect and coin deficit; UI doubles');

for(let completed=0;completed<=8;completed++){
 for(const key of Object.keys(handlers))delete handlers[key];
 c.s={coins:123,echo:completed,chapter:2,mission:1};c.echoRoom();
 const before=JSON.stringify(c.s),counts=[saves,launches];
 assert(c.html.includes('作戦完了 '+completed+' / 8'));
 for(let i=0;i<8;i++)assert.equal(typeof handlers['echoRead'+i],i<completed?'function':'undefined');
 if(completed){
  handlers['echoRead'+(completed-1)]();
  assert.deepEqual(Array.from(c.lines),['BRIEF'+(completed-1),'AFTER'+(completed-1)]);
  c.done();assert.equal(c.mode,'echo');
 }
 assert.equal(JSON.stringify(c.s),before);assert.deepEqual([saves,launches],counts);
 handlers.echoStart();assert.deepEqual(Array.from(c.lines),['BRIEF'+Math.min(7,completed)]);
 c.done();assert.equal(c.echoOp,Math.min(7,completed));assert.equal(launches,counts[1]+1);
 assert.equal(JSON.stringify(c.s),before);
}
for(const id of ['echoRead0','echoStart','back'])for(const transition of ['reopen','leave','save']){
 c.s={echo:1};c.echoRoom();const action=handlers[id],counts=[movies,launches,backs,saves];
 if(transition==='reopen')c.echoRoom();
 if(transition==='leave')c.mode='deck';
 if(transition==='save')c.s={echo:1};
 action();assert.deepEqual([movies,launches,backs,saves],counts,id+'/'+transition);
}
console.log('PASS: echo checkpoints 0–8, completed-only replay, no replay rewards/progression, explicit launch/rematch and nine stale-action cases; UI doubles');
