import * as T from './vendor/three.module.min.js';
import {buildFrontierBeast as oldBuild,poseFrontierBeast as oldPose} from './frontier-beasts-v10.js?v=frontier10';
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
  return detailCache={body:maps('ember-torso',2.4,1.45),face:maps('ember-scales',1.7,1.25),fold:maps('ember-folds',1.8,1.3),plate:maps('shale',1.3,1.3),web:maps('ember-folds',1.1,1.1)};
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
    const fold=(Math.sin(x*.29+v*7)*.025+Math.sin(x*.63+v*11)*.006)*Math.abs(z)**3;
    a.setXYZ(i,a.getX(i),p[j][1]+(a.getY(i)-p[j][1])*(1+fold),a.getZ(i)*(1+fold));
    c.copy(mid).lerp(light,T.MathUtils.smoothstep(-v,.12,.95)*.9).lerp(dark,T.MathUtils.smoothstep(v+.19*band,.05,.95)*.92);
    c.multiplyScalar(.88+.12*band*band+.06*Math.sin(x*.39+angle*5)**2);
    col.push(c.r,c.g,c.b);uv.setX(i,(x-p[0][0])/115);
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
  const skin=new T.SkinnedMesh(geo,mesh.material);parent.remove(mesh);parent.add(skin);skin.add(bones[0]);skin.updateWorldMatrix(true,true);skin.bind(new T.Skeleton(bones));skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;return skin;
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
function panel(g,m,root,a,b){const v=[],uv=[],idx=[],col=[],N=24;for(let i=0;i<=N;i++){const t=Math.max(.0002,i/N);for(let j=0;j<=N;j++){const s=j/N,k=Math.sin(pi*s),rr=t*(1-.17*k*t*t);const e=a.map((x,d)=>T.MathUtils.lerp(x,b[d],s));v.push(...root.map((x,d)=>T.MathUtils.lerp(x,e[d],rr)+(d===1?-12*k*Math.sin(pi*t):0)));uv.push(s,t);const c=new T.Color(0x9f8065).lerp(new T.Color(0x4f302b),.66*t*t+.23*(1-k));c.multiplyScalar(.89+.11*Math.sin(24*s+9*t)**2);col.push(c.r,c.g,c.b);if(i<N&&j<N){const q=i*(N+1)+j;idx.push(q,q+N+1,q+1,q+1,q+N+1,q+N+2)}}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();return part(g,geo,m,0,0,0,1,1,1)}
function teeth(g,m,x,y,z,l,dir){tube(g,m,[[x,y,z],[x-1,y+dir*l*.55,z],[x-2.5,y+dir*l,z*.96]],[l*.23,l*.15,.04],8)}
// Sculpted skull: explicit roof, brow, cheek and lip landmarks, not an oval snout.
function leg(g,M,x,y,z,front=false,short=false){
  const side=Math.sign(z),v=front?[[-26,-15],[25,-17],[5,-9]]:short?[[27,-12],[-30,-18],[13,-13]]:[[27,-24],[-29,-33],[12,-22]];
  const [[kx,ky],[hx,hy],[ax,ay]]=v;
  const [kz,hz,az]=front?[16,-5,1]:short?[14,-5,1]:[11,-4,3];
  const limb=group(g,x,y,z);
  const hip=joint(null,0,0,0),knee=joint(hip,kx,ky,side*kz),hock=joint(knee,hx,hy,side*hz),ankle=joint(hock,ax,ay,side*az);
  const K=new T.Vector3(kx,ky,side*kz),H=K.clone().add(new T.Vector3(hx,hy,side*hz)),F=H.clone().add(new T.Vector3(ax,ay,side*az));
  const points=[new T.Vector3(-5,15,-side*5),new T.Vector3(0,0,0),K.clone().multiplyScalar(.48),K,K.clone().lerp(H,.42),H,H.clone().lerp(F,.55),F,F.clone().add(new T.Vector3(3,-3,0))];
  const radii=front?[[9,9],[19,17],[18,15],[11,10],[12,10],[8,8],[6.2,6.8],[6,7],[4,5]]:
    short?[[10,10],[24,21],[23,18],[13,11],[15,11],[8.8,8],[6.5,7],[6,7],[4,5]]:
    [[10,10],[24,21],[25,20],[13,12],[14,11],[8.5,8],[7,7],[6.8,7],[4,5]];
  const curve=new T.CatmullRomCurve3(points,false,'centripetal'),N=36,R=80;
  const pos=[],uv=[],cols=[],idx=[],ids=[],weights=[];
  const dark=new T.Color(M.colors[0]),mid=new T.Color(M.colors[1]),light=new T.Color(M.colors[2]),tint=new T.Color();
  const anchors=[1/8,3/8,5/8,7/8],ref=new T.Vector3(0,0,1);
  for(let i=0;i<=R;i++){
    const t=i/R,c=curve.getPoint(t),dir=curve.getTangent(t).normalize();
    const lateral=ref.clone().addScaledVector(dir,-ref.dot(dir)).normalize(),across=dir.clone().cross(lateral).normalize();
    const f=t*8,k=Math.min(7,Math.floor(f)),mix=f-k;
    const wide=T.MathUtils.lerp(radii[k][1],radii[k+1][1],mix);
    const deep=T.MathUtils.lerp(radii[k][0],radii[k+1][0],mix);
    const [lo,hi,w]=blendAt(t,anchors);
    for(let j=0;j<=N;j++){
      const angle=j/N*tau,cs=Math.cos(angle),sn=Math.sin(angle);
      const fold=1+.018*Math.sin(t*56+angle*5)*Math.sin(pi*t);
      const p=c.clone().addScaledVector(lateral,cs*wide*fold).addScaledVector(across,sn*deep*fold);
      pos.push(p.x,p.y,p.z);uv.push(t*.92,j/N);
      tint.copy(mid).lerp(dark,T.MathUtils.smoothstep(cs*side,.05,1)*.53).lerp(light,T.MathUtils.smoothstep(-cs*side,.15,1)*.38);
      tint.multiplyScalar(.93+.07*Math.sin(t*44+angle*6)**2);cols.push(tint.r,tint.g,tint.b);
      ids.push(lo,hi,0,0);weights.push(1-w,w,0,0);
      if(i<R&&j<N){const n=i*(N+1)+j,m=n+N+1;idx.push(n,n+1,m,n+1,m+1,m);}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(idx);geo.computeVertexNormals();
  const normals=geo.getAttribute('normal'),n=new T.Vector3(),o=new T.Vector3();
  for(let i=0;i<normals.count;i+=N+1){n.fromBufferAttribute(normals,i).add(o.fromBufferAttribute(normals,i+N)).normalize();normals.setXYZ(i,n.x,n.y,n.z);normals.setXYZ(i+N,n.x,n.y,n.z)}
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const skinMat=M.skin.clone();skinMat.color.set(0xffffff);skinMat.vertexColors=true;
  const skin=new T.SkinnedMesh(geo,skinMat);limb.add(skin);skin.add(hip);skin.updateWorldMatrix(true,true);skin.bind(new T.Skeleton([hip,knee,hock,ankle]));skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;
  // Compact, weight-bearing toes with dark keratin claws; no giant pink pads.
  const foot=M.fold.clone();foot.color.set(short||front?0x53616a:0x87604e);
  const claw=M.ivory.clone();claw.color.set(short||front?0xa1a498:0xb5a289);
  ell(ankle,foot,5,-2.6,0,short||front?10.5:12.6,6.1,short||front?9.3:11.5);
  for(let i=-1;i<=1;i++){
    const spread=i*(short||front?7.7:9),tip=front?18:short?21:25;
    tube(ankle,foot,[[1,-1,i*3],[8,-3,i*5],[14,-4.7,spread],[tip,-6,spread*1.12]],[4.3,3.7,3,2.3],18);
    tube(ankle,claw,[[tip-2,-5,spread*1.12],[tip+2,-4.5,spread*1.15],[tip+5,-6.4,spread*1.19],[tip+6,-9,spread*1.2]],[2.5,2.1,1.3,.08],14);
  }
  return {hip,knee,hock,ankle,limb,v,front,side,restX:x+F.x};
}
function plantLeg(p,goalX,goalY,pitch){
  const [u,v,w]=p.v,ang=q=>Math.atan2(q[1],q[0]);
  const a=ang(u),b=ang(v),c=ang(w),A=Math.hypot(...u),B=Math.hypot(...v),C=Math.hypot(...w);
  const last=c-pitch,dx=goalX-p.limb.position.x-C*Math.cos(last),dy=goalY-p.limb.position.y-C*Math.sin(last);
  const D=T.MathUtils.clamp(Math.hypot(dx,dy),Math.abs(A-B)+.01,A+B-.01);
  const direction=Math.atan2(dy,dx),bend=u[0]*v[1]-u[1]*v[0]<0?1:-1;
  const first=direction+bend*Math.acos(T.MathUtils.clamp((A*A+D*D-B*B)/(2*A*D),-1,1));
  const second=Math.atan2(D*Math.sin(direction)-A*Math.sin(first),D*Math.cos(direction)-A*Math.cos(first));
  p.hip.rotation.z=first-a;p.knee.rotation.z=second-b-p.hip.rotation.z;
  p.hock.rotation.z=last-c-p.hip.rotation.z-p.knee.rotation.z;
  p.ankle.rotation.z=-pitch-p.hip.rotation.z-p.knee.rotation.z-p.hock.rotation.z;
}
function materials(red){
  const M={skin:mat(red?0xac5b42:0x45545c),face:mat(red?0xad6954:0x56606a,true,'face'),fold:mat(red?0xb2806d:0x5d6c72,true,'fold'),armor:mat(red?0x352d2b:0x283943,true,'plate'),ivory:mat(red?0xbda98a:0xa7aaa0,false),dark:mat(0x211b1c,false),pupil:mat(0x09090c,false),mouth:mat(0x491e27,false),tongue:mat(0x855052,true,'fold'),eye:new T.MeshStandardMaterial({color:red?0xdfa94a:0xd33d2d,emissive:red?0x8c390a:0xa51406,emissiveIntensity:.32,roughness:.26}),colors:red?[0x29292a,0xa13e31,0x9c8972]:[0x1e2930,0x46545b,0x858d82]};
  M.web=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,side:T.DoubleSide,...getMaps().web,normalScale:new T.Vector2(.45,.45)});
  return M;
}

// FRONTIER 11: original volcanic wyvern. Explicit anatomical landmarks,
// not uniform scaling of the previous head or torso. +X faces forward.
const mix3=(a,b,t)=>a.map((x,i)=>T.MathUtils.lerp(x,b[i],t));
const redPalette=[0x382a29,0x8d4238,0xb5a38a];
function crest(g,m,p,dir,w,h){
  // A ridged overlapping osteoderm, broad at the root and swept backwards.
  const [x,y,z]=p, d=dir, v=[],f=[],uv=[];
  const rings=[[0,.78,.12],[.26,1,.7],[.55,.77,1],[.81,.38,.66],[1,.015,.015]];
  for(const [t,r,q] of rings)for(let j=0;j<=12;j++){
    const a=j/12*tau;v.push(x+d[0]*t,y+d[1]*t+Math.sin(a)*h*q,z+d[2]*t+Math.cos(a)*w*r);uv.push(t,j/12);
  }
  for(let i=0;i<4;i++)for(let j=0;j<12;j++){const a=i*13+j,b=a+13;f.push(a,a+1,b,a+1,b+1,b)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(f);geo.computeVertexNormals();
  const material=m.clone();material.side=T.DoubleSide;return part(g,geo,material,0,0,0,1,1,1);
}
function scarletHead(parent,M){
  const h=group(parent);
  // x, crown, supraorbital rim, mouth edge, half width.
  const S=[[-25,5,0,-9,6],[-20,15,8,-15,12],[-13,20,13,-16,15],
    [-6,18,12,-14,15],[0,16,10,-11,13],[7,11,6,-9,11],
    [14,7,3,-8,9],[21,5,1,-8,7.3],[29,3,-1,-9,5.7],
    [34,0,-3,-10,3.7],[37,-6,-8,-12,.3]];
  const P=[];for(let i=0;i<S.length-1;i++)for(let j=0;j<6;j++)P.push(mix3(S[i],S[i+1],j/6));P.push(S.at(-1));
  const N=48,pos=[],uv=[],idx=[],col=[],C=new T.Color(),dark=new T.Color(0x363333),skin=new T.Color(0x99554a),bone=new T.Color(0xb6a18a);
  for(let i=0;i<P.length;i++){
    const [x,top,brow,lip,w]=P[i];
    const one=[[lip-1,0],[lip,w*.63],[lip+2,w*.84],[(lip+brow)*.52,w*.94],[brow,w],[top-(top-brow)*.34,w*.55],[top,0]];
    const curve=new T.CatmullRomCurve3(one.concat(one.slice(1,-1).reverse().map(([y,z])=>[y,-z])).map(([y,z])=>new T.Vector3(x,y,z)),true,'catmullrom',.23);
    for(let j=0;j<=N;j++){
      const p=curve.getPointAt(j/N),y=p.y,z=p.z,side=Math.sign(z),face=T.MathUtils.smoothstep(Math.abs(z)/w,.4,.95);
      const orbit=Math.exp(-((x+1)**2/20+(y-7)**2/12)),ridge=Math.exp(-((x+4)**2/65+(y-12)**2/9));
      pos.push(x,y,z+side*face*(-2.8*orbit+2.3*ridge));uv.push((x+25)/48,j/N);
      C.copy(skin).lerp(dark,T.MathUtils.smoothstep(y-brow,-1,8)*.7).lerp(bone,(1-T.MathUtils.smoothstep(y-lip,1,9))*.55);C.multiplyScalar(1-.35*face*orbit);col.push(C.r,C.g,C.b);
      if(i<P.length-1&&j<N){const a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1)}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mat=M.face.clone();mat.color.set(0xffffff);mat.vertexColors=true;part(h,geo,mat,0,0,0,1,1,1);
  const jaw=group(h,-14,-12,0);
  shell(jaw,M.fold,[[-7,-2,4,8],[0,-3,7,12],[9,-4,6,12],[20,-3,4.5,9],[32,-2,3.6,6.5],[43,-2,2.6,4.5],[48,-2,1.8,2],[49,-2,.2,.2]],redPalette,.77);
  ell(jaw,M.mouth,21,0,0,22,1.5,6);
  tube(jaw,M.tongue,[[3,0,0],[19,1,0],[36,0,0]],[3.4,3.5,.2],12);
  const horn=M.armor.clone();horn.color.set(0x4b4743);
  // Forward-facing, angular muzzle armour with the dark hooked nose tip.
  shell(h,horn,[[19,3,1.6,4.8],[25,2,2.6,5.1],[31,0,3.5,4.8],[35,-4,3.1,3.6],[38,-9,1.5,1.9],[38.5,-11,.1,.15]],[0x242829,0x3f3936,0x61544a],.7);
  for(const side of [-1,1]){
    const z=side;
    const eye=group(h,-1,7,z*11.6);eye.rotation.z=-.28;eye.rotation.y=z*.31;
    ell(eye,M.dark,0,0,0,3.4,1.75,1.1);ell(eye,M.eye,.35,0,z*.8,1.65,1.16,.68);ell(eye,M.pupil,.7,0,z*1.38,.49,.94,.15);
    tube(h,horn,[[-13,16,z*10],[-5,13,z*14],[2,10,z*14],[7,6,z*10]],[2.1,3.0,2.0,.1],16);
    tube(h,M.armor,[[-13,15,z*9],[-22,23,z*12],[-34,29,z*15],[-43,29,z*20]],[5.7,4.5,2.8,.08],22);
    tube(h,horn,[[-4,14,z*8],[-11,22,z*9],[-21,26,z*13]],[3.8,2.7,.08],18);
    for(let j=0;j<5;j++)crest(h,M.armor,[-16+j*4,6-j*1.7,z*(13-j*.3)],[-12,-3,z*5],3.7-j*.3,2.8-j*.25);
    ell(h,M.dark,26,-1,z*5.6,2.0,.85,.62);
    for(let j=0;j<9;j++){const x=2+j*3.6,w=(10-j*.63)*z,l=2.6+(j===2?2.5:1.1*Math.sin(j*1.7)**2);teeth(h,M.ivory,x,-9,w,l,-1);if(j<8)teeth(jaw,M.ivory,x+14,.8,w*.83,l*.74,1);}
  }
  return {h,jaw}
}
// Real wing-arm landmarks and continuous membrane sectors, including a
// broad body-side attachment; the finger and membrane paths use same points.
function newWing(body,M,side){
  const w=group(body,23,11,side*24),sg=p=>[p[0],p[1],side*p[2]];
  function shape(parent,open){
    const root=[0,0,0],elbow=sg(open?[-19,21,61]:[-25,-15,27]),wrist=sg(open?[24,49,112]:[23,-43,45]);
    const tips=(open?[[86,66,190],[31,25,267],[-52,4,240],[-126,-12,158],[-139,-20,69],[-86,-19,-3]]:
      [[59,-41,68],[-17,-20,107],[-100,7,92],[-144,24,49],[-130,22,17],[-79,-11,-4]]).map(sg);
    const armMid=mix3(root,elbow,.48),foreMid=mix3(elbow,wrist,.52);
    tube(parent,M.skin,[root,armMid,elbow,foreMid,wrist],[17,16,10,8,4.6],24);
    const membrane=M.web.clone();membrane.color.set(0xc8b49a);
    // Upper arm and root web form the innermost area.
    panel(parent,membrane,elbow,root,tips[5]);panel(parent,membrane,wrist,elbow,tips[5]);
    for(let i=0;i<tips.length;i++){
      const p=tips[i],mid=mix3(wrist,p,.49);mid[1]+=open?3:1.5;
      tube(parent,M.armor,[wrist,mid,p],[i===0?4.5:3.3,2.0,.12],18);
      if(i<tips.length-1)panel(parent,membrane,wrist,p,tips[i+1]);
    }
    tube(parent,M.ivory,[wrist,[wrist[0]+8,wrist[1]+7,wrist[2]],[wrist[0]+13,wrist[1]+1,wrist[2]],[wrist[0]+15,wrist[1]-6,wrist[2]]],[3.7,2.9,1.8,.08],16);
    for(let i=0;i<4;i++){const p=mix3(root,elbow,.12+i*.22);p[1]+=10-i;crest(parent,M.armor,p,[-11,2,side*5],4.8-i*.55,3.5-i*.4);}
  }
  shape(w,false);const extended=new T.Group();shape(extended,true);
  if(w.children.length!==extended.children.length)throw Error('wing count mismatch');
  for(let i=0;i<w.children.length;i++){
    const a=w.children[i],b=extended.children[i];
    if(a.geometry.attributes.position.count!==b.geometry.attributes.position.count)throw Error('wing topology mismatch');
    a.geometry.morphAttributes.position=[b.geometry.attributes.position.clone()];a.geometry.morphAttributes.normal=[b.geometry.attributes.normal.clone()];a.updateMorphTargets();a.frustumCulled=false;b.geometry.dispose();
  }
  return w;
}
function newScarlet(scene){
  const M=materials(true);M.colors=redPalette;const root=group(scene),body=group(root,0,88,0);
  const P=[[-72,-1,16,16],[-59,4,25,26],[-46,5,31,29],[-32,6,32,30],[-17,5,25,24],[-2,5,24,25],[13,8,31,31],[28,8,34,34],[42,8,29,27],[53,10,23,21],[65,15,18,17],[78,19,14,13],[91,17,11,10],[102,12,8,8]];
  const len=235,profile=[];
  for(let i=0;i<30;i++){const t=1-i/30,r=Math.max(.2,16*(1-t)**.74);profile.push([-72-len*t,5+12*Math.sin(t*pi)-5*t,r,r*.9]);}
  profile.push(...P);
  const trunk=shell(body,M.skin,profile,redPalette,.88),hips=joint(null,0,0,0),neck=joint(hips,47,8,0),head=group(neck,45,8,0),tails=[];
  for(let i=0;i<7;i++)tails.push(joint(i?tails[i-1]:hips,i?-len/6:-72,0,0));
  const anchors=[...tails.map((b,i)=>({x:-72-i*len/6,i:i+2})).reverse(),{x:-34,i:0},{x:24,i:0},{x:80,i:1}];
  bindSkin(body,trunk,[hips,neck,...tails],x=>{const j=anchors.findIndex(q=>q.x>=x);if(j===-1)return[1,1,0];if(!j)return[anchors[0].i,anchors[0].i,0];const a=anchors[j-1],b=anchors[j];return[a.i,b.i,T.MathUtils.smoothstep(x,a.x,b.x)]});
  const {jaw}=scarletHead(head,M);
  // Back armour follows the measured profile rather than floating above it.
  const psc=P.slice(1,-3);
  for(let i=0;i<psc.length;i++){
    const [x,y,ry,rz]=psc[i];for(const side of [-1,1]){
      crest(body,M.armor,[x,y+ry*.88,side*rz*.30],[-15,5,side*4],5.5,3.8);
      crest(body,M.armor,[x,y+ry*.52,side*rz*.78],[-13,2,side*5],4.6,2.6);
    }
  }
  for(let i=0;i<6;i++){const b=tails[i],r=16*(1-i/6)**.74;for(let j=0;j<3;j++)crest(b,M.armor,[-j*len/18,5+r*.78,0],[-12,3,0],r*.31+.8,r*.25+1);}
  for(const side of [-1,1]){const b=tails[6];crest(b,M.armor,[24,5,0],[-23,7,side*12],6,4);crest(b,M.armor,[12,3,0],[-24,2,side*7],4,3);}
  const legs=[leg(body,M,-37,-2,-20,false,false),leg(body,M,-37,-2,20,false,false)];
  const wings=[newWing(body,M,-1),newWing(body,M,1)];
  return {root,body,neck,head,jaw,legs,wings,tails,red:true,newScarlet:true};
}
export function buildFrontierBeast(scene,kind='scarlet'){
  return kind==='scarlet'?newScarlet(scene):oldBuild(scene,kind);
}
export function poseFrontierBeast(m,t,mode='idle'){
  if(!m.newScarlet)return oldPose(m,t,mode);
  const fly=mode==='fly',walk=mode==='walk',roar=mode==='roar',attack=mode==='attack',step=t*4.5;
  const charge=attack?(.5+.5*Math.sin(t*4)):0;
  m.body.position.y=88+(fly?74+8*Math.sin(t*3):walk?1.3*Math.abs(Math.sin(step)):.4*Math.sin(t*2))-charge*5;
  m.body.rotation.z=fly?.05:-.035-.075*charge;
  m.neck.rotation.z=roar?.22+.09*Math.sin(t*4):-.08-.14*charge+.02*Math.sin(t*2);
  m.head.rotation.z=roar?.08:-.035;
  m.head.rotation.y=.045*Math.sin(t*1.5);
  m.jaw.rotation.z=roar?-.69-.12*Math.sin(t*4):attack?-.48*charge:.055;
  const pitch=m.body.rotation.z,cs=Math.cos(pitch),sn=Math.sin(pitch);
  for(const p of m.legs){
    if(fly){p.hip.rotation.z=-.20;p.knee.rotation.z=.48;p.hock.rotation.z=-.5;p.ankle.rotation.z=.22;continue;}
    const phase=step+(p.side>0?pi:0),stride=walk?Math.sin(phase)*14:0,lift=walk?Math.max(0,Math.cos(phase))*9:0;
    const wx=p.restX+stride,wy=9+lift-m.body.position.y;plantLeg(p,cs*wx+sn*wy,-sn*wx+cs*wy,pitch);
  }
  m.wings.forEach((w,i)=>{const side=i?1:-1;const amount=fly?1:roar?.7+.1*Math.sin(t*3):attack?.34:walk?.055:0;
    for(const mesh of w.children)if(mesh.morphTargetInfluences)mesh.morphTargetInfluences[0]=amount;
    w.rotation.x=side*(fly?-.20+.48*Math.sin(t*5):0);w.rotation.y=side*(fly?.035:0);});
  m.tails.forEach((b,i)=>{b.rotation.y=.065*Math.sin(t*2-i*.55);b.rotation.z=.022*Math.sin(t*2-i*.7)});
}
