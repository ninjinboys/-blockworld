import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import {architectureGeometry,move,locateRoom,destinationInfo} from './carrier-navigation.mjs';
const $=id=>document.getElementById(id);
try{
 const response=await fetch('./carrier-architecture.json');if(!response.ok)throw Error('配置を取得できません: '+response.status);
 const p=await response.json(),geometries=Object.fromEntries(Object.keys(p.levels).map(d=>[d,architectureGeometry(p,d)])),scene=new T.Scene();scene.background=new T.Color('#091621');
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
 const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,10000);scene.add(new T.HemisphereLight(0xddeeff,0x30363e,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(500,1500,500);scene.add(light);
 const groups={};
 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.95,metalness:0});
 const floorMat=mat(0x34566a),wallMat=mat(0x8397a0),gold=mat(0xbaa572),hullMat=mat(0x334552);
 function instances(group,rects,height,m,y){const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),m,rects.length),matrix=new T.Matrix4();rects.forEach((r,i)=>{matrix.compose(new T.Vector3(r[0]+r[2]/2,y,r[1]+r[3]/2),new T.Quaternion(),new T.Vector3(r[2],height,r[3]));mesh.setMatrixAt(i,matrix);});group.add(mesh);}
 for(const [deck,g] of Object.entries(geometries)){
  const group=new T.Group();group.position.y=g.elevation;scene.add(group);groups[deck]=group;
  instances(group,g.floor,.15,floorMat,0);instances(group,g.walls,3,wallMat,1.5);
 }
 // Large docks are context geometry, not walkable floors until their circulation is designed.
 instances(groups.dock,[...p.docks,...p.gates].map(q=>q.rect),.2,hullMat,0);
 instances(groups.dock,p.vessels.map(q=>q.rect),120,gold,100);
 const marker=new T.Mesh(new T.RingGeometry(.7,1,24),new T.MeshBasicMaterial({color:0xffd46c,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;scene.add(marker);
 const pilot=new T.Mesh(new T.CapsuleGeometry(.3,1.1,3,6),gold);scene.add(pilot);
 let destination='',lastGuide=-Infinity;
 let mode='dock',geo=geometries.dock,walking=false,first=false,yaw=0,pitch=.9,distance=2300,pos={...geo.spawn},keys={},touchKeys=new Set(),pointer=null,lastX=0,lastY=0;
 function reset(){keys={};touchKeys.clear();pointer=null;for(const b of document.querySelectorAll('[data-key]'))b.dataset.pointer='';}
 function choose(next){reset();mode=next;geo=geometries[next];destination='';lastGuide=-Infinity;$('destination').replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='選択なし';$('destination').append(empty);for(const r of geo.rooms){const option=document.createElement('option');option.value=r.id;option.textContent=r.id+' '+r.name;$('destination').append(option);}walking=false;for(const [key,g] of Object.entries(groups))g.visible=key===next;$('pad').style.display='none';$('help').textContent='ドラッグ：全体を回す　ホイール：距離';distance=2300;pitch=.9;}
 $('destination').onchange=()=>{destination=$('destination').value;lastGuide=-Infinity;};
 for(const button of document.querySelectorAll('[data-deck]'))button.onclick=()=>choose(button.dataset.deck);
 $('walk').onclick=()=>{const selected=destination;choose(mode);destination=selected;$('destination').value=selected;walking=true;pos={...geo.spawn};yaw=0;pitch=.12;$('pad').style.display='grid';$('help').textContent='WASD／矢印ボタン：移動　画面ドラッグ：視線　Shift：走る';};$('view').onclick=()=>{first=!first;};
 renderer.domElement.onpointerdown=e=>{if(pointer!==null||e.button!==0)return;pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(pointer);};
 renderer.domElement.onpointermove=e=>{if(e.pointerId!==pointer)return;yaw-=(e.clientX-lastX)*.004;pitch=T.MathUtils.clamp(pitch+(e.clientY-lastY)*.004,walking?-.8:.15,1.4);lastX=e.clientX;lastY=e.clientY;};
 const end=e=>{if(e.pointerId===pointer)pointer=null;};renderer.domElement.onpointerup=end;renderer.domElement.onpointercancel=end;renderer.domElement.onlostpointercapture=end;
 renderer.domElement.onwheel=e=>{if(!walking){distance=T.MathUtils.clamp(distance+e.deltaY,100,4000);e.preventDefault();}};
 addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)){keys[e.code]=true;e.preventDefault();}});addEventListener('keyup',e=>delete keys[e.code]);addEventListener('blur',reset);
 for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{if(b.dataset.pointer)return;b.dataset.pointer=String(e.pointerId);b.setPointerCapture(e.pointerId);touchKeys.add(b.dataset.key);};const stop=e=>{if(b.dataset.pointer===String(e.pointerId)){b.dataset.pointer='';touchKeys.delete(b.dataset.key);}};b.onpointerup=stop;b.onpointercancel=stop;b.onlostpointercapture=stop;}
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);resize();choose('dock');
 const down=code=>!!keys[code]||touchKeys.has(code);
 const map=$('deckmap').getContext('2d');
 function updateGuide(now){
  if(now-lastGuide<200)return;lastGuide=now;
  const target=destinationInfo(p,geo,destination,pos),room=walking?locateRoom(geo,pos):null;
  $('location').textContent=walking?(room?`現在地：${room.name} (${room.id})`:'現在地：連絡通路／昇降機前'):'甲板全体を表示中';
  $('target').textContent=target?(walking?(target.arrived?'目的地の室内です':`${target.room.name} 入口まで直線 ${Math.round(target.distance)}m（経路距離ではありません）`):`目的地：${target.room.name}`):'目的地を選ぶと入口を黄色で示します。';
  marker.visible=!!target;if(target)marker.position.set(target.point[0],geo.elevation+.2,target.point[1]);
  if(!map)return;
  map.clearRect(0,0,480,320);map.fillStyle='#07111a';map.fillRect(0,0,480,320);
  const draw=(r,color)=>{map.fillStyle=color;map.fillRect(r[0]*.2,r[1]*.2,Math.max(.7,r[2]*.2),Math.max(.7,r[3]*.2));};
  for(const r of geo.floor)draw(r,'#385364');
  for(const r of geo.rooms)draw(r.rect,r.id===destination?'#aa8644':'#6b8797');
  for(const core of p.cores){map.fillStyle='#cbd7df';map.fillRect(core.point[0]*.2-2,core.point[1]*.2-2,4,4);}
  if(target){map.strokeStyle='#ffd46c';map.beginPath();map.arc(target.point[0]*.2,target.point[1]*.2,5,0,Math.PI*2);map.stroke();}
  if(walking){map.save();map.translate(pos.x*.2,pos.z*.2);map.rotate(-yaw);map.fillStyle='#64e4ef';map.beginPath();map.moveTo(0,-6);map.lineTo(-4,4);map.lineTo(4,4);map.closePath();map.fill();map.restore();}
 }
 let last=performance.now();function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;pilot.visible=walking&&!first;
  if(walking){let side=Number(down('KeyD'))-Number(down('KeyA')),forward=Number(down('KeyW'))-Number(down('KeyS')),norm=Math.max(1,Math.hypot(side,forward)),speed=(keys.ShiftLeft||keys.ShiftRight?12:6)*dt/norm;
   pos=move(geo,pos,(Math.cos(yaw)*side-Math.sin(yaw)*forward)*speed,(-Math.sin(yaw)*side-Math.cos(yaw)*forward)*speed);
   pilot.position.set(pos.x,geo.elevation+.9,pos.z);const eye=new T.Vector3(pos.x,geo.elevation+1.7,pos.z),dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.position.copy(eye);
   if(!first){const delta=dir.clone().multiplyScalar(-4);delta.y+=1;const ray=new T.Raycaster(eye,delta.clone().normalize(),0,delta.length());groups[mode].updateWorldMatrix(true,true);const hits=ray.intersectObjects(groups[mode].children,false);camera.position.addScaledVector(delta,hits.length?Math.max(0,(hits[0].distance-.2)/delta.length()):1);}
   camera.lookAt(eye.clone().addScaledVector(dir,15));$('status').textContent=`甲板 +${geo.elevation}m / x ${pos.x.toFixed(1)} / z ${pos.z.toFixed(1)} / ${first?'一人称':'三人称'}`;
  }else{const centre=new T.Vector3(1200,geo.elevation+40,800);camera.position.copy(centre).add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance));camera.lookAt(centre);$('status').textContent=`${geo.rooms.length}代表空間 / +${geo.elevation}m / 人員扉・通路は配置05 / 高さ・家具は簡易表示`;}
  updateGuide(now);renderer.render(scene,camera);requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
}catch(error){$('error').textContent='3D検証モデルを起動できませんでした。'+error.message;}
