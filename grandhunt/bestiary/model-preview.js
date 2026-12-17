// Fast path: pre-rendered WebP from the actual game assets. WebGL only as a fallback.
const saved=new Map(),pending=new Set(),active=new Map(),failed=new Set();
const base=new URL('./thumbs/',import.meta.url);
const rev='20261217-model-v2';
let renderModule,draining=false;
const storage=(()=>{try{return window.caches?caches.open('grandhunt-bestiary-'+rev).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}})();
function imgURL(id){return new URL(id+'.webp',base).href+'?v='+rev}
function paint(id){for(const el of document.querySelectorAll('[data-model-id="'+id+'"]')){if(saved.has(id)){if(el.querySelector('img')?.src===saved.get(id))continue;const img=new Image();img.alt='ゲーム内3Dモデル';img.decoding='async';img.src=saved.get(id);el.replaceChildren(img);}else if(failed.has(id)){el.textContent='モデル画像の読み込みに失敗';}}}
async function staticImage(id){const url=imgURL(id),c=await storage;try{const hit=await c?.match(url);if(hit)return URL.createObjectURL(await hit.blob());const res=await fetch(url);if(res.ok&&/^image\//i.test(res.headers.get('content-type')||'')){if(c)await c.put(url,res.clone()).catch(()=>{});return URL.createObjectURL(await res.blob());}}catch{}return null}
async function drain(){if(draining)return;draining=true;try{while(pending.size){const id=pending.values().next().value;pending.delete(id);if(saved.has(id))continue;try{renderModule ||= import('./model-renderer.js?v=2');const {capture}=await renderModule;const url=await capture(id);saved.set(id,url);const c=await storage;if(c){const b=await (await fetch(url)).blob();await c.put(imgURL(id),new Response(b,{headers:{'content-type':'image/webp'}})).catch(()=>{});}}catch(e){console.warn('Bestiary '+id,e);failed.add(id);}paint(id);await new Promise(r=>requestAnimationFrame(r));}}finally{draining=false;}}
function request(id){if(saved.has(id)||failed.has(id)){paint(id);return}if(active.has(id))return;const task=staticImage(id).then(url=>{if(url){saved.set(id,url);paint(id)}else{pending.add(id);drain()}}).finally(()=>active.delete(id));active.set(id,task)}
const io=new IntersectionObserver(list=>{for(const e of list)if(e.isIntersecting){io.unobserve(e.target);request(e.target.dataset.modelId)}},{rootMargin:'250px'});
function scan(){for(const el of document.querySelectorAll('[data-model-id]')){const id=el.dataset.modelId;if(saved.has(id)||failed.has(id)){paint(id)}else if(!el.dataset.observed){el.dataset.observed='1';io.observe(el)}}}
for(const id of ['grid','dhead'])new MutationObserver(scan).observe(document.getElementById(id),{childList:true});scan();
