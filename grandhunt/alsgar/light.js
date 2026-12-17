import * as THREE from "../vendor/three.module.min.js";
import { poseCurve } from "../apex-motion.js";

export function createRadiantEffects(scene, model) {
  const uniforms = { power: { value: .38 }, travel: { value: .40 }, sweep: { value: 0 } };
  model.traverse(mesh => {
    if (mesh.material?.name !== "Als gar | light in armor seams") return;
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.radiantPower = uniforms.power;
      shader.uniforms.radiantTravel = uniforms.travel;
      shader.uniforms.radiantSweep = uniforms.sweep;
      shader.vertexShader = "varying float seamPosition;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nseamPosition = position.z;");
      shader.fragmentShader =
        "uniform float radiantPower;\nuniform float radiantTravel;\nuniform float radiantSweep;\nvarying float seamPosition;\n" +
        shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float distanceFromChest = abs(seamPosition - 0.4);
          float wave = 1.0 - smoothstep(0.055, 0.45, abs(distanceFromChest - radiantTravel));
          totalEmissiveRadiance *= radiantPower + wave * radiantSweep;`);
    };
    mesh.material.emissiveIntensity = 1;
  });

  const jaw = model.getObjectByName("jaw");
  const jawPosition = new THREE.Vector3();
  const light = new THREE.PointLight(0xffc673, 0, 2.0, 2);
  scene.add(light);
  const leaks = [["chest", .39, .11, -.03, 0], ["tail04", .22, .12, 0, 1.52]].map(([name, x, y, z, distance]) => {
    const lamp = new THREE.PointLight(0xffcb75, 0, .92, 2);
    scene.add(lamp);
    return { bone: model.getObjectByName(name), lamp, offset: new THREE.Vector3(x, y, z), distance };
  });
  const shock = new THREE.Group();
  shock.visible = false;
  for (const [radius, center, color] of [[1, .78, 0xffe8b6], [.88, .79, 0xffb84e], [.67, .62, 0xffe3a7]]) {
    const edge = new THREE.Mesh(new THREE.RingGeometry(center, radius, 50, 2, .14, Math.PI * 1.75),
      new THREE.ShaderMaterial({
        uniforms: { shade: { value: new THREE.Color(color) }, alpha: { value: 0 }, inner: { value: center / radius } },
        vertexShader: `varying vec2 profile;
          void main() { profile = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 shade;
          uniform float alpha;
          uniform float inner;
          varying vec2 profile;
          void main() {
            float along = (length(profile) - inner) / (1.0 - inner);
            float softEdge = smoothstep(0.0, 0.25, along) * (1.0 - smoothstep(0.45, 1.0, along));
            float azimuth = atan(profile.y, profile.x);
            float streak = 0.59 + 0.27 * sin(azimuth * 4.0 + inner * 14.0) + 0.14 * sin(azimuth * 13.0);
            gl_FragColor = vec4(shade, alpha * softEdge * streak);
            #include <colorspace_fragment>
          }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }));
    edge.rotation.set(.19 + radius * .34, .36, radius * 1.3);
    edge.position.z = (1 - radius) * -.45;
    shock.add(edge);
  }
  scene.add(shock);

  return {
    update(motion, time) {
      let glow = .30, wave = 0, travel = 0, life = 1;
      if (motion === "RadiantRelease") {
        glow = poseCurve(time, 0, .30, 1.0, .46, 1.63, 1.12, 2.24, 1.21, 3.45, .90, 4.23, .47, 5.7, .30);
        wave = poseCurve(time, .35, 0, 1.62, 7.2, 2.25, 6.7, 3.67, 0);
        travel = (time - .4) * .72;
      } else if (motion === "LightFang") {
        glow = poseCurve(time, 0, .30, .47, .82, .72, 2.82, 1.05, 1.11, 1.56, .3);
        wave = poseCurve(time, .12, 0, .65, 4.2, 1.01, 0);
        travel = (time - .14) * 1.15;
        life = (time - .74) / .49;
      } else if (motion === "RadiantCollapse") {
        glow = poseCurve(time, 0, .30, .86, .85, 1.68, 3.2, 1.98, 7.62, 2.28, 2.75, 3.16, .57, 4.2, .30);
        wave = poseCurve(time, .17, 0, 1.29, 6.4, 2.57, 3.35, 3.18, 0);
        travel = (time - .18) * .88;
        life = (time - 1.99) / .80;
      }
      uniforms.power.value = glow;
      uniforms.sweep.value = wave;
      uniforms.travel.value = travel;
      jaw.getWorldPosition(jawPosition);
      light.position.copy(jawPosition);
      light.position.y += .04;
      light.position.z += .24;
      light.intensity = Math.max(0, glow - .43) * .21;
      for (const { bone, lamp, offset, distance } of leaks) {
        bone.getWorldPosition(lamp.position).add(offset);
        lamp.intensity = Math.max(0, glow - .52) * .055 + wave * Math.max(0, 1 - Math.abs(distance - travel) / .58) * .075;
      }
      shock.visible = life >= 0 && life < 1;
      if (!shock.visible) return;
      shock.position.copy(jawPosition);
      shock.position.y -= .032;
      shock.position.z += .22 + life * (motion === "LightFang" ? .68 : 1.06);
      shock.scale.setScalar(.12 + Math.sqrt(life) * (motion === "LightFang" ? .48 : .80));
      for (const [index, edge] of shock.children.entries()) edge.material.uniforms.alpha.value =
        .86 * (1 - life) ** 1.5 / (index * .39 + 1);
    },
  };
}
