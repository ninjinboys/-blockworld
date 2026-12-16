import * as THREE from "three";

// Cut sockets into the trunk grid and join the proximal muscles to the same skin.
export function faunaBodySkin(torso, columns) {
  const source = torso.geometry;
  const { position, uv, color, normal } = source.attributes;
  const rowSize = columns+1;
  const rows = position.count/rowSize-1;
  const points = Array.from(position.array);
  const uvs = Array.from(uv.array);
  const colors = Array.from(color.array);
  const rimNormals = Array.from(normal.array);
  for (let i=1;i<points.length;i+=3) points[i] += torso.position.y;
  const weights = Array.from({length:position.count},()=>[0,0,0]);
  const faces = [];
  const sockets = [];
  const seams = [];
  const at = (row,column)=>row*rowSize+column;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const normalA = new THREE.Vector3(), normalB = new THREE.Vector3();
  const center = new THREE.Vector3(), other = new THREE.Vector3();
  const direction = new THREE.Vector3(), tangent = new THREE.Vector3(), bend = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3(), point = new THREE.Vector3();
  const from = index=>a.fromArray(points,index*3);
  const mix = THREE.MathUtils.lerp;

  function sample(attribute, axis, u, v) {
    const row = Math.min(rows-1,Math.floor(u)), column = Math.min(columns-1,Math.floor(v));
    const stride = attribute.itemSize, values = attribute.array;
    const top = mix(values[at(row,column)*stride+axis],values[at(row,column+1)*stride+axis],v-column);
    const bottom = mix(values[at(row+1,column)*stride+axis],values[at(row+1,column+1)*stride+axis],v-column);
    return mix(top,bottom,u-row);
  }

  function roundSocket(lo, hi, inner, outer) {
    const radiusX = (hi-lo)*.5, radiusY = (outer-inner)*.5;
    const centerX = (lo+hi)*.5, centerY = (inner+outer)*.5;
    for (let i=lo-1;i<=hi+1;i++) {
      for(let j=inner-1;j<=outer+1;j++) {
        const x = (i-centerX)/radiusX, y = (j-centerY)/radiusY;
        const edge = Math.max(Math.abs(x),Math.abs(y));
        if (edge<1 || edge>=1.60 || j<=0 || j>=columns || i<=0 || i>=rows) continue;
        const blend = 1-THREE.MathUtils.smoothstep(edge,1,1.60);
        const u = centerX + radiusX*x*mix(1,Math.sqrt(1-.5*(y/edge)**2),blend);
        const v = centerY + radiusY*y*mix(1,Math.sqrt(1-.5*(x/edge)**2),blend);
        const index = at(i,j);
        for(let channel=0;channel<3;channel++) {
          points[index*3+channel]=sample(position,channel,u,v)+(channel===1 ? torso.position.y : 0);
          colors[index*3+channel]=sample(color,channel,u,v);
          rimNormals[index*3+channel]=sample(normal,channel,u,v);
        }
        uvs[index*2]=sample(uv,0,u,v);
        uvs[index*2+1]=sample(uv,1,u,v);
      }
    }
  }

  function socket(pivot, elbow, width, side) {
    const lower = side===1 ? Math.ceil(columns*.53) : 2;
    const upper = side===1 ? columns-2 : Math.floor(columns*.47);
    center.copy(pivot).lerp(elbow,.55);
    let closest = Infinity, row = 1, column = lower+1;
    for (let i=1;i<rows;i++) {
      if (Math.abs(position.getX(at(i,0))-center.x)>width*2.15) continue;
      for (let j=lower+1;j<upper;j++) {
        const difference = from(at(i,j)).distanceToSquared(center);
        if (difference<closest) {
          closest = difference;
          row = i;
          column = j;
        }
      }
    }
    const x = position.getX(at(row,column));
    const radius = width*1.06;
    let lo = row, hi = row;
    while (lo>1 && x-position.getX(at(lo-1,0))<radius) lo--;
    while (hi<rows-1 && position.getX(at(hi+1,0))-x<radius) hi++;
    lo = Math.min(lo,row-1);
    hi = Math.max(hi,row+1);
    b.copy(from(at(row,column)));
    let inner=column-1, outer=column+1;
    while (inner>lower && from(at(row,inner-1)).distanceTo(b)<width*.73) inner--;
    while (outer<upper && from(at(row,outer+1)).distanceTo(b)<width*.73) outer++;

    const border = [];
    for (let i=lo;i<hi;i++) border.push(at(i,inner));
    for (let j=inner;j<outer;j++) border.push(at(hi,j));
    for (let i=hi;i>lo;i--) border.push(at(i,outer));
    for (let j=outer;j>inner;j--) border.push(at(lo,j));
    roundSocket(lo,hi,inner,outer);
    sockets.push({lo,hi,inner,outer});
    return border;
  }

  function ringOffset(border, leg) {
    center.set(0,0,0);
    other.set(0,0,0);
    const size=border.length;
    for (let j=0;j<size;j++) {
      center.add(from(border[j]));
      other.add(b.fromBufferAttribute(leg,j));
    }
    center.divideScalar(size);
    other.divideScalar(size);
    let best=-Infinity, shift=0;
    for (let offset=0;offset<size;offset++) {
      let score=0;
      for (let j=0;j<size;j++) {
        a.fromArray(points,border[(j+offset)%size]*3).sub(center).normalize();
        b.fromBufferAttribute(leg,j).sub(other).normalize();
        score+=a.dot(b);
      }
      if (score>best) { best=score; shift=offset; }
    }
    return shift;
  }

  function join(border, geometry, skinWeights) {
    const attr = geometry.attributes;
    const count = border.length;
    const stride = count+1;
    const shift = ringOffset(border,attr.position);
    let previous = Array.from({length:stride},(_,j)=>border[(shift+j)%count]);

    // Keep the rim fixed to the torso and give the shoulder enough length to flex.
    for (const t of [.26,.56,.80]) {
      const ring=[];
      for (let j=0;j<stride;j++) {
        const edge = border[(shift+j)%count];
        const k = j%count;
        start.fromArray(points,edge*3);
        end.fromBufferAttribute(attr.position,k);
        direction.subVectors(end,start);
        normalA.fromArray(rimNormals,edge*3).normalize();
        tangent.copy(direction).addScaledVector(normalA,-direction.dot(normalA)*.80)
          .addScaledVector(normalA,direction.length()*.16);
        bend.fromBufferAttribute(attr.position,k+stride).sub(end);
        bend.setLength(Math.min(direction.length()*.87,bend.length()*3.2));
        // Cubic interpolation keeps the fur or scales tangent as the limb enters the body.
        const t2=t*t, t3=t2*t;
        point.copy(start).multiplyScalar(2*t3-3*t2+1).addScaledVector(tangent,t3-2*t2+t)
          .addScaledVector(end,3*t2-2*t3).addScaledVector(bend,t3-t2);
        ring.push(points.length/3);
        points.push(point.x,point.y,point.z);
        uvs.push(THREE.MathUtils.lerp(uvs[edge*2],attr.uv.getX(j),t),THREE.MathUtils.lerp(uvs[edge*2+1],attr.uv.getY(j),t));
        colors.push(
          THREE.MathUtils.lerp(colors[edge*3],attr.color.getX(k),t),
          THREE.MathUtils.lerp(colors[edge*3+1],attr.color.getY(k),t),
          THREE.MathUtils.lerp(colors[edge*3+2],attr.color.getZ(k),t),
        );
        const [upper, lower, mix] = skinWeights(k);
        const weight = THREE.MathUtils.smoothstep(t,.12,1);
        weights.push([0,upper,(1-mix)*weight,lower,mix*weight]);
      }
      link(previous,ring);
      seams.push([ring[0],ring[count]]);
      previous=ring;
    }

    const base=points.length/3;
    link(previous,Array.from({length:stride},(_,j)=>base+j));
    for(let i=0;i<attr.position.count;i++) {
      points.push(attr.position.getX(i),attr.position.getY(i),attr.position.getZ(i));
      uvs.push(attr.uv.getX(i),attr.uv.getY(i));
      colors.push(attr.color.getX(i),attr.color.getY(i),attr.color.getZ(i));
      weights.push(skinWeights(i));
      if (i%stride===0) seams.push([base+i,base+i+count]);
    }
    for (const index of geometry.index.array) faces.push(base+index);
  }

  function link(start,end) {
    for(let j=0;j<start.length-1;j++)
      faces.push(start[j],start[j+1],end[j],start[j+1],end[j+1],end[j]);
  }

  function finish() {
    for(let i=0;i<rows;i++) {
      for(let j=0;j<columns;j++) {
        if (sockets.some(s=>i>=s.lo && i<s.hi && j>=s.inner && j<s.outer)) continue;
        const v=at(i,j);
        faces.push(v,v+rowSize,v+1,v+1,v+rowSize,v+rowSize+1);
      }
      seams.push([at(i,0),at(i,columns)]);
    }
    seams.push([at(rows,0),at(rows,columns)]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    const normals=geometry.attributes.normal;
    for(const [first,last] of seams) {
      normalA.fromBufferAttribute(normals,first).add(normalB.fromBufferAttribute(normals,last)).normalize();
      normals.setXYZ(first,normalA.x,normalA.y,normalA.z);
      normals.setXYZ(last,normalA.x,normalA.y,normalA.z);
    }
    torso.removeFromParent();
    return { geometry, material:torso.material, matrix:new THREE.Matrix4(), weights:i=>weights[i] };
  }

  return {socket,join,finish};
}
