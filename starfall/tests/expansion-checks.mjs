export default String.raw`
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
ui.insertAdjacentHTML=()=>{};
const outcomes=new Set(),counts=[0,0,0,0,0];
for(let a=0;a<5;a++)for(let b=0;b<4;b++)for(let c=0;c<3;c++){
 const values=[(a+.5)/5,(b+.5)/4,(c+.5)/3];let calls=0;
 const result=drawPerks(()=>values[calls++]);
 assert(calls===3&&result.length===3&&new Set(result).size===3,'invalid perk draw');
 outcomes.add(result.join(','));result.forEach(i=>counts[i]++);
}
assert(outcomes.size===60&&counts.every(n=>n===36),'unequal perk draw branches');
assert(drawPerks(()=>0).join(',')==='0,1,2','lower random boundary');
assert(drawPerks(()=>1-Number.EPSILON).join(',')==='4,3,2','upper random boundary');
console.log('PASS: all 60 ordered perk draws, equal inclusion and random boundaries');
const base={f:0,type:0,color:'#73f6ff',name:'EXPANSION TEST',coins:10000,lv:[4,4,4],map:[],decks:[],difficulty:0};
for(const extra of [{echo:8,wing:2,war:[0,1,5],bond:{2:6},up:{repair:5},bestWave:12,aceKills:3,medals:['初陣'],records:[{rule:10,win:true,score:1,kills:2}]},{}]){
 const data={...base,...extra};assert(JSON.stringify(parseSave(JSON.stringify(data)))===JSON.stringify(data),'expanded save roundtrip');
}
for(const extra of [{echo:9},{wing:3},{war:[0,0]},{war:[1]},{war:[0,12]},{bond:{0:-1}},{up:{crit:6}},{up:{other:1}},{medals:['<script>']},{bestWave:-1}]){let rejected=false;try{parseSave(JSON.stringify({...base,...extra}))}catch{rejected=true}assert(rejected,'invalid expansion save accepted '+JSON.stringify(extra))}
for(const k of [6,7,8,9,10]){
 start(JSON.parse(JSON.stringify({...base,echo:2,war:[0,1],wing:0,bond:{0:3}})));
 mainOp=raidOp=false;echoOp=2;sector=2;launch(0,k);fight(.033,0,0);
 hp=0;finish(false);
 assert(mode==='report'&&!s.records[0].win&&s.records[0].rule===k,'loss record '+k);
 assert(s.echo===2&&s.war.join(',')==='0,1'&&s.bond[0]===3&&s.chapter===0&&s.mission===0,'loss advanced progress '+k);
 const afterLoss=JSON.stringify(s);finish(false);assert(JSON.stringify(s)===afterLoss,'duplicate loss '+k);
 const retry=$('again').onclick;retry();
 assert(mode==='battle'&&rule===k&&echoOp===2&&sector===2,'retry changed operation '+k);
 assert(hp===maxHP()&&elapsed===0&&kills===0&&gauge===0&&pFire===1&&pRate===1&&!picking&&perkOptions===null,'retry retained combat state '+k);
 const sorties=s.sorties;retry();assert(s.sorties===sorties,'duplicate retry '+k);
 assert(parseSave(JSON.stringify(s)).echo===2,'retry save lost checkpoint '+k);
}
console.log('PASS: five expansion loss/retry paths, checkpoint preservation and duplicate guards');
for(const reached of [1,2,6])for(const greed of [0,5]){
 start(JSON.parse(JSON.stringify({...base,up:{greed},medals:['初陣']})));
 mainOp=raidOp=false;launch(0,6);wave=reached;kills=3;loot=40;hp=0;
 const coins=s.coins,pay=(reached-1)*80+15;finish(false);
 assert(s.coins-coins===pay+40+Math.round(pay*.1*greed),'endless loss reward '+reached+'/'+greed);
 assert(ui.innerHTML.includes('獲得合計 +'+(s.coins-coins)+' C')&&ui.innerHTML.includes('基本報酬　+'+pay+' C'),'loss report total breakdown');
 const settled=s.coins;finish(false);assert(s.coins===settled,'endless reward duplicated');
 assert(parseSave(JSON.stringify(s)).coins===settled,'endless payout save');
}
console.log('PASS: endless loss payout, cleared-wave boundary, collected loot, greed and duplicate settlement');
for(const selecting of [false,true]){
 start(JSON.parse(JSON.stringify({...base,medals:['初陣']})));mainOp=raidOp=false;
 launch(0,6);wave=3;kills=4;loot=40;picking=selecting;
 const coins=s.coins;pause(false);const exit=$('exit').onclick;exit();
 assert(mode==='report'&&ui.innerHTML.includes('作戦終了'),'endless voluntary completion');
 assert(s.coins-coins===(selecting?240:160)+20+40,'withdrawal payout');
 assert(s.chapter===0&&s.mission===0&&s.won===0,'withdrawal counted as story victory');
 const paid=s.coins;exit();assert(s.coins===paid,'withdrawal paid twice');
 assert(parseSave(JSON.stringify(s)).coins===paid&&parseSave(JSON.stringify(s)).records[0].withdrawn===true,'withdrawal save');
 logbook(()=>{});assert(ui.innerHTML.includes('作戦終了')&&!ui.innerHTML.includes('失敗'),'withdrawal journal mislabeled');
}
console.log('PASS: voluntary endless settlement during combat and perk choice, no victory, no duplicate');
for(const record of [{rule:6,win:false,withdrawn:'true'},{rule:6,win:true,withdrawn:true},{rule:8,win:false,withdrawn:true}]){
 let rejected=false;try{parseSave(JSON.stringify({...base,records:[{score:0,kills:0,...record}]}))}catch{rejected=true}
 assert(rejected,'invalid voluntary outcome accepted');
}
for(const win of [false,true])assert(parseSave(JSON.stringify({...base,records:[{rule:6,win,score:0,kills:0}]})).records[0].win===win,'legacy outcome rejected');
const run=(k,op=0,z=1,wing=0)=>{
 start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;echoOp=op;sector=z;if(wing===null)delete s.wing;else s.wing=wing;launch(0,k);
 const beforeCombatCoins=s.coins;
 for(let n=0;n<16000&&mode==='battle';n++){
 fire=true;keys.KeyQ=missile===0;keys.KeyH=hp<maxHP()*.6;keys.KeyB=hp<maxHP()*.4;keys.KeyJ=true;keys.KeyG=true;
 fight(.033,0,0);
 if(k===9&&op===7&&n===0)assert(enemies.some(e=>e.boss&&e.hp>0),'final boss removed by stale target');
 }
 assert(mode==='report'&&s.records[0].win,'mode failed '+k+'/'+op+'/'+z+' hp='+hp+' kills='+kills);
 assert(ui.innerHTML.includes('獲得合計 +'+(s.coins-beforeCombatCoins)+' C'),'victory report total');
 assert(s.chapter===0&&s.mission===0,'expansion changed main campaign');
 assert(parseSave(JSON.stringify(s)).records[0].rule===k,'new rule save lost');
 console.log('PASS expansion combat',k,op,z,elapsed);
};
run(7);run(8);for(let i=0;i<8;i++){run(9,i);assert(s.echo===i+1,'echo checkpoint')}
for(const z of [1,5,11]){run(10,0,z);assert(s.war.includes(z),'sector ownership')}
start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;launch(0,6);assert(!enemies.length,'uncounted endless enemies');fight(.033,0,0);assert(wave===1&&enemies.length>0,'first wave');
for(const e of enemies)space.remove(e.o);enemies=[];fight(.033,0,0);assert(picking&&s.bestWave===1,'perk checkpoint');

let perkView;const oldAppend=document.body.append;
document.body.append=d=>{if(d.id==='perk')perkView=d;else oldAppend(d)};
start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;s.wing=0;launch(0,6);
for(let target=1;target<=5;target++){
 for(let n=0;n<16000&&mode==='battle'&&!picking;n++){
  fire=true;keys.KeyQ=missile===0;keys.KeyH=hp<maxHP()*.7;keys.KeyB=hp<maxHP()*.5;keys.KeyJ=true;keys.KeyG=true;fight(.033,0,0);
 }
 assert(mode==='battle'&&picking&&wave===target,'endless wave failed '+target+' hp='+hp);
 assert(s.bestWave===target&&enemies.length===0,'wave recorded before victory');
 const action=perkView.children.find(b=>b&&typeof b.onclick==='function').onclick;
 action();assert(wave===target+1&&!picking,'perk did not advance exactly once');
 const state=JSON.stringify([wave,hp,pFire,pRate,regen,gauge,enemies.length]);action();
 assert(JSON.stringify([wave,hp,pFire,pRate,regen,gauge,enemies.length])===state,'duplicate perk applied');
 assert(s.chapter===0&&s.mission===0,'endless advanced story');
 console.log('PASS actual simulated endless wave',target);
}
// Settle the actual five-wave run, return through the report and restore its save.
const earnedKills=kills,earnedLoot=loot,earnedBase=5*80+kills*5;
const balanceBefore=s.coins,medalsBefore=(s.medals||[]).length;
pause(false);const settle=$('exit').onclick;settle();
assert(mode==='report'&&s.records[0].withdrawn===true,'actual run settlement report');
assert(s.coins-balanceBefore===earnedBase+earnedLoot+Math.round(earnedBase*.1*up('greed'))+(s.medals.length-medalsBefore)*150,'actual run reward accounting');
assert(s.records[0].kills===earnedKills&&s.bestWave===5,'actual run record lost');
assert(ui.innerHTML.includes('獲得合計 +'+(s.coins-balanceBefore)+' C')&&ui.innerHTML.includes('基本報酬　+'+earnedBase+' C'),'earned settlement displayed wrong total');
const settledSave=JSON.stringify(s),paidBalance=s.coins;
const returnToDeck=$('return').onclick;returnToDeck();
assert(mode==='deck'&&s.coins===paidBalance,'settled run failed to return');
returnToDeck();settle();
assert(mode==='deck'&&JSON.stringify(s)===settledSave,'old report or pause handler changed settled save');
start(parseSave(settledSave));mainOp=raidOp=false;launch(0,6);
assert(s.coins===paidBalance&&s.bestWave===5&&s.records[0].withdrawn,'settled save restoration');
assert(wave===0&&pFire===1&&pRate===1&&regen===0&&gauge===0&&loot===0&&!picking&&perkOptions===null,'new run retained old upgrades');
fight(.033,0,0);assert(wave===1&&enemies.length>0,'restored run did not restart wave one');
assert(s.chapter===0&&s.mission===0&&s.won===0,'settlement/relaunch advanced story');
console.log('PASS: actual five-wave combat settlement, report return, stale handlers, save restore and fresh sortie');
// Reopening the same wave selection must preserve its offered upgrades.
picking=true;showPerk();
const offered=perkView.children.filter(b=>b&&typeof b.onclick==='function').map(b=>b.textContent);
const stale=perkView.children.find(b=>b&&typeof b.onclick==='function').onclick;
pause(false);$('resume').onclick();showPerk();
assert(JSON.stringify(perkView.children.filter(b=>b&&typeof b.onclick==='function').map(b=>b.textContent))===JSON.stringify(offered),'pause rerolled upgrades');
const oldWave=wave;stale();assert(picking&&wave===oldWave,'stale perk after pause applied');
perkView.children.find(b=>b&&typeof b.onclick==='function').onclick();
assert(!picking&&wave===oldWave+1&&perkOptions===null,'resumed perk did not advance/clear choices');
launch(0,6);assert(perkOptions===null,'new sortie retained perk choices');
console.log('PASS: pause preserves offered upgrades, rejects stale selection and clears selection on accept/new sortie');
for(const option of [0,1,2,3,4]){
 launch(0,6);wave=1;picking=true;perkOptions=[option];hp=maxHP()-1;gauge=17;
 const before={hp,pFire,pRate,regen,gauge};showPerk();
 keys={KeyY:true,KeyH:true,KeyB:true,KeyJ:true,KeyG:true,KeyQ:true,KeyR:true,KeyF:true};
 const choose=perkView.children.find(b=>b&&typeof b.onclick==='function').onclick;
 choose();
 assert(Object.keys(keys).length===0,'queued battle actions survived perk selection');
 assert(wave===2&&!picking&&perkOptions===null,'perk transition '+option);
 assert(pFire===(option===0?before.pFire+.2:before.pFire),'fire perk '+option);
 assert(pRate===(option===1?before.pRate*.88:before.pRate),'rate perk '+option);
 assert(hp===(option===2?maxHP():before.hp),'repair clamp '+option);
 assert(gauge===(option===3?100:before.gauge),'burst perk '+option);
 assert(regen===(option===4?before.regen+1:before.regen),'regen perk '+option);
 const once=JSON.stringify([wave,hp,pFire,pRate,gauge,regen,enemies.length]);choose();
 assert(JSON.stringify([wave,hp,pFire,pRate,gauge,regen,enemies.length])===once,'double perk '+option);
}
console.log('PASS: all five upgrade effects, repair cap, unrelated stats and duplicate selection');
document.body.append=oldAppend;
assert(parseSave(JSON.stringify(s)).bestWave===5,'endless record roundtrip');


for(const selected of [0,1,2]){
 start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;s.wing=selected;s.bond={[selected]:7};launch(0,8);fight(.033,0,0);
 assert(ally&&space.children.includes(ally),'selected wing absent');
 const previous=ally;delete s.wing;
 const restored=parseSave(JSON.stringify(s));assert(restored.wing===undefined&&restored.bond[selected]===7,'solo save lost trust');
 launch(0,8);fight(.033,0,0);
 assert(!ally&&!space.children.includes(previous),'old wing survived solo launch');
 s.wing=selected;launch(0,8);fight(.033,0,0);
 assert(ally&&ally!==previous&&s.bond[selected]===7,'wing reselect failed');
}
run(8,0,1,null);assert(s.wing===undefined&&!ally,'solo sortie gained a wing');
console.log('PASS: all three wing spawn/dismiss/reselect paths, solo save trust and solo timed victory; mocked rendering');


start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;launch(0,8);
assert(SKILLS.KeyY&&!SKILLS.KeyT,'skill key conflicts with target selection');
let preventedSkill=false;
onkeydown({code:'KeyT',repeat:false,preventDefault(){}});
extras(0);assert(slowUntil===0&&!cds.KeyY,'target switch consumed time skill');
onkeydown({code:'KeyY',repeat:false,preventDefault(){preventedSkill=true}});
extras(0);assert(preventedSkill&&slowUntil===elapsed+5&&cds.KeyY>elapsed,'Y did not activate time skill');
console.log('PASS: T target selection does not cast; Y time skill casts independently');
const oldGet=document.getElementById,oldBodyAppend=document.body.append;
let skillPanel;
document.getElementById=id=>id==='nova'?skillPanel:oldGet(id);
document.body.append=d=>{if(d.id==='nova')skillPanel=d;else oldBodyAppend(d)};
for(const transition of ['fresh','leave','revision','owner','perk']){
 start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;launch(0,8);skillPanel=null;fight(.033,0,0);
 const button=skillPanel.children.find(b=>b.dataset.k==='KeyH');
 keys={};
 if(transition==='leave')mode='deck';
 if(transition==='revision')viewRevision++;
 if(transition==='owner')s={...s};
 if(transition==='perk')picking=true;
 let prevented=0,stopped=0;button.onpointerdown({preventDefault(){prevented++},stopPropagation(){stopped++}});
 assert(!!keys.KeyH===(transition==='fresh'),'stale skill input '+transition);
 assert(prevented===1&&stopped===1,'skill touch propagated');
 picking=false;
}

start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;launch(0,8);skillPanel=null;fight(.033,0,0);
const repairButton=skillPanel.children.find(b=>b.dataset.k==='KeyH'),burstButton=skillPanel.children.find(b=>b.dataset.k==='KeyG');
const touch={preventDefault(){},stopPropagation(){}};
enemies=[];drops=[];cds.KeyH=elapsed+1.2;gauge=99;keys={};extras(0);
assert(repairButton.disabled&&repairButton.textContent.includes('あと2秒'),'cooldown display');
assert(burstButton.disabled,'incomplete burst enabled');
repairButton.onpointerdown(touch);burstButton.onpointerdown(touch);assert(!keys.KeyH&&!keys.KeyG,'unavailable touch queued');
cds.KeyH=elapsed;gauge=100;extras(0);
assert(!repairButton.disabled&&!burstButton.disabled,'ready buttons disabled');
repairButton.onpointerdown(touch);burstButton.onpointerdown(touch);assert(keys.KeyH&&keys.KeyG,'ready touch rejected');
extras(0);assert(cds.KeyH>elapsed&&gauge===0,'ready skills not consumed');
assert(repairButton.disabled&&burstButton.disabled,'used buttons remained ready');
console.log('PASS: cooldown seconds, burst threshold, disabled input and ready/consumed transitions');

document.getElementById=oldGet;document.body.append=oldBodyAppend;
console.log('PASS: skill pointer ownership, stale view/save and perk rejection, default and propagation prevention');

console.log('PASS: expansion save validation, 8 operations, boss rush, timed battle, three threat tiers, endless wave transition; simulated combat and DOM, not browser');
`;
