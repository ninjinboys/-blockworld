import * as THREE from "../vendor/three.module.min.js";
import { poseCurve } from "../apex-motion.js?v=ostelgar-bite-grab1";
import { crusherImpact, fangImpacts, releaseImpact } from "./special-motions.js?v=1";

export function createDarkEffects(scene, model) {
  const seams = new Set();
  model.traverse(mesh => {
    if (mesh.material?.name === "Ironjaw | energy in armor seams") seams.add(mesh.material);
  });
  const lights = [["chest", -.32, .11, -.03], ["jaw", .15, -.045, .15], ["tail04", -.18, .105, -.01]]
    .map(([joint, x, y, z]) => {
      const light = new THREE.PointLight(0xa354fa, 0, 1.10, 2);
      scene.add(light);
      return { light, bone: model.getObjectByName(joint), offset: new THREE.Vector3(x, y, z) };
    });

  const image = document.createElement("canvas");
  image.width = image.height = 48;
  const brush = image.getContext("2d");
  const falloff = brush.createRadialGradient(24, 24, 1, 24, 24, 24);
  falloff.addColorStop(0, "#ffffffb0");
  falloff.addColorStop(.45, "#ffffff61");
  falloff.addColorStop(1, "#ffffff00");
  brush.fillStyle = falloff;
  brush.fillRect(0, 0, 48, 48);
  const dustGeometry = new THREE.BufferGeometry();
  const trajectories = Array.from({ length: 28 }, (_, index) => {
    const mix = (index * 17 % 29) / 28;
    return { angle: index * 2.39996, speed: .48 + mix * .81, arc: .19 + mix * .54, delay: (index % 4) * .035 };
  });
  const positions = new THREE.BufferAttribute(new Float32Array(trajectories.length * 3), 3);
  dustGeometry.setAttribute("position", positions);
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(image), color: 0xaf9ba4, size: .085, opacity: 0, transparent: true, depthWrite: false,
  }));
  dust.frustumCulled = false;
  dust.visible = false;
  scene.add(dust);

  return {
    update(motion, t) {
      let energy = 0, jaw = 0, tail = 0;
      if (motion === "DarkRelease") {
        energy = poseCurve(t, 0, 0, 1.16, .48, releaseImpact, 2.68, 2.17, 2.24, 3.83, 1.68, 4.57, .51, 5.38, 0);
        jaw = poseCurve(t, .84, 0, 1.91, 1.3, 2.58, .70, 4.33, .49, 5.11, 0);
        tail = poseCurve(t, 1.15, 0, 2.45, 1.04, 3.37, .62, 4.61, 0);
      } else if (motion === "DarkFangChain") {
        jaw = Math.max(...fangImpacts.map(at => poseCurve(t, at - .19, 0, at, 1.36, at + .21, 0)));
        energy = poseCurve(t, 0, 0, .43, .84, 1.60, 1.54, 2.30, .47, 3.04, 0) + jaw * .42;
        tail = energy * .33;
      } else if (motion === "BoneCrusher") {
        energy = poseCurve(t, 0, 0, .88, .61, 1.58, 2.36, crusherImpact, 3.46, 2.11, 1.51, 2.76, .58, 3.85, 0);
        jaw = poseCurve(t, 1.05, 0, 1.62, .65, crusherImpact, 1.49, 2.38, .41, 3.16, 0);
        tail = energy * .41;
      }
      for (const material of seams) material.emissiveIntensity = 1.93 * (1 + energy);
      const power = [energy * .085, jaw * .14, tail * .095];
      for (const [i, { light, bone, offset }] of lights.entries()) {
        bone.getWorldPosition(light.position).add(offset);
        light.intensity = power[i];
      }

      const elapsed = t - crusherImpact;
      dust.visible = motion === "BoneCrusher" && elapsed >= 0 && elapsed < .94;
      if (!dust.visible) return;
      dust.material.opacity = .62 * (1 - elapsed / .94) ** 1.45;
      for (const [index, { angle, speed, arc, delay }] of trajectories.entries()) {
        const time = Math.max(0, elapsed - delay);
        const radius = .08 + speed * time;
        positions.setXYZ(index, Math.cos(angle) * radius, .015 + Math.max(0, arc * time - time * time * .77),
          .69 + Math.sin(angle) * radius * .82);
      }
      positions.needsUpdate = true;
    },
  };
}
