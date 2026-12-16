import * as THREE from "./vendor/three.module.min.js";
import { bevel, group, part, swept } from "./models.js?v=forge1";

const TAU = Math.PI * 2;
const cube = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
const jewel = new THREE.IcosahedronGeometry(1, 0);
const axle = new THREE.Vector3(0, 1, 0);
const tip = new THREE.Vector3();
const pull = new THREE.Vector3();
const axis = new THREE.Vector3();
const weaponAngles = new THREE.Euler(0, 0, 0, "YXZ");
const gripOrientation = new THREE.Quaternion();
const wantedOrientation = new THREE.Quaternion();
const reachDirection = new THREE.Vector3();
const elbow = new THREE.Vector3();
const targetGrip = new THREE.Vector3();

const metal = (color, roughness = .43, metalness = .53) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const steel = metal(0xc5cfd0, .34, .58);
const spine = metal(0x65757a);
const iron = metal(0x333b40, .58);
const brass = metal(0xb39052, .36, .58);
const wood = metal(0x6e4730, .85, .04);
const leather = metal(0x3f3027, .92, .05);
const horn = metal(0xe0c59b, .56, .08);

function plate(root, outline, thickness, finish = steel) {
  return part(root, bevel(outline, thickness, Math.min(.58, thickness * .43)), finish, 0, 0, -thickness / 2, 1, 1, 1);
}

function rod(root, finish, x, length, radius, z = 0) {
  const mesh = part(root, cylinder, finish, x, 0, z, radius, length, radius);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
}

function hilt(root, width = 8) {
  rod(root, leather, -4, 21, 2);
  rod(root, brass, -14, 2, 2.7);
  part(root, cube, brass, 6, 0, 0, 3.4, width * 2, 4);
}

function connect(mesh, start, end) {
  mesh.position.copy(start).lerp(end, .5);
  axis.subVectors(end, start);
  mesh.scale.y = axis.length();
  mesh.quaternion.setFromUnitVectors(axle, axis.normalize());
}

function shield(root, broad) {
  const handle = group(root, -2, 5, -5);
  handle.rotation.set(.06, -.25, broad ? -.11 : .02);
  const outline = broad ? [[-15, 16], [-5, 22], [12, 17], [17, 5], [9, -13], [0, -24], [-13, -12], [-19, 4]] :
    [[-12, 12], [-2, 17], [11, 13], [13, -4], [0, -19], [-11, -8]];
  plate(handle, outline, broad ? 3.4 : 2.4, steel);
  const face = plate(handle, outline.map(([x, y]) => [x * .81, y * .88]), 2, iron);
  face.position.z -= 1.93;
  part(handle, jewel, brass, 0, 1, -4.65, 5, 7, 2.8);
  for (const [x, y] of [[-7, 9], [8, 9], [-7, -7], [6, -8]]) {
    part(handle, jewel, brass, x, y, -3.8, 1.3, 1.3, 1.5);
  }
  return handle;
}

const makeGear = {
  greatsword(main) {
    hilt(main, 11);
    plate(main, [[7, -5.5], [15, -9], [68, -8], [89, -4], [103, 0], [91, 5], [15, 8], [7, 5.5]], 3.1);
    plate(main, [[13, -4.7], [77, -4.1], [95, .15], [75, 3.7], [14, 4.6]], 3.4, spine);
    for (const z of [-1.9, 1.9]) part(main, cube, brass, 35, .65, z, 33, 1.1, .6);
  },
  longblade(main) {
    hilt(main, 5.8);
    plate(main, [[7, -2.1], [38, -2], [64, -1], [85, 3.2], [94, 9], [61, 3.1], [26, 2.8], [7, 2.6]], 1.45);
    plate(main, [[12, .14], [54, .51], [80, 3.35], [60, 2.21], [13, 2.24]], 1.65, spine);
  },
  twinblades(main, off) {
    for (const hand of [main, off]) {
      hilt(hand, 5.1);
      plate(hand, [[5, -3], [24, -6], [42, -1], [51, 7], [35, 4], [16, 4], [5, 2]], 1.72);
      plate(hand, [[10, -1.5], [23, -3.3], [41, 2], [21, 1.4]], 1.94, spine);
    }
  },
  hammer(main) {
    rod(main, wood, 18, 69, 2.4);
    rod(main, leather, -3, 23, 2.9);
    const head = group(main, 56, 0, 0);
    part(head, cylinder, iron, 0, 0, 0, 15, 32, 14);
    for (const y of [-15.4, 15.4]) {
      part(head, cylinder, brass, 0, y, 0, 15.3, 3.5, 14.2);
      part(head, cylinder, spine, 0, y * 1.17, 0, 12.2, 2.1, 11.9);
    }
    part(head, jewel, brass, -5, 0, 13, 5.6, 5.8, 2.2);
  },
  lance(main, off) {
    rod(main, leather, -4, 23, 2.2);
    rod(main, wood, 40, 92, 2);
    rod(main, brass, 81, 12, 3);
    plate(main, [[76, -5.65], [88, -5.45], [127, 0], [89, 6.1], [76, 5.25]], 2.9);
    plate(main, [[85, -1.8], [121, 0], [87, 2.3]], 3.2, spine);
    shield(off, false);
  },
  axe(main) {
    rod(main, wood, 19, 72, 2.1);
    rod(main, leather, -5, 21, 2.55);
    rod(main, brass, 40, 19, 2.8);
    plate(main, [[36, -4], [38, -12], [53, -22], [71, -20], [79, -8], [77, 13], [60, 20], [48, 14], [35, 6]], 3.25);
    plate(main, [[37, -5], [47, -13], [66, -16], [71, -6], [69, 9], [59, 14], [48, 9], [38, 4]], 3.65, spine);
    part(main, jewel, brass, 52, 0, 2.8, 5, 6, 2.3);
  },
  scythe(main) {
    rod(main, wood, 20, 117, 2.15);
    rod(main, leather, -1, 22, 2.7);
    rod(main, brass, 72, 15, 3.2);
    plate(main, [[73, 1], [80, 8], [94, 6], [108, -3], [114, -19], [109, -38], [97, -51],
      [99, -31], [94, -18], [83, -8], [74, -6]], 2.34);
    plate(main, [[77, 1], [82, 5], [93, 2], [104, -5], [108, -19], [104, -34], [103, -23], [97, -14], [85, -5]], 2.62, spine);
  },
  bow(main, off, gear) {
    main.visible = false;
    const grip = group(off, 3, 0, 0);
    grip.rotation.y = -.12;
    rod(grip, leather, 0, 10, 2.5).rotation.z = 0;
    for (const sign of [-1, 1]) {
      swept(grip, wood, [[0, sign * 3, 0], [4, sign * 13, 0], [1, sign * 26, 0], [-8, sign * 34, 0], [-7.5, sign * 38, 0]],
        [2.4, 2.2, 1.7, .96, .64], 7);
      swept(grip, horn, [[1.4, sign * 7, 0], [5.4, sign * 13, 0], [2.4, sign * 26, 0], [-6.7, sign * 34, 0]],
        [.69, .82, .64, .47], 6);
    }
    const strands = [-1, 1].map(() => part(grip, cylinder, horn, 0, 0, 0, .23, 1, .23));
    gear.draw = amount => {
      pull.set(-8 - 21 * amount, 0, 0);
      strands.forEach((strand, i) => connect(strand, tip.set(-7.5, i === 0 ? -38 : 38, 0), pull));
    };
    gear.draw(0);
  },
  crossbow(main) {
    part(main, cube, wood, 10, 5, 0, 49, 6, 6);
    part(main, cube, iron, 17, 9, 0, 47, 2.7, 6.5);
    part(main, cube, brass, 22, 6.4, 0, 7, 9, 8.5);
    for (const side of [-1, 1]) {
      swept(main, spine, [[28, 9, 0], [23, 9, 13 * side], [17, 9, 25 * side], [12, 9, 29 * side]], [2.8, 2.1, 1.2, .78], 7);
      connect(part(main, cylinder, horn, 0, 0, 0, .36, 1, .36), tip.set(12, 9, 29 * side), pull.set(3, 9, 0));
    }
    part(main, cube, brass, -10, 3, 0, 5.5, 7, 7.4);
  },
  chain(main, off, gear) {
    hilt(main, 4.8);
    const links = Array.from({ length: 6 }, (_, i) => {
      const segment = group(main);
      plate(segment, [[1, -2], [4, -3.6], [13, -2], [16, 0], [11, 3.3], [2, 2.45]], 1.8, i % 2 ? spine : steel);
      return segment;
    });
    const joints = links.map(() => part(main, cylinder, brass, 0, 0, 0, .69, 1, .69));
    gear.flex = (extension, curl) => {
      pull.set(7, 0, 0);
      links.forEach((segment, i) => {
        const t = (i + 1) / links.length;
        const angle = t * curl;
        const length = t * (76 + extension * 63);
        tip.set(4 + Math.cos(angle) * length, -Math.sin(t * Math.PI) * extension * 7, Math.sin(angle) * length);
        connect(joints[i], pull, tip);
        segment.position.copy(tip);
        segment.rotation.y = -angle * 1.8;
        pull.copy(tip);
      });
    };
    gear.flex(0, 0);
  },
  stake(main, off, gear) {
    rod(main, leather, -4, 18, 2.7);
    rod(main, iron, 13, 38, 5.9);
    rod(main, brass, 30, 4.7, 6.5);
    rod(main, spine, 6, 7, 7.4);
    for (const z of [-6.2, 6.2]) part(main, cube, brass, 14, 0, z, 22, 3.3, 1.8);
    gear.stake = rod(main, steel, 26, 27, 2.1);
    part(main, jewel, horn, 3, 5.7, 0, 5, 2, 3.8);
  },
  shieldblade(main, off) {
    main.visible = false;
    shield(off, true);
  },
  gauntlets(main, off) {
    for (const hand of [main, off]) {
      rod(hand, leather, -3, 15, 4.8);
      part(hand, jewel, iron, -2, 0, 0, 11, 6.8, 6.6);
      part(hand, jewel, brass, 1, 2, 0, 7.4, 5.5, 6.5);
      for (const side of [-1, 0, 1]) {
        swept(hand, horn, [[2, 4.1, side * 3.75], [8, 5.3, side * 4.15], [14, 2.5, side * 4.3]], [1.55, 1.2, .18], 6);
      }
    }
  },
  glaive(main) {
    rod(main, wood, 0, 101, 1.9);
    rod(main, leather, -2, 29, 2.35);
    for (const side of [-1, 1]) {
      const end = group(main, side * 46, 0, 0);
      end.rotation.y = side < 0 ? Math.PI : 0;
      rod(end, brass, 0, 7, 3.2);
      plate(end, [[0, -4.5], [11, -6.9], [23, -3.1], [34, 1.8], [14, 3.7], [1, 3.5]], 2.05);
      plate(end, [[3, -2.2], [12, -4.4], [27, .75], [12, 1.3]], 2.33, spine);
    }
  },
  cannon(main, off, gear) {
    part(main, cube, iron, 5, 0, 0, 32, 10, 12);
    rod(main, spine, 26, 34, 7.4);
    rod(main, iron, 42, 12, 8.2);
    rod(main, brass, 38, 5, 8.8);
    for (const z of [-6.3, 6.3]) part(main, cube, brass, 11, 6.2, z, 37, 2.1, 2.1);
    const crystal = new THREE.MeshStandardMaterial({ color: 0xffa468, emissive: 0xff6938, emissiveIntensity: .65, roughness: .29 });
    gear.core = part(main, jewel, crystal, 12, 8.8, 0, 11.8, 6.5, 6.3);
    part(main, jewel, crystal, 48.9, 0, 0, 1.55, 4.1, 4.1);
  },
};

const forgingShapes = {
  bone: bevel([[-.7,-.25], [-.4,-.70], [.1,-.57], [.97,.15], [.18,.26], [-.59,.46]], .52, .13),
  shell: bevel([[-.90,-.34], [-.43,-.61], [.45,-.60], [.91,-.12], [.53,.46], [-.48,.59]], .68, .19),
  scale: bevel([[-.92,-.25], [-.44,-.52], [.24,-.45], [.98,0], [.15,.42], [-.61,.31]], .39, .11),
  feather: bevel([[-.92,-.15], [-.18,-.38], [.25,-.61], [1,-.38], [.23,.27], [-.64,.26]], .28, .07),
};
// Hand, location and span of the stock that accepts a monster-material inlay.
const forgeFittings = {
  sword: [[1, 12, 1, 1.6, 6.7], [0, 0, 2, -4, 7]],
  greatsword: [[1, 31, -1, 2.1, 17]], longblade: [[1, 24, .8, 1.3, 10]],
  twinblades: [[0, 14, .8, 1.5, 7], [1, 14, .8, 1.5, 7]],
  hammer: [[1, 53, 1, 12, 14]], lance: [[1, 89, 1.1, 1.5, 9], [0, -3, 5, -9, 7]],
  axe: [[1, 54, -3, 2.4, 15]], scythe: [[1, 90, 0, 1.5, 12]],
  bow: [[0, 7, 14, 1.2, 8], [0, 7, -14, 1.2, 8]], crossbow: [[1, 10, 9, 2.6, 15]],
  chain: [[1, 1, 4, .8, 6]], stake: [[1, 15, 2, 5.5, 10]], shieldblade: [[0, -3, 5, -9, 11]],
  gauntlets: [[0, 1, 4.2, 5.2, 6], [1, 1, 4.2, 5.2, 6]],
  glaive: [[1, 51, 0, 1.4, 8], [1, -51, 0, 1.4, 8]], cannon: [[1, 26, 2, 7, 14]],
};

const craftedFinishes = new Map();
function forgedFinish(recipe) {
  if (!craftedFinishes.has(recipe.kind)) {
    const [edge, base, accent] = recipe.series.palette;
    const shell = metal(base, .73, .20);
    const blade = metal(edge, .48, recipe.series.shape === "bone" ? .15 : .48);
    const lining = metal(accent, .46, .34);
    if (recipe.rarity === 7) lining.emissive.set(accent);
    craftedFinishes.set(recipe.kind, { shell, blade, lining });
  }
  return craftedFinishes.get(recipe.kind);
}

function recolorGear(gear, id, recipe) {
  gear.finishKey = recipe?.kind ?? "standard";
  for (const group of gear.fittings ?? []) group.removeFromParent();
  gear.fittings = [];
  gear.originalFinishes ??= gear.nodes.flatMap((node, side) => {
    const surfaces = [];
    node.traverse(mesh => {
      if (!mesh.isMesh || mesh.material === gear.core?.material) return;
      const material = mesh.material;
      const accent = material === brass || id === "sword" && (side === 1 ? surfaces.length === 1 : surfaces.length > 3);
      const edge = material === steel || material === horn || id === "sword" && (side === 1 ? surfaces.length === 2 : surfaces.length === 0);
      const key = accent ? "lining" : edge ? "blade" : material === leather ? null : "shell";
      surfaces.push({ mesh, material, key });
    });
    return surfaces;
  });
  const materials = recipe ? forgedFinish(recipe) : null;
  for (const { mesh, material, key } of gear.originalFinishes) mesh.material = materials?.[key] ?? material;
  if (!recipe) return;
  gear.fittings = forgeFittings[id].map(([hand, x, y, z, span]) => {
    const mount = group(gear.nodes[hand], x, y, z);
    const shape = recipe.series.shape;
    const flip = z < 0 ? -1 : 1;
    const plate = forgingShapes[shape];
    if (shape === "bone") {
      part(mount, plate, materials.blade, 0, 0, -.13 * flip, span, span * .49, 1.6 * flip).rotation.z = .18;
      part(mount, plate, materials.shell, -span * .21, span * .20, .45 * flip, span * .58, span * .42, flip).rotation.z = .64;
    } else {
      const lean = shape === "feather" ? -.43 : shape === "scale" ? -.22 : .06;
      for (let row = 0; row < 3; row++) {
        const cover = part(mount, plate, materials.shell, (row - 1) * span * .61, (row % 2 - .5) * span * .20,
          (.71 + row * .13) * flip, span * .62, span * .46, 1.85 * flip);
        cover.rotation.z = lean;
      }
      part(mount, plate, materials.lining, span * .14, 0, 1.92 * flip, span * .48, span * .10, .54 * flip).rotation.z = lean;
    }
    return mount;
  });
}

export function hunterArmory(hunter) {
  const rack = new Map([["sword", { nodes: hunter.starterWeapons }]]);
  let selected;
  return (id, recipe, hunterState, time) => {
    if (id !== selected) {
      for (const piece of rack.get(selected)?.nodes ?? []) piece.visible = false;
    }
    if (!rack.has(id)) {
      const left = group(hunter.grips[0]), right = group(hunter.grips[1]);
      const gear = { nodes: [left, right], left, right };
      makeGear[id](right, left, gear);
      rack.set(id, gear);
    }
    const gear = rack.get(id);
    if (gear.finishKey !== (recipe?.kind ?? "standard")) recolorGear(gear, id, recipe);
    if (recipe?.rarity === 7) {
      const energy = Math.max(hunterState.forgedCharge / 5, Number(hunterState.forgedAwakeUntil > time));
      forgedFinish(recipe).lining.emissiveIntensity = .15 + .85 * energy;
    }
    if (id !== selected) for (const piece of gear.nodes) piece.visible = true;
    selected = id;
    return gear;
  };
}

const restPoses = {
  greatsword: [.69, .42, .65, -.65, .67], longblade: [.31, -.40, .28, -.38, .42], twinblades: [.64, -.23, .61, .25, .15],
  hammer: [.57, .39, .64, -.61, .28], lance: [.54, -.21, .65, -.36, .11], axe: [.61, .35, .64, -.64, .34],
  scythe: [.66, .49, .49, -.36, .29], bow: [.53, -.47, .78, -.7, .02], crossbow: [.64, .40, .71, -.47, .02],
  chain: [.34, -.34, .28, -.11, .38], stake: [.72, -.18, .67, -.48, .16], shieldblade: [.34, -.30, .85, -.62, 0],
  gauntlets: [.9, -.32, .81, .43, 0], glaive: [.63, .22, .56, -.45, .10], cannon: [.72, .42, .76, -.53, .04],
};

const supportGrips = {
  greatsword: [-10, 0, 0], hammer: [3, 0, 0], axe: [-5, 0, 0], scythe: [-9, 0, 0],
  crossbow: [10, 1, -4], cannon: [11, -3, -5],
};

function orientWeapon(hunter, node, index, pitch, yaw, roll = 0) {
  const arm = hunter.arms[index], forearm = hunter.forearms[index];
  gripOrientation.copy(arm.quaternion).multiply(forearm.quaternion).invert();
  wantedOrientation.setFromEuler(weaponAngles.set(roll, yaw, pitch));
  node.quaternion.multiplyQuaternions(gripOrientation, wantedOrientation);
}

function supportWeapon(hunter, node, mainHand, grip) {
  const side = 1 - mainHand;
  const support = hunter.arms[side], forearm = hunter.forearms[side];
  targetGrip.set(...grip);
  node.localToWorld(targetGrip);
  hunter.body.worldToLocal(targetGrip);
  reachDirection.subVectors(targetGrip, support.position);
  const upper = forearm.position.length(), lower = hunter.grips[side].position.length();
  const range = THREE.MathUtils.clamp(reachDirection.length(), Math.abs(upper - lower) + .05, upper + lower - .08);
  reachDirection.normalize();
  const distanceToElbow = (upper * upper + range * range - lower * lower) / (2 * range);
  const bend = side ? .56 : -.56;
  elbow.set(0, -1, bend).addScaledVector(reachDirection, reachDirection.y - bend * reachDirection.z).normalize();
  elbow.multiplyScalar(Math.sqrt(Math.max(0, upper * upper - distanceToElbow * distanceToElbow))).addScaledVector(reachDirection, distanceToElbow);
  support.quaternion.setFromUnitVectors(axis.copy(forearm.position).normalize(), tip.copy(elbow).normalize());
  gripOrientation.copy(support.quaternion).invert();
  reachDirection.multiplyScalar(range).sub(elbow).normalize().applyQuaternion(gripOrientation);
  forearm.quaternion.setFromUnitVectors(axis.copy(hunter.grips[side].position).normalize(), reachDirection);
}

function strikePose(player, time) {
  if (player.charge) return { pull: .44 + .56 * Math.min(1, (time - player.charge.started) / player.charge.move.hold), drive: 0, beat: 0 };
  if (player.attack <= 0) return { pull: 0, drive: 0, beat: 0 };
  const { hits, duration } = player.swing;
  const elapsed = duration - player.attack;
  const next = hits.findIndex(hit => elapsed <= hit + .067);
  const beat = next < 0 ? hits.length - 1 : next;
  const contact = hits[beat];
  const start = beat ? hits[beat - 1] + .055 : 0;
  const commit = Math.max(start + .014, contact - Math.min(.14, (contact - start) * .43));
  const settle = hits[beat + 1] ? contact + .105 : duration;
  const drive = THREE.MathUtils.smoothstep(elapsed, commit, contact + .04) *
    (1 - THREE.MathUtils.smoothstep(elapsed, contact + .045, settle));
  const prepared = beat === 0 ? player.swing.prepared ?? 0 : 0;
  const load = Math.max(prepared, THREE.MathUtils.smoothstep(elapsed, start, commit)) *
    (1 - THREE.MathUtils.smoothstep(elapsed, commit, contact + .012));
  return { pull: load, drive, beat };
}

export function poseHunterWeapon(hunter, gear, player, time, stride) {
  const { id } = player.weapon;
  const [left, right] = hunter.arms;
  const [restRight, yawRight, restLeft, yawLeft, basePitch] = restPoses[id];
  const { pull: load, drive: hit, beat } = strikePose(player, time);
  const movingWeapon = player.attack > 0 || player.charge;
  const pose = movingWeapon ? (player.charge?.move ?? player.swing).pose : player.weapon.normal.pose;
  const progress = player.attack > 0 ? 1 - player.attack / player.swing.duration : 0;
  const side = (player.attackId + beat) % 2 ? 1 : -1;
  const kick = player.swimming ? .75 : 1;
  const step = player.moving ? stride * .11 : 0;
  let pitch = basePitch, yaw = id === "glaive" ? -.83 : -.14, roll = 0;
  left.rotation.set(0, yawLeft, restLeft - step);
  right.rotation.set(0, yawRight, restRight + step);
  gear.left.rotation.set(0, 0, 0);
  gear.right.rotation.set(0, 0, 0);

  switch (pose) {
    case "overhead":
    case "hammer":
      right.rotation.z += (1.55 * load - 1.36 * hit) * kick;
      left.rotation.z += (1.31 * load - .88 * hit) * kick;
      hunter.body.position.y -= (id === "greatsword" ? 11 * load + 8 * hit : 12 * hit) * kick;
      hunter.body.rotation.z += (.32 * load - .63 * hit) * kick;
      pitch += (1.57 * load - 1.43 * hit) * kick;
      yaw += .43 * load - .14 * hit;
      break;
    case "hammerSide":
      right.rotation.z += .26 * load + .82 * hit;
      right.rotation.y += .94 * load - .65 * hit;
      hunter.body.rotation.y += .65 * load - .76 * hit;
      hunter.body.position.y -= 8 * load;
      pitch -= .40 * load - .29 * hit;
      yaw += 1.42 * load - 1.49 * hit;
      break;
    case "hammerLift":
      right.rotation.z += -.58 * load + 1.24 * hit;
      left.rotation.z += -.33 * load + .69 * hit;
      hunter.body.position.y -= 12 * load - 4 * hit;
      hunter.body.rotation.z += -.43 * load + .34 * hit;
      pitch -= .88 * load - 1.22 * hit;
      break;
    case "axe":
    case "axeReturn":
    case "reap":
    case "reapReturn":
    case "reapPull":
    case "long":
    case "longSweep":
    case "longCounter":
    case "chain":
    case "chainReturn": {
      const reverse = pose === "reapReturn" || pose === "axeReturn" || pose === "chainReturn" ? -side : side;
      const sweep = pose === "longSweep" || pose === "reap" || pose === "reapReturn" ? 1.26 : 1;
      right.rotation.z += (.91 * load - .39 * hit) * kick;
      right.rotation.y += reverse * (-1.58 * load + 1.68 * hit) * sweep;
      left.rotation.z += (.52 * load + .20 * hit) * kick;
      hunter.body.rotation.y += reverse * (-.40 * load + .67 * hit) * sweep;
      pitch += .48 * load - (pose === "axe" ? .94 : pose === "axeReturn" ? -.84 : .30) * hit;
      yaw += reverse * (-1.20 * load + 1.49 * hit) * sweep;
      roll = pose.startsWith("reap") ? 1.13 : .47 * load - .72 * hit;
      if (pose === "reapPull") {
        hunter.body.rotation.z += .47 * hit;
        hunter.body.position.y -= 7 * load;
        pitch += -.26 * load + .49 * hit;
        yaw -= reverse * 1.19 * hit;
      }
      if (pose === "longCounter") {
        hunter.body.rotation.z -= .42 * hit;
        pitch += .55 * hit;
      }
      break;
    }
    case "dual":
    case "dualRun":
    case "dualSpin":
    case "punch":
    case "punchHook":
    case "punchDash":
    case "punchLift": {
      const lead = side === 1 ? right : left;
      const trail = side === 1 ? left : right;
      const dual = id === "twinblades";
      lead.rotation.z += (-.48 * load + .90 * hit) * kick;
      lead.rotation.y += side * (dual ? -1.08 * load + 1.55 * hit : .22 * load - .25 * hit);
      trail.rotation.z -= .36 * hit;
      hunter.body.rotation.y += side * (.17 * load - .38 * hit);
      if (dual) {
        orientWeapon(hunter, gear.left, 0, .16 + .32 * load - .45 * hit, .21 + .93 * hit);
        yaw -= .92 * hit;
      }
      if (pose === "dualRun" || pose === "punchDash") hunter.body.rotation.z -= .40 * (load + hit);
      if (pose === "dualSpin") hunter.body.rotation.y += TAU * THREE.MathUtils.smoothstep(progress, .04, .89);
      if (pose === "punchHook") lead.rotation.y += side * (.62 * load - 1.17 * hit);
      if (pose === "punchLift") {
        lead.rotation.z += .95 * hit;
        hunter.body.position.y -= 11 * load - 6 * hit;
        hunter.body.rotation.z += .37 * hit;
      }
      break;
    }
    case "thrust":
    case "guardThrust":
    case "longThrust":
    case "stake":
    case "stakeFire":
      right.rotation.z += (-.42 * load + .97 * hit) * kick;
      right.rotation.y -= .19 * hit;
      pitch += .35 * load - .24 * hit;
      hunter.body.rotation.z += pose === "stakeFire" ? .36 * hit : -.24 * hit;
      if (pose === "guardThrust") left.rotation.z += .28 + .16 * hit;
      if (pose === "longThrust") right.rotation.z += .21 * hit;
      break;
    case "shield":
    case "shieldEdge":
    case "shieldDrive":
      left.rotation.z += (.52 * load + .91 * hit) * kick;
      left.rotation.y += pose === "shieldEdge" ? .89 * load - .91 * hit : -.38 * hit;
      right.rotation.z += .29 * load;
      hunter.body.rotation.y += -.27 * load + .50 * hit;
      if (pose === "shieldDrive" || pose === "shield") {
        hunter.body.position.y -= .11 * (load + hit) * 62;
        hunter.body.rotation.z -= .39 * hit;
      }
      break;
    case "draw":
    case "drawSpread":
    case "drawStep":
      left.rotation.z += (.46 * load + .38 * hit) * kick;
      left.rotation.y -= .37 * load;
      right.rotation.z += (.81 * load + .25 * hit) * kick;
      right.rotation.y -= 1.3 * load;
      orientWeapon(hunter, gear.left, 0, (player.swing.aimPitch ?? .04) + .12 * hit, 0, pose === "drawSpread" ? .74 : .19);
      break;
    case "aim":
    case "cannon":
      right.rotation.z += (.39 * load + .55 * hit) * kick;
      left.rotation.z += (.41 * load + .32 * hit) * kick;
      pitch = (player.attack > 0 ? player.swing.aimPitch ?? 0 : basePitch + .2) + .18 * hit;
      yaw = player.attack > 0 ? 0 : -.55;
      const recoil = id === "cannon" ? .58 : .29;
      hunter.body.rotation.z += -.16 * load + recoil * hit;
      if (!movingWeapon && player.stance === "reload") {
        right.rotation.z -= .41;
        left.rotation.z += .28 * Math.cos((player.reloadAt - time) * 8);
        pitch = -.28;
      }
      if (!movingWeapon && (player.stance === "brace" || player.stance === "setting")) {
        const weight = THREE.MathUtils.smoothstep(time, player.actionAt, player.actionAt + .28);
        pitch = THREE.MathUtils.lerp(pitch, .035, weight);
        yaw *= 1 - weight;
        right.rotation.z += .20 * weight;
      }
      if (player.stance === "charge" || player.stance === "cooling") {
        right.rotation.z += .37;
        pitch = player.stance === "cooling" ? -.36 : .47;
        hunter.body.position.y -= 6;
      }
      break;
    case "spin":
    case "spinAdvance":
    case "spinCircle": {
      const turn = progress * TAU * (player.swing.special ? 2 : 1);
      right.rotation.z += .40 * Math.sin(turn) + .59 * hit;
      yaw += turn + .32 * load;
      roll += (pose === "spinCircle" ? .05 : .52) + .34 * Math.sin(turn);
      hunter.body.rotation.y += pose === "spinCircle" || player.swing.special ? turn : -.49 * Math.sin(turn);
      hunter.body.rotation.z -= pose === "spinAdvance" ? .30 * hit : .09 * load;
      break;
    }
  }

  if (player.guard) {
    if (id === "lance" || id === "shieldblade") {
      left.rotation.z = 1.25 + .61 * hit;
      left.rotation.y = -.93;
    } else if (id === "greatsword") {
      right.rotation.set(0, -1.05, 1.18);
      pitch = .57;
      yaw = -1.15;
    } else if (id === "gauntlets") {
      left.rotation.set(.31, -.47, 1.36);
      right.rotation.set(-.38, .28, 1.21);
    } else {
      left.rotation.z = 1.52;
      right.rotation.z = 1.28;
      left.rotation.y = -.52;
      right.rotation.y = .36;
    }
  }
  if (id === "stake" && player.stance === "charge") {
    left.rotation.z += .52;
    right.rotation.z += .36;
    pitch = .65;
  }
  if (id !== "gauntlets" && id !== "shieldblade" && id !== "bow") orientWeapon(hunter, gear.right, 1, pitch, yaw, roll);
  if (supportGrips[id] && !player.dodge) supportWeapon(hunter, gear.right, 1, supportGrips[id]);
  if (id === "bow" && load > .18) supportWeapon(hunter, gear.left, 0, [-8 - 21 * load, 0, 0]);
  gear.draw?.(load);
  if (gear.flex) {
    const extended = THREE.MathUtils.smoothstep(time, player.chainSwitch - .24, player.chainSwitch);
    const reach = (player.chainOpen ? extended : 1 - extended) * .28;
    gear.flex(pose === "chainReturn" ? 1 - .68 * hit : pose === "chain" ? .53 + .47 * hit : reach,
      pose.startsWith("chain") ? (side * (.13 + .43 * load) - .22 * hit) : reach * 1.5);
  }
  if (gear.stake) gear.stake.position.x = 25 - 8 * load + 26 * hit - (player.stance === "charge" ? 8 * player.weaponFocus / .56 : 0);
  if (gear.core) {
    if (gear.crystal !== player.crystal) {
      gear.crystal = player.crystal;
      gear.core.material.color.set(player.core.color);
      gear.core.material.emissive.copy(gear.core.material.color);
    }
    gear.core.material.emissiveIntensity = .45 + player.momentum * .21 + .92 * load + hit;
  }
}
