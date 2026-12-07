import * as THREE from "./vendor/three.module.min.js";
import { woodlandAssets, growWoodland } from "./woodland.js?v=performance1";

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

function makeGroundMaterial(waterTime, waterLevel) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const detail = new THREE.TextureLoader().load(new URL("./assets/meadow.webp", import.meta.url).href);
  detail.colorSpace = THREE.SRGBColorSpace;
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = 4;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.soilDetail = { value: detail };
    shader.uniforms.waterTime = waterTime;
    shader.uniforms.waterLevel = { value: waterLevel };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float heat; varying vec3 fieldPoint; varying float molten;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nfieldPoint = position; molten = heat;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      uniform sampler2D soilDetail;
      uniform float waterTime;
      uniform float waterLevel;
      varying vec3 fieldPoint;
      varying float molten;
    `).replace("#include <map_fragment>", `
      #include <map_fragment>
      vec3 textureGrain = texture2D(soilDetail, fieldPoint.xz / 137.0).rgb;
      float grain = dot(textureGrain, vec3(.299, .587, .114));
      diffuseColor.rgb *= clamp(.69 + 1.25 * grain, .68, 1.27);
      if (fieldPoint.y < waterLevel) {
        vec2 p = fieldPoint.xz * .067;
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
      totalEmissiveRadiance += vec3(1.0,.26,.038) * smoothstep(.21,.86,molten) * (.27 + .87 * pow(crust, 5.0));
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
  const position = [], normals = [], colors = [], heat = [], indices = [];
  const roofPosition = [], roofVisible = [];
  const normal = new THREE.Vector3();
  const tone = new THREE.Color();
  const gravel = new THREE.Color("#ae9169");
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
    tone.copy(palette[kind]);
    if (fine) {
      const left = i > 0 ? heights[at - 1] : land.heightAt(x - step, z);
      const right = i < tilesPerSide ? heights[at + 1] : land.heightAt(x + step, z);
      const top = j > 0 ? heights[at - stride] : land.heightAt(x, z - step);
      const bottom = j < tilesPerSide ? heights[at + stride] : land.heightAt(x, z + step);
      normal.set((left - right) / (2 * step), 1, (top - bottom) / (2 * step)).normalize();
      normals.push(normal.x, normal.y, normal.z);
      tone.lerp(palette[land.regionAt(x + 178, z - 134)], .21)
        .lerp(palette[land.regionAt(x - 161, z + 142)], .19);
    }
    const road = land.nearestRoad(x, z);
    if (h >= land.waterLevel && road && kind !== "cave") {
      const edge = 1 - THREE.MathUtils.smoothstep(road.gap, road.width * .31, road.width * 1.43);
      tone.lerp(gravel, edge * (road.line.main ? .80 : .63));
    }
    const ember = land.lavaHeat(x, z);
    heat.push(ember);
    if (ember > 0) tone.lerp(basalt, .53 * ember).lerp(molten, ember * .53);
    if (fine) {
      const cliff = THREE.MathUtils.smoothstep(1 - normal.y, .066, .40);
      tone.lerp(darkRock, cliff * (land.habitats[kind].cover === "snow" ? .71 : .46));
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
  geometry.setAttribute("heat", new THREE.Float32BufferAttribute(heat, 1));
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

function understory(scene, grass, assets) {
  const clumps = [];
  const scrub = [];
  const flowers = [];
  const lawn = [0x92945e, 0x99874e, 0xb4a56b, 0x91894f, 0x7f874f, 0xa49353];
  const shade = [0x55745b, 0x6f8865, 0x708457, 0x53704e, 0x888351, 0x53785e];
  grass.forEach((plant, i) => {
    const forest = plant.forest;
    const palette = forest ? shade : lawn;
    if (i % 5 !== 0) {
      const length = 3.9 + plant.height * (forest ? 1.16 : 1.51);
      clumps.push([plant.x, 0, plant.y, 2.3 + plant.height * 0.29, length,
        3.0 + plant.height * 0.25, palette[Math.floor(plant.tone * palette.length)], plant.phase]);
    }
    if (forest && i % 19 === 0) {
      scrub.push([plant.x, 0.05, plant.y, 14, 18 + plant.height * 0.55, 13, 0x5e7c50, plant.phase]);
    }
    if (!forest && i % 37 === 0) {
      const height = 4 + plant.height;
      flowers.push([plant.x, height, plant.y, 1.2, 2.1, 1.2, i % 2 ? 0xf8d68c : 0xb797b1, plant.phase]);
      flowers.push([plant.x + 2, height - 2, plant.y + 1.2, 1.1, 1.6, 1.1, i % 2 ? 0xe9bd78 : 0xa980a7, plant.phase]);
    }
  });
  batch(scene, assets.grass, clumps, THREE.DoubleSide, assets.herbs);
  batch(scene, assets.scrub, scrub, THREE.DoubleSide, assets.herbs);
  batch(scene, stone, flowers, THREE.FrontSide, assets.flowers);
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
    if (h < land.waterLevel) {
      if (h > land.waterLevel - 260 && i % 3 === 0) {
        rocks.push([x, 1, z, size * 1.75, size * .7, size, 0x536c64, direction]);
        plants.push([x + size, 0, z, 8, 17 + random() * 23, 7, 0x507345, direction]);
      }
      continue;
    }
    if (land.roadGap(x, z) < 57) continue;
    const rock = cover === "lava" || cover === "rock" || cover === "cave";
    const tint = cover === "lava" ? 0x57505a : cover === "dunes" ? 0xb17b53 :
      cover === "snow" ? 0x9dabb0 : cover === "cave" ? 0x6a666c : 0x818279;
    if (i % 2 === 0 || rock) rocks.push([x, size * .11, z, size * 1.48, size * .58, size, tint, direction]);
    if ((rock && i % 9 === 0) || (cover === "dunes" && i % 12 === 0)) {
      const layers = 3 + Math.floor(random() * 3);
      const foot = cover === "dunes" ? 32 : 21;
      for (let tier = 0; tier < layers; tier++) {
        const scale = foot + random() * 15 - tier * 4;
        strata.push([x + tier * 4, 3 + tier * (cover === "lava" ? 15 : 10), z - tier * 3,
          scale * 1.44, scale * .57, scale, cover === "dunes" && tier % 2 ? 0xc79a68 : tint, direction, .13]);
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
  batch(parent, assets.slab, strata, THREE.FrontSide, assets.stone);
  batch(parent, assets.grass, plants, THREE.DoubleSide, assets.aquatic);
  batch(parent, assets.crystal, crystals, THREE.FrontSide, assets.mineral);
}

function atmosphere(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3550, 30, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sunDirection: { value: sunDirection }, night: { value: 0 } },
    vertexShader: `
      varying vec3 sight;
      void main() {
        sight = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 sight;
      uniform vec3 sunDirection;
      uniform float night;
      float jitter(vec2 p) { return fract(sin(dot(p, vec2(39.19, 67.31))) * 12743.43); }
      float noise(vec2 p) {
        vec2 f = fract(p), i = floor(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(jitter(i), jitter(i + vec2(1, 0)), f.x),
                   mix(jitter(i + vec2(0, 1)), jitter(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 ray = normalize(sight);
        float elevation = max(ray.y, 0.0);
        float towardsSun = max(dot(ray, sunDirection), 0.0);
        vec3 horizon = mix(vec3(0.50, 0.66, 0.76), vec3(0.99, 0.83, 0.61), pow(towardsSun, 4.0));
        vec3 color = mix(horizon, vec3(0.10, 0.29, 0.47), pow(elevation, 0.61));
        vec2 pos = ray.xz / (0.33 + elevation) * vec2(10.0, 8.0);
        float clouds = noise(pos) * 0.6 + noise(pos * 2.05) * 0.28 + noise(pos * 4.1) * 0.12;
        float cover = smoothstep(0.50, 0.73, clouds) * smoothstep(0.035, 0.23, elevation);
        color = mix(color, mix(vec3(0.75, 0.81, 0.88), vec3(0.99, 0.88, 0.66), pow(towardsSun, 6.0)), cover * 0.83);
        color += vec3(1.0, 0.82, 0.48) * (pow(towardsSun, 31.0) * 0.22 + smoothstep(0.9991, 0.99966, towardsSun) * 1.4);
        vec3 moonAxis = normalize(vec3(-0.54, 0.48, 0.69));
        float moonward = max(dot(ray, moonAxis), 0.0);
        vec3 dusk = mix(vec3(.11, .16, .23), vec3(.022, .046, .11), pow(elevation, .62));
        dusk += vec3(.60,.73,.94) * (pow(moonward, 43.0)*.13 + smoothstep(.9992,.99957,moonward)*.95);
        vec2 stars = ray.xz / (.18 + elevation) * 310.0;
        float pin = step(.996, jitter(floor(stars))) * (1.0 - smoothstep(.02,.20,length(fract(stars)-.5)));
        dusk += vec3(.73,.79,.88) * pin * smoothstep(.13,.37,elevation) * (1.0 - cover);
        gl_FragColor = vec4(mix(color, dusk, night), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  return sky;
}

function addWater(scene, land, time, underwater) {
  const material = new THREE.MeshLambertMaterial({ color: 0x4395ae, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, forceSinglePass: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = time;
    shader.uniforms.underwater = underwater;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 shore;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nshore = (modelMatrix * vec4(position, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      varying vec2 shore;
      uniform float waterTime;
      uniform float underwater;
    `).replace("#include <color_fragment>", `
      #include <color_fragment>
      float swell = sin(shore.x * .010 + shore.y * .016 - waterTime * .78);
      float crosswave = sin(shore.y * .075 - shore.x * .026 + waterTime * 1.2 + swell * .86);
      float ripple = pow(.5 + .5 * crosswave, 8.0) * (.60 + .40 * swell);
      diffuseColor.rgb *= .81 + ripple * .45 + swell * .10;
      diffuseColor.rgb += ripple * vec3(.09, .11, .11) + vec3(.025,.083,.13) * underwater;
      diffuseColor.a = mix(.63, .53, underwater);
    `);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(land.bounds.width + 10400, land.bounds.height + 10400).rotateX(-Math.PI / 2), material);
  mesh.position.y = land.waterLevel;
  scene.add(mesh);
  return mesh;
}

function settlementLandmarks(scene, land) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const peak = new THREE.CylinderGeometry(0, .72, 1, 4, 1);
  const column = new THREE.CylinderGeometry(.42, .5, 1, 10);
  return land.settlements.map(({ x, z, walls, roofs, towers }) => {
    const group = new THREE.Group();
    group.userData.heightAt = land.heightAt;
    batch(group, box, walls);
    batch(group, peak, roofs);
    batch(group, column, towers);
    scene.add(group);
    return { group, x, z };
  });
}

export function buildWilds(scene, land, tileTrees, nightfall, mobile) {
  const wind = { time: { value: 0 }, hunter: { value: new THREE.Vector2() }, beast: { value: new THREE.Vector2() } };
  scene.background = new THREE.Color(0xc2d3d9);
  scene.fog = new THREE.FogExp2(0xb4c9d0, .00053);
  const sky = atmosphere(scene);
  const skyFill = new THREE.HemisphereLight(0xd4e6fb, 0xaf9375, 1.76);
  const moonlight = new THREE.Color(0x92b6ed), sunlight = new THREE.Color(0xffe3b5);
  const nightFog = new THREE.Color(0x415471), dayFog = new THREE.Color(0xb4c9d0);
  const shallows = new THREE.Color(0x2d7388), abyss = new THREE.Color(0x123b57);
  const caveFog = new THREE.Color(0x394655);
  const climateFog = {
    lava: new THREE.Color(0xb6a7a3), dunes: new THREE.Color(0xd1b79a),
    marsh: new THREE.Color(0xa7b6ac), snow: new THREE.Color(0xc6d8e5),
  };
  const regionalFog = dayFog.clone();
  let dryDensity = .00053;
  const waterTime = { value: 0 }, underwater = { value: 0 };
  scene.add(skyFill);
  const sun = new THREE.DirectionalLight(0xffe3b5, 2.65);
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
  const roofMaterial = new THREE.MeshLambertMaterial({ color: 0x625c5c, side: THREE.DoubleSide });
  const palette = Object.fromEntries(Object.entries(land.habitats).map(([key, habitat]) => [key, new THREE.Color(habitat.ground)]));
  const landmarks = settlementLandmarks(scene, land);
  const water = addWater(scene, land, waterTime, underwater);
  const herbs = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
  herbs.userData.receiveShadow = false;
  addWind(herbs, wind);
  const assets = {
    woodland: woodlandAssets(barkTexture()),
    grass: blades(30, mobile ? 4 : 6, 1.35, mobile), scrub: blades(96, mobile ? 5 : 8, 2.4, mobile),
    herbs, flowers: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    slab: new THREE.IcosahedronGeometry(1, 1), crystal: new THREE.OctahedronGeometry(1),
    stone: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    mineral: new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x243748, emissiveIntensity: .36 }),
    aquatic: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  };
  assets.flowers.userData.receiveShadow = false;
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
    for (let j = 0; j < attempts; j++) {
      const x = (col + random()) * tileSize, y = (row + random()) * tileSize;
      if (land.heightAt(x, y) <= land.waterLevel || land.roadGap(x, y) < 48) continue;
      const kind = land.regionAt(x, y);
      if (random() > land.habitats[kind].herbs) continue;
      const cover = land.habitats[kind].cover;
      grass.push({ x, y, forest: cover === "woods" || cover === "pines", height: 5 + random() * (cover === "marsh" ? 26 : 15),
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
      Math.imul(entry.row, 19349663)), assets.woodland, batch, entry.far);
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
    water.visible = waterInView || player.swimming;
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
      skyFill.intensity = underRock ? 1.23 : (1.76 - night * .79) * (below ? .82 - .16 * depth : 1);
      sun.intensity = underRock ? .45 : (2.65 - night * 1.85) * (below ? .68 - .39 * depth : 1);
      sun.color.copy(sunlight).lerp(moonlight, night);
      if (below) scene.fog.color.copy(shallows).lerp(abyss, depth).multiplyScalar(1 - .42 * night);
      else if (underRock) scene.fog.color.copy(caveFog);
      else {
        regionalFog.lerp(climateFog[cover] ?? dayFog, .095);
        scene.fog.color.copy(regionalFog).lerp(nightFog, night);
      }
      const density = cover === "marsh" || cover === "lava" ? .00067 : cover === "dunes" ? .00048 : .00053;
      dryDensity += (density - dryDensity) * .095;
      scene.fog.density = below ? .00165 + depth * .0011 : underRock ? .0011 : dryDensity;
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
