import * as THREE from "./vendor/three.module.min.js";

const box = new THREE.BoxGeometry(1, 1, 1);
const slab = new THREE.DodecahedronGeometry(1, 0);
const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 7);
const fastener = new THREE.IcosahedronGeometry(1, 0);
const gable = new THREE.BufferGeometry();
gable.setAttribute("position", new THREE.Float32BufferAttribute([
  -.5,0,.5, .5,0,.5, 0,1,.5, .5,0,-.5, -.5,0,-.5, 0,1,-.5,
  -.5,0,-.5, -.5,0,.5, 0,1,-.5, 0,1,.5,
  .5,0,.5, .5,0,-.5, 0,1,.5, 0,1,-.5,
], 3));
gable.setAttribute("uv", new THREE.Float32BufferAttribute([
  0,0, 1,0, .5,1, 0,0, 1,0, .5,1,
  0,0, 1,0, 0,1, 1,1, 0,0, 1,0, 0,1, 1,1,
], 2));
gable.setIndex([0,1,2,3,4,5,6,7,8,7,9,8,10,11,12,11,13,12]);
gable.computeVertexNormals();

let finishes;

function paintTexture(paint) {
  const image = document.createElement("canvas");
  image.width = image.height = 256;
  const ink = image.getContext("2d");
  let seed = 27842;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  paint(ink, random);
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function materials() {
  if (finishes) return finishes;
  const shaded = map => new THREE.MeshLambertMaterial({ map, color: 0xffffff });
  const wood = paintTexture((ink, random) => {
    ink.fillStyle = "#bcb6a5";
    ink.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = random()*256, y = random()*256;
      ink.strokeStyle = i%3 ? "rgba(40,29,23,.16)" : "rgba(255,244,218,.36)";
      ink.lineWidth = .45 + random()*2;
      ink.beginPath();
      ink.moveTo(x,y);
      ink.bezierCurveTo(x+46,y+5,x+135,y-5,x+95+random()*113,y);
      ink.stroke();
    }
  });
  const stone = paintTexture((ink, random) => {
    ink.fillStyle = "#7d786d";
    ink.fillRect(0,0,256,256);
    for (let row = 0; row < 8; row++) {
      for (let x = -37 + row%2*26; x < 256;) {
        const width = 30 + random()*34;
        const y = 32*row;
        const light = 153 + random()*62;
        ink.fillStyle = `rgb(${light},${light-3},${light-10})`;
        ink.beginPath();
        ink.moveTo(x+3,y+3);
        ink.lineTo(x+width-4,y+2+random()*4);
        ink.lineTo(x+width-2,y+27);
        ink.lineTo(x+5,y+31-random()*4);
        ink.closePath();
        ink.fill();
        x += width;
      }
    }
    for (let i=0; i<8000; i++) {
      ink.fillStyle = i%2 ? "#2c252016" : "#fff5db20";
      ink.fillRect(random()*256,random()*256,1+random()*2,1+random()*2);
    }
  });
  const canvas = paintTexture((ink, random) => {
    ink.fillStyle = "#d9cba9";
    ink.fillRect(0,0,256,256);
    for (let y=0; y<256; y+=3) {
      ink.fillStyle = y%6 ? "#816b4b2b" : "#fff8e150";
      ink.fillRect(0,y,256,1);
    }
    for (let i=0; i<2500; i++) {
      ink.fillStyle = i%2 ? "#382d181d" : "#fff6d63b";
      ink.fillRect(random()*256,random()*256,1,2+random()*4);
    }
    ink.fillStyle = "#867657";
    ink.fillRect(0,0,256,6);
    ink.fillRect(0,250,256,6);
    for (let x=4; x<256; x+=9) {
      ink.fillStyle = "#e2cfad";
      ink.fillRect(x,2,4,1);
      ink.fillRect(x,253,4,1);
    }
  });
  const shingles = paintTexture((ink, random) => {
    ink.fillStyle = "#4e463d";
    ink.fillRect(0,0,256,256);
    for (let row=0; row<8; row++) {
      for (let x=-23+row%2*17; x<256;) {
        const width=17+random()*15, y=row*32;
        const value=149+random()*60;
        ink.fillStyle = `rgb(${value},${value-4},${value-9})`;
        ink.beginPath();
        ink.moveTo(x,y);
        ink.lineTo(x+width-1,y);
        ink.lineTo(x+width-2,y+29+random()*2);
        ink.lineTo(x+1,y+30);
        ink.closePath();
        ink.fill();
        for (let j=0; j<12; j++) {
          ink.fillStyle = j%2 ? "#fff1d629" : "#211a1441";
          ink.fillRect(x+2+random()*(width-4),y+1,1,5+random()*22);
        }
        x += width;
      }
    }
  });
  finishes = {
    wood: shaded(wood), stone: shaded(stone), shingle: shaded(shingles), neutral: shaded(null),
    canvas: new THREE.MeshLambertMaterial({ map: canvas, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffbf65 }),
  };
  return finishes;
}

function batches(parent) {
  const shapes = new Map();
  const placement = new THREE.Object3D(), tint = new THREE.Color();
  placement.rotation.order = "YXZ";
  const vector = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  const add = (shape, material, x,y,z, sx,sy,sz, color, pitch = 0, yaw = 0, roll = 0) => {
    let byMaterial = shapes.get(shape);
    if (!byMaterial) shapes.set(shape, byMaterial = new Map());
    let items = byMaterial.get(material);
    if (!items) byMaterial.set(material, items = []);
    placement.position.set(x,y,z);
    placement.scale.set(sx,sy,sz);
    placement.rotation.set(pitch,yaw,roll,"YXZ");
    placement.updateMatrix();
    items.push([placement.matrix.clone(),tint.set(color).clone()]);
  };
  const pole = (shape, material, [x0,y0,z0], [x1,y1,z1], radius, color) => {
    vector.set(x1-x0,y1-y0,z1-z0);
    placement.quaternion.setFromUnitVectors(up,vector.clone().normalize());
    placement.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    placement.scale.set(radius,vector.length(),radius);
    const { x,y,z } = placement.rotation;
    add(shape,material,...placement.position.toArray(),...placement.scale.toArray(),color,x,y,z);
  };
  return {
    add, pole,
    finish() {
      for (const [shape, byMaterial] of shapes) for (const [material, items] of byMaterial) {
        const mesh = new THREE.InstancedMesh(shape, material, items.length);
        items.forEach(([matrix,color],i) => { mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
        mesh.computeBoundingSphere();
        mesh.castShadow = material !== finishes.lamp;
        mesh.receiveShadow = true;
        parent.add(mesh);
      }
    },
  };
}

function noticeBoard(parent) {
  const paper = paintTexture((ink, random) => {
    ink.fillStyle = "#d5bb86";
    ink.fillRect(0,0,256,256);
    const stain = ink.createRadialGradient(130,110,20,127,130,186);
    stain.addColorStop(0,"#f1d9ad");
    stain.addColorStop(1,"#8b6334");
    ink.fillStyle = stain;
    ink.fillRect(0,0,256,256);
    for (let i=0; i<1320; i++) {
      ink.fillStyle = i%2 ? "#845b3328" : "#f5e2b837";
      ink.fillRect(random()*256,random()*256,1,1);
    }
    ink.lineWidth = 3;
    ink.strokeStyle = "#77552b";
    ink.strokeRect(13,18,230,220);
    ink.fillStyle = "#302517";
    ink.textAlign = "center";
    ink.scale(1,1.65);
    ink.font = "bold 45px 'Noto Sans JP', sans-serif";
    ink.fillText("狩猟依頼",128,93);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(55,30),new THREE.MeshLambertMaterial({ map:paper, side:THREE.DoubleSide }));
  for (const side of [-1,1]) {
    const sign = mesh.clone();
    sign.position.set(0,45,side*3);
    sign.rotation.y = side<0 ? Math.PI : 0;
    parent.add(sign);
  }
}

export function buildCamp(scene, camp) {
  const root = new THREE.Group();
  root.position.set(camp.board.x,0,camp.board.y);
  root.rotation.y = -Math.PI/2;
  scene.add(root);
  const { wood, stone, neutral, canvas, lamp } = materials();
  const board = batches(root);
  for (const x of [-28,28]) {
    board.add(box,wood,x,31,0,6,62,7,0x684736);
    board.add(slab,stone,x,1,0,7,4,7,0x867768);
    for (const y of [29,57]) board.add(fastener,neutral,x,y,4,1.8,1.8,1,0x514a43);
  }
  for (const y of [32,44,56]) board.add(box,wood,0,y,0,63,12,4,0xa17b52);
  board.add(box,wood,0,63,0,72,4,16,0x523a2c);
  for (const side of [-1,1]) board.add(box,wood,0,65,side*5,72,2.4,11,0x714832,side*.34);
  board.add(box,wood,34,51,0,14,2.2,2,0x463429);
  board.add(box,neutral,39,47,0,6,7.5,6,0x403329);
  board.add(box,lamp,39,47,0,4,4.5,6.2,0xffffff);
  for (const [x,z,sz] of [[49,-13,15],[59,-17,12]]) {
    board.add(box,wood,x,sz*.47,z,sz,sz,sz,0xa17e5d);
    for (const y of [2,sz-2]) board.add(box,wood,x,y,z,sz+.7,2.5,sz+.7,0x594133);
  }
  board.finish();
  noticeBoard(root);

  const tent = new THREE.Group();
  tent.position.set(-95,0,-27);
  root.add(tent);
  const shelter = batches(tent);
  const accent = { frontier:0xa89163, capital:0x879398, snow:0x95a5aa, mine:0x997d6b, sand:0xc3a078, port:0x819ea1, forge:0xaa7760 };
  const cloth = accent[camp.style] ?? accent.frontier;
  const panel = new THREE.PlaneGeometry(1,1,7,8);
  const positions = panel.attributes.position;
  for (let i=0; i<positions.count; i++) {
    const x=positions.getX(i), y=positions.getY(i);
    positions.setZ(i,-.052*Math.cos(x*Math.PI)*Math.cos(y*Math.PI)+.022*Math.sin(y*Math.PI*6)*Math.cos(x*Math.PI));
  }
  panel.computeVertexNormals();
  panel.rotateX(-Math.PI/2);
  for (const side of [-1,1]) {
    shelter.add(panel,canvas,side*18.5,24.5,0,60,55,89,cloth,0,0,side*-.90);
    for (const z of [-44,44]) {
      shelter.pole(cylinder,wood,[0,49,z],[side*37,1,z],3.2,0x8d7050);
      shelter.pole(cylinder,wood,[side*35,8,z],[side*50,0,z+Math.sign(z)*8],.65,0xc0a482);
      shelter.add(cylinder,wood,side*50,2,z+Math.sign(z)*8,1.7,5,1.7,0x6d5440,0,0,side*.28);
    }
  }
  shelter.pole(cylinder,wood,[0,49,-48],[0,49,48],4.8,0x8d7050);
  shelter.add(gable,canvas,0,1,-39,70,47,1,cloth);
  for (let i=-2; i<=2; i++) shelter.add(box,wood,i*9,1.1,7,8.9,2.2,72,i%2 ? 0x88694d : 0x997a55);
  for (let i=0; i<9; i++) {
    const a=i*2*Math.PI/9;
    shelter.add(slab,stone,69+Math.cos(a)*12,1.5,26+Math.sin(a)*12,4.1,3,4.4,0x82796e,0,a);
  }
  shelter.pole(cylinder,wood,[59,1,22],[78,3,29],4,0x5b422d);
  shelter.pole(cylinder,wood,[64,1,34],[74,2,18],3.7,0x5b422d);
  shelter.finish();
  return root;
}

let forgeSign;
function buildForge(scene, camp, land) {
  const { forge } = camp;
  const root = new THREE.Group();
  root.position.set(forge.x, land.heightAt(forge.x, forge.y), forge.y);
  root.rotation.y = forge.facing < 0 ? Math.PI : 0;
  scene.add(root);
  const { wood, stone, shingle, neutral, lamp } = materials();
  const workshop = batches(root);
  const sandstone = camp.style === "sand";
  const walls = sandstone ? 0xbda682 : camp.style === "forge" ? 0x88807a : 0xa69c88;
  const tiles = camp.style === "snow" ? 0x415667 : camp.style === "port" ? 0x3b585b : 0x594435;
  for (const [x, y, z, w, h, d] of forge.walls) {
    workshop.add(box, stone, x, y - 3, z, w, h + 6, d, walls);
    workshop.add(box, wood, x, 98, z, w + 2, 8, d + 2, 0x74513b);
  }
  workshop.add(box, stone, 0, -.6, 0, 162, 3.2, 124, 0x716c5e);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const x = (col - 3) * 22, z = -73 + row * 21;
      workshop.add(box, stone, x, 1.2, z, 21, 1.4, 20, (row + col) % 3 ? 0x91826a : 0x887a68);
    }
  }
  for (const x of [-83, -43, 43, 83]) {
    workshop.add(box, stone, x, 6, -61, 12, 14, 12, 0x8b8275);
    workshop.add(box, wood, x, 54, -61, 8, 95, 10, 0x765544);
    workshop.add(box, neutral, x, 79, -67, 9, 3.6, 1.2, 0x574d48);
  }
  workshop.add(box, wood, 0, 100, -62, 174, 10, 13, 0x674535);
  for (const side of [-1, 1]) {
    workshop.pole(box, wood, [side * 44, 76, -66], [side * 26, 101, -66], 5, 0x6a4a36);
    workshop.add(box, wood, side * 50, 78, -65, 7, 9, 7, 0x4d3a31);
    workshop.add(box, lamp, side * 50, 75, -69, 4.5, 6, 3, 0xffffff);
  }
  // The entrance is a full-height opening. All tools and fixtures are behind it.
  const half = 92, rise = 44;
  workshop.add(gable, wood, 0, 102, 0, 174, rise - 4, 123, 0x987356);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 7; row++) {
      const t = (row + .5) / 7;
      workshop.add(box, shingle, side * half * t, 102 + rise * (1 - t), 0,
        Math.hypot(half, rise) / 7 + 3, 4, 148, new THREE.Color(tiles).multiplyScalar(row % 2 ? .91 : 1.08),
        0, 0, -side * Math.atan2(rise, half));
    }
    workshop.add(box, wood, half * side, 103, 0, 6, 7, 151, 0x4d372d);
  }
  workshop.add(box, wood, 0, 146, 0, 9, 6, 152, 0x594131);

  const [[fx, fy, fz, fw, fh, fd], [bx, by, bz, bw, bh, bd], [ax, ay, az, aw, ah, ad]] = forge.furniture;
  workshop.add(box, stone, fx, fy, fz, fw, fh, fd, 0x8e7264);
  workshop.add(box, stone, fx, 104, fz + 3, 24, 140, 24, 0x918072);
  workshop.add(box, stone, fx, 173, fz + 3, 32, 8, 31, 0x766c64);
  workshop.add(box, neutral, fx, 27, fz - fd / 2 - .9, 22, 24, 2.5, 0x392725);
  workshop.add(box, lamp, fx, 24, fz - fd / 2 - 2.3, 15, 11, 1.1, 0xb35021);
  for (const [x, y, z] of [[-7, 22, -17], [-1, 23, -20], [5, 21, -19], [3, 27, -17]]) {
    workshop.add(slab, lamp, fx + x, y, fz + z, 3.7, 2.8, 2.7, 0xfeb76a);
  }
  for (const side of [-1, 1]) {
    workshop.add(box, wood, bx + side * 18, by * .9, bz - 6, 4, bh * .89, 4, 0x714e39);
    workshop.add(box, wood, bx + side * 18, by * .9, bz + 6, 4, bh * .89, 4, 0x714e39);
  }
  workshop.add(box, wood, bx, bh - 1, bz, bw, 5, bd, 0xac7d57);
  for (let i = -1; i <= 1; i++) {
    workshop.add(box, neutral, bx + i * 10, bh + 2.5, bz, 2.8, 1.7, 12 + i * 3, 0x77746d, 0, i * .48);
  }
  workshop.add(cylinder, wood, ax, ay * .71, az, aw, ah * .71, ad, 0x876242);
  workshop.add(box, neutral, ax, ah - 3.5, az, aw * .78, 8, ad * .83, 0x564e4b);
  workshop.add(box, neutral, ax + 1.7, ah + 2, az, aw * 1.53, 6, ad * .56, 0x77706a);
  workshop.add(slab, neutral, ax - 15, ah + 1.5, az, 7, 3.8, 4.1, 0x77706a);
  workshop.finish();

  if (!forgeSign) {
    const map = paintTexture(ink => {
      ink.fillStyle = "#51382e";
      ink.fillRect(0, 0, 256, 256);
      ink.strokeStyle = "#d3a96e";
      ink.lineWidth = 4;
      ink.strokeRect(11, 16, 234, 224);
      ink.fillStyle = "#f1d6a6";
      ink.textAlign = "center";
      ink.scale(1, 3);
      ink.font = "bold 52px 'Noto Sans JP', sans-serif";
      ink.fillText("鍛冶屋", 128, 62);
    });
    forgeSign = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  }
  const signGeo = new THREE.PlaneGeometry(52, 15);
  const sign = new THREE.Mesh(signGeo, forgeSign);
  sign.position.set(0, 100, -70);
  sign.rotation.y = Math.PI;
  root.add(sign);
}

export function settlementLandmarks(scene, land) {
  const { wood, stone, shingle, neutral, lamp } = materials();
  return land.settlements.map(({ x,z,walls,roofs,towers,camp }) => {
    const group = new THREE.Group();
    scene.add(group);
    const site = batches(group);
    const style = camp?.style;
    const roofAt = new Map(roofs.map(roof=>[roof[0]+","+roof[2],roof]));
    const house = (px,y,pz,w,h,d,color,ground,roof) => {
      const base = Math.max(8,h*.22), top = y+h*.5;
      const shade = style==="snow" ? 0x8a8a83 : 0x756655;
      site.add(box,stone,px,ground+base*.43,pz,w+3,base,d+3,shade);
      site.add(box,wood,px,top-3,pz,w+1.9,4.4,d+1.9,0x604633);
      for (const side of [-1,1]) {
        for (const sign of [-1,1]) site.add(box,wood,px+side*(w*.5-.8),y+2,pz+sign*(d*.5-.6),4.4,h-5,4.4,0x644a36);
        const face = pz+side*(d*.5+1);
        site.add(box,wood,px,ground+25,face,24,51,2.6,0x49382c);
        site.add(box,wood,px,ground+51,face,29,3.7,3.6,0x765438);
        for (const offset of [-w*.29,w*.29]) {
          site.add(box,neutral,px+offset,top-18,face,10,12,1.3,0x403b34);
          site.add(box,wood,px+offset,top-24,face+side,13,2.3,4,0x806043);
          site.add(box,wood,px+offset,top-18,face+side,2.5,12,1.2,0x806043);
        }
        const sideFace = px+side*(w*.5+.8);
        site.add(box,neutral,sideFace,top-20,pz-6,1.6,11,13,0x423b30);
        site.add(box,wood,sideFace,top-26,pz-6,3.3,2.1,16,0x8a6747);
      }
      if (roof) {
        const tint = roof[6], rise = style==="snow" ? 42 : 32;
        site.add(gable,wood,px,top-2,pz,w,rise,d,color);
        const half = w*.56;
        const angle = Math.atan2(rise,half);
        const slant = Math.hypot(half,rise);
        for (const side of [-1,1]) {
          for (let j=0; j<6; j++) {
            const t = (j+.5)/6;
            const tile = new THREE.Color(tint).multiplyScalar(j%2 ? .90 : 1.10);
            site.add(box,shingle,px+side*half*t,top+rise*(1-t)-.8,pz,slant/6+2,2.9,d+13,tile,0,0,-side*angle);
          }
          site.add(box,wood,px+side*half,top,pz,4.2,5,d+16,0x43362e);
        }
        site.add(box,wood,px,top+rise-1,pz,5,4.8,d+17,0x49372b);
      }
    };
    for (const [px,y,pz,w,h,d,color,yaw=0,tilt=0] of walls) {
      const terrain = land.heightAt(px,pz);
      const roof = roofAt.get(px+","+pz);
      const home = style && h>=75 && w>=82 && w<=102 && d>=62 && y<h*.75;
      const masonry = !home || style==="capital" || style==="sand" || style==="mine" || style==="forge";
      site.add(box,masonry ? stone : wood,px,terrain+y,pz,w,h,d,color,0,yaw,tilt);
      if (home) house(px,terrain+y,pz,w,h,d,color,terrain,roof);
      else if (style && h>=32 && w>=90) site.add(box,stone,px,terrain+y+h*.49,pz,w+.7,5,d+4,0x827768,0,yaw);
    }
    for (const [px,y,pz,w,h,d,color] of towers) {
      const ground = land.heightAt(px,pz);
      site.add(cylinder,stone,px,ground+y,pz,w,h,d,color);
      if (h>40) {
        site.add(cylinder,stone,px,ground+y+h*.44,pz,w+4,4.8,d+4,0x82766d);
        for (let side=0; side<4; side++) {
          const yaw=side*Math.PI/2;
          site.add(box,neutral,px+Math.sin(yaw)*w*.46,ground+y+h*.22,pz+Math.cos(yaw)*d*.46,5.2,13,3,0x49372d,0,yaw);
        }
      }
      if (style==="port" && h===19) site.add(cylinder,lamp,px,ground+y+9,pz,w*.71,10,d*.71,0xffffff);
    }
    for (const [px,y,pz,w,h,d,tint] of roofs) {
      const tower = towers.some(t=>t[0]===px && t[2]===pz);
      if (tower) site.add(gable,wood,px,land.heightAt(px,pz)+y-h*.5,pz,w,h,d,tint,0,Math.PI*.25);
    }
    site.finish();
    if (camp) buildForge(group, camp, land);
    return {group,x,z};
  });
}
