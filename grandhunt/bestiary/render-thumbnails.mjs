import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const dest='grandhunt/bestiary/thumbs';
await mkdir(dest,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:800,height:500}});
 page.on('pageerror',e=>console.error(e));
 await page.goto('http://127.0.0.1:8765/grandhunt/bestiary/render-thumbnails.html');
 await page.waitForFunction(()=>typeof window.captureModel==='function',{},{timeout:90000});
 for(let n=1;n<=21;n++){
  const id=String(n).padStart(3,'0');
  const data=await page.evaluate(async id=>await window.captureModel(id),id);
  if(!data.startsWith('data:image/webp;base64,'))throw new Error('Invalid WebP '+id);
  const bytes=Buffer.from(data.split(',')[1],'base64');
  if(bytes.length<1500)throw new Error('Empty render '+id);
  await writeFile(dest+'/'+id+'.webp',bytes);
  console.log(id,bytes.length);
 }
} finally {await browser.close();}
