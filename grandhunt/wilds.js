import * as THREE from "./vendor/three.module.min.js";
import { createHeightfield, terrainShade } from "./landscape.js?v=zegrado-sea1";
import { woodlandAssets, growWoodland } from "./woodland.js?v=contours2";

const tau = Math.PI * 2;
const stone = new THREE.DodecahedronGeometry(1, 1);
const sunDirection = new THREE.Vector3(-0.38, 0.66, -0.63).normalize();

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const tileSize = 760;

function batch(parent, geometry, items, sides = THREE.FrontSide, sharedMaterial) {
  const material = sharedMaterial ?? new THREE.MeshLambertMaterial({ color: 0xffffff, side: sides, vertexColors: geometry.hasAttribute("color") });
  const tiles = parent.userData.tiles;
  const buckets = new Map();
  for (const item of items) {
    const col = tiles ? Math.floor(item[0] / tileSize) : 0;
    const row = tiles ? Math.floor(item[2] / tileSize) : 0;
    const key = col + "," + row;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
    if (tiles && !tiles.has(key)) {
      const tile = new THREE.Group();
      tile.userData.centerX = (col + 0.5) * tileSize;
      tile.userData.centerZ = (row + 0.5) * tileSize;
      tiles.set(key, tile);
      parent.add(tile);
    }
  }
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [key, entries] of buckets) {
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    entries.forEach(([x, y, z, sx, sy, sz, color, yaw = 0, tilt = 0], i) => {
      transform.position.set(x, y + (parent.userData.heightAt?.(x,z) ?? 0), z);
      transform.scale.set(sx, sy, sz);
      transform.rotation.set(0, yaw, tilt, "YXZ");
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = !!sharedMaterial;
    mesh.castShadow = sharedMaterial?.userData.castShadow ?? false;
    mesh.userData.sharedMaterial = !!sharedMaterial;
    if (geometry.userData.distant) mesh.userData.treeGeometry = geometry;
    (tiles?.get(key) ?? parent).add(mesh);
  }
  return { material };
}

function groundMesh(scene, texture, surroundings, field) {
  const { minX, minY, width, height } = surroundings;
  const { cols, rows, samples } = field;
  const dx=width/cols, dz=height/rows, stride=cols+1;
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, map: texture, vertexColors:true });
  const count=24;
  const normal = new THREE.Vector3();
  // Subdivide rendering into patches while keeping exactly the same sampled
  // height and normals along all shared edges.
  for(let top=0;top<rows;top+=count) {
    for(let left=0;left<cols;left+=count) {
      const patchCols=Math.min(count,cols-left),patchRows=Math.min(count,rows-top);
      const position=[], uv=[], colors=[], normals=[], indices=[];
      for(let j=0;j<=patchRows;j++) {
        for(let i=0;i<=patchCols;i++) {
          const x=left+i,z=top+j;
          const px=minX+x*dx,pz=minY+z*dz,h=samples[z*stride+x];
          position.push(px,h,pz);
          uv.push(x/cols,1-z/rows);
          const tone=terrainShade(px,pz);
          const west=samples[z*stride+Math.max(0,x-1)],east=samples[z*stride+Math.min(x+1,cols)];
          const north=samples[Math.max(0,z-1)*stride+x],south=samples[Math.min(z+1,rows)*stride+x];
          normal.set((west-east)/(2*dx),1,(north-south)/(2*dz)).normalize();
          normals.push(normal.x,normal.y,normal.z);
          const exposed = THREE.MathUtils.smoothstep(1 - normal.y, 0.022, 0.123);
          colors.push(tone * (1 - exposed * 0.12), tone * (1 - exposed * 0.07), tone * (0.99 + exposed * 0.10));
          if(i<patchCols&&j<patchRows) {
            const a=j*(patchCols+1)+i,b=a+patchCols+1;
            indices.push(a,b,a+1,b,b+1,a+1);
          }
        }
      }
      const geometry=new THREE.BufferGeometry();
      for (const [name,data,size] of [["position",position,3],["uv",uv,2],["normal",normals,3],["color",colors,3]]) {
        geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
      }
      geometry.setIndex(indices);
      geometry.computeBoundingSphere();
      const patch=new THREE.Mesh(geometry,material);
      patch.receiveShadow=true;
      scene.add(patch);
    }
  }
  return material;
}

function paintCanopyShadows(canvas, trees) {
  const brush = canvas.getContext("2d");
  const direction = Math.atan2(-sunDirection.z, -sunDirection.x);
  for (const tree of trees) {
    const spread = tree.canopy * 0.8;
    const length = tree.height * 0.49;
    brush.save();
    brush.translate(tree.x, tree.y);
    const footShade = brush.createRadialGradient(0, 0, tree.radius * 0.35, 0, 0, tree.radius * 1.5);
    footShade.addColorStop(0, "#17251eb4");
    footShade.addColorStop(0.57, "#22352a63");
    footShade.addColorStop(1, "#22352a00");
    brush.fillStyle = footShade;
    brush.fillRect(-tree.radius * 1.5, -tree.radius * 1.5, tree.radius * 3, tree.radius * 3);
    brush.rotate(direction);
    brush.fillStyle = "#1b271e50";
    brush.fillRect(0, -tree.radius * 0.18, length * 0.63, tree.radius * 0.36);
    for (let tier = 0; tier < 3; tier++) {
      brush.save();
      brush.translate(length * (0.37 + tier * 0.35), Math.sin(tree.turn + tier) * spread * 0.12);
      brush.scale(length * (0.49 - tier * 0.045), spread * (0.93 - tier * 0.17));
      const shade = brush.createRadialGradient(0, 0, 0.22, 0, 0, 1);
      shade.addColorStop(0, "#273a3b70");
      shade.addColorStop(0.68, "#30434246");
      shade.addColorStop(1, "#26342800");
      brush.fillStyle = shade;
      brush.fillRect(-1, -1, 2, 2);
      brush.restore();
    }
    brush.restore();
  }
}

function terrainMaterial(scene, canvas, surroundings, trees, field, waterTime, waterLevel) {
  paintCanopyShadows(canvas, trees);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const paint = groundMesh(scene, map, surroundings, field);
  const loader = new THREE.TextureLoader();
  const detailWeight = { value: 0 };
  const detail = loader.load(new URL("./assets/meadow.webp", import.meta.url).href,
    () => { detailWeight.value = 0.67; },
    undefined,
    () => { detailWeight.value = 0; });
  detail.colorSpace = THREE.SRGBColorSpace;
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = 4;
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.meadow = { value: detail };
    shader.uniforms.meadowWeight = detailWeight;
    shader.uniforms.meadowRepeat = { value: new THREE.Vector2(surroundings.width / 130, surroundings.height / 130) };
    shader.uniforms.waterTime = waterTime;
    shader.uniforms.waterLevel = { value: waterLevel };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float groundHeight;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ngroundHeight = position.y;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_pars_fragment>", `
      #include <map_pars_fragment>
      uniform sampler2D meadow;
      uniform float meadowWeight;
      uniform vec2 meadowRepeat;
      uniform float waterTime;
      uniform float waterLevel;
      varying float groundHeight;
    `).replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 groundUv = vMapUv * meadowRepeat;
      vec3 grain = texture2D(meadow, groundUv).rgb;
      float softness = dot(grain, vec3(0.299, 0.587, 0.114));
      float detail = clamp(0.55 + softness * 1.94, 0.57, 1.53);
      diffuseColor.rgb *= mix(1.0, detail, meadowWeight);
      if (groundHeight < waterLevel) {
        vec2 p = groundUv * 12.0;
        float crosslight = sin(p.x + 1.6 * sin(p.y * .74 - waterTime * .85) + waterTime)
          * sin(p.y - 1.7 * sin(p.x * .68 + waterTime * .53));
        float caustics = pow(.5 + .5 * crosslight, 11.0);
        float light = 1.0 - smoothstep(0.0, 342.0, waterLevel - groundHeight);
        diffuseColor.rgb *= mix(vec3(.68, .89, .94), vec3(.89, 1.02, 1.01), light);
        diffuseColor.rgb += caustics * light * vec3(.095, .18, .16);
      }
    `);
  };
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

function blades(seed, leafCount, spread) {
  const random = randomSequence(seed);
  const positions = [], colors = [], indices = [];
  const profile = [[0,.47],[.48,1],[.79,.62],[1,.025]];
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

function understory(scene, grass, inForest, wind, assets) {
  const clumps = [];
  const scrub = [];
  const flowers = [];
  const lawn = [0x92945e, 0x99874e, 0xb4a56b, 0x91894f, 0x7f874f, 0xa49353];
  const shade = [0x55745b, 0x6f8865, 0x708457, 0x53704e, 0x888351, 0x53785e];
  grass.forEach((plant, i) => {
    const forest = inForest(plant.x, plant.y);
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
  addWind(batch(scene, assets.grass, clumps, THREE.DoubleSide).material, wind);
  addWind(batch(scene, assets.scrub, scrub, THREE.DoubleSide).material, wind);
  batch(scene, stone, flowers);
}

function looseStone(scene, region, world, oldField, pathY, random, stoneTexture, trailGap, isWater, slab) {
  const rocks = [];
  const boulders = [];
  const gravel = [];
  const stoneColors = stoneTexture ? [0xd1d0c4, 0xbfcbd0, 0xd6c4a2, 0xbbc5bc] : [0x888b83, 0x777f80, 0x948876, 0x727872];
  const minX = region ? region.x : oldField.minX;
  const minZ = region ? region.y : oldField.minY;
  const width = region ? region.width : oldField.maxX - oldField.minX;
  const height = region ? region.height : oldField.maxY - oldField.minY;
  function fits(x, z) {
    if (!region) return true;
    const previous = x >= oldField.minX && x <= oldField.maxX && z >= oldField.minY && z <= oldField.maxY;
    return !previous && x >= world.minX && x <= world.maxX && z >= world.minY && z <= world.maxY;
  }
  const stones = region ? 37 : 1510;
  for (let i = 0; i < stones; i++) {
    const x = minX + random() * width, z = minZ + random() * height;
    if (!fits(x, z) || trailGap(x, z) < 45 || isWater(x, z)) continue;
    const size = (i % 16 === 0 ? 11 : 2.6) + random() * 6.7;
    const color = stoneColors[i % stoneColors.length];
    (size > 10 ? boulders : rocks).push([x, size * 0.13, z, size * 1.38, size * 0.53, size,
      color, random() * tau, (random() - 0.5) * 0.6]);
  }
  const pebbles = region ? 35 : 630;
  for (let i = 0; i < pebbles; i++) {
    const x = minX + random() * width;
    const z = pathY(x) + (random() - 0.5) * 117;
    if (z < minZ || z > minZ + height || !fits(x, z) || isWater(x, z)) continue;
    const size = 0.65 + random() * 2.8;
    gravel.push([x, size * 0.19, z, size * 1.16, size * 0.53, size * 0.87,
      i % 3 === 0 ? 0x8f8172 : 0xa79c84, random() * tau]);
  }
  batch(scene, stone, rocks).material.map = stoneTexture;
  batch(scene, stone, boulders).material.map = stoneTexture;
  batch(scene, slab, gravel);
  if (region) return;
  const shelves = [];
  for (const [x, z] of [[430, 356], [550, 778], [798, 395], [878, 726], [1064, 752], [1279, 737], [1550, 304], [1600, 2310], [2960, 1720], [3970, 2700], [4510, 2230], [4950, 2440], [5170, 1220], [5650, 2040], [5620, 2940], [5810, 2043], [5880, 3530]]) {
    for (let layer = 0; layer < 3; layer++) {
      shelves.push([x + layer * 7.7, -4 - layer * 1.4, z - layer * 5, 23 + layer * 9,
        15.3 + random() * 4.5, 15 + random() * 10, layer === 0 ? 0xc1c3b6 : 0xa5aca7, 0.31 + layer * 0.23, -0.23]);
    }
  }
  batch(scene, slab, shelves).material.map = stoneTexture;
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

function floatingSeeds(scene, world, random, terrainAt) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  const brush = sprite.getContext("2d");
  const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 15);
  glow.addColorStop(0, "#fff9dfff");
  glow.addColorStop(0.24, "#ffe5b3ad");
  glow.addColorStop(1, "#ffc88d00");
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 32, 32);
  const coordinates = new Float32Array(260 * 3);
  const seeds = Array.from({ length: 260 }, () => [random() * world.width, 10 + random() * 115,
    world.minY + random() * world.height, random() * tau, 2.5 + random() * 7]);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(coordinates, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  const material = new THREE.PointsMaterial({ color: 0xffd095, size: 5.9, transparent: true,
    map: new THREE.CanvasTexture(sprite), opacity: 0.53, depthWrite: false });
  const dust = new THREE.Points(geometry, material);
  dust.frustumCulled = false;
  scene.add(dust);
  return (time) => {
    seeds.forEach(([x, y, z, phase, speed], i) => {
      coordinates[i * 3] = world.minX + (x + time * speed) % world.width;
      coordinates[i * 3 + 2] = z + Math.cos(time * 0.41 + phase) * 12;
      coordinates[i * 3 + 1] = terrainAt(coordinates[i*3],coordinates[i*3+2]) + y + Math.sin(time * 0.79 + phase) * 8.3;
    });
    positions.needsUpdate = true;
  };
}

function seaSurfaceGeometry(coastline) {
  const rows = [0, 47, 118, 270, 520, 940, 1780, 3400, 6950];
  const vertices = [], normals = [], offshore = [], indices = [];
  const stride = coastline.length;
  rows.forEach((distance, row) => {
    coastline.forEach(([x, shore], col) => {
      vertices.push(x, 0, shore + distance);
      normals.push(0, 1, 0);
      offshore.push(distance);
      if (!row || !col) return;
      const corner = row * stride + col;
      const here = corner - stride;
      indices.push(here - 1, corner - 1, here, here, corner - 1, corner);
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("offshore", new THREE.Float32BufferAttribute(offshore, 1));
  geometry.setIndex(indices);
  return geometry;
}

function addWater(scene, geometry, level, time, underwater, ocean) {
  const water = new THREE.MeshLambertMaterial({ color: ocean ? 0x4395ae : 0x679eac,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
  water.customProgramCacheKey = () => ocean ? "sea-surface" : "lake-surface";
  water.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = time;
    shader.uniforms.underwater = underwater;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `
      #include <common>
      varying vec2 shore;
      ${ocean ? "attribute float offshore; varying float coastDistance;" : ""}
    `).replace("#include <begin_vertex>", `
      #include <begin_vertex>
      shore = position.xz;
      ${ocean ? "coastDistance = offshore;" : ""}
    `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      varying vec2 shore;
      uniform float waterTime;
      uniform float underwater;
      ${ocean ? "varying float coastDistance;" : ""}
    `).replace("#include <color_fragment>", `
      #include <color_fragment>
      float swell = sin(shore.x * .011 + shore.y * .018 - waterTime * .74);
      float crosswave = sin(shore.y * .079 - shore.x * .026 + waterTime * 1.2 + swell * .86);
      float ripple = pow(.5 + .5 * crosswave, 7.0) * (.64 + .36 * swell);
      diffuseColor.rgb *= .84 + ripple * .42 + swell * .09;
      diffuseColor.a = mix(.78, .59, underwater);
      ${ocean ? `
        float shoal = 1.0 - smoothstep(26.0, 695.0, coastDistance);
        float breaker = .5 + .5 * sin(coastDistance * .137 + waterTime * 1.65 + 1.8 * swell);
        float foam = pow(breaker, 12.0) * (1.0 - smoothstep(7.0, 105.0, coastDistance));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.145, .44, .41), shoal * .68);
        diffuseColor.rgb += vec3(.52, .61, .60) * foam * (.63 + .37 * crosswave);
        diffuseColor.a -= shoal * .27 * (1.0 - underwater);
      ` : ""}
      diffuseColor.rgb += vec3(.025, .083, .13) * underwater;
    `);
  };
  const mesh = new THREE.Mesh(geometry, water);
  mesh.position.y = level;
  scene.add(mesh);
}

function buildReefs(parent, world, sea, random, assets) {
  const boulders = [], fronds = [];
  for (let i = 0; i < 290; i++) {
    const x = world.minX + random() * world.width;
    const z = sea.shore(x) + 92 + random() * 1320;
    if (z >= world.maxY + 340) continue;
    const radius = 8 + random() ** 2 * 59;
    const yaw = random() * tau;
    boulders.push([x, -radius * .17, z, radius, radius * .52, radius * .66, i % 2 ? 0x556465 : 0x7b7867, yaw]);
    for (let j = 0; j < 7; j++) {
      const angle = yaw + tau * j / 7;
      const reach = radius + 8 + random() * 36;
      const sx = x + Math.cos(angle) * reach, sz = z + Math.sin(angle) * reach;
      if (sz < sea.shore(sx) + 54) continue;
      fronds.push([sx, 0, sz, 7, 14 + random() * 31, 8, j % 3 ? 0x405e49 : 0x6e7855, angle]);
    }
  }
  batch(parent, assets.slab, boulders);
  batch(parent, assets.grass, fronds, THREE.DoubleSide);
}

export function buildWilds(scene, canvas, world, surroundings, grass, trees, inForest, pathY, stoneTexture, trailGap, nearestTrail, lake, lakeRadius, lakeOutline, isWater, expandedTile, tileSize, oldField, camp, sea, nightfall = () => 0) {
  const random = randomSequence(7393);
  const wind = { time: { value: 0 }, hunter: { value: new THREE.Vector2() }, beast: { value: new THREE.Vector2() } };
  scene.background = new THREE.Color(0xc2d3d9);
  scene.fog = new THREE.FogExp2(0xb4c9d0, 0.00053);
  const sky = atmosphere(scene);
  const skyFill = new THREE.HemisphereLight(0xd4e6fb, 0xaf9375, 1.76);
  const moonlight = new THREE.Color(0x92b6ed), sunlight = new THREE.Color(0xffe3b5);
  const nightFog = new THREE.Color(0x415471), dayFog = new THREE.Color(0xb4c9d0);
  const shallows = new THREE.Color(0x2d7388), abyss = new THREE.Color(0x123b57);
  const waterTime = { value: 0 }, underwater = { value: 0 };
  scene.add(skyFill);
  const sun = new THREE.DirectionalLight(0xffe3b5, 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -350, right: 350, top: 350, bottom: -350, near: 60, far: 1350 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00021;
  sun.shadow.normalBias = 1.15;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  const field = createHeightfield(world, surroundings, lake, lakeRadius, nearestTrail, camp, sea);
  terrainMaterial(scene, canvas, surroundings, trees, field, waterTime, sea.level);
  const groundProps = new THREE.Group();
  groundProps.userData.tiles = new Map();
  groundProps.userData.heightAt = field.at;
  scene.add(groundProps);
  const assets = {
    woodland: woodlandAssets(barkTexture()),
    grass: blades(30, 6, 1.35), scrub: blades(96, 8, 2.4), slab: new THREE.IcosahedronGeometry(1, 1),
  };
  growWoodland(groundProps, trees, random, assets.woodland, batch);
  understory(groundProps, grass, inForest, wind, assets);
  looseStone(groundProps, null, world, oldField, pathY, random, stoneTexture, trailGap, isWater, assets.slab);
  buildReefs(groundProps, world, sea, randomSequence(10261), assets);
  const expanded = new Map();

  function detailFor(tile, distance) {
    const distant=distance>1260**2;
    if(tile.userData.distant===distant) return;
    tile.userData.distant=distant;
    for(const mesh of tile.children) {
      const geometry=mesh.userData.treeGeometry;
      if(!geometry) continue;
      mesh.geometry=distant?geometry.userData.distant:geometry;
      mesh.castShadow=!distant&&!!mesh.material.userData.castShadow;
    }
  }

  function updateExpanded(player) {
    const column = Math.floor(player.x / tileSize);
    const row = Math.floor(player.y / tileSize);
    let next = null;
    const visibleDistance = 2080;
    const visibleSquared = visibleDistance ** 2;
    const reach = Math.ceil(visibleDistance / tileSize);
    for (const [key, entry] of expanded) {
      const distance = (entry.x - player.x) ** 2 + (entry.z - player.y) ** 2;
      entry.node.visible = distance <= visibleSquared;
      if (distance > 3020 ** 2) {
        entry.node.traverse(mesh => {
          if (!mesh.isInstancedMesh) return;
          if (!mesh.userData.sharedMaterial) mesh.material.dispose();
          mesh.dispose();
        });
        scene.remove(entry.node);
        expanded.delete(key);
      }
    }
    for (let x = column - reach; x <= column + reach; x++) {
      for (let z = row - reach; z <= row + reach; z++) {
        const centerX = (x + 0.5) * tileSize;
        const centerZ = (z + 0.5) * tileSize;
        const distance = (centerX - player.x) ** 2 + (centerZ - player.y) ** 2;
        if (distance > visibleSquared || (next && distance >= next.distance)) continue;
        const key = x + "," + z;
        if (expanded.has(key)) continue;
        const tile = expandedTile(x, z);
        if (tile) next = { key, x, z, centerX, centerZ, distance, tile };
      }
    }
    if (!next) return;
    const node = new THREE.Group();
    const tileRandom = randomSequence(7823 ^ (next.x * 48299) ^ (next.z * 34483));
    node.userData.heightAt = field.at;
    understory(node, next.tile.grass, inForest, wind, assets);
    looseStone(node, next.tile, world, oldField, pathY, tileRandom, stoneTexture, trailGap, isWater, assets.slab);
    expanded.set(next.key, { node, x: next.centerX, z: next.centerZ });
    scene.add(node);
  }
  const lakeEdge = new THREE.Shape(lakeOutline.map(([x, y]) => new THREE.Vector2(x, -y)));
  addWater(scene, new THREE.ShapeGeometry(lakeEdge).rotateX(-Math.PI / 2), sea.level, waterTime, underwater, false);
  addWater(scene, seaSurfaceGeometry(sea.outline), sea.level, waterTime, underwater, true);
  const moveSeeds = floatingSeeds(scene, world, random, field.at);

  return {
    heightAt: field.at,
    update(camera, player, beast, time) {
      sky.position.copy(camera.position);
      const night = nightfall(time);
      const below = camera.position.y < sea.level && isWater(camera.position.x, camera.position.z);
      const depth = below ? THREE.MathUtils.smoothstep(sea.level - camera.position.y, 0, 350) : 0;
      underwater.value = Number(below);
      sky.material.uniforms.night.value = night;
      sky.visible = !below;
      skyFill.intensity = (1.76 - night * .79) * (below ? .82 - .16 * depth : 1);
      sun.intensity = (2.65 - night * 1.85) * (below ? .68 - .39 * depth : 1);
      sun.color.copy(sunlight).lerp(moonlight, night);
      if (below) scene.fog.color.copy(shallows).lerp(abyss, depth).multiplyScalar(1 - .42 * night);
      else scene.fog.color.copy(dayFog).lerp(nightFog, night);
      scene.fog.density = below ? .00165 + depth * .0011 : .00053;
      scene.background.copy(scene.fog.color);
      waterTime.value = time;
      updateExpanded(player);
      for (const tile of groundProps.userData.tiles.values()) {
        const dx = player.x - tile.userData.centerX;
        const dz = player.y - tile.userData.centerZ;
        const distance=dx*dx+dz*dz;
        // Keep trees through the fog horizon. Understory only needs near detail.
        const visible = distance < 4160 ** 2;
        tile.visible = visible;
        if (!visible) continue;
        detailFor(tile, distance);
        for (const mesh of tile.children) {
          if (!mesh.material.userData.woodland) mesh.visible = distance < 1950 ** 2;
        }
      }
      wind.time.value = time;
      wind.hunter.value.set(player.x, player.y);
      wind.beast.value.set(beast?.x ?? 1e6, beast?.y ?? 1e6);
      moveSeeds(time);
      const x = Math.round(player.x / 9) * 9;
      const z = Math.round(player.y / 9) * 9;
      sun.target.position.set(x, field.at(x,z), z);
      sun.position.copy(sun.target.position).addScaledVector(sunDirection, 720);
    },
  };
}
