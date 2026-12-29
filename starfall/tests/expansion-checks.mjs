export default String.raw`
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
ui.insertAdjacentHTML=()=>{};
const base={f:0,type:0,color:'#73f6ff',name:'EXPANSION TEST',coins:10000,lv:[4,4,4],map:[],decks:[],difficulty:0};
for(const extra of [{echo:8,wing:2,war:[0,1,5],bond:{2:6},up:{repair:5},bestWave:12,aceKills:3,medals:['初陣'],records:[{rule:10,win:true,score:1,kills:2}]},{}]){
 const data={...base,...extra};assert(JSON.stringify(parseSave(JSON.stringify(data)))===JSON.stringify(data),'expanded save roundtrip');
}
for(const extra of [{echo:9},{wing:3},{war:[0,0]},{war:[1]},{war:[0,12]},{bond:{0:-1}},{up:{crit:6}},{up:{other:1}},{medals:['<script>']},{bestWave:-1}]){let rejected=false;try{parseSave(JSON.stringify({...base,...extra}))}catch{rejected=true}assert(rejected,'invalid expansion save accepted '+JSON.stringify(extra))}
const run=(k,op=0,z=1)=>{
 start(JSON.parse(JSON.stringify(base)));mainOp=raidOp=false;echoOp=op;sector=z;s.wing=0;launch(0,k);
 for(let n=0;n<16000&&mode==='battle';n++){
 fire=true;keys.KeyQ=missile===0;keys.KeyH=hp<maxHP()*.6;keys.KeyB=hp<maxHP()*.4;keys.KeyJ=true;keys.KeyG=true;
 fight(.033,0,0);
 if(k===9&&op===7&&n===0)assert(enemies.some(e=>e.boss&&e.hp>0),'final boss removed by stale target');
 }
 assert(mode==='report'&&s.records[0].win,'mode failed '+k+'/'+op+'/'+z+' hp='+hp+' kills='+kills);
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
document.body.append=oldAppend;
assert(parseSave(JSON.stringify(s)).bestWave===5,'endless record roundtrip');

console.log('PASS: expansion save validation, 8 operations, boss rush, timed battle, three threat tiers, endless wave transition; simulated combat and DOM, not browser');
`;
