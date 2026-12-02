import * as THREE from "./vendor/three.module.min.js";

const tau = Math.PI * 2;
const stone = new THREE.DodecahedronGeometry(1, 1);
const trunk = new THREE.CylinderGeometry(0.56, 1, 1, 9);
const sunDirection = new THREE.Vector3(-0.38, 0.66, -0.63).normalize();

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const tileSize = 760;

function batch(parent, geometry, items, sides = THREE.FrontSide) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: sides, vertexColors: geometry.hasAttribute("color") });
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
      transform.position.set(x, y, z);
      transform.scale.set(sx, sy, sz);
      transform.rotation.set(0, yaw, tilt, "YXZ");
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.computeBoundingSphere();
    (tiles?.get(key) ?? parent).add(mesh);
  }
  return { material };
}

function groundHeight(x, z, world) {
  const dx = Math.max(world.minX - x, x - world.maxX, 0);
  const dz = Math.max(world.minY - z, z - world.maxY, 0);
  const distance = Math.hypot(dx, dz);
  if (distance < 100) return 0;
  const slope = THREE.MathUtils.smoothstep(distance, 100, 1300);
  const longRidges = 0.54 + Math.sin(x * 0.0023 + z * 0.0015) * 0.22
    + Math.cos(x * 0.0012 - z * 0.0028) * 0.17;
  const crags = Math.sin(x * 0.012 + Math.cos(z * 0.006) * 2.1) * Math.cos(z * 0.008 + x * 0.017);
  return slope * (125 + 590 * longRidges + crags * 50);
}

function terrainSegments(surroundings) {
  return [Math.ceil(surroundings.width / 116), Math.ceil(surroundings.height / 116)];
}

function meshHeight(x, z, world, surroundings) {
  const [cols, rows] = terrainSegments(surroundings);
  const dx = surroundings.width / cols;
  const dz = surroundings.height / rows;
  const col = (x - surroundings.minX) / dx;
  const row = (z - surroundings.minY) / dz;
  const u = col - Math.floor(col), v = row - Math.floor(row);
  const left = surroundings.minX + Math.floor(col) * dx;
  const top = surroundings.minY + Math.floor(row) * dz;
  const hb = groundHeight(left, top + dz, world);
  const hd = groundHeight(left + dx, top, world);
  if (u + v <= 1) return (1 - u - v) * groundHeight(left, top, world) + u * hd + v * hb;
  return (u + v - 1) * groundHeight(left + dx, top + dz, world) + (1 - v) * hd + (1 - u) * hb;
}

function groundMesh(scene, texture, world, surroundings) {
  const { minX, minY, width, height } = surroundings;
  const x = minX + width * 0.5;
  const z = minY + height * 0.5;
  const geometry = new THREE.PlaneGeometry(width, height, ...terrainSegments(surroundings));
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    positions.setZ(i, groundHeight(x + positions.getX(i), z - positions.getY(i), world));
  }
  geometry.computeVertexNormals();
  const paint = new THREE.MeshLambertMaterial({ color: 0xffffff, map: texture });
  const plane = new THREE.Mesh(geometry, paint);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, 0, z);
  plane.receiveShadow = true;
  scene.add(plane);
  return paint;
}

function paintCanopyShadows(canvas, trees) {
  const brush = canvas.getContext("2d");
  const direction = Math.atan2(-sunDirection.z, -sunDirection.x);
  for (const tree of trees) {
    const spread = tree.size * 0.81;
    const length = tree.size * 1.7;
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

function terrainMaterial(scene, canvas, world, surroundings, trees) {
  paintCanopyShadows(canvas, trees);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const paint = groundMesh(scene, map, world, surroundings);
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
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_pars_fragment>", `
      #include <map_pars_fragment>
      uniform sampler2D meadow;
      uniform float meadowWeight;
      uniform vec2 meadowRepeat;
    `).replace("#include <map_fragment>", `
      #include <map_fragment>
      vec2 groundUv = vMapUv * meadowRepeat;
      vec3 grain = texture2D(meadow, groundUv).rgb;
      float softness = dot(grain, vec3(0.299, 0.587, 0.114));
      float detail = clamp(0.55 + softness * 1.94, 0.57, 1.53);
      diffuseColor.rgb *= mix(1.0, detail, meadowWeight);
    `);
  };
}

function boughGeometry() {
  const levels = [[-0.5, 0.25], [-0.36, 1], [-0.21, 0.68], [-0.04, 0.73], [0.17, 0.38], [0.32, 0.32], [0.5, 0.02]];
  const count = 10;
  const points = [];
  const colors = [];
  const indices = [];
  for (const [i, [baseHeight, radius]] of levels.entries()) {
    for (let j = 0; j < count; j++) {
      const angle = (j + i * 0.18) / count * tau;
      const irregular = 1 + Math.sin(j * 5 + i * 1.7) * 0.16;
      const height = baseHeight + Math.sin(j * 2.9 + i) * (i < 6 ? 0.08 : 0.012);
      points.push(Math.cos(angle) * radius * irregular, height, Math.sin(angle) * radius * irregular);
      const brightness = 0.58 + 0.35 * i / (levels.length - 1) + Math.cos(angle * 2 + i) * 0.08;
      colors.push(brightness, Math.min(1, brightness + 0.03), brightness * 0.89);
      if (i < levels.length - 1) {
        const current = i * count + j;
        const next = i * count + (j + 1) % count;
        indices.push(current, current + count, next, next, current + count, next + count);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function crownGeometry() {
  const mesh = new THREE.IcosahedronGeometry(1, 2);
  const points = mesh.getAttribute("position");
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const uneven = Math.sin(8 * x + 4 * y + 7 * z);
    const silhouette = 1 + uneven * 0.16;
    points.setXYZ(i, x * silhouette, y * silhouette, z * silhouette);
    const shade = 0.74 + 0.16 * y + 0.085 * uneven;
    colors.push(shade, shade * 0.94, shade * 0.84);
  }
  mesh.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  mesh.computeVertexNormals();
  const normals = mesh.getAttribute("normal");
  const radial = new THREE.Vector3();
  const mixed = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    radial.fromBufferAttribute(points, i).normalize();
    mixed.fromBufferAttribute(normals, i).lerp(radial, 0.54).normalize();
    normals.setXYZ(i, mixed.x, mixed.y, mixed.z);
  }
  return mesh;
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

function hillsideTrees(world) {
  const random = randomSequence(6424);
  const trees = [];
  for (let i = 0; i < 920; i++) {
    const x = world.minX - 620 + random() * (world.width + 1240);
    const y = world.minY - 580 + random() * (world.height + 1160);
    if (x > world.minX - 35 && x < world.maxX + 35 && y > world.minY - 35 && y < world.maxY + 35) continue;
    trees.push({ x, y, size: 19 + random() * 38, radius: 15, turn: random() * tau });
  }
  return trees;
}

function woodland(scene, trees, world, surroundings, random, assets) {
  const stems = [];
  const branches = [];
  const boughs = [];
  const broadLeaves = [];
  const needles = [0x314f43, 0x426350, 0x395a49, 0x547357, 0x667d5c];
  const leaves = [0x648158, 0x5f7955, 0x688b66, 0x708464, 0x8b8651, 0x9d8950];
  for (const tree of trees) {
    const baseHeight = meshHeight(tree.x, tree.y, world, surroundings) - 7;
    const height = tree.size * (3.08 + random() * 0.68) + 34;
    const radius = tree.radius * (0.66 + random() * 0.19);
    const tilt = (random() - 0.5) * 0.13;
    const color = random() < 0.57 ? 0x68594b : 0x534e42;
    stems.push([tree.x, baseHeight + height * 0.45, tree.y, radius, height * 0.9, radius * 0.88, color, tree.turn, tilt]);
    if (random() < (tree.conifer ? 0.12 : 0.53)) {
      for (let i = 0; i < 6; i++) {
        const angle = tree.turn + i * tau / 5;
        const reach = i === 5 ? 0 : tree.size * (0.53 + random() * 0.53);
        const elevation = height * (i === 5 ? 0.98 : 0.75 + random() * 0.22);
        if (reach > 0) {
          const rise = Math.max(19, elevation - height * 0.52);
          const branchLength = Math.hypot(reach * 0.76, rise);
          branches.push([tree.x + Math.cos(angle) * reach * 0.38, baseHeight + elevation - rise * 0.53,
            tree.y + Math.sin(angle) * reach * 0.38, radius * 0.36, branchLength, radius * 0.34,
            color, -angle, -Math.atan2(reach * 0.76, rise)]);
        }
        broadLeaves.push([tree.x + Math.cos(angle) * reach, baseHeight + elevation, tree.y + Math.sin(angle) * reach,
          tree.size * (0.57 + random() * 0.35), height * (0.10 + random() * 0.06), tree.size * 0.73,
          leaves[(i + Math.floor(tree.turn)) % leaves.length], angle, tilt]);
      }
      continue;
    }
    const needle = needles[Math.floor(random() * needles.length)];
    for (let i = 0; i < 4; i++) {
      const width = tree.size * (0.76 - i * 0.148);
      const shift = 4 + i * 2;
      boughs.push([tree.x + Math.cos(tree.turn) * shift, baseHeight + height * (0.55 + i * 0.135), tree.y + Math.sin(tree.turn) * shift,
        width, height * (0.42 - i * 0.036), width * (0.76 + random() * 0.25), needle, tree.turn + i * 0.57, tilt]);
    }
  }
  batch(scene, trunk, stems.concat(branches)).material.map = assets.bark;
  batch(scene, assets.boughs, boughs, THREE.DoubleSide);
  batch(scene, assets.crowns, broadLeaves);
}

function blades(seed, leafCount, spread) {
  const random = randomSequence(seed);
  const vertices = [];
  const shades = [];
  for (let i = 0; i < leafCount; i++) {
    const x = (random() - 0.5) * 2;
    const z = (random() - 0.5) * 1.4;
    const angle = random() * tau;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const height = 0.43 + random() * 0.65;
    const width = 0.12 + random() * 0.19;
    const lean = (0.4 + random() * 0.36) * spread;
    const foot = [x, 0, z];
    const left = [x - dz * width + dx * lean * 0.26, height * 0.62, z + dx * width + dz * lean * 0.26];
    const right = [x + dz * width + dx * lean * 0.26, height * 0.62, z - dx * width + dz * lean * 0.26];
    const tip = [x + dx * lean, height, z + dz * lean];
    vertices.push(...foot, ...left, ...right, ...left, ...tip, ...right);
    for (const value of [0.38, 0.72, 0.71, 0.72, 1.04, 0.71]) shades.push(value, value, value * 0.91);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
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
  const lawn = [0xa1804e, 0xb28f56, 0xc1a470, 0xbb975e, 0x857c4a, 0x9b8d54];
  const shade = [0x55745b, 0x6f8865, 0x708457, 0x53704e, 0x888351, 0x53785e];
  grass.forEach((plant, i) => {
    const forest = inForest(plant.x, plant.y);
    const palette = forest ? shade : lawn;
    if (i % 5 !== 0) {
      const length = 4.1 + plant.height * (forest ? 1.16 : 1.72);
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

function looseStone(scene, region, world, oldField, pathY, random, stoneTexture, trailGap, inLake, slab) {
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
    if (!fits(x, z) || trailGap(x, z) < 45 || inLake(x, z)) continue;
    const size = (i % 16 === 0 ? 11 : 2.6) + random() * 6.7;
    const color = stoneColors[i % stoneColors.length];
    (size > 10 ? boulders : rocks).push([x, size * 0.13, z, size * 1.38, size * 0.53, size,
      color, random() * tau, (random() - 0.5) * 0.6]);
  }
  const pebbles = region ? 35 : 630;
  for (let i = 0; i < pebbles; i++) {
    const x = minX + random() * width;
    const z = pathY(x) + (random() - 0.5) * 117;
    if (z < minZ || z > minZ + height || !fits(x, z) || inLake(x, z)) continue;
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
    uniforms: { sunDirection: { value: sunDirection } },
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
        gl_FragColor = vec4(color, 1.0);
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

function floatingSeeds(scene, world, random) {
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
      coordinates[i * 3 + 1] = y + Math.sin(time * 0.79 + phase) * 8.3;
      coordinates[i * 3 + 2] = z + Math.cos(time * 0.41 + phase) * 12;
    });
    positions.needsUpdate = true;
  };
}

function addLake(scene, outline) {
  const edge = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, -y)));
  const water = new THREE.MeshLambertMaterial({ color: 0x679eac, transparent: true, opacity: 0.72, depthWrite: false });
  const time = { value: 0 };
  water.onBeforeCompile = (shader) => {
    shader.uniforms.lakeTime = time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `
      #include <common>
      varying vec2 shore;
    `).replace("#include <begin_vertex>", `
      #include <begin_vertex>
      shore = position.xy;
    `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `
      #include <common>
      varying vec2 shore;
      uniform float lakeTime;
    `).replace("#include <color_fragment>", `
      #include <color_fragment>
      float swell = sin(shore.x * 0.018 + shore.y * 0.013 - lakeTime * 0.48);
      float waves = sin(shore.x * 0.066 + shore.y * 0.14 + swell * 1.8 - lakeTime * 1.36);
      float secondary = sin(shore.y * 0.092 - shore.x * 0.047 + lakeTime * 0.85);
      float ripple = smoothstep(0.55, 1.0, waves * 0.74 + secondary * 0.26);
      diffuseColor.rgb *= 0.9 + ripple * 0.20 + swell * 0.065;
    `);
  };
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(edge), water);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.92;
  scene.add(mesh);
  return time;
}

function treeContactAsset() {
  const image = document.createElement("canvas");
  image.width = image.height = 32;
  const g = image.getContext("2d");
  const fade = g.createRadialGradient(16, 16, 4, 16, 16, 16);
  fade.addColorStop(0, "#202923b9");
  fade.addColorStop(0.55, "#25372667");
  fade.addColorStop(1, "#26392400");
  g.fillStyle = fade;
  g.fillRect(0, 0, 32, 32);
  return {
    geometry: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    texture: new THREE.CanvasTexture(image),
  };
}

function treeContacts(parent, trees, contact) {
  if (!trees.length) return;
  const material = new THREE.MeshBasicMaterial({ map: contact.texture, transparent: true, depthWrite: false });
  const mesh = new THREE.InstancedMesh(contact.geometry, material, trees.length);
  const pose = new THREE.Object3D();
  for (const [i, tree] of trees.entries()) {
    pose.position.set(tree.x - 9, 0.32, tree.y + 11);
    pose.scale.set(tree.size * 2.1, 1, tree.size * 1.47);
    pose.rotation.y = 0.43;
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }
  mesh.computeBoundingSphere();
  parent.add(mesh);
}

export function buildWilds(scene, canvas, world, surroundings, grass, trees, inForest, pathY, stoneTexture, trailGap, lakeOutline, inLake, expandedTile, tileSize, oldField) {
  const random = randomSequence(7393);
  const wind = { time: { value: 0 }, hunter: { value: new THREE.Vector2() }, beast: { value: new THREE.Vector2() } };
  scene.background = new THREE.Color(0xc2d3d9);
  scene.fog = new THREE.FogExp2(0xb4c9d0, 0.00053);
  const sky = atmosphere(scene);
  scene.add(new THREE.HemisphereLight(0xd4e6fb, 0xaf9375, 1.76));
  const sun = new THREE.DirectionalLight(0xffe3b5, 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -350, right: 350, top: 350, bottom: -350, near: 60, far: 1350 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00021;
  sun.shadow.normalBias = 1.15;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  const landscapeTrees = trees.concat(hillsideTrees(world));
  terrainMaterial(scene, canvas, world, surroundings, landscapeTrees);
  const groundProps = new THREE.Group();
  groundProps.userData.tiles = new Map();
  scene.add(groundProps);
  const assets = {
    bark: barkTexture(), boughs: boughGeometry(), crowns: crownGeometry(),
    grass: blades(30, 7, 1.35), scrub: blades(96, 9, 2.4), slab: new THREE.IcosahedronGeometry(1, 0),
  };
  const contact = treeContactAsset();
  woodland(groundProps, landscapeTrees, world, surroundings, random, assets);
  understory(groundProps, grass, inForest, wind, assets);
  looseStone(groundProps, null, world, oldField, pathY, random, stoneTexture, trailGap, inLake, assets.slab);
  const expanded = new Map();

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
          mesh.material.dispose();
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
    woodland(node, next.tile.trees, world, surroundings, tileRandom, assets);
    understory(node, next.tile.grass, inForest, wind, assets);
    treeContacts(node, next.tile.trees, contact);
    looseStone(node, next.tile, world, oldField, pathY, tileRandom, stoneTexture, trailGap, inLake, assets.slab);
    expanded.set(next.key, { node, x: next.centerX, z: next.centerZ });
    scene.add(node);
  }
  const lakeTime = addLake(scene, lakeOutline);
  const moveSeeds = floatingSeeds(scene, world, random);

  return {
    update(camera, player, beast, time) {
      sky.position.copy(camera.position);
      lakeTime.value = time;
      updateExpanded(player);
      for (const tile of groundProps.userData.tiles.values()) {
        const dx = player.x - tile.userData.centerX;
        const dz = player.y - tile.userData.centerZ;
        tile.visible = dx * dx + dz * dz < 1890 * 1890;
      }
      wind.time.value = time;
      wind.hunter.value.set(player.x, player.y);
      wind.beast.value.set(beast?.x ?? 1e6, beast?.y ?? 1e6);
      moveSeeds(time);
      const x = Math.round(player.x / 9) * 9;
      const z = Math.round(player.y / 9) * 9;
      sun.target.position.set(x, 0, z);
      sun.position.copy(sun.target.position).addScaledVector(sunDirection, 720);
    },
  };
}
