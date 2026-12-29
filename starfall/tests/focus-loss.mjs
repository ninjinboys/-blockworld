// Actual input/view functions with UI substitutes; does not start a browser or Firebase.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../index.html',import.meta.url),'utf8');
const viewSource=source.slice(source.indexOf('function view(m,html)'),source.indexOf('function panel(m,t,html)'));
const blurSource=source.match(/^onblur=.*$/m)[0];
const lookSource=source.slice(source.indexOf('let lookPointer=null'),source.indexOf('hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=resetLook'))+'hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=resetLook;';
const captured=new Set();
const state={fogged:false,document:{getElementById:()=>null},mode:'deck',pausedScene:null,viewRevision:0,ui:{},stick:[1,1],keys:{KeyW:true},fire:true,boost:true,angle:1,
 hud:{hasPointerCapture:id=>captured.has(id),releasePointerCapture:id=>captured.delete(id)},
 captureControlPointer:(hud,id)=>{captured.add(id);return true},w:1000,time:10,dragUntil:0,heading:0,tilt:0,s:{sensitivity:1,invert:false},
 clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),onblur:null};
const api=Function('state','with(state){'+viewSource+lookSource+'function pause(){view("pause","")}'+blurSource+';return {view,blur:onblur};}')(state);
for(const scene of ['deck','battle']){
 api.view(scene,'');state.keys={KeyW:true,Space:true};state.stick=[1,-1];state.fire=state.boost=true;
 state.hud.onpointerdown({pointerId:7,pointerType:'touch',clientX:750,clientY:250});assert(captured.has(7));
 api.blur();assert.equal(state.mode,'pause');assert.equal(state.pausedScene,scene);assert.equal(captured.size,0);
 assert.deepEqual(state.keys,{});assert.deepEqual(state.stick,[0,0]);assert(!state.fire&&!state.boost);
 const heading=state.heading;state.hud.onpointermove({pointerId:7,clientX:900,clientY:300});assert.equal(state.heading,heading);
 api.view(scene,'');state.hud.onpointermove({pointerId:7,clientX:950,clientY:350});assert.equal(state.heading,heading,'stale gesture resumed');
 state.hud.onpointerdown({pointerId:8,pointerType:'touch',clientX:750,clientY:250});
 state.hud.onpointermove({pointerId:8,clientX:760,clientY:250});assert(state.heading<heading,'fresh gesture blocked');
 state.hud.onpointercancel({pointerId:8});assert.equal(captured.size,0);
}
console.log('PASS: shipped blur/view/look functions pause both live modes, clear movement/fire/boost, release capture, reject stale gestures and accept fresh gestures. UI substitutes only.');

