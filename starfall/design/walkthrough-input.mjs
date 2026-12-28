// Input ownership for the carrier prototype; no movement or camera state is stored here.
export function bindWalkthroughInput({surface,buttons,host,doc,canWalk,onLook}){
 const keyboard=new Set(),touch=new Map(),captures=new Map();
 let look=null;
 const codes=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight']);
 const editing=target=>!!target?.closest?.('input,select,textarea,button,a,[contenteditable]:not([contenteditable="false"])');
 function release(id){const element=captures.get(id);captures.delete(id);if(element?.hasPointerCapture(id))element.releasePointerCapture(id);}
 function stop(id){if(look?.id===id)look=null;touch.delete(id);release(id);}
 function reset(){keyboard.clear();touch.clear();look=null;for(const id of [...captures.keys()])release(id);}
 function capture(element,e){try{element.setPointerCapture(e.pointerId);captures.set(e.pointerId,element);return true;}catch{return false;}}
 host.addEventListener('keydown',e=>{
  if(!codes.has(e.code)||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||editing(e.target)||!canWalk()||doc.hidden)return;
  // A key held across focus loss must be released and pressed again.
  if(e.repeat&&!keyboard.has(e.code))return;
  keyboard.add(e.code);e.preventDefault();
 });
 host.addEventListener('keyup',e=>keyboard.delete(e.code));
 host.addEventListener('blur',reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();});
 doc.addEventListener('focusin',e=>{if(editing(e.target))reset();});
 surface.tabIndex=0;
 surface.addEventListener('pointerdown',e=>{
  if(look||e.button!==0||doc.hidden)return;
  if(canWalk()&&e.pointerType==='touch'){
   const bounds=surface.getBoundingClientRect();
   if(e.clientX<bounds.left+bounds.width/2)return;
  }
  surface.focus({preventScroll:true});
  if(capture(surface,e))look={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 surface.addEventListener('pointermove',e=>{
  if(look?.id!==e.pointerId)return;
  onLook(e.clientX-look.x,e.clientY-look.y);look.x=e.clientX;look.y=e.clientY;
 });
 for(const element of [surface,...buttons])for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,e=>stop(e.pointerId));
 for(const button of buttons)button.addEventListener('pointerdown',e=>{
  if(e.button!==0||!canWalk()||doc.hidden||captures.has(e.pointerId)||[...touch.values()].includes(button.dataset.key))return;
  // Keep touch movement from stealing focus from the independently dragged view.
  e.preventDefault();
  if(capture(button,e))touch.set(e.pointerId,button.dataset.key);
 });
 return {reset,down:code=>keyboard.has(code)||[...touch.values()].includes(code)};
}

