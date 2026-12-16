import * as THREE from "three";
import { group, part } from "./models.js";
import { faunaSkin, mergeFaunaParts, sculpt, tendon } from "./fauna-surfaces.js?v=1";
import { faunaPose } from "./fauna-motion.js?v=1";

const globe = new THREE.SphereGeometry(1,14,9);
const lens = new THREE.SphereGeometry(1,12,8);
const detail = new THREE.SphereGeometry(1,8,5);
for (const geo of [globe,lens,detail]) addColor(geo);
const bone = new THREE.MeshStandardMaterial({ color:0xe0cba8, roughness:.52, vertexColors:true });
const keratin = new THREE.MeshStandardMaterial({ color:0x392e2a, roughness:.52 });
const nose = new THREE.MeshStandardMaterial({ color:0x392f2c, roughness:.57 });
const mucosa = new THREE.MeshStandardMaterial({ color:0x6b3f3d, roughness:.38, vertexColors:true });
const throat = new THREE.MeshStandardMaterial({ color:0x39272b, roughness:.71 });
const pupil = new THREE.MeshStandardMaterial({ color:0x141316, roughness:.24 });
const eyeFinish = new THREE.MeshStandardMaterial({ roughness:.29, vertexColors:true });
const eyeColors = new Map();
const hot = new THREE.MeshStandardMaterial({ color:0xa9633b, emissive:0xdd4a19, emissiveIntensity:.54, roughness:.48, vertexColors:true });
const hornHeat = hot.clone();
const ramp = new Uint8Array(16*4);
for (let i=0;i<16;i++) {
  const value = 255*THREE.MathUtils.smoothstep(i/15,.0,.49);
  ramp.set([value,value,value,255],i*4);
}
hornHeat.emissiveMap = new THREE.DataTexture(ramp,16,1);
hornHeat.emissiveMap.magFilter = hornHeat.emissiveMap.minFilter = THREE.LinearFilter;
hornHeat.emissiveMap.needsUpdate = true;
const poison = new THREE.MeshStandardMaterial({ color:0x63433d, roughness:.54, vertexColors:true });
const wood = new THREE.MeshStandardMaterial({ color:0x6e5540, roughness:.98 });
const tau = Math.PI*2;
const sides = [-1,1];

function addColor(geometry) {
  const colors = new Float32Array(geometry.attributes.position.count*3).fill(1);
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
}

function ellipsoid(parent, material, x,y,z, ax,ay,az, geometry = globe) {
  return part(parent,geometry,material,x,y,z,ax,ay,az);
}

function eyeBead(parent, color, x,y,z, ax,ay,az) {
  if (!eyeColors.has(color)) {
    const tint = new THREE.Color(color);
    const shape = detail.clone();
    const attr = shape.attributes.color;
    for(let i=0;i<attr.count;i++) attr.setXYZ(i,tint.r,tint.g,tint.b);
    eyeColors.set(color,shape);
  }
  ellipsoid(parent,eyeFinish,x,y,z,ax,ay,az,eyeColors.get(color));
}

function form(parent, material, profile, settings) {
  return part(parent,sculpt(profile,settings),material,0,0,0,1,1,1);
}

const narrow = { sides:7, samples:2 };
const armorTile = sculpt([[-1,0,.04,.11],[-.68,.03,.47,.65],[-.04,.10,.88,.95],[.53,.03,.64,.79],[1,-.10,.08,.14]],
  { sides:8, samples:1, squareness:.77, relief:.09 });
const crestTuft = sculpt([[-1,0,.19,.37],[-.54,-.02,.44,.87],[.02,.17,.71,.74],[.72,.41,.29,.28],[1,.52,.04,.06]],
  { sides:8, samples:1, squareness:.92, relief:.034 });

function plate(parent, material, x,y,z, length,height,width, pitch = 0, roll = 0) {
  const plate = part(parent,armorTile,material,x,y,z,length,height,width);
  plate.rotation.set(roll,0,pitch,"ZXY");
  return plate;
}

function tuft(parent, material, x,y,z, length,height,width, pitch = 0, yaw = 0, roll = 0) {
  const patch = part(parent,crestTuft,material,x,y,z,length,height,width);
  patch.rotation.set(roll,yaw,pitch,"ZYX");
  return patch;
}

function eye(parent, x,y,z, side, size, { forward = .33, lid, slit = .34, iris = 0xbc863e, socket } = {}) {
  const orb = new THREE.Group();
  orb.position.set(x,y,z);
  orb.rotation.y = -Math.atan2(side,forward);
  // The iris is recessed into a lid, with a narrow dark edge even in profile.
  if (socket) ellipsoid(orb,socket,-size*.06,0,0,size*.42,size*.72,size*.95,detail);
  else eyeBead(orb,0x1e1b1b,-size*.06,0,0,size*.42,size*.72,size*.95);
  eyeBead(orb,0x70502c,size*.30,0,-side*size*.04,size*.30,size*.60,size*.66);
  eyeBead(orb,iris,size*.47,0,-side*size*.085,size*.17,size*.52,size*.56);
  eyeBead(orb,0x141316,size*.60,-size*.01,-side*size*.08,size*.088,size*.46,size*slit);
  if (lid) {
    const frame = [
      [size*.14,-size*.11,side*size*1.15,size*.25],
      [size*.36,size*.42,side*size*.48,size*.33],
      [size*.48,size*.55,-side*size*.20,size*.29],
      [size*.20,size*.25,-side*size*1.05,size*.17],
    ];
    tendon(orb,lid,frame,narrow);
  }
  orb.updateMatrix();
  for (const child of [...orb.children]) {
    child.applyMatrix4(orb.matrix);
    parent.add(child);
  }
}

function tooth(parent, x,y,z, length, radius, direction, skew = 0) {
  tendon(parent,bone,[
    [x,y,z,radius], [x+.06*length,y+length*direction*.51,z+skew,radius*.72],
    [x-.16*length,y+length*direction,z+skew*.66,.10],
  ],{ sides:6, samples:1 });
}

function jaw(head, material, hinge, profile) {
  const lower = group(head,...hinge);
  form(lower,material,profile,{ sides:16, samples:3, squareness:.81 });
  const tip = profile.at(-1)[0], width = Math.max(...profile.map(s=>s[3]));
  ellipsoid(lower,throat,tip*.49,2.0,0,tip*.49,1.9,width*.81,lens);
  return lower;
}

const forms = {
  boar: {
    belly:59, head:[44,64,0],
    trunk:[[-62,0,.4,.5],[-49,3,21,23],[-29,1,27,29],[-5,3,32,31],[21,7,35,36],[39,6,32,31],[57,3,19,23],[64,1,6,7]],
    skull:[[-16,7,13,16],[-8,8,24,25],[5,7,28,26],[20,2,21,24],[31,-4,14,19],[43,-10,10,14],[47,-11,7,12],[49,-11,.2,.5]],
    legs:[[[30,62,19],[25,32,21],[37,6,22],12,8], [[-40,60,18],[-28,29,22],[-39,6,22],12,7]],
    mandible:[[-9,0,1,5],[0,0,4,16],[18,-3,5,18],[34,-7,4,14],[44,-8,3,10],[46,-8,.2,.3]],
  },
  wolf: {
    belly:55, head:[37,72,0],
    trunk:[[-57,2,.4,.7],[-43,2,16,15],[-28,1,18,17],[-8,0,16,15],[15,3,22,21],[28,6,24,22],[40,11,18,15],[51,13,9,8]],
    skull:[[-17,-2,9,12],[-8,-1,15,15],[4,0,14,14],[15,-4,8,9],[28,-7,5,7],[34,-7,3,5],[36,-7,.3,.5]],
    legs:[[[25,54,12],[22,29,15],[31,6,15],9,5.4], [[-38,55,13],[-26,30,15],[-40,6,15],10,5.5]],
    mandible:[[-6,1,1,3],[2,-1,5,11],[14,-3,4,9],[27,-4,2,6],[33,-3,1,4],[35,-3,.2,.3]],
  },
  bear: {
    belly:72, head:[48,80,0],
    trunk:[[-72,-4,.4,.6],[-58,-2,24,26],[-38,0,29,31],[-13,3,33,34],[10,8,43,42],[31,8,43,44],[49,4,34,36],[62,3,21,25],[69,0,8,14]],
    skull:[[-16,0,11,16],[-8,3,21,24],[5,2,22,24],[17,-2,16,19],[28,-6,12,14],[37,-7,8,12],[41,-7,.3,.5]],
    legs:[[[34,69,27],[29,36,29],[42,7,30],20,13], [[-43,62,22],[-34,32,25],[-45,7,26],17,11]],
    mandible:[[-9,0,2,5],[0,0,6,15],[14,-1,8,17],[32,-4,5,12],[40,-3,2,9],[43,-3,.2,.3]],
  },
  hyena: {
    belly:54, head:[34,66,0],
    trunk:[[-54,-10,.3,.5],[-43,-9,14,15],[-22,-7,19,13],[-4,0,22,17],[17,7,28,24],[30,10,27,25],[42,11,16,17],[52,9,8,9]],
    skull:[[-13,0,11,10],[-5,4,18,19],[7,2,18,19],[20,-3,11,13],[29,-5,8,11],[34,-5,6,9],[35,-5,.2,.4]],
    legs:[[[25,57,15],[22,29,17],[29,5.7,18],11,6.5], [[-36,41,11],[-26,24,14],[-37,5.5,14],9,5.5]],
    mandible:[[-7,0,2,5],[0,-1,7,13],[13,-4,8,14],[25,-4,5,12],[31,-3,2,7],[34,-3,.2,.3]],
  },
  sabertooth: {
    belly:61, head:[43,73,0],
    trunk:[[-65,2,.3,.5],[-51,1,20,24],[-31,2,24,27],[-11,-2,21,23],[12,1,27,25],[28,6,34,31],[42,6,29,27],[56,4,18,20],[61,4,7,8]],
    skull:[[-16,-1,10,13],[-8,3,20,20],[4,2,22,22],[13,-2,17,20],[23,-5,11,16],[31,-5,9,16],[36,-5,4,12],[37,-5,.3,.5]],
    legs:[[[32,62,19],[25,34,22],[33,6,22],16,11], [[-44,60,20],[-28,33,22],[-41,6,23],17,9]],
    mandible:[[-6,0,2,5],[1,-1,5,15],[13,-2,5,16],[28,-3,4,12],[34,-2,2,8],[36,-2,.2,.4]],
  },
};

function buildLeg(rig, material, hip, joint, ankle, upperWidth, footWidth, side, row, style) {
  const root = group(rig.body,...hip);
  const thigh = new THREE.Vector3(...joint).sub(root.position);
  const shin = new THREE.Vector3(...ankle).sub(new THREE.Vector3(...joint));
  const knee = group(root,...thigh);
  const paw = group(knee,...shin);
  const plated = style === "arthropod";
  const wide = upperWidth;
  tendon(root,material,[
    [-thigh.x*.12,-thigh.y*.12,-thigh.z*.12,wide*.69,wide*.77],
    [thigh.x*.14,thigh.y*.13,thigh.z*.15,wide,wide*.90],
    [thigh.x*.61-2,thigh.y*.58,thigh.z*.61,wide*(plated ? .68 : .71),wide*.59],
    [thigh.x*1.04,thigh.y*1.04,thigh.z*1.04,wide*.42,wide*.44],
  ],{ sides:10, samples:2 });
  tendon(knee,material,[
    [-shin.x*.11,-shin.y*.11,-shin.z*.11,wide*.43,wide*.44],
    [shin.x*.30,shin.y*.32,shin.z*.34,wide*.47,wide*.43],
    [shin.x*.79,shin.y*.77,shin.z*.76,wide*.29,wide*.35],
    [...shin,plated ? .75 : footWidth*.48,plated ? .8 : footWidth*.49],
  ],{ sides:9, samples:2 });
  ellipsoid(knee,material,0,0,0,wide*.456,wide*.458,wide*.458,detail);
  if (plated) {
    ellipsoid(knee,material,shin.x*.32,shin.y*.32,shin.z*.32,wide*.42,wide*.41,wide*.43,detail);
  } else {
    const hoof = style === "hoof", web = style === "web", claws = style === "talon";
    const toeCount = hoof ? 2 : 4;
    ellipsoid(paw,material,footWidth*.22,-.3,0,footWidth*(web ? .65 : .86),ankle[1]*.78,footWidth*.85,lens);
    for (let i=0; i<toeCount; i++) {
      const offset = (i-(toeCount-1)/2) * footWidth*(hoof ? .88 : .44);
      const length = footWidth*(web ? 1.69 : claws ? 1.45 : 1.02)*(1-.12*Math.abs(i-(toeCount-1)/2));
      const tip = hoof ? keratin : material;
      const radius = footWidth*(hoof ? .42 : web ? .27 : .31);
      tendon(paw,tip,[
        [footWidth*.15,0,offset*.65,radius],
        [length*.63,-ankle[1]*.30,offset*.96,radius*(hoof ? 1.05 : .78)],
        [length,-ankle[1]*.68,offset*(web ? 1.37 : 1.04),radius*(hoof ? .66 : .48)],
        [length + radius*.47,-ankle[1]*.71,offset*(web ? 1.43 : 1.07),.19],
      ],{ sides:7, samples:2 });
      if (!hoof && !web) {
        tendon(paw,claws ? keratin : bone,[
          [length*.88,-ankle[1]*.48,offset, radius*.57],
          [length+radius*.61,-ankle[1]*.59,offset*1.12,radius*.32],
          [length+radius*(claws ? 1.4 : .96),-ankle[1]*.93,offset*1.13,.13],
        ],{ sides:6, samples:1 });
      }
    }
  }
  const reach = thigh.clone().add(shin);
  const axis = reach.clone().normalize();
  const bend = thigh.clone().addScaledVector(axis,-thigh.dot(axis)).normalize();
  rig.legs.push({
    root,knee,paw,side,row,thigh,shin,bend,
    stance:new THREE.Vector3(...ankle), upperLength:thigh.length(),lowerLength:shin.length(),
    swingLimit:Math.max(6,Math.min(25,reach.length()*.43)),
  });
  return { root,knee,paw };
}

function ear(head, skin, x,y,z, side, length, width, rounded, angle) {
  const lobe = group(head,x,y,z);
  lobe.rotation.set(side*.45,side*.37,angle,"ZYX");
  form(lobe,skin.base,[[-3,0,.2,.2],[.1,0,width*.51,width*.65],
    [length*.42,-.4,width*.58,width],[length*.77,0,width*(rounded ? .54 : .26),width*(rounded ? .78 : .45)],
    [length,0,.12,.15]],{ sides:12, samples:2,squareness:.86 });
  ellipsoid(lobe,skin.shade,length*.49,-width*.35,0,length*.34,width*.26,width*.64,lens);
  return lobe;
}

function mammalTail(rig, skin, kind) {
  const tails = {
    boar:[-52,63,[[0,0,0,4.3],[-12,-5,0,3],[-19,-6,1,2.4],[-20,1,4,1.2],[-19,5,8,.3]]],
    wolf:[-49,61,[[0,0,0,6.8],[-13,-5,0,8.1],[-31,-11,0,7.6],[-42,-16,0,4.8],[-51,-12,0,.5]]],
    bear:[-58,72,[[2,0,0,6],[-6,-3,0,6.8],[-13,-8,0,4.6],[-15,-10,0,.4]]],
    hyena:[-46,50,[[2,0,0,4.6],[-11,-9,0,4.3],[-26,-16,0,6],[-35,-21,0,3.4],[-40,-17,0,.4]]],
    sabertooth:[-54,64,[[2,0,0,6.7],[-9,-3,0,6.1],[-20,-4,0,5.1],[-31,-1,1,3],[-36,3,2,.4]]],
  };
  const [x,y,path] = tails[kind];
  rig.tail = group(rig.body,x,y,0);
  tendon(rig.tail,skin.surface,path,{ paint:t=>skin.paint(t*98-90,10,7,.55-.8*t) });
}

function mammal(rig, skin, kind) {
  const { body } = rig;
  const spec = forms[kind], isBoar = kind==="boar", isBear = kind==="bear", isCat = kind==="sabertooth";
  form(group(body,0,spec.belly,0),skin.surface,spec.trunk,{ paint:skin.paint, samples:4 });
  const head = rig.head = group(body,...spec.head);
  form(head,skin.surface,spec.skull,{ paint:skin.paint,samples:4 });
  const lower = rig.jaw = jaw(head,skin.armor,[1,isBoar ? -7 : -10,0],spec.mandible);
  const face = {
    boar:[17,8,23,2.35,43,-9,6,8,14], wolf:[13,2,10.7,2.5,32,-6,4,4.7,6.8],
    bear:[14,5,19.4,2.5,36,-5.2,5,5.4,10], hyena:[14,4,15,2.75,31,-4.1,4.8,5.2,10],
    sabertooth:[14,2.5,17.8,3.0,33,-3.7,4.2,5.5,9.1],
  };
  const [eyeX,eyeY,eyeZ,eyeSize,noseX,noseY,noseLength,noseHeight,noseWidth] = face[kind];
  ellipsoid(head,isBoar ? skin.shade : nose,noseX,noseY,0,noseLength,noseHeight,noseWidth,lens);
  if (isBoar) {
    ellipsoid(head,skin.pale,noseX+3.5,noseY,0,2.5,noseHeight*.9,noseWidth*.91);
    for (let i=0;i<6;i++) plate(head,i%2 ? skin.armor : skin.base,8+i*5.3,28-i*3.55,0,6,2.7,10-i*.61,-.53);
  }
  rig.ears = [];
  for (const side of sides) {
    eye(head,eyeX,eyeY,side*eyeZ,side,eyeSize,{ iris:isCat ? 0x93b9c0 : 0xbc863e, lid:skin.armor, forward:isCat ? .73 : .57 });
    plate(head,skin.armor,eyeX-4,eyeY+2.5,side*(eyeZ-1),9,2.8,3,.10,side*.30);
    if (isBoar) {
      ellipsoid(head,keratin,49,noseY+.25,side*5.8,1.0,2.9,3.6,lens).rotation.x = side*.35;
      tendon(lower,bone,[
        [25,-2,side*13,5.3],[35,-3,side*18,5.5],[43,3,side*23,4.1],
        [44,13,side*24,2.5],[39,23,side*25,.1],
      ],{sides:12, samples:4});
      tendon(head,bone,[[33,-10,side*13,3.0],[38,-10,side*17,2.7],[42,-4,side*20,.12]],narrow);
    } else {
      const whiskerX = isBear ? 24 : isCat ? 25 : 22;
      const whiskerZ = isBear ? 11 : isCat ? 12 : 8;
      ellipsoid(head,skin.muzzle,whiskerX,-5.2,side*(whiskerZ-1.8),
        isCat ? 11 : 8,isCat ? 6.4 : 3.8,isCat ? 6.5 : 4.35,lens);
      for(const [dx,dy] of [[-3,-1],[.8,1.0],[3,-1.3]]) {
        ellipsoid(head,nose,whiskerX+dx,-5.3+dy,side*(whiskerZ+1.8+(isCat ? 1.7 : 0)),.66,.42,.35,detail);
      }
      if (isCat) {
        tendon(head,bone,[[27,-8,side*14.4,4.35,3.65],[27,-17,side*14.9,4,3.25],
          [25,-28,side*14.3,2.65,2.0],[20,-37,side*13.4,.11,.10]],{ sides:12,samples:4,
          paint:t=>new THREE.Color(0xffffff).lerp(new THREE.Color(0xb8d9e0),t*.70) });
      } else tooth(head,whiskerX+1,-7.8,side*whiskerZ,isBear ? 7.1 : 5.0,1.8,-1,side*.5);
      for (let i=0;i<3;i++) tooth(lower,9+i*4.2,.97,side*(spec.mandible[2][3]*.83-i*.55),3.6+(i%2),1.45,1);
    }
    const ears = {
      boar:[-7,19,18,19,7,false,1.88], wolf:[-8,11,11,20,8,false,1.72],
      bear:[-10,15,19,12.5,7.3,true,2.15], hyena:[-8,16,13,18.3,7.6,true,1.78],
      sabertooth:[-9,16,17,11.8,6.6,true,1.98],
    };
    const [ex,ey,ez,length,width,round,angle] = ears[kind];
    rig.ears.push(ear(head,skin,ex,ey,side*ez,side,length,width,round,angle));
    spec.legs.forEach(([hip,knee,ankle,upperWidth,footWidth],row) => {
      const reflect = ([x,y,z])=>[x,y,z*side];
      const leg = buildLeg(rig,skin.limb,reflect(hip),reflect(knee),reflect(ankle),upperWidth,footWidth,side,row,isBoar ? "hoof" : "claw");
      if (isBear && side===-1 && row===0) {
        const branch = rig.branch = group(leg.paw,4,6,1);
        tendon(branch,wood,[[-16,-1,-32,4],[2,1,-4,5],[-2,-2,29,3.9],[-8,2,57,1.8]],{ sides:8, samples:2 });
        tendon(branch,wood,[[-1,-1,20,3.5],[13,6,32,2.1],[20,9,53,.4]],narrow);
        branch.visible = false;
      }
    });
    if (kind==="wolf" || isCat || isBear) {
      for (let i=0; i<5;i++) {
        tuft(body,i<2 ? skin.armor : skin.base,35-i*7,spec.belly+14+i*.5,side*(spec.trunk[4][3]*.75+1.3),
          10,3.5+i*.19,4.6,2.89,-side*.16,-side*.52);
        tuft(head,i<2 ? skin.armor : skin.pale,-5-i*1.2,3-i*3.9,side*(eyeZ-2.1),
          9-i*.45,3.0,4.1,2.57+i*.13,-side*.19,side*.51);
      }
    }
  }
  if (isBoar || kind==="hyena") {
    const ridge = (isBoar ? [[-39,82],[-19,89],[3,94],[22,100],[39,96],[49,91]] :
      [[-22,66],[-9,74],[4,83],[17,92],[27,94],[38,89]]);
    for (let i=0;i<ridge.length-1;i++) {
      for (let k=0;k<4;k++) {
        const [x,y] = ridge[i].map((v,j)=>THREE.MathUtils.lerp(v,ridge[i+1][j],k/4));
        tuft(body,k%2 ? skin.shade : skin.armor,x,y+(k%2)*1.3,(k%2 ? -1 : 1)*(1+(k%3)*2),
          5.2+2*Math.sin(i),isBoar ? 5.6 : 4.4,2.75,2.77,.10*(k-2));
      }
    }
  }
  mammalTail(rig,skin,kind);
}

const reptileForms = {
  chameleon: {
    y:49, head:[40,62,0], hinge:[-4,-8,0], tail:[-48,54],
    trunk:[[-58,-1,.6,.8],[-44,1,15,15],[-29,5,24,20],[-9,5,29,23],[16,4,25,21],[33,6,21,18],[51,7,11,10]],
    skull:[[-16,-2,5,6],[-11,8,31,11],[-3,9,32,17],[10,6,22,23],[23,2,14,20],[37,-2,9,16],[47,-5,4,9],[51,-5,.3,.5]],
    jaw:[[-5,0,.3,.6],[1,-1,5,14],[14,-1,6,18],[35,-1,4,14],[49,0,2,8],[53,1,.2,.3]],
    legs:[[[26,47,15],[16,28,28],[34,4,35],7.9,5.6],[[-32,44,13],[-18,23,25],[-33,4,33],9,5.8]],
  },
  shark: {
    y:36, head:[46,37,0], hinge:[-4,-11,0], tail:[-74,36],
    trunk:[[-93,0,.4,.6],[-72,-1,13,13],[-49,0,21,22],[-20,1,25,31],[8,1,27,37],[33,1,25,39],[54,-1,14,26],[65,-1,5,14]],
    skull:[[-23,0,11,25],[-10,0,23,36],[8,1,22,39],[26,1,17,36],[39,-2,11,29],[49,-4,5,19],[51,-4,.2,1.3]],
    jaw:[[-10,-1,1,12],[0,-1,8,27],[19,-2,8,30],[39,-1,4,24],[49,1,2,13],[52,2,.3,.6]],
  },
  croc: {
    y:28, head:[51,32,0], hinge:[-9,-7,0], tail:[-62,27],
    trunk:[[-79,-3,.4,3],[-65,-2,11,21],[-46,0,18,28],[-19,1,19,34],[5,2,21,37],[30,3,18,33],[48,2,12,25],[58,2,9,21]],
    skull:[[-18,-1,10,19],[-9,3,14,24],[4,2,14,27],[16,-2,10,25],[31,-4,7,21],[47,-3,7,23],[57,-2,4,17],[59,-2,.6,2]],
    jaw:[[-4,-1,1,13],[3,-2,6,23],[16,-3,6,26],[34,-3,5,24],[54,-2,4,22],[63,0,3,14],[67,0,.4,.6]],
    legs:[[[23,25,24],[15,16,42],[36,3.9,48],9,5.8],[[-37,24,23],[-24,15,38],[-39,4,43],10,6.0]],
  },
  frog: {
    y:30, head:[22,33,0], hinge:[-12,-8,0],
    trunk:[[-53,-3,.4,.6],[-46,0,13,20],[-30,3,26,34],[-8,3,29,37],[14,4,26,37],[34,1,19,33],[45,-1,10,21]],
    skull:[[-18,-2,9,21],[-8,1,22,29],[8,2,22,38],[24,-1,16,37],[38,-4,10,32],[46,-5,5,23],[50,-5,.4,1]],
    jaw:[[-1,-2,1,17],[10,-3,8,32],[26,-3,7,37],[43,-2,4.7,32],[56,1,2.4,21],[60,1,.3,1.8]],
    legs:[[[25,24,28],[23,13,35],[36,4,38],7.4,5.9],[[-34,28,29],[-12,19,42],[-35,5,48],15,7.2]],
  },
  salamander: {
    y:18, head:[37,22,0], hinge:[-7,-5,0], tail:[-53,17],
    trunk:[[-63,-2,.3,2],[-48,-1,10,15],[-28,0,14,23],[-4,2,15,26],[18,2,14,25],[35,2,11,23],[48,2,7,15]],
    skull:[[-15,1,8,13],[-5,2,12,23],[10,0,12,26],[27,-3,8,24],[38,-3,6,17],[43,-3,.3,1]],
    jaw:[[-4,0,.8,11],[3,-1,5,21],[19,-3,4.5,24],[37,-2,3.5,21],[47,-1,2,12],[49,-1,.3,.7]],
    legs:[[[21,18,19],[14,11,32],[32,3.6,36],7,4.9],[[-37,18,16],[-26,10,28],[-42,3.6,32],7.6,5.1]],
  },
  armadillo: {
    y:32, head:[33,26,0], hinge:[-2,-5,0], tail:[-43,26],
    trunk:[[-57,-7,.4,1],[-48,-1,15,20],[-34,2,25,28],[-14,2,31,35],[9,2,29,36],[29,1,24,31],[44,-1,17,23],[52,-3,8,13]],
    skull:[[-12,0,7,10],[-3,3,13,14],[9,1,11,13],[22,-3,6.6,9],[34,-6,3.7,6],[36,-6,.3,.7]],
    jaw:[[-3,0,1,3],[3,-1,4,10],[18,-2,3.2,8],[30,-3,2.7,5],[34,-3,.3,.6]],
    legs:[[[26,27,21],[24,15,27],[31,3.8,29],9.5,5.4],[[-32,24,19],[-19,14,24],[-32,3.8,26],9.6,5.0]],
  },
};

function fin(parent, material, sections, normal) {
  const positions = [], uv = [], index = [];
  for (const [section,a] of sections.entries()) {
    const [leading, trailing, width] = a;
    for (let j=0;j<=10;j++) {
      const angle = j/10*tau;
      const t = .5-.5*Math.cos(angle), rise = Math.sin(angle)*width;
      const v = leading.map((from,axis)=>THREE.MathUtils.lerp(from,trailing[axis],t)+normal[axis]*rise);
      positions.push(...v);
      uv.push(t,section/(sections.length-1));
      const k = section*11+j;
      if (section < sections.length-1 && j<10) index.push(k,k+11,k+1,k+11,k+12,k+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  const normals = new THREE.Vector3();
  normal.forEach((a,i)=>normals.setComponent(i,a));
  const edge = new THREE.Vector3(...sections[0][1]).sub(new THREE.Vector3(...sections[0][0]));
  const span = new THREE.Vector3(...sections[1][0]).sub(new THREE.Vector3(...sections[0][0]));
  if (span.cross(edge).dot(normals)<0) {
    for(let i=0;i<index.length;i+=3) [index[i+1],index[i+2]]=[index[i+2],index[i+1]];
    geo.setIndex(index);
  }
  geo.computeVertexNormals();
  addColor(geo);
  return part(parent,geo,material,0,0,0,1,1,1);
}

function reptileTail(rig, skin, kind, x,y) {
  const root = rig.tail = group(rig.body,x,y,0);
  if (kind==="chameleon") {
    const tailTip = rig.tailTip = group(root,-36,-4,0);
    tendon(root,skin.surface,[[5,0,0,14,12],[-9,-3,0,11.7,10],[-23,-4,0,8.2],[-39,-4,0,6.6]],
      { sides:14, paint:t=>skin.paint(t*61-100,4,0,.32) });
    tendon(tailTip,skin.surface,[
      [3,0,0,6.7],[-15,-3,0,6.1],[-33,1,0,5],[-42,15,0,4.6],[-36,30,0,3.9],
      [-21,35,0,3.2],[-10,25,0,2],[-15,14,1,1.2],[-25,16,3,.35],
    ],{ sides:12, samples:4, paint:t=>skin.paint(t*72-143,19,0,.53) });
    return;
  }
  const lengths = { shark:[48,42,17,23], croc:[49,61,22,23], salamander:[43,48,15,18], armadillo:[24,29,12,9] };
  const [first,last,height,width] = lengths[kind];
  const tailTip = rig.tailTip = group(root,-first,-1,0);
  form(root,skin.surface,[[-first-7,-2,height*.47,width*.38],[-first*.58,-1,height*.54,width*.62],
    [-first*.27,0,height*.74,width*.79],[8,0,height*.91,width]],{ paint:skin.paint,sides:14 });
  form(tailTip,skin.surface,[[-last,1,.18,.2],[-last*.81,-.8,height*.14,width*.15],[-last*.41,-1,height*.33,width*.25],
    [-last*.07,-1,height*.49,width*.47],[6,0,height*.55,width*.48]],{ paint:skin.paint,sides:14 });
  if (kind==="croc" || kind==="armadillo") {
    for(let i=0;i<7;i++) {
      const base = i<4 ? root : tailTip;
      const distance = i<4 ? i*first*.245 : (i-4)*last*.29;
      for(const side of sides) plate(base,skin.armor,-distance,height*(.91-i*.108),side*width*(.31-i*.034),
        4.4+(kind==="croc" ? 3.3 : 0),2.0,Math.max(1.6,5.8-i*.50),.10,side*.23);
    }
  }
  if (kind==="shark") {
    const tip = -last+4;
    fin(tailTip,skin.armor,[
      [[tip+16,0,0],[tip-12,-1,0],5.2],[[tip-2,18,0],[tip-21,7,0],3.0],
      [[tip-28,35,0],[tip-36,31,0],1.0],[[tip-44,46,0],[tip-44.7,45,0],.12],
    ],[0,0,1]);
    fin(tailTip,skin.shade,[
      [[tip+13,0,0],[tip-7,0,0],4.8],[[tip+1,-13,0],[tip-15,-9,0],2.4],
      [[tip-23,-25,0],[tip-27,-23,0],.15],
    ],[0,0,-1]);
  }
}

function band(parent, material, x,y,rise,width, length, scutes = false) {
  const position = [], uv = [], colors = [], index = [];
  // Each band laps the previous one. The edge tucks into the hide below the flanks.
  const lip = [[-1,.90],[-.61,.985],[.15,1.045],[.82,1.012],[1,.90]];
  for (const [row,[forward,scale]] of lip.entries()) {
    for (let j=0;j<=22;j++) {
      const angle = -.31+(Math.PI+.62)*j/22;
      const seam = Math.abs(Math.cos(angle*(scutes ? 7.4 : 4)+.081*x));
      const edge = (1-.025*seam**11+.019*Math.cos(angle*6+x*.13))*scale;
      position.push(x+forward*length+.81*Math.cos(angle*4)+.32*seam,y+Math.sin(angle)*rise*edge,Math.cos(angle)*width*edge);
      uv.push((forward+1)*.5,j/22);
      const tint = (scutes ? .81 : .88) + .15*(1-seam**9) + .08*Math.sin(j*.36+x*.4) + (row===3 ? .05 : -.025);
      colors.push(tint,tint,tint);
      const k = row*23+j;
      if (row<lip.length-1 && j<22) index.push(k,k+23,k+1,k+23,k+24,k+1);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
  mesh.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  mesh.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  return part(parent,mesh,material,0,0,0,1,1,1);
}

function bandedShell(rig, skin) {
  const sections = [
    [-44,34,22,24,8],[-34,34,28,30,7.3],[-23,34,32,34,7.2],[-12,34,34,37,7.1],
    [-1,34,34,38,7.2],[10,33,33,38,7],[21,33,31,36,7.5],[32,32,27,33,7.7],[42,30,21,26,7.5],
  ];
  for (const [i,section] of sections.entries()) band(rig.body,i%3===1 ? skin.base : skin.armor,...section,true);
  const roll = rig.roll = group(rig.root,0,39,0);
  roll.visible = false;
  form(roll,skin.shade,[[-39,0,.2,1],[-31,0,23,20],[-20,0,32,28],[0,0,38,33],[19,0,33,29],[31,0,24,21],[39,0,.2,1]],{ sides:22 });
  for (let i=-4;i<=4;i++) {
    const radius = Math.sqrt(1-(i*.207)**2);
    const mat = i%3 ? skin.armor : skin.base;
    band(roll,mat,i*8.7,0,39*radius,34*radius,6.05,true);
    band(roll,mat,i*8.7,0,39*radius,34*radius,6.05,true).rotateX(Math.PI);
  }
}

function sharkDetails(rig, skin) {
  const dorsal = [[[-3,57,0],[-57,53,0],6.8],[[-13,77,0],[-52,69,0],4.5],
    [[-27,96,0],[-47,83,0],2],[[-48,113,0],[-49,112,0],.16]];
  fin(rig.body,skin.armor,dorsal,[0,0,1]);
  fin(rig.body,skin.armor,[[[-62,46,0],[-84,43,0],4],[[-74,57,0],[-87,50,0],2],
    [[-89,63,0],[-90,62,0],.2]],[0,0,1]);
  for (const side of sides) {
    fin(rig.body,skin.shade,[[[9,30,side*31],[-35,28,side*25],5.0],
      [[-7,21,side*49],[-43,22,side*43],3.6],[[-31,12,side*66],[-53,16,side*57],1.5],
      [[-57,10,side*78],[-58,10,side*78.3],.12]],[0,side,0]);
    for(let i=0;i<5;i++) {
      const x = 33-i*5.5;
      const edge = 36-i*.39;
      tendon(rig.body,skin.shade,[[x,54,side*(edge-7),.58],[x-3.8,47,side*(edge+.25),1.27],
        [x-4,35,side*(edge+1.5),1.45],[x+.7,27,side*(edge-.55),.45]],narrow);
    }
    // The wedge is for separating sand. The eyes sit above and behind the cutting lip.
    plate(rig.head,skin.armor,16,9,side*34,14,3.2,4.1,.01,side*.48);
  }
}

function reptile(rig, skin, kind) {
  const { body } = rig;
  const f = reptileForms[kind];
  const shark = kind==="shark", croc = kind==="croc", frog = kind==="frog";
  const sal = kind==="salamander", cham = kind==="chameleon", arm = kind==="armadillo";
  form(group(body,0,f.y,0),skin.surface,f.trunk,{ paint:skin.paint,samples:4,squareness:croc ? .74 : .91 });
  const head = rig.head = group(body,...f.head);
  form(head,skin.surface,f.skull,{ paint:skin.paint,samples:4,squareness:croc ? .67 : frog ? .76 : .93 });
  const lower = rig.jaw = jaw(head,frog ? skin.muzzle : skin.base,f.hinge,f.jaw);
  if (f.tail) reptileTail(rig,skin,kind,...f.tail);
  for (const side of sides) {
    if (f.legs) f.legs.forEach(([root,knee,foot,w,paw],row)=>{
      const mirror = ([x,y,z])=>[x,y,z*side];
      buildLeg(rig,skin.base,mirror(root),mirror(knee),mirror(foot),w,paw,side,row,frog || sal || cham ? "web" : "claw");
    });
    if (cham) {
      const turret = group(head,9,10,side*17);
      ellipsoid(turret,skin.armor,0,0,side*2,11,10,8);
      eye(turret,3.1,0,side*8.6,side,3.8,{lid:skin.base,forward:.81,socket:skin.armor,slit:.24});
      rig.turrets.push(turret);
      for(let i=0;i<7;i++) {
        plate(body,i%3 ? skin.armor : skin.pale,27-i*10.8,f.y+14+Math.sin(i*.65)*5,side*(17.8+i*.27),
          7,2.2,3.2,-.28+i*.05,side*.66);
      }
    } else {
      if (frog) {
        ellipsoid(head,skin.base,4,13,side*26,14,14,13);
        plate(head,skin.armor,9,18.5,side*29,11,4.7,7,-.28,side*.33);
      }
      const position = shark ? [25,5,33.7,3.05] : croc ? [6,11,22,3.8] :
        frog ? [13,13.5,32.5,6.2] : sal ? [18,3.0,23.2,2.8] : [8,3.2,12.3,2.65];
      const [x,y,z,size] = position;
      eye(head,x,y,side*z,side,size,{ forward:frog ? .69 : .67, lid:frog ? skin.armor : skin.shade, slit:frog ? .42 : .21 });
    }
    if (croc || shark) {
      for(let i=0;i<(croc ? 10 : 8);i++) {
        const x = 14 + i*(croc ? 4.0 : 4.2);
        const width = side * (shark ? 32-i*1.48 : 23.0-Math.max(0,i-2)*.16 - Math.max(0,i-8)*1.55);
        const upper = (shark ? -9.1 : -7.4) + Math.max(0,i-7)*.70;
        tooth(head,x,upper,width*.95,(croc ? 4.5 : 3.2)+(i%3)*1.06,1.34+(i%3)*.26,-1,side*.19);
        tooth(lower,x-f.hinge[0]+1.7,1.9,width*.89,2.7+(i%3)*.81,1.13,1,side*.22);
      }
      if (croc) {
        plate(head,skin.armor,6,12.2,side*19.6,11,4.6,8,-.13,side*.43);
        ellipsoid(head,keratin,53,1.9,side*7.5,3.9,1.27,3.06,lens).rotation.z=-.20;
        for(let i=0;i<8;i++) {
          const x=32-i*12;
          const fullness = Math.sin((i+1)*.295);
          for(let row=0; row<3;row++) {
            plate(body,row===0 ? skin.armor : skin.base,x+(row%2)*2.5,43+5*fullness-row*4.13,
              side*(5+row*(8.2+fullness*1.7)),8.4+row*1.6,3.8+(row===0 ? 3.2 : 0),5.45,
              -.048+Math.sin(i*.52)*.054,side*row*.44);
          }
        }
      }
    }
    if (sal) {
      for(let g=0;g<3;g++) {
        const x=-6-g*3.3, height=5+g*3;
        tendon(head,skin.armor,[[x,-.1,side*19,3.3],[x-8,height*.48,side*26,2.8],
          [x-15,height,side*(31+g*2),1.45],[x-20,height+4,side*(33+g*2),.14]],narrow);
        for(let barb=0;barb<3;barb++) {
          tendon(head,skin.pale,[[x-9-barb*2,height*.49+barb*1.45,side*(27+g+barb),1.3],
            [x-13-barb*1.8,height+barb*1.3,side*(30+g+barb),.5],
            [x-16-barb*1.5,height+3.1+barb*1.8,side*(32+g+barb),.07]],narrow);
        }
      }
      for(let i=0;i<6;i++) {
        const x=17-i*10.8;
        plate(body,i%3===0 ? hot : skin.pale,x,22+Math.sin(i*1.33)*2.0,side*(24.7 - .30*i*i),4,1.25,1.75,-.30,side*.8);
      }
    }
    if (frog) {
      for(let i=0;i<11;i++) {
        const x=23-i*5.7;
        const y=51+5.2*Math.sin(i*.51) -(i===10 ? 4 : 0);
        const z=24.7+Math.sin(i*2.83)*5.3-i*.46;
        ellipsoid(body,i%3 ? skin.base : skin.armor,x,y,side*z,2.4+(i%4)*.72,1.7+(i%3)*.48,2.8,lens);
      }
      ellipsoid(head,skin.shade,45,.15,side*9.3,2,1.26,1.8,lens);
    }
    if (arm) {
      ear(head,skin,-7,6,side*9.6,side,12.5,4.8,true,1.94);
      for(let i=0;i<3;i++) plate(head,skin.armor,5+i*7,12-i*2.4,side*3,5.5,2.4,4,-.33,side*.24);
    }
  }
  if (shark) sharkDetails(rig,skin);
  if (arm) bandedShell(rig,skin);
  if (cham) {
    for(let i=0;i<13;i++) {
      const x = 37-i*6.7;
      const y = 75+9*Math.sin(i*.246) - Math.max(0,i-7)*3.0;
      tuft(body,i%4 ? skin.armor : skin.pale,x,y,0,4.9,4.3+1.3*Math.sin(i),2.5,2.58);
    }
    const tongue = rig.tongue = group(head,27,-5,0);
    tendon(tongue,mucosa,[[0,0,0,3.8],[22,-.5,0,3.33],[52,-1,0,2.5],[82,.5,0,3.22],
      [92,1.04,0,4.7,6],[98,.3,0,1,.5]],{ sides:10 });
    tongue.visible=false;
  }
  if (frog || sal) {
    rig.sac = ellipsoid(head,frog ? skin.pale : skin.armor,frog ? 15 : 6,frog ? -9.7 : -6.2,0,
      frog ? 25.7 : 14,frog ? 7.1 : 3.1,frog ? 28.5 : 14.1);
    rig.sacRest = rig.sac.scale.clone();
  }
}

function pincer(rig, skin, side, kind) {
  const shield = kind==="crab" && side===-1, scorpion = kind==="scorpion";
  const arm = group(rig.body,16,24,side*(scorpion ? 15 : 28));
  tendon(arm,skin.base,[[0,0,0,8],[5,-3,side*12,8.2],[15,-1,side*22,6.6],[26,1,side*20,7.2]],{ sides:10 });
  const claws = group(arm,24,1,side*19);
  const width = shield ? 21 : scorpion ? 15 : 11, height = shield ? 26 : scorpion ? 11.5 : 9.5;
  const length = shield ? 41 : scorpion ? 33 : 27;
  form(claws,skin.surface,[[-12,0,.8,4],[-7,0,height*.43,width*.69],[7,1,height*.87,width],
    [length*.50,2,height,width*.91],[length*.84,0,height*.64,width*.67],[length,-1,height*.2,width*.39]],
  { paint:skin.paint,squareness:shield ? .68 : .89,sides:20 });
  const grip = shield ? 14 : 13;
  tendon(claws,skin.armor,[[length*.57,3,side*width*.52,grip*.77,grip*.95],
    [length+4,3,side*(width*.66+2),grip*.58],[length+15,1,side*(width*.62),grip*.35],
    [length+24,-.5,side*width*.18,.18]],{ sides:10 });
  const pinch = group(claws,length*.48,-1,-side*width*.52);
  tendon(pinch,skin.base,[[0,0,0,grip*.68],[length*.46,-2,-side*6,grip*.59],
    [length*.87,-3,-side*6,grip*.35],[length*1.13,-3,side*3,.12]],{ sides:10 });
  for(let i=0;i<4;i++) {
    const x = length*.59+i*5;
    plate(claws,skin.pale,x,2.1,side*(width*.53-1),3.7-i*.4,1.8,2.25,-.37,side*.67);
    plate(pinch,skin.pale,9+i*4.6,-1.7,-side*2.45,3.8-i*.42,1.6,2.2,.36,-side*.75);
  }
  if(shield) {
    for(let i=0;i<6;i++) {
      const z=side*(width*.55 + 2.6*Math.sin(i*1.03));
      plate(claws,i<2 ? skin.pale : skin.armor,i*5.4-2,height*.74+2.3*Math.sin(i*.57),z,8.2,4.3,5.4,.12,side*.45);
    }
    claws.rotation.x = side*.33;
  }
  rig.pincers.push({arm,pinch,side,shield});
}

function insectLeg(rig, skin, side, row, kind, bodyWidth) {
  const beetle = kind==="beetle", crab = kind==="crab";
  const x = beetle ? 22-row*26 : 17-row*15;
  const z = bodyWidth*(.58 + (row%3)*.045);
  const reach = (crab ? 47 : 37) - row*1.45;
  const spread = (beetle ? 21 : 25) - row*(beetle ? 22 : 16.7);
  const y = beetle ? 28 : crab ? 24 : 21;
  const w = (beetle ? 9.1 : crab ? 7.1 : 6.3) - row*.45;
  buildLeg(rig,skin.armor,[x,y,side*z],[x+spread*.66,y+5+(row%2)*2,side*(z+reach*.62)],
    [x+spread,1.15,side*(z+reach)],w,1,side,row,"arthropod");
}

function arthropod(rig, skin, kind) {
  const { body } = rig;
  const scorpion = kind==="scorpion", crab = kind==="crab";
  const beetle = kind==="beetle";
  const y = crab ? 32 : scorpion ? 27 : 34;
  const width = crab ? 43 : scorpion ? 28 : 34;
  form(group(body,0,y,0),skin.surface,
    [[-62,-1,.5,.7],[-54,-1,12,width*.59],[-36,1,20,width*.89],[-13,4,22,width],
     [7,2,19,width*.96],[25,0,15,width*.82],[40,-3,8,width*.51],[45,-4,.5,4]],
    { paint:skin.paint,sides:25,samples:4,squareness:crab ? .69 : .84 });
  const head = rig.head = group(body,crab ? 28 : 38,y-3,0);
  form(head,skin.shade,[[-12,0,5,9],[-5,0,9,16],[6,0,7.5,16],[14,-2,5,10],[18,-2,.3,3]],
    { sides:14,samples:2,squareness:.75 });
  for(const side of sides) {
    for(let row=0;row<(beetle ? 3 : 4);row++) insectLeg(rig,skin,side,row,kind,width);
    if (crab) {
      const stalk = group(head,4,1,side*12.2);
      tendon(stalk,skin.armor,[[0,0,0,4.6],[6,7,side*5.9,3.15],[9,14,side*6.7,2.5]],{ sides:8 });
      ellipsoid(stalk,skin.shade,9,14.4,side*7.5,4.2,4.4,4.7,lens);
      eye(stalk,11.4,15.0,side*8.7,side,2.2,{forward:1.8,slit:.45});
      rig.turrets.push(stalk);
      tendon(head,skin.pale,[[1,-8,side*7,3.0],[12,-5,side*10,2.55],[16,-2,side*6,.18]],narrow);
      for(let i=0;i<6;i++) {
        plate(body,i%3 ? skin.armor : skin.pale,20-i*10,y+14+(i%2)*2.7,side*(width*.8 + Math.sin(i*.6)*6),
          8.4,3.7,6,-.16,side*.64);
      }
    } else if (scorpion) {
      ellipsoid(head,pupil,1,8.4,side*3.9,2.85,2.1,2.6,lens);
      for(let i=0;i<3;i++) ellipsoid(head,pupil,9-i*2.8,5-i*.75,side*(10.5+i*1.5),1.5-i*.14,1.5-i*.1,1.32,lens);
      tendon(head,skin.base,[[4,-4,side*7,3.8],[19,-3,side*7,3.2],[20,-4,side*3,.19]],narrow);
    } else {
      ellipsoid(head,pupil,9,3,side*13.5,5.1,4.4,4.0,lens);
      tendon(head,skin.base,[[5,-1,side*9,4.0],[17,-4,side*13,3.9],[22,-6,side*5,.2]],narrow);
      const carapace = group(body,-20,y+4,side*16.9);
      carapace.rotation.y = side*.052;
      form(carapace,skin.surface,[[-43,-1,.2,1],[-37,1,10,12],[-24,4,17,16],[-5,4,20,17.9],
        [12,4,19,17.5],[21,1,12,14],[28,0,.9,6]],{ sides:20,squareness:.84,paint:skin.paint });
      for(let i=0;i<6;i++) {
        plate(carapace,i%2 ? skin.base : skin.armor,13-i*7,15.0-i*.47,side*(12.3+i*.2),7.2,1.8,2.5,.11,side*.5);
      }
      tendon(head,skin.pale,[[6,4,side*11,1.4],[14,6,side*19,1.15],[15,7,side*25,2.0]],narrow);
    }
  }
  if (beetle) {
    form(group(body,19,y+4,0),skin.armor,[[-16,0,8,26],[-8,0,17,34],[7,2,18,30],
      [22,-1,11,19],[28,-3,4,10]],{ sides:20,squareness:.66 });
    tendon(head,skin.armor,[[-4,6,0,14,13],[11,7,0,13,11],[28,8,0,9.1,8.4],
      [42,13,0,6.4,6.9],[55,23,0,4.7,5.6]],{ sides:14,samples:4 });
    const husk = new THREE.Color(0x6f4130), glow = new THREE.Color(0xffb961), tint = new THREE.Color();
    for(const side of sides) {
      tendon(head,hornHeat,[[38,11,0,3.6,3.1],[50,17,side*3.3,4.8,4.3],
        [60,27,side*7.9,3,2.6],[64,30,side*10.8,.18]],{ sides:10, samples:3,
        paint:t=>tint.copy(husk).lerp(glow,t) });
    }
    return;
  }
  for(const side of sides) pincer(rig,skin,side,kind);
  if (!scorpion) return;
  for(let i=0;i<6;i++) {
    const x=20-i*13;
    const fullness=Math.sin((i*.125+.24)*Math.PI);
    band(body,i%3 ? skin.armor : skin.base,x,31,17+fullness*7,17+fullness*12,7.9);
  }
  let pivot = group(body,-48,30,0);
  const tail = [[-20,8,12.1],[-15,20,10.5],[-2,22,9.3],[11,18,8.3],[16,11,7.3]];
  for(const [dx,dy,r] of tail) {
    tendon(pivot,skin.armor,[[3,-1,0,r*.66],[dx*.17,dy*.21,0,r],[dx*.64,dy*.65,0,r*.88],[dx,dy,0,r*.62]],
      { sides:12,samples:3 });
    ellipsoid(pivot,skin.shade,dx,dy,0,r*.66,r*.61,r*.76,lens);
    rig.spine.push(pivot);
    pivot=group(pivot,dx,dy,0);
  }
  const sting = rig.sting = pivot;
  tendon(sting,poison,[[0,0,0,6.1],[8,5,0,9.2],[16,1,0,6.7],[24,-9,0,3.8],[25,-21,0,.21]],
    { sides:12,samples:4 });
  for(const side of sides) plate(sting,skin.pale,8,6,side*5.9,6,2.2,3.1,-.21,side*.52);
}

const plume = sculpt([[-1,0,.02,.12],[-.78,.02,.19,.52],[-.24,.10,.22,.98],[.26,.07,.19,.93],[.67,-.11,.14,.67],[1,-.23,.03,.10]],
  { sides:6,samples:1,squareness:.86,relief:.016 });
const featherDown = new THREE.Vector3(0,1,0);
function feather(parent, material, start, end, width, bank = 0) {
  const from = new THREE.Vector3(...start), to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const center=from.lerp(to,.5);
  const mesh=part(parent,plume,material,center.x,center.y,center.z,direction.length()*.5,width*.36,width);
  direction.normalize();
  const across = new THREE.Vector3().crossVectors(direction,featherDown).normalize();
  const down = new THREE.Vector3().crossVectors(across,direction).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(direction,down,across));
  mesh.rotateX(bank);
  return mesh;
}

function owlWing(rig, skin, side) {
  const wing = group(rig.body,13,61,side*21);
  const elbow = group(wing,0,4,side*52);
  const wrist = group(elbow,12,-2,side*45);
  tendon(wing,skin.surface,[[0,0,0,15.7,13],[0,3,side*21,14,11],[0,4,side*53,8.8,8.5]],
    { sides:12,paint:t=>skin.paint(5-t*34,22,0,.57) });
  ellipsoid(elbow,skin.base,0,0,0,9.5,8.5,10.2,lens);
  ellipsoid(wrist,skin.base,0,-.3,0,5.8,5.5,6.3,detail);
  tendon(elbow,skin.base,[[0,0,-side*2,9.3,10],[4,0,side*22,8.1,8],[12,-2,side*46,5.25,5.65]],{ sides:10 });
  tendon(wrist,skin.base,[[0,0,0,5.4],[1,-3,side*19,4.6],[-5,-6,side*31,2.6],[-13,-8,side*41,.18]],{ sides:9 });
  for(let i=0;i<7;i++) {
    const s=i/6;
    feather(wing,i%3===0 ? skin.armor : skin.base,[-2,2,side*(4+s*45)],[-54+s*8,-4-s*3,side*(13+s*47)],9.1);
    feather(elbow,i%3===2 ? skin.pale : skin.armor,[s*10,1,side*(2+s*40)],[-50+s*6,-14,side*(13+s*39)],8.9);
    feather(wrist,i%4===0 ? skin.armor : skin.shade,[4-s*9,-1-s*4,side*(1+s*33)],
      [-64+s*29,-12-s*3,side*(12+s*61)],8.7-s*1.5,-side*.048);
    if(i%2===0) {
      feather(wing,skin.pale,[1,4,side*(3+s*40)],[-30+s*8,2,side*(13+s*40)],6.9);
      feather(elbow,skin.base,[3+s*8,3,side*(1+s*30)],[-24+s*6,-2,side*(12+s*32)],7.1);
      feather(wrist,skin.base,[2-s*7,0,side*(s*25)],[-32+s*9,-6,side*(10+s*41)],6.0);
    }
    if(i<5) {
      feather(wing,skin.base,[10,4,side*(i*9)],[-19,6,side*(10+i*9)],8.3);
      feather(elbow,skin.armor,[9+i*1.4,4,side*(i*8.9)],[-12+i*2.6,3,side*(10+i*8.7)],7.1);
    }
  }
  rig.wings.push({wing,elbow,wrist,side});
}

function owl(rig, skin) {
  const {body} = rig;
  form(group(body,0,50,0),skin.surface,[[-61,-7,.6,1],[-45,-5,13,18],[-25,0,23,24],
    [-5,2,31,31],[15,6,31,31],[31,10,25,25],[47,12,15,17]],{ paint:skin.paint });
  const head=rig.head=group(body,36,80,0), tail=rig.tail=group(body,-44,44,0);
  form(head,skin.surface,[[-21,0,5,9],[-13,3,19,22],[0,3,25,28],[12,2,24,26],[21,0,13,18],[23,0,.5,1]],
    { paint:skin.paint,squareness:.85,samples:4 });
  tendon(head,keratin,[[18,-1,0,6.5,7.5],[25,-2,0,6.0,6.0],[29,-6,0,3.7,3.8],[25,-14,0,.2,.18]],
    { sides:10,samples:3 });
  for(const side of sides) {
    const shield = ellipsoid(head,skin.armor,14.5,1.7,side*10.9,8.6,20.6,16.4);
    shield.rotation.x = side*.15;
    ellipsoid(head,skin.pale,17,2.1,side*10.4,6.4,18.6,14.6).rotation.y = -side*.18;
    eye(head,21.2,6.3,side*12.3,side,6.45,{forward:2.4,lid:skin.armor,slit:.44});
    for(let i=0;i<7;i++) {
      const a=i/6*Math.PI*1.04-.14;
      feather(head,i%3 ? skin.base : skin.armor,[17,5+Math.cos(a)*12.6,side*(8+Math.sin(a)*11)],
        [14.6,3.7+Math.cos(a)*20.2,side*(10+Math.sin(a)*16.7)],3.3,side*.78);
    }
    feather(head,skin.shade,[3,19,side*15],[-10,26.4,side*25.0],5.6,.4*side);
    feather(head,skin.base,[5,18,side*15],[-4,26.7,side*25],3.6,.30*side);
    for(let i=0;i<4;i++) feather(tail,i%2 ? skin.base : skin.armor,[5,.3,side*(2+i*1.9)],
      [-58+i*4.6,-5-i*.7,side*(5+i*8.1)],8.5);
    for(let i=0;i<5;i++) {
      const x=21-i*6.9;
      feather(body,i%2 ? skin.base : skin.pale,[x,59,side*22],[x-24,44+i*2,side*24],5.7,-side*1.3);
    }
    const leg=buildLeg(rig,skin.armor,[3,34,side*15],[-7,16,side*16],[1,4.5,side*18],8.6,6.8,side,0,"talon");
    tendon(leg.paw,keratin,[[0,-.5,side*2,2.6],[-7,-2,side*4,1.9],[-10,-4,side*4.2,.13]],narrow);
    owlWing(rig,skin,side);
  }
}

const templates = new Map();

function instantiate(template,parent) {
  const root = template.rig.root.clone();
  const counterparts = new Map();
  const bind = (source, clone) => {
    counterparts.set(source,clone);
    source.children.forEach((child,i)=>bind(child,clone.children[i]));
  };
  bind(template.rig.root,root);
  const remap = value => {
    if (value?.isObject3D) return counterparts.get(value);
    if (Array.isArray(value)) return value.map(remap);
    if (value?.constructor === Object) return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,remap(item)]));
    return value;
  };
  parent.add(root);
  return remap(template.rig);
}

export function buildFauna(parent, kind) {
  if (!templates.has(kind)) {
    const root = new THREE.Group(), skin = faunaSkin(kind);
    const rig = { root, body:group(root), legs:[], pincers:[], turrets:[], spine:[], wings:[], ears:[] };
    if (forms[kind]) mammal(rig,skin,kind);
    else if (reptileForms[kind]) reptile(rig,skin,kind);
    else if (kind==="owl") owl(rig,skin);
    else arthropod(rig,skin,kind);
    mergeFaunaParts(root,new Set([rig.sac]));
    templates.set(kind,{rig,skin});
  }
  const template=templates.get(kind), rig=instantiate(template,parent);
  const skin=kind==="chameleon" ? faunaSkin(kind) : template.skin;
  if (kind==="chameleon") {
    const materials=new Map(Object.keys(skin).map(key=>[template.skin[key],skin[key]]));
    rig.root.traverse(node=>{
      if(materials.has(node.material)) node.material=materials.get(node.material);
    });
  }
  rig.pose = faunaPose(rig,skin,kind);
  return rig;
}
