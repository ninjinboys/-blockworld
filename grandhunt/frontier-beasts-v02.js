import * as T from './vendor/three.module.min.js';
import {group,part,loft,swept} from './models.js?v=hide16';
const pi=Math.PI, tau=2*pi, sphere=new T.SphereGeometry(1,24,16);
const seed=(n)=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;
// FRONTIER 02 — shared PBR hide maps; different scale sizes for each tissue.
let detailCache;
function getMaps(){
  if(detailCache)return detailCache;
  const loader=new T.TextureLoader();
  function read(name,suffix,x,y){
    const t=loader.load(new URL('./assets/'+name+'-'+suffix+'.webp',import.meta.url).href);
    t.colorSpace=suffix==='albedo'?T.SRGBColorSpace:T.NoColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=4;return t;
  }
  const maps=(name,x,y)=>({map:read(name,'albedo',x,y),normalMap:read(name,'normal',x,y),roughnessMap:name.startsWith('ember')?read(name,'roughness',x,y):null});
  return detailCache={body:maps('ember-torso',1.7,1.25),face:maps('ember-scales',1.1,.9),fold:maps('ember-folds',1.5,1),plate:maps('shale',1,1),web:maps('ember-folds',1.1,1.1)};
}
function mat(c,scaled=true,tissue='body'){
  const maps=scaled?getMaps()[tissue]:{};
  return new T.MeshStandardMaterial({color:c,roughness:scaled?.85:.72,metalness:.015,...maps,normalScale:new T.Vector2(tissue==='plate'?.65:.9,tissue==='plate'?.65:.9)});
}
const ell=(g,m,x,y,z,a,b,c)=>part(g,sphere,m,x,y,z,a,b,c);
const tube=(g,m,p,r,n=12)=>swept(g,m,p,r,n);
function shell(g,m,input,colors,power=.9){
  const p=[],N=48;
  for(let i=0;i<input.length-1;i++)for(let k=0;k<5;k++){
    const t=k/5,a=input[Math.max(0,i-1)],b=input[i],c=input[i+1],d=input[Math.min(input.length-1,i+2)];
    p.push([T.MathUtils.lerp(b[0],c[0],t),...b.slice(1).map((v,j)=>{j++;const w=c[j],u=(c[j]-a[j])*.5,z=(d[j]-b[j])*.5;return Math.max(j===1?-200:.1,(2*t**3-3*t*t+1)*v+(t**3-2*t*t+t)*u+(-2*t**3+3*t*t)*w+(t**3-t*t)*z)})])
  }
  p.push(input.at(-1));const geo=loft(p,N,power),col=[],a=geo.getAttribute('position'),uv=geo.getAttribute('uv'),dark=new T.Color(colors[0]),mid=new T.Color(colors[1]),light=new T.Color(colors[2]),c=new T.Color();
  for(let i=0;i<a.count;i++){
    const j=Math.floor(i/(N+1)),angle=(i%(N+1))/N*tau,v=Math.sin(angle),z=Math.cos(angle),x=p[j][0];
    const band=Math.sin(x*.13+v*7+Math.cos(angle*3)*.9);
    const fold=Math.sin(x*.29+v*7)*.011*Math.abs(z)**3;
    a.setXYZ(i,a.getX(i),p[j][1]+(a.getY(i)-p[j][1])*(1+fold),a.getZ(i)*(1+fold));
    c.copy(mid).lerp(light,T.MathUtils.smoothstep(-v,.12,.95)*.9).lerp(dark,T.MathUtils.smoothstep(v+.19*band,.05,.95)*.92);
    c.multiplyScalar(.88+.12*band*band+.06*Math.sin(x*.39+angle*5)**2);
    col.push(c.r,c.g,c.b);uv.setX(i,(x-p[0][0])/Math.max(75,p.at(-1)[0]-p[0][0]));
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.computeVertexNormals();
  const n=geo.getAttribute('normal'),v=new T.Vector3(),w=new T.Vector3();
  for(let i=0;i<n.count;i+=N+1){v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,i+N)).normalize();n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i+N,v.x,v.y,v.z)}
  const skin=m.clone();skin.color.set(0xffffff);skin.vertexColors=true;
  return part(g,geo,skin,0,0,0,1,1,1)
}
// Convert a continuous mesh to a weighted rig. All bones share the same bind
// pose and the weights overlap at each joint, so there are no disconnected balls.
function bindSkin(parent,mesh,bones,weightAt){
  const geo=mesh.geometry,a=geo.getAttribute('position'),ids=[],ws=[];
  for(let i=0;i<a.count;i++){
    const [l,h,t]=weightAt(a.getX(i),a.getY(i),a.getZ(i));
    ids.push(l,h,0,0);ws.push(1-t,t,0,0);
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(ws,4));
  const skin=new T.SkinnedMesh(geo,mesh.material);parent.remove(mesh);parent.add(skin);skin.add(bones[0]);skin.updateMatrixWorld(true);skin.bind(new T.Skeleton(bones));skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;return skin;
}
function joint(parent,x,y,z){const b=new T.Bone();b.position.set(x,y,z);if(parent)parent.add(b);return b}
function blendAt(v,anchors){
  let h=anchors.findIndex(x=>x>=v);if(h<=0)return [h===0?0:anchors.length-1,h===0?0:anchors.length-1,0];
  return [h-1,h,T.MathUtils.smoothstep(v,anchors[h-1],anchors[h])];
}
// Rounded, tapering keratin ridge, not a flat triangular plate.
function blade(g,m,base,tip,width,side=1){
  const b=new T.Vector3(...base),t=new T.Vector3(...tip),d=t.clone().sub(b),p=b.clone().addScaledVector(d,.38);p.y+=width*.27;
  return tube(g,m,[b.toArray(),p.toArray(),t.toArray()],[width,width*.65,.12],12);
}
function panel(g,m,root,a,b){const v=[],uv=[],idx=[],col=[],N=24;for(let i=0;i<=N;i++){const t=Math.max(.0002,i/N);for(let j=0;j<=N;j++){const s=j/N,k=Math.sin(pi*s),rr=t*(1-.17*k*t*t);const e=a.map((x,d)=>T.MathUtils.lerp(x,b[d],s));v.push(...root.map((x,d)=>T.MathUtils.lerp(x,e[d],rr)+(d===1?-12*k*Math.sin(pi*t):0)));uv.push(s,t);const c=new T.Color(0xbf8065).lerp(new T.Color(0x61302b),.66*t*t+.23*(1-k));c.multiplyScalar(.89+.11*Math.sin(24*s+9*t)**2);col.push(c.r,c.g,c.b);if(i<N&&j<N){const q=i*(N+1)+j;idx.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2)}}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();return part(g,geo,m,0,0,0,1,1,1)}
function teeth(g,m,x,y,z,l,dir){tube(g,m,[[x,y,z],[x-1,y+dir*l*.55,z],[x-2.5,y+dir*l,z*.96]],[l*.23,l*.15,.04],8)}
function face(g,M,red){
  const h=group(g),scale=red?1.06:1.04;h.scale.setScalar(scale);
  const p=red?[[-30,-3,11,12],[-23,1,18,18],[-15,5,24,23],[-6,6,27,25],[4,4,25,25],[13,0,22,23],[22,-3,17,20],[30,-5,15,17],[39,-6,13,14],[48,-6,10,11],[55,-7,6,7],[58,-8,.3,.3]]:
    [[-26,0,12,13],[-19,2,19,20],[-11,5,25,24],[-3,5,26,25],[6,3,23,25],[15,0,18,23],[22,-2,14,19],[30,-4,13,17],[38,-5,12,15],[45,-5,9,11],[50,-6,5,7],[52,-7,.3,.3]];
  shell(h,M.face,p,M.colors,.82);
  const jaw=group(h,-14,-15,0);
  shell(jaw,M.fold,[[0,-2,9,15],[9,-4,10,21],[18,-5,9,21],[27,-5,7.5,18],[40,-4,6.5,15],[52,-3,6,11],[red?66:60,-3,2,5],[red?70:64,-3,.4,.4]],M.colors,.79);
  ell(jaw,M.mouth,34,2,0,29,2.8,11);tube(jaw,M.tongue,[[10,1,0],[29,3,0],[48,2,0],[59,1,0]],[5.5,6,4,.4],16);
  for(const side of [-1,1]){
    const z=side;
    const eye=group(h,11,6,z*21.5);eye.rotation.y=z*.27;eye.rotation.z=-.28;
    ell(eye,M.fold,0,0,0,7.2,5.2,3.8);
    ell(eye,M.dark,.3,0,z*3.0,5.4,3.1,1.25);
    ell(eye,M.eye,1.1,0,z*3.9,2.9,2.05,1.05);
    ell(eye,M.pupil,1.7,-.05,z*4.8,1.0,1.75,.22);
    tube(h,M.face,[[0,15,z*20],[8,13,z*24],[15,10,z*24.4],[22,5,z*19.2]],[1.5,3.6,3.2,.25],15);
    tube(h,M.fold,[[5,1,z*23],[11,-.2,z*25.2],[17,0,z*22]],[.3,1.3,.3],12);
    const nx=red?47:42;
    ell(h,M.fold,nx,-2,z*11.6,5.6,3.5,2);
    const nostril=ell(h,M.pupil,nx+.6,-1.5,z*13,3.3,1.65,.85);nostril.rotation.z=-.35;
    for(let i=0;i<12;i++){
      let x=13+i*(red?3.6:3.15),w=(20.8-i*1.13)*z,l=4.3+1.4*Math.sin(i*1.7)**2+(i===4?3:0);
      teeth(h,M.ivory,x,-12.5-(i>5?1:0),w,l,-1);
      if(i<11)teeth(jaw,M.ivory,x+14,1.2,w*.87,l*.78,1)
    }
    // Tendons and skin folds frame the hinge and give the face volume.
    for(let k=0;k<3;k++){
      tube(h,M.fold,[[-21+k*5,8-k*4,z*16],[-13+k*4,0-k*4,z*22],[-6+k*4,-13-k*1.5,z*19]],[.25,1.25,.3],12)
    }
    if(red){
      tube(h,M.armor,[[-12,18,z*14],[-17,31,z*20],[-29,40,z*24],[-47,45,z*28]],[8,6.3,3.8,.12],22);
      tube(h,M.armor,[[3,18,z*12],[2,27,z*17],[-9,34,z*20]],[5.1,3.1,.12],18);
      for(let k=0;k<4;k++)blade(h,M.armor,[-16+k*5,4-k*2,z*(20-k*.8)],[-35+k*5,-4-k*4,z*(27-k)],3.7,z)
    }else{
      tube(h,M.armor,[[-12,16,z*16],[-20,27,z*24],[-27,39,z*28],[-36,46,z*29]],[9,6.4,3.5,.1],22);
      for(let k=0;k<6;k++)blade(h,M.armor,[-13+k*4,1-k*.9,z*21],[-35+k*4,-5-k*2,z*31],3.4,z)
    }
  }return {h,jaw}
}
function leg(g,M,x,y,z,front=false,short=false){
  const s=Math.sign(z),a=front?25:short?27:36,b=front?27:short?28:37,kx=front?12:-13,ax=front?-7:15;
  const limb=group(g,x,y,z);
  const hip=joint(null,0,0,0),knee=joint(hip,kx,-a,s*4),ankle=joint(knee,ax,-b,0);
  // Longitudinal muscle profile from shoulder/haunch to ankle, including hock.
  const profile=[[-8,0,6,7],[0,0,front?12:19,front?12:20],[a*.28,-kx*.35,front?14:23,front?13:19],[a*.58,-kx*.7,front?11:18,front?11:16],[a,-kx,9,10],[a+b*.30,-kx-ax*.30,8,8],[a+b*.68,-kx-ax*.68,6,6.5],[a+b,-kx-ax,5,6],[a+b+5,-kx-ax,3,4]];
  const mesh=shell(limb,M.skin,profile,M.colors,.9);
  mesh.geometry.rotateZ(-pi/2);
  const pos=mesh.geometry.getAttribute('position');for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+s*4*T.MathUtils.smoothstep(-pos.getY(i),0,a));mesh.geometry.computeVertexNormals();
  bindSkin(limb,mesh,[hip,knee,ankle],(x,y)=>blendAt(-y,[a*.28,a,a+b]));
  ell(ankle,M.fold,3,-3,0,11,5.8,9);
  for(let i=-1;i<=1;i++){
    tube(ankle,M.fold,[[1,-2,i*4],[10,-3,i*6],[17,-5,i*8],[22,-5,i*8]],[4.5,3.9,3,2.3],16);
    tube(ankle,M.ivory,[[19,-5,i*8],[24,-5,i*8],[28,-8,i*8],[29,-10,i*8]],[2.8,2.3,1.4,.08],12);
    for(let j=0;j<2;j++)ell(ankle,M.armor,10+j*5,-.8,i*6,3.4,1.4,2.7);
  }
  return {hip,knee,ankle}
}
function tail(g,M,red){
  const len=red?35:40,R=red?19:17,root=group(g,-59,0,0),bones=[];
  for(let i=0;i<7;i++)bones.push(joint(i?bones[i-1]:null,i?-len:0,i?4:0,0));
  const p=[];for(let i=0;i<=30;i++){const t=i/30,r=Math.max(.18,R*(1-t)**.83);p.push([-6*len*t,24*t,r*(1+.07*Math.sin(t*10)),r*.93])}
  p.reverse();p.push([8,-1,R*1.05,R]);const mesh=shell(root,M.skin,p,M.colors,.94);
  bindSkin(root,mesh,bones,(x)=>blendAt(-x,bones.map((_,i)=>i*len)));
  for(let i=0;i<6;i++){
    const r=R*(1-i/6)**.83;
    for(let j=0;j<3;j++)blade(bones[i],M.armor,[-5-j*9,r*.91+j*.6,0],[-17-j*9,r+5+i*.6,0],r*.23+.8);
  }
  for(const side of [-1,1])for(let k=0;k<3;k++)blade(bones[6],M.armor,[12+k*8,0,0],[-10+k*6,5,side*(red?12:19)],4.5,side);
  return bones.slice(0,6)
}
function wing(g,M,s){const w=group(g,26,17,s*21);const elbow=[-12,27,s*47],wrist=[17,49,s*95],root=[-1,0,0],ends=[[52,23,s*162],[5,2,s*179],[-48,-9,s*160],[-88,-15,s*108],[-84,-13,s*41]];tube(w,M.skin,[root,elbow,wrist],[12,8,5]);panel(w,M.web,elbow,root,ends[4]);panel(w,M.web,wrist,elbow,ends[4]);for(let i=0;i<ends.length;i++){const e=ends[i];tube(w,M.armor,[wrist,e.map((v,j)=>T.MathUtils.lerp(v,wrist[j],.44)+(j===1?8:0)),e],[i===0?5:3.9,2.8,.3]);if(i<ends.length-1)panel(w,M.web,wrist,e,ends[i+1])}tube(w,M.ivory,[wrist,[wrist[0]+10,wrist[1]+12,wrist[2]],[wrist[0]+19,wrist[1]+6,wrist[2]]],[4,3,.1]);return w}
function materials(red){
  const M={skin:mat(red?0xac5b42:0x45545c),face:mat(red?0xad6954:0x56606a,true,'face'),fold:mat(red?0xb2806d:0x5d6c72,true,'fold'),armor:mat(red?0x59362a:0x283943,true,'plate'),ivory:mat(red?0xbda98a:0xa7aaa0,false),dark:mat(0x211b1c,false),pupil:mat(0x09090c,false),mouth:mat(0x491e27,false),tongue:mat(0x855052,true,'fold'),eye:new T.MeshStandardMaterial({color:red?0xdfa94a:0xd33d2d,emissive:red?0x8c390a:0xa51406,emissiveIntensity:.32,roughness:.26}),colors:red?[0x50322c,0xb35c43,0xc3a08a]:[0x202b35,0x54646a,0x8d9991]};
  M.web=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,side:T.DoubleSide,...getMaps().web,normalScale:new T.Vector2(.45,.45)});
  return M;
}
export function buildFrontierBeast(scene,kind='scarlet'){const red=kind==='scarlet',M=materials(red),root=group(scene),body=group(root,0,red?90:75,0);shell(body,M.skin,[[-74,-1,6,7],[-62,0,20,22],[-48,2,29,30],[-35,3,32,34],[-20,4,31,30],[-5,3,29,28],[10,6,33,31],[25,9,35,32],[40,12,28,25],[50,14,21,20],[59,14,9,9]],M.colors);const neck=group(body,39,11,0);shell(neck,M.skin,[[-8,0,17,17],[7,red?12:3,19,17],[22,red?23:7,17,15],[37,red?30:9,14,13],[49,red?32:10,11,11]],M.colors);const head=group(neck,43,red?32:10,0);const f=face(head,M,red);for(let i=0;i<15;i++){const x=-60+i*7,y=20+15*Math.sin(i/15*pi);for(let s of [-1,1]){blade(body,M.armor,[x,y,s*10],[x-14,y+10+3*Math.sin(i*.8)**2,s*15],4.4,s);blade(body,M.armor,[x,y-5,s*17],[x-11,y+1,s*24],2.6,s)}}for(let s of [-1,1]){for(let j=0;j<7;j++){const x=-49+j*12,y=12+6*Math.sin(j*.5),z=s*(j>4?24:27);blade(body,M.armor,[x,y,z],[x-11,y+5,z+s*4],3.6,s)}tube(body,M.skin,[[24,8,s*19],[35,1,s*24],[43,-8,s*18]],[12,14,7]);}const legs=[leg(body,M,-40,-7,-22,false,!red),leg(body,M,-40,-7,22,false,!red)],wings=[];for(let s of [-1,1]){if(red)wings.push(wing(body,M,s));else{const l=leg(body,M,30,-9,s*22,true);legs.push(l);for(let i=0;i<4;i++)blade(l.hip,M.armor,[3,-6-i*5,s*10],[-22-i*4,-10-i*5,s*(24-i*2)],5.8-i*.7,s)}}const tails=tail(body,M,red);return {root,body,neck,head,jaw:f.jaw,legs,wings,tails,red}}
export function poseFrontierBeast(m,t,mode='idle'){const walk=mode==='walk',roar=mode==='roar',fly=mode==='fly'&&m.red,attack=mode==='attack',a=walk?Math.sin(t*5):0;m.body.position.y=(m.red?90:75)+(fly?50+8*Math.sin(t*3):walk?3*Math.abs(a):1.7*Math.sin(t*2));m.body.rotation.z=attack?-.13*(.5+.5*Math.sin(t*4)):0;m.neck.rotation.z=roar?.24+.1*Math.sin(t*5):-.03+.035*Math.sin(t*2);m.head.rotation.y=.07*Math.sin(t*1.5);m.jaw.rotation.z=roar?-.7-.16*Math.sin(t*4):attack?-.55*(.5+.5*Math.sin(t*5)):-.055;for(let i=0;i<m.legs.length;i++){const p=m.legs[i],s=i%2?1:-1;p.hip.rotation.z=walk?s*a*.35:fly?-.55:0;p.knee.rotation.z=walk?Math.max(0,-s*a)*.45:fly?.65:0;p.ankle.rotation.z=-p.hip.rotation.z-p.knee.rotation.z}m.wings.forEach((w,i)=>{const s=i?1:-1;w.rotation.x=s*(fly?.55*Math.sin(t*5):roar?-.25+.14*Math.sin(t*3):-.19+.06*Math.sin(t*2));w.rotation.y=s*(fly?.05:.35);});m.tails.forEach((n,i)=>{n.rotation.y=.13*Math.sin(t*2-i*.55);n.rotation.z=.035*Math.sin(t*2-i*.7)})}
