import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import {serviceGeometry,move} from './carrier-navigation.mjs';
const $=id=>document.getElementById(id);
try{
 const response=await fetch('./carrier-layout.json');if(!response.ok)throw Error('配置を取得できません: '+response.status);
 const p=await response.json(),geo=serviceGeometry(p),scene=new T.Scene();scene.background=new T.Color('#091621');
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
 const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,10000);scene.add(new T.HemisphereLight(0xddeeff,0x30363e,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(500,1500,500);scene.add(light);
 const dock=new T.Group(),service=new T.Group();scene.add(dock,service);service.position.y=320;
 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.95,metalness:0});const floorMat=mat(0x34566a),wallMat=mat(0x8397a0),gold=mat(0xbaa572),hullMat=mat(0x334552);
 const cube=(g,x,y,z,w,h,d,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o;};
 const floor=(g,r,m,y=0)=>cube(g,r[0]+r[2]/2,y,r[1]+r[3]/2,r[2],.2,r[3],m);
 for(const d of p.docks){floor(dock,d.rect,floorMat);floor(dock,d.gate.rect,hullMat);const [x,z,w,h]=d.rect;
  cube(dock,x+w/2,80,z,w,160,3,wallMat);cube(dock,x+w/2,80,z+h,w,160,3,wallMat);cube(dock,x+w,80,z+h/2,3,160,h,wallMat);
  const v=d.vessel,r=v.rect;cube(dock,r[0]+r[2]/2,100,r[1]+r[3]/2,r[2],120,r[3],gold);
 }
 for(const q of p.plants){const r=q.rect;cube(dock,r[0]+r[2]/2,60,r[1]+r[3]/2,r[2],120,r[3],hullMat);}
 // Instancing keeps 762 floors and thousands of wall segments in a few draw calls.
 function instances(rects,height,m,y){const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),m,rects.length),matrix=new T.Matrix4();rects.forEach((r,i)=>{matrix.compose(new T.Vector3(r[0]+r[2]/2,y,r[1]+r[3]/2),new T.Quaternion(),new T.Vector3(r[2],height,r[3]));mesh.setMatrixAt(i,matrix);});service.add(mesh);}
 instances(geo.floor,.15,floorMat,0);instances(geo.walls,3,wallMat,1.5);
 const pilot=new T.Mesh(new T.CapsuleGeometry(.3,1.1,3,6),gold);scene.add(pilot);
 let mode='dock',walking=false,first=false,yaw=0,pitch=.9,distance=2300,pos={x:460,z:122},keys={},pointer=null,lastX=0,lastY=0;
 function reset(){keys={};pointer=null;for(const b of document.querySelectorAll('[data-key]'))b.dataset.pointer='';}
 function choose(next){reset();mode=next;walking=false;dock.visible=next==='dock';service.visible=!dock.visible;$('pad').style.display='none';$('help').textContent='ドラッグ：全体を回す　ホイール：距離';distance=2300;pitch=.9;}
 $('dock').onclick=()=>choose('dock');$('service').onclick=()=>choose('service');
 $('walk').onclick=()=>{choose('service');walking=true;pos={x:460,z:122};yaw=0;pitch=.12;$('pad').style.display='grid';$('help').textContent='WASD／矢印ボタン：移動　画面ドラッグ：視線　Shift：走る';};$('view').onclick=()=>{first=!first;};
 renderer.domElement.onpointerdown=e=>{if(pointer!==null||e.button!==0)return;pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(pointer);};
 renderer.domElement.onpointermove=e=>{if(e.pointerId!==pointer)return;yaw-=(e.clientX-lastX)*.004;pitch=T.MathUtils.clamp(pitch+(e.clientY-lastY)*.004,walking?-.8:.15,1.4);lastX=e.clientX;lastY=e.clientY;};
 const end=e=>{if(e.pointerId===pointer)pointer=null;};renderer.domElement.onpointerup=end;renderer.domElement.onpointercancel=end;renderer.domElement.onlostpointercapture=end;
 renderer.domElement.onwheel=e=>{if(!walking){distance=T.MathUtils.clamp(distance+e.deltaY,100,4000);e.preventDefault();}};
 addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)){keys[e.code]=true;e.preventDefault();}});addEventListener('keyup',e=>delete keys[e.code]);addEventListener('blur',reset);
 for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{if(b.dataset.pointer)return;b.dataset.pointer=String(e.pointerId);b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true;};const stop=e=>{if(b.dataset.pointer===String(e.pointerId)){b.dataset.pointer='';delete keys[b.dataset.key];}};b.onpointerup=stop;b.onpointercancel=stop;b.onlostpointercapture=stop;}
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);resize();choose('dock');
 let last=performance.now();function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;pilot.visible=walking&&!first;
  if(walking){let side=Number(!!keys.KeyD)-Number(!!keys.KeyA),forward=Number(!!keys.KeyW)-Number(!!keys.KeyS),norm=Math.max(1,Math.hypot(side,forward)),speed=(keys.ShiftLeft||keys.ShiftRight?12:6)*dt/norm;
   pos=move(geo,pos,(Math.cos(yaw)*side-Math.sin(yaw)*forward)*speed,(-Math.sin(yaw)*side-Math.cos(yaw)*forward)*speed);
   pilot.position.set(pos.x,320.9,pos.z);const eye=new T.Vector3(pos.x,321.7,pos.z),dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.position.copy(eye);
   if(!first){const delta=dir.clone().multiplyScalar(-4);delta.y+=1;const ray=new T.Raycaster(eye,delta.clone().normalize(),0,delta.length());const hits=ray.intersectObjects(service.children,false);camera.position.addScaledVector(delta,hits.length?Math.max(0,(hits[0].distance-.2)/delta.length()):1);}
   camera.lookAt(eye.clone().addScaledVector(dir,15));$('status').textContent=`甲板 +320m / x ${pos.x.toFixed(1)} / z ${pos.z.toFixed(1)} / ${first?'一人称':'三人称'}`;
  }else{const centre=new T.Vector3(1200,mode==='dock'?40:320,800);camera.position.copy(centre).add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance));camera.lookAt(centre);$('status').textContent=mode==='dock'?'800m級収容艦 × 2 / 広場ではなく艦内ドック':'762室 / 壁と扉を実寸配置 / 家具未配置';}
  renderer.render(scene,camera);requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
}catch(error){$('error').textContent='3D検証モデルを起動できませんでした。'+error.message;}
