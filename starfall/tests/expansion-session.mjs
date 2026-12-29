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

const goals=vm.createContext({rule:9,echoOp:0,kills:0,sector:0,enemies:[],barrier:false});
vm.runInContext(src.slice(src.indexOf('const OPS='),src.indexOf('const WINGS='))+
 'const threat=i=>Math.min(2,Math.floor(i/4));const SECTORS=Array.from({length:12},(_,i)=>"SECTOR"+i);'+
 src.slice(src.indexOf('function echoGoal('),src.indexOf('function echoRoom('))+
 src.slice(src.indexOf('function objectiveStatus('),src.indexOf('function objectiveStatus(')+src.slice(src.indexOf('function objectiveStatus(')).indexOf('\nfunction ')),goals);
for(const [i,need] of [[0,10],[1,16],[2,14],[3,20],[5,24],[6,26]]){
 goals.echoOp=i;goals.kills=3;
 assert(goals.echoGoal(i).includes(need+'機'));
 assert(goals.objectiveStatus().includes('3/'+need));
}
goals.echoOp=4;goals.barrier=true;goals.enemies=[{boss:true,hp:3500,max:3500},...Array.from({length:6},()=>({generator:true}))];
assert(goals.echoGoal(4).includes('砲台6基'));
assert(goals.objectiveStatus().includes('残り 6 基'));
goals.enemies.pop();assert(goals.objectiveStatus().includes('残り 5 基'));
goals.barrier=false;goals.enemies=[{boss:true,hp:1800,max:3500}];assert(goals.objectiveStatus().includes('1800 / 3500'));
goals.echoOp=7;goals.enemies=[{boss:true,hp:4000,max:7000}];assert(goals.objectiveStatus().includes('4000 / 7000'));
goals.enemies=[];assert(goals.objectiveStatus().includes('本体撃破'));
goals.rule=10;
for(let i=0;i<12;i++){
 goals.sector=i;goals.kills=99;goals.enemies=[{boss:true}];
 const need=10+Math.min(2,Math.floor(i/4))*5;
 assert(goals.warGoal(i).includes(need+'機'));
 assert(goals.objectiveStatus().includes(need+'/'+need));
 assert.equal(goals.warGoal(i).includes('旗艦'),i>=8);
 if(i>=8){assert(goals.objectiveStatus().includes('未撃破'));goals.enemies=[];assert(goals.objectiveStatus().includes('撃破済み'))}
}
console.log('PASS: real echo operation goals, six turret countdown, boss HP, all 12 sector goals and high-threat boss requirement (simulation-state fixtures)');

c.s={coins:5000,wing:0,bond:{0:7},chapter:2,mission:1};c.wingRoom();
const beforeSolo=JSON.stringify({...c.s,wing:undefined}),soloSaves=saves;
handlers.wingSolo();assert.equal(c.s.wing,undefined);assert.equal(JSON.stringify(c.s),beforeSolo);assert.equal(saves,soloSaves+1);
assert(c.html.includes('単独出撃（選択中）'));handlers.wingSolo();assert.equal(saves,soloSaves+1);
handlers.w0();assert.equal(c.s.wing,0);assert.equal(c.s.bond[0],7);
for(const transition of ['reopen','leave','save']){
 c.s={wing:0,bond:{0:7}};c.wingRoom();const action=handlers.wingSolo,count=saves;
 if(transition==='reopen')c.wingRoom();
 if(transition==='leave')c.mode='deck';
 if(transition==='save')c.s={...c.s};
 action();assert.equal(c.s.wing,0);assert.equal(saves,count);
}
console.log('PASS: dismiss/reselect wing preserves trust and progression; solo is idempotent; stale dismiss rejected');

for(const b of [0,1,2,3,5,6,7,20])for(let i=0;i<3;i++){
 const text=c.wingEffect(i,b);
 assert(text.includes('射撃威力 '+((i===0?55:22)+5*b)));
 assert.equal(text.includes('シールド'),i===1);assert.equal(text.includes('HP'),i===2);
 if(i===1)assert(text.includes('シールド '+(6+b)+' 回復'));
 if(i===2)assert(text.includes('HP '+(4+Math.floor(b/2))+' 回復'));
}
c.s={coins:5000,wing:0,bond:{0:7}};const unchanged=JSON.stringify(c.s);c.wingRoom();
assert(c.html.includes(c.wingEffect(0,7)));assert.equal(JSON.stringify(c.s),unchanged);
console.log('PASS: wing ability descriptions for three roles and eight trust values, menu integration and state immutability');
