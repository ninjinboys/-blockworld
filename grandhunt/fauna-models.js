import * as THREE from "three";
import { group, part, loft, swept, detailedSurface } from "./models.js";

const oval = new THREE.SphereGeometry(1, 16, 12);
const ivory = new THREE.MeshStandardMaterial({ color: 0xc6b99b, roughness: .65 });
const dark = new THREE.MeshStandardMaterial({ color: 0x211916, roughness: .68 });
const mouth = new THREE.MeshStandardMaterial({ color: 0x503034, roughness: .46 });
const amber = new THREE.MeshStandardMaterial({ color: 0xd7a54a, emissive: 0xbd7a32, emissiveIntensity: .15, roughness: .32 });
const blue = new THREE.MeshStandardMaterial({ color: 0x89ced4, emissive: 0x409caa, emissiveIntensity: .12, roughness: .33 });
const fire = new THREE.MeshStandardMaterial({ color: 0x772e18, emissive: 0xfe5f22, emissiveIntensity: .35, roughness: .73 });
const twoPi = Math.PI * 2;
const moss = new THREE.Color(0x3c4931);
const mossShadow = new THREE.Color(0x506246);
const furSpecies = new Set(["boar", "wolf", "bear", "hyena", "sabertooth", "owl"]);
const palette = {
  boar: [0x654b36, 0x2d2925, 0x92795a, 0x39322a],
  wolf: [0x625c4d, 0x312931, 0xb1a38a, 0x443d45],
  bear: [0x3d2d24, 0x252826, 0x826b53, 0x544034],
  chameleon: [0x61714a, 0x42453e, 0x9a9161, 0x596647],
  scorpion: [0x77503d, 0x3f2c29, 0xaa8059, 0x906349],
  shark: [0x987252, 0x574943, 0xc6a984, 0x785b48],
  armadillo: [0x736752, 0x3d3c3a, 0x9e8667, 0x777074],
  hyena: [0x94795b, 0x39312e, 0xbda78a, 0x544038],
  croc: [0x4c6259, 0x282e2c, 0x9b9e72, 0x495648],
  crab: [0x654940, 0x473933, 0xb89a7b, 0x875c50],
  frog: [0x697247, 0x425b49, 0x9aab76, 0x776949],
  salamander: [0x403636, 0x2c292b, 0x81563f, 0x5c4237],
  beetle: [0x453234, 0x25242a, 0x8a6447, 0x724037],
  sabertooth: [0xa2aab1, 0x535b68, 0xdfddd2, 0x818b96],
  owl: [0x656474, 0x403e50, 0xb5b4b3, 0x777886],
};

function ball(parent, material, x, y, z, width, height, depth) {
  return part(parent, oval, material, x, y, z, width, height, depth);
}
function shell(parent, material, profile, power = .87) {
  return part(parent, loft(profile, 20, power), material, 0, 0, 0, 1, 1, 1);
}
function limb(parent, material, path, radii) {
  return swept(parent, material, path, radii, 10);
}

// A sharp outer ridge and rounded root make each plate read as grown tissue.
const plateMesh = loft([[-1,0,.015,.012],[-.62,.02,.28,.41],[-.02,.05,.52,.77],[.62,0,.29,.66],[1,0,.02,.05]], 10, .66);
function plate(parent, material, x, y, z, length, rise, width, tilt = 0) {
  const mesh = part(parent, plateMesh, material, x, y, z, length, rise, width);
  mesh.rotation.z = tilt;
  return mesh;
}

let furMap;
function furTexture() {
  if (furMap) return furMap;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#bab1a4";
  ctx.fillRect(0,0,256,256);
  let seed = 39917;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 10000; i++) {
    const x = random() * 256, y = random() * 256;
    const shade = Math.floor(70 + random() * 170);
    const length = 2 + random() * 12;
    ctx.strokeStyle = "rgba(" + [shade,shade,shade,.31].join(",") + ")";
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+length*.6,y+1,x+length,y+2 + Math.sin(y*.05)*2);
    ctx.stroke();
  }
  furMap = new THREE.CanvasTexture(canvas);
  furMap.wrapS = furMap.wrapT = THREE.RepeatWrapping;
  furMap.colorSpace = THREE.SRGBColorSpace;
  return furMap;
}

function finishes(kind, details) {
  const fur = furSpecies.has(kind);
  const maps = details.hide;
  const darkMaps = details["ember-scales"];
  const [base, shade, pale, armor] = palette[kind];
  const gloss = ["frog", "salamander"].includes(kind);
  const surface = (color, relief) => fur
    ? new THREE.MeshStandardMaterial({ color, map: furTexture(), roughness: .94 })
    : detailedSurface(color, maps, null, gloss ? .48 : .83, relief);
  return { base: surface(base,.61), shade: surface(shade,.49), pale: surface(pale,.31),
    armor: detailedSurface(armor, fur ? {} : darkMaps, fur ? furTexture() : null, .71, .49, !fur) };
}

function eye(parent, x, y, z, size, color = amber, exposed = false) {
  const side = Math.sign(z);
  ball(parent, dark, x, y, z, size*1.25, size*.86, size*.66);
  ball(parent, color, x+.8, y+.1, z+side*size*.49, size*(exposed ? .83 : .66), size*.61, size*.38);
  ball(parent, dark, x+1.4, y, z+side*size*.83, size*.21, size*.48, size*.10);
}

const mammals = {
  boar: { y: 57, head: [40, 64, 0], legs: [[33,51,21],[-36,49,22]], stride: .54,
    trunk: [[-67,0,2,3],[-51,0,22,25],[-27,3,29,32],[1,5,33,34],[29,7,37,35],[49,5,25,26],[61,4,5,7]],
    skull: [[-15,0,12,18],[-5,6,25,26],[13,2,20,25],[28,-5,13,21],[45,-8,10,19],[49,-8,6,15]], tail: 30 },
  wolf: { y: 49, head: [33, 64, 0], legs: [[26,44,14],[-35,43,15]], stride: .66,
    trunk: [[-59,0,2,2],[-42,1,17,20],[-22,1,17,17],[2,0,22,20],[25,5,25,23],[44,9,14,16],[49,9,3,4]],
    skull: [[-14,0,11,13],[-7,2,15,16],[6,1,13,14],[17,-3,8,10],[31,-4,6,8],[34,-4,2,5]], tail: 51 },
  bear: { y: 67, head: [49, 82, 0], legs: [[37,61,28],[-39,51,25]], stride: .47,
    trunk: [[-70,0,2,3],[-56,0,25,29],[-32,0,32,35],[-5,4,34,37],[27,12,44,42],[52,10,35,32],[66,7,13,19]],
    skull: [[-18,0,14,22],[-8,3,24,25],[8,4,24,24],[24,-2,15,18],[36,-5,12,15],[40,-5,5,12]], tail: 15 },
  hyena: { y: 53, head: [34, 66, 0], legs: [[25,50,16],[-33,39,13]], stride: .65,
    trunk: [[-55,-10,2,2],[-43,-9,15,15],[-21,-8,14,16],[1,1,23,21],[24,7,30,26],[39,10,19,20],[49,10,3,6]],
    skull: [[-14,0,11,15],[-5,3,19,19],[8,1,17,18],[23,-3,10,13],[32,-4,8,12],[35,-4,3,7]], tail: 34 },
  sabertooth: { y: 59, head: [44, 69, 0], legs: [[35,52,20],[-40,53,22]], stride: .67,
    trunk: [[-68,0,2,2],[-51,1,23,27],[-28,2,23,25],[0,0,24,23],[27,4,33,30],[49,5,24,25],[60,5,4,8]],
    skull: [[-17,0,11,16],[-8,4,22,22],[8,4,21,22],[21,-1,13,18],[34,-4,11,15],[39,-4,4,11]], tail: 37 },
};

function groundLeg(parent, material, x, y, z, width, fore, foot = "claw") {
  const root = group(parent, x, y, z);
  const jx = y * (fore ? -.12 : .22);
  const jh = y*.54;
  const knee = group(root,jx,-jh,0);
  limb(root, material, [[-3,5,0],[0,-10,0],[jx*.7,-jh*.74,0],[jx,-jh,0]], [width*.9,width,width*.75,width*.47]);
  const lower = y-jh-5;
  const toe = fore ? y*.12 : -y*.14;
  limb(knee, material, [[0,2,0],[toe*.45,-lower*.56,0],[toe,-lower,0]], [width*.56,width*.48,width*.38]);
  const paw = group(knee, toe,-lower,0);
  ball(paw, material, width*.22,-1,0,width*.87,4.4,width*.65);
  for (const digit of [-1,0,1]) {
    const dz = digit*width*.41;
    if (foot === "hoof" && digit === 0) continue;
    limb(paw, foot === "hoof" ? dark : foot === "web" ? material : ivory,
      [[width*.46,0,dz*.75],[width*.95,-1,dz],[width*1.19,-4,dz*1.15]],
      [foot === "hoof" ? 4.6 : 2.6, foot === "hoof" ? 3.7 : 1.8, foot === "hoof" ? 2.8 : .12]);
  }
  return { root, knee };
}

function jaw(parent, material, length, width, y = -9) {
  const hinge = group(parent, 1, y, 0);
  shell(hinge, material, [[-7,0,2,width*.43],[2,-1,6,width],[length*.64,-4,5,width*.72],[length,-4,3,width*.51],[length+3,-3,.5,1]]);
  ball(hinge,mouth,length*.46,0,0,length*.56,2,width*.82);
  return hinge;
}

function mammal(rig, material, kind) {
  const { body } = rig;
  const form = mammals[kind];
  shell(group(body,0,form.y,0),material.base,form.trunk);
  const skull = rig.head = group(body,...form.head);
  shell(skull,material.base,form.skull);
  const last = form.skull.at(-1);
  rig.jaw = jaw(skull,material.shade,last[0]-1,last[3]*1.01,-10);
  ball(skull, kind === "boar" ? material.shade : dark,last[0]-2,last[1]+2,0,4,kind === "boar" ? 9 : 6,last[3]);
  for (const side of [-1,1]) {
    const wide = form.skull[2][3];
    eye(skull,kind === "boar" ? 17 : 13,kind === "wolf" ? 5 : 7,side*wide*.88,kind === "bear" ? 2.8 : kind === "boar" ? 3 : 3.65,kind === "sabertooth" ? blue : amber);
    plate(skull,material.shade,8,11,side*(wide*.87),11,4,5,-.18);
    const ear = kind === "wolf" ? 16 : kind === "hyena" ? 11 : kind === "boar" ? 12 : 5;
    limb(skull,material.shade,[[-9,9,side*wide*.73],[-12,17,side*(wide*.86+2)],[-15,18+ear,side*(wide*.89+4)]],
      [kind === "bear" ? 9 : 7, 6, kind === "wolf" || kind === "boar" ? .15 : 3.5]);
    if (kind === "boar") {
      limb(rig.jaw,ivory,[[26,-4,side*15],[38,-1,side*23],[43,12,side*25],[39,25,side*27]],[5,4.2,2.9,.1]);
      limb(skull,ivory,[[33,-9,side*16],[37,-13,side*22],[43,-7,side*25]],[3.2,2.4,.1]);
    } else if (kind === "sabertooth") {
      limb(skull,ivory,[[25,-6,side*12],[28,-16,side*14],[23,-32,side*14],[18,-42,side*13]],[4.6,4,2.4,.1]);
      for (const [x,y] of [[13,59],[-12,60],[-36,59]]) {
        plate(body,material.shade,x,y,side*(x === 13 ? 25 : 23),7,13,2,-.34);
      }
    } else {
      limb(skull,ivory,[[24,-8,side*8],[25,-12,side*9],[23,-16,side*9]],[2.6,2,.1]);
    }
    form.legs.forEach(([x,y,z], row) => {
      const width = kind === "bear" ? (row ? 19 : 21) : kind === "boar" ? 11 : kind === "sabertooth" ? 13 : 9;
      rig.legs.push(groundLeg(body,material.base,x,y,side*z,width,!row,kind === "boar" ? "hoof" : "claw"));
    });
    if (kind === "wolf" || kind === "bear") {
      for (let i=0; i<5; i++) plate(body,i>1 ? material.base : material.armor,
        44-i*8,form.y+18-i*.9,side*(18+i*.75),9,8-i*.53,4,.45);
    }
    if (kind === "hyena") {
      for (const [x,y,z,r] of [[-31,50,15,4],[18,62,24,6],[-12,62,17,5],[2,47,20,4],[-33,54,14,3],[19,49,23,4]]) {
        ball(body,material.shade,x,y,side*z,r,3,2.2);
      }
    }
  }
  if (["boar", "hyena"].includes(kind)) {
    for (let i=0;i<10;i++) {
      const height = kind==="boar" ? 8+(i%3)*2.4 : 5+(i%3)*2;
      const x = 32-i*8;
      const crown = (kind==="boar" ? 97 : 86) - Math.max(0,i-3)*(kind==="boar" ? 2.8 : 4.4);
      plate(body,material.shade,x,crown,0,12,height,4,-.32);
    }
  }
  const length = form.tail;
  rig.tail = group(body,-53,form.y+5,0);
  limb(rig.tail,material.shade,[[2,0,0],[-length*.41,-length*.16,0],[-length*.76,-length*.27,0],[-length,-length*.22,0]],
    [kind === "wolf" ? 10 : 6,kind === "wolf" ? 11 : 5,4,.2]);
  if (kind === "bear") {
    rig.branch = group(rig.legs[0].knee,4,-26,3);
    limb(rig.branch,material.pale,[[-35,0,0],[10,0,0],[46,3,0],[61,8,-3]],[4.5,5,3,1]);
    limb(rig.branch,material.shade,[[31,1,0],[39,15,1],[53,20,5]],[3.7,2.1,.4]);
    rig.branch.visible = false;
  }
}

const reptiles = {
  chameleon: {
    y: 56, head: [42,67,0], tail: [84,11],
    body: [[-57,0,3,4],[-43,3,19,14],[-24,8,29,19],[0,5,31,23],[24,5,25,19],[47,7,13,13]],
    skull: [[-15,5,10,10],[-6,14,28,20],[10,6,23,23],[25,1,15,20],[44,-4,8,16],[50,-4,2,5]],
    legs: [[27,48,16],[-32,45,14]],
  },
  shark: {
    y: 34, head: [44,34,0], tail: [104,17],
    body: [[-96,-3,5,5],[-63,-3,12,13],[-39,1,20,24],[-8,2,27,36],[31,1,26,39],[56,0,13,26]],
    skull: [[-22,0,15,34],[-5,2,24,40],[21,2,20,37],[40,-2,13,29],[50,-4,6,17]],
  },
  croc: {
    y: 28, head: [52,33,0], tail: [111,22],
    body: [[-79,-3,6,7],[-57,0,17,24],[-28,3,22,33],[3,3,25,41],[31,3,21,33],[52,2,13,25]],
    skull: [[-20,-1,12,21],[-8,4,16,29],[7,3,14,27],[25,-1,8,22],[47,-2,7,24],[58,-1,4,16]],
    legs: [[20,25,31],[-33,25,27]],
  },
  salamander: {
    y: 19, head: [35,24,0], tail: [100,15],
    body: [[-64,-1,4,7],[-44,-1,12,18],[-23,2,16,25],[3,2,18,28],[25,3,14,26],[43,2,11,20]],
    skull: [[-12,1,10,17],[-4,2,15,26],[11,0,13,28],[29,-3,8,22],[40,-4,4,12]],
    legs: [[23,17,21],[-37,16,18]],
  },
  frog: {
    y: 31, head: [24,33,0],
    body: [[-55,0,5,6],[-44,-1,20,24],[-26,0,30,36],[0,3,34,40],[23,3,30,37],[42,0,17,30]],
    skull: [[-12,0,17,27],[-2,5,25,39],[9,4,23,41],[30,-2,13,33],[44,-6,7,23],[48,-5,3,10]],
    legs: [[29,22,28],[-35,28,31]],
  },
  armadillo: {
    y: 34, head: [32,28,0], tail: [58,10],
    body: [[-53,1,4,5],[-43,0,20,24],[-24,3,29,34],[1,3,29,38],[25,1,23,29],[45,-3,11,16]],
    skull: [[-13,2,9,13],[-2,2,14,16],[16,-1,9,11],[36,-5,3,5]],
    legs: [[20,23,22],[-28,22,21]],
  },
};

function fin(parent, material, path, width) {
  const geometry = loft([[-1,0,.01,.01],[-.43,0,.23,.41],[.09,0,.34,.6],[.58,0,.22,.59],[1,0,.01,.01]], 10, .62);
  const start = new THREE.Vector3(...path[0]);
  const end = new THREE.Vector3(...path[1]);
  const center = start.clone().lerp(end,.5);
  const mesh = part(parent,geometry,material,center.x,center.y,center.z,start.distanceTo(end)*.5,width*.25,width);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),end.sub(start).normalize());
  return mesh;
}

function taperTail(rig, material, x, y, length, thick, shape) {
  const tail = rig.tail = group(rig.body,x,y,0);
  const tip = rig.tailTip = group(tail,-length*.53,-1,0);
  limb(tail, material, [[4,0,0],[-length*.28,-2,0],[-length*.56,-1,0]], [thick,thick*.82,thick*.55]);
  if (shape === "curl") {
    limb(tip,material,[[3,0,0],[-length*.20,-4,0],[-length*.42,8,0],[-length*.46,23,0],[-length*.27,31,0],[-length*.11,21,0],[-length*.15,11,0]],
      [thick*.59,thick*.51,thick*.41,thick*.32,thick*.23,thick*.15,.08]);
  } else {
    limb(tip,material,[[3,0,0],[-length*.21,-3,0],[-length*.47,shape === "fins" ? 0 : 2,0]], [thick*.59,thick*.42,shape === "fins" ? 3 : .2]);
  }
  if (shape === "fins") {
    const base = -length*.45;
    for (const [dy,dx,w] of [[38,-27,11],[-23,-18,9]]) {
      const mesh = fin(tip, material, [[base+8,0,0],[base+dx,dy,0]],w);
      mesh.rotateX(Math.PI/2);
    }
  }
}

function reptile(rig, skin, kind) {
  const { body } = rig;
  const f = reptiles[kind];
  shell(group(body,0,f.y,0),skin.base,f.body);
  ball(body,skin.pale,6,f.y-9,0,kind === "frog" ? 35 : 44,kind === "frog" ? 25 : 10,f.body[3][3]*.84);
  const head = rig.head = group(body,...f.head);
  shell(head,skin.base,f.skull,kind === "croc" ? .56 : .83);
  const nose = f.skull.at(-1)[0];
  rig.jaw = jaw(head,skin.pale,nose-3,f.skull[2][3]*(kind === "shark" ? .91 : .84),kind === "shark" ? -10 : -8);
  if (f.tail) taperTail(rig,skin.shade,f.body[0][0]+11,f.y,f.tail[0],f.tail[1],kind === "shark" ? "fins" : kind === "chameleon" ? "curl" : kind);
  for (const side of [-1,1]) {
    const wide = f.skull[2][3];
    if (kind === "chameleon") {
      const turret = group(head,9,11,side*20);
      ball(turret,skin.armor,0,0,0,12,12,10);
      eye(turret,4,2,side*8,4.3,amber);
      rig.turrets.push(turret);
      for (let i=0;i<5;i++) plate(body,skin.shade,21-i*13,70+(i%2)*5,side*16,9,14,5,-.51);
    } else {
      const height = kind === "frog" ? 21 : kind === "croc" ? 10 : 8;
      if (kind === "frog") ball(head,skin.shade,8,15,side*(wide-8),13,16,12);
      eye(head,kind === "shark" ? 27 : 12,height,side*(wide-2),kind === "frog" ? 6 : 4,kind === "shark" ? dark : amber);
      if (kind !== "frog") plate(head,skin.armor,9,height+6,side*(wide-5),19,5,6,-.10);
    }
    if (kind === "croc" || kind === "shark") {
      for (let i=0;i<6;i++) {
        const x = 15 + i * (nose-17)/7;
        const z = side*(wide*.77-i*.96);
        limb(head,ivory,[[x,-6,z],[x+1,-11-(i%3),z],[x-1,-15-(i%3),z*.97]],[2.6,1.8,.08]);
      }
    }
    if (kind === "shark") {
      fin(body,skin.shade,[[-4,25,side*28],[-50,12,side*77]],15);
      for (let i=0;i<4;i++) plate(body,skin.shade,32-i*8,35,side*(39-(i%2)),4,11,2,-.43);
      continue;
    }
    f.legs.forEach(([x,y,z],row) => {
      const width = kind === "frog" ? (row ? 16 : 8) : kind === "croc" ? 10 : 7;
      const leg = groundLeg(body,skin.base,x,y,side*z,width,!row,kind === "frog" || kind === "salamander" ? "web" : "claw");
      leg.root.rotation.x = -side*(kind === "croc" ? .41 : .25);
      rig.legs.push(leg);
    });
    if (kind === "croc" || kind === "armadillo") {
      for (let j=0;j<7;j++) {
        const x = 30-j*12;
        const tier = Math.sin((j+.8)/8*Math.PI);
        for(const [y,z,width] of [[f.y+13+tier*18,10,10],[f.y+tier*13,14+tier*16,9]]) {
          plate(body,skin.armor,x,y,side*z,9,kind === "croc" ? 11 : 9,width,-.16);
        }
      }
    }
    if (kind === "salamander") {
      for (let i=0;i<5;i++) {
        plate(body,i%2 ? skin.pale : fire,24-i*17,21+(i%2)*5,side*(25-i),8,6,3,.31);
        limb(head,skin.shade,[[0,0,side*18],[-9,2+i*2,side*(28+i)],[-18,4+i*3,side*(32+i)]],[3,2,.08]);
      }
    }
  }
  if (kind === "shark") {
    fin(body,skin.armor,[[13,50,0],[-38,111,0]],13).rotateX(Math.PI/2);
    fin(body,skin.shade,[[-48,45,0],[-76,72,0]],6).rotateX(Math.PI/2);
  }
  if (kind === "chameleon") {
    for (let i=0;i<10;i++) plate(body,skin.pale,37-i*9,81+Math.sin(i*.32)*10,0,7,9,3,-.24);
    rig.tongue = limb(head,mouth,[[36,-7,0],[61,-7,0],[91,-6,0],[119,-4,0]],[3.5,2,2.5,4]);
    rig.tongue.position.x = 32;
    rig.tongue.geometry.translate(-32,0,0);
    rig.tongue.visible = false;
  }
  if (kind === "frog" || kind === "salamander") {
    rig.sac = ball(head,kind === "frog" ? skin.pale : fire,8,-15,0,kind === "frog" ? 28 : 12,10,kind === "frog" ? 31 : 11);
  }
  if (kind === "armadillo") {
    rig.roll = group(rig.root,0,38,0);
    rig.roll.visible = false;
    ball(rig.roll,skin.shade,0,0,0,38,38,32);
    for (let band = -2; band <= 2; band++) {
      const radius = Math.sqrt(1 - (band * .31)**2) * 41;
      for (let index=0;index<12;index++) {
        const angle = (index+(band%2)*.5)*twoPi/12;
        const tile = plate(rig.roll,skin.armor,Math.cos(angle)*radius,Math.sin(angle)*radius,band*12,13,8,8,angle-Math.PI/2);
        tile.rotation.y = band*.085;
      }
    }
  }
}

function arthropodLeg(parent, material, x, y, z, side, sweep, length, fat) {
  const root = group(parent,x,y,side*z);
  const knee = group(root,sweep,3,side*length*.57);
  limb(root,material,[[0,0,0],[sweep*.55,6,side*length*.36],[sweep,3,side*length*.57]], [fat,fat*.76,fat*.56]);
  limb(knee,material,[[0,0,0],[sweep*.29,-y*.46,side*length*.29],[sweep*.5,-y-1,side*length*.42]],
    [fat*.56,fat*.48,.65]);
  return { root, knee };
}

function pincers(rig, skin, kind) {
  for (const side of [-1,1]) {
    const large = kind === "crab" && side === -1;
    const scale = large ? 1.47 : kind === "crab" ? .83 : 1;
    const arm = group(rig.body,20,24,side*22);
    limb(arm,skin.base,[[0,0,0],[5,-5,side*23],[25,2,side*22]],[9,9,8]);
    const claw = group(arm,24,2,side*22);
    claw.scale.setScalar(scale);
    shell(claw,skin.armor,[[-9,0,5,7],[0,1,10,14],[14,1,12,17],[27,0,8,12],[34,0,1,5]]);
    limb(claw,skin.pale,[[19,3,side*9],[34,4,side*14],[48,4,side*10],[50,3,side*2]],[7,6,4,.15]);
    const pinch = group(claw,17,1,-side*8);
    limb(pinch,skin.base,[[0,0,0],[16,-2,-side*6],[29,-4,-side*3],[33,-4,side*7]],[7,6,4,.08]);
    rig.pincers.push({ arm,pinch,side });
  }
}

function arthropod(rig, skin, kind) {
  const { body } = rig;
  const isCrab = kind === "crab", isScorpion = kind === "scorpion";
  const y = isCrab ? 33 : isScorpion ? 28 : 35;
  const rows = kind === "beetle" ? 3 : 4;
  const width = isCrab ? 43 : isScorpion ? 28 : 37;
  shell(group(body,0,y,0),skin.armor,
    [[-59,0,2,2],[-52,0,12,width*.52],[-32,3,22,width*.91],[-4,4,24,width],[21,1,17,width*.84],[37,-2,11,width*.52],[44,-4,4,9]],.61);
  const head = rig.head = group(body,isCrab ? 30 : 42,y-4,0);
  ball(head,skin.shade,2,0,0,16,9,isCrab ? 17 : 15);
  for (const side of [-1,1]) {
    for (let row=0;row<rows;row++) {
      rig.legs.push(arthropodLeg(body,skin.base,15-row*14,y-12,width*.61,side,18-row*12,isCrab ? 48 : 38,kind === "beetle" ? 8 : 6));
    }
    if (isCrab) {
      limb(head,skin.shade,[[5,0,side*12],[9,13,side*17],[9,17,side*17]],[3.5,2.8,2]);
      eye(head,10,17,side*17,3.9,amber,true);
    } else eye(head,10,4,side*12,isScorpion ? 3 : 3.9);
    for (let i=0;i<5;i++) {
      plate(body,skin.pale,23-i*13,y+12,side*(width*(.76+.15*Math.sin(i))),12,9,6,.28);
    }
    if (kind === "beetle") {
      const shield = shell(group(body,-18,y+4,side*16),skin.armor,
        [[-43,-1,.5,1],[-33,2,12,16],[-14,3,18,19],[9,3,18,20],[23,1,13,14],[29,-2,2,5]],.75);
      shield.rotation.y = side*.09;
      for (let i=0;i<5;i++) plate(body,skin.pale,2-i*9,y+19,side*(27-i),13,3,2,-.08);
      limb(head,skin.armor,[[6,7,side*13],[21,4,side*18],[27,10,side*13]],[6,4,.1]);
    }
  }
  if (kind === "beetle") {
    limb(head,skin.armor,[[3,3,0],[23,0,0],[42,4,0],[53,15,0],[58,22,0]],[13,10,7,4,1.2]);
    limb(head,fire,[[32,2,0],[46,5,0],[53,14,0],[58,23,0]],[3,4,3,.08]);
    limb(head,skin.shade,[[1,9,0],[10,20,0],[25,25,0]],[8,5,.2]);
    return;
  }
  pincers(rig,skin,kind);
  if (!isScorpion) return;
  let section = group(body,-42,34,0);
  for (let i=0;i<6;i++) {
    const a = i*.49;
    const x = -19*Math.cos(a), climb = 18*Math.sin(a)+9;
    const r = 13-i*1.3;
    limb(section,skin.armor,[[2,-1,0],[x*.48,climb*.42,0],[x,climb,0]], [r*.9,r,r*.68]);
    rig.spine.push(section);
    section = group(section,x,climb,0);
  }
  ball(section,skin.shade,5,-1,0,11,8,8);
  limb(section,skin.pale,[[0,2,0],[16,1,0],[29,-9,0],[30,-23,0]],[6,5,3,.07]);
}

const featherMesh = loft([[-1,0,.04,.21],[-.72,.09,.25,.41],[-.12,0,.45,.99],[.56,-.09,.36,.61],[1,-.21,.04,.03]], 8, .8);
function feather(parent, material, start, end, width) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const center = a.clone().lerp(b,.5);
  const mesh = part(parent,featherMesh,material,center.x,center.y,center.z,a.distanceTo(b)*.5,width*.24,width);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),b.sub(a).normalize());
  return mesh;
}

function owl(rig, skin) {
  const { body } = rig;
  shell(group(body,0,49,0),skin.base,[[-63,-6,2,3],[-43,-4,16,22],[-18,0,29,29],[13,6,37,32],[35,12,27,25],[49,13,13,13]]);
  const head = rig.head = group(body,37,82,0);
  ball(head,skin.base,1,2,0,24,26,28);
  ball(head,skin.pale,14,-1,0,9,22,23);
  limb(head,ivory,[[17,0,0],[24,-2,0],[29,-6,0],[26,-14,0]],[7,6,4,.15]);
  const tail = rig.tail = group(body,-46,43,0);
  for (const side of [-1,1]) {
    ball(head,skin.shade,19,3,side*12,4.7,11,10);
    ball(head,amber,23,6,side*12,1.7,4.7,4.7);
    ball(head,dark,24.4,6,side*12,.7,3.2,2.9);
    plate(head,skin.armor,21,11,side*13,4,4.5,9,-.12).rotation.x = side*.23;
    for (let k=0;k<6;k++) {
      const phase = (k/5)*Math.PI;
      feather(head,k%2 ? skin.armor : skin.pale,[14,1+(k-2)*2,side*15],[6,Math.sin(phase)*25-7,side*(Math.cos(phase)*6+23)],4.4);
    }
    feather(head,skin.shade,[0,19,side*12],[-9,33,side*23],7);
    rig.legs.push(groundLeg(body,skin.armor,-4,27,side*16,9,false));
    for(let i=0;i<4;i++) feather(tail,i%2 ? skin.base : skin.shade,[0,0,side*(3+i*3)],[-52+i*4,-4-i,side*(6+i*6)],8);
    const wing = group(body,11,59,side*20);
    const elbow = group(wing,-14,-3,side*58);
    const wrist = group(elbow,8,1,side*47);
    limb(wing,skin.base,[[0,0,0],[-11,8,side*35],[-14,-3,side*61]],[16,13,9]);
    limb(elbow,skin.base,[[0,0,0],[9,2,side*26],[8,1,side*49]],[11,9,4.1]);
    limb(wrist,skin.shade,[[0,0,0],[-3,-4,side*32],[-15,-9,side*58]],[6,4,.9]);
    for(let i=0;i<7;i++) {
      const t = i/6;
      feather(wing,i%3 ? skin.base : skin.armor,[-4-9*t,4,side*(5+53*t)],[-51-13*t,-9,side*(18+56*t)],12);
      feather(elbow,i%2 ? skin.armor : skin.base,[9*t,1,side*(4+43*t)],[-47-15*t,-13,side*(11+52*t)],10);
      feather(wrist,i%3 ? skin.shade : skin.armor,[-12*t,-3*t,side*(4+42*t)],[-64-14*t,-15,side*(15+66*t)],8.5);
      if (i%2 === 0) feather(wrist,skin.pale,[-18-13*t,-7,side*(9+44*t)],[-47-9*t,-13,side*(16+51*t)],4);
    }
    rig.wings.push({ wing,elbow,wrist,side });
  }
}

// Keep each joint independent while reducing draw calls for its rigid detail.
function batchRigidDetails(root, movingMeshes) {
  const normalMatrix = new THREE.Matrix3();
  const vector = new THREE.Vector3();
  root.traverse(node => {
    if (!node.isGroup) return;
    const byMaterial = new Map();
    for (const mesh of node.children) {
      if (!mesh.isMesh || movingMeshes.has(mesh)) continue;
      if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
      byMaterial.get(mesh.material).push(mesh);
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length < 2) continue;
      const positions = [], normals = [], uvs = [], indices = [];
      for (const mesh of meshes) {
        mesh.updateMatrix();
        normalMatrix.getNormalMatrix(mesh.matrix);
        const { position, normal, uv } = mesh.geometry.attributes;
        const first = positions.length/3;
        for (let i=0; i<position.count; i++) {
          vector.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix);
          positions.push(vector.x,vector.y,vector.z);
          vector.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
          normals.push(vector.x,vector.y,vector.z);
          uvs.push(uv.getX(i),uv.getY(i));
        }
        for (const index of mesh.geometry.index.array) indices.push(first+index);
        node.remove(mesh);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
      geometry.setIndex(indices);
      part(node,geometry,material,0,0,0,1,1,1);
    }
  });
}

const surfaces = new WeakMap();
const snapAttacks = new Set(["bite","snap","drag","swallow","lunge","erupt","tongue","jet","ember"]);
export function buildFauna(parent, kind, details) {
  let cache = surfaces.get(details);
  if (!cache) surfaces.set(details,cache = new Map());
  if (!cache.has(kind)) cache.set(kind,finishes(kind,details));
  const materials = cache.get(kind);
  const skin = kind === "chameleon" ? { ...materials, base: materials.base.clone(), shade: materials.shade.clone() } : materials;
  const root = group(parent);
  const rig = { root, body: group(root), legs: [], pincers: [], spine: [], wings: [], turrets: [] };
  if (mammals[kind]) mammal(rig,skin,kind);
  else if (reptiles[kind]) reptile(rig,skin,kind);
  else if (kind === "owl") owl(rig,skin);
  else arthropod(rig,skin,kind);
  batchRigidDetails(root,new Set([rig.sac,rig.tongue]));

  rig.pose = (actor, time) => {
    const motion = actor.faunaState;
    const { action, progress: p, altitude, buried, camouflage } = motion;
    const phase = actor.phase;
    const charging = phase === "windup";
    const active = phase === "active";
    const resting = phase === "recover";
    const down = phase === "down";
    const walking = actor.wild ? actor.walking : phase === "approach";
    const gait = walking || (active && !["tongue","jet","gust","ember","swallow","sting"].includes(action));
    const stride = gait ? (mammals[kind]?.stride ?? .42) : 0;
    const preparing = charging ? Math.sin(p*Math.PI*.5) : active ? 1-p : 0;
    const impact = active ? Math.sin(Math.PI*p) : 0;
    const wind = Math.sin(time*(8+altitude*.022));
    const step = actor.pace;
    const snap = snapAttacks.has(action);
    const firing = active ? Math.sin(Math.PI*p) : 0;
    const focus = action === "jet" || action === "swallow" || action === "ember" || action === "tongue";
    const spin = action === "roll" && (active || charging && p > .66);
    const rearBend = action === "slam" || action === "log" || action === "swipe" && kind === "bear";
    const surfacing = action === "erupt" && charging && p > .78;
    const submerge = kind === "shark" ? buried ? -68 : surfacing ? -68*(1-(p-.78)/.22) : 0 :
      kind === "croc" && actor.inWater ? -18 : 0;
    root.position.set(actor.x,0,actor.y);
    rig.body.position.y = down ? Math.max(-25,-actor.quest.radius*.58) :
      submerge + altitude + (gait && !buried ? Math.sin(step*2)*1.65 : Math.sin(time*2)*.75);
    rig.body.rotation.x = down ? Math.PI*.34 : gait ? Math.sin(step)*.035 : 0;
    rig.body.rotation.y = 0;
    rig.body.rotation.z = rearBend ? (charging ? .63*preparing : active ? .63*(1-p)-.36*impact : resting ? -.28*(1-p) : 0) :
      action === "uppercut" ? (charging ? -.17*preparing : active ? .44*impact : 0) :
      action === "swoop" && active ? -.33*impact : action === "rush" ? -.15*preparing : 0;
    if (phase === "feeding") rig.body.rotation.z = -.10;
    if (rig.head) {
      rig.head.rotation.z = phase === "feeding" ? -.26 + Math.sin(time*6)*.05 : focus && charging ? .12*preparing :
        snap && active ? -.14*firing : phase === "roost" ? -.18 : down ? -.15 : Math.sin(time*2.2)*.03;
      rig.head.rotation.y = action === "swipe" || action === "claws" ? actor.turn*.41*impact : 0;
    }
    if (rig.jaw) rig.jaw.rotation.z = down ? -.14 : phase === "feeding" ? -.16 - .19 * Math.abs(Math.sin(time*6)) :
      snap && charging ? -.20*preparing : snap && active ? (action === "swallow" || action === "erupt" ? -.7 : -.51)*firing :
      resting ? -.10*(1-p) : -.038 + Math.sin(time*2)*.024;
    if (rig.tail) {
      rig.tail.rotation.y = Math.sin(gait ? step*.67 : time*1.4)* (kind === "shark" ? .38 : kind === "croc" ? .24 : .18);
      rig.tail.rotation.z = action === "roll" ? .45*preparing : kind === "sabertooth" && active ? -.28*impact : 0;
    }
    if (rig.tailTip) rig.tailTip.rotation.y = Math.sin((gait ? step*.67 : time*1.4)-.58)*.31;
    rig.legs.forEach(({root: leg,knee},i) => {
      const split = i >= rig.legs.length/2;
      const row = i % (rig.legs.length/2);
      const gate = step+(row+(split ? 1 : 0))*Math.PI;
      const pump = Math.sin(gate);
      const raise = Math.max(0,Math.cos(gate));
      const swipe = (action === "swipe" || action === "claws" || action === "log" || action === "talons") && active && row === 0;
      leg.rotation.z = down ? (split ? .36 : -.32) : pump*stride + (swipe ? .83*impact : 0) +
        (rearBend && row === 0 ? .42*preparing : 0) + (altitude > 12 ? .32*impact : 0);
      knee.rotation.z = down ? -.7 : -raise*stride*.58 - .49*impact*(altitude > 12 || swipe ? 1 : 0);
      if (["crab","beetle","scorpion"].includes(kind)) {
        leg.rotation.y = pump*stride*.7;
        leg.rotation.x = raise*stride*.42*(split ? 1 : -1);
      }
    });
    if (rig.branch) rig.branch.visible = !down && action === "log" && (active || charging && p > .43);
    rig.pincers.forEach(({arm,pinch,side}) => {
      arm.rotation.y = side*(.09 - .43*impact*(action === "pincer" ? 1 : 0));
      arm.rotation.z = (kind === "crab" && side === -1 ? .30 : .03) + .39*preparing - .21*impact;
      pinch.rotation.y = side*(.15 + (charging ? .53*preparing : 0) - .24*impact);
    });
    rig.spine.forEach((bone,index) => {
      bone.rotation.z = action === "sting" ? -.31*preparing - .27*impact*Math.min(1,(index+1)/3) : Math.sin(time*2-index*.51)*.04;
      bone.rotation.y = actor.turn*impact*.09;
    });
    rig.turrets.forEach((turret,index) => { turret.rotation.y = Math.sin(time*1.8+index*2)*.29; });
    if (rig.tongue) {
      rig.tongue.visible = action === "tongue" && active && !down;
      rig.tongue.scale.x = .13 + 1.83*firing;
      skin.base.color.setHex(palette.chameleon[0]).lerp(moss,camouflage*.78);
      skin.shade.color.setHex(palette.chameleon[1]).lerp(mossShadow,camouflage*.69);
    }
    if (rig.sac) {
      const swell = 1 + .62*preparing*(focus ? 1 : 0);
      rig.sac.scale.set((kind === "frog" ? 28 : 12)*swell,10*swell,(kind === "frog" ? 31 : 11)*swell);
    }
    if (rig.roll) {
      rig.body.visible = !spin || down;
      rig.roll.visible = spin && !down;
      rig.roll.rotation.z = -step*.37;
    }
    const wingsOut = action === "swoop" ? (charging ? Math.min(1,p*2.4) : active ? 1 : resting ? 1-p : 0) :
      action === "gust" ? Math.min(1,preparing+impact) : gait ? .24 : .11;
    for (const {wing,elbow,wrist,side} of rig.wings) {
      wing.rotation.x = side*(down ? -.38 : -.48*(1-wingsOut)+wind*.36*wingsOut);
      wing.rotation.y = side*(-.98*(1-wingsOut)-.22*impact);
      elbow.rotation.x = -side*wind*.26*wingsOut;
      elbow.rotation.y = side*(-.72*(1-wingsOut));
      wrist.rotation.x = side*(wind*.19*wingsOut+.16*(1-wingsOut));
      wrist.rotation.y = -side*.59*(1-wingsOut);
    }
    root.scale.setScalar(actor.leader ? 1.085 : 1);
  };
  return rig;
}
