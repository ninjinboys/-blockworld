// Run: node starfall/tests/regression.mjs /absolute/path/to/three.module.mjs
// Set STARFALL_TEST_CHOICE=1 to use the second option at every crossroads (default: 0).
// Three.js r160 module is supplied by the caller. DOM and renderer are mocked;
// this suite does not establish real-browser rendering or Firebase correctness.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(!process.argv[2])throw Error('Supply a local Three.js r160 module path');
if(!['0','1'].includes(process.env.STARFALL_TEST_CHOICE??'0'))throw Error('STARFALL_TEST_CHOICE must be 0 or 1');
const THREE=await import(pathToFileURL(resolve(process.argv[2])));
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('const $='),html.lastIndexOf('</script>'));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const setup=String.raw`
let randomSeed=Number(process.env.STARFALL_TEST_SEED||7331)>>>0;
const Math=Object.create(globalThis.Math);Math.random=()=>((randomSeed=(1664525*randomSeed+1013904223)>>>0)/4294967296);
console.log('simulation seed',process.env.STARFALL_TEST_SEED||7331);
let mock=new Proxy({},{get:()=>()=>mock}),els={}
let T={...THREE,WebGLRenderer:class{constructor(){return mock}}},document={createElement:()=>({getContext:k=>k==="2d"?mock:null,style:{},dataset:{},children:[],append(x){this.children.push(x)},remove(){}}),getElementById:k=>els[k]??={getContext:()=>mock,style:{},children:[],remove(){}},body:{prepend(){},append(){},style:mock},addEventListener(){}},requestAnimationFrame=()=>{},localStorage={},onresize,onkeydown,onblur,onkeyup,innerWidth=960,innerHeight=540,devicePixelRatio=1
`;
const checks=String.raw`
const campaignChoice=Number(process.env.STARFALL_TEST_CHOICE??0)
console.log('campaign choice',campaignChoice)
const click=id=>$(id).onclick()
ui.insertAdjacentHTML=()=>{}
if(!process.argv.includes('--branches-only'))for(let i=0;i<3;i++){
localStorage={};title();click('local');click('f'+i);click('skip');for(let j=0;j<120;j++)walk(.05,0,-1);interact();click('t'+i);$('callsign').value='TEST';click('ok')
for(let k=0;k<scripts[i].length;k++){
const count=chapterMissions(i,k).length;
for(let step=0;step<count;step++){
 board();click('story');if(mode==='decision'){click('choice'+campaignChoice);if(s.decisions[k]!==campaignChoice)throw Error('Campaign choice not committed '+i+'/'+k)};click('skip');frame(time*1000+16)
 for(let j=0;j<2500&&mode==='battle';j++){fire=rule!==2;keys.KeyQ=missile===0;keys.KeyR=warning===1&&charge<.6;keys.KeyF=hp<maxHP()*.35;fight(.033,0,0)}
 console.log(i,k,step,rule,mode,hp,guard,s.chapter,s.mission)
 if(mode!=='report'||s.chapter!==(step===count-1?k+1:k)||s.mission!==(step===count-1?0:step+1))throw Error('Chapter failed '+i+'/'+k)
 const checkpoint=parseSave(localStorage.starfall);
 if(JSON.stringify(checkpoint.enemyLog)!==JSON.stringify(s.enemyLog))throw Error('Enemy log checkpoint mismatch '+i+'/'+k+'/'+step);
 click('return');click('skip')
 if(k===0&&s.lv[2]===0&&s.coins>=100){shop();click('l2')}
 if(s.chapter<scripts[i].length){
  const fields=['chapter','mission','coins','xp','lv','weapon','owned','parts','fit','decisions','support','enemyLog','records'];
  const before=Object.fromEntries(fields.map(key=>[key,JSON.stringify(s[key])]));
  start(parseSave(localStorage.starfall));
  for(const key of fields)if(JSON.stringify(s[key])!==before[key])throw Error('Mission resume mismatch '+key+' '+i+'/'+k+'/'+step);
 }
}
}
if(mode!=='ending')throw Error('Missing campaign ending');console.log('end',mode,s.coins);
const finalLog=JSON.stringify(s.enemyLog);start(parseSave(localStorage.starfall));console.log(s.chapter,s.name);
if(JSON.stringify(s.enemyLog)!==finalLog)throw Error('Ending enemy log lost '+i);
console.log('PASS: validated campaign checkpoint saves and restored enemy log',i,Object.keys(s.enemyLog).length)
for(const ch of Object.keys(crossroads))if(s.decisions[ch]!==campaignChoice)throw Error('Campaign choice lost after restore '+i+'/'+ch)
console.log('PASS: campaign choices restored',i,JSON.stringify(s.decisions))

}
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
const sample={f:0,type:2,color:'#66aaff',name:'TEST',coins:123,lv:[0,0,0],map:[],decks:[],won:0,last:-1,sorties:0}
let storage={};localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]}
user=null;start({...sample});save();const guest=localStorage.starfall
// A closed session must never write its cloud progress into the guest slot.
user={uid:'alpha'};start({...sample,coins:999});title();user=null;save();assert(localStorage.starfall===guest,'title leaked cloud progress into guest slot')
// Login and recovery selection must not save a previous pilot into a new account.
let writes=[];fs={setDoc:async(ref,payload)=>writes.push([ref,payload])};docRef='beta';user={uid:'beta'}
storage['starfall-backup:beta']=JSON.stringify({...sample,coins:456})
recoverCloud({...sample},user);save();await queue;assert(writes.length===0,'recovery wrote before selection')
click('backup');await queue;assert(JSON.parse(writes[0][1].data).coins===456,'wrong backup restored');assert(!storage['starfall-backup:beta'],'successful backup was not cleared')
// A failed cloud write retains its exact snapshot; retry clears it.
fs={setDoc:async()=>{throw Error('offline')}};s.coins=789;save();await queue
assert(JSON.parse(storage['starfall-backup:beta']).coins===789,'pending data lost')
fs={setDoc:async()=>{}};save();await queue;assert(!storage['starfall-backup:beta'],'retry did not clear pending data')
localStorage.setItem=()=>{throw Error('full')};fs={setDoc:async()=>{throw Error('offline')}};save();await queue
assert(sync.includes('保存できませんでした'),'failed local backup falsely reported as saved')
// Invalid guest data must remain intact with no active save session.
user=null;localStorage.starfall='{broken';title();click('local');save();assert(mode==='save-error'&&localStorage.starfall==='{broken'&&s===null,'invalid guest save overwritten')
for(const raw of ['{}','[]',JSON.stringify({...sample,lv:[-1,0,0]})]){let rejected=false;try{parseSave(raw)}catch{rejected=true}assert(rejected,'malformed save accepted')}
assert(parseSave(JSON.stringify(sample)).coins===123,'legacy save rejected')
// Older accepted records may omit counters. Migration must create finite derived values.
for(let f=0;f<3;f++)for(const counters of [{},{won:7},{sorties:11},{won:7,sorties:11}]){
 const old={...sample,f,...counters};if(counters.won===undefined)delete old.won;if(counters.sorties===undefined)delete old.sorties;
 user=null;start(parseSave(JSON.stringify(old)));
 assert(s.won===(counters.won??0)&&s.sorties===(counters.sorties??0),'legacy counters not initialized');
 assert(s.xp===(counters.won??0)*120&&s.nextRaid===(counters.sorties??0)+3,'legacy derived progress is invalid');
 const expected=JSON.stringify([s.won,s.sorties,s.xp,s.nextRaid,s.chapter,s.mission,s.coins]);
 save();start(parseSave(localStorage.starfall));
 assert(JSON.stringify([s.won,s.sorties,s.xp,s.nextRaid,s.chapter,s.mission,s.coins])===expected,'legacy migration failed save roundtrip');
}
start(parseSave(JSON.stringify({...sample,won:7,sorties:11,xp:250,nextRaid:20})));
assert(s.xp===250&&s.nextRaid===20,'migration replaced existing progress');
console.log('PASS: missing legacy counters and derived progress across all factions, roundtrip and explicit-value preservation');

// Invalid optional progress/equipment must fail before guest/cloud recovery can autosave.
const brokenFields=[{chapter:31},{chapter:-1},{chapter:0,mission:99},{chapter:30,mission:1},{weapon:99},{weapon:1,owned:[0]},{parts:[999]},{parts:[0],fit:{推進:0}},{parts:[],fit:{装甲:0}},{difficulty:9},{sensitivity:0},{sorties:-1},{map:[42]},{decks:['bad']},{records:[null]},{event:{title:'bad',kind:99,stage:0}},{decisions:{6:9}}];
for(const fields of brokenFields){const raw=JSON.stringify({...sample,...fields});let rejected=false;try{parseSave(raw)}catch{rejected=true}assert(rejected,'invalid optional fields accepted '+JSON.stringify(fields));localStorage.starfall=raw;title();click('local');save();assert(s===null&&localStorage.starfall===raw,'invalid optional fields overwritten')}
for(let f=0;f<3;f++)for(let ch=0;ch<30;ch++)for(let stage=0;stage<missionPlans[scripts[f][ch][1]].length;stage++)assert(parseSave(JSON.stringify({...sample,f,chapter:ch,mission:stage})).mission===stage,'valid checkpoint rejected');
assert(parseSave(JSON.stringify({...sample,chapter:30,mission:0})).chapter===30,'completed campaign rejected');
for(const raw of ['{broken',JSON.stringify({...sample,chapter:31})]){
 user={uid:'beta'};start({...sample});storage['starfall-backup:beta']=raw;const priorWrites=writes.length;
 recoverCloud({...sample},user);save();await queue;assert(mode==='recovery-error'&&s===null&&storage['starfall-backup:beta']===raw&&writes.length===priorWrites,'invalid pending record was replaced or activated');click('back');assert(mode==='title','recovery error has no exit');
}
delete storage['starfall-backup:beta'];user=null;
console.log('PASS: all 405 checkpoint schemas, ending/legacy saves, invalid optional data and corrupt pending-record preservation');
// Touch ownership: a second finger must not steal or release a held control.
user=null;start({...sample});controls(false)
let st=$('stick');st.setPointerCapture=()=>{};st.getBoundingClientRect=()=>({left:0,top:0,width:112,height:112})
const pointer=(id,x=56,y=16)=>({pointerId:id,clientX:x,clientY:y,preventDefault(){}})
st.onpointerdown(pointer(1));assert(stick[1]===-1,'stick did not move')
st.onpointerdown(pointer(2,96,56));st.onpointerup(pointer(2));assert(stick[1]===-1,'second finger stole stick')
st.onpointercancel(pointer(1));assert(stick.every(n=>n===0),'cancel left movement stuck')
controls(true);let act=$('act');act.setPointerCapture=()=>{};near=false
act.onpointerdown(pointer(3));act.onpointerup(pointer(4));assert(fire,'unrelated finger released action')
act.onpointercancel(pointer(3));assert(!fire,'cancel left action held');controls(false)
let prevented=false;onkeydown({code:'Space',repeat:false,preventDefault(){prevented=true}});assert(prevented&&keys.Space,'space was not reserved for game');onkeyup({code:'Space'})
// Keyboard-only travel reaches the actual hangar interaction and registration.
for(let j=0;j<120;j++)walk(.05,0,-1)
assert(near,'walking did not reach hangar');s.name='';interact();assert(mode==='hangar','hangar interaction failed')
$('callsign').value='INPUT TEST';click('ok');assert(s.name==='INPUT TEST'&&mode==='deck','registration failed')
// Actual input-driven travel, including crossing districts and returning by different routes.
function walkTo(x,z){
 const p=hero.position,dx=x-p.x,dz=z-p.z;
 assert(Math.abs(dx)<.01||Math.abs(dz)<.01,'test route must follow one axis');
 const distance=Math.hypot(dx,dz);heading=Math.atan2(-dx,-dz);
 for(let left=distance;left>.0001;){const step=Math.min(.35,left);walk(step/7,0,-1);left-=step}
 assert(Math.hypot(p.x-x,p.z-z)<.02,'route blocked '+x+','+z+' at '+p.x+','+p.z);
}
for(let i=0;i<facilities.length;i++){
 deck();const [, ,x,z,spine=0]=facilities[i];hero.position.set(0,0,20);keys={};
 const crossing=carrierCrossings[i%3];walkTo(0,crossing);walkTo(spine,crossing);walkTo(spine,z);walkTo(x,z);
 assert(nearbyFacility===i,'unreachable room '+i);
 walkTo(spine,z);const returning=carrierCrossings[(i+1)%3];walkTo(spine,returning);walkTo(0,returning);walkTo(0,-10);
 assert(near&&mode==='deck','facility return route failed '+i);interact();assert(mode==='sortie','returned pilot cannot board '+i);
}
assert(facilities.length===36&&carrierSpines.length===3,'district room expansion missing');
for(const [, ,x,z,spine=0] of facilities){
 const sign=Math.sign(x-spine),probe=V(spine,0,z+3);
 moveOnDeck(probe,sign*10,0);assert(Math.abs(probe.x-spine)<3.6,'crossed room wall outside doorway');
 probe.set(spine,0,z);moveOnDeck(probe,x-spine,0);assert(Math.abs(probe.x-x)<.01,'doorway blocked');
 moveOnDeck(probe,0,6);assert(probe.z<z+2.2,'walked through console');
 probe.set(x,0,z);moveOnDeck(probe,sign*10,0);assert(Math.abs(probe.x-spine)<23.6,'escaped room hull');
 const camera=deckCamera(probe,probe.clone().add(V(sign*4,2.8,0)));assert(deckWalkable(camera.x,camera.z,false),'camera clipped hull');
}
// Large open areas connect to the same walkable world, without menu teleportation.
start({...sample,name:'TEST'});deck();hero.position.set(0,0,20);
walkTo(0,204);assert(nearbyPublic===0,'assembly concourse unreachable');interact();assert(mode==='facility','concourse guide absent');click('back');assert(Math.abs(hero.position.z-204)<.02,'guide moved pilot');
walkTo(-64,204);walkTo(-64,4);assert(nearbyPublic===2,'viewing gallery unreachable');
walkTo(-64,52);walkTo(64,52);walkTo(64,0);assert(nearbyPublic===1,'maintenance deck unreachable');
walkTo(64,-21);walkTo(82,-21);walkTo(82,-18.5);walkTo(82,-21);walkTo(64,-21);walkTo(64,204);walkTo(0,204);walkTo(0,-10);assert(near,'public loop cannot return to boarding');
for(const r of publicDecks){const p=V(r.x,0,r.z);moveOnDeck(p,r.w,0);assert(p.x<r.x+r.w/2,'escaped public deck side wall')}
deck();assert(nearbyPublic===null,'public interaction survived deck reset');onkeydown({code:'KeyM',repeat:false,preventDefault(){}});assert(mode==='pause','keyboard deck map unavailable');click('resume');
assert(!deckWalkable(50,-11),'parked aircraft has no collision');assert(!deckWalkable(-80,-8),'gallery bench has no collision');
assert(!deckWalkable(16,211),'plaza furniture has no collision');
console.log('PASS: 36 rooms, three crossing routes, public concourse/gallery/maintenance loop and boarding return');
hero.position.set(facilities[3][2],0,facilities[3][3]);s.chapter=1;facilityMenu(3);click('rec0');click('skip');click('back');assert(mode==='deck'&&hero.position.x===facilities[3][2]&&hero.position.z===facilities[3][3],'archive teleported pilot into cockpit')
board();click('log');click('rec0');click('skip');click('back');assert(mode==='sortie','cockpit logbook return changed')
console.log('PASS: all carrier doorways, wall/console/hull collision, camera bounds, archive return context')
// Third-person camera must not enter tall equipment, but should pass above low seats.
{
 assert(deckObstacles.every(o=>Number.isFinite(o.top)&&o.top>0),'obstacle missing camera height');
 const pilot=V(43.5,0,-11),desired=pilot.clone().add(V(3.8,2.8,0));
 const camera=deckCamera(pilot,desired);assert(camera.x<44,'camera entered parked aircraft');
 const engine=facilities[9],p=V(engine[2]-8,0,engine[3]-4),view=p.clone().add(V(3.8,2.8,0));
 assert(deckCamera(p,view).x<engine[2]-7.2,'camera entered engine machinery');
 const low=V(-80,0,-9.2),over=low.clone().add(V(0,2.8,3.8));
 assert(deckCamera(low,over).distanceTo(over)<.001,'low bench unnecessarily shortened camera');
 const eye=pilot.clone().add(V(0,1.74,0));assert(deckCamera(pilot,eye).distanceTo(eye)<.001,'first-person eye displaced');
 assert(pilot.x===43.5&&desired.x===47.3,'camera changed its inputs');
}
console.log('PASS: height-aware camera clearance around aircraft/machinery and above benches');

// A long carrier walk can resume from local saved data without resetting to the launch cradle.
{
 user=null;start({...sample,name:'RESUME'});hero.position.set(-64,0,204);heading=1.2;first=true;walk(0,0,0);save();
 const resumed=parseSave(localStorage.starfall);start(resumed);
 assert(hero.position.x===-64&&hero.position.z===204,'carrier location lost after reload');
 assert(Math.abs(heading-1.2)<.001&&first,'carrier view lost after reload');
 crewRoom();click('back');assert(hero.position.z===204,'crew menu lost resumed position');
 for(const [, ,x,z] of facilities){hero.position.set(x,0,z);walk(0,0,0);save();start(parseSave(localStorage.starfall));assert(hero.position.x===x&&hero.position.z===z,'facility restore failed '+x+','+z)}
 for(const location of [null,{},'invalid',{x:NaN,z:204,heading:0,first:false},{x:50,z:-11,heading:0,first:false},{x:9999,z:204,heading:0,first:false}]){
  start({...sample,name:'SAFE',deckLocation:location});assert(hero.position.x===0&&hero.position.z===-6,'invalid carrier position did not fall back safely');
 }
 start({...sample,name:'LEGACY'});assert(hero.position.z===-6,'legacy spawn changed');
 hero.position.set(64,0,0);walk(0,0,0);deck();save();start(parseSave(localStorage.starfall));assert(hero.position.z===-6,'sortie return restored stale exploration location');
 hero.position.set(64,0,204);deck({type:'click'});assert(hero.position.x===0&&hero.position.z===-6,'movie click event mistaken for stay-in-room option');
 start({...sample,name:'NEXT'});assert(hero.position.x===0&&hero.position.z===-6,'location leaked between pilots');
}
console.log('PASS: carrier location/view restoration, safe invalid/legacy fallback and sortie/account reset');
// Movement translates without steering the view, in both perspectives and combat.
{
 start({...sample,name:'STRAFE'});
 for(const perspective of [false,true])for(const angle of [0,Math.PI/2]){
  deck();first=perspective;heading=angle;hero.position.set(0,0,204);walk(0,0,0);const rotation=cam.quaternion.clone(),origin=hero.position.clone();
  walk(.1,1,0);const delta=hero.position.clone().sub(origin);
  assert(Math.abs(heading-angle)<1e-9&&cam.quaternion.angleTo(rotation)<1e-6,'deck movement changed gaze');
  assert(Math.abs(delta.x-Math.cos(angle)*.7)<1e-6&&Math.abs(delta.z+Math.sin(angle)*.7)<1e-6,'strafe did not follow view-relative right');
  hero.position.copy(origin);walk(.1,1,-1);assert(Math.abs(hero.position.distanceTo(origin)-.7)<1e-6,'diagonal movement faster than straight');
 }
 for(const perspective of [false,true]){
  launch(0,0);s.assist=false;first=perspective;heading=.4;tilt=.2;const beforeHeading=heading,beforeTilt=tilt;
  fight(.05,1,-1);assert(heading===beforeHeading&&tilt===beforeTilt,'flight movement changed gaze');
 }
 deck();hud.setPointerCapture=()=>{};heading=0;hud.onpointerdown({pointerId:40,clientX:200,clientY:150});hud.onpointermove({pointerId:40,clientX:240,clientY:150});assert(heading!==0,'screen drag no longer changes view');hud.onlostpointercapture();dragUntil=0;start({...sample});
}
console.log('PASS: view-independent movement in both perspectives, normalized strafing and separate drag look');
{
 deck();hud.setPointerCapture=()=>{};heading=0;
 hud.onpointerdown(pointer(51,100,100));hud.onpointermove(pointer(51,110,100));const once=heading;
 hud.onpointerdown(pointer(52,300,300));hud.onpointermove(pointer(52,340,300));assert(heading===once,'second finger stole look gesture');
 hud.onpointermove(pointer(51,120,100));assert(Math.abs(heading-once+.07*s.sensitivity)<1e-9,'owner look gesture jumped');
 const stopped=heading;hud.onpointerup(pointer(52));hud.onpointermove(pointer(51,130,100));assert(heading!==stopped,'unrelated finger released look');
 hud.onpointercancel(pointer(51));const cancelled=heading;hud.onpointermove?.(pointer(51,200,100));assert(heading===cancelled,'cancelled gesture still rotates view');
 hud.onpointerdown(pointer(53,100,100));pause(false);click('resume');const resumed=heading;hud.onpointermove?.(pointer(53,400,100));assert(heading===resumed,'paused gesture resumed unexpectedly');
 hero.position.set(0,0,204);walk(0,0,0);$('act').setPointerCapture=()=>{};$('act').onpointerdown(pointer(54));assert(mode==='facility','public-space touch guide unavailable');click('back');dragUntil=0;start({...sample});
}
console.log('PASS: single-owner look gesture, cancellation, pause reset and touch public-space guide');

// On foot, the left touch half belongs to movement, never to camera dragging.
{
 for(const perspective of [false,true]){
  deck();first=perspective;heading=.4;hero.position.set(0,0,204);walk(0,0,0);
  const rotation=cam.quaternion.clone();
  hud.onpointerdown({...pointer(61,w*.25,200),pointerType:'touch'});
  hud.onpointermove({...pointer(61,w*.4,250),pointerType:'touch'});
  walk(.1,1,-1);
  assert(heading===.4&&cam.quaternion.angleTo(rotation)<1e-6,'movement-side touch rotated walking view');
  hud.onpointerup(pointer(61));
  hud.onpointerdown({...pointer(62,w*.75,200),pointerType:'touch'});
  hud.onpointermove({...pointer(62,w*.8,200),pointerType:'touch'});
  assert(heading!==.4,'right-side walking look disabled');hud.onpointerup(pointer(62));
  const before=heading;
  hud.onpointerdown({...pointer(63,w*.8,200),pointerType:'touch',target:{closest:()=>({})}});
  hud.onpointermove(pointer(63,w*.9,200));assert(heading===before,'UI touch became look');hud.onpointerup(pointer(63));
 }
}
dragUntil=0;start({...sample});
console.log('PASS: walking touch movement area cannot own gaze in either perspective; right-side look retained');

// Pointer capture may fail when a touch has already ended or its element detached.
{
 deck();near=false;nearbyFacility=nearbyPublic=null;
 for(const id of ['stick','act','boost']){
  controls(id==='act');const b=$(id);b.setPointerCapture=()=>{throw Error('inactive pointer')};
  let escaped=false;try{b.onpointerdown(pointer(70))}catch{escaped=true}
  assert(!escaped,'capture failure escaped from '+id);
  assert(!fire&&!boost&&stick.every(v=>v===0),'capture failure activated '+id);
  b.setPointerCapture=()=>{};b.onpointerdown(pointer(71));
  assert(id==='stick'?stick[1]===-1:id==='act'?fire:boost,'capture failure blocked next '+id);
  b.onpointercancel(pointer(71));
 }
 controls(false);hud.setPointerCapture=()=>{throw Error('inactive pointer')};const before=heading;
 let escaped=false;try{hud.onpointerdown(pointer(72,w*.75,100))}catch{escaped=true}
 assert(!escaped,'look capture failure escaped');hud.onpointermove(pointer(72,w*.8,100));assert(heading===before,'failed capture changed gaze');
 hud.setPointerCapture=()=>{};hud.onpointerdown(pointer(73,w*.75,100));hud.onpointermove(pointer(73,w*.8,100));assert(heading!==before,'look did not recover');hud.onpointercancel(pointer(73));
 dragUntil=0;start({...sample});
}
console.log('PASS: failed touch capture cancels cleanly and subsequent movement/action/look gestures recover');

// Detached dialogue buttons must not finish abandoned scenes or skip the replacement line.
{
 start({...sample});let completed=0;
 movie(['first','second','third'],()=>{completed++});
 const oldNext=$('next').onclick,oldSkip=$('skip').onclick;
 oldNext();oldNext();assert(ui.innerHTML.includes('second')&&!ui.innerHTML.includes('third'),'detached next skipped a dialogue line');
 oldSkip();assert(completed===0,'detached skip completed a later line');
 click('next');const finishNext=$('next').onclick,finishSkip=$('skip').onclick;
 finishNext();finishSkip();finishNext();assert(completed===1,'movie completed more than once');
 movie(['abandoned'],()=>{completed++});const abandoned=$('skip').onclick;
 deck(true);abandoned();assert(mode==='deck'&&completed===1,'abandoned movie changed deck state');
 start({...sample,f:0,chapter:15,carrierLog:{'0-0-0':0,'0-0-1':0}});
 carrierEpisode(0,2);const oldCarrierSkip=$('skip').onclick;
 movie(['replacement'],()=>deck(true),'movie',null,1);oldCarrierSkip();
 assert(mode==='movie'&&carrierScene===1&&s.carrierLog['0-0-2']===undefined,'abandoned carrier movie marked read or replaced the current scene');
 const oldPilotNext=$('next').onclick;start({...sample,f:1});oldPilotNext();
 assert(mode==='deck'&&s.f===1,'old movie continued in a different pilot save');
}
console.log('PASS: stale dialogue buttons, completion exactly once, abandoned carrier scenes and pilot replacement');

// Public-space stories are faction-specific, choice-aware and do not grant repeatable rewards.
for(let faction=0;faction<3;faction++)for(let place=0;place<3;place++)for(let answer=0;answer<2;answer++){
 start({...sample,f:faction,chapter:0,carrierLog:{}});const r=publicDecks[place];hero.position.set(r.x,0,r.z);
 publicDeckMenu(place);click('carrierEpisode1');assert(mode==='facility','late scene unlocked early');
 click('carrierEpisode0');frame(time*1000+16);assert(bay.visible&&!fleet.visible&&carrierScene===place,'scene did not use its carrier location');
 assert(Math.abs(cam.position.x-r.x)<2&&Math.abs(cam.position.z-r.z)<6,'scene camera left public space');
 click('skip');click('later');assert(Object.keys(s.carrierLog).length===0,'deferred scene recorded a choice');
 click('carrierEpisode0');click('skip');const callback=$('carrierAnswer'+answer).onclick;click('carrierAnswer'+answer);callback();
 assert(s.carrierLog[carrierKey(place,0)]===answer,'initial choice missing');click('skip');
 s.chapter=6;publicDeckMenu(place);const progress=JSON.stringify([s.coins,s.xp,s.chapter,s.mission,s.fit]);
 click('carrierEpisode1');click('next');click('next');assert(ui.innerHTML.includes(carrierStories[faction][place][6][answer]),'follow-up ignored earlier choice');click('skip');
 assert(s.carrierLog[carrierKey(place,1)]===0,'follow-up read state missing');save();start(parseSave(localStorage.starfall));
 assert(s.carrierLog[carrierKey(place,0)]===answer&&s.carrierLog[carrierKey(place,1)]===0,'story save did not restore');
 publicDeckMenu(place);click('carrierEpisode0');click('skip');assert(mode==='facility','replay allowed changing saved choice');
 assert(JSON.stringify([s.coins,s.xp,s.chapter,s.mission,s.fit])===progress,'public scene changed rewards/progression');
 movie(['ordinary'],()=>deck(true));frame(time*1000+16);assert(carrierScene===null&&fleet.visible&&!bay.visible,'carrier camera leaked to ordinary movie');click('skip');
}
start({...sample,f:0,carrierLog:{'0-0-0':1,'0-0-1':0,'0-1-1':0,'1-0-0':0,'0-9-0':0,'0-2-0':'1'}});
assert(JSON.stringify(s.carrierLog)===JSON.stringify({'0-0-0':1,'0-0-1':0}),'invalid carrier story flags survived migration');
start({...sample});assert(Object.keys(s.carrierLog).length===0,'legacy save gained read scenes');
console.log('PASS: 18 public-space scenes, both choices, follow-up gates, replay, local cameras, save migration and no rewards');

for(let faction=0;faction<3;faction++)for(let place=0;place<3;place++)for(let answer=0;answer<2;answer++){
 start({...sample,f:faction,chapter:15,carrierLog:{}});
 assert(!carrierStoryOpen(place,2),'late scene accepted missing earlier episodes');
 s.carrierLog[carrierKey(place,0)]=answer;assert(!carrierStoryOpen(place,2),'late scene skipped follow-up');
 s.carrierLog[carrierKey(place,1)]=0;s.chapter=14;assert(!carrierStoryOpen(place,2),'late scene unlocked before chapter 16');
 s.chapter=15;assert(carrierStoryOpen(place,2)&&carrierUnread(place),'late scene not announced');
 const before=JSON.stringify([s.coins,s.xp,s.chapter,s.mission,s.fit]);
 publicDeckMenu(place);click('carrierEpisode2');frame(time*1000+16);
 assert(carrierScene===place&&bay.visible&&!fleet.visible,'late scene camera escaped carrier');
 click('next');click('next');click('next');assert(ui.innerHTML.includes(carrierLateStories[faction][place][2][answer]),'late scene lost choice callback');click('skip');
 assert(s.carrierLog[carrierKey(place,2)]===0&&!carrierUnread(place),'late read marker missing');
 save();start(parseSave(localStorage.starfall));assert(s.carrierLog[carrierKey(place,2)]===0,'late read marker lost on restore');
 publicDeckMenu(place);click('carrierEpisode2');click('skip');assert(mode==='facility','late replay failed');
 assert(JSON.stringify([s.coins,s.xp,s.chapter,s.mission,s.fit])===before,'late scene changed progression/rewards');
}
start({...sample,f:0,chapter:15,carrierLog:{'0-0-2':0,'0-1-0':1,'0-1-2':0,'0-2-0':1,'0-2-1':0,'0-2-2':1}});
assert(s.carrierLog['0-0-2']===undefined&&s.carrierLog['0-1-2']===undefined&&s.carrierLog['0-2-2']===undefined,'orphan or invalid late flags survived migration');
start({...sample});
console.log('PASS: nine chapter-16 carrier episodes, both historical choices, gates, local camera, save/replay and no rewards');
// Rendering pause/map/settings must not replace the live flight pose with the menu preview pose.
{
 const pose=()=>JSON.stringify([pos.toArray(),ship.quaternion.toArray(),cam.position.toArray(),cam.quaternion.toArray(),hp,elapsed,guard,enemies.map(e=>e.o.position.toArray()),bay.visible,space.visible,cockpit.visible]);
 for(const map of [false,true])for(const perspective of [false,true]){
  start({...sample});launch(0,0);first=perspective;s.assist=false;pos.set(137,25,-240);frame(time*1000+16);const before=pose();
  pause(map);for(let n=0;n<3;n++)frame(time*1000+16);assert(pose()===before,'pause rendering changed live battle pose');
  click('settings');frame(time*1000+16);click('difficulty0');frame(time*1000+16);assert(pose()===before,'settings rendering changed live battle pose');
  click('closeSettings');assert(mode==='battle'&&pose()===before,'settings resume displaced battle');const previous=pos.clone();frame(time*1000+16);assert(pos.distanceTo(previous)>0&&pos.distanceTo(previous)<5,'resumed flight jumped instead of continuing');
 }
 start({...sample});deck();hero.position.set(-64,0,204);walk(0,0,0);frame(time*1000+16);const camera=cam.position.clone(),pilot=hero.position.clone();
 pause(false);frame(time*1000+16);assert(cam.position.distanceTo(camera)<1e-9&&hero.position.distanceTo(pilot)<1e-9&&bay.visible,'carrier pause lost the active scene');click('resume');
 start({...sample});
}
console.log('PASS: rendered pause/map/settings preserve ship, camera, enemies, timers and carrier scene');
// Parts change real stats, purchased parts re-equip for free, power budget rejects overload.
s.coins=5000;s.fit={};s.parts=[];s.type=2;const hpBefore=maxHP();fitting();click('part0');assert(maxHP()===hpBefore+45,'armor effect missing')
let coins=s.coins;click('part0');assert(s.coins===coins,'owned module charged twice')
click('part4');click('part10');click('part13');assert(loadoutLoad(s.fit)<=capacity(),'power budget exceeded')
const fitBefore=JSON.stringify(s.fit);click('part16');assert(JSON.stringify(s.fit)===fitBefore,'overload accepted')
s.sorties=20;s.nextRaid=20;s.event=null;checkRaid();assert(s.event&&s.nextRaid>=23&&s.nextRaid<=26,'raid schedule failed')
let pending=JSON.stringify(s.event);checkRaid();assert(JSON.stringify(s.event)===pending,'pending event rerolled')
board();click('raid');click('skip');let chapter=s.chapter;finish(true);assert(s.chapter===chapter&&s.raidWins===0&&s.event.stage===1,'first incident stage skipped');
board();click('raid');click('skip');finish(true);assert(s.chapter===chapter&&s.raidWins===1&&!s.event,'raid result corrupted story');
for(let kind=0;kind<incidents.length;kind++){
 start({...sample,event:{kind,stage:0,title:incidents[kind].title},nextRaid:0,lv:[1,1,1]});
 for(let stage=0;stage<2;stage++){
  board();click('raid');click('skip');assert(activeMission.title===incidents[kind].steps[stage].title,'wrong incident stage');
  if(stage===0){finish(false);assert(s.event.stage===0&&s.chapter===0,'failed event advanced');click('again')}
  for(let n=0;n<2500&&mode==='battle';n++){fire=rule!==2;keys.KeyQ=missile===0;keys.KeyF=hp<maxHP()*.35;fight(.033,0,0)}
  assert(mode==='report'&&s.records[0].win,'incident not completable '+kind+'/'+stage);
  const earned=s.coins,won=s.won;finish(true);assert(s.coins===earned&&s.won===won,'duplicate finish paid twice');
  assert(s.chapter===0&&s.mission===0,'event advanced main chapter');
  save();start(JSON.parse(localStorage.starfall));
  if(stage===0)assert(s.event.stage===1&&s.raidWins===0,'incident checkpoint lost');
  else assert(!s.event&&s.raidWins===1&&s.nextRaid>s.sorties,'incident resolution/cooldown failed');
 }
}
start({...sample,event:{title:'母艦接近警報',rule:4}});board();click('raid');click('skip');assert(rule===4,'legacy alert changed');finish(true);assert(!s.event&&s.raidWins===1,'legacy alert migration failed');
start({...sample,playSeconds:-1,battleSeconds:null});assert(s.playSeconds===0&&s.battleSeconds===0,'time migration failed');
mode='deck';trackPlaytime(.1);mode='battle';trackPlaytime(.1);const played=s.playSeconds;mode='pause';trackPlaytime(50);mode='battle';document.hidden=true;trackPlaytime(.1);document.hidden=false;assert(s.playSeconds===played&&s.battleSeconds===.1,'inactive time counted');save();start(JSON.parse(localStorage.starfall));assert(s.playSeconds===played,'playtime not restored');
console.log('PASS: all three two-stage incidents, failure/retry, checkpoint reload, legacy alert, cooldown, single reward and active playtime');
s.parts=[0];

s.xp=710;assert(rankLevel()===2,'rank threshold failed');save();const restored=JSON.parse(localStorage.starfall);start(restored);assert(s.parts.includes(0)&&rankLevel()===2,'expanded save lost progress')
start({...sample,chapter:6,mission:2});save();start(JSON.parse(localStorage.starfall));assert(s.chapter===6&&s.mission===2,'mission checkpoint not restored')
board();click('story');if(mode==='decision')click('choice0');click('skip');finish(false);assert(s.chapter===6&&s.mission===2,'failure advanced campaign');click('again');finish(true);assert(s.chapter===6&&s.mission===3,'retry did not advance one mission');
start({...sample,chapter:6});assert(s.chapter===6&&s.mission===0,'old completed chapters not preserved')
// Authored opening routes retain checkpoint lengths and supply actual world targets.
const openingTitles=new Set();
for(let f=0;f<3;f++)for(let ch=0;ch<4;ch++){
 start({...sample,f,chapter:ch,mission:0});const missions=chapterMissions(f,ch);
 assert(missions.length===4,'opening chapter length changed');
 for(let stage=0;stage<missions.length;stage++){
  const m=missions[stage];openingTitles.add(m.title);assert(m.brief.length>35&&m.after.length>30,'opening narrative missing');
  s.mission=stage;mainOp=true;launch(0,m.rule);assert(activeMission.title===m.title,'wrong briefing context captured');
  if(m.rule===2){assert(beacons.length===3,'survey targets missing');beacons.forEach((b,i)=>assert(b.userData.label===m.survey[i].label&&b.position.distanceTo(V(...m.survey[i].position))<.001,'survey target mismatch'))}
  if(m.rule===4)assert(activeMission.escortName&&escort,'named escort missing');
 }
}
assert(openingTitles.size===48,'opening mission titles duplicated');
mainOp=false;launch(0,2);assert(activeMission===null&&beacons[0].userData.label==='中継点 1','story context leaked into free mission');
start({...sample,f:0,chapter:1});logbook();click('rec0');for(let page=0;page<7;page++){assert(mode==='movie','replay ended too early');click('next')}assert(mode==='movie','last authored page missing');click('next');assert(mode==='archive','replay failed to return');

for(let f=0;f<3;f++){
 start({...sample,f,chapter:2,mission:2});save();start(parseSave(localStorage.starfall));assert(s.chapter===2&&s.mission===2,'third chapter checkpoint changed');
 const missions=chapterMissions(f,2);assert(missions.map(m=>m.rule).join(',')===missionPlans[scripts[f][2][1]].join(','),'authored third chapter changed required rules');
 s.chapter=3;s.mission=0;logbook();click('rec2');
 for(let n=0;n<8;n++){assert(mode==='movie'&&ui.innerHTML.includes(n%2?missions[Math.floor(n/2)].after:missions[Math.floor(n/2)].title),'third chapter replay page mismatch '+f+'/'+n);click('next')}
 assert(mode==='archive','third chapter replay did not return');
}
for(let f=0;f<3;f++){
 start({...sample,f,chapter:3,mission:1});save();start(parseSave(localStorage.starfall));
 assert(s.chapter===3&&s.mission===1,'fourth chapter checkpoint changed');
 const missions=chapterMissions(f,3);assert(missions.map(m=>m.rule).join(',')===missionPlans[scripts[f][3][1]].join(','),'fourth chapter rule order changed');
 s.chapter=4;s.mission=0;logbook();click('rec3');
 for(let n=0;n<8;n++){assert(mode==='movie'&&ui.innerHTML.includes(n%2?missions[Math.floor(n/2)].after:missions[Math.floor(n/2)].title),'fourth chapter replay missing');click('next')}
 assert(mode==='archive','fourth chapter replay return failed');
}
console.log('PASS: 48 authored openings, named survey/escort targets, free-mission isolation and complete replay')
// Both choices at every authored crossroads preserve mission count, vary routes and survive reload.
for(const ch of [6,12,18])for(let choice=0;choice<2;choice++){
 start({...sample,chapter:ch,mission:0,decisions:{},lv:[1,1,1]});board();click('story');assert(mode==='decision','decision not presented');click('choice'+choice);click('skip');
 assert(rule===crossroads[ch].options[choice].rules[0],'chosen route not launched');save();start(JSON.parse(localStorage.starfall));assert(s.decisions[ch]===choice,'decision not saved');
 assert(chapterMissions(0,ch).length===missionPlans[scripts[0][ch][1]].length,'choice changed checkpoint count');
 let total=chapterMissions(0,ch).reduce((n,_,i)=>n+storyPay(ch,i),0);assert(total===200+ch*60,'chapter reward budget inflated')
 for(let stage=0;stage<chapterMissions(0,ch).length;stage++){
  board();click('story');click('skip');
  for(let n=0;n<2500&&mode==='battle';n++){fire=rule!==2;keys.KeyQ=missile===0;keys.KeyR=warning===1&&charge<.6;keys.KeyF=hp<maxHP()*.35;fight(.033,0,0)}
  assert(mode==='report'&&(s.chapter>ch||s.mission===stage+1),'branch mission failed '+ch+'/'+choice+'/'+stage+' hp='+hp+' mode='+mode+' chapter='+s.chapter+' mission='+s.mission);click('return');click('skip')
 }
 assert(s.chapter===ch+1,'branch did not finish chapter')

}
start({...sample,chapter:4});crewRoom();click('crew0');mainOp=false;launch(0,0);hp=maxHP()-50;useSupport();assert(hp===maxHP()-15&&supportUsed,'repair support failed');useSupport();assert(hp===maxHP()-15,'support reused')
s.support=1;launch(0,0);shield=0;useSupport();assert(shield===maxShield(),'shield transfer failed')
s.support=2;launch(0,0);missile=5;evade=4;useSupport();assert(missile===0&&evade===0,'reload support failed')
start({...sample,chapter:0});crewRoom();click('crew2');assert(s.support===0,'locked crew selected')

// Crew conversations preserve the existing portrait renderer and never mutate campaign/economy.
for(let f=0;f<3;f++)for(let answer=0;answer<2;answer++){
 start({...sample,f,chapter:29,crewLog:{}});const campaign=JSON.stringify([s.chapter,s.mission,s.coins,s.xp,s.support]);
 crewRoom();click('journal');assert(mode==='crewJournal','crew journal unreachable');
 for(let i=0;i<crewStories.length;i++){
  const e=crewStories[i];assert(crewStoryOpen(i),'sequential story blocked '+i);
  click('episode'+i);assert(mode==='movie'&&ui.innerHTML.includes('id=face')&&ui.innerHTML.includes('談話室の記録'),'portrait/caption missing');
  click('next');assert(mode==='movie','second dialogue page missing');click('next');assert(mode==='crewChoice','choice missing');
  if(i===0){click('later');assert(s.crewLog[i]===undefined,'deferred conversation marked read');click('episode'+i);click('skip')}
  click('answer'+answer);assert(s.crewLog[i]===answer,'answer not recorded');click('skip');
  save();start(JSON.parse(localStorage.starfall));assert(s.crewLog[i]===answer,'answer not restored');crewJournal();click('episode'+i);
  click('next');click('next');assert(mode==='movie'&&ui.innerHTML.includes(e.options[answer][1]),'replay used wrong outcome');click('next');assert(mode==='crewJournal','replay return lost');
 }
 assert(JSON.stringify([s.chapter,s.mission,s.coins,s.xp,s.support])===campaign,'crew story changed campaign/economy/support');
 click('back');assert(mode==='crew','journal return lost');click('back');assert(mode==='deck','lounge exit lost');
}
start({...sample,chapter:0});assert(Object.keys(s.crewLog).length===0,'legacy save gained read flags');crewJournal();click('episode3');assert(mode==='crewJournal'&&s.crewLog[3]===undefined,'locked crew story opened');
start({...sample,chapter:29});crewJournal();click('episode1');assert(mode==='crewJournal','prior chapter of crew story bypassed');
start({...sample,crewLog:{0:0,1:1,2:9,3:'0',99:1}});assert(JSON.stringify(s.crewLog)===JSON.stringify({0:0,1:1}),'invalid crew flags accepted');
console.log('PASS: nine crew episodes, both outcomes across three factions, locks, defer/replay, legacy migration, save restore and economy isolation');

// Loadouts are snapshots, validate ownership/power atomically, and never charge or progress story.
start({...sample,type:0,weapon:1,owned:[0,1],parts:[0,1,4,7,10],fit:{装甲:1,推進:4,索敵:7,防壁:10}});
assert(s.loadouts.length===0,'legacy save fabricated loadouts');const originalCoins=s.coins,originalChapter=s.chapter;
fitting();click('loadouts');$('loadoutName0').value='<巡航&重装>';click('storeLoadout0');assert(s.loadouts[0].weapon===1&&s.loadouts[0].fit.装甲===1,'snapshot not stored');
s.fit.装甲=0;assert(s.loadouts[0].fit.装甲===1,'saved fit aliased current fit');s.type=1;loadouts();let before=JSON.stringify([s.fit,s.weapon]);click('applyLoadout0');assert(JSON.stringify([s.fit,s.weapon])===before&&$('loadoutStatus').textContent.includes('電力'),'overloaded preset partially applied');
s.type=0;loadouts();click('applyLoadout0');assert(s.fit.装甲===1&&s.weapon===1,'valid preset failed');s.fit.装甲=0;assert(s.loadouts[0].fit.装甲===1,'applied preset aliased snapshot');
s.fit={装甲:0};s.weapon=0;loadouts();$('loadoutName1').value='軽量';click('storeLoadout1');s.fit={};click('applyLoadout1');assert(s.fit.装甲===0&&s.weapon===0,'second preset not applied');
$('loadoutName2').value='予備';click('storeLoadout2');save();start(JSON.parse(localStorage.starfall));assert(s.loadouts.length===3&&s.loadouts[0].name==='<巡航&重装>','preset reload lost slots/name');loadouts();assert(ui.innerHTML.includes('&lt;巡航&amp;重装>'),'preset name was not escaped');
for(const invalid of [{name:'bad',weapon:2,fit:{}},{name:'bad',weapon:0,fit:{装甲:17}},{name:'bad',weapon:0,fit:{装甲:999}},{name:'bad',weapon:0,fit:[]},null]){
 s.loadouts[2]=invalid;loadouts();before=JSON.stringify([s.fit,s.weapon]);click('applyLoadout2');assert(JSON.stringify([s.fit,s.weapon])===before,'invalid/unowned preset altered fit');
}
assert(s.coins===originalCoins&&s.chapter===originalChapter,'preset charged or advanced story');click('back');assert(mode==='fitting','preset return failed');
start({...sample,loadouts:'bad'});assert(Array.isArray(s.loadouts)&&s.loadouts.length===0,'malformed preset container crashed migration');
console.log('PASS: three named loadouts, snapshot isolation, power/ownership validation, save restore, escaping and free atomic switching');

// Tactical overview uses live objectives, without exposing normal enemies beyond radar or filling fog.
start({...sample,chapter:2,mission:0});mainOp=true;raidOp=false;launch(1,2);const fog=JSON.stringify([s.map,s.decks]);
const originalBrief=activeMission.brief;assert(objectiveStatus().includes(activeMission.survey[0].label),'next survey target absent');assert(!objectiveStatus(true).includes(activeMission.survey[0].label),'compact HUD includes long target label');
enemies[0].o.position.copy(pos).add(V(range()+10,0,0));enemies[1].o.position.copy(pos).add(V(0,0,-20));
assert(!tacticalContacts().some(t=>t.position===enemies[0].o.position)&&tacticalContacts().some(t=>t.position===enemies[1].o.position),'radar filtering wrong');
const nearPoint=tacticalPoint(pos.clone().add(V(60,0,0)),pos);assert(nearPoint.x===194&&nearPoint.y===100&&!nearPoint.edge,'map projection wrong');
for(const offset of [V(10000,0,10000),V(-10000,0,-10000),V(0,0,-10000)]){const p=tacticalPoint(pos.clone().add(offset),pos);assert(p.edge&&p.x>=26&&p.x<=334&&p.y>=35&&p.y<=165,'offscreen target not bounded')}
const elapsedBefore=elapsed,healthBefore=hp;pause(true);assert(mode==='pause'&&ui.innerHTML.includes(originalBrief)&&ui.innerHTML.includes(activeMission.title),'paused briefing absent');frame(time*1000+100);assert(elapsed===elapsedBefore&&hp===healthBefore,'paused map advanced battle');assert(JSON.stringify([s.map,s.decks])===fog,'map display filled exploration');click('resume');assert(mode==='battle'&&activeMission.brief===originalBrief,'resume lost sortie');
beacons.shift();collected=1;assert(tacticalContacts().filter(t=>t.color==='#ffce54').length===2&&objectiveStatus().includes('1 / 3'),'collected target remains mapped');
mainOp=false;launch(0,4);guard=73;elapsed=31;assert(objectiveStatus().includes('73%')&&objectiveStatus().includes('残り 0 秒')&&tacticalContacts().some(t=>t.position===escort.position),'escort status absent');
launch(0,5);assert(objectiveStatus().includes('護衛残り 2 機'),'boss barrier count wrong');phase=1;assert(objectiveStatus().includes('第2防壁'),'boss phase wrong');barrier=false;enemies[0].hp=enemies[0].max/2;assert(objectiveStatus().includes('50%'),'boss health missing');
launch(0,0);kills=9;assert(objectiveStatus()==='撃墜 8 / 8 機','kill progress exceeds target');launch(0,1);elapsed=100;assert(objectiveStatus().includes('残り 0 秒'),'survival time negative');
console.log('PASS: live briefing, pause/resume, six objective statuses, map projection/radar/edge markers and fog preservation');

// Command ships require two fixed shield generators; protection applies to every weapon.
for(let weapon=0;weapon<3;weapon++){
 start({...sample,weapon,owned:[0,1,2],assist:false});mainOp=false;raidOp=false;launch(0,3);
 const boss=enemies.find(e=>e.boss);enemies=enemies.filter(e=>e.boss||e.generator);const life=boss.hp;
 fire=true;keys.KeyQ=true;fight(.016,0,0);assert(boss.hp===life&&barrier&&locked!==boss,'protected boss damaged/locked');
 const node=enemies.find(e=>e.generator),fixed=node.o.position.clone();pos.set(2000,0,0);fire=false;fight(.016,0,0);assert(node.o.position.equals(fixed),'fixed generator teleported');
 assert(tacticalContacts().filter(t=>t.label==='防壁装置').length===2,'distant generator missing from map');
}
for(let f=0;f<3;f++)for(let sector=0;sector<3;sector++){
 start({...sample,f,type:f,lv:[1,1,1]});mainOp=false;raidOp=false;launch(sector,3);let exposed=false;
 for(let n=0;n<2500&&mode==='battle';n++){
  const boss=enemies.find(e=>e.boss);if(enemies.some(e=>e.generator))assert(barrier&&boss.hp===boss.max,'shield phase bypassed');else{exposed=true;assert(!barrier&&!boss.shieldVisual.visible,'shield remained after generators')}
  fire=true;keys.KeyQ=missile===0;keys.KeyR=warning===1&&charge<.6;keys.KeyF=hp<maxHP()*.35;fight(.033,0,0);
 }
 assert(exposed&&mode==='report'&&s.records[0].win&&s.chapter===0,'generator battle not completable '+f+'/'+sector);
}
console.log('PASS: protected boss for all weapons, fixed/mapped generators, shield release and nine frame/sector combat completions');

// Manual target selection is steering/acquisition preference, never an off-axis hit.
{
start({...sample,assist:false});mainOp=false;raidOp=false;launch(0,3);
const candidates=targetCandidates();assert(candidates.length>=2&&candidates.every(e=>!e.boss),'protected boss selectable');
for(const e of candidates){click('target');assert(selectedTarget===e,'target cycle order wrong')};click('target');assert(selectedTarget===null,'cycle did not return to automatic');
let prevented=false;onkeydown({code:'KeyT',repeat:false,preventDefault(){prevented=true}});assert(prevented&&selectedTarget===candidates[0],'keyboard target control failed');const held=selectedTarget;onkeydown({code:'KeyT',repeat:true,preventDefault(){}});assert(selectedTarget===held,'held key cycled repeatedly');
pause(false);const beforePaused=selectedTarget;cycleTarget();assert(selectedTarget===beforePaused,'pause changed target');click('resume');assert(selectedTarget===beforePaused,'resume discarded target');
selectedTarget=enemies.find(e=>!e.boss&&!e.generator);selectedTarget.o.position.set(2000,0,0);validateSelectedTarget();assert(selectedTarget===null,'lost radar target retained');
selectedTarget=enemies.find(e=>e.generator);selectedTarget.hp=0;validateSelectedTarget();assert(selectedTarget===null,'destroyed target retained');
launch(0,0);const rear=enemies[0],frontEnemy=enemies[1];rear.o.position.set(0,0,100);frontEnemy.o.position.set(0,0,-100);enemies[2].o.position.set(100,0,0);selectedTarget=rear;const rearHP=rear.hp;fire=true;fight(.016,0,0);assert(rear.hp===rearHP&&locked!==rear,'selected rear target damaged through hull');
launch(0,0);const chosen=enemies[1];enemies[0].o.position.set(0,0,-100);chosen.o.position.set(8,0,-100);enemies[2].o.position.set(100,0,0);selectedTarget=chosen;fire=true;fight(.016,0,0);assert(locked===chosen&&chosen.hp<chosen.max,'in-cone selected target not prioritized');
launch(0,0);selectedTarget=enemies[0];selectedTarget.o.position.set(80,20,-100);s.assist=true;heading=tilt=0;dragUntil=0;guidance(.1,0,0);assert(heading<0&&tilt>0,'assist did not steer toward chosen target');const heldHeading=heading;guidance(.1,1,0);assert(heading===heldHeading,'manual stick did not override guidance');
launch(0,2);assert(selectedTarget===null&&$('target').disabled,'survey inherited manual target');cycleTarget();assert(selectedTarget===null,'survey target order overridden');
console.log('PASS: target cycling, keyboard repeat/pause, radar-loss/death reset, aiming cone and manual-steering precedence');
}

// Rail penetration must not damage known structures beyond weapon range.
{
 for(const distance of [100,1000]){
  start({...sample,weapon:1,owned:[0,1],assist:false});mainOp=false;raidOp=false;launch(0,3);
  const generators=enemies.filter(e=>e.generator),primary=generators[0],secondary=generators[1];
  primary.o.position.set(0,0,-80);secondary.o.position.set(0,0,-distance);
  for(const e of enemies)if(!e.generator)e.o.position.set(200,0,-100);
  selectedTarget=primary;const life=secondary.hp;fire=true;cool=0;keys={};fight(.016,0,0);
  assert(locked===primary,'rail test did not acquire primary target');
  assert(distance===100?secondary.hp<life:secondary.hp===life,'rail penetration ignored range');
 }
}
console.log('PASS: rail penetration affects nearby structures and excludes out-of-range structures');

// Escape closes pause/map without inheriting movement or repeated key actions.
{
 start({...sample});mainOp=false;raidOp=false;launch(0,0);
 const before={elapsed,hp,chapter:s.chapter,mission:s.mission};
 keys.KeyW=true;fire=boost=true;stick=[1,1];
 onkeydown({code:'Escape',repeat:false,preventDefault(){}});assert(mode==='pause','Escape did not pause');
 onkeydown({code:'Escape',repeat:true,preventDefault(){}});assert(mode==='pause','held Escape resumed');
 onkeydown({code:'Escape',repeat:false,preventDefault(){}});assert(mode==='battle','Escape did not resume battle');
 assert(!fire&&!boost&&!keys.KeyW&&stick.every(v=>v===0),'resume inherited held input');
 assert(elapsed===before.elapsed&&hp===before.hp&&s.chapter===before.chapter&&s.mission===before.mission,'pause changed sortie');
 pause(true);onkeydown({code:'Escape',repeat:false,preventDefault(){}});assert(mode==='battle','map did not resume battle');
 deck();pause(false);onkeydown({code:'Escape',repeat:false,preventDefault(){}});assert(mode==='deck','pause did not resume carrier');
}
console.log('PASS: Escape pause/map resume, repeat suppression, cleared input and unchanged sortie');

// Browser shortcuts/IME must not steer; resuming must not re-arm a held key.
{
 const key=(code,extra={})=>({code,repeat:false,preventDefault(){this.prevented=true},...extra});
 for(const battle of [false,true]){
  start({...sample});battle?launch(0,0):deck();
  for(const extra of [{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true},{keyCode:229},{target:{isContentEditable:true}},{target:{closest:()=>({})}}]){
   const event=key('KeyW',extra);onkeydown(event);
   assert(!keys.KeyW&&!event.prevented,'non-game typing or shortcut consumed');
  }
  const normal=key('KeyW');onkeydown(normal);assert(keys.KeyW&&normal.prevented,'normal movement rejected');
  onkeydown(key('KeyW',{repeat:true}));assert(keys.KeyW,'held movement stopped');
  pause(false);click('resume');onkeydown(key('KeyW',{repeat:true}));assert(!keys.KeyW,'held key re-armed after pause');
  onkeyup(key('KeyW'));onkeydown(key('KeyW'));assert(keys.KeyW,'fresh movement after resume rejected');
  onkeyup(key('KeyW'));assert(!keys.KeyW,'movement release ignored');
  const pov=first;onkeydown(key('KeyV',{ctrlKey:true}));assert(first===pov,'shortcut changed perspective');
  onkeydown(key('KeyV'));assert(first!==pov,'normal perspective switch rejected');
  onblur();assert(mode==='pause','blur failed to pause');click('resume');
  for(const code of ['KeyW','Space','ShiftLeft','KeyQ','KeyR']){onkeydown(key(code,{repeat:true}));assert(!keys[code],'blur-resume inherited '+code);}
 }
}
console.log('PASS: shortcuts/IME/editable targets isolated, held repeats do not re-arm after pause/blur, normal controls preserved');

{
 start({...sample,type:0,parts:[1,4,7,10],fit:{装甲:1,推進:4,索敵:7,防壁:10}});
 outfit();$('callsign').value='入力中の機体名';const before=JSON.stringify(s.fit),coins=s.coins;
 click('t1');assert(s.type===0&&JSON.stringify(s.fit)===before&&s.coins===coins,'rejected frame mutated equipment');
 assert($('outfitStatus').textContent.includes('18 / 機体容量 15'),'power rejection not visibly explained');
 assert($('callsign').value==='入力中の機体名','rejection discarded typed name');
 delete s.fit.防壁;outfit();$('callsign').value='入力中の機体名';click('t1');
 assert(s.type===1&&$('callsign').value==='入力中の機体名','compatible frame change failed');
}
console.log('PASS: visible power-deficit explanation and preserved name/equipment on frame rejection');

// Purchase handlers validate current state, including stale queued callbacks.
{
 start({...sample,coins:0});shop();click('l0');click('gun1');
 assert(s.coins===0&&s.lv[0]===0&&s.weapon===0&&!s.owned.includes(1),'insufficient balance mutated shop');
 s.coins=1000;shop();const stale=$('l0').onclick;stale();const balance=s.coins;stale();
 assert(s.lv[0]===1&&s.coins===balance,'stale upgrade charged old price twice');
 click('l0');assert(s.lv[0]===2&&s.coins===700,'fresh upgrade charged wrong price');
 s.lv[0]=4;shop();click('l0');assert(s.lv[0]===4&&s.coins===700,'upgrade exceeded cap');
 click('gun1');const purchased=s.coins;click('gun0');click('gun1');assert(s.coins===purchased&&s.weapon===1,'owned weapon charged again');
 const purchase=$('gun2').onclick,upgrade=$('l1').onclick;deck();const state=JSON.stringify(s);purchase();upgrade();assert(JSON.stringify(s)===state,'closed workshop callback mutated save');
}
console.log('PASS: shop balance/cap checks, stale upgrade suppression, current prices and free owned-weapon swaps');
{
 start({...sample,coins:10000,parts:[],fit:{}});fitting();
 const oldBuy=$('part3').onclick;click('part0');const after=JSON.stringify(s);oldBuy();
 assert(JSON.stringify(s)===after,'stale fitting callback replaced current equipment');
 click('part3');assert(s.fit[parts[0][0]]===0&&s.fit[parts[3][0]]===3,'fresh fitting lost other category');
 const oldRemove=$('remove0').onclick;click('part6');const equipped=JSON.stringify(s);oldRemove();
 assert(JSON.stringify(s)===equipped,'stale removal mutated equipment');
 const buy=$('part9').onclick,remove=$('remove0').onclick;deck();const closed=JSON.stringify(s);buy();remove();
 assert(JSON.stringify(s)===closed,'closed fitting callbacks mutated save');
 fitting();const coins=s.coins;click('part0');assert(s.coins===coins,'owned module charged twice');
 click('remove0');assert(s.fit[parts[0][0]]===undefined,'fresh removal failed');
}
console.log('PASS: fitting revision guards, stale purchase/removal, closed screen, category preservation and free owned fitting');


{
 start({...sample});s.decks=['2,4'];const before=JSON.stringify(s.decks),labels=[];
 const mapContext=new Proxy({fillText:t=>labels.push(t)},{get:(o,k)=>k in o?o[k]:()=>{}});
 drawCarrierMap(mapContext);assert(JSON.stringify(s.decks)===before,'carrier guide revealed exploration');
 for(const [name,,x,z] of facilities){const p=carrierMapPoint(x,z);assert(p.x>0&&p.x<360&&p.y>20&&p.y<180,'facility outside carrier map');assert(labels.includes(String(facilities.findIndex(f=>f[0]===name)+1)),'facility number missing')}
 for(const z of [-24,224]){const p=carrierMapPoint(0,z);assert(p.y>20&&p.y<180,'carrier extremity clipped')}
 assert(labels.includes('格納庫'),'hangar absent from carrier map');
}
for(const r of publicDecks){const p=carrierMapPoint(r.x,r.z);assert(p.x>0&&p.x<360&&p.y>20&&p.y<180,'public deck map clipped')}
console.log('PASS: complete carrier map bounds, 36 room numbers, public spaces and unchanged exploration');

// Open intersections agree with collision boundaries; intervening connector walls stay closed.
for(const spine of carrierSpines)for(const [a,b] of corridorWallSpans)for(const side of [-1,1]){
 const x=spine+side*4,z=(a+b)/2,opening=carrierCrossings.includes(z)&&Math.abs(x)<68;
 assert(deckWalkable(x,z)===opening,'crossway/connector wall collision mismatch');
}
console.log('PASS: district junction openings and closed connector walls');
// Real Three.js raycasts against the baked architecture detect invisible movement/render mismatches.
bay.updateMatrixWorld(true);
function clearDeckSight(ax,az,bx,bz){
 const delta=V(bx-ax,0,bz-az),length=delta.length();
 const ray=new T.Raycaster(V(ax,1.4,az),delta.normalize(),.05,length-.05);
 const hit=ray.intersectObjects(bay.children.filter(o=>o!==hero),true);
 assert(hit.length===0,'rendered obstruction on route '+[ax,az,bx,bz]+' distance '+hit[0]?.distance);
}
for(const z of carrierCrossings)clearDeckSight(-64,z,64,z);
for(const [, ,x,z,spine=0] of facilities)clearDeckSight(spine,z,x,z);
for(const x of carrierSpines)clearDeckSight(x,172,x,204);
clearDeckSight(-64,32,-64,4);clearDeckSight(64,32,64,0);
console.log('PASS: baked-geometry sightlines through all doors, crossways and public deck entrances');


{
 start({...sample});deck();hero.position.set(0,0,60);heading=0;walk(.1,0,-1);const walking=60-hero.position.z;
 hero.position.set(0,0,60);keys.ShiftLeft=true;walk(.1,0,-1);assert(Math.abs(60-hero.position.z-walking*12/7)<.001,'sprint speed wrong');
 keys={};hero.position.set(0,0,60);const button=$('boost');button.setPointerCapture=()=>{};
 button.onpointerdown({pointerId:99,preventDefault(){}});walk(.1,0,0);assert(hero.position.z<59,'touch run did not move');
 button.onpointercancel({pointerId:99});assert(!boost,'cancel retained running');
 hero.position.set(0,0,223);heading=Math.PI;keys.ShiftRight=true;walk(.1,0,-1);assert(hero.position.z<=223.5,'sprint escaped aft wall');
 pause(false);click('resume');assert(!boost&&!keys.ShiftRight,'pause retained sprint');
}
console.log('PASS: carrier keyboard/touch sprint, cancellation, hull collision and pause reset');

assert(facilities.length===36,'carrier room count not expanded');
for(let i=6;i<facilities.length;i++){deck();hero.position.set(facilities[i][2],0,facilities[i][3]);walk(0,0,0);interact();assert(mode==='facility'&&ui.innerHTML.includes(facilities[i][0]),'new room unavailable');click('back');assert(mode==='deck'&&hero.position.z===facilities[i][3],'new room return teleported');}
console.log('PASS: 36 physical rooms and 30 additional facility interactions');
// Arbitrary player colors reuse shape buffers and release only obsolete player paint.
{
 for(let type=0;type<3;type++)fighter(ship,'#557799',type);
 const templateCount=aircraftTemplates.size,materialCount=surfaceCache.size,geometryCount=geoCache.size;
 fighter(ship,'#556677',2);const oldPaint=playerPaintMaterial;let disposed=0;oldPaint.addEventListener('dispose',()=>disposed++);
 const shapes=[];ship.traverse(o=>{if(o.isMesh)shapes.push(o.geometry.uuid)});
 fighter(ship,'#123456',2);assert(disposed===1,'obsolete player paint not released');const nextShapes=[];ship.traverse(o=>{if(o.isMesh)nextShapes.push(o.geometry.uuid)});
 assert(JSON.stringify(shapes)===JSON.stringify(nextShapes),'color change rebuilt geometry');assert(playerPaintMaterial.color.getHexString()==='123456','paint color not applied');
 let painted=0;ship.traverse(o=>{if(o.material===playerPaintMaterial)painted++});assert(painted>0,'paint was not assigned to model');
 for(let i=0;i<120;i++)fighter(ship,'#'+(0x110000+i*173).toString(16).padStart(6,'0'),i%3);
 assert(aircraftTemplates.size===templateCount&&templateCount===3&&surfaceCache.size===materialCount&&geoCache.size===geometryCount,'paint cycling grew shared caches');
 const enemy=new T.Group();fighter(enemy,red,1);const enemyPaint=surface(red);let enemyDisposed=false;enemyPaint.addEventListener('dispose',()=>enemyDisposed=true);
 fighter(ship,'#aabbcc',1);assert(!enemyDisposed,'player repaint disposed shared enemy paint');let templateIntact=false;aircraftTemplates.get(1).traverse(o=>{if(o.material===surface(aircraftPaintColor))templateIntact=true});assert(templateIntact,'template paint was mutated');
}
console.log('PASS: 120 repaint cycles, three shared shape templates, stable caches and old-player-material disposal');

// Result guidance must distinguish a checkpoint, chapter completion and final ending.
for(let f=0;f<3;f++)for(let ch=0;ch<scripts[f].length;ch++){
 const missions=chapterMissions(f,ch);
 for(const stage of [0,missions.length-1]){
  start({...sample,f,chapter:ch,mission:stage});mainOp=true;raidOp=false;
  launch(0,missions[stage].rule);finish(true);
  assert(ui.innerHTML.includes('完了 '+(stage+1)+' / '+missions.length+' 任務'),'result completed count');
  if(stage===0){
   assert(s.chapter===ch&&s.mission===1&&ui.innerHTML.includes('この章は続きます。次の任務：'+esc(missions[1].title)),'checkpoint guidance');
  }else if(ch+1<scripts[f].length){
   assert(ui.innerHTML.includes('次章：第 '+(ch+2)+' 章'),'next chapter guidance');
  }else assert(ui.innerHTML.includes('帰艦するとエンディングへ進みます'),'ending guidance');
 }
 start({...sample,f,chapter:ch,mission:1});mainOp=true;raidOp=false;
 launch(0,missions[1].rule);finish(false);
 assert(s.chapter===ch&&s.mission===1&&ui.innerHTML.includes('完了 1 / '+missions.length+' 任務')&&ui.innerHTML.includes('今回の任務は未完了'),'failure guidance');
}
console.log('PASS: all 90 chapter reports distinguish checkpoints, failures, next chapters and endings');


for(const chapter of [0,6,29,30]){
 start({...sample,chapter,event:{title:'母艦接近警報',rule:4}});
 board();
 const page=ui.innerHTML,extra=page.indexOf('追加作戦・機体強化'),alert=page.indexOf('緊急：');
 assert(extra>0&&alert>=0&&alert<extra,'urgent operation buried below optional modes');
 assert(page.includes('追加作戦や自由任務では、本編の章・任務は進みません。'),'optional progression guidance absent');
 if(chapter<30)assert(page.indexOf('第 '+(chapter+1)+' 章')<extra,'main campaign buried below optional modes');
 else assert(page.indexOf('全章達成')<extra,'completed campaign status hidden');
}
console.log('PASS: main and urgent operations precede optional modes, including post-ending board');


for(let f=0;f<3;f++)for(const chapter of [0,1,6,29,30]){
 start({...sample,f,chapter});logbook();
 const page=ui.innerHTML;
 assert(page.includes('完了した章（新しい順）'),'archive section absent');
 if(chapter===0)assert(page.includes('まだ完了した章はありません。'),'empty history unclear');
 for(let ch=1;ch<chapter;ch++)assert(page.indexOf('id="rec'+ch+'"')>=0&&page.indexOf('id="rec'+ch+'"')<page.indexOf('id="rec'+(ch-1)+'"'),'archive history not newest first');
 if(chapter<30)assert(page.includes('未完了：あと '+(30-chapter)+' 章'),'remaining chapters wrong');
 else assert(page.includes('全章達成。各章を選ぶと物語を振り返れます。'),'ending archive guidance');
 if(chapter){
  click('rec'+(chapter-1));assert(mode==='movie','latest chapter replay absent');click('skip');assert(mode==='archive','chapter replay did not return');
  assert(s.chapter===chapter&&s.mission===0,'replay changed checkpoint');
 }
}
console.log('PASS: newest-first chapter archive, empty/completed history, replay and checkpoint preservation');


{
 const ids=['story','raid','rush','timed','endless','a0','a1','a2','armory','shop','log','back','echo','war','wing'];
 start({...sample,event:{title:'母艦接近警報',rule:4}});board();
 const stale=ids.map(id=>$(id).onclick);board();
 const unchanged=JSON.stringify(s),revision=viewRevision;
 for(const action of stale){action();assert(mode==='sortie'&&viewRevision===revision&&JSON.stringify(s)===unchanged,'stale sortie action changed current board');}
 const oldPilot=ids.map(id=>$(id).onclick);start({...sample,name:'OTHER'});board();
 const replacement=JSON.stringify(s),replacementRevision=viewRevision;
 for(const action of oldPilot){action();assert(mode==='sortie'&&viewRevision===replacementRevision&&JSON.stringify(s)===replacement,'old pilot sortie action accepted');}
 for(const id of ['rush','timed','endless']){
  board();const launchOnce=$(id).onclick;launchOnce();const sortieCount=s.sorties,combatRevision=viewRevision;
  launchOnce();assert(mode==='battle'&&s.sorties===sortieCount&&viewRevision===combatRevision,'duplicate direct sortie');
 }
}
console.log('PASS: all sortie actions reject stale screens/pilots and direct launch rejects duplicate clicks');


for(const ch of Object.keys(crossroads).map(Number)){
 start({...sample,chapter:ch});board();click('story');assert(mode==='decision','decision not opened');
 const choices=crossroads[ch].options.map((_,i)=>$('choice'+i).onclick),cancel=$('cancel').onclick;
 cancel();const untouched=JSON.stringify(s);
 for(const choose of choices)choose();
 assert(mode==='sortie'&&JSON.stringify(s)===untouched,'cancelled choice was committed');
 click('story');const active=$('choice0').onclick;active();const committed=JSON.stringify(s),revision=viewRevision;
 active();cancel();assert(mode==='launch'&&JSON.stringify(s)===committed&&viewRevision===revision,'stale decision changed briefing');
 start({...sample,chapter:ch});board();click('story');const foreign=$('choice0').onclick;
 start({...sample,chapter:ch,name:'NEW PILOT'});board();const nextPilot=JSON.stringify(s);
 foreign();assert(mode==='sortie'&&JSON.stringify(s)===nextPilot,'old choice wrote into new pilot');
}
start({...sample,chapter:30});epilogue();const continueOnce=$('continue').onclick;continueOnce();
const endingRevision=viewRevision;continueOnce();assert(mode==='sortie'&&viewRevision===endingRevision,'ending continuation repeated');
start({...sample});deck();continueOnce();assert(mode==='deck','stale ending hijacked new pilot');
console.log('PASS: cancelled/stale branching choices, duplicate commit, pilot separation and ending continuation');


{
 const ids=['l0','l1','l2',...weapons.map((_,i)=>'gun'+i),'modules','refit','back'];
 start({...sample,lv:[0,0,0],owned:[0],coins:10000});shop();const stale=ids.map(id=>$(id).onclick);
 shop();const before=JSON.stringify(s),revision=viewRevision;
 for(const action of stale){action();assert(mode==='workshop'&&viewRevision===revision&&JSON.stringify(s)===before,'stale shop action accepted');}
 const foreign=ids.map(id=>$(id).onclick);start({...sample,lv:[0,0,0],owned:[0],name:'NEW',coins:10000});shop();
 const untouched=JSON.stringify(s),nextRevision=viewRevision;
 for(const action of foreign){action();assert(mode==='workshop'&&viewRevision===nextRevision&&JSON.stringify(s)===untouched,'old shop changed new pilot');}
 const buy=$('l0').onclick,coins=s.coins;buy();buy();
 assert(s.lv[0]===1&&s.coins===coins-100,'upgrade was charged twice');
 const gun=weapons.findIndex((w,i)=>!s.owned.includes(i));assert(gun>=0,'no unowned test weapon');
 const purchase=$('gun'+gun).onclick,balance=s.coins;purchase();purchase();
 assert(s.weapon===gun&&s.owned.filter(i=>i===gun).length===1&&s.coins===balance-weapons[gun][1],'weapon duplicate charge/ownership');
}
console.log('PASS: workshop stale view/pilot rejection, upgrade and weapon single charge');


// Every upgrade price boundary must match both the button and the transaction.
for(const k of Object.keys(UPS))for(let level=0;level<=5;level++){
 const cost=(level+1)*300;
 for(const coins of [cost-1,cost]){
  start({...sample,lv:[0,0,0],owned:[0],up:{[k]:level},coins});armory();
  const blocked=level===5||coins<cost,before=JSON.stringify(s);
  assert($('u'+k).disabled===blocked,'armory button boundary '+k+level);
  click('u'+k);
  if(blocked)assert(JSON.stringify(s)===before,'blocked armory purchase changed save');
  else assert(up(k)===level+1&&s.coins===0,'exact balance armory purchase failed');
 }
}
for(let i=0;i<3;i++)for(let level=0;level<=4;level++){
 const cost=(level+1)*100;
 for(const coins of [cost-1,cost]){
  const levels=[0,0,0];levels[i]=level;
  start({...sample,lv:levels,owned:[0],coins});shop();
  const card=ui.innerHTML.split('id="l'+i+'"')[1].split('</button>')[0];
  const blocked=level===4||coins<cost,before=JSON.stringify(s);
  assert($('l'+i).disabled===blocked,'shop button boundary');
  if(level===4)assert(card.includes('最大強化')&&!card.includes('次：')&&!card.includes('＋'),'max card advertised an upgrade');
  else assert(card.includes('次：')&&(coins===cost||card.includes('あと 1 C')),'upgrade/shortage missing');
  click('l'+i);
  if(blocked)assert(JSON.stringify(s)===before,'blocked shop purchase changed save');
  else assert(s.lv[i]===level+1&&s.coins===0,'exact balance shop purchase failed');
 }
}
console.log('PASS: all upgrade price/cap boundaries, disabled controls and maximum-level descriptions');


// Hangar input callbacks belong to one pilot and one visible registration view.
for(const change of ['reopen','close','pilot']){
 start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});outfit();
 $('callsign').value='旧画面の名前';
 const actions=[...frames.map((_,i)=>$('t'+i).onclick),()=>paint({target:{value:'#123456'}}),$('ok').onclick],paint=$('paint').oninput;
 if(change==='reopen')outfit();
 if(change==='close')deck(true);
 if(change==='pilot'){start({...sample,name:'別の操縦士',lv:[0,0,0],owned:[0],parts:[],fit:{}});outfit();}
 const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;
 for(const action of actions){action();assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete hangar action accepted: '+change);}
}
{
 start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});outfit();
 $('callsign').value='新しい機体';click('t1');assert(s.type===1&&$('callsign').value==='新しい機体','current frame/name edit failed');
 $('paint').oninput({target:{value:'#123456'}});assert(s.color==='#123456','current paint edit failed');
 const register=$('ok').onclick;register();assert(mode==='deck'&&s.name==='新しい機体','registration failed');
 const before=JSON.stringify(s),revision=viewRevision;register();assert(JSON.stringify(s)===before&&revision===viewRevision,'registration ran twice');
}
console.log('PASS: hangar stale view/pilot rejection, current edits and single registration');


for(const change of ['reopen','close','pilot']){
 start({...sample,coins:10000,lv:[0,0,0],owned:[0],parts:[0],fit:{装甲:0}});fitting();
 const actions=[...parts.map((_,i)=>$('part'+i).onclick),$('remove0').onclick,$('loadouts').onclick,$('back').onclick];
 if(change==='reopen')fitting();else if(change==='close')deck(true);else{start({...sample,coins:10000,lv:[0,0,0],owned:[0],parts:[0],fit:{装甲:0}});fitting();}
 const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;
 for(const action of actions){action();assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete fitting action accepted: '+change);}
}
for(const change of ['reopen','close','pilot']){
 start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});loadouts();const back=$('back').onclick;
 if(change==='reopen')loadouts();else if(change==='close')deck(true);else{start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});loadouts();}
 const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;back();
 assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete loadout back accepted: '+change);
}
{
 start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});fitting();click('loadouts');assert(mode==='loadouts','current loadout navigation failed');
 click('back');assert(mode==='fitting','current loadout back failed');click('back');assert(mode==='deck','current fitting back failed');
}
console.log('PASS: all fitting controls and loadout navigation reject obsolete views/pilots');


{
 start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});fitting();
 for(const [id,label] of [[12,'12%短縮'],[13,'25%短縮'],[14,'6%短縮'],[15,'11倍'],[16,'15倍'],[17,'9倍'],[3,'重量による減速前'],[6,'110 m']]){
  const card=ui.innerHTML.split('id="part'+id+'"')[1].split('</button>')[0];
  assert(card.includes(label),'module effect units missing: '+id);
 }
 for(const [id,multiplier] of [[12,.88],[13,.75],[14,.94]])for(let weapon=0;weapon<3;weapon++){
  start({...sample,lv:[0,0,0],owned:[0,1,2],weapon,parts:[id],fit:{冷却:id}});
  launch(0,0);fire=true;keys={};cool=0;fight(.016,0,0);
  assert(Math.abs(cool-[.14,.57,.19][weapon]*multiplier)<1e-9,'cooling description differs from combat interval');
 }
}
console.log('PASS: module effect units and nine cooling/weapon combat intervals');


for(let faction=0;faction<3;faction++)for(let type=0;type<3;type++)for(const base of [{},{装甲:2,推進:5,索敵:8,防壁:11,冷却:14,弾頭:17}]){
 start({...sample,f:faction,type,coins:10000,lv:[2,3,1],owned:[0],parts:[2,5,8,11,14,17],fit:{...base}});
 for(let id=0;id<parts.length;id++){
  s.fit={...base};s.coins=10000;fitting();
  const before=JSON.stringify(s),current=[maxHP(),maxShield(),speed(),range(),stat('cool')*100,8+stat('missile')],preview=partPreview(id);
  assert(JSON.stringify(s)===before,'preview mutated equipment or balance');
  assert(ui.innerHTML.includes(preview),'preview absent from module card');
  assert(!$('part'+id).disabled,'valid preview fixture unexpectedly over capacity');click('part'+id);
  const actual=[maxHP(),maxShield(),speed(),range(),stat('cool')*100,8+stat('missile')];
  ['HP','シールド','速度','索敵','連射間隔短縮率（%）','誘導弾倍率'].forEach((label,n)=>assert(preview.includes(label+' '+Number(current[n].toFixed(2))+' → '+Number(actual[n].toFixed(2))),'preview mismatch '+faction+'/'+type+'/'+id+'/'+label));
 }
}
console.log('PASS: 324 module previews match purchased equipment across factions, frames and replacements');


{
 const ids=()=>Array.from(ui.innerHTML.matchAll(/id="part(\d+)"/g),m=>Number(m[1]));
 for(let category=1;category<=6;category++){
  start({...sample,coins:10000,lv:[0,0,0],owned:[0],parts:[],fit:{}});fitting();
  const before=JSON.stringify(s),obsolete=$('part0').onclick;click('partFilter'+category);
  const expected=[(category-1)*3,(category-1)*3+1,(category-1)*3+2];
  assert(JSON.stringify(ids())===JSON.stringify(expected)&&JSON.stringify(s)===before,'filter changed save or rendered wrong parts');
  obsolete();assert(JSON.stringify(s)===before,'hidden old part callback bought a module');
  click('part'+expected[0]);assert(s.fit[parts[expected[0]][0]]===expected[0]&&JSON.stringify(ids())===JSON.stringify(expected),'filtered purchase lost filter or equipped wrong part');
  click('remove0');assert(!Object.keys(s.fit).length&&JSON.stringify(ids())===JSON.stringify(expected),'filtered removal lost filter');
  click('partFilter0');assert(ids().length===18,'show all did not restore modules');
 }
 for(const change of ['reopen','close','pilot']){
  start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});fitting();
  const callbacks=Array.from({length:7},(_,i)=>$('partFilter'+i).onclick);
  if(change==='close')deck(true);else{if(change==='pilot')start({...sample,lv:[0,0,0],owned:[0],parts:[],fit:{}});fitting();}
  const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;
  for(const fn of callbacks){fn();assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete filter changed view');}
 }
}
console.log('PASS: six module categories, all-parts reset, purchase/removal persistence and stale filter rejection');


{
 const titles=new Set();
 for(let f=0;f<3;f++){
  start({...sample,f,chapter:7,mission:0,lv:[0,0,0],owned:[0]});
  const missions=chapterMissions(f,7);
  assert(missions.length===4&&missions.map(m=>m.rule).join(',')==='2,0,4,0','customs chapter progression changed');
  for(let stage=0;stage<4;stage++){
   const m=missions[stage];titles.add(m.title);
   assert(m.brief.length>35&&m.after.length>30,'customs text missing');
   s.mission=stage;mainOp=true;launch(0,m.rule);
   assert(activeMission.title===m.title,'customs briefing not active');
   if(m.rule===2)beacons.forEach((b,i)=>assert(b.userData.label===m.survey[i].label&&b.position.distanceTo(V(...m.survey[i].position))<.001,'customs evidence marker mismatch'));
   if(m.rule===4)assert(escort&&activeMission.escortName===['照会艇スミレ','返送貨物船アケビ','記録艇コハク'][f],'customs escort missing');
   save();const restored=parseSave(localStorage.starfall);
   assert(restored.chapter===7&&restored.mission===stage,'customs checkpoint changed');
  }
  s.chapter=8;s.mission=0;logbook();click('rec7');
  for(let n=0;n<8;n++){
   assert(mode==='movie'&&ui.innerHTML.includes(n%2?missions[Math.floor(n/2)].after:missions[Math.floor(n/2)].title),'customs replay mismatch');click('next')
  }
  assert(mode==='archive','customs replay return failed');
 }
 assert(titles.size===12,'customs titles repeated');
}
console.log('PASS: 12 faction-specific customs missions, targets, checkpoints and complete replay');

{
 for(let f=0;f<3;f++){
  const variants=[];
  for(const choice of [undefined,0,1]){
   start({...sample,f,chapter:7,mission:0,lv:[0,0,0],owned:[0],decisions:choice===undefined?{}:{6:choice}});
   const before=JSON.stringify(s),missions=chapterMissions(f,7);
   assert(JSON.stringify(s)===before,'customs consequences changed save');
   assert(missions.length===4&&missions.map(m=>m.rule).join(',')==='2,0,4,0','customs consequences changed progression');
   if(choice===undefined){
    assert(missions[0].brief===customsStories[f][0][1]&&missions[2].brief===customsStories[f][2][1],'legacy customs invented a choice');
    assert(missions[3].after===customsStories[f][3][2]+'　'+scripts[f][7][3],'legacy customs ending changed');
   }else{
    const expected=customsConsequences[f][choice],other=customsConsequences[f][1-choice];
    assert(missions[0].brief.startsWith(expected[0])&&missions[2].brief.endsWith(expected[1])&&missions[3].after.endsWith(expected[2]),'customs consequence missing');
    assert(!JSON.stringify(missions).includes(other[0])&&!JSON.stringify(missions).includes(other[2]),'opposite customs choice leaked');
   }
   variants.push(missions);
   s.mission=2;save();const restored=parseSave(localStorage.starfall);
   assert(restored.decisions[6]===choice,'customs choice lost on save');
   start(restored);
   assert(JSON.stringify(chapterMissions(f,7))===JSON.stringify(missions),'restored customs narrative changed');
   mainOp=true;launch(0,4);
   assert(activeMission.brief===missions[2].brief,'customs launch lost branch context');
   s.chapter=8;s.mission=0;logbook();const snapshot=JSON.stringify(s);click('rec7');
   for(let n=0;n<8;n++){
    const m=missions[Math.floor(n/2)];
    assert(mode==='movie'&&ui.innerHTML.includes(n%2?m.after:m.brief),'customs branch replay lost context');click('next');
   }
   assert(mode==='archive'&&JSON.stringify(s)===snapshot,'customs branch replay mutated progress');
  }
  const mechanics=missions=>missions.map(({title,rule,survey,escortName})=>({title,rule,survey,escortName}));
  assert(variants.every(m=>JSON.stringify(mechanics(m))===JSON.stringify(mechanics(variants[0]))),'narrative branch changed combat mechanics');
  assert(new Set(variants.map(m=>m[0].brief)).size===3,'customs choices do not differ');
 }
}
console.log('PASS: customs consequences for both decisions and legacy saves across three factions, restore, launch and replay');

{
 start({...sample,f:0,chapter:7,mission:0,lv:[0,0,0],owned:[0],decisions:{}});
 mainOp=true;raidOp=false;launch(0,2);pos.set(100,20,-50);
 const firstPoint=beacons[0];firstPoint.position.copy(pos).add(V(0,40,0));
 assert(targetNavigation(firstPoint.position)==='40 m / 上 40 m','vertical survey distance missing');
 assert(objectiveStatus().includes('40 m / 上 40 m')&&!objectiveStatus(true).includes('上'),'survey navigation or compact HUD incorrect');
 let contacts=tacticalContacts();
 assert(contacts.find(c=>c.position===firstPoint.position).navigation==='40 m / 上 40 m','survey map height missing');
 const printed=[],context={save(){},restore(){},beginPath(){},arc(){},fill(){},fillText(text){printed.push(text)}};
 drawTacticalContacts(context);
 assert(printed.includes('40 m / 上 40 m'),'map navigation not drawn');
 firstPoint.position.copy(pos).add(V(0,-30,40));
 assert(targetNavigation(firstPoint.position)==='50 m / 下 30 m','3D distance or downward height incorrect');
 const previous=JSON.stringify(s);
 pause(true);assert(ui.innerHTML.includes('50 m / 下 30 m'),'pause navigation missing');click('resume');
 pos.y-=30;assert(targetNavigation(firstPoint.position)==='40 m / 同高度','navigation did not update with player');
 assert(JSON.stringify(s)===previous,'navigation changed saved progress');
 beacons.shift();collected=1;assert(!tacticalContacts().some(c=>c.position===firstPoint.position),'collected navigation remains on map');
 s.mission=2;mainOp=true;launch(0,4);escort.position.copy(pos).add(V(0,-15,0));
 assert(objectiveStatus().includes('15 m / 下 15 m')&&!objectiveStatus(true).includes('下'),'escort navigation or compact HUD incorrect');
 assert(tacticalContacts().find(c=>c.position===escort.position).navigation==='15 m / 下 15 m','escort map height missing');
 mainOp=false;launch(0,4);escort.position.copy(pos);
 assert(objectiveStatus().includes('輸送艇')&&objectiveStatus().includes('0 m / 同高度'),'free escort navigation fallback missing');
}
console.log('PASS: survey and escort navigation altitude, 3D distance, map drawing, live movement and compact HUD preservation');

{
 const fresh=()=>start({...sample,chapter:29,lv:[0,0,0],owned:[0],crewLog:{},support:0});
 for(const page of ['crew','journal'])for(const change of ['reopen','close','pilot']){
  fresh();const open=page==='crew'?crewRoom:crewJournal;open();
  const ids=page==='crew'?['crew0','crew1','crew2','journal','back']:['episode0','episode3','episode6','back'];
  const callbacks=ids.map(id=>$(id).onclick);
  if(change==='close')deck(true);else{if(change==='pilot')fresh();open();}
  const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;
  for(const fn of callbacks){fn();assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete crew control accepted: '+page+'/'+change);}
 }
 for(const episode of [0,3,6])for(const change of ['later','reopen','pilot']){
  fresh();crewEpisode(episode);click('skip');
  const callbacks=['answer0','answer1','later'].map(id=>$(id).onclick);
  if(change==='later')click('later');
  else{if(change==='pilot')fresh();crewEpisode(episode);click('skip');}
  const before=JSON.stringify(s),revision=viewRevision,viewMode=mode;
  for(const fn of callbacks){fn();assert(JSON.stringify(s)===before&&viewRevision===revision&&mode===viewMode,'obsolete crew choice accepted: '+episode+'/'+change);}
 }
 fresh();crewRoom();click('crew2');assert(s.support===2,'current support selection failed');
 click('journal');click('episode6');click('skip');
 const answer=$('answer1').onclick,later=$('later').onclick;answer();
 assert(s.crewLog[6]===1&&mode==='movie','current crew choice failed');
 const before=JSON.stringify(s),revision=viewRevision;answer();later();
 assert(JSON.stringify(s)===before&&viewRevision===revision&&mode==='movie','duplicate choice or obsolete later accepted');
 click('skip');assert(mode==='crewJournal','crew choice return failed');
 click('back');assert(mode==='crew','crew journal return failed');click('back');assert(mode==='deck','crew room return failed');
}
console.log('PASS: crew room, journal and choices reject obsolete views/pilots, duplicate choices and abandoned prompts');

{
 const fresh=(chapter,crewLog={})=>start({...sample,chapter,crewLog,lv:[0,0,0],owned:[0]});
 fresh(0);assert(crewUnread()===1,'initial crew conversation missing');
 const before=JSON.stringify(s);crewRoom();assert(ui.innerHTML.includes('新しい会話 1件'),'lounge unread badge missing');assert(JSON.stringify(s)===before,'badge mutated save');
 fresh(2);assert(crewUnread()===2,'second crew availability incorrect');
 fresh(4);assert(crewUnread()===3,'third crew availability incorrect');
 fresh(29);assert(crewUnread()===3,'prerequisite locked episodes counted');
 fresh(0,{0:0});assert(crewUnread()===0&&!facilityLabel(2).includes('新しい会話'),'read zero or future episode counted');
 fresh(0,{0:1});assert(crewUnread()===0,'read one counted');
 fresh(7,{0:0});assert(crewUnread()===3,'follow-up conversation not counted');
 save();start(parseSave(localStorage.starfall));assert(crewUnread()===3,'restored unread count changed');
 fresh(0);crewJournal();click('episode0');click('skip');click('later');assert(crewUnread()===1,'deferred episode lost badge');
 click('episode0');click('skip');click('answer0');click('skip');assert(crewUnread()===0,'answered episode retained badge');
 click('episode0');click('skip');assert(crewUnread()===0,'replay restored unread badge');
 fresh(29,Object.fromEntries(crewStories.map((e,i)=>[i,i%2])));assert(crewUnread()===0,'completed journal has unread episodes');
 fresh(0);deck();hero.position.set(-14,0,64);walk(0,0,0);assert($('msg').textContent.includes('談話室 / 新しい会話 1件'),'nearby prompt missing unread count');
 const append=ui.insertAdjacentHTML;let directory='';ui.insertAdjacentHTML=(where,html)=>{directory+=html};pause(true);ui.insertAdjacentHTML=append;
 assert(directory.includes('談話室 / 新しい会話 1件'),'map directory missing unread count');
 assert(!facilityLabel(0).includes('新しい会話'),'badge leaked to workshop');
}
console.log('PASS: available unread crew conversations, deferred choices, replay, restoration and carrier discovery')


{
 for(let role=0;role<3;role++){
  start({...sample,chapter:4,support:role,lv:[0,0,0],owned:[0]});mainOp=false;launch(0,0);
  hp=maxHP();shield=maxShield();missile=0;evade=0;
  const state=JSON.stringify(s);updateSupportControl();useSupport();
  assert(!supportStatus().ready&&!supportUsed&&$('support').disabled,'ineffective support enabled/consumed '+role);
  assert($('support').title.includes(supportCrew[role][0])&&$('support').ariaLabel===$('support').title,'support identity/accessibility missing');
  if(role===0)hp-=10;if(role===1)shield-=1;if(role===2)missile=2;
  updateSupportControl();assert(supportStatus().ready&&!$('support').disabled,'effective support unavailable '+role);
  useSupport();assert(supportUsed&&$('support').disabled&&$('support').textContent==='支援済','used support control stale '+role);
  assert(JSON.stringify(s)===state,'support status changed persistent progress');
  assert(role!==0||hp===maxHP(),'partial repair exceeded max');
  assert(role!==1||shield===maxShield(),'shield support incomplete');
  assert(role!==2||missile===0,'missile support incomplete');
  launch(0,0);assert(!supportUsed,'new sortie did not reset support');
 }
 start({...sample,chapter:4,support:2});mainOp=false;launch(0,0);missile=0;evade=3;
 assert(supportStatus().ready,'evade-only support unavailable');mode='pause';useSupport();assert(!supportUsed&&evade===3,'paused support consumed');
 mode='battle';useSupport();assert(supportUsed&&evade===0,'evade support not applied');
 start({...sample,chapter:0,support:1});mainOp=false;launch(0,0);shield=0;updateSupportControl();useSupport();
 assert(!supportUsed&&$('support').disabled&&supportStatus().label==='未合流','locked support allowed');
}
console.log('PASS: support readiness, full resources, partial repair, cooldowns, pause, locked crew and sortie reset')


{
 const fresh=()=>start({...sample,chapter:4,enemyLog:{},fit:{},parts:[],owned:[0,1,2],weapon:0,lv:[0,0,0],coins:10000});
 const signature=o=>{const a=[];o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh)return;const v=m.geometry.attributes.position;assert(v&&Array.from(v.array).every(Number.isFinite),'invalid model vertex');a.push([Array.from(m.matrixWorld.elements),Array.from(v.array)])});return JSON.stringify(a)};
 fresh();const forms=new Set();
 for(const spec of enemyCatalog){const model=new T.Group();enemyFighter(model,spec.id);forms.add(signature(model));assert(model.userData.enemyId===spec.id,'wrong model identity')}
 assert(enemyCatalog.length===21&&forms.size===21,'enemy geometry is duplicated');
 mainOp=false;launch(0,0);
 for(let i=0;i<260;i++)spawn(1);
 assert(Object.keys(s.enemyLog).length===21,'natural spawns cannot discover every model');
 for(const e of enemies.filter(e=>!e.boss&&!e.generator)){
  const role=e.ace?2:e.scout?1:e.heavy?3:e.bomber?4:e.split?5:e.healer?6:0;
  assert(enemyCatalog[e.enemyId].role===role,'catalog and behavior disagree');
 }
 const e=enemies.find(e=>enemyCatalog[e.enemyId]?.role===0),before=s.enemyLog[e.enemyId].kills;onKill(e);onKill(e);
 assert(s.enemyLog[e.enemyId].kills===before+1,'duplicate catalog kill');
 const parent=enemies.find(e=>e.split),from=enemies.length;onKill(parent);
 assert(enemies.slice(from).length===2&&enemies.slice(from).every(e=>e.scout&&enemyCatalog[e.enemyId].role===1),'split child catalog mismatch');
 save();const log=JSON.stringify(s.enemyLog);start(parseSave(localStorage.starfall));assert(JSON.stringify(s.enemyLog)===log,'catalog restore failed');
 for(const enemyLog of [{99:{seen:1,kills:0}},{0:{seen:0,kills:0}},{0:{seen:1,kills:2}},{0:{seen:1,kills:-1}},[]]){
  let rejected=false;try{parseSave(JSON.stringify({...sample,enemyLog}))}catch{rejected=true}assert(rejected,'invalid catalog accepted');
 }
 fresh();assert(!Object.keys(s.enemyLog).length,'legacy discoveries fabricated');board();click('codex');click('enemy0');assert(mode==='enemyBook','unseen entry opened');
 recordEnemy(0);enemyBook();click('enemy0');assert(mode==='enemyEntry','seen entry unavailable');const rotate=$('rotateRight').onclick;const yaw=codexYaw;rotate();assert(codexYaw>yaw,'model rotation failed');frame(time*1000+16);assert(codexModel.visible&&!ship.visible,'entry scene mixed with player');click('back');const savedYaw=codexYaw;rotate();assert(codexYaw===savedYaw,'stale viewer changed rotation');board();frame(time*1000+16);assert(!codexModel.visible,'catalog model leaked');
 for(let type=0;type<3;type++)for(let id=0;id<parts.length;id++){
  s.type=type;const fit={[parts[id][0]]:id};fighter(ship,s.color,type,{fit,weapon:0});const exterior=ship.getObjectByName('module-exterior');assert(exterior?.children.length===1&&exterior.children[0].userData.moduleId===id,'module missing '+type+'/'+id);signature(exterior);
 }
 fresh();fitting();const snapshot=JSON.stringify(s);click('previewPart1');assert(ship.getObjectByName('module-1')&&JSON.stringify(s)===snapshot,'preview charged/equipped');const stale=$('moduleCompare').onclick;click('back');assert(mode==='fitting'&&!ship.getObjectByName('module-1'),'preview survived exit');stale();assert(!ship.getObjectByName('module-1'),'stale preview applied');click('back');
 fitting();click('part0');assert(ship.getObjectByName('module-0'),'purchase did not update exterior');click('remove0');assert(!ship.getObjectByName('module-0'),'removal left exterior');
 s.fit={'推進':3};s.parts=[3];s.weapon=1;save();start(parseSave(localStorage.starfall));assert(ship.getObjectByName('module-3')&&ship.getObjectByName('weapon-1'),'restored equipment invisible');mainOp=false;launch(0,0);assert(ship.getObjectByName('module-3'),'launch lost exterior');
 const npc=new T.Group();fighter(npc,0xff0000);assert(!npc.getObjectByName('module-exterior'),'player modules leaked to NPC');
}
console.log('PASS: 21 distinct enemy models, natural discovery, split children, catalog saves/viewer, 54 module-frame combinations and preview lifecycle')


{
 start({...sample,chapter:4,enemyLog:{},fit:{},parts:[],lv:[0,0,0]});mainOp=false;launch(0,0);
 for(const spec of enemyCatalog){
  const e={enemyId:spec.id,o:new T.Group()},pattern=enemyFirePatterns[spec.family];shots=[];
  fireEnemySalvo(e,V(0,0,-100));assert(shots.length===spec.family+1,'wrong salvo count '+spec.id);
  assert(shots.every(a=>a.hostile&&Math.abs(a.velocity.length()-pattern.speed)<1e-8),'wrong projectile speed');
  assert(new Set(shots.map(a=>a.velocity.x.toFixed(6))).size===shots.length,'spread overlapped');
  const sum=shots.reduce((n,a)=>n+a.velocity.x,0);assert(Math.abs(sum)<1e-8,'asymmetric spread');
  assert(pattern.interval===shots.length,'salvo sustained firing rate increased');
  shots=[];fireEnemySalvo(e,V(0,100,0));assert(shots.every(a=>[a.velocity.x,a.velocity.y,a.velocity.z].every(Number.isFinite)),'vertical aim invalid');
  shots=[];fireEnemySalvo(e,V());assert(!shots.length,'zero-distance shot created');
  recordEnemy(spec.id);enemyEntry(spec.id);assert(ui.innerHTML.includes(pattern.name)&&ui.innerHTML.includes(pattern.tip),'codex does not match attack');
 }
 shots=[];fireEnemySalvo({boss:true,o:new T.Group()},V(0,0,-10));assert(shots.length===1&&Math.abs(shots[0].velocity.length()-94)<1e-8,'boss attack changed');
}
console.log('PASS: all 21 fighter firing profiles, spread symmetry, vertical aim, zero distance, boss preservation and codex descriptions')


{
 start({...sample,chapter:4,fit:{'装甲':0},parts:[0],weapon:1,lv:[0,0,0],coins:0});fitting();
 const unchanged=JSON.stringify(s);click('previewPart1');
 assert(mode==='modulePreview'&&ship.getObjectByName('module-1')&&!ship.getObjectByName('module-0'),'trial not shown');
 const yaw=moduleYaw;click('moduleRight');assert(moduleYaw>yaw,'right rotation failed');click('moduleLeft');assert(Math.abs(moduleYaw-yaw)<1e-8,'left rotation failed');
 click('modulePitch');assert(modulePitch===.65,'upper view failed');click('modulePitch');assert(modulePitch===-.65,'lower view failed');
 frame(time*1000+16);assert(ship.visible&&!hero.visible&&!bay.visible&&!space.visible&&(!codexModel||!codexModel.visible),'preview scene contamination');
 click('moduleCompare');assert(ship.getObjectByName('module-0')&&!ship.getObjectByName('module-1'),'current loadout comparison failed');
 assert($('appearanceStatus').textContent==='現在の装備を表示中','comparison status wrong');
 click('moduleCompare');assert(ship.getObjectByName('module-1')&&ship.getObjectByName('weapon-1'),'trial or weapon lost');
 assert(JSON.stringify(s)===unchanged,'inspection mutated save');
 const stale=$('moduleRight').onclick;click('back');const last=moduleYaw;stale();assert(moduleYaw===last,'stale rotation accepted');
 assert(ship.getObjectByName('module-0')&&!ship.getObjectByName('module-1'),'return did not restore actual loadout');
 modulePreview(1);mainOp=false;launch(0,0);assert(ship.getObjectByName('module-0')&&!ship.getObjectByName('module-1'),'trial leaked into sortie');
}
console.log('PASS: module inspection rotation, pitch, current/trial comparison, immutable save, stale controls and sortie appearance')


{
 start({...sample,chapter:4,enemyLog:{}});mainOp=false;launch(0,0);
 const unit=(hp,x=0,flags={})=>({hp,max:100,o:Object.assign(new T.Group(),{}),...flags});
 const healer=unit(50,0,{healer:true}),live=unit(50),dead=unit(0),overkill=unit(-1),edge=unit(50),boss=unit(50,0,{boss:true});
 edge.o.position.x=90;enemies=[healer,live,dead,overkill,edge,boss];
 repairEnemyFormation(1);
 assert(live.hp===62&&healer.hp===50,'live repair rate or self repair incorrect');
 assert(dead.hp===0&&overkill.hp===-1,'destroyed enemy resurrected');
 assert(edge.hp===50&&boss.hp===50,'repair range or boss exclusion changed');
 healer.hp=0;repairEnemyFormation(1);assert(live.hp===62,'dead healer repaired allies');
 healer.hp=-10;repairEnemyFormation(1);assert(live.hp===62,'overkilled healer repaired allies');
 healer.hp=50;live.hp=99;repairEnemyFormation(1);assert(live.hp===100,'repair exceeded maximum');
}
console.log('PASS: enemy repair excludes dead healers and destroyed targets, preserves range/rate/cap and boss exclusion')

{
 start({...sample,chapter:4,enemyLog:{}});recordEnemy(8);enemyBook();
 click('familyFilter2');assert(ui.innerHTML.includes('表示 7機種')&&!ui.innerHTML.includes('id="enemy0"'),'family filter wrong');
 click('roleFilter2');assert(ui.innerHTML.includes('表示 1機種 / 確認済み 1機種'),'combined filter wrong');
 click('enemy8');assert(mode==='enemyEntry','filtered entry unavailable');click('back');
 assert(mode==='enemyBook'&&ui.innerHTML.includes('表示 1機種 / 確認済み 1機種'),'filter lost after details');
 const stale=$('familyFilter0').onclick;click('back');stale();assert(mode==='sortie','stale filter reopened book');
 for(let f=0;f<3;f++)for(let r=0;r<7;r++){enemyBook(board,f,r);assert(ui.innerHTML.includes('表示 1機種'),'filter combination missing');}
 enemyBook(board,99,-5);assert(ui.innerHTML.includes('表示 21機種'),'invalid filter not reset');
}
console.log('PASS: codex family/role filters, detail return, stale controls and all 21 combinations')

{
 start({...sample,chapter:4,enemyLog:{},aceKills:0});mainOp=false;launch(0,0);
 for(const flags of [{ace:true},{heavy:true},{split:true},{boss:true},{}]){
  const e={o:new T.Group(),enemyId:flags.boss?null:0,...flags};if(!flags.boss)recordEnemy(0);
  gauge=0;onKill(e);
  const state=JSON.stringify({gauge,ace:s.aceKills,log:s.enemyLog,enemies:enemies.length,drops:drops.length});
  onKill(e);onKill(e);
  assert(JSON.stringify({gauge,ace:s.aceKills,log:s.enemyLog,enemies:enemies.length,drops:drops.length})===state,'duplicate kill effects '+JSON.stringify(flags));
  assert(gauge===(flags.ace||flags.heavy?30:12),'first kill gauge missing');
 }
 const a={o:new T.Group(),enemyId:0},b={o:new T.Group(),enemyId:0};recordEnemy(0);recordEnemy(0);
 const before=s.enemyLog[0].kills;onKill(a);onKill(b);assert(s.enemyLog[0].kills===before+2,'distinct enemies suppressed');
}
console.log('PASS: repeated kill callbacks cannot duplicate drops, split children, gauge, ace counts or catalog records')

{
 for(const e of enemyCatalog){const text=enemyMarkerDetail({enemyId:e.id});assert(text.includes(e.code)&&text.includes(enemyFamilies[e.family][0])&&text.includes(enemyFirePatterns[e.family].name),'marker/catalog mismatch');}
 for(const e of [{boss:true,enemyId:null},{generator:true},{enemyId:99}])assert(enemyMarkerDetail(e)==='','nonfighter misidentified');
 const originalLabel=label,seen=[];label=(...args)=>seen.push(args);
 try{
  cam.position.set(0,0,10);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  marker(V(),['機種','射撃'], '#fff',14,true);
  assert(seen.length===2&&seen[0][0]==='機種'&&seen[1][0]==='射撃'&&seen[1][2]-seen[0][2]===15,'multiline target layout wrong');
  seen.length=0;marker(V(),'回収','#fff',14,true);assert(seen.length===1&&seen[0][0]==='回収','single line markers changed');
 }finally{label=originalLabel}
}
console.log('PASS: all fighter target details match codex, multiline marker spacing and legacy single-line markers')

{
 const setupBattle=()=>{start({...sample,chapter:4,enemyLog:{}});mainOp=false;launch(0,1);enemies=[];shots=[];keys={};fire=false;shield=0;hp=maxHP();};
 for(const life of [0,-10]){
  setupBattle();spawn(1);const e=enemies[0];e.hp=life;e.cd=-1;e.o.position.copy(pos).add(V(0,0,-20));const before=hp;
  fight(.01,0,0);assert(!shots.some(a=>a.hostile)&&locked!==e&&hp===before,'destroyed fighter acted');
 }
 setupBattle();spawn(1);const e=enemies[0];e.bomber=true;e.cd=-1;e.o.position.copy(pos).add(V(0,0,-3));const before=hp;
 fight(.01,0,0);const after=hp;
 assert(e.crashed&&after<before&&!shots.some(a=>a.hostile)&&locked!==e,'crashed bomber fired or remained locked');
 fight(.01,0,0);assert(hp===after,'bomber contact damage repeated');
}
console.log('PASS: destroyed enemies cannot shoot or lock, bomber collision stops actions and damage occurs once')

{
 start({...sample,chapter:4,enemyLog:{}});mainOp=false;launch(0,0);
 for(let count=0;count<22;count++)for(let role=0;role<7;role++){
  spawnCount=count;spawn(1,false,role);const e=enemies.at(-1);
  assert(enemyCatalog[e.enemyId].role===role,'forced model role mismatch');
  const actual=e.ace?2:e.scout?1:e.heavy?3:e.bomber?4:e.split?5:e.healer?6:0;
  assert(actual===role,'forced behavior mismatch '+count+'/'+role);
  assert(e.hp===Math.round(135*([1,.5,2.2,3,.6,1,1][role])),'forced durability mismatch');
 }
 for(const invalid of [-1,7,1.5,'1',NaN]){spawnCount=3;spawn(1,false,invalid);assert(enemies.at(-1).scout&&enemyCatalog[enemies.at(-1).enemyId].role===1,'invalid forced role broke natural spawn');}
 spawn(0,true,6);assert(enemies.at(-1).boss&&!enemies.at(-1).healer,'forced role affected boss');
}
console.log('PASS: forced fighter roles match models, behavior and durability across spawn counts; invalid roles and bosses preserved')

{
 start({...sample,chapter:4,enemyLog:{}});for(const id of [0,2,7])recordEnemy(id);
 enemyBook(board,0);click('enemy0');assert($('previousEnemy').disabled&&!$('nextEnemy').disabled,'viewer bounds wrong');
 click('rotateRight');click('pitch');const yaw=codexYaw,pitch=codexPitch,stale=$('nextEnemy').onclick,snapshot=JSON.stringify(s);
 click('nextEnemy');assert(codexModel.userData.enemyId===2&&codexYaw===yaw&&codexPitch===pitch,'filtered navigation or angle lost');
 assert($('nextEnemy').disabled,'viewer leaked another family');click('nextEnemy');stale();assert(codexModel.userData.enemyId===2,'stale or end navigation accepted');
 click('previousEnemy');assert(codexModel.userData.enemyId===0,'previous failed');click('back');assert(mode==='enemyBook'&&ui.innerHTML.includes('表示 7機種'),'return filter lost');
 assert(JSON.stringify(s)===snapshot,'view navigation changed save');
 enemyEntry(7,board,()=>enemyBook(board),[7]);assert($('previousEnemy').disabled&&$('nextEnemy').disabled,'single entry navigation enabled');
}
console.log('PASS: discovered filtered model navigation, angle retention, bounds, stale handlers and unchanged saves')

{
 start({...sample,chapter:4,assist:true});mainOp=false;launch(0,0);enemies=[];pos.set(0,0,0);heading=tilt=0;dragUntil=0;selectedTarget=null;
 const make=(hp,x,z,flags={})=>{const e={hp,o:new T.Group(),...flags};e.o.position.set(x,0,z);return e};
 const dead=make(0,-1,-1),negative=make(-1,-2,-2),live=make(100,30,-30);
 enemies=[dead,negative,live];guidance(.1,0,0);assert(heading<0,'auto aim chose dead enemy instead of live');
 assert(foes(3).length===1&&foes(3)[0]===live,'support targeted dead enemy');
 enemies=[dead,negative];heading=tilt=0;guidance(.1,0,0);assert(heading===0&&tilt===0&&!foes(3).length,'dead-only scene changed aim');
 const boss=make(100,0,-5,{boss:true}),generator=make(100,0,-3,{generator:true}),far=make(100,0,-321);
 enemies=[boss,generator,far,live];barrier=true;assert(foes(3).length===1&&foes(3)[0]===live,'support eligibility changed');
 enemies=[live];heading=0;guidance(.1,1,0);assert(heading===0,'movement override lost');
 s.assist=false;guidance(.1,0,0);assert(heading===0,'disabled assist moved aim');
}
console.log('PASS: auto aim and support skip dead enemies, preserve shield/range exclusions and manual control')

{
 start({...sample,chapter:4,enemyLog:{}});for(const id of [0,1,7])recordEnemy(id);recordEnemy(1,true);
 const snapshot=JSON.stringify(s);
 enemyBook(board);click('statusFilter1');assert(ui.innerHTML.includes('表示 18機種')&&!ui.innerHTML.includes('id="enemy0"'),'unknown filter wrong');
 click('statusFilter2');assert(ui.innerHTML.includes('表示 2機種')&&!ui.innerHTML.includes('id="enemy1"'),'unbeaten filter wrong');
 const stale=$('statusFilter3').onclick;
 click('enemy0');assert(!$('nextEnemy').disabled,'unbeaten navigation missing');click('nextEnemy');assert(codexModel.userData.enemyId===7,'status navigation included beaten entry');
 click('back');assert(ui.innerHTML.includes('表示 2機種'),'status lost on return');stale();assert(ui.innerHTML.includes('表示 2機種'),'stale status handler accepted');
 click('familyFilter1');assert(ui.innerHTML.includes('表示 1機種'),'family and status not combined');
 click('roleFilter2');assert(ui.innerHTML.includes('表示 0機種'),'empty combination wrong');
 click('statusFilter3');assert(ui.innerHTML.includes('表示 1機種'),'defeated combination wrong');
 click('enemy1');assert($('previousEnemy').disabled&&$('nextEnemy').disabled,'filtered single entry navigation wrong');click('back');
 assert(JSON.stringify(s)===snapshot,'collection filters changed save');
 for(const invalid of [-1,4,1.5,'1',NaN]){enemyBook(board,-1,-1,invalid);assert(ui.innerHTML.includes('表示 21機種'),'invalid collection filter failed');}
}
console.log('PASS: collection filters, combined and empty results, viewer navigation, stale callbacks and unchanged records')

{
 start({...sample,chapter:4,lv:[0,0,0],fit:{}});mainOp=false;launch(0,0);pos.set(0,0,0);
 const make=(hp,x,z,flags={})=>{const e={hp,o:new T.Group(),...flags};e.o.position.set(x,0,z);return e;};
 const primary=make(80,0,-20),live=make(80,0,-30),weak=make(5,0,-40),dead=make(0,0,-50),negative=make(-9,0,-60),boss=make(80,0,-70,{boss:true}),outside=make(80,100,-20),far=make(80,0,-range()-1);
 enemies=[primary,live,weak,dead,negative,boss,outside,far];
 railPierce(primary,20,V(0,0,-1));
 assert(primary.hp===80&&live.hp===60&&weak.hp===1,'rail primary exclusion or live damage changed');
 assert(dead.hp===0&&negative.hp===-9,'rail revived destroyed enemy');
 assert(boss.hp===80&&outside.hp===80&&far.hp===80,'rail eligibility changed');
}
console.log('PASS: rail piercing never revives dead fighters and preserves primary, boss, range, angle and nonlethal exclusions')

{
 start({...sample,chapter:4,coins:0,parts:[],fit:{},lv:[0,0,0],owned:[0],weapon:0});
 for(let id=0;id<parts.length;id++){
  const before=JSON.stringify(s),comparison=partPreview(id),effect=partEffect(parts[id]),reason=partUnavailable(id);
  modulePreview(id);assert(ui.innerHTML.includes('比較候補：'+parts[id][1])&&ui.innerHTML.includes(comparison)&&ui.innerHTML.includes(effect)&&ui.innerHTML.includes(reason),'preview specification missing '+id);
  click('moduleCompare');assert(JSON.stringify(s)===before&&ui.innerHTML.includes(comparison),'comparison changed loadout or removed candidate details');
  click('back');assert(mode==='fitting'&&JSON.stringify(s)===before,'preview return changed save');
 }
}
console.log('PASS: all module previews expose candidate effects, performance and unavailable reasons without mutation')

{
 const configurations=[[],[0,3,6,11,14,17],[2,5,8,9,12,15]];
 for(let type=0;type<3;type++){
  start({...sample,type,chapter:4,coins:10000,owned:[0,1,2],parts:parts.map((_,id)=>id),fit:{},loadouts:[],lv:[0,0,0]});
  for(let slot=0;slot<3;slot++){
   s.fit=Object.fromEntries(configurations[slot].map(id=>[parts[id][0],id]));s.weapon=slot;
   loadouts();$('loadoutName'+slot).value='外装検証'+slot;click('storeLoadout'+slot);
  }
  save();start(parseSave(localStorage.starfall));
  const coins=s.coins;
  for(const slot of [0,1,2,1,0]){
   loadouts();click('applyLoadout'+slot);
   const expected=configurations[slot],root=ship.getObjectByName('module-exterior');
   const modules=root.children.filter(o=>o.userData.moduleId!==undefined).map(o=>o.userData.moduleId).sort((a,b)=>a-b);
   assert(JSON.stringify(modules)===JSON.stringify(expected),'preset exterior mismatch '+type+'/'+slot);
   assert(root.children.filter(o=>o.userData.weaponId!==undefined).length===(slot?1:0),'preset weapon residue');
   assert(!slot||ship.getObjectByName('weapon-'+slot),'preset weapon invisible');
   assert(s.weapon===slot&&s.coins===coins&&loadoutLoad(s.fit)<=capacity(),'preset changed economy or invalid fit');
   const stats=[maxHP(),maxShield(),speed(),range(),stat('cool'),stat('missile')];
   save();start(parseSave(localStorage.starfall));
   assert(JSON.stringify(stats)===JSON.stringify([maxHP(),maxShield(),speed(),range(),stat('cool'),stat('missile')]),'preset stats lost after reload');
   mainOp=false;launch(0,0);
   const launched=ship.getObjectByName('module-exterior').children.filter(o=>o.userData.moduleId!==undefined).map(o=>o.userData.moduleId).sort((a,b)=>a-b);
   assert(JSON.stringify(launched)===JSON.stringify(expected)&&(!slot||ship.getObjectByName('weapon-'+slot)),'launch lost preset exterior');
   start(parseSave(localStorage.starfall));
  }
 }
}
console.log('PASS: complete six-category presets across three frames, weapon switching, clean removal, reload stats and launch exteriors')

{
 start({...sample,chapter:4,assist:true});mainOp=false;launch(0,0);barrier=false;pos.set(0,0,0);
 for(const spec of enemyCatalog){
  const e={hp:100,o:new T.Group(),enemyId:spec.id};e.o.position.set(0,0,-20);enemies=[e];selectedTarget=null;
  cycleTarget();assert(selectedTarget===e&&notice.includes(spec.code)&&notice.includes(spec.name)&&notice.includes(enemyRoles[spec.role][0]+'型'),'selected target identity missing');
  s.assist=false;selectedTarget=null;cycleTarget();assert(notice.includes('追尾OFF'),'manual guidance instruction lost');s.assist=true;
  cycleTarget();assert(selectedTarget===null&&notice==='自動目標選択に戻しました','auto selection notice changed');
 }
 assert(targetName({generator:true,enemyId:0})==='防壁装置'&&targetName({boss:true,enemyId:0})==='指揮艦'&&targetName({enemyId:99})==='敵機','special target naming changed');
}
console.log('PASS: all 21 target selection notices match catalog identity and role, manual assist and special targets retained')

{
 for(const withdrawn of [false,true]){
  start({...sample,chapter:4,mission:2,enemyLog:{},parts:[],fit:{},lv:[0,0,0]});
  mainOp=false;launch(0,withdrawn?6:0);
  for(let role=0;role<7;role++)spawn(1,false,role);
  const victim=enemies.find(e=>!e.boss&&!e.generator&&!e.split);onKill(victim);
  const expected=JSON.stringify(s.enemyLog),progress=[s.chapter,s.mission];
  finish(false,withdrawn);
  assert(mode==='report','failed/withdrawn report missing');
  const saved=parseSave(localStorage.starfall);
  assert(JSON.stringify(saved.enemyLog)===expected,'failed/withdrawn discoveries lost');
  const snapshot=localStorage.starfall;finish(false,withdrawn);assert(localStorage.starfall===snapshot,'duplicate finish changed persisted log');
  start(saved);assert(JSON.stringify(s.enemyLog)===expected&&s.chapter===progress[0]&&s.mission===progress[1],'failed/withdrawn reload advanced or lost records');
  enemyBook();assert(ui.innerHTML.includes('確認済み '+Object.keys(s.enemyLog).length+' / 21'),'restored catalog count wrong');
 }
}
console.log('PASS: failed and withdrawn sortie catalog persistence, duplicate finish protection and unchanged chapter progress')

{
 start({...sample,chapter:4,enemyLog:{}});mainOp=false;launch(0,0);
 enemies=[];
 for(const role of [6,6,0,1,2,3,4,5])spawn(1,false,role);
 const formation=[...enemies],originalLog=JSON.stringify(s.enemyLog);
 const reset=()=>{enemies=[...formation];for(const e of enemies){e.hp=10;e.o.position.set(0,0,0)}};
 for(const steps of [1,30,60,144]){
  reset();for(let i=0;i<steps;i++)repairEnemyFormation(1/steps);
  formation.forEach((e,i)=>assert(Math.abs(e.hp-(i<2?22:34))<1e-8,'repair frame dependence '+steps+'/'+i));
 }
 reset();enemies.reverse();repairEnemyFormation(1);
 formation.forEach((e,i)=>assert(e.hp===(i<2?22:34),'repair depends on enemy iteration order '+i));
 reset();formation[0].hp=0;repairEnemyFormation(1);
 assert(formation[0].hp===0&&formation[1].hp===10,'destroyed healer revived or survivor self-healed');
 formation.slice(2).forEach(e=>assert(e.hp===22,'destroyed healer still contributed'));
 reset();formation[0].o.position.set(90,0,0);repairEnemyFormation(1);
 assert(formation[0].hp===10&&formation[1].hp===10,'healers repaired across exact range boundary');
 formation.slice(2).forEach(e=>assert(e.hp===22,'out-of-range healer still contributed'));
 reset();for(const e of formation)e.hp=e.max-1;repairEnemyFormation(1);
 formation.forEach(e=>assert(e.hp===e.max,'stacked repair exceeded role maximum'));
 assert(JSON.stringify(s.enemyLog)===originalLog,'repair modified encounter or kill records');
}
console.log('PASS: spawned repair formation stacking, frame intervals, ordering, loss, range, caps and immutable codex')

{
 start({...sample,chapter:4,enemyLog:{}});
 for(const id of [6,13,20]){
  recordEnemy(id);enemyEntry(id);
  assert(ui.innerHTML.includes('距離'+enemyRepair.range+' m未満')&&ui.innerHTML.includes('毎秒'+enemyRepair.perSecond+' HP'),'repair codex rates missing '+id);
  assert(ui.innerHTML.includes('自機と指揮艦は対象外')&&ui.innerHTML.includes('複数機の修復は重なり'),'repair codex exclusions missing '+id);
 }
}
console.log('PASS: all repair fighter entries explain shared rates, range, exclusions and stacking')
{
 start({...sample,chapter:4,enemyLog:{}});
 for(const id of [0,7,20]){recordEnemy(id);recordEnemy(id);recordEnemy(id,true)}
 const before=JSON.stringify(s);
 enemyEntry(0,board,()=>enemyBook(board),[0,7,20]);
 for(const id of [0,7,20]){
  assert(codexModel.userData.enemyId===id&&ui.innerHTML.includes('遭遇 2 / 撃破 1'),'entry record missing '+id);
  if(id!==20)click('nextEnemy');
 }
 assert(JSON.stringify(s)===before,'record viewing mutated save');
}
console.log('PASS: encounter and kill counts in detail navigation without save mutation')
{
 start({...sample,chapter:4,parts:[],fit:{},loadouts:[],weapon:0,owned:[0]});
 fitting('装甲');click('loadouts');
 $('loadoutName0').value='確認';click('storeLoadout0');
 $('loadoutName0').value='改名';click('renameLoadout0');
 click('applyLoadout0');click('back');
 assert(mode==='fitting'&&ui.innerHTML.includes('id="previewPart0"')&&!ui.innerHTML.includes('id="previewPart3"'),'loadout return lost fitting category');
}
console.log('PASS: fitting category retained through loadout save rename apply and return')
{
 start({...sample,parts:[0],fit:{},loadouts:[],weapon:0,owned:[0]});
 loadouts();assert(!ui.innerHTML.includes('モジュール未搭載'),'unregistered slot described as empty equipment');
 $('loadoutName0').value='軽量';click('storeLoadout0');
 assert(ui.innerHTML.includes('モジュール未搭載'),'empty saved fit not explained');
 s.fit={装甲:0};loadouts();click('applyLoadout0');
 assert(Object.keys(s.fit).length===0&&ui.innerHTML.includes('モジュール未搭載'),'empty loadout failed to remove fitted module');
}
console.log('PASS: unregistered and saved empty module loadouts are distinguished and apply correctly')
{
 for(let id=0;id<parts.length;id++){
  const item=parts[id];
  start({...sample,type:0,coins:item[2]-1,parts:[],fit:{}});
  fitting();const before=JSON.stringify(s);
  assert($('part'+id).disabled&&partUnavailable(id).includes('コイン 1 C 不足'),'purchase boundary message '+id);
  click('part'+id);assert(JSON.stringify(s)===before,'insufficient funds changed state '+id);
  s.coins=item[2];fitting();assert(!$('part'+id).disabled,'exact price rejected '+id);
  click('part'+id);assert(s.coins===0&&s.fit[item[0]]===id&&s.parts.length===1,'exact price purchase failed '+id);
  click('remove0');assert(!Object.keys(s.fit).length,'module removal failed '+id);
  click('part'+id);assert(s.coins===0&&s.parts.length===1&&s.fit[item[0]]===id,'owned refit charged or duplicated '+id);
  save();start(parseSave(localStorage.starfall));
  assert(s.coins===0&&s.parts.includes(id)&&s.fit[item[0]]===id,'purchase reload lost state '+id);
 }
}
console.log('PASS: all 18 module price boundaries, rejection immutability, free refit and save reload')
{
 start({...sample,enemyLog:{}});
 enemyBook();assert(ui.innerHTML.includes('撃破済み 0 / 21機種'),'empty kill collection summary');
 for(const id of [0,7,20])recordEnemy(id);
 recordEnemy(0,true);recordEnemy(0);recordEnemy(0,true);recordEnemy(20,true);
 enemyBook();assert(ui.innerHTML.includes('撃破済み 2 / 21機種'),'kills counted instead of distinct types');
 click('familyFilter1');assert(ui.innerHTML.includes('撃破済み 2 / 21機種'),'filter changed global collection count');
 save();start(parseSave(localStorage.starfall));enemyBook();
 assert(ui.innerHTML.includes('撃破済み 2 / 21機種'),'collection summary lost on reload');
 for(const e of enemyCatalog)if(!s.enemyLog[e.id]?.kills){recordEnemy(e.id);recordEnemy(e.id,true)}
 enemyBook();assert(ui.innerHTML.includes('撃破済み 21 / 21機種'),'complete collection summary missing');
}
console.log('PASS: distinct defeated fighter collection summary, filters and reload')
console.log('PASS: branching routes, choice persistence, support crew, bounded chapter rewards')
console.log('PASS: chapter mission checkpoint, failure/retry, legacy migration')
console.log('PASS: 36 reachable facilities, equipment budgets/effects, ranks, persistent raid and expanded save')
console.log('PASS: touch ownership/cancellation, keyboard defaults, hangar registration')
console.log(process.argv.includes('--branches-only')?'PASS: focused branch/storage/input regressions (full campaign skipped)':'PASS: 90 campaign chapters, endings, save ownership, recovery, failed writes, corruption protection')

`;
await new AsyncFunction("THREE",setup+source+(process.argv.includes('--expansion-only')?(await import('./expansion-checks.mjs')).default:checks))(THREE);
process.exit(0);


