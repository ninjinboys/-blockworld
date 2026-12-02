import * as T from './vendor/three.module.min.js';
import { group, part } from './models.js?v=hide16';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { lerp, smoothstep, clamp } = T.MathUtils;
const TAU = Math.PI * 2;
const Y = V(0, 1, 0);
const X = V(1, 0, 0);
const Z = V(0, 0, 1);
const eyeGeometry = new T.SphereGeometry(1, 18, 10);
let materials;

function skinMaterials() {
  if (materials) return materials;
  const loader = new T.TextureLoader();
  function surface(name, color, repeat, size, options = {}) {
    const texture = (suffix, srgb = false) => {
      const t = loader.load(new URL('./assets/' + name + '-' + suffix + '.webp', import.meta.url));
      t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(...repeat);
      t.anisotropy = 4;
      return t;
    };
    return new T.MeshStandardMaterial({
      color, map: texture('albedo', true), normalMap: texture('normal'),
      roughnessMap: name === 'shale' ? null : texture('roughness'),
      normalScale: new T.Vector2(size, size), roughness: 0.92, ...options,
    });
  }
  materials = {
    body: surface('ember-scales', 0xffffff, [3.8, 1.05], .82, { vertexColors: true }),
    face: surface('ember-scales', 0xffffff, [1.25, .9], .7, { vertexColors: true }),
    limb: surface('ember-folds', 0xffffff, [1.7, .94], .72, { vertexColors: true }),
    armor: surface('shale', 0xffffff, [1.1, .72], .67, { vertexColors: true, roughness: .61 }),
    membrane: surface('scarlet-membrane', 0xffffff, [1, 1], .73, { vertexColors: true, side: T.DoubleSide, roughness: 1 }),
    ivory: new T.MeshStandardMaterial({ color: 0xd3bf99, roughness: .72 }),
    mouth: new T.MeshStandardMaterial({ color: 0x3c191b, roughness: .61 }),
    tongue: new T.MeshStandardMaterial({ color: 0x7f343c, roughness: .56 }),
    pupil: new T.MeshStandardMaterial({ color: 0x10100d, roughness: .4 }),
    iris: new T.MeshStandardMaterial({ color: 0xf0a742, emissive: 0x713013, emissiveIntensity: .28, roughness: .32 }),
  };
  return materials;
}

function mesh(parent, material, positions, uv, faces, colors, dynamic) {
  const geometry = new T.BufferGeometry();
  const attr = new T.Float32BufferAttribute(positions, 3);
  if (dynamic) attr.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', attr);
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (colors.length) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  const object = part(parent, geometry, material, 0, 0, 0, 1, 1, 1);
  object.frustumCulled = !dynamic;
  return object;
}

// All rings are perpendicular to the local centerline. The same loft supports
// the pectoral girdle, tail, and deforming limbs without separate joint shells.
function volume(parent, material, stations, palette, options = {}) {
  const { sides = 20, subdivisions = 3, vertical = Y, plane = 1, uvPhase = 0, dynamic = false } = options;
  const rows = (stations.length - 1) * subdivisions + 1;
  const points = stations.map(([x, y, z]) => V(x, y, z));
  const radii = stations.map(value => value.slice(3));
  const curve = new T.CatmullRomCurve3(points, false, 'catmullrom', .38);
  const centers = Array.from({ length: rows }, () => V());
  const rings = [];
  const positions = new Float32Array(rows * (sides + 1) * 3);
  const uv = [], faces = [], colors = [];
  const shades = palette?.map(c => new T.Color(c));
  const tint = new T.Color();
  for (let i = 0; i < rows; i++) {
    const a = Math.min(stations.length - 2, Math.floor(i / subdivisions));
    const t = i / subdivisions - a;
    const radius = radii[a].map((value, j) => lerp(value, radii[a + 1][j], t));
    const ring = [];
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * TAU;
      const y = Math.sin(angle), z = Math.cos(angle);
      const exp = n => Math.sign(n) * Math.abs(n) ** plane;
      ring.push([exp(y) * (y > 0 ? radius[0] : radius[1]), exp(z) * radius[2]]);
      uv.push(i / (rows - 1) + uvPhase, j / sides);
      if (shades) {
        const breakup = .11 * Math.sin(i * .42 + z * 4) + .07 * Math.cos(i * .75 - y * 6);
        tint.copy(shades[1]).lerp(shades[0], smoothstep(y + breakup, -.04, .95))
          .lerp(shades[2], smoothstep(-y + breakup, .32, .94));
        tint.multiplyScalar(.93 + .12 * Math.sin(i * .29 + z * 2) ** 2);
        colors.push(tint.r, tint.g, tint.b);
      }
      if (i < rows - 1 && j < sides) {
        const v = i * (sides + 1) + j, n = v + sides + 1;
        faces.push(v, n, v + 1, v + 1, n, n + 1);
      }
    }
    rings.push(ring);
  }
  const object = mesh(parent, material, positions, uv, faces, colors, dynamic);
  const attr = object.geometry.attributes.position;
  const forward = V(), up = V(), side = V();
  function update() {
    centers.forEach((center, i) => curve.getPoint(i / (rows - 1), center));
    let index = 0;
    for (let i = 0; i < rows; i++) {
      const c = centers[i];
      forward.subVectors(centers[Math.min(rows - 1, i + 1)], centers[Math.max(0, i - 1)]).normalize();
      side.crossVectors(forward, vertical).normalize();
      if (side.lengthSq() < .1) side.crossVectors(forward, Z).normalize();
      up.crossVectors(side, forward);
      for (const [y, z] of rings[i]) {
        attr.setXYZ(index++, c.x + up.x*y + side.x*z, c.y + up.y*y + side.y*z, c.z + up.z*y + side.z*z);
      }
    }
    attr.needsUpdate = true;
    object.geometry.computeVertexNormals();
    const normals = object.geometry.attributes.normal;
    for (let i = 0; i < rows; i++) {
      const a = i * (sides + 1), b = a + sides;
      up.fromBufferAttribute(normals, a).add(side.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, up.x, up.y, up.z);
      normals.setXYZ(b, up.x, up.y, up.z);
    }
  }
  update();
  return { points, update };
}

const flesh = [0x3c2429, 0x953c38, 0xbdac93];
const face = [0x16191e, 0x71342e, 0xad9a80];
const talon = [0x171a1d, 0x333034, 0x514340];
const cinder = [0x343034, 0x753b39, 0x332727];
const ligament = [0x383033, 0x733e38, 0xa3907c];

function blade(parent, M, start, direction, width, height, color = cinder) {
  const [x, y, z] = start, [dx, dy, dz] = direction;
  return volume(parent, M.armor, [
    [x,y,z,height*.43,height*.25,width*.81],
    [x+dx*.27,y+dy*.22,z+dz*.27,height,height*.28,width],
    [x+dx*.68,y+dy*.69,z+dz*.68,height*.52,height*.20,width*.49],
    [x+dx,y+dy,z+dz,.09,.09,.09],
  ], color, { sides: 10, subdivisions: 3, plane: .59 });
}

function teeth(parent, M, points, size, up = false) {
  for (const [x, y, z] of points) {
    const s = up ? 1 : -1;
    volume(parent, M.ivory, [
      [x,y,z,size,size,size],
      [x-.1,y+s*size*1.6,z,size*.68,size*.68,size*.70],
      [x-size*.93,y+s*size*3.4,z*.95,.03,.03,.03],
    ], null, { sides: 7, subdivisions: 2, vertical: X });
  }
}

function cheekWeb(head, jaw, M, side) {
  const upper = [V(-11,-6,side*9),V(-6,-8,side*9.5),V(1,-9,side*8.1)];
  const lower = [V(-2,-1,side*6.9),V(3,-1.4,side*8.3),V(9,-1.1,side*7.1)];
  const web = mesh(head, M.mouth, new Float32Array(18),[0,0,.5,0,1,0,0,1,.5,1,1,1],
    side > 0 ? [0,3,1,1,3,4,1,4,2,2,4,5] : [0,1,3,1,4,3,1,2,4,2,5,4], [], true);
  const attr = web.geometry.attributes.position;
  const p = V();
  upper.forEach((v,i) => attr.setXYZ(i,v.x,v.y,v.z));
  return () => {
    lower.forEach((v,i) => {
      p.copy(v).applyQuaternion(jaw.quaternion).add(jaw.position);
      attr.setXYZ(i+3,p.x,p.y,p.z);
    });
    attr.needsUpdate = true;
    web.geometry.computeVertexNormals();
  };
}

function headMesh(parent, M) {
  const head = group(parent);
  volume(head, M.face, [
    [-15,-2,0,8,9,9], [-10,-1,0,12,11,12], [-3,0,0,14,11.5,13.1],
    [4,-1,0,12,9,11.8], [11,-3.5,0,9,7.5,8.1],
    [19,-5,0,7,6,5.8], [25,-6,0,5.1,5,4.6], [29,-7,0,3.2,2.1,2.5], [30,-7.8,0,.3,.3,.3],
  ], face, { sides: 30, plane: .67 });
  const jaw = group(head, -9, -7);
  volume(jaw, M.face, [
    [-3,-.5,0,3,4,8],[4,-3.2,0,2.8,4.8,10],[10,-4,0,2.2,3.7,8.8],
    [18,-4.5,0,1.7,2.8,6.9],[27,-5,0,1.6,2.6,4.7],[35,-4.8,0,1.2,1.9,3.5],[38,-4,0,.1,.2,.3],
  ], [0x633837,0x975f48,0xcec0a5], { sides: 22, plane: .74 });
  volume(jaw, M.mouth, [
    [0,-2,0,.6,.5,5],[11,-2,0,1.1,1.4,6.7],
    [23,-3.3,0,1.1,1.4,4.4],[34,-3.4,0,.3,.4,2.8],
  ], null, { sides: 14 });
  volume(jaw, M.tongue, [[1,-2,0,2,2,3],[9,-.5,0,2.1,1,3.6],[23,-2,0,.9,.5,2],[28,-2.8,0,.1,.1,.3]], null);
  volume(head, M.armor, [
    [19,1.4,0,3.2,1.5,4.7],[25,-1.5,0,3.8,2.5,5.7],
    [29,-5,0,3.5,2.5,4.6],[31,-9.5,0,2.2,1.9,2.7],[29.3,-14,0,.1,.1,.1],
  ], talon, { sides: 14, vertical: V(.1, 1, 0), plane: .59 });
  for (const side of [-1, 1]) {
    const z = value => side * value;
    blade(head,M,[11,4,z(4.5)],[-12,6,z(4)],3.1,2.5,talon);
    blade(head,M,[22,-.2,z(2.3)],[-11,5,z(2.4)],2.45,2.2,talon);
    blade(head,M,[3,10,z(4.4)],[-15,4,z(4.4)],4.4,3.3,talon);
    blade(head,M,[-1,8,z(9.1)],[-20,7,z(8.5)],4.3,4.6,talon);
    blade(head,M,[-5,4.2,z(10.9)],[-17,.2,z(9.4)],3.9,3.7,cinder);
    // The upper ridge shields the socket and the cheek ridge runs into the hinge.
    blade(head,M,[8,4.1,z(8.0)],[-13,3.0,z(3.2)],2.2,2.2,talon);
    blade(head,M,[7,-5,z(8.6)],[-16,-2,z(3.6)],2.5,2.3,cinder);
    const eye = group(head, 1.6, 3.4, z(10.9));
    eye.rotation.y = side * .36;
    eye.rotation.z = -.26;
    part(eye,eyeGeometry,M.pupil,0,0,0,3.7,1.9,1.35);
    part(eye,eyeGeometry,M.iris,.6,0,z(1.04),1.9,1.13,.65);
    part(eye,eyeGeometry,M.pupil,.9,0,z(1.62),.42,.82,.12);
    part(head,eyeGeometry,M.pupil,22,-3.6,z(4.8),2.3,.88,.7).rotation.z = -.55;
    teeth(head,M,[[1,-8.8,z(7.8)],[5,-8.4,z(7.4)],[10,-8.7,z(6)],
      [14,-9.2,z(5.1)],[18,-9.9,z(4.8)],[22,-10.4,z(3.9)],[26,-10.6,z(3)]],1.15);
    teeth(jaw,M,[[11,-2.5,z(6)],[16,-2.4,z(5.5)],[21,-2.9,z(4.8)],
      [26,-3.3,z(4)],[31,-3.3,z(3)]],.76,true);
  }
  const cheeks = [-1,1].map(side => cheekWeb(head,jaw,M,side));
  return { head, jaw, cheeks };
}

const wingRays = [
  { length: 127, open: [-.24, .07, 1], folded: [-1, -.05, .13], curve: .24 },
  { length: 145, open: [-.83, -.04, 1], folded: [-1, .11, .04], curve: .16 },
  { length: 153, open: [-1.33, -.22, .58], folded: [-1, .18, -.04], curve: .10 },
  { length: 143, open: [-1, -.36, -.02], folded: [-1, .24, -.16], curve: .07 },
];

function webPanel(parent, M, rayA, rayB, panel) {
  const length = 22, width = 15;
  const positions = new Float32Array((length + 1) * (width + 1) * 3);
  const uv = [], faces = [], colors = [];
  const tint = new T.Color();
  const clay = new T.Color(0xa46e5c), ash = new T.Color(0xe5ccb0), pitch = new T.Color(0x433235);
  for (let i = 0; i <= length; i++) {
    const u = i / length;
    for (let j = 0; j <= width; j++) {
      const v = j / width;
      const edge = Math.min(v, 1 - v);
      uv.push(u, v);
      const wash = .42 + .31 * Math.sin(v * Math.PI + u * 2.6 + panel * .73) ** 2;
      tint.copy(clay).lerp(ash, wash * smoothstep(edge, .01, .25))
        .lerp(pitch, .65 * smoothstep(u + .035 * Math.cos(v * 15 + panel), .79, 1) + .19 * (1 - smoothstep(edge, .01, .19)));
      colors.push(tint.r, tint.g, tint.b);
      if (i < length && j < width) {
        const a = i * (width + 1) + j, b = a + width + 1;
        faces.push(a, b, a+1, a+1, b, b+1);
      }
    }
  }
  const web = mesh(parent, M.membrane, positions, uv, faces, colors, true);
  const attr = web.geometry.attributes.position;
  const left = V(), right = V(), p = V();
  return stretch => {
    for (let i = 0; i <= length; i++) {
      const u = i / length;
      for (let j = 0; j <= width; j++) {
        const v = j / width, bulge = Math.sin(Math.PI * v);
        const cut = u * (1 - (.17 - panel*.017) * bulge * u**6);
        rayA.getPoint(Math.max(.012, cut), left);
        rayB.getPoint(Math.max(.012, cut), right);
        p.lerpVectors(left, right, v);
        const slack = 1 - stretch;
        const fold = Math.sin(u * 18 + v * 9 + panel) * (1.1 + 2.0 * slack);
        p.y += bulge * Math.sin(u * Math.PI * .91) * (-1.7 - 5.6 * slack + fold);
        attr.setXYZ(i * (width + 1) + j, p.x, p.y, p.z);
      }
    }
    attr.needsUpdate = true;
    web.geometry.computeVertexNormals();
  };
}

function wingRig(body, M, side) {
  const wing = group(body);
  const fromSide = ([x, y, z]) => V(x, y, z * side);
  const shoulder = fromSide([29,13,22]);
  const arm = volume(wing, M.limb, [
    [29,13,side*22,15,17,15],[20,21,side*48,12,13,11],
    [-10,20,side*68,7.8,8,7.8],[14,25,side*92,7.4,6.6,6.0],
    [30,30,side*124,5.8,5,6],[34,31,side*130,3.3,3.2,4],
  ], flesh, { dynamic: true, sides: 18, subdivisions: 5 });
  const fingers = wingRays.map((ray, i) => {
    const r = 5 - .62 * i;
    return volume(wing, M.limb, [
      [32,31,side*128,r,r,r],[14,32,side*150,r*.89,r*.75,r*.78],
      [-7,31,side*170,r*.56,r*.49,r*.58],[-30,27,side*181,r*.32,r*.33,r*.32],
      [-43,22,side*185,.15,.15,.17],
    ], flesh, { dynamic: true, sides: 9, subdivisions: 5, uvPhase: .23 * i });
  });
  const curves = fingers.map(f => new T.CatmullRomCurve3(f.points, false, 'catmullrom', .38));
  const seam = new T.CatmullRomCurve3([V(32,30,side*128),V(-9,15,side*73),V(-51,-10,side*19)]);
  const leadingSeam = new T.CatmullRomCurve3([V(32,30,side*128),V(-10,20,side*68),V(29,13,side*22)]);
  const webs = curves.map((curve, i) => webPanel(wing, M, curve, curves[i+1] ?? seam, i));
  const sleeve = webPanel(wing, M, seam, leadingSeam, 4);
  const spines = [];
  for (let i = 0; i < 6; i++) {
    const plate = group(wing);
    blade(plate,M,[0,0,0],[-(12-i*.7),4,side*2],4-i*.27,3.4-i*.22,i%2?cinder:talon);
    spines.push(plate);
  }
  const hook = group(wing);
  blade(hook,M,[0,0,0],[12,-7,side*3],4.3,3.8,talon);
  const edgeCurve = new T.CatmullRomCurve3(arm.points, false, 'catmullrom', .38);
  const elbow = V(), wrist = V(), dir = V(), target = V(), mid = V();
  const foldUpper = fromSide([-1,-.23,.51]).normalize();
  const openUpper = fromSide([-.49,.36,1]).normalize();
  const foldLower = fromSide([1,-.21,.19]).normalize();
  const openLower = fromSide([.78,.35,1]).normalize();
  const rayVectors = wingRays.map(r => [fromSide(r.folded).normalize(), fromSide(r.open).normalize()]);
  const phaseAngle = (v, angle) => v.applyAxisAngle(X, angle * side);
  function update(spread, flap, time) {
    dir.lerpVectors(foldUpper, openUpper, spread).normalize();
    elbow.copy(shoulder).addScaledVector(phaseAngle(dir, flap*.67), 57);
    dir.lerpVectors(foldLower, openLower, spread).normalize();
    wrist.copy(elbow).addScaledVector(phaseAngle(dir, flap*1.06 + .025*Math.sin(time*5)), 69);
    const p = arm.points;
    p[0].copy(shoulder);
    p[1].lerpVectors(shoulder, elbow, .42); p[1].y += 3;
    p[2].copy(elbow);
    p[3].lerpVectors(elbow, wrist, .51); p[3].y += 2;
    p[4].lerpVectors(elbow, wrist, .95);
    p[5].copy(wrist);
    arm.update();
    for (const [i, f] of fingers.entries()) {
      const ray = wingRays[i], [folded, open] = rayVectors[i];
      const splay = smoothstep(spread, .02 + i*.036, 1);
      dir.lerpVectors(folded, open, splay).normalize();
      phaseAngle(dir, flap*(1.04+i*.042));
      target.copy(wrist).addScaledVector(dir, ray.length);
      const bend = (1-spread) * (i===0 ? 16 : 12) + 3.8;
      for (let j = 0; j < f.points.length; j++) {
        const t = j/(f.points.length-1);
        f.points[j].lerpVectors(wrist, target, t);
        f.points[j].y += bend * Math.sin(Math.PI*t) - t*t*(3+i);
        f.points[j].x += spread * ray.curve * 39 * Math.sin(Math.PI*t);
        f.points[j].z += side * (i===0 ? 5 : 2) * Math.sin(Math.PI*t);
      }
      f.update();
    }
    seam.points[0].copy(wrist);
    seam.points[1].lerpVectors(wrist, seam.points[2], .68);
    seam.points[1].x -= 15;
    seam.points[1].y -= 6;
    leadingSeam.points[0].copy(wrist);
    leadingSeam.points[1].copy(elbow);
    leadingSeam.points[2].copy(shoulder);
    webs.forEach(place => place(spread));
    sleeve(spread);
    for (let i = 0; i < spines.length; i++) {
      const t = .17 + i*.139;
      edgeCurve.getPoint(t,spines[i].position);
      edgeCurve.getPoint(t+.035,mid);
      dir.subVectors(mid,spines[i].position).normalize();
      spines[i].position.y += [10.4,8.9,6.1,5.7,4.2,3.6][i];
      spines[i].quaternion.setFromUnitVectors(X, dir);
    }
    hook.position.copy(wrist);
    hook.quaternion.setFromUnitVectors(X, dir.subVectors(wrist, elbow).normalize());
  }
  return update;
}

function legRig(body, M, side) {
  const hip = V(-41, 2, side*21);
  const knee = V(), hock = V(), ankle = V();
  const foot = group(body);
  const leg = volume(body, M.limb, [
    [-41,2,side*21,17,16,15],[-30,-11,side*24,18,15,17],
    [-19,-28,side*27,12,12,11],[-18,-36,side*27,8.7,9.3,9.1],
    [-30,-47,side*26,8.7,8.5,8.8],[-46,-57,side*25,5.9,6.2,6],
    [-50,-64,side*25,5.1,5.7,5.2],[-43,-78,side*24,4.5,4.9,4.7],
    [-39,-82,side*24,5.5,5.5,5.9],
  ], ligament, { dynamic:true, vertical: X, sides: 21, subdivisions: 4 });
  volume(foot,M.limb,[[-5,1,0,2.1,2.9,3.6],[0,0,0,5.4,4.9,6.4],[7,-1,0,4.6,4.2,7.2],[15,-2,0,1.3,1.7,4]],ligament,{sides:16});
  for (const [length, splay] of [[21,-9],[26,0],[22,9],[-11,-5]]) {
    const endY = -5;
    volume(foot, M.limb, [
      [3,-1,splay*.31,3.2,3,3],[length*.49,-1.8,splay*.68,2.6,2.5,2.5],
      [length*.80,-3.6,splay,1.8,1.7,1.85],[length,-4.6,splay*1.15,1.1,1.2,1.23],
    ], ligament, { sides: 11, subdivisions: 3 });
    volume(foot,M.armor,[
      [length*.84,endY,splay*1.08,2.15,1.6,1.85],
      [length*1.03,endY-.2,splay*1.18,1.65,1.45,1.47],
      [length*1.10,endY-2.2,splay*1.22,.6,.52,.61],
      [length*1.14,endY-2.7,splay*1.23,.03,.03,.03],
    ],talon,{sides:10,subdivisions:3,plane:.78});
  }
  const femur = 42, tibia = 45, metatarsus = 25;
  const bend = V(), direction = V();
  const inverse = new T.Quaternion();
  function update(x, lift, width, pitch, flight) {
    // A planted target is expressed in ground space, then inverse transformed.
    ankle.set(x, 7.8 + lift, side * width).sub(body.position).applyQuaternion(inverse.copy(body.quaternion).invert());
    ankle.lerp(bend.set(-44,-40,side*19), flight);
    hock.copy(ankle).add(bend.set(lerp(-13,-23,flight),lerp(21,8,flight),side*1).normalize().multiplyScalar(metatarsus));
    direction.subVectors(hock, hip);
    const distance = clamp(direction.length(), 9, femur + tibia -.05);
    direction.normalize();
    hock.copy(hip).addScaledVector(direction,distance);
    const projection = (femur*femur - tibia*tibia + distance*distance)/(2*distance);
    bend.set(-direction.y,direction.x,0).normalize();
    knee.copy(hip).addScaledVector(direction,projection)
      .addScaledVector(bend,Math.sqrt(Math.max(0,femur*femur-projection*projection)));
    const p = leg.points;
    p[0].copy(hip);
    p[1].lerpVectors(hip,knee,.36);
    p[2].lerpVectors(hip,knee,.82);
    p[3].copy(knee);
    p[4].lerpVectors(knee,hock,.42);
    p[5].lerpVectors(knee,hock,.85);
    p[6].copy(hock);
    p[7].lerpVectors(hock,ankle,.73);
    p[8].copy(ankle);
    leg.update();
    foot.position.copy(ankle);
    foot.rotation.z = -pitch + flight * -.34;
  }
  return update;
}

// From tail tip to occiput: the heavy pelvic saddle gives way to a narrow
// abdomen, a keeled chest and a laterally compressed S-shaped neck.
const spine = [
  [-245,-5,0,.15,.12,.12],[-231,-3,0,2.1,2,2.5],[-214,1,0,3.2,3.1,3.9],
  [-191,3,0,4.4,4.1,5.5],[-167,4,0,6.1,5.3,7.1],
  [-145,4,0,8.3,6.6,9.1],[-123,2,0,10.7,8,12.2],[-100,0,0,13.7,10.8,15.1],
  [-78,0,0,18.4,14,20.2],[-60,1,0,23.5,20,28],[-43,2,0,27,24,31],
  [-25,1,0,25,21,26],[-9,-1,0,22,16,23],[8,2,0,26,21,29],
  [25,5,0,35,28,33],[39,7,0,34,29,28],[51,8,0,25,25,21],
  [58,14,0,19,19,17],[65,24,0,15.2,14,13.5],[73,33,0,13.1,12,11.7],
  [83,36,0,11,11.5,10.5],[94,34,0,9.7,10.5,9.9],[104,29,0,8.8,9.2,9],[112,26,0,7.4,7.6,7.5],
];

export function buildScarlet(scene) {
  const M = skinMaterials();
  const root = group(scene);
  const body = group(root, 0, 87, 0);
  const torso = volume(body,M.body,spine,flesh,{ sides: 32, subdivisions: 4, plane:.88, dynamic: true });
  const { head, jaw, cheeks } = headMesh(body, M);
  const headDirection = V(), axial = V();
  const plates = [];
  for (let i = 2; i < spine.length - 1; i++) {
    const [x,, , radius,, width] = spine[i];
    const plate = group(body);
    const length = x < -70 ? lerp(11,23,smoothstep(x,-240,-70)) : x > 46 ? 14 : 19;
    blade(plate,M,[0,radius*.77,0],[-length,radius*.31+2,0],width*.29+1.4,radius*.20+1.1,
      i%3===0 ? talon : cinder);
    if (x > -115 && x < 68) for (const side of [-1,1]) {
      blade(plate,M,[1,radius*.47,side*width*.77],[-length*.93,3.4,side*5.3],width*.19+1,radius*.13+1,cinder);
    }
    plates.push({ station:i, plate });
  }
  const tailBlade = group(body);
  blade(tailBlade,M,[9,2,0],[-50,12,0],10.8,11.6,talon);
  blade(tailBlade,M,[7,1,-1],[-34,-9,-12],6.4,4.4,cinder);
  blade(tailBlade,M,[7,1,1],[-34,-9,12],6.4,4.4,cinder);
  const legs = [-1,1].map(side => legRig(body,M,side));
  const wings = [-1,1].map(side => wingRig(body,M,side));
  const p = torso.points;
  const rear = spine.findIndex(([x]) => x === -60);
  const tailDirection = V(), neckOffset = V();
  const poses = {
    idle: () => [.035,0,0,0,0,.03],
    walk: () => [.082,0,0,0,0,.021],
    roar: t => [.37+.11*Math.cos(t*2),.04,0,.64+.16*Math.sin(t*3),.16,.20],
    attack: t => {
      const s = Math.sin(t * Math.PI / 1.34);
      const bite = Math.max(0,s)**6;
      const snap = smoothstep((t % 2.68)/2.68,.27,.34) * (1-smoothstep((t % 2.68)/2.68,.36,.45));
      return [.09+.16*bite,-.08,0,.57*bite,-.21*bite,snap*.08];
    },
    spread: t => {
      const opened = smoothstep(t,0,1.12);
      return [lerp(.035,1,opened),-.19*opened,0,.07*opened,.05*opened,.07*opened];
    },
    fly: t => [1,.36*Math.cos(t*4)-.05,1,.09,.025*Math.sin(t*4),.12],
    land: t => {
      const step = (t % 2.8)/2.8;
      return [1-smoothstep(step,.40,.96)*.92,.24*Math.cos(t*7)*(1-step),1-smoothstep(step,.04,.62),.10,-.14*Math.sin(step*Math.PI),.08];
    },
  };
  function update(time, mode, combat) {
    const [open, beat, airborne, jawAngle, lean, lift] = (poses[mode] ?? poses.idle)(time);
    const { spread = open, flap = beat, flight = airborne, gape = jawAngle, thrust = lean,
      neckLift = lift, fall = 0, altitude = flight*(63+5*Math.sin(time*4)),
      stride = time*4.2 } = combat ?? {};
    const walking = mode === 'walk';
    const pitch = .044*flight + .35*thrust + (walking ? .009*Math.sin(stride) : .008*Math.sin(time*2));
    body.rotation.set(1.43*fall,0,pitch);
    body.position.set(-thrust*27, 87+altitude-61*fall+(walking?1.3*Math.abs(Math.sin(stride)):.72*Math.sin(time*2)),0);
    for (let i = rear - 1; i >= 0; i--) {
      const [x,y] = spine[i];
      const [nx,ny] = spine[i+1];
      tailDirection.set(x-nx,y-ny,0).applyAxisAngle(Y,(.05 + .19*(1-i/rear))*Math.sin(time*1.9+(i-rear)*.41))
        .applyAxisAngle(Z,.07*Math.sin(time*1.8+i*.47)+.06*flight);
      p[i].copy(p[i+1]).add(tailDirection);
    }
    for (let i = spine.length-7; i < spine.length; i++) {
      const [x,y,z] = spine[i];
      const end = smoothstep(x,48,112);
      neckOffset.set(-thrust*32*end,neckLift*53*end+Math.sin(time*2.4)*end*1.7,.9*Math.sin(time*1.8)*end);
      p[i].set(x,y,z).add(neckOffset);
    }
    torso.update();
    head.position.copy(p.at(-1));
    headDirection.subVectors(p.at(-1),p.at(-3)).normalize();
    head.rotation.set(0,.06*Math.sin(time*1.8),Math.atan2(headDirection.y,headDirection.x)*.63+gape*.44+neckLift*.7);
    jaw.rotation.z = .023 - gape;
    cheeks.forEach(set => set());
    for (const {station,plate} of plates) {
      plate.position.copy(p[station]);
      axial.subVectors(p[station+1],p[station-1]).normalize();
      plate.quaternion.setFromUnitVectors(X,axial);
    }
    tailBlade.position.copy(p[1]);
    tailBlade.quaternion.setFromUnitVectors(X,axial.subVectors(p[2],p[0]).normalize());
    legs.forEach((pose,i) => {
      const step = stride+i*Math.PI;
      const reach = walking ? 17*Math.sin(step) : 0;
      const lift = walking ? 9*Math.max(0, Math.cos(step)) : 0;
      pose(-37+(i?1:-1)*9+reach,lift,29,pitch,Math.max(flight,fall));
    });
    wings.forEach(pose => pose(spread,flap,time));
  }
  update(0,'idle');
  return { root, update };
}
