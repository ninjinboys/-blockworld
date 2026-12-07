import * as THREE from "./vendor/three.module.min.js";

const tau = Math.PI*2;
const vector = (x,y,z) => new THREE.Vector3(x,y,z);

function sequence(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2**32;
  };
}

// A packet has its own visible silhouette, veins and spacing so the canopy
// reads as leaves on connected branches at walking distance.
function foliageTexture(pine) {
  const image=document.createElement("canvas");
  image.width=image.height=256;
  const ctx=image.getContext("2d");
  const random=sequence(pine?734:983);
  function leaf(x,y,angle,size) {
    const r=Math.round(128+112*random());
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.fillStyle=`rgb(${r-7},${r},${r-19})`;
    ctx.beginPath();
    ctx.moveTo(-size*.49,0);
    ctx.bezierCurveTo(-size*.33,-size*.29,size*.05,-size*.42,size*.55,-size*.01);
    ctx.bezierCurveTo(size*.11,size*.37,-size*.27,size*.31,-size*.49,0);
    ctx.fill();
    ctx.strokeStyle="#d1d1b56f";
    ctx.lineWidth=.66;
    ctx.beginPath();
    ctx.moveTo(-size*.48,0);
    ctx.quadraticCurveTo(0,size*.035,size*.46,-size*.016);
    ctx.stroke();
    ctx.restore();
  }

  for(let branch=0;branch<9;branch++) {
    const a=-.55+branch/8*1.12+(random()-.5)*.15;
    const dx=Math.sin(a)*102,dy=-Math.cos(a)*142;
    const rx=123+Math.sin(branch*1.61)*53, ry=214-Math.sin(branch*.34)*28;
    ctx.strokeStyle=pine?"#45462d":"#666143";
    ctx.lineWidth=pine?2.1:1.55;
    ctx.beginPath();
    ctx.moveTo(rx,ry);
    ctx.quadraticCurveTo(rx+dx*.24,ry+dy*.62,rx+dx,ry+dy);
    ctx.stroke();
    if (pine) {
      for(let j=0;j<46;j++) {
        const t=.12+j/48;
        const span=(15+random()*14)*Math.sin(t*Math.PI*.92);
        const x=rx+dx*t*t,y=ry+dy*t;
        const r=Math.round(102+random()*119);
        ctx.strokeStyle=`rgb(${r-10},${r},${r-22})`;
        ctx.lineWidth=1.25+random()*1.2;
        for(const side of [-1,1]) {
          const end=x+side*span;
          ctx.beginPath();
          ctx.moveTo(x,y);
          ctx.quadraticCurveTo(x+side*span*.72,y-3,end,y-7-random()*10);
          ctx.stroke();
        }
      }
    } else {
      for(let j=0;j<19;j++) {
        const t=.12+random()*.93;
        const span=(random()-.5)*(55+22*Math.sin(t*Math.PI));
        leaf(rx+dx*t*t+span,ry+dy*t+(random()-.5)*24,(random()-.5)*4,12+random()*19);
      }
    }
  }
  const texture=new THREE.CanvasTexture(image);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function geometryBuffer() { return { positions:[], uv:[], indices:[] }; }

function sweep(buffer, points, radii, sides, subdivisions = 3) {
  const line=new THREE.CatmullRomCurve3(points.map(p=>vector(...p)));
  const rows=(points.length-1)*subdivisions;
  const count=buffer.positions.length/3;
  const frames=line.computeFrenetFrames(rows,false);
  const center=vector(0,0,0), vertex=vector(0,0,0);
  for(let i=0;i<=rows;i++) {
    const t=i/rows, seg=Math.min(radii.length-2,Math.floor(i/subdivisions));
    line.getPointAt(t,center);
    const r=THREE.MathUtils.lerp(radii[seg],radii[seg+1],i/subdivisions-seg);
    for(let j=0;j<=sides;j++) {
      const angle=j/sides*tau;
      const fluting=1+.12*Math.cos(angle*5+t*3)+.065*Math.sin(angle*3+i);
      vertex.copy(center).addScaledVector(frames.normals[i],Math.cos(angle)*r*fluting)
        .addScaledVector(frames.binormals[i],Math.sin(angle)*r);
      buffer.positions.push(vertex.x,vertex.y,vertex.z);
      buffer.uv.push(j/sides,t*1.14);
      if(i<rows&&j<sides) {
        const a=count+i*(sides+1)+j,b=a+sides+1;
        buffer.indices.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
}

function card(buffer, center, span, depth, yaw, tilt) {
  const first=buffer.positions.length/3;
  const x=Math.cos(yaw)*span*.5,z=Math.sin(yaw)*span*.5;
  const vx=Math.sin(yaw)*Math.sin(tilt)*depth*.5;
  const vz=-Math.cos(yaw)*Math.sin(tilt)*depth*.5;
  const vy=Math.cos(tilt)*depth*.5;
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    buffer.positions.push(center[0]+a*x+b*vx,center[1]+b*vy,center[2]+a*z+b*vz);
    buffer.uv.push((a+1)*.5,(b+1)*.5);
  }
  buffer.indices.push(first,first+1,first+2,first+1,first+3,first+2);
}

function toGeometry(buffer) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(buffer.positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(buffer.uv,2));
  geometry.setIndex(buffer.indices);
  geometry.computeVertexNormals();
  return geometry;
}

function treeTemplate(pine,seed,distant=false) {
  const bark=geometryBuffer(), foliage=geometryBuffer(), random=sequence(seed);
  const lean= (random()-.5)*(pine?.10:.23);
  const sway= (random()-.5)*.15;
  const tall=(pine?1.03:0.9)+random()*.21;
  const radius=pine?.057:.072;
  const diameter=pine?.84:1;
  sweep(bark,[[0,-.045,0],[0,.055,0],[lean*.3,.34,sway*.1],[lean*.81,.68,sway*.61],[lean,tall,sway]],
    [radius*1.42,radius*.98,radius*.68,radius*.41,.009],distant?6:10,distant?1:3);
  for(let i=0;i<5;i++) {
    const angle=i*tau/5+seed, radius=.12+random()*.048;
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
    if(!distant) sweep(bark,[[0,.13,0],[x*.41,.04,z*.41],[x,-.042,z]],[.033,.026,.002],6);
  }
  const limbs=pine?22:12;
  for(let i=0;i<limbs;i++) {
    const t=i/(limbs-1);
    const a=i*2.38+(random()-.5)*.95;
    const rx=Math.cos(a),rz=Math.sin(a);
    const y=pine?.29+t*.7:.47+t*.44;
    const reach=pine ? (.39-.32*t)*(.72+random()*.43) : (.26+.16*Math.sin(Math.PI*t))*(.78+random()*.42);
    const rise=pine ? (.03+.08*random()) : (.16+random()*.20);
    const by=y*tall, x=lean*y, z=sway*y;
    const end=[x+rx*reach*diameter,by+rise,z+rz*reach*diameter];
    if(!distant || i%4===0) sweep(bark,[[x,by,z],[x+rx*reach*.46,by+rise*.37,z+rz*reach*.46],end],
      [radius*(.36-.19*t),radius*(.22-.11*t),.002],distant?4:6,distant?1:3);
    for(let leaf=0;leaf<(pine?5:7);leaf++) {
      const outward=.46+leaf/(pine?7.0:9.0);
      const drift=(random()-.5)*(pine?.16:.23);
      const center=[x+outward*(end[0]-x)-rz*drift,by+outward*rise+(random()-.43)*(pine?.13:.21),z+outward*(end[2]-z)+rx*drift];
      const size=(pine?(.30-.17*t):(.29+.07*random()))*(.78+random()*.42);
      const inclination=(random()-.5)*(pine?2.2:1.68);
      if(!distant || leaf===1 || (i%2===0 && leaf===3)) {
        const width = size * (distant ? 1.37 : 1);
        card(foliage, center, width, width * (pine ? .79 : .91), a + leaf * 1.41, inclination);
      }
    }
  }
  return { bark: toGeometry(bark), foliage: toGeometry(foliage) };
}

export function woodlandAssets(barkMap) {
  const bark=new THREE.MeshLambertMaterial({ color:0xffffff,map:barkMap });
  bark.userData.castShadow=true;
  const leaves=type => new THREE.MeshLambertMaterial({
    color:0xffffff,map:foliageTexture(type),side:THREE.DoubleSide,alphaTest:.41,
  });
  const broad = leaves(false), pine = leaves(true);
  for (const material of [bark, broad, pine]) material.userData.woodland = true;
  const species=[[false,153],[false,542],[true,741],[true,829]];
  const templates=species.map(([pine,seed])=>{
    const near=treeTemplate(pine,seed);
    const far=treeTemplate(pine,seed,true);
    near.bark.userData.distant=far.bark;
    near.foliage.userData.distant=far.foliage;
    return near;
  });
  return {
    bark, broad, pine,
    templates,
  };
}

export function growWoodland(parent, trees, random, assets, batch, distant = false) {
  const palette=[0x718c5c,0x829164,0x728b52,0x8e955f,0x8f8f5b];
  const needle=[0x5c775f,0x617c61,0x687d58,0x748766];
  const trunks=assets.templates.map(()=>[]);
  const crowns=assets.templates.map(()=>[]);
  for(const tree of trees) {
    const pine=tree.conifer;
    const index=(pine?2:0)+Math.floor(random()*2);
    const wood=random()>.53?0x766653:0x61584b;
    const hues=pine?needle:palette;
    trunks[index].push([tree.x,-1,tree.y,tree.width,tree.height,tree.width,wood,tree.turn]);
    crowns[index].push([tree.x,-1,tree.y,tree.width,tree.height,tree.width,hues[Math.floor(random()*hues.length)],tree.turn]);
  }
  assets.templates.forEach((tree,i)=>{
    batch(parent,tree.bark,trunks[i],THREE.FrontSide,assets.bark);
    batch(parent,tree.foliage,crowns[i],THREE.DoubleSide,i<2?assets.broad:assets.pine);
  });
  for (const mesh of parent.children) {
    const geometry = mesh.geometry.userData.distant;
    if (geometry && distant) {
      mesh.geometry = geometry;
      mesh.castShadow = false;
    }
  }
}
