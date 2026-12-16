import * as THREE from "./vendor/three.module.min.js";
import { woodlandAssets, growWoodland } from "./woodland.js?v=biomes1";

import { addSky, addWater } from "./waterscape.js?v=coast1";

import { settlementLandmarks } from "./settlement.js?v=2";

const tau = Math.PI * 2;
const stone = new THREE.DodecahedronGeometry(1, 1);
const sunDirection = new THREE.Vector3(-0.38, 0.66, -0.63).normalize();

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function batch(parent, geometry, items, sides = THREE.FrontSide, sharedMaterial) {
  const material = sharedMaterial ?? new THREE.MeshLambertMaterial({ color: 0xffffff, side: sides, vertexColors: geometry.hasAttribute("color") });
  if (!items.length) return { material };
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  items.forEach(([x, y, z, sx, sy, sz, color, yaw = 0, tilt = 0], i) => {
    transform.position.set(x, y + (parent.userData.heightAt?.(x, z) ?? 0), z);
    transform.scale.set(sx, sy, sz);
    transform.rotation.set(0, yaw, tilt, "YXZ");
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
    mesh.setColorAt(i, tint.set(color));
  });
  mesh.computeBoundingSphere();
  mesh.receiveShadow = sharedMaterial?.userData.receiveShadow ?? Boolean(sharedMaterial);
  mesh.castShadow = sharedMaterial?.userData.castShadow ?? false;
  mesh.userData.sharedMaterial = Boolean(sharedMaterial);
  if (geometry.userData.distant) mesh.userData.treeGeometry = geometry;
  parent.add(mesh);
  return { material };
}

const surfaceProfiles = {
  meadow: [.03,0,0,.03], woods: [.11,0,0,.26], pines: [.15,0,0,.15],
  rock: [.80,0,0,0], lava: [.97,0,0,0], cave: [1,0,0,.23],
  dunes: [.03,1,0,0], sand: [.06,.88,0,.12], sea: [.10,.74,0,.19],
  snow: [.11,0,1,0], marsh: [.04,0,0,.74],
};

function makeGroundMaterial(waterTime, waterLevel) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const loader = new THREE.TextureLoader();
  const detail = file => {
    const map = loader.load(new URL(`./assets/${file}.webp`, import.meta.url).href);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  };
  const soilMap = detail("meadow"), rockMap = detail("shale-albedo");
  material.onBeforeCompile = (shader) => {
    shader.uniforms.soilDetail = { value: soilMap };
    shader.uniforms.rockDetail = { value: rockMap };
    shader.uniforms.waterTime = waterTime;
    shader.uniforms.waterLevel = { value: waterLevel };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 surfaceMix;
        attribute vec2 surfaceEffects;
        varying vec3 fieldPoint;
        varying vec4 fieldSurface;
        varying vec2 fieldEffects;
        varying vec3 fieldNormal;
      `).replace("#include <begin_vertex>", `#include <begin_vertex>
        fieldPoint = position;
        fieldSurface = surfaceMix;
        fieldEffects = surfaceEffects;
        fieldNormal = normal;
      `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      uniform sampler2D soilDetail;
      uniform sampler2D rockDetail;
      uniform float waterTime;
      uniform float waterLevel;
      varying vec3 fieldPoint;
      varying vec4 fieldSurface;
      varying vec2 fieldEffects;
      varying vec3 fieldNormal;
    `).replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 ground = fieldPoint.xz;
      vec2 warp = vec2(sin(dot(ground,vec2(.008,.011))),cos(dot(ground,vec2(.013,-.006))));
      float slope = 1.0 - abs(normalize(fieldNormal).y);
      float patchiness = sin(dot(ground,vec2(.016,.007)) + warp.y*1.6) * cos(dot(ground,vec2(-.009,.021)) + warp.x);
      float rock = max(fieldSurface.x, smoothstep(.05,.31,slope)) * (1.0-fieldEffects.y*.78);
      float sand = fieldSurface.y * (1.0-rock);
      float snow = fieldSurface.z * (1.0-rock);
      float grain = dot(texture2D(soilDetail, ground / 115.0 + .14 * warp).rgb,vec3(.299,.587,.114));
      // Project the stone grain down the rock face as well as across level slabs.
      vec2 strataUv = ground / 154.0 + fieldPoint.y * vec2(.0041,-.0072) + .07 * warp;
      float stoneGrain = dot(texture2D(rockDetail,strataUv).rgb,vec3(.299,.587,.114));
      float soilTone = clamp(.64 + 3.36 * grain + .19 * patchiness,.55,1.48);
      float stoneTone = clamp(.56 + 4.2 * stoneGrain,.54,1.52);
      float strata = sin(fieldPoint.y * .135 + ground.x*.021 + ground.y*.016 + 2.2*patchiness);
      stoneTone *= 1.0 - .23 * smoothstep(.30,.92,strata) * smoothstep(.035,.26,slope);
      float ripple = dot(ground,vec2(.22,.137)) + 6.3*warp.y + 3.7*patchiness;
      float windMark = sin(ripple) * (1.0-smoothstep(.7,2.7,fwidth(ripple)));
      float drifts = .22 + .78 * smoothstep(-.75,.83,warp.x*patchiness);
      float sandTone = .94 + .12 * patchiness + .059 * windMark * drifts + .40 * (grain - .1);
      float snowTone = .98 + .105 * patchiness + .53 * (grain - .1);
      vec3 fineColor = mix(vec3(soilTone),vec3(stoneTone),rock);
      fineColor = mix(fineColor,vec3(sandTone * 1.05,sandTone,sandTone * .91),sand);
      fineColor = mix(fineColor,vec3(snowTone * .87,snowTone * .98,snowTone),snow);
      float damp = max(fieldSurface.w * (.67 + .33*patchiness),
        1.0-smoothstep(3.5,27.0 + 5.5*patchiness,abs(fieldPoint.y-waterLevel)));
      fineColor = mix(fineColor,fineColor * vec3(.61,.70,.71),damp*.69);
      fineColor = mix(fineColor,vec3(.73 + 2.3 * stoneGrain + .077*patchiness),fieldEffects.y*.76);
      diffuseColor.rgb *= fineColor;
      if (fieldPoint.y < waterLevel) {
        vec2 p = ground * .067;
        float caustics = sin(p.x + 1.6 * sin(p.y * .74 - waterTime * .85) + waterTime) *
          sin(p.y - 1.7 * sin(p.x * .68 + waterTime * .53));
        float light = 1.0 - smoothstep(0.0, 430.0, waterLevel - fieldPoint.y);
        diffuseColor.rgb *= mix(vec3(.54,.72,.84), vec3(.92,.99,1.0), light);
        diffuseColor.rgb += pow(.5 + .5 * caustics, 10.0) * light * vec3(.095,.17,.16);
      }
    `).replace("#include <emissivemap_fragment>", `
      #include <emissivemap_fragment>
      float streak = .5 + .5 * sin(fieldPoint.x * .051 + sin(fieldPoint.z * .054) * 2.4 - waterTime * .65);
      float crust = .5 + .5 * sin(fieldPoint.x * .036 + fieldPoint.z * .068 + streak * 2.8);
      totalEmissiveRadiance += vec3(1.0,.26,.038) * smoothstep(.21,.86,fieldEffects.x) * (.27 + .87 * pow(crust, 5.0));
    `);
  };
  return material;
}

function groundPatch(land, col, row, resolution, material, roofMaterial, palette) {
  const { tileSize, tilesPerSide, step } = land;
  const x0 = col * tileSize, z0 = row * tileSize, stride = tilesPerSide + 1;
  const fine = resolution === 1;
  const heights = fine ? land.tileHeights(col, row) : null;
  const vertexIndex = new Int32Array(stride * stride).fill(-1);
  const position = [], normals = [], colors = [], surfaceMix = [], effects = [], indices = [];
  const roofPosition = [], roofVisible = [];
  const normal = new THREE.Vector3();
  const tone = new THREE.Color();
  const gravel = new THREE.Color("#a38361");
  const darkRock = new THREE.Color("#676567");
  const basalt = new THREE.Color("#572f28"), molten = new THREE.Color("#f38736");
  let hasRoof = false, wet = false;

  function vertex(i, j) {
    const at = j * stride + i;
    if (vertexIndex[at] >= 0) return vertexIndex[at];
    const x = x0 + i * step, z = z0 + j * step;
    const h = heights?.[at] ?? land.rawHeight(x, z);
    vertexIndex[at] = position.length / 3;
    position.push(x, h, z);
    wet ||= h < land.waterLevel - .12;
    const kind = land.regionAt(x, z);
    const cover = land.habitats[kind].cover;
    const offsetA = land.regionAt(x + 178, z - 134), offsetB = land.regionAt(x - 161, z + 142);
    const mix = surfaceProfiles[cover], first = surfaceProfiles[land.habitats[offsetA].cover], second = surfaceProfiles[land.habitats[offsetB].cover];
    for (let axis = 0; axis < 4; axis++) surfaceMix.push(mix[axis]*.65 + first[axis]*.18 + second[axis]*.17);
    tone.copy(palette[kind]);
    tone.lerp(palette[offsetA], .18).lerp(palette[offsetB], .17);
    if (fine) {
      const left = i > 0 ? heights[at - 1] : land.heightAt(x - step, z);
      const right = i < tilesPerSide ? heights[at + 1] : land.heightAt(x + step, z);
      const top = j > 0 ? heights[at - stride] : land.heightAt(x, z - step);
      const bottom = j < tilesPerSide ? heights[at + stride] : land.heightAt(x, z + step);
      normal.set((left - right) / (2 * step), 1, (top - bottom) / (2 * step)).normalize();
      normals.push(normal.x, normal.y, normal.z);
    }
    const road = land.nearestRoad(x, z);
    let path = 0;
    if (h >= land.waterLevel && road && kind !== "cave") {
      path = 1 - THREE.MathUtils.smoothstep(road.gap, road.width * .46, road.width * 1.25);
      tone.lerp(gravel, path * (road.line.main ? .82 : .61));
    }
    const ember = land.lavaHeat(x, z);
    effects.push(ember, path);
    if (ember > 0) tone.lerp(basalt, .53 * ember).lerp(molten, ember * .53);
    if (fine) {
      const cliff = THREE.MathUtils.smoothstep(1 - normal.y, .066, .40);
      tone.lerp(darkRock, cliff * (cover === "snow" ? .71 : .46));
    }
    tone.multiplyScalar(land.fieldShade(x, z));
    colors.push(tone.r, tone.g, tone.b);
    const ceiling = land.ceilingAt(x, z);
    const roof = ceiling !== null;
    roofPosition.push(x, roof ? Math.max(h - 7, ceiling) : h, z);
    roofVisible.push(roof);
    hasRoof ||= roof;
    return vertexIndex[at];
  }

  for (let j = 0; j < tilesPerSide; j += resolution) {
    for (let i = 0; i < tilesPerSide; i += resolution) {
      const nextX = i + resolution, nextY = j + resolution;
      const a = vertex(i, j), b = vertex(i, nextY), c = vertex(nextX, nextY), d = vertex(nextX, j);
      if (fine || (i > 0 && j > 0 && nextX < tilesPerSide && nextY < tilesPerSide)) {
        indices.push(a, b, d, b, c, d);
        continue;
      }
      // Match every sample on shared edges even when the interiors use different LODs.
      const rim = [a];
      if (i === 0) for (let y = j + 1; y < nextY; y++) rim.push(vertex(i, y));
      rim.push(b);
      if (nextY === tilesPerSide) for (let x = i + 1; x < nextX; x++) rim.push(vertex(x, nextY));
      rim.push(c);
      if (nextX === tilesPerSide) for (let y = nextY - 1; y > j; y--) rim.push(vertex(nextX, y));
      rim.push(d);
      if (j === 0) for (let x = nextX - 1; x > i; x--) rim.push(vertex(x, j));
      const center = vertex(i + resolution / 2, j + resolution / 2);
      for (let k = 0; k < rim.length; k++) indices.push(center, rim[k], rim[(k + 1) % rim.length]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("surfaceMix", new THREE.Float32BufferAttribute(surfaceMix, 4));
  geometry.setAttribute("surfaceEffects", new THREE.Float32BufferAttribute(effects, 2));
  geometry.setIndex(indices);
  if (fine) geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  else geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const patch = new THREE.Mesh(geometry, material);
  patch.receiveShadow = true;
  if (!hasRoof) return { patch, roof: null, wet };
  const roofIndices = [];
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k], b = indices[k + 1], c = indices[k + 2];
    if (roofVisible[a] || roofVisible[b] || roofVisible[c]) roofIndices.push(a, b, c);
  }
  const roofGeometry = new THREE.BufferGeometry();
  roofGeometry.setAttribute("position", new THREE.Float32BufferAttribute(roofPosition, 3));
  for (const name of ["color", "surfaceMix", "surfaceEffects"]) roofGeometry.setAttribute(name, geometry.getAttribute(name));
  roofGeometry.setIndex(roofIndices);
  roofGeometry.computeVertexNormals();
  roofGeometry.computeBoundingSphere();
  const roof = new THREE.Mesh(roofGeometry, roofMaterial);
  roof.castShadow = true;
  roof.receiveShadow = true;
  return { patch, roof, wet };
}

function barkTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 384;
  const brush = canvas.getContext("2d");
  const random = randomSequence(819);
  brush.fillStyle = "#c3b8a4";
  brush.fillRect(0, 0, 192, 384);
  for (let vein = 0; vein < 27; vein++) {
    const x = vein * 7.3 + (random() - 0.5) * 2.4;
    const direction = random() * 2 - 1;
    brush.lineWidth = 1.3 + random() * 2.5;
    brush.strokeStyle = "#392e27a2";
    brush.beginPath();
    brush.moveTo(x, 0);
    brush.bezierCurveTo(x + 5 * direction, 115, x - 5 * direction, 230, x + 2 * direction, 384);
    brush.stroke();
    brush.strokeStyle = "#f6e0bf82";
    brush.lineWidth = 0.85;
    brush.beginPath();
    brush.moveTo(x + 2.4, 0);
    brush.bezierCurveTo(x + 2.4 + 5 * direction, 115, x + 2.4 - 5 * direction, 230, x + 4.4 * direction, 384);
    brush.stroke();
  }
  for (let i = 0; i < 990; i++) {
    const x = random() * 192, y = random() * 384;
    const length = 5 + random() * 91;
    brush.lineWidth = random() * 3.2 + 0.42;
    brush.strokeStyle = random() > 0.48 ? "#362b2588" : "#eee4c95f";
    brush.beginPath();
    brush.moveTo(x, y);
    brush.lineTo(x + 1.3, y + length * 0.45);
    brush.lineTo(x - 1.4, y + length);
    brush.stroke();
  }
  for (const [x, y, stretch] of [[27, 156, 19], [111, 96, 15], [153, 271, 23]]) {
    for (let ring = 0; ring < 6; ring++) {
      brush.strokeStyle = ring % 2 ? "#eee0bd84" : "#3a2f2492";
      brush.lineWidth = 1.05 + 0.1 * ring;
      brush.beginPath();
      brush.ellipse(x, y, 2.4 + ring * 1.65, stretch * (0.28 + ring * 0.2), -0.13, 0, tau);
      brush.stroke();
    }
    brush.fillStyle = "#392c25b5";
    brush.beginPath();
    brush.ellipse(x, y, 2.17, stretch * 0.27, -0.13, 0, tau);
    brush.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function blades(seed, leafCount, spread, compact = false) {
  const random = randomSequence(seed);
  const positions = [], colors = [], indices = [];
  const profile = compact ? [[0,.47],[.54,1],[1,.025]] : [[0,.47],[.48,1],[.79,.62],[1,.025]];
  for (let i=0;i<leafCount;i++) {
    const x=(random()-.5)*1.9,z=(random()-.5)*1.4;
    const angle=random()*tau,dx=Math.cos(angle),dz=Math.sin(angle);
    const height=.45+random()*.64,width=.075+random()*.13;
    const lean=(.38+random()*.47)*spread;
    const base=positions.length/3;
    for (const [t,taper] of profile) {
      const curve=lean*t*t;
      for (const edge of [-1,1]) {
        positions.push(x+dx*curve-dz*edge*width*taper,height*t,z+dz*curve+dx*edge*width*taper);
        const tone=.43+.51*t+edge*.049;
        colors.push(tone,tone,tone*.9);
      }
    }
    for(let j=0;j<profile.length-1;j++) {
      const a=base+j*2;
      indices.push(a,a+1,a+2,a+1,a+3,a+2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addWind(brush, wind) {
  brush.onBeforeCompile = (shader) => {
    shader.uniforms.fieldTime = wind.time;
    shader.uniforms.currentHunter = wind.hunter;
    shader.uniforms.currentBeast = wind.beast;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `
      #include <common>
      uniform float fieldTime;
      uniform vec2 currentHunter;
      uniform vec2 currentBeast;
    `).replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vec2 stem = instanceMatrix[3].xz;
      float waving = sin(fieldTime * 2.3 + stem.x * 0.025 + stem.y * 0.014);
      float rush = 1.0 - smoothstep(25.0, 95.0, distance(stem, currentBeast));
      float passing = 1.0 - smoothstep(8.0, 48.0, distance(stem, currentHunter));
      transformed.x += (waving * (0.29 + rush * 0.49) + passing * 0.46) * position.y * position.y;
      transformed.z += (waving * 0.18 + rush * 0.46) * position.y;
    `);
  };
}

// A small shared mesh contains the stems and leaves of each entire clump.
function floraGeometry(kind, compact=false) {
  const positions = [], colors = [], tone = new THREE.Color();
  function face(a,b,c,tint) {
    tone.set(tint);
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(tone.r,tone.g,tone.b);
  }
  function leaf(base,tip,width,bend,tint) {
    const dx=tip[0]-base[0], dz=tip[2]-base[2];
    const length=Math.hypot(dx,dz) || 1;
    const x=(base[0]+tip[0])*.5, y=(base[1]+tip[1])*.5+bend, z=(base[2]+tip[2])*.5;
    const center=[x,y,z], sideX=dz/length*width, sideZ=-dx/length*width;
    const left=[x+sideX,y-bend*.65,z+sideZ], right=[x-sideX,y-bend*.65,z-sideZ];
    face(base,left,center,tint); face(center,left,tip,tint);
    tone.set(tint).multiplyScalar(.74);
    const shade=tone.getHex();
    face(base,center,right,shade); face(center,tip,right,shade);
  }
  const random=randomSequence(4122);
  for(let i=0;i<(kind==="fern" && !compact?7:5);i++) {
    const angle=i*2.399+random()*.4, x=Math.cos(angle), z=Math.sin(angle);
    const size=.65+random()*.39, height=.68+random()*.37;
    if(kind==="fern") {
      let stem=[0,0,0];
      const pairs=compact?4:5;
      for(let pair=0;pair<pairs;pair++) {
        const t=.23+pair*.57/(pairs-1), y=height*Math.sin(t*2.2)*.85;
        const base=[x*size*t,y,z*size*t], width=(1-t)*.39;
        leaf(stem,base,.017,.009,0x809452);
        for(const side of [-1,1]) leaf(base,[base[0]+x*.24-z*side*width,y+.031,base[2]+z*.24+x*side*width],.052*(1-t),.035,0x91aa6c);
        stem=base;
      }
    } else if(kind==="succulent") {
      leaf([0,0,0],[x*size,height*.84,z*size],.24,.24,0x9aa78a);
      leaf([0,0,0],[x*size*.65,height*1.11,z*size*.65],.12,.09,0xc0bd89);
    } else {
      const stalk=[x*.38,height,z*.38];
      leaf([x*.33,0,z*.33],stalk,.034,.02,0x687441);
      leaf([0,.07,0],[x*.68,height*.57,z*.68],.10,.14,0x84934f);
      if(kind==="reed") {
        leaf([stalk[0]-x*.02,height*.82,stalk[2]-z*.02],[stalk[0]+x*.02,height*1.06,stalk[2]+z*.02],.108,.024,0xa28052);
      } else {
        for(let p=0;p<5;p++) {
          const a=p*tau/5+angle;
          leaf(stalk,[stalk[0]+Math.cos(a)*.18,height+.05,stalk[2]+Math.sin(a)*.18],.082,.022,0xf4dfb0);
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

const grassPalettes = {
  meadow:[0x9a9a5e,0xb2a667,0x839354,0x9d934e], south:[0xb7a45b,0xb6a771,0xaca05b,0xceac66],
  woods:[0x5d7c46,0x78905a,0x6f8849,0x88995e], pines:[0x647d57,0x789063,0x587856,0x819060],
  marsh:[0x76964e,0x8d9d54,0x609054,0x87924c], snow:[0xa4afaa,0xbabbb0,0x869585,0x8ca382],
  rock:[0x8f8f62,0x878a69,0xa49772,0x8e865b], lava:[0x8f836a,0x7c7f5b,0x907956,0x7e735c],
  dunes:[0xb0a471,0x9c9863,0xc1aa73,0x9a9b75], sand:[0x9fa068,0xb6aa77,0x889a63,0x9f9563],
};

function understory(scene, grass, assets) {
  const clumps=[], fern=[], reed=[], blooms=[], succulent=[];
  for(const plant of grass) {
    const { x,y,forest,height,tone,phase,cover,kind }=plant;
    const colors=grassPalettes[kind] ?? grassPalettes[cover] ?? grassPalettes.meadow;
    const color=colors[Math.floor(tone*colors.length)];
    const width=2.3+height*.27;
    const length=4.1+height*(forest?1.09:cover==="meadow"?1.34:.96);
    clumps.push([x,0,y,width,length,width*.91,color,phase]);
    if(forest && tone<assets.fernDensity) fern.push([x,.1,y,16,12+height*.57,15,0xadc68a,phase]);
    if(cover==="marsh" && tone<.14) reed.push([x,.1,y,13,17+height*.82,12,0xc4b17e,phase]);
    if((cover==="meadow" || cover==="sand" || cover==="snow") && tone>.94) {
      blooms.push([x,.1,y,8,7+height*.67,8,kind==="south"?0xffcf5a:cover==="snow"?0xc8c4ff:tone>.975?0xe0aedb:0xf7edab,phase]);
    }
    if((cover==="dunes" || cover==="lava") && tone>.60) succulent.push([x,.1,y,11,8+height*.34,10,0xb2ad8c,phase]);
  }
  batch(scene,assets.grass,clumps,THREE.DoubleSide,assets.herbs);
  batch(scene,assets.fern,fern,THREE.DoubleSide,assets.herbs);
  batch(scene,assets.reed,reed,THREE.DoubleSide,assets.herbs);
  batch(scene,assets.bloom,blooms,THREE.DoubleSide,assets.herbs);
  batch(scene,assets.succulent,succulent,THREE.DoubleSide,assets.herbs);
}

function strataGeometry() {
  const geometry=new THREE.IcosahedronGeometry(1,1);
  const position=geometry.attributes.position, colors=[];
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const terrace=Math.round((y+x*.19)*4)/4-x*.19;
    const edge=1+.19*Math.sin(x*17+z*11);
    position.setXYZ(i,x*edge,y*.33+terrace*.67,z*(2-edge));
    const tone=.82+.14*Math.cos(terrace*14)+.04*Math.sin(x*13+z*17);
    colors.push(tone,tone,tone*.96);
  }
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function scatterGround(parent, col, row, land, random, assets) {
  const rocks = [], strata = [], plants = [], crystals = [];
  const { tileSize } = land;
  for (let i = 0; i < 49; i++) {
    const x = (col + random()) * tileSize, z = (row + random()) * tileSize;
    const h = land.heightAt(x, z), kind = land.regionAt(x, z);
    const cover = land.habitats[kind].cover;
    const direction = random() * tau;
    const size = 3 + random() ** 2 * 16;
    const aboveWater=h-land.waterLevel;
    if (aboveWater < 0) {
      if (aboveWater > -220 && i % 3 === 0) {
        rocks.push([x, 1, z, size * 1.75, size * .7, size, 0x536c64, direction]);
        plants.push([x, 0, z, 8, 15 + random() * 20, 7, aboveWater > -22 ? 0xa3b57a : 0x72945a, direction]);
      }
      continue;
    }
    if (land.roadGap(x, z) < 57) continue;
    if ((cover==="marsh" || cover==="sand") && aboveWater < 23 && i%2===0) {
      for(let j=0;j<4;j++) {
        const px=x + Math.cos(direction+j*2.3)*j*11, pz=z + Math.sin(direction+j*2.3)*j*11;
        if(Math.abs(land.heightAt(px,pz)-land.waterLevel)<36 && land.roadGap(px,pz)>57) {
          plants.push([px,.1,pz,10,21+random()*22,11,0xcbd29d,direction+j*.7]);
        }
      }
    }
    const rock = cover === "lava" || cover === "rock" || cover === "cave";
    const tint = cover === "lava" ? 0x534949 : cover === "dunes" ? 0xb28663 : cover === "snow" ? 0xb5c3c4 :
      cover === "cave" ? 0x696574 : cover === "woods" ? 0x73735d : cover === "marsh" ? 0x687466 : 0x8b877b;
    if (i % 2 === 0 || rock) rocks.push([x, size * .08, z, size * 1.48, size * .58, size, tint, direction, (random()-.5)*.28]);
    if ((rock && i % 9 === 0) || (cover === "dunes" && i % 12 === 0)) {
      const layers = 3 + Math.floor(random() * 2);
      const foot = cover === "dunes" ? 30 : 23;
      for (let tier = 0; tier < layers; tier++) {
        const scale = foot + random() * 10 - tier * 4;
        const bed = 3 + tier * (cover === "lava" ? 10 : 8);
        strata.push([x + tier * 2.8, bed, z - tier * 2.4,
          scale * 1.44, scale * .59, scale, cover === "dunes" && tier % 2 ? 0xcda784 : tint, direction, .12]);
      }
    }
    if ((kind === "gorge" || kind === "cave" || kind === "crystal") && i % 8 === 0) {
      for (let point = 0; point < 3; point++) {
        const r = 9 + random() * 10;
        crystals.push([x + random() * 30, r, z + random() * 24, r * .40, r * (1.25 + random()), r * .41,
          kind === "cave" ? 0x8599c5 : kind === "crystal" ? 0xcfe9f0 : 0x579abf, direction + point, .39 - point * .34]);
      }
    }
  }
  batch(parent, stone, rocks, THREE.FrontSide, assets.stone);
  batch(parent, assets.slab, strata, THREE.FrontSide, assets.strata);
  batch(parent, assets.reed, plants, THREE.DoubleSide, assets.herbs);
  batch(parent, assets.crystal, crystals, THREE.FrontSide, assets.mineral);
}

export function buildWilds(scene, land, tileTrees, nightfall, mobile) {
  const wind = { time: { value: 0 }, hunter: { value: new THREE.Vector2() }, beast: { value: new THREE.Vector2() } };
  scene.background = new THREE.Color(0xc2d3d9);
  scene.fog = new THREE.FogExp2(0xb4c9d0, .00046);
  const waterTime = { value: 0 }, underwater = { value: 0 };
  const sky = addSky(scene, sunDirection, waterTime, scene.fog.color);
  const skyFill = new THREE.HemisphereLight(0xd4e6fb, 0xa08b76, 1.49);
  const moonlight = new THREE.Color(0x92b6ed), sunlight = new THREE.Color(0xffe7c6);
  const nightFog = new THREE.Color(0x415471), dayFog = new THREE.Color(0xb4c9d0);
  const shallows = new THREE.Color(0x2d7388), abyss = new THREE.Color(0x123b57);
  const caveFog = new THREE.Color(0x394655);
  const climateFog = {
    lava: new THREE.Color(0xb6a7a3), dunes: new THREE.Color(0xd1b79a),
    marsh: new THREE.Color(0xa7b6ac), snow: new THREE.Color(0xc6d8e5),
  };
  const regionalFog = dayFog.clone();
  let dryDensity = .00046;
  scene.add(skyFill);
  const sun = new THREE.DirectionalLight(sunlight, 2.52);
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -350, right: 350, top: 350, bottom: -350, near: 60, far: 1350 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00021;
  sun.shadow.normalBias = 1.15;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const caveLight = new THREE.PointLight(0xc4cfe1, 8.8, 1160, .35);
  scene.add(caveLight);
  const terrain = makeGroundMaterial(waterTime, land.waterLevel);
  const roofMaterial = terrain.clone();
  roofMaterial.onBeforeCompile = terrain.onBeforeCompile;
  roofMaterial.color.set(0xc1b9b4);
  roofMaterial.side = THREE.DoubleSide;
  const palette = Object.fromEntries(Object.entries(land.habitats).map(([key, habitat]) => [key, new THREE.Color(habitat.ground)]));
  const landmarks = settlementLandmarks(scene, land);
  const water = addWater(scene, land, sunDirection, waterTime, underwater, sky.material.uniforms.night);
  const herbs = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  herbs.userData.receiveShadow = false;
  addWind(herbs, wind);
  const assets = {
    woodland: woodlandAssets(barkTexture(), mobile),
    grass: blades(30, mobile ? 4 : 6, 1.35, mobile),
    fern: floraGeometry("fern",mobile), fernDensity: mobile ? .075 : .11,
    reed: floraGeometry("reed"), bloom: floraGeometry("bloom"), succulent: floraGeometry("succulent"), herbs,
    slab: strataGeometry(), crystal: new THREE.OctahedronGeometry(1),
    stone: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    strata: new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),
    mineral: new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x243748, emissiveIntensity: .36 }),
  };
  let contact, contactPlane;
  if (mobile) {
    const image = document.createElement("canvas");
    image.width = image.height = 32;
    const ink = image.getContext("2d");
    const fade = ink.createRadialGradient(16, 16, 1, 16, 16, 16);
    fade.addColorStop(0, "#171e18a2");
    fade.addColorStop(.53, "#171e1852");
    fade.addColorStop(1, "#171e1800");
    ink.fillStyle = fade;
    ink.fillRect(0, 0, 32, 32);
    contact = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(image), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1,
    });
    contact.userData.receiveShadow = false;
    contactPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  const { tileSize } = land;
  const range = mobile ? 4290 : 4750;
  const fullRange = mobile ? 1370 : 1840;
  const grasses = mobile ? 1240 : 1740;
  const nearTrees = mobile ? 910 : 1240;
  const farTrees = mobile ? 2500 : 2690;
  const loaded = new Map();
  let previousCol, previousRow, terrainQueue = [];

  function removeGround(entry) {
    scene.remove(entry.patch);
    entry.patch.geometry.dispose();
    if (entry.roof) {
      scene.remove(entry.roof);
      entry.roof.geometry.dispose();
    }
  }

  function unload(entry) {
    removeGround(entry);
    for (const group of [entry.woods, entry.details]) {
      if (!group) continue;
      group.traverse(mesh => {
        if (!mesh.isInstancedMesh) return;
        if (!mesh.userData.sharedMaterial) mesh.material.dispose();
        mesh.dispose();
      });
      scene.remove(group);
    }
  }

  function loadTerrain(col, row, resolution) {
    const key = col + "," + row;
    const previous = loaded.get(key);
    if (previous?.resolution === resolution) return;
    const ground = groundPatch(land, col, row, resolution, terrain, roofMaterial, palette);
    if (previous) removeGround(previous);
    scene.add(ground.patch);
    if (ground.roof) scene.add(ground.roof);
    loaded.set(key, { col, row, x: (col + .5) * tileSize, z: (row + .5) * tileSize,
      ...previous, ...ground, resolution });
  }

  function growDetails(entry) {
    const { col, row } = entry;
    const random = randomSequence(92187 ^ Math.imul(col, 69371) ^ Math.imul(row, 49123));
    const group = new THREE.Group();
    group.userData.heightAt = land.heightAt;
    const grass = [];
    const center = land.regionAt(entry.x, entry.z);
    const density = land.habitats[center].herbs;
    const attempts = density < .12 ? 130 : 490;
    const posts=land.camps.filter(camp=>Math.abs(entry.x-camp.board.x)<tileSize && Math.abs(entry.z-camp.board.y)<tileSize);
    for (let j = 0; j < attempts; j++) {
      const x = (col + random()) * tileSize, y = (row + random()) * tileSize;
      if (land.heightAt(x, y) <= land.waterLevel || land.roadGap(x, y) < 48) continue;
      if(posts.some(camp=>Math.hypot(x-camp.board.x,y-camp.board.y)<105)) continue;
      const kind = land.regionAt(x, y);
      const patch=.77+.21*Math.sin(x*.014+Math.sin(y*.008))*Math.cos(y*.017-Math.sin(x*.006));
      if (random() > land.habitats[kind].herbs*patch) continue;
      const cover = land.habitats[kind].cover;
      const range = cover === "marsh" ? 25 : cover === "snow" || cover === "lava" ? 8 : kind === "south" ? 19 : 13;
      grass.push({ x, y, kind, cover, forest: cover === "woods" || cover === "pines", height: 5 + random() * range,
        tone: random(), phase: random() * tau });
    }
    understory(group, grass, assets);
    scatterGround(group, col, row, land, random, assets);
    entry.details = group;
    scene.add(group);
  }

  function growTrees(entry, gap) {
    const group = new THREE.Group();
    group.userData.heightAt = land.heightAt;
    const trees = tileTrees(entry.col, entry.row);
    entry.far = gap > nearTrees;
    growWoodland(group, trees, randomSequence(94761 ^ Math.imul(entry.col, 73856093) ^
      Math.imul(entry.row, 19349663)), assets.woodland, batch, land, entry.far);
    if (contact && trees.length) {
      batch(group, contactPlane, trees.map(tree => [
        tree.x, .8, tree.y, tree.radius * 4.2, 1, tree.radius * 4.2, 0xffffff,
      ]), THREE.FrontSide, contact);
      entry.contact = group.children[group.children.length - 1];
      entry.contact.visible = gap < 1190;
    }
    entry.woods = group;
    scene.add(group);
  }

  function viewTiles(player) {
    const col = Math.floor(player.x / tileSize), row = Math.floor(player.y / tileSize);
    if (previousCol !== col || previousRow !== row) {
      const abrupt = previousCol === undefined || Math.abs(col - previousCol) + Math.abs(row - previousRow) > 2;
      previousCol = col;
      previousRow = row;
      for (const [key, entry] of loaded) {
        if (Math.hypot(entry.x - player.x, entry.z - player.y) < range + 425) continue;
        unload(entry);
        loaded.delete(key);
      }
      terrainQueue = [];
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const distance = Math.hypot((col + dx + .5) * tileSize - player.x, (row + dy + .5) * tileSize - player.y);
          if (distance <= range && !loaded.has((col + dx) + "," + (row + dy))) terrainQueue.push({ col: col + dx, row: row + dy, distance });
        }
      }
      terrainQueue.sort((a, b) => a.distance - b.distance);
      if (abrupt) {
        // Fill the horizon with coarse patches first. Only the ground around the hunter
        // needs the collision grid's full resolution on this frame.
        for (const entry of terrainQueue.splice(0)) loadTerrain(entry.col, entry.row, entry.distance < 1030 ? 1 : 4);
      }
    }
    const arriving = terrainQueue.shift();
    if (arriving) loadTerrain(arriving.col, arriving.row, arriving.distance < fullRange ? 1 : 4);
    let addTrees = null, addDetails = null, refine = null, simplify = null, waterInView = false;
    for (const entry of loaded.values()) {
      const gap = Math.hypot(entry.x - player.x, entry.z - player.y);
      const visible = gap <= range + 130;
      entry.patch.visible = visible;
      if (entry.roof) entry.roof.visible = visible;
      waterInView ||= visible && entry.wet;
      if (entry.resolution > 1 && gap < fullRange && (!refine || refine.gap > gap)) refine = { entry, gap };
      if (entry.resolution === 1 && gap > fullRange + 570 && (!simplify || simplify.gap < gap)) simplify = { entry, gap };
      if (entry.woods) {
        entry.woods.visible = gap <= farTrees + 170;
        const far = gap > nearTrees;
        if (entry.far !== far) {
          entry.far = far;
          for (const mesh of entry.woods.children) {
            const tree = mesh.userData.treeGeometry;
            if (tree) {
              mesh.geometry = far ? tree.userData.distant : tree;
              mesh.castShadow = !mobile && !far && Boolean(mesh.material.userData.castShadow);
            }
          }
        }
        if (entry.contact) entry.contact.visible = gap < 1190;
      } else if (gap <= farTrees && (!addTrees || addTrees.gap > gap)) addTrees = { entry, gap };
      if (entry.details) entry.details.visible = gap <= grasses + 95;
      else if (gap <= grasses && (!addDetails || addDetails.gap > gap)) addDetails = { entry, gap };
    }
    water.mesh.visible = waterInView || player.swimming;
    if (water.mesh.visible) water.update(player);
    if (arriving) return;
    if (addTrees && addTrees.gap < tileSize * .73) {
      growTrees(addTrees.entry, addTrees.gap);
    } else if (refine) {
      loadTerrain(refine.entry.col, refine.entry.row, 1);
    } else if (addTrees && (!addDetails || addTrees.gap <= addDetails.gap)) {
      growTrees(addTrees.entry, addTrees.gap);
    } else if (addDetails) growDetails(addDetails.entry);
    else if (simplify) loadTerrain(simplify.entry.col, simplify.entry.row, 4);
  }

  return {
    heightAt: land.heightAt,
    update(camera, player, beast, time) {
      sky.position.copy(camera.position);
      const night = nightfall(time);
      const below = camera.position.y < land.waterLevel && land.waterDepth(camera.position.x, camera.position.z) > 0;
      const underRock = land.ceilingAt(player.x, player.y) !== null;
      const cover = land.habitats[land.regionAt(player.x, player.y)].cover;
      const depth = below ? THREE.MathUtils.smoothstep(land.waterLevel - camera.position.y, 0, 430) : 0;
      underwater.value = Number(below);
      sky.material.uniforms.night.value = night;
      sky.visible = !below && !underRock;
      skyFill.intensity = underRock ? 1.23 : (1.49 - night * .52) * (below ? .93 - .15 * depth : 1);
      sun.intensity = underRock ? .45 : (2.52 - night * 1.72) * (below ? .72 - .39 * depth : 1);
      sun.color.copy(sunlight).lerp(moonlight, night);
      if (below) scene.fog.color.copy(shallows).lerp(abyss, depth).multiplyScalar(1 - .42 * night);
      else if (underRock) scene.fog.color.copy(caveFog);
      else {
        regionalFog.lerp(climateFog[cover] ?? dayFog, .095);
        scene.fog.color.copy(regionalFog).lerp(nightFog, night);
      }
      const density = cover === "marsh" || cover === "lava" ? .00059 : cover === "dunes" ? .00043 : .00046;
      dryDensity += (density - dryDensity) * .095;
      scene.fog.density = below ? .00128 + depth * .0011 : underRock ? .0011 : dryDensity;
      scene.background.copy(scene.fog.color);
      caveLight.visible = underRock;
      if (underRock) caveLight.position.set(player.x, player.elevation + 106, player.y);
      waterTime.value = time;
      viewTiles(player);
      for (const landmark of landmarks) landmark.group.visible = Math.hypot(player.x - landmark.x, player.y - landmark.z) < 2420;
      wind.time.value = time;
      wind.hunter.value.set(player.x, player.y);
      wind.beast.value.set(beast?.x ?? 1e6, beast?.y ?? 1e6);
      const x = Math.round(player.x / 9) * 9, z = Math.round(player.y / 9) * 9;
      sun.target.position.set(x, land.heightAt(x, z), z);
      sun.position.copy(sun.target.position).addScaledVector(sunDirection, 720);
    },
  };
}
