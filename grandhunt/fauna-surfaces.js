import * as THREE from "three";
import { part } from "./models.js";

const palettes = {
  boar:       ["fur",    0x7f6650, 0x3e3430, 0xa58b73, 0x665448],
  wolf:       ["fur",    0x898477, 0x444b50, 0xc6b596, 0x5d5b52],
  bear:       ["fur",    0x694b3d, 0x302d2b, 0xa08063, 0x56473d],
  chameleon:  ["scale",  0x758962, 0x424f35, 0xbbad7f, 0x718858],
  scorpion:   ["shell",  0x865e43, 0x3d2929, 0xa98969, 0x784d33],
  shark:      ["scale",  0x9e886c, 0x5c5044, 0xcbb497, 0x806955],
  armadillo:  ["shell",  0x817565, 0x4e473f, 0xb09a7d, 0x86745b],
  hyena:      ["fur",    0xa68a63, 0x4a392d, 0xbda986, 0x69513d],
  croc:       ["scale",  0x63705d, 0x343e37, 0xa8aa78, 0x465d4f],
  crab:       ["shell",  0x8d7467, 0x4e3c3b, 0xb19a82, 0x6a615f],
  frog:       ["skin",   0x839560, 0x3c5038, 0xb7bc8a, 0x747d4f],
  salamander: ["skin",   0x61504d, 0x322e32, 0x8c6760, 0x64403c],
  beetle:     ["shell",  0x694536, 0x35282c, 0x99674e, 0x553638],
  sabertooth: ["fur",    0xacb8be, 0x647784, 0xe4ded0, 0x80939e],
  owl:        ["flight", 0x8f827e, 0x494754, 0xd0c6b6, 0x6e6870],
};

const loader = new THREE.ImageLoader();
const families = new Map();
const skins = new Map();
const relief = { fur: .57, scale: .79, shell: 1.08, skin: .86, flight: .64 };
const roughness = { fur: .93, scale: .73, shell: .57, skin: .36, flight: .85 };

function texturePixel(color) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0,0,1,1);
  return canvas;
}

let basePixels;
function mapsFor(family) {
  if (!families.has(family)) {
    basePixels ??= { color: texturePixel("#ffffff"), normal: texturePixel("#8080ff") };
    const load = (channel, colorSpace) => {
      const texture = new THREE.Texture(basePixels[channel]);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 2;
      texture.colorSpace = colorSpace;
      texture.needsUpdate = true;
      loader.load(new URL(`./assets/fauna-${family}-${channel}.webp?v=1`, import.meta.url).href, image=>{
        // Release the placeholder's one-pixel allocation before the larger image is uploaded.
        texture.dispose();
        texture.image = image;
        texture.needsUpdate = true;
      });
      return texture;
    };
    families.set(family, {
      map: load("color", THREE.SRGBColorSpace),
      normalMap: load("normal", THREE.NoColorSpace),
    });
  }
  return families.get(family);
}

const smooth = THREE.MathUtils.smoothstep;
const patternPhase = {
  wolf: [0.19, 0.065], chameleon: [0.38, 0.14], shark: [0.47, 0.069],
  croc: [0.35, 0.084], sabertooth: [0.46, 0.133], owl: [0.34, 0.14],
};

function coat(kind, hex, shadeHex, paleHex) {
  const base = new THREE.Color(hex), dark = new THREE.Color(shadeHex), pale = new THREE.Color(paleHex);
  const color = new THREE.Color();
  return (x, y, z, dorsum) => {
    const top = smooth(dorsum + .083*Math.sin(x*.139), .21, .98);
    const belly = smooth(-dorsum + .12*Math.sin(x*.111), .18, .91);
    color.copy(base).lerp(dark, top*.74).lerp(pale, belly*.82);
    const stripe = patternPhase[kind];
    if (stripe) {
      const [strength, frequency] = stripe;
      const band = Math.sin(frequency*x + .69*Math.sin(y*.068 + x*.1) + dorsum*2.5);
      color.lerp(dark, smooth(band, .44, .91)*strength*(1-belly*.88));
    }
    if (kind === "hyena" || kind === "frog") {
      const stagger = (y + Math.abs(z)*.21) / (kind === "hyena" ? 16 : 13);
      const column = x/(kind === "hyena" ? 14.8 : 11.2) + Math.floor(stagger)*.41;
      const offset = Math.sin(Math.floor(column)*3.31 + Math.floor(stagger)*5.36);
      const dx = column - Math.floor(column) - .5 - .13*offset;
      const dy = stagger - Math.floor(stagger) - .5 + .10*offset;
      const spot = 1 - smooth(dx*dx*.85+dy*dy,.032,.13+offset*.024);
      color.lerp(dark, spot*.89*(1-belly*.94));
    }
    if (kind === "boar" || kind === "croc") {
      color.lerp(dark, belly*.36*(.56+.44*Math.sin(x*.131 + z*.192)));
    }
    return color.multiplyScalar(.97 + .045*Math.sin(x*.171 + dorsum*4)*Math.cos(y*.149 + Math.abs(z)*.138));
  };
}

export function faunaSkin(kind) {
  if (!skins.has(kind)) {
    const [family, mid, shade, pale, armor] = palettes[kind];
    const material = (color, coating = family, override) => new THREE.MeshStandardMaterial({
      color, ...mapsFor(coating), normalScale: new THREE.Vector2().setScalar(relief[coating]),
      roughness: override ?? roughness[coating], vertexColors: true,
    });
    const fur = family === "fur";
    const skin = {
      surface: material(0xffffff), base: material(mid), shade: material(shade), pale: material(pale),
      armor: material(armor),
      paint: coat(kind,mid,shade,pale),
    };
    if (fur || kind==="frog") skin.muzzle = material(new THREE.Color(mid).lerp(new THREE.Color(pale),kind==="sabertooth" ? .45 : .23));
    skins.set(kind,skin);
  }
  const source = skins.get(kind);
  if (kind !== "chameleon") return source;
  // Camouflage belongs to the actor, including when a quest target is near a wild one.
  return Object.fromEntries(Object.entries(source).map(([key,value])=>[key,value.isMaterial ? value.clone() : value]));
}

const tau = Math.PI * 2;
const lerp = THREE.MathUtils.lerp;

function interpolate(a, b, c, d, t) {
  const m = (c-a)*.5, n = (d-b)*.5;
  return b + t*(m + t*(3*(c-b)-2*m-n + t*(2*(b-c)+m+n)));
}

// The final two samples of each ring share normals at the UV seam.
function meshFromRings({ points, uvs, colors, index }, slices, sides) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  const normal = new THREE.Vector3(), wrap = new THREE.Vector3();
  for (let i=0; i<=slices; i++) {
    const a = i*(sides+1), b = a+sides;
    normal.fromBufferAttribute(normals,a).add(wrap.fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,normal.x,normal.y,normal.z);
    normals.setXYZ(b,normal.x,normal.y,normal.z);
  }
  return geo;
}

function indexRing(index, i, j, sides, reverse = false) {
  const a = i*(sides+1)+j, b = a+sides+1;
  if (reverse) index.push(a,a+1,b,a+1,b+1,b);
  else index.push(a,b,a+1,a+1,b,b+1);
}

const white = new THREE.Color(1,1,1);

// Each section is [forward, height, upper radius, half-width, optional lower radius].
export function sculpt(profile, { sides = 24, samples = 3, squareness = .94, paint, relief = .023, seam = 0 } = {}) {
  const rings = { points: [], uvs: [], colors: [], index: [] };
  const last = profile.length-1, slices = last*samples;
  const at = (row, column) => profile[row][column] ?? profile[row][2];
  const textureLength = Math.max(36,profile[last][0] - profile[0][0]);
  for (let i=0; i<=slices; i++) {
    const row = Math.min(last-1, Math.floor(i/samples)), t = i/samples-row;
    const a = Math.max(0,row-1), b = Math.min(last,row+2);
    const read = column => interpolate(at(a,column), at(row,column), at(row+1,column), at(b,column), t);
    const x = lerp(profile[row][0], profile[row+1][0], t);
    const center = read(1), top = Math.max(.08,read(2)), width = Math.max(.08,read(3)), bottom = Math.max(.08,read(4));
    for (let j=0; j<=sides; j++) {
      const theta = seam + j/sides*tau;
      const up = Math.sin(theta), side = Math.cos(theta);
      const ripple = 1+relief*(.53*Math.cos(x*.17+Math.abs(up)*11)+.47*Math.cos(theta*6-x*.28));
      const y = center + (up>=0 ? top : bottom) * Math.sign(up)*Math.abs(up)**squareness*ripple;
      const z = width * Math.sign(side)*Math.abs(side)**squareness*ripple;
      rings.points.push(x,y,z);
      rings.uvs.push((x-profile[0][0])/textureLength*Math.max(.65,textureLength/111),j/sides);
      const tint = paint?.(x,y,z,up) ?? white;
      rings.colors.push(tint.r,tint.g,tint.b);
      if (i<slices && j<sides) indexRing(rings.index,i,j,sides);
    }
  }
  return meshFromRings(rings,slices,sides);
}

// Smooth, optionally flattened sections along a limb or horn. Radii follow the authored joints.
export function tendon(parent, material, sections, { sides = 9, samples = 3, paint } = {}) {
  const vertices = sections.map(([x,y,z])=>new THREE.Vector3(x,y,z));
  const curve = new THREE.CatmullRomCurve3(vertices);
  const slices = (sections.length-1)*samples;
  const frames = curve.computeFrenetFrames(slices,false);
  const uvs = [], points = [], colors = [], index = [];
  const center = new THREE.Vector3(), point = new THREE.Vector3();
  const length = curve.getLength();
  for (let i=0; i<=slices; i++) {
    const ratio = i/slices;
    const t = curve.getUtoTmapping(ratio);
    curve.getPoint(t,center);
    const section = t*(sections.length-1);
    const row = Math.min(sections.length-2,Math.floor(section)), blend = section-row;
    const first=sections[row], next=sections[row+1];
    const a = lerp(first[3],next[3],blend), b = lerp(first[4]??first[3],next[4]??next[3],blend);
    const color = paint?.(ratio) ?? white;
    for (let j=0; j<=sides; j++) {
      const theta = j/sides*tau;
      point.copy(center).addScaledVector(frames.normals[i],Math.cos(theta)*a)
        .addScaledVector(frames.binormals[i],Math.sin(theta)*b);
      points.push(point.x,point.y,point.z);
      uvs.push(ratio*Math.max(.28,length/92), j/sides);
      colors.push(color.r,color.g,color.b);
      if (i<slices && j<sides) indexRing(index,i,j,sides,true);
    }
  }
  return part(parent,meshFromRings({ points, uvs, colors, index },slices,sides),material,0,0,0,1,1,1);
}

export function mergeFaunaParts(root, animated) {
  const normalMatrix = new THREE.Matrix3(), vector = new THREE.Vector3();
  const tint = new THREE.Color();
  root.traverse(node => {
    if (!node.isGroup && !node.isBone) return;
    const batches = new Map();
    for (const mesh of node.children) {
      if (!mesh.isMesh || mesh.isSkinnedMesh || animated.has(mesh)) continue;
      if (!batches.has(mesh.material)) batches.set(mesh.material,[]);
      batches.get(mesh.material).push(mesh);
    }
    for (const [material, meshes] of batches) {
      if (meshes.length < 2) continue;
      const positions = [], normals = [], uvs = [], colors = [], indices = [];
      for (const mesh of meshes) {
        mesh.updateMatrix();
        normalMatrix.getNormalMatrix(mesh.matrix);
        const { position, normal, uv, color } = mesh.geometry.attributes;
        const first = positions.length/3;
        for (let i=0; i<position.count; i++) {
          vector.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix);
          positions.push(vector.x,vector.y,vector.z);
          vector.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
          normals.push(vector.x,vector.y,vector.z);
          uvs.push(uv.getX(i),uv.getY(i));
          if (color) tint.fromBufferAttribute(color,i);
          else tint.copy(white);
          colors.push(tint.r,tint.g,tint.b);
        }
        for (const index of mesh.geometry.index.array) indices.push(first+index);
        node.remove(mesh);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
      if (material.vertexColors) geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      part(node,geometry,material,0,0,0,1,1,1);
    }
  });
}
