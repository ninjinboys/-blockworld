import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const body=source.slice(source.indexOf('function finish(win){'),source.indexOf('function targetCandidates()'));
function setup({win=true,story=true,stage=0,chapter=0,count=4,raid=false}={}){
 const handlers={},calls={launch:0,movie:0,deck:0,save:0};
 const c=vm.createContext({
 s:{chapter,mission:stage,f:0,totalKills:0,records:[],coins:100,won:0,xp:0,best:0,name:'TEST',raidWins:0,sorties:1,event:raid?{kind:'raid',stage:1}:null},
 bestChain:0,loot:0,wave:0,up:()=>0,WINGS:[],owned:()=>[0],echoOp:0,sector:1,OPS:[[0,0,0,[],['ECHO AFTER']]],mode:'battle',viewRevision:0,mainOp:story,raidOp:raid,front:0,rule:0,kills:2,hp:100,record:0,elapsed:10,guard:100,
 chapterMissions:()=>Array.from({length:count},(_,i)=>({after:'AFTER'+i})),scripts:[['one','two']],maxHP:()=>100,
 storyPay:()=>200,reward:()=>100,activeMission:{title:'MISSION',after:'RAID AFTER'},rules:['RULE'],fronts:['FRONT'],
 incidents:{raid:{}},rand:()=>0,checkRaid(){},save:()=>calls.save++,sound(){},esc:String,ranks:['候補生'],rankLevel:()=>0,
 panel:(mode,title,html)=>{c.mode=mode;c.viewRevision++;c.html=html},btn:()=>'',on:(id,fn)=>handlers[id]=fn,
 launch:()=>calls.launch++,movie:(lines,back)=>{calls.movie++;calls.lines=Array.from(lines);calls.back=back},
 deck:()=>calls.deck++,epilogue(){},
 });vm.runInContext(body,c);c.finish(win);return {c,calls,handlers};
}
for(const win of [false,true])for(const transition of ['leave','reopen','record']){
 const {c,calls,handlers}=setup({win});const before=JSON.stringify(c.s);
 if(transition==='leave')c.mode='deck';
 if(transition==='reopen')c.viewRevision++;
 if(transition==='record')c.s={...c.s};
 handlers.return();handlers.again?.();
 assert.equal(calls.launch+calls.movie+calls.deck,0,win+'/'+transition);
 assert.equal(JSON.stringify(c.s),before);
}
for(const action of ['again','return']){
 const {c,calls,handlers}=setup({win:false});const before=JSON.stringify(c.s);
 handlers[action]();handlers[action]();handlers[action==='again'?'return':'again']();
 assert.equal(calls.launch+calls.movie+calls.deck,1,'one result action only');
 assert.equal(calls[action==='again'?'launch':'deck'],1);
 assert.equal(JSON.stringify(c.s),before);
}
for(const count of [4,5,6])for(let stage=0;stage<count;stage++){
 const {c,calls,handlers}=setup({stage,count});
 assert.equal(c.s.chapter,stage===count-1?1:0);
 assert.equal(c.s.mission,stage===count-1?0:stage+1);
 c.finish(true);assert.equal(calls.save,1,'finish cannot award twice');
 handlers.return();handlers.return();assert.equal(calls.movie,1);
 assert.deepEqual(calls.lines,['AFTER'+stage]);assert.equal(calls.back,c.deck);
}
{
 const {c,calls,handlers}=setup({chapter:1,stage:3});handlers.return();assert.equal(calls.back,c.epilogue);
}
{
 const {c,calls,handlers}=setup({story:false,raid:true});handlers.return();assert.deepEqual(calls.lines,['RAID AFTER']);assert.equal(c.s.raidWins,1);assert.equal(c.s.chapter,0);
}
{
 const {c,calls,handlers}=setup({story:false});handlers.return();assert.equal(calls.deck,1);assert.equal(c.s.mission,0);
}
console.log('PASS: stale/duplicate result actions, retry, 4–6 mission progression, final debrief/ending callback, raid and free mission; UI/combat/storage doubles');

