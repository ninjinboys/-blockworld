import {deckOverview} from './deck-overview.mjs';
import {mapLabels} from './map-labels.mjs';
import {mapViewport} from './map-viewport.mjs';
import {createRouteGuide} from './route-guide.mjs';
import {routeGraph,findRoute} from './three-layer-wayfinding.mjs';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
import {move,locateRoom,destinationInfo} from './carrier-navigation.mjs';
import {bindWalkthroughInput} from './walkthrough-input.mjs';
import {threeLayerView} from './three-layer-view.mjs';
import {nearbyCore,transit} from './three-layer-transit.mjs';
import {threeLayerVolumes} from './three-layer-volumes.mjs';
const $=id=>document.getElementById(id);
try{
 const response=await fetch('./carrier-three-layer.json');if(!response.ok)throw Error('配置を取得できません: '+response.status);
 const data=await response.json(),p=threeLayerView(data),geometries=p.geometries,scene=new T.Scene();scene.background=new T.Color('#091621');
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
 const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,10000);scene.add(new T.HemisphereLight(0xddeeff,0x30363e,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(500,1500,500);scene.add(light);
 const groups={};
 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.95,metalness:0});
 const floorMat=mat(0x34566a),wallMat=mat(0x8397a0),gold=mat(0xbaa572);
 function instances(group,rects,height,m,y){const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),m,rects.length),matrix=new T.Matrix4();rects.forEach((r,i)=>{matrix.compose(new T.Vector3(r[0]+r[2]/2,y,r[1]+r[3]/2),new T.Quaternion(),new T.Vector3(r[2],height,r[3]));mesh.setMatrixAt(i,matrix);});group.add(mesh);}
 for(const [deck,g] of Object.entries(geometries)){
  const group=new T.Group();group.position.y=g.elevation;scene.add(group);groups[deck]=group;
  instances(group,g.floor,.15,floorMat,0);
  for(const volume of threeLayerVolumes(g)){
   instances(group,volume.walls,volume.height,wallMat,volume.height/2);
   if(volume.headers.length)instances(group,volume.headers.map(h=>h.rect),volume.height-volume.doorwayHeight,wallMat,(volume.height+volume.doorwayHeight)/2);
  }
 }
 for(const core of p.cores)for(const deck of core.decks){
  const pad=new T.Mesh(new T.RingGeometry(3.6,4,32),new T.MeshBasicMaterial({color:0x8fd8ed,side:T.DoubleSide}));
  pad.rotation.x=-Math.PI/2;pad.position.set(core.point[0],.18,core.point[1]);groups[deck].add(pad);
 }
 for(const item of geometries.middle.furniture){
  instances(groups.middle,[item.rect],item.height,mat(item.kind==='bench'?0x947958:0x66797a),item.height/2);
  const [x,z,w,d]=item.rect;
  if(item.kind==='bench'){
   instances(groups.middle,[[x,z+.8,w,.2]],.65,mat(0x947958),.8);
  }else{
   const trunk=new T.Mesh(new T.CylinderGeometry(.18,.25,2.8,6),mat(0x695543));trunk.position.set(x+w/2,2,z+d/2);groups.middle.add(trunk);
   const crown=new T.Mesh(new T.IcosahedronGeometry(2.2,1),mat(0x56785a));crown.position.set(x+w/2,4,z+d/2);groups.middle.add(crown);
  }
 }
 // Floor tints identify the plaza and garden; rest-pocket furniture has matching collision footprints.
 const plaza=data.spaces.find(r=>r.name==='中央大広場'),garden=data.spaces.find(r=>r.kind==='garden');
 if(plaza)instances(groups.middle,[plaza.rect],.02,mat(0x53745e),.09);
 if(garden)instances(groups.middle,[garden.rect],.02,mat(0x7b9069),.12);
 const marker=new T.Mesh(new T.RingGeometry(.7,1,24),new T.MeshBasicMaterial({color:0xffd46c,side:T.DoubleSide}));marker.rotation.x=-Math.PI/2;scene.add(marker);
 const pilot=new T.Mesh(new T.CapsuleGeometry(.3,1.1,3,6),gold);scene.add(pilot);
 let destination='',lastGuide=-Infinity,route=null,mapZoom=1;
 const routeGraphs={};
 const guideRoute=createRouteGuide((deck,position,goal)=>{routeGraphs[deck]??=routeGraph(data,p,deck);return findRoute(routeGraphs[deck],position,goal);});
 let mode='middle',geo=geometries.middle,walking=false,first=false,yaw=0,pitch=.9,distance=3300,pos={...geo.spawn};
 let overview=deckOverview(geo,camera.aspect);
 const input=bindWalkthroughInput({surface:renderer.domElement,buttons:[...document.querySelectorAll('[data-key]')],host:window,doc:document,canWalk:()=>walking,onLook:(dx,dy)=>{yaw-=dx*.004;pitch=T.MathUtils.clamp(pitch+dy*.004,walking?-.8:.15,1.4);}});
 function choose(next){input.reset();mode=next;geo=geometries[next];destination='';lastGuide=-Infinity;guideRoute(0,next,'',false,pos);$('destination').replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='選択なし';$('destination').append(empty);for(const r of geo.rooms){const option=document.createElement('option');option.value=r.id;option.textContent=r.id+' '+r.name;$('destination').append(option);}for(const core of p.cores.filter(c=>c.decks.includes(next))){const option=document.createElement('option');option.value=core.id;option.textContent='乗降地点：'+core.name;$('destination').append(option);}walking=false;for(const [key,g] of Object.entries(groups))g.visible=key===next;$('pad').style.display='none';$('help').textContent='ドラッグ：全体を回す　ホイール：距離';overview=deckOverview(geo,camera.aspect);distance=overview.distance;camera.far=overview.distance*4+1000;camera.updateProjectionMatrix();mapZoom=overview.mapZoom;pitch=.9;}
 for(const button of document.querySelectorAll('[data-transit]'))button.onclick=()=>{
  if(!walking)return;
  const core=nearbyCore(p,mode,pos),arrival=core&&transit(p,mode,pos,core.id,button.dataset.transit);
  if(!arrival)return;
  const orientation={yaw,pitch};choose(arrival.deck);pos=arrival.pos;walking=true;yaw=orientation.yaw;pitch=orientation.pitch;
  $('pad').style.display='grid';$('help').textContent='乗降地点に到着。WASD／矢印ボタン：移動　ドラッグ：視線';
  renderer.domElement.focus({preventScroll:true});
 };
 $('destination').onchange=()=>{destination=$('destination').value;lastGuide=-Infinity;};
 for(const button of document.querySelectorAll('[data-deck]'))button.onclick=()=>choose(button.dataset.deck);
 $('walk').onclick=()=>{const selected=destination;choose(mode);destination=selected;$('destination').value=selected;walking=true;pos={...geo.spawn};yaw=0;pitch=.12;$('pad').style.display='grid';$('help').textContent='WASD／矢印ボタン：移動　画面ドラッグ：視線　Shift：走る';renderer.domElement.focus({preventScroll:true});};$('view').onclick=()=>{first=!first;renderer.domElement.focus({preventScroll:true});};
 renderer.domElement.onwheel=e=>{if(!walking){distance=T.MathUtils.clamp(distance+e.deltaY,100,overview.distance*3);e.preventDefault();}};
 function resize(){const zoom=distance/overview.distance;camera.aspect=innerWidth/innerHeight;overview=deckOverview(geo,camera.aspect);if(!walking)distance=overview.distance*zoom;camera.far=overview.distance*4+1000;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);resize();choose('middle');
 for(const button of document.querySelectorAll('[data-mapzoom]'))button.onclick=()=>{mapZoom=button.dataset.mapzoom==='reset'?overview.mapZoom:T.MathUtils.clamp(mapZoom*Number(button.dataset.mapzoom),1,8);lastGuide=-Infinity;};
 const down=input.down;
 const map=$('deckmap').getContext('2d');
 function updateGuide(now){
  if(now-lastGuide<200)return;lastGuide=now;
  const selectedCore=p.cores.find(c=>c.id===destination&&c.decks.includes(mode));
  const target=selectedCore?{room:{name:selectedCore.name},point:selectedCore.point,distance:Math.hypot(pos.x-selectedCore.point[0],pos.z-selectedCore.point[1]),arrived:nearbyCore(p,mode,pos)?.id===selectedCore.id}:destinationInfo(p,geo,destination,pos),room=walking?locateRoom(geo,pos):null;
  route=guideRoute(now,mode,destination,walking,pos);
  const boarding=walking?nearbyCore(p,mode,pos):null;
  $('transitStatus').textContent=boarding?boarding.name+'：行き先を選択（仮の即時移送）':'水色の乗降地点の中心から4m以内で層を移動できます。';
  for(const button of document.querySelectorAll('[data-transit]'))button.disabled=!boarding||button.dataset.transit===mode||!boarding.decks.includes(button.dataset.transit);
  $('location').textContent=walking?(room?`現在地：${room.name} (${room.id})`:'現在地：連絡通路'):'甲板全体を表示中';
  $('target').textContent=target?(walking?(target.arrived?(selectedCore?'乗降地点に到着しました':'目的地の室内です'):(route?`${target.room.name} まで案内経路 約${Math.round(route.distance)}m`:'通行できる案内経路を見つけられません。壁や通路を確認してください。')):`目的地：${target.room.name}`):'目的地を選ぶと部門の中心・乗降地点を黄色で示します。';
  const goal=route?.points.at(-1);marker.visible=!!target;if(target)marker.position.set(goal?.x??target.point[0],geo.elevation+.2,goal?.z??target.point[1]);
  if(!map)return;
  map.clearRect(0,0,240,320);map.fillStyle='#07111a';map.fillRect(0,0,240,320);
  const viewport=mapViewport(mapZoom,walking?pos:overview.center);
  $('mapScale').textContent=`地図 ${mapZoom}倍 / 横幅 ${Math.round(2400/mapZoom)}m`;
  map.save();map.translate(viewport.x,viewport.y);map.scale(viewport.scale,viewport.scale);
  const draw=(r,color)=>{map.fillStyle=color;map.fillRect(r[0]*.1,r[1]*.1,Math.max(.7,r[2]*.1),Math.max(.7,r[3]*.1));};
  for(const r of geo.floor)draw(r,'#385364');
  for(const r of geo.rooms)draw(r.rect,r.id===destination?'#aa8644':'#6b8797');
  // Keep opening lengths exact: only thicken the short wall axis for legibility.
  const furnitureRects=new Set((geo.furniture??[]).map(item=>item.rect));
  map.fillStyle='#1b2935';
  for(const r of geo.walls??[]){
   if(furnitureRects.has(r))continue;
   const [x,z,w,h]=r,mw=w<h?Math.max(w*.1,1/mapZoom):w*.1,mh=h<=w?Math.max(h*.1,1/mapZoom):h*.1;
   map.fillRect((x+w/2)*.1-mw/2,(z+h/2)*.1-mh/2,mw,mh);
  }
  // Use collision footprints with a one-screen-pixel minimum centered on each item.
  for(const item of geo.furniture??[]){const [x,z,w,h]=item.rect,mw=Math.max(w*.1,1/mapZoom),mh=Math.max(h*.1,1/mapZoom);map.fillStyle=item.kind==='bench'?'#c8a47c':'#38664b';map.fillRect((x+w/2)*.1-mw/2,(z+h/2)*.1-mh/2,mw,mh);}
  for(const core of p.cores.filter(c=>c.decks.includes(mode))){map.fillStyle='#cbd7df';map.fillRect(core.point[0]*.1-2,core.point[1]*.1-2,4,4);}
  if(walking&&route){map.strokeStyle='#f5d780';map.lineWidth=1.5/mapZoom;map.beginPath();route.points.forEach((point,i)=>i?map.lineTo(point.x*.1,point.z*.1):map.moveTo(point.x*.1,point.z*.1));map.stroke();}
  if(target){map.strokeStyle='#ffd46c';map.beginPath();map.arc((goal?.x??target.point[0])*.1,(goal?.z??target.point[1])*.1,5/mapZoom,0,Math.PI*2);map.stroke();}
  if(walking){map.save();map.translate(pos.x*.1,pos.z*.1);map.rotate(-yaw);map.scale(1/mapZoom,1/mapZoom);map.fillStyle='#64e4ef';map.beginPath();map.moveTo(0,-6);map.lineTo(-4,4);map.lineTo(4,4);map.closePath();map.fill();map.restore();}
  map.restore();
  map.save();map.font='10px system-ui';map.textAlign='left';map.textBaseline='middle';
  const pilotPoint=walking?{x:pos.x*.1*viewport.scale+viewport.x,y:pos.z*.1*viewport.scale+viewport.y}:null;
  for(const label of mapLabels(geo.rooms,viewport,name=>map.measureText(name).width,{selected:destination,pilot:pilotPoint})){
   map.fillStyle='#07111ae8';map.fillRect(label.x,label.y,label.w,label.h);
   map.fillStyle=label.selected?'#ffdc80':'#e0ebf3';map.fillText(label.name,label.x+4,label.y+7);
  }
  map.restore();
 }
 let last=performance.now();function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;pilot.visible=walking&&!first;
  if(walking){let side=Number(down('KeyD'))-Number(down('KeyA')),forward=Number(down('KeyW'))-Number(down('KeyS')),norm=Math.max(1,Math.hypot(side,forward)),speed=(down('ShiftLeft')||down('ShiftRight')?12:6)*dt/norm;
   pos=move(geo,pos,(Math.cos(yaw)*side-Math.sin(yaw)*forward)*speed,(-Math.sin(yaw)*side-Math.cos(yaw)*forward)*speed);
   pilot.position.set(pos.x,geo.elevation+.9,pos.z);const eye=new T.Vector3(pos.x,geo.elevation+1.7,pos.z),dir=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.position.copy(eye);
   if(!first){const delta=dir.clone().multiplyScalar(-4);delta.y+=1;const ray=new T.Raycaster(eye,delta.clone().normalize(),0,delta.length());groups[mode].updateWorldMatrix(true,true);const hits=ray.intersectObjects(groups[mode].children,false);camera.position.addScaledVector(delta,hits.length?Math.max(0,(hits[0].distance-.2)/delta.length()):1);}
   camera.lookAt(eye.clone().addScaledVector(dir,15));$('status').textContent=`甲板 +${geo.elevation}m / x ${pos.x.toFixed(1)} / z ${pos.z.toFixed(1)} / ${first?'一人称':'三人称'}`;
  }else{const centre=new T.Vector3(overview.center.x,overview.center.y,overview.center.z);camera.position.copy(centre).add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance));camera.lookAt(centre);$('status').textContent=`${geo.rooms.length}代表空間 / +${geo.elevation}m / 配置06 / 用途別の仮高さ・屋根なし`;}
  updateGuide(now);renderer.render(scene,camera);requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
}catch(error){$('error').textContent='3D検証モデルを起動できませんでした。'+error.message;}


