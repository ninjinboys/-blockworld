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
function skull(g,M,red){
  const S=red?[
   [-34,9,-4,-13,10],[-29,23,10,-19,16],[-22,31,18,-22,22],[-13,34,22,-22,24],[-4,32,21,-20,24],
   [5,29,18,-17,23],[12,24,14,-14,21],[20,19,10,-12,18],[29,17,8,-11,15],[37,17,7,-12,13],
   [45,15,6,-13,11],[52,12,4,-14,9],[58,8,0,-13,7],[61,3,-4,-10,4],[62,-4,-6,-8,.3]
  ]:[
   [-31,9,-2,-15,12],[-25,19,9,-23,20],[-18,27,16,-25,27],[-10,31,20,-24,29],[-2,29,18,-21,29],
   [7,26,16,-18,27],[15,21,11,-14,24],[23,16,7,-11,20],[31,13,5,-12,16],[39,12,4,-13,13],
   [46,10,3,-13,10],[50,6,0,-11,7],[53,0,-4,-8,.3]
  ];
  const N=64,v=[],uv=[],color=[],idx=[],mid=new T.Color(red?0x9b483b:0x555e60),top=new T.Color(red?0x402c2b:0x202c36),low=new T.Color(red?0xb3896b:0x88928a),lip=new T.Color(red?0x543030:0x303538),c=new T.Color(),lerp=T.MathUtils.lerp;
  const ring=(a,b,t)=>a.map((v,j)=>lerp(v,b[j],t));
  let P=[];for(let i=0;i<S.length-1;i++)for(let j=0;j<5;j++)P.push(ring(S[i],S[i+1],j/5));P.push(S.at(-1));
  const eyeX=red?6:7,eyeY=red?15:11;
  for(let i=0;i<P.length;i++){
    const [x,roof,brow,base,w]=P[i],cy=lerp(brow,base,.57);
    const half=[[base-1,0],[base,w*.63],[base+3,w*.85],[cy,w*.95],[lerp(cy,brow,.62),w],[brow,w*.91],[lerp(brow,roof,.62),w*.61],[roof,0]];
    const points=half.concat(half.slice(1,-1).reverse().map(([y,z])=>[y,-z]));
    const curve=new T.CatmullRomCurve3(points.map(([y,z])=>new T.Vector3(x,y,z)),true,'catmullrom',.25);
    for(let j=0;j<=N;j++){
      const p=curve.getPointAt(j/N),y=p.y,z=p.z,side=Math.sign(z),f=T.MathUtils.smoothstep(Math.abs(z)/w,.35,.85);
      const orbit=Math.exp(-((x-eyeX)**2/70+(y-eyeY+(x-eyeX)*.30)**2/18));
      const browR=Math.exp(-((x-eyeX+4)**2/170+(y-eyeY-7+(x-eyeX)*.32)**2/12));
      const cheek=Math.exp(-((x+10)**2/210+(y+7)**2/55));
      const folds=.55*Math.sin(x*.73+y*.36)*Math.sin(y*.65);
      v.push(x,y,z+side*f*(-5.6*orbit+4.5*browR+3.4*cheek+folds));uv.push((x+34)/95,j/N);
      c.copy(mid).lerp(top,T.MathUtils.smoothstep(y-brow,-2,15)*.72).lerp(low,T.MathUtils.smoothstep(-y,2,24)*.46).lerp(lip,1-T.MathUtils.smoothstep(y-base,0,5));c.multiplyScalar(1-.46*f*orbit+.10*f*browR+.075*Math.sin(x*.46+y*.27));color.push(c.r,c.g,c.b);
      if(i<P.length-1&&j<N){const a=i*(N+1)+j,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1)}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.setIndex(idx);geo.computeVertexNormals();const m=M.face.clone();m.color.set(0xffffff);m.vertexColors=true;part(g,geo,m,0,0,0,1,1,1)
}
function face(g,M,red){
  const h=group(g); // Head-only transform; preserve the rear skull/neck attachment.
  h.scale.set(red?.83:.70,red?.69:.60,red?.65:.69);
  h.position.set(red?-7:-10,red?-1:-1,0);skull(h,M,red);
  const jaw=group(h,-18,-20,0);
  shell(jaw,M.fold,[[ -11,-5,4,12],[-5,-7,12,21],[4,-9,14,25],[15,-7,11,24],[27,-5,8,20],[38,-3,7,16],[49,-3,6,13],[60,-3,5,10],[red?73:65,-2,4,6],[red?79:71,-2,.3,.3]],M.colors,.75);
  ell(jaw,M.mouth,34,1,0,31,2.5,12);tube(jaw,M.tongue,[[6,-1,0],[24,1,0],[43,2,0],[red?65:58,1,0]],[5,6,4,.4],18);
  for(const side of [-1,1]){
    const z=side,ey=red?15:11,ex=red?6:7;
    const eye=group(h,ex,ey,z*(red?20.2:21.5));eye.rotation.y=z*.32;eye.rotation.z=red?-.39:-.26;
    ell(eye,M.dark,0,0,0,4.6,2.15,1.3);ell(eye,M.eye,.45,0,z*.9,2.3,1.6,.8);ell(eye,M.pupil,1,0,z*1.55,.75,1.25,.18);
    tube(h,M.face,[[-9,ey+10,z*23],[0,ey+7,z*24],[7,ey+4.3,z*23.8],[15,ey+1,z*20.4]],[1,3.1,2.4,.2],18);
    tube(h,M.fold,[[ex-5,ey-2.7,z*22.2],[ex,ey-3,z*23],[ex+6,ey-2,z*21]],[.15,1,.15],12);
    const nx=red?49:42;
    const nostril=ell(h,M.dark,nx,0,z*(red?12:10),3.6,1.4,.7);nostril.rotation.z=-.25;
    for(let i=0;i<13;i++){
      const x=12+i*(red?3.6:3.0),w=z*(21-i*1.07),l=3.6+1.3*Math.sin(i*1.7)**2+(i===3||i===5?2.8:0);
      teeth(h,M.ivory,x,-13.8-(i>6?1.1:0),w,l,-1);
      if(i<12)teeth(jaw,M.ivory,x+18,3.1,w*.86,l*.7,1)
    }
    // Skin web at the hinge stretches as the lower jaw opens.
    const geo=new T.BufferGeometry(),pos=new Float32Array(27),ids=[0,3,1,1,3,4,1,4,2,2,4,5,3,6,4,4,6,7,4,7,5,5,7,8];
    geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(ids);
    const gum=M.fold.clone();gum.side=T.DoubleSide;gum.vertexColors=false;gum.color.set(red?0x916758:0x596365);const web=new T.Mesh(geo,gum);web.frustumCulled=false;h.add(web);
    const update=()=>{const a=jaw.rotation.z;for(let i=0;i<3;i++){let t=i/2,x=-18+t*24,uy=-20+t*6,ly=-3+t*2,lx=t*24;let qx=-18+lx*Math.cos(a)-ly*Math.sin(a),qy=-20+lx*Math.sin(a)+ly*Math.cos(a);for(let j=0;j<3;j++){const f=j/2;let k=(i*3+j)*3;pos[k]=T.MathUtils.lerp(x,qx,f);pos[k+1]=T.MathUtils.lerp(uy,qy,f);pos[k+2]=z*(22-4*t+Math.sin(f*pi)*2)}}geo.attributes.position.needsUpdate=true;geo.computeVertexNormals()};(jaw.userData.webs??=[]).push(update);update();
    for(let k=0;k<3;k++)tube(h,M.fold,[[-26+k*6,9-k*4,z*18],[-19+k*5,2-k*4,z*24],[-11+k*4,-11-k*1.5,z*24]],[.15,1.15,.2],15);
    if(red){
      tube(h,M.armor,[[-17,23,z*15],[-30,31,z*20],[-49,34,z*25],[-69,30,z*29]],[8.8,6.8,3.9,.12],24);
      tube(h,M.armor,[[-7,23,z*16],[-14,31,z*18],[-33,39,z*21]],[4.8,3.4,.12],20);
      for(let k=0;k<5;k++)blade(h,M.armor,[-20+k*4,6-k*3,z*20],[-42+k*4,1-k*4,z*(28-k*.4)],4.4-k*.5,z);
      tube(h,M.armor,[[13,17,z*18],[5,22,z*22],[-7,24,z*24],[-22,21,z*24]],[1.2,3.6,4.6,.25],18)
    }else{
      tube(h,M.armor,[[-17,19,z*17],[-27,28,z*23],[-40,32,z*30],[-49,29,z*35]],[8,5.6,2.8,.1],22);
      for(let k=0;k<6;k++)blade(h,M.armor,[-25+k*3,4-k*.9,z*23],[-43+k*3,-2-k*2,z*34],3.2-k*.25,z)
    }
  }return {h,jaw}
}
// Sculpted limb: cross sections are perpendicular to the actual curved
// centreline. This avoids the triangular sheared knees of horizontal lofts.
function leg(g,M,x,y,z,front=false,short=false){
  const side=Math.sign(z),v=front?[[-26,-15],[25,-17],[5,-9]]:short?[[27,-12],[-30,-18],[13,-13]]:[[32,-19],[-36,-25],[14,-20]];
  const [[kx,ky],[hx,hy],[ax,ay]]=v;
  const [kz,hz,az]=front?[16,-5,1]:short?[14,-5,1]:[14,-6,1];
  const limb=group(g,x,y,z);
  const hip=joint(null,0,0,0),knee=joint(hip,kx,ky,side*kz),hock=joint(knee,hx,hy,side*hz),ankle=joint(hock,ax,ay,side*az);
  const K=new T.Vector3(kx,ky,side*kz),H=K.clone().add(new T.Vector3(hx,hy,side*hz)),F=H.clone().add(new T.Vector3(ax,ay,side*az));
  const points=[new T.Vector3(-5,15,-side*5),new T.Vector3(0,0,0),K.clone().multiplyScalar(.48),K,K.clone().lerp(H,.42),H,H.clone().lerp(F,.55),F,F.clone().add(new T.Vector3(3,-3,0))];
  const radii=front?[[9,9],[19,17],[18,15],[11,10],[12,10],[8,8],[6.2,6.8],[6,7],[4,5]]:
    short?[[10,10],[24,21],[23,18],[13,11],[15,11],[8.8,8],[6.5,7],[6,7],[4,5]]:
    [[12,12],[29,25],[29,23],[16,14],[18,14],[10.8,10],[8.8,8.8],[7.8,8.5],[5,6]];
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
function wing(g,M,s){const w=group(g,27,17,s*20);const elbow=[-17,32,s*48],wrist=[14,52,s*99],root=[-1,0,0],ends=[[52,23,s*162],[5,2,s*179],[-48,-9,s*160],[-88,-15,s*108],[-84,-13,s*41]];tube(w,M.skin,[root,[-5,14,s*22],elbow,[-1,43,s*72],wrist],[20,16,11,7,5],22);panel(w,M.web,elbow,root,ends[4]);panel(w,M.web,wrist,elbow,ends[4]);for(let i=0;i<ends.length;i++){const e=ends[i];tube(w,M.armor,[wrist,e.map((v,j)=>T.MathUtils.lerp(v,wrist[j],.44)+(j===1?8:0)),e],[i===0?5:3.9,2.8,.3]);if(i<ends.length-1)panel(w,M.web,wrist,e,ends[i+1])}tube(w,M.ivory,[wrist,[wrist[0]+10,wrist[1]+12,wrist[2]],[wrist[0]+19,wrist[1]+6,wrist[2]]],[4,3,.1]);return w}
function scarletWing(body,M,s){
  const w=group(body,26,16,s*24);
  const signed=a=>[a[0],a[1],s*a[2]];
  function make(parent,open){
    const root=[0,0,0];
    const elbow=signed(open?[-22,18,61]:[-40,9,29]);
    const wrist=signed(open?[26,29,119]:[2,36,48]);
    const ends=(open?[[76,6,204],[4,-6,245],[-64,-14,213],[-124,-17,140],[-102,-19,11]]:
      [[-25,34,94],[-99,27,95],[-151,15,72],[-139,-4,40],[-94,-17,9]]).map(signed);
    const midpoint=(a,b,t,raise=0)=>a.map((v,i)=>T.MathUtils.lerp(v,b[i],t)+(i===1?raise:0));
    tube(parent,M.skin,[root,midpoint(root,elbow,.48,3),elbow,midpoint(elbow,wrist,.48,2),wrist],[19,16,11,7.6,5.2],24);
    panel(parent,M.web,elbow,root,ends[4]);panel(parent,M.web,wrist,elbow,ends[4]);
    for(let i=0;i<ends.length;i++){
      const e=ends[i];
      tube(parent,M.armor,[wrist,midpoint(wrist,e,.44,4),e],[i===0?4.8:3.6,2.5,.2],18);
      if(i<ends.length-1){
        panel(parent,M.web,wrist,e,ends[i+1]);
        const tip=midpoint(e,ends[i+1],.5);
        tube(parent,M.fold,[midpoint(wrist,tip,.12),midpoint(wrist,tip,.55,-5),midpoint(wrist,tip,.87)],[.55,.45,.07],8);
      }
    }
    tube(parent,M.ivory,[wrist,[wrist[0]+11,wrist[1]+9,wrist[2]],[wrist[0]+18,wrist[1]+1,wrist[2]]],[4.6,3.1,.12],16);
    for(let i=0;i<5;i++){
      const t=.10+i*.16,p=midpoint(root,elbow,t,13-7*t),q=[p[0]-10,p[1]+4,p[2]+s*3];
      blade(parent,M.armor,p,q,4.8-t*2,s);
    }
  }
  make(w,false);
  const spread=new T.Group();make(spread,true);
  if(w.children.length!==spread.children.length)throw Error('wing topology mismatch');
  for(let i=0;i<w.children.length;i++){
    const a=w.children[i],b=spread.children[i];
    if(!a.isMesh||!b.isMesh||a.geometry.attributes.position.count!==b.geometry.attributes.position.count)throw Error('wing vertex mismatch');
    a.geometry.morphAttributes.position=[b.geometry.attributes.position.clone()];
    a.geometry.morphAttributes.normal=[b.geometry.attributes.normal.clone()];
    a.updateMorphTargets();a.frustumCulled=false;b.geometry.dispose();
  }
  w.userData.folded=true;return w;
}
function materials(red){
  const M={skin:mat(red?0xac5b42:0x45545c),face:mat(red?0xad6954:0x56606a,true,'face'),fold:mat(red?0xb2806d:0x5d6c72,true,'fold'),armor:mat(red?0x352d2b:0x283943,true,'plate'),ivory:mat(red?0xbda98a:0xa7aaa0,false),dark:mat(0x211b1c,false),pupil:mat(0x09090c,false),mouth:mat(0x491e27,false),tongue:mat(0x855052,true,'fold'),eye:new T.MeshStandardMaterial({color:red?0xdfa94a:0xd33d2d,emissive:red?0x8c390a:0xa51406,emissiveIntensity:.32,roughness:.26}),colors:red?[0x29292a,0xa13e31,0x9c8972]:[0x1e2930,0x46545b,0x858d82]};
  M.web=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.9,side:T.DoubleSide,...getMaps().web,normalScale:new T.Vector2(.45,.45)});
  return M;
}
function spine(body,M,red){
  const L=red?240:245,p=[];
  const n=red?[[-72,0,21,22],[-57,4,31,31],[-40,6,37,36],[-24,8,35,33],[-7,10,30,28],[11,11,33,32],[28,13,36,37],[43,17,30,30],[55,22,23,23],[67,26,19,19],[80,29,16,16],[93,31,14,14],[105,31,11,12]]:
  [[-72,0,17,18],[-59,2,27,28],[-45,3,34,31],[-29,-1,31,29],[-11,-5,26,24],[7,-3,31,29],[23,2,38,35],[38,8,36,33],[49,9,28,26],[60,8,23,20],[72,6,20,18],[84,5,17,17],[96,4,13,14]];
  for(let i=0;i<=22;i++){const t=1-i/22,x=-72-L*t,y=(red?11:9)*t+4*Math.sin(t*pi),r=Math.max(.25,(red?22:17.5)*(1-t)**.78);p.push([x,y,r,r*.87])}p.pop();p.push(...n);
  const mesh=shell(body,M.skin,p,M.colors,.91);
  const hip=joint(null,0,0,0),neck=joint(hip,43,red?19:8,0),head=group(neck,red?55:41,red?12:-3,0),tails=[];
  const step=L/6;for(let i=0;i<7;i++)tails.push(joint(i?tails[i-1]:hip,i?-step:-68,i?(red?3:1.5):0,0));
  const bones=[hip,neck,...tails];
  const anchors=[...tails.map((b,i)=>({x:-68-i*step,i:i+2})).reverse(),{x:-35,i:0},{x:23,i:0},{x:85,i:1}];
  bindSkin(body,mesh,bones,(x)=>{const h=anchors.findIndex(a=>a.x>=x);if(h===-1)return[1,1,0];if(h===0)return[anchors[0].i,anchors[0].i,0];const a=anchors[h-1],b=anchors[h];return[a.i,b.i,T.MathUtils.smoothstep(x,a.x,b.x)]});
  // Flattened overlapping scutes are attached along the spine and tail, not floating cones.
  for(let i=0;i<7;i++){const b=tails[i],rad=Math.max(1,(red?21:17)*(1-i/6)**.8);for(let j=0;j<3;j++){const x=-j*step/3;blade(b,M.armor,[x,rad*.93,0],[x-10-i*.5,rad+5.5,0],rad*.29+1);}}
  const end=tails[6];for(const z of [-1,1]){if(red){blade(end,M.armor,[18,2,0],[-12,11,z*15],8,z);blade(end,M.armor,[5,1,0],[-24,5,z*9],5,z);blade(end,M.armor,[-5,0,0],[-35,0,z*4],4,z)}else{for(let j=0;j<4;j++)blade(end,M.armor,[17-j*6,1,z*1.5],[5-j*7,8,z*(8+j*2)],3.5-j*.4,z)}}
  const f=face(head,M,red);
  return {neck,head,jaw:f.jaw,tails}
}
export function buildFrontierBeast(scene,kind='scarlet'){
  const red=kind==='scarlet',M=materials(red),root=group(scene),body=group(root,0,red?76:53,0);
  const {neck,head,jaw,tails}=spine(body,M,red);
  for(let i=0;i<17;i++){
    const x=-60+i*6,y=(red?29:25)+13*Math.exp(-((x-22)**2)/600)+4*Math.sin(i*.55);
    for(const z of [-1,1]){
      if(!red)blade(body,M.armor,[x,y-1,z*6],[x-13,y+5+4*Math.sin(i*.8)**2,z*12],3.8,z);
      if(!red)blade(body,M.armor,[x,y-6,z*15],[x-12,y-3,z*23],3,z)
    }
  }
  for(const z of [-1,1]){
    for(let j=0;j<8;j++){let x=-54+j*11,y=10+9*Math.sin(j*.5),w=z*(j>4?28:29);if(!red)blade(body,M.armor,[x,y,w],[x-11,y+4,w+z*3],3.8,z)}
  }
  if(red){
    const rows=[[-67,20,15],[-55,32,21],[-43,40,24],[-30,40,26],[-17,38,25],[-4,39,25],[9,42,27],[22,47,29],[35,44,26],[47,39,22]];
    for(let j=0;j<rows.length;j++){
      const [x,y,w]=rows[j];
      for(const side of [-1,1]){
        blade(body,M.armor,[x,y-3,side*5],[x-17,y+8+(j%3===1?5:0),side*9],6.4,side);
        blade(body,M.armor,[x,y-8,side*w*.56],[x-16,y-2,side*w*.83],5.8,side);
        blade(body,M.armor,[x,y-20,side*w*.94],[x-14,y-15,side*(w+2)],4.2,side);
      }
    }
  }
  const legs=[leg(body,M,-40,-3,-23,false,!red),leg(body,M,-40,-3,23,false,!red)],wings=[];
  for(const z of [-1,1]){
    if(red)wings.push(scarletWing(body,M,z));else{
      const l=leg(body,M,27,-2,z*23,true);legs.push(l);
      // A broad folded forewing runs along the forearm like a biological scythe.
      const g=l.knee;
      tube(g,M.skin,[[0,5,z*3],[3,-2,z*8],[12,-10,z*12],[21,-18,z*9]],[7,9,8,3],22);
      const a=[1,2,z*7],b=[20,-19,z*10],tip=[-25,-11,z*35];
      const vv=[],ii=[],uu=[],C=22;
      for(let i=0;i<=C;i++)for(let j=0;j<=C;j++){
        const t=i/C,u=j/C,arc=Math.sin(pi*u),px=T.MathUtils.lerp(a[0],b[0],t),py=T.MathUtils.lerp(a[1],b[1],t),pz=T.MathUtils.lerp(a[2],b[2],t);
        vv.push(T.MathUtils.lerp(px,tip[0]+14*t,u*.85)*1,py-5*arc,T.MathUtils.lerp(pz,tip[2]*(.55+.45*Math.sin(pi*t)),u));uu.push(t,u);
        if(i<C&&j<C){const k=i*(C+1)+j;ii.push(k,k+C+1,k+1,k+1,k+C+1,k+C+2)}
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vv,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uu,2));geo.setIndex(ii);geo.computeVertexNormals();const wingMat=M.armor.clone();wingMat.side=T.DoubleSide;part(g,geo,wingMat,0,0,0,1,1,1);
      tube(g,M.armor,[[1,2,z*8],[-12,-4,z*24],[-24,-11,z*34],[-10,-19,z*28],[18,-20,z*10]],[4.3,4.8,3.2,2.5,1.1],16);
    }
  }
  return {root,body,neck,head,jaw,legs,wings,tails,red}
}
export function poseFrontierBeast(m,t,mode='idle'){
  const walk=mode==='walk',roar=mode==='roar',fly=mode==='fly'&&m.red,attack=mode==='attack';
  const step=t*4.5,base=m.red?76:53,charge=attack?(.5+.5*Math.sin(t*4)):0;
  m.body.position.y=base+(fly?50+8*Math.sin(t*3):walk?1.4*Math.abs(Math.sin(step)):0.65*Math.sin(t*2))-charge*4;
  m.body.rotation.z=(m.red?-.055:0)-(attack?.075*charge:0);
  m.neck.rotation.z=roar?.24+.1*Math.sin(t*5):-.03+.035*Math.sin(t*2);
  m.head.rotation.y=.07*Math.sin(t*1.5);m.jaw.rotation.z=roar?-.7-.16*Math.sin(t*4):attack?-.55*(.5+.5*Math.sin(t*5)):-.055;
  const pitch=m.body.rotation.z,cs=Math.cos(pitch),sn=Math.sin(pitch);
  for(const p of m.legs){
    if(fly){p.hip.rotation.z=-.27;p.knee.rotation.z=.48;p.hock.rotation.z=-.48;p.ankle.rotation.z=.27;continue}
    const phase=step+(p.side>0?pi:0)+(p.front?pi:0),stride=walk?Math.sin(phase)*(m.red?15:11):0;
    const lift=walk?Math.max(0,Math.cos(phase))*(m.red?10:7):0;
    const wx=p.restX+stride+(attack&&p.front?5*charge:0),wy=9+lift-m.body.position.y;
    plantLeg(p,cs*wx+sn*wy,-sn*wx+cs*wy,pitch);
  }
  m.wings.forEach((w,i)=>{
    const side=i?1:-1;
    const amount=fly?1:roar?.68+.12*Math.sin(t*3):attack?.37:walk?.12+.04*Math.sin(t*4.5):.075+.025*Math.sin(t*2);
    w.children.forEach(mesh=>{if(mesh.morphTargetInfluences)mesh.morphTargetInfluences[0]=amount});
    w.rotation.x=side*(fly?-.17+.48*Math.sin(t*5):roar?-.10:0);
    w.rotation.y=side*(fly?.035:0);
  });
  m.tails.forEach((n,i)=>{n.rotation.y=.08*Math.sin(t*2-i*.55);n.rotation.z=.025*Math.sin(t*2-i*.7)});
  m.jaw.userData.webs?.forEach(fn=>fn());
}
