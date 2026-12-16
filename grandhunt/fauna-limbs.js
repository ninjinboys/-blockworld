import * as THREE from "three";
import { part } from "./models.js";
import { sculpt, tendon } from "./fauna-surfaces.js?v=4";
import { faunaBodySkin } from "./fauna-body.js?v=1";

const { lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const forward = new THREE.Vector3(1, 0, 0);
const white = new THREE.Color(0xffffff);

const nail = {
  hoof: new THREE.MeshStandardMaterial({ color: 0x3c322e, roughness: .57 }),
  paw: new THREE.MeshStandardMaterial({ color: 0x76685a, roughness: .64 }),
  talon: new THREE.MeshStandardMaterial({ color: 0x493c34, roughness: .56 }),
  reptile: new THREE.MeshStandardMaterial({ color: 0x625c49, roughness: .72 }),
};
const pad = new THREE.MeshStandardMaterial({ color: 0x56433b, roughness: .84 });

// Shoulder/hip, elbow/stifle, wrist/hock and foot. Coordinates face +X.
const stance = {
  boar: [
    [[33,68,21],[22,38,24],[31,13,25],[38,3.9,26],15,8.4,"stocky","hoof"],
    [[-40,64,19],[-27,37,22],[-44,14,25],[-37,3.9,25],15.3,8.2,"haunch","hoof"],
  ],
  wolf: [
    [[29,60,14],[15,35,16],[24,13,18],[31,3.9,19],11.6,6.6,"runner","paw"],
    [[-39,58,12],[-26,35,17],[-45,15,20],[-39,3.9,19],12.8,6.4,"haunch","paw"],
  ],
  bear: [
    [[34,75,27],[16,44,30],[33,12,35],[39,4.8,36],22,13.1,"stocky","bear"],
    [[-43,66,24],[-29,34,28],[-41,12,31],[-39,4.8,31],19.5,11.3,"haunch","bear"],
  ],
  hyena: [
    [[26,61,16],[12,36,19],[22,13,21],[29,3.9,21],14.6,7.5,"stocky","paw"],
    [[-34,44,13],[-24,29,16],[-39,13,19],[-35,3.7,19],10.8,6.2,"haunch","paw"],
  ],
  sabertooth: [
    [[31,67,20],[18,39,24],[28,14,26],[34,5.2,26],18,11.3,"stocky","cat"],
    [[-41,65,19],[-26,36,25],[-49,16,27],[-42,5,27],19.4,10.1,"haunch","cat"],
  ],
  chameleon: [
    [[26,48,15],[15,29,28],[24,12,35],[31,2.6,38],8.4,6.2,"splayed","grasp"],
    [[-33,45,13],[-17,24,27],[-29,12,35],[-32,2.6,38],9.8,6.5,"haunch","grasp"],
  ],
  croc: [
    [[23,26,23],[14,16,40],[27,8,47],[34,2.9,49],10.5,8.2,"splayed","reptile"],
    [[-38,24,21],[-23,14,36],[-35,7.9,44],[-39,2.8,48],11.2,8.6,"haunch","reptile"],
  ],
  frog: [
    [[25,26,26],[25,12,36],[33,6,40],[37,2.45,43],8.5,6.9,"splayed","frog"],
    [[-34,28,28],[-11,20,40],[-31,7.5,48],[-35,2.75,49],16,8.7,"haunch","webbed"],
  ],
  salamander: [
    [[20,19,17],[13,11,30],[26,6,34],[32,2.3,36],8.0,6.3,"splayed","amphibian"],
    [[-36,19,16],[-25,11,27],[-38,5.5,33],[-41,2.3,35],8.8,6.5,"splayed","amphibian"],
  ],
  armadillo: [
    [[26,30,21],[22,18,27],[27,7.8,28],[33,3.5,28],10.9,7.6,"stocky","reptile"],
    [[-32,28,19],[-20,16,25],[-31,8.4,27],[-32,3.5,28],10.6,7,"haunch","reptile"],
  ],
  owl: [
    [[-2,35,15],[-11,23,16],[-9,12,17],[1,3.3,18],8.8,7.4,"bird","talon"],
  ],
};

// Stations follow the leg from under the trunk through each joint to the toes.
const contours = {
  stocky: [
    [-.30,.39,.32],[-.03,.91,.73],[.28,1.09,.88],[.58,.89,.78],[.87,.61,.61],
    [1.07,.59,.54],[1.34,.66,.56],[1.65,.53,.48],[2.01,.42,.44],[2.44,.40,.41],
    [2.82,.44,.48],[3.03,.44,.53],[3.22,.18,.36],
  ],
  runner: [
    [-.28,.40,.35],[-.04,.88,.68],[.27,1.08,.78],[.59,.81,.66],[.90,.52,.48],
    [1.05,.49,.45],[1.33,.55,.43],[1.65,.43,.35],[1.94,.345,.34],[2.16,.34,.32],
    [2.53,.32,.31],[2.88,.39,.41],[3.04,.43,.47],[3.24,.17,.31],
  ],
  haunch: [
    [-.30,.43,.34],[-.02,.95,.79],[.34,1.13,.89],[.65,.87,.75],[.95,.51,.49],
    [1.12,.58,.51],[1.36,.69,.59],[1.66,.55,.47],[1.95,.37,.38],[2.10,.36,.34],
    [2.52,.27,.30],[2.88,.28,.35],[3.05,.33,.43],[3.25,.12,.24],
  ],
  splayed: [
    [-.28,.46,.45],[0,.90,.83],[.35,1.02,.83],[.71,.79,.63],[.98,.57,.50],
    [1.20,.65,.52],[1.48,.59,.47],[1.85,.43,.36],[2.08,.39,.33],
    [2.48,.34,.31],[2.86,.38,.39],[3.06,.40,.49],[3.24,.16,.31],
  ],
  bird: [
    [-.24,.38,.31],[0,.77,.64],[.33,.95,.76],[.69,.70,.65],[1,.47,.45],
    [1.24,.41,.42],[1.54,.36,.38],[1.94,.36,.36],[2.18,.30,.33],
    [2.52,.251,.282],[2.89,.36,.37],[3.12,.40,.46],[3.24,.13,.28],
  ],
  scorpion: [
    [-.27,.24,.25],[.06,.64,.69],[.25,.83,.80],[.70,.70,.64],[.98,.47,.45],
    [1.13,.57,.55],[1.38,.83,.60],[1.76,.58,.47],[1.98,.34,.31],
    [2.16,.39,.36],[2.39,.33,.36],[2.75,.23,.29],[3.05,.15,.21],[3.22,.055,.07],
  ],
  crab: [
    [-.27,.29,.28],[.04,.75,.65],[.26,1.03,.77],[.68,.88,.63],[.99,.54,.47],
    [1.16,.67,.58],[1.32,.97,.72],[1.72,.69,.54],[1.98,.42,.36],
    [2.13,.48,.48],[2.35,.50,.43],[2.69,.36,.33],[3.05,.17,.23],[3.22,.056,.08],
  ],
  beetle: [
    [-.27,.25,.25],[.03,.73,.65],[.28,.97,.84],[.64,.88,.69],[.98,.47,.46],
    [1.15,.74,.58],[1.39,1.01,.68],[1.66,.78,.54],[1.98,.42,.37],
    [2.13,.43,.42],[2.32,.45,.38],[2.60,.32,.31],[3.05,.16,.22],[3.22,.052,.07],
  ],
};

function shellLeg(kind, row) {
  const crab = kind === "crab";
  const beetle = kind === "beetle";
  const x = crab ? 17-row*15 : beetle ? 21-row*24 : 17-row*15;
  const y = crab ? 26 : beetle ? 29 : 23;
  const reach = (crab ? 56 : beetle ? 47 : 43) - row*.9;
  const sweep = crab ? 23-row*14 : beetle ? 26-row*25 : 28-row*19;
  const z = crab ? 24 : beetle ? 19 : 15;
  return [
    [x,y,z],
    [x+sweep*.37,y+(crab ? 9 : beetle ? 4 : 8),z+reach*.46],
    [x+sweep*.82,y*.40,z+reach*.80],
    [x+sweep,1.5,z+reach],
    (crab ? 8.1 : beetle ? 9.6 : 6.6) - row*.32, crab ? 3.2 : 2.7, kind, "shell",
  ];
}

function bone(parent, position) {
  const joint = new THREE.Bone();
  joint.position.copy(position);
  parent.add(joint);
  return joint;
}

function bindSkin(body, bones, pieces) {
  const groups = new Map();
  for (const piece of pieces) {
    if (!groups.has(piece.material)) groups.set(piece.material,[]);
    groups.get(piece.material).push(piece);
  }
  const skeleton = new THREE.Skeleton(bones);
  const position = new THREE.Vector3(), normal = new THREE.Vector3(), tint = new THREE.Color();
  const normalMatrix = new THREE.Matrix3();
  for (const [material, sections] of groups) {
    const positions = [], normals = [], uvs = [], colors = [], indices = [], joints = [], weights = [];
    for (const section of sections) {
      const base = positions.length/3;
      const attr = section.geometry.attributes;
      normalMatrix.getNormalMatrix(section.matrix);
      for (let i=0;i<attr.position.count;i++) {
        position.fromBufferAttribute(attr.position,i).applyMatrix4(section.matrix);
        if (section.sole) position.y=Math.max(.13,position.y);
        normal.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normalMatrix);
        if (attr.color) tint.fromBufferAttribute(attr.color,i);
        else tint.copy(white);
        positions.push(position.x,position.y,position.z);
        normals.push(normal.x,normal.y,normal.z);
        uvs.push(attr.uv.getX(i),attr.uv.getY(i));
        colors.push(tint.r,tint.g,tint.b);
        const [a,b,weight,c=0,extra=0] = section.weights(i);
        joints.push(a,b,c,0);
        weights.push(1-weight-extra,weight,extra,0);
      }
      for (const index of section.geometry.index.array) indices.push(base+index);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    if (material.vertexColors) geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(joints,4));
    geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const mesh = new THREE.SkinnedMesh(geometry,material);
    mesh.boundingSphere = geometry.boundingSphere.clone();
    mesh.boundingSphere.radius += 48;
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    mesh.bind(skeleton,body.matrixWorld);
  }
}

// Skin a tail or wing across ordered hinges measured in the surface's bind pose.
export function skinFaunaHinges(base, surface, positions, axis, blendWidth) {
  const bones = [bone(base,new THREE.Vector3())];
  const previous = new THREE.Vector3();
  const direction = Math.sign(positions[0][axis]);
  const stations = positions.map(coordinates=>{
    const next = new THREE.Vector3(...coordinates);
    bones.push(bone(bones.at(-1),next.clone().sub(previous)));
    previous.copy(next);
    return coordinates[axis]*direction;
  });
  const geometry = surface.geometry;
  const { position } = geometry.attributes;
  const positionAt = axis===0 ? i=>position.getX(i) : i=>position.getZ(i);
  surface.removeFromParent();
  base.updateWorldMatrix(true,true);
  bindSkin(base,bones,[{ geometry, material:surface.material, matrix:surface.matrix, weights:i=>{
    const location = positionAt(i)*direction;
    const index = stations.findIndex(pivot=>location<pivot+blendWidth);
    if (index<0) return [bones.length-1,bones.length-1,0];
    return [index,index+1,smoothstep(location,stations[index]-blendWidth,stations[index]+blendWidth)];
  } }]);
  return bones.slice(1);
}

function legSurface(points, width, shape, style, side, row, skin, paintHeight, footWidth, border) {
  const armored = style === "shell";
  const padded = !armored && style!=="hoof";
  const [hip,knee,hock,toe] = points;
  const start = hip.clone().lerp(knee,-.35);
  const end = toe.clone().add(new THREE.Vector3(footWidth*(padded ? .93 : .43),-toe.y*.27,side*footWidth*.13));
  const curve = new THREE.CatmullRomCurve3([start,hip,knee,hock,toe,end]);
  const profile = contours[shape];
  const rings = [], positions = [], colors = [], uvs = [], indices = [];
  const slices = border ? 22 : armored ? 24 : 28;
  const sides = border?.length ?? (armored ? 11 : 13);
  const center = new THREE.Vector3(), axis = new THREE.Vector3();
  const along = new THREE.Vector3(), across = new THREE.Vector3(), vertex = new THREE.Vector3();
  const tint = new THREE.Color();
  const socket = new THREE.Color(0x846d60);
  let next = 1;
  for (let i=0; i<=slices; i++) {
    const t = lerp(border ? .70 : profile[0][0],padded ? 3.31 : profile.at(-1)[0],i/slices);
    rings.push(t);
    while (next<profile.length-1 && t>profile[next][0]) next++;
    const [a,ax,az] = profile[next-1], [b,bx,bz] = profile[next];
    const step = Math.min(1,(t-a)/(b-a));
    const parameter = (1+(t<0 ? t/.35 : t>3 ? 3+(t-3)/.32 : t))/5;
    curve.getPoint(parameter,center);
    curve.getTangent(parameter,axis);
    if (!armored && Math.abs(axis.z)<.97) across.set(0,0,1).addScaledVector(axis,-axis.z).normalize();
    else across.crossVectors(axis,forward).normalize();
    along.crossVectors(across,axis).normalize();
    const muscle = 1-smoothstep(t,.38,1.09);
    const sole = padded ? smoothstep(t,2.52,3.10) : 0;
    const instep = padded ? smoothstep(t,2.16,2.87) : 0;
    // The skin turns into a broad, flat palm at the wrist. The toes grow out of this surface.
    const lip = 1-.88*smoothstep(t,3.17,3.31);
    const fore = lerp(lerp(ax,bx,step)*width,toe.y*.74*lip,instep);
    const lateral = lerp(lerp(az,bz,step)*width,footWidth*.76*lip,sole);
    if (padded) center.x += .13*footWidth*smoothstep(t,2.59,3.01)*(1-smoothstep(t,3.03,3.31));
    for (let j=0; j<=sides; j++) {
      const theta = j/sides*TAU, x = Math.cos(theta), z = Math.sin(theta);
      const ridge = armored ? 1+.17*Math.cos(3*theta + row*.32)*Math.sin(t*2.9) :
        1+.072*Math.sin(theta*3+t*4)*muscle;
      const asymmetric = 1 + (row ? .17 : -.14)*muscle*x;
      const edge = armored ? .62 : 1;
      vertex.copy(center)
        .addScaledVector(along,fore*Math.sign(x)*Math.abs(x)**edge*ridge*asymmetric)
        .addScaledVector(across,lateral*Math.sign(z)*Math.abs(z)**edge*ridge*(1+.11*side*z*muscle));
      positions.push(vertex.x,Math.max(.13,vertex.y),vertex.z);
      uvs.push(i/slices*.79,j/sides);
      const height = THREE.MathUtils.clamp((vertex.y-paintHeight)/32,-1,.65);
      const underside = (1-side*z)*.5;
      const coatHeight = armored ? height : lerp(height,.24-.76*underside,smoothstep(t,.78,2.23));
      tint.copy(skin.paint(vertex.x,vertex.y-paintHeight,vertex.z,coatHeight));
      if (armored) {
        const seam = 1 - .22*Math.exp(-(((t-1.03)/.12)**2)) - .24*Math.exp(-(((t-2.01)/.13)**2));
        tint.multiplyScalar(seam).lerp(socket,.12*smoothstep(t,1.1,3.11));
      } else {
        tint.multiplyScalar(1-.13*smoothstep(t,1.0,3.02)-.12*underside*muscle);
        if (padded) tint.lerp(skin.base.color,smoothstep(t,2.23,3.13));
      }
      colors.push(tint.r,tint.g,tint.b);
      const v = i*(sides+1)+j;
      if (i<slices && j<sides) indices.push(v,v+1,v+sides+1,v+1,v+sides+2,v+sides+1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  for (let i=0;i<=slices;i++) {
    const a = i*(sides+1), b = a+sides;
    along.fromBufferAttribute(normals,a).add(across.fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,along.x,along.y,along.z);
    normals.setXYZ(b,along.x,along.y,along.z);
  }
  return { geometry, station:i=>rings[Math.floor(i/(sides+1))] };
}

const toes = {
  paw: [[1.09,-.73],[1.34,-.28],[1.35,.29],[1.06,.76]],
  bear: [[.91,-.77],[1.11,-.37],[1.23,.03],[1.17,.39],[.98,.80]],
  cat: [[.91,-.7],[1.16,-.24],[1.18,.26],[.96,.75]],
  grasp: [[1.01,-.83],[1.32,-.42],[1.10,.19],[.52,.98],[-.15,1.20]],
  reptile: [[1.08,-.85],[1.51,-.35],[1.47,.27],[1.15,.87],[.64,1.15]],
  frog: [[.97,-1.05],[1.38,-.55],[1.51,.05],[1.32,.74]],
  webbed: [[.73,-1.11],[1.29,-.65],[1.66,0],[1.59,.54],[1.08,1.02]],
  amphibian: [[1.06,-.79],[1.43,-.31],[1.46,.33],[1.13,.92]],
  talon: [[1.35,-.76],[1.57,-.12],[1.20,.72],[-1.0,.39]],
};

function webbing(parent, material, w, y, side, targets) {
  const vertices = [], uv = [], index = [];
  for (let i=0;i<targets.length-1;i++) {
    const [x,a] = targets[i], [z,b] = targets[i+1];
    const center = Math.min(x,z)*w*.68;
    const edge = [w*.26,-y*.28,side*a*w*.41, w*x*.80,-y*.57,side*a*w*.78,
      center,-y*.47,side*(a+b)*w*.39, w*z*.80,-y*.57,side*b*w*.78, w*.26,-y*.28,side*b*w*.41];
    const first = vertices.length/3;
    for (const face of [-1,1]) {
      const v = vertices.length/3;
      vertices.push(...edge.map((value,j)=>j%3===1 ? value + face*.16 : value));
      uv.push(.08,0,.29,.09,.25,.185,.26,.28,.10,.34);
      for(let j=1;j<4;j++) {
        if (face*side>0) index.push(v,v+j+1,v+j);
        else index.push(v,v+j,v+j+1);
      }
    }
    for(let j=0;j<5;j++) {
      const a = first+j, b = first+(j+1)%5;
      if (side>0) index.push(a,b,a+5,b,b+5,a+5);
      else index.push(a,a+5,b,b,a+5,b+5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  part(parent,geo,material,0,0,0,1,1,1);
}

function buildFoot(parent, skin, style, w, y, side, row) {
  if (style==="shell") {
    tendon(parent,skin.armor,[[-w*.70,.62,0,w*.51,w*.35],[w*.38,.35,0,w*.43,w*.33],
      [w*.92,-y*.43,0,w*.26,w*.27],[w*1.3,-y*.82,0,.18,.10]],{sides:8,samples:2});
    for (const s of [-1,1]) {
      tendon(parent,nail.talon,[[0,.35,0,1.5],[w*.57,-y*.50,s*w*.57,1.0],
        [w*1.15,-y*.87,s*w*.67,.12]],{sides:6,samples:2});
    }
    return;
  }
  if (style==="hoof") {
    const sole = [[-.69,-.18,.33,.13,.34],[-.48,-.10,.78,.43,.86],[.04,-.08,.92,.48,.92],
      [.57,-.22,.62,.47,.75],[.94,-.54,.23,.31,.41],[1,-.58,.11,.09,.22]];
    for (const offset of [-.45,.45]) {
      part(parent,sculpt(sole,{sides:12,samples:2,squareness:.60,relief:.025}),nail.hoof,
        w*.20,0,w*offset,w,y,w).rotation.y=-offset*.19;
      tendon(parent,nail.hoof,[[-w*.36,-.06,offset*w*1.22,w*.19],[-w*.59,-y*.09,offset*w*1.32,w*.17],
        [-w*.66,-y*.51,offset*w*1.34,.21]],{sides:6,samples:2});
    }
    return;
  }
  const broad = style === "bear" || style === "cat";
  const flat = style==="webbed" || style==="frog" || style==="amphibian" || style==="grasp";
  const claws = style==="talon";
  const material = skin.base;
  const target = style==="reptile" && row===1 ? toes.reptile.slice(0,4) : toes[style];
  if (style==="webbed" || style==="frog") webbing(parent,material,w,y,side,target);
  for (const [x,z] of target) {
    const rounded = style==="frog" || style==="grasp";
    const width = w*(style==="bear" ? .23 : flat || claws ? .19 : .26);
    const endX = x*w, endZ = z*w*side;
    tendon(parent,material,[[endX*.25,y*.14,endZ*.41,width*1.13], [endX*.58,-y*.20,endZ*.71,width],
      [endX*.85,-y*.49,endZ*.91,width*.74],[endX,-y*.54,endZ,rounded ? width*.70 : width*.58],
      [endX+w*.06*Math.sign(x),-y*.57,endZ*1.02,width*.16]],{sides:8,samples:2});
    if (!flat) {
      const extension = (claws ? .51 : style==="bear" || style==="reptile" ? .35 : .21)*w*Math.sign(x);
      tendon(parent,claws ? nail.talon : style==="reptile" ? nail.reptile : nail.paw,[
        [endX-w*.16*Math.sign(x),-y*.23,endZ*.92,width*.65],
        [endX+extension*.44,-y*.38,endZ*1.02,width*.50],
        [endX+extension*.94,-y*.75,endZ*1.08,width*.25],
        [endX+extension*.90,-y*.94,endZ*1.08,.14],
      ],{sides:7,samples:2});
    }
  }
  if (broad || style==="paw") {
    const palm = [[-.68,0,.05,.08],[-.28,0,.32,.44],[.26,.02,.38,.51],[.63,0,.28,.42],[.87,0,.03,.07]];
    part(parent,sculpt(palm,{sides:9,samples:1}),pad,0,-y*.78,0,w,y*.43,w);
  }
}

function influence(t, first, armored) {
  const section = t<1.5 ? 1 : t<2.51 ? 2 : 3;
  const centers = [0,.99,1.98,2.96];
  const span = armored ? .26 : .52;
  const p = smoothstep(t,centers[section]-span*.5,centers[section]+span*.5);
  return [first+section,first+section+1,p];
}

export function buildFaunaLegs(rig, skin, kind, paintHeight, torso) {
  if (kind==="shark") return;
  const { body } = rig;
  const anchor = bone(body,new THREE.Vector3());
  const bones = [anchor], pieces = [];
  const core = torso && faunaBodySkin(torso.mesh,torso.columns);
  const count = stance[kind]?.length ?? (kind==="beetle" ? 3 : 4);
  for (const side of [-1,1]) {
    for (let row=0;row<count;row++) {
      const spec = stance[kind]?.[row] ?? shellLeg(kind,row);
      const points = spec.slice(0,4).map(([x,y,z])=>new THREE.Vector3(x,y,z*side));
      const [hip,elbow,ankle,palm] = points;
      const [, , , , width, foot, shape, style] = spec;
      const upper = elbow.clone().sub(hip), lower = ankle.clone().sub(elbow), heel = palm.clone().sub(ankle);
      const root = bone(body,hip);
      const knee = bone(root,upper);
      const hock = bone(knee,lower);
      const paw = bone(hock,heel);
      const first = bones.length-1;
      bones.push(root,knee,hock,paw);
      const border = core?.socket(hip,elbow,width,side);
      const { geometry, station } = legSurface(points,width,shape,style,side,row,skin,paintHeight,foot,border);
      const weights = i=>{
        const t = station(i);
        if (t<.16) return [0,first+1,smoothstep(t,-.26,.16)];
        return influence(t,first,style==="shell");
      };
      if (core) core.join(border,geometry,weights);
      else pieces.push({ geometry, material:skin.surface, matrix:new THREE.Matrix4(), weights });
      const footModel = new THREE.Group();
      buildFoot(footModel,skin,style,foot,palm.y,side,row);
      footModel.position.copy(palm);
      footModel.rotation.y = -side*(style==="shell" ? 1.10 : shape==="splayed" || style==="webbed" ? .24 : .065);
      footModel.updateMatrixWorld(true);
      const pawIndex = first+4;
      for (const mesh of footModel.children) pieces.push({ geometry:mesh.geometry, material:mesh.material,
        weights:()=>[pawIndex,pawIndex,0], matrix:mesh.matrixWorld, sole:true });
      const reach = ankle.clone().sub(hip).normalize();
      const bend = upper.clone().addScaledVector(reach,-upper.dot(reach)).normalize();
      rig.legs.push({
        root,knee,hock,paw,upper,lower,heel,bend,foot:palm,padWidth:foot,side,row,
        shell:style==="shell", upperLength:upper.length(),lowerLength:lower.length(),
        swing:Math.min(27,Math.hypot(hip.y,palm.x-hip.x)*.41+.3*foot),
      });
    }
  }
  if (core) pieces.push(core.finish());
  body.updateMatrixWorld(true);
  bindSkin(body,bones,pieces);
}
