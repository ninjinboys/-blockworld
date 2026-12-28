// Node event doubles, not browser/device verification.
import assert from 'node:assert/strict';
import {bindWalkthroughInput} from '../design/walkthrough-input.mjs';
class Element {
 constructor(control=false,key){this.control=control;this.dataset={key};this.events={};this.captured=new Set();}
 addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
 emit(type,fields={}){const e={target:this,button:0,pointerId:1,clientX:0,clientY:0,prevented:false,preventDefault(){this.prevented=true;},...fields};for(const fn of this.events[type]??[])fn(e);return e;}
 closest(){return this.control?this:null;}
 setPointerCapture(id){this.captured.add(id);}
 hasPointerCapture(id){return this.captured.has(id);}
 releasePointerCapture(id){this.captured.delete(id);this.emit('lostpointercapture',{pointerId:id});}
 focus(){doc.activeElement=this;doc.emit('focusin',{target:this});}
}
const host=new Element(),doc=new Element(),surface=new Element(),w=new Element(true,'KeyW'),d=new Element(true,'KeyD'),select=new Element(true);
let walking=true,look=[];
const input=bindWalkthroughInput({surface,buttons:[w,d],host,doc,canWalk:()=>walking,onLook:(x,y)=>look.push([x,y])});
const press=(code,fields={})=>host.emit('keydown',{code,...fields});
assert.equal(press('KeyW').prevented,true);assert(input.down('KeyW'));
doc.emit('focusin',{target:select});assert(!input.down('KeyW'));
assert.equal(press('KeyW',{target:select}).prevented,false);assert(!input.down('KeyW'));
assert.equal(press('KeyW',{repeat:true}).prevented,false);assert(!input.down('KeyW'));
press('KeyW');host.emit('keyup',{code:'KeyW'});assert(!input.down('KeyW'));
for(const field of ['ctrlKey','metaKey','altKey','isComposing']){assert.equal(press('KeyW',{[field]:true}).prevented,false);assert(!input.down('KeyW'));}
walking=false;press('KeyW');w.emit('pointerdown');assert(!input.down('KeyW'));walking=true;
// Independent look and two touch directions. A second look pointer cannot replace the first.
surface.emit('pointerdown',{pointerId:10,clientX:5,clientY:7});assert.equal(doc.activeElement,surface);
surface.emit('pointerdown',{pointerId:11});surface.emit('pointermove',{pointerId:11,clientX:99});assert.equal(look.length,0);
w.emit('pointerdown',{pointerId:20});d.emit('pointerdown',{pointerId:21});assert(input.down('KeyW')&&input.down('KeyD'));
assert.equal(look.length,0,'movement must not rotate view');
surface.emit('pointermove',{pointerId:10,clientX:8,clientY:12});assert.deepEqual(look,[[3,5]]);
w.emit('pointerup',{pointerId:99});assert(input.down('KeyW'));
press('KeyW');w.emit('pointercancel',{pointerId:20});assert(input.down('KeyW'),'keyboard survives touch cancellation');
host.emit('keyup',{code:'KeyW'});assert(!input.down('KeyW'));
assert(!w.hasPointerCapture(20));assert(input.down('KeyD'));
input.reset();assert(!input.down('KeyD'));assert.equal(surface.captured.size+d.captured.size,0);
surface.emit('pointermove',{pointerId:10,clientX:80});assert.equal(look.length,1);
for(const cancel of [()=>host.emit('blur'),()=>{doc.hidden=true;doc.emit('visibilitychange');},()=>doc.emit('focusin',{target:select})]){
 doc.hidden=false;press('KeyW');w.emit('pointerdown',{pointerId:20});surface.emit('pointerdown',{pointerId:10});cancel();
 assert(!input.down('KeyW'));assert.equal(w.captured.size+surface.captured.size,0);
}
doc.hidden=true;press('KeyD');d.emit('pointerdown');surface.emit('pointerdown');assert(!input.down('KeyD'));assert.equal(surface.captured.size,0);
doc.hidden=false;w.setPointerCapture=()=>{throw Error('inactive pointer');};w.emit('pointerdown');assert(!input.down('KeyW'));
d.emit('pointerdown',{button:2});assert(!input.down('KeyD'));
console.log('PASS prototype input: UI focus, modifiers, capture ownership, simultaneous touch/keyboard/look, cancellation, held-key repeat, hidden document');

// Walking touch look belongs to the right half, including when a canvas is offset.
input.reset();surface.getBoundingClientRect=()=>({left:100,width:800});
const baseline=look.length;
for(const x of [100,499]){surface.emit('pointerdown',{pointerId:40,pointerType:'touch',clientX:x});surface.emit('pointermove',{pointerId:40,clientX:x+60});surface.emit('pointerup',{pointerId:40});}
assert.equal(look.length,baseline,'left movement-side touch rotates walking view');
surface.emit('pointerdown',{pointerId:41,pointerType:'touch',clientX:500});surface.emit('pointermove',{pointerId:41,clientX:520});surface.emit('pointerup',{pointerId:41});assert.equal(look.length,baseline+1);
walking=false;surface.emit('pointerdown',{pointerId:42,pointerType:'touch',clientX:110});surface.emit('pointermove',{pointerId:42,clientX:130});surface.emit('pointerup',{pointerId:42});assert.equal(look.length,baseline+2,'overview touch orbit disabled');
console.log('PASS: left touch excluded while walking, right boundary accepted, overview orbit retained. Event substitutes only.');
