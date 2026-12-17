import * as THREE from '../vendor/three.module.min.js';
import {buildBeast,loadBeastTextures} from '../models.js?v=forge1';
import {buildFauna} from '../fauna-models.js?v=wildlife-body1';
import {buildEmberjaw} from '../emberjaw.js?v=wildlife-walk1';
import {buildScarlet} from '../scarlet-wyvern.js?v=scarlet-hunt1';
import {GLTFLoader} from '../ironjaw/vendor/loaders/GLTFLoader.js';
const kinds={'001':'branch','002':'boar','003':'wolf','004':'hyena','005':'armadillo','006':'ember','007':'bear','008':'chameleon','009':'scorpion','010':'shark','011':'croc','012':'crab','013':'frog','014':'salamander','015':'beetle','016':'sabertooth','017':'owl','018':'scarlet'};
const glbs={'019':'../ironjaw/ironjaw-motion.glb?v=ostelgar-details1','020':'../magragan/magragan.glb?v=magragan21','021':'../zegrado/zegrado.glb?v=zegrado-black1'};
const canvas=document.createElement('canvas');
let loading=false,waiters=[];
THREE.DefaultLoadingManager.onStart=()=>{loading=true};
THREE.DefaultLoadingManager.onLoad=()=>{loading=false;for(const done of waiters.splice(0))done()};
async function settle(){if(loading)await Promise.race([new Promise(r=>waiters.push(r)),new Promise(r=>setTimeout(r,12000))]);}
let renderer,details;
const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);
scene.add(new THREE.HemisphereLight(0xf4f3eb,0x82827d,2.0));
for(const [color,intensity,x,y,z] of [[0xffedd4,2.6,4,6,5],[0xd7e5ff,1.6,-5,3,-3],[0xffffff,.9,1,1,-5]]){const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);}
function init(){if(renderer)return;renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,400,false);renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;}
async function model(id,parent){if(glbs[id]){const a=await new GLTFLoader().loadAsync(new URL(glbs[id],import.meta.url).href);parent.add(a.scene);return a.scene;}const k=kinds[id];if(k==='branch'||k==='ember'){details ||= loadBeastTextures();return (k==='branch'?buildBeast(parent,await details):buildEmberjaw(parent,await details)).root;}if(k==='scarlet')return buildScarlet(parent).root;return buildFauna(parent,k).root;}
async function textures(root){const maps=new Set();root.traverse(o=>{for(const m of [].concat(o.material||[])){for(const v of Object.values(m))if(v?.isTexture)maps.add(v);}});await Promise.allSettled([...maps].map(t=>{const img=t.image;return img?.decode?img.decode():Promise.resolve();}));}
export async function capture(id){init();const parent=new THREE.Group();scene.add(parent);try{const root=await model(id,parent);await settle();await textures(root);root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root);if(box.isEmpty())throw new Error('empty model');const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());const scale=1/Math.max(size.x,size.y,size.z);parent.scale.setScalar(scale);parent.position.copy(center).multiplyScalar(-scale);parent.updateMatrixWorld(true);const dir=glbs[id]?new THREE.Vector3(1,.38,1.6):new THREE.Vector3(1.6,.42,1);camera.position.copy(dir.normalize().multiplyScalar(3));camera.lookAt(0,0,0);camera.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(parent);let maxX=0,maxY=0;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const p=new THREE.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);maxX=Math.max(maxX,Math.abs(p.x));maxY=Math.max(maxY,Math.abs(p.y));}const h=Math.max(maxY,maxX/1.6)*1.1;camera.left=-h*1.6;camera.right=h*1.6;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();renderer.render(scene,camera);return canvas.toDataURL('image/webp',.9);}finally{scene.remove(parent);}}
