import * as T from './vendor/three.module.min.js';
import {group,part,loft,swept,detailedSurface} from './models.js?v=hide16';
const sphere=new T.SphereGeometry(1,20,14), V=(x,y,z)=>new T.Vector3(x,y,z);
const rgb=n=>new T.Color(n), mix=T.MathUtils.lerp;
function mat(c,rough=.78){return new T.MeshStandardMaterial({color:c,roughness:rough});}
function skin(d,c,relief=.8){const m=d['ember-scales']||{map:null,normalMap:null};return detailedSurface(c,m,m.map||null,.82,relief);}
function bodymat(d){const m=skin(d,0xffffff,.8);m.vertexColors=true;return m;}
function oval(p,m,x,y,z,a,b,c){return part(p,sphere,m,x,y,z,a,b,c);}
function tube(p,m,points,radii,n=12){return swept(p,m,points,radii,n);}
function section(p,m,rings,top,mid,under,power=.92){
  const g=loft(rings,36,power), a=g.getAttribute('position'), colors=[], uv=g.getAttribute('uv');
  for(let i=0;i<a.count;i++){const r=Math.floor(i/37),theta=i%37/36*Math.PI*2,h=Math.sin(theta),x=a.getX(i);const c=rgb(mid).lerp(rgb(h>0?top:under),Math.abs(h)**.7);c.multiplyScalar(.88+.12*Math.cos(x*.09+theta*5)+.045*Math.sin(x*.37+theta*9));colors.push(c.r,c.g,c.b);uv.setX(i,(x-rings[0][0])/110);}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));return part(p,g,m,0,0,0,1,1,1);
}
function horn(p,m,points,radii){return tube(p,m,points,radii,10);}
function claw(p,m,x,y,z,length=15){horn(p,m,[[x,y,z],[x+length*.65,y-2,z],[x+length,y-8,z]],[4.4,2.7,.08]);}
function plate(p,m,x,y,z,l,h,w,tilt=-.48){const q=group(p,x,y,z);q.rotation.z=tilt;return horn(q,m,[[0,-h*.2,0],[-l*.25,h*.45,0],[-l,h,0]],[w,w*.58,.08]);}
function jawHead(p,d,red){
  const h=group(p), j=group(h,-9,-11,0), m=bodymat(d), side=skin(d,red?0x9e4733:0x454451), armor=skin(d,red?0x572b23:0x252934,1.15), bone=mat(red?0xc7ae83:0xbeb8a7), gum=mat(0x32171d), tongue=mat(0x71313e,.5), eye=mat(red?0xf6b64c:0xed3632,.27), black=mat(0x090a0c,.4);
  eye.emissive=rgb(red?0x9c450c:0xb00712);eye.emissiveIntensity=.45;
  const cols=red?[0x793025,0xb55c42,0xd4ac79]:[0x20232e,0x4b4d59,0x85808c];
  const rings=red?[[-33,2,13,13],[-26,5,21,21],[-15,7,26,25],[-4,6,25,23],[8,1,19,20],[20,-3,14,16],[34,-6,11,13],[48,-8,9,10],[57,-8,6,7],[61,-9,.4,.4]]:[[-35,2,10,11],[-26,5,20,24],[-15,6,24,27],[-3,3,23,25],[9,0,15,19],[20,-3,11,14],[30,-5,8,12],[39,-6,7,10],[44,-6,3,5],[46,-6,.3,.3]];
  section(h,m,rings,...cols,.72);
  const len=red?68:53;section(j,m,[[-14,-3,6,12],[-7,-7,12,17],[6,-8,13,19],[20,-7,9,15],[34,-5,7,12],[len-7,-5,5,9],[len,-4,.3,.3]],...cols,.72);
  oval(j,gum,len*.45,-1,0,len*.47,3,12);oval(j,tongue,len*.41,1,0,len*.35,2,6);
  for(const s of [-1,1]){
    const e=group(h,red?-1:0,red?8:7,s*(red?21:24));e.rotation.z=-.25;e.rotation.y=s*.2;
    oval(e,black,0,0,0,6,3,1.8);oval(e,eye,1,0,s*1.5,3,1.85,1.0);oval(e,black,1.7,0,s*2.4,.9,1.45,.3);
    tube(h,armor,[[-18,15,s*22],[-8,13,s*24],[1,12,s*23],[11,6,s*18]],[3,3.9,3.4,.7]);tube(h,side,[[-14,2,s*22],[-2,-2,s*22],[12,-4,s*17],[25,-6,s*12]],[4,4.5,3.2,.5]);
    oval(h,black,red?47:35,-4,s*(red?9:10),3.2,1.5,1.0);tube(h,side,[[red?39:29,-1,s*10],[red?47:35,0,s*9],[red?54:40,-3,s*7]],[1.5,2.2,.6]);
    tube(h,side,[[-22,2,s*20],[-15,-11,s*23],[-7,-16,s*20]],[7,6,2]);
    for(let i=0;i<(red?11:9);i++){let x=3+i*(red?4.9:4.3),z=s*mix(16,7,i/10),l=(i===1||i===2?10:5.2)+Math.sin(i*2.4)*1.5;horn(h,bone,[[x,-11,z],[x-.8,-14-l*.45,z],[x-1.8,-11-l,z]],[2.25,1.4,.05]);if(i<9)horn(j,bone,[[x+8,-1,z*.86],[x+8,2,z*.86],[x+6.8,5+(i===2?3:0),z*.82]],[1.8,1.1,.05]);}
    if(red){horn(h,armor,[[-17,19,s*15],[-28,30,s*19],[-43,38,s*23],[-55,34,s*26]],[8,6,3,.1]);horn(h,bone,[[-23,10,s*22],[-37,15,s*30],[-47,23,s*32]],[5,3,.1]);}
    else{const ear=group(h,-20,17,s*19);ear.rotation.x=s*.32;horn(ear,armor,[[0,0,0],[-6,18,s*4],[-19,32,s*7],[-25,36,s*6]],[11,8,3,.1]);tube(ear,side,[[0,1,s*4],[-7,17,s*6],[-20,31,s*7]],[4,3,.1]);horn(h,armor,[[-12,1,s*24],[-29,-3,s*31],[-43,3,s*35]],[6,4,.1]);}
  }
  if(red)for(let i=0;i<4;i++)plate(h,armor,-26+i*8,25-i*1.3,0,11,10-i,4);
  return {head:h,jaw:j};
}
function tail(p,m,armor,red){const joints=[];let q=p;const lens=red?[45,48,45,42,34]:[45,44,44,40,32];for(let i=0;i<lens.length;i++){const l=lens[i],r=(red?20:17)*(1-i*.16);const g=group(q,i?-lens[i-1]:-55,0,0);oval(g,m,0,0,0,r*.70,r*.90,r*.90);tube(g,m,[[5,0,0],[-l*.46,2,0],[-l-2,0,0]],[r,r*.88,Math.max(2,r*.78)],16);for(const s of [-1,1]){if(red||i>=2)horn(g,armor,[[-l*.24,r*.62,s*r*.48],[-l*.45,r*1.2,s*r*.8],[-l*.82,r*1.35,s*r]],[r*.32,r*.19,.08]);}joints.push(g);q=g;}const g=group(q,-lens.at(-1),0,0);horn(g,armor,[[0,0,0],[-15,2,0],[-33,4,0]],[6,3,.08]);if(!red)for(const s of [-1,1])for(let i=0;i<3;i++)horn(g,armor,[[8-i*9,1,s*3],[-6-i*9,8,s*8],[-19-i*9,10,s*14]],[3,2,.08]);return joints;}
function limb(p,m,armor,bone,x,y,z,front,red,s){const a=group(p,x,y,z), b=group(a,front?19: -12,-(front?35:43),s*6), c=group(b,front?-6:25,-(front?35:33),-s*3);
  oval(a,m,0,-4,0,front?20:27,front?23:32,front?17:23);oval(b,m,0,0,0,12,13,11);oval(c,m,0,0,0,8,10,8);tube(a,m,[[0,6,0],[front?6:-4,-12,s*3],[front?19:-12,-(front?35:43),s*6]],[front?17:24,front?15:23,11],16);
  tube(b,m,[[0,0,0],[front?-3:12,-16,0],[front?-6:25,-(front?35:33),-s*3]],[11,10,7],14);
  const foot=group(c,0,-8,0);oval(foot,m,4,1,0,14,8,12);
  for(let i=-1;i<=1;i++){tube(foot,m,[[5,1,i*7],[15,0,i*9],[23,-2,i*10]],[5,4,2.5]);claw(foot,bone,22,-2,i*10,red?14:12);}if(!front)claw(foot,bone,-7,1,-s*6,8);
  if(!red&&front){for(let i=0;i<3;i++)horn(a,armor,[[4-i*6,-8-i*9,s*10],[-12-i*6,-11-i*9,s*25],[-28-i*8,-18-i*9,s*32]],[7,4,.1]);const blade=mat(0x343541);blade.side=T.DoubleSide;blade.vertexColors=true;membrane(a,blade,V(0,0,s*9),V(-60,-28,s*34),V(-10,-35,s*9),5);horn(a,armor,[[0,0,s*9],[-35,-17,s*30],[-60,-28,s*34]],[5,4,.1]);} 
  return {a,b,c};}
// Wing panels are curved surfaces, not flat triangles. Fingers form their boundary.
function membrane(p,matr,root,A,B,shade){const pos=[],uv=[],idx=[],col=[],N=18;for(let i=0;i<=N;i++){const u=i/N;for(let j=0;j<=N;j++){const v=j/N;const aa=A.clone().lerp(B,v);const q=root.clone().lerp(aa,u);q.y-=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)*shade;q.x-=Math.sin(Math.PI*v)*u*u*12;pos.push(q.x,q.y,q.z);uv.push(u,v);const c=rgb(0xffffff).multiplyScalar(.56+.44*Math.sin(Math.PI*v)*(.6+.4*u));col.push(c.r,c.g,c.b);if(i<N&&j<N){let a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1);}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();part(p,g,matr,0,0,0,1,1,1);}
function wing(p,d,s,red){const q=group(p,14,red?16:5,s*(red?21:24)), elbow=group(q,0,0,0), scale=red?1:.58;const m=skin(d,red?0x9b4431:0x343947), ridge=skin(d,red?0x50291f:0x252934), bone=mat(0xb3a68c), film=skin(d,red?0xb8754e:0x4b495b,.42);film.side=T.DoubleSide;film.vertexColors=true;
  const a=V(4,5,s*44*scale),b=V(33,12,s*100*scale);tube(q,m,[[0,0,0],a.toArray(),b.toArray()],[red?15:12,10,6],16);
  const tips=[V(17,-1,s*210*scale),V(-38,-12,s*196*scale),V(-86,-19,s*156*scale),V(-113,-20,s*96*scale),V(-103,-16,s*25*scale)];
  for(let i=0;i<tips.length;i++){const t=tips[i];tube(elbow,ridge,[b.toArray(),b.clone().lerp(t,.55).add(V(0,4,0)).toArray(),t.toArray()],[5.8-i*.42,3,.55],12);if(i<tips.length-1)membrane(elbow,film,b,t,tips[i+1],red?13:9);}
  membrane(elbow,film,b,tips.at(-1),V(-23,-8,s*3),10);membrane(elbow,film,b,V(-23,-8,s*3),V(0,0,0),6);
  horn(elbow,bone,[b.toArray(),[b.x+13,b.y+3,b.z+s*5],[b.x+18,b.y-8,b.z+s*8]],[5,3,.1]);
  for(let i=0;i<4;i++)plate(q,ridge,a.x+i*4,a.y+3,a.z+s*i*11,11,7,3);
  return {q,elbow,s};}
export function buildFrontierBeast(scene,details,kind='crimson'){
  const red=kind==='crimson',root=group(scene),body=group(root,0,red?105:106,0), m=skin(details,red?0xa44b34:0x444856), armor=skin(details,red?0x6f3025:0x20242e,1.15), bone=mat(red?0xc5b092:0xa9a9a6), bm=bodymat(details);
  const cols=red?[0x682820,0xb65a3c,0xd0ad7d]:[0x202531,0x494e5d,0x797582];
  section(body,bm,[[-72,-2,3,4],[-61,0,20,20],[-44,0,34,32],[-20,2,36,36],[5,5,39,38],[27,8,34,34],[49,12,22,24],[64,14,12,14],[70,14,1,1]],...cols);
  const neck=group(body,42,13,0);section(neck,bm,[[-16,0,19,19],[0,5,22,22],[16,16,20,19],[32,23,15,15],[44,25,12,12]],...cols);
  const {head,jaw}=jawHead(neck,details,red);head.position.set(red?42:34,red?25:17,0);head.scale.setScalar(red?.9:.88);if(!red)neck.rotation.z=-.17;
  const tails=tail(body,m,armor,red),legs=[];for(const s of [-1,1]){legs.push(limb(body,m,armor,bone,-34,-10,s*22,false,red,s));if(!red)legs.push(limb(body,m,armor,bone,28,-2,s*26,true,red,s));for(let i=0;i<7;i++){const x=-50+i*14, y=19+Math.sin(i*.5)*12;plate(body,armor,x,y,s*(red?19:23),red?19:15,red?13:9,red?7:5,-.25);}}
  for(let i=0;i<9;i++)plate(body,armor,-61+i*14,27+10*Math.sin(i*.35),0,red?18:13,red?22-i*.8:6,red?6:3.5,-.28);
  const wings=red?[-1,1].map(s=>wing(body,details,s,true)):[];
  return {root,body,neck,head,jaw,tails,legs,wings,kind};
}
export function poseFrontierBeast(m,t,mode='idle'){
  const red=m.kind==='crimson',fly=mode==='flight'&&red,walk=mode==='walk',roar=mode==='roar',attack=mode==='attack';
  m.body.position.y=(red?105:106)+(fly?43+Math.sin(t*2.1)*6:walk?Math.sin(t*5)*3:Math.sin(t*2)*1.5);m.body.rotation.z=roar?.12:attack?-.12:0;
  m.neck.rotation.z=(red?0:-.17)+(roar?.2:attack?-.18:Math.sin(t*1.4)*.025);m.head.rotation.z=roar?.24:attack?-.15:red?-.07:-.09;m.jaw.rotation.z=roar?-.69-.12*Math.sin(t*3):attack?-.2-.36*Math.max(0,Math.sin(t*5)):-.045-.025*Math.sin(t*2);
  m.tails.forEach((g,i)=>{g.rotation.y=Math.sin(t*(attack?5:1.6)-i*.65)*(attack?.25:.095);g.rotation.z=.035*Math.sin(t*2-i*.6);});
  m.legs.forEach(({a,b,c},i)=>{const v=walk?Math.sin(t*5+i*Math.PI*.83):0;a.rotation.z=fly?-.45:walk?v*.24:0;b.rotation.z=fly?.75:walk?Math.max(0,-v)*.28:0;c.rotation.z=fly?-.35:walk?-v*.1:0;});
  m.wings.forEach(({q,elbow,s})=>{q.rotation.x=s*(fly?.22+Math.sin(t*4)*.63:roar?.1:.36+Math.sin(t*1.4)*.05);q.rotation.y=-s*(fly?0:roar?.05:.7);elbow.rotation.y=0;});
}
