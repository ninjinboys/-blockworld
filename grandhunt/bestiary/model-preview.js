// Display only pre-rendered images of the actual models. Never start WebGL in the bestiary.
const base=new URL('./thumbs/',import.meta.url);
const previousCache='grandhunt-bestiary-20261217-model-v2';
const storage=(()=>{try{return window.caches?caches.open(previousCache).catch(()=>null):Promise.resolve(null)}catch{return Promise.resolve(null)}})();
const cached=new Map();
const revision='20261217-static3';
const modelNames={'022':'煌骨竜 アルスガル','026':'殲覇竜 ヴァルゼノス'};
function show(el){
 if(el.dataset.previewReady)return;
 el.dataset.previewReady='1';
 const id=el.dataset.modelId;
 const img=new Image();
 img.alt=modelNames[id]?modelNames[id]+'の3Dモデル':'ゲーム内3Dモデル';
 img.decoding='async';
 img.loading=el.classList.contains('detail-model')?'eager':'lazy';
 img.width=640;img.height=400;
 img.onerror=async()=>{
  img.onerror=null;
  try{
   let url=cached.get(id);
   if(!url){const c=await storage;const hit=await c?.match(new URL(id+'.webp',base).href+'?v=20261217-model-v2');if(hit){url=URL.createObjectURL(await hit.blob());cached.set(id,url)}}
   if(url){img.onerror=()=>{el.textContent='モデル画像は準備中です'};img.src=url;return}
  }catch{}
  el.textContent='モデル画像は準備中です';
 };
 el.replaceChildren(img);
 img.src=new URL(id+'.webp',base).href+'?v='+(id==='026'?'valzenos-anatomical-right5':revision);
}
function scan(){for(const el of document.querySelectorAll('[data-model-id]'))show(el)}
for(const id of ['grid','dhead'])new MutationObserver(scan).observe(document.getElementById(id),{childList:true});
scan();
