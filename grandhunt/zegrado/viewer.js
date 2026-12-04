import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const views = Array.from(document.querySelectorAll("[data-view]"));
const charge = document.querySelector("#charge");
const directions = {
  quarter: [.86, .23, 1],
  front: [0, .14, 1],
  side: [1, .045, .015],
  rear: [.72, .29, -1],
  top: [0, 1, .001],
  head: [.87, .12, 1],
};

function groundShadow(bounds) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const fade = ctx.createRadialGradient(64, 64, 8, 64, 64, 63);
  fade.addColorStop(0, "#0c1620c4");
  fade.addColorStop(.68, "#0e172070");
  fade.addColorStop(1, "#0e172000");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);

  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.46, size.z * 1.12),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(center.x, bounds.min.y - .06, center.z);
  return shadow;
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.setAttribute("aria-label", "回転・拡大できるゼグラード");
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xddecff, 0x8eacae, 2.05));
  for (const [color, strength, x, y, z] of [
    [0xf6e9db, 3.34, 7, 12, 9],
    [0xb6dafc, 2.8, -7, 6, -11],
    [0xc7e6fc, 1.17, -9, 2, 10],
  ]) {
    const light = new THREE.DirectionalLight(color, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const { scene: model } = await new GLTFLoader().loadAsync("./zegrado.glb?v=zegrado1");
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const head = new THREE.Vector3(...model.userData.headTarget);
  const body = model.getObjectByName("Zegrado_skin") ?? model.children.find(node => node.isMesh);
  const positions = body.geometry.getAttribute("position");
  const electrodes = new Map();

  model.traverse(node => {
    if (!node.isMesh) return;
    for (const map of [node.material.map, node.material.normalMap, node.material.roughnessMap]) {
      if (map) map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 6);
    }
    if (Number.isInteger(node.userData.chargeIndex)) electrodes.set(node.userData.chargeIndex, node.material);
  });
  scene.add(model, groundShadow(bounds));

  const camera = new THREE.PerspectiveCamera(33, 1, .04, 250);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 148;
  const up = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3();
  const horizontal = new THREE.Vector3();
  const vertical = new THREE.Vector3();
  let current = "quarter", dragged = false;
  let charging = false, frame = 0, chargeStart = 0;

  function draw() { renderer.render(scene, camera); }

  function select(view) {
    current = view;
    dragged = false;
    const close = view === "head";
    const portrait = camera.aspect < .95;
    const direction = new THREE.Vector3(...directions[view]);
    if (portrait && view === "quarter") direction.set(.60, .38, 1);
    if (portrait && view === "rear") direction.set(.57, .36, -1);
    direction.normalize();
    const focus = close ? head : center;
    horizontal.crossVectors(up, direction).normalize();
    vertical.crossVectors(direction, horizontal);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let distance = close ? 6.2 : 12;
    for (let i = 0; i < positions.count; i += 5) {
      point.fromBufferAttribute(positions, i).applyMatrix4(body.matrixWorld);
      if (close && point.z < head.z - 2.2) continue;
      point.sub(focus);
      const width = Math.abs(point.dot(horizontal)) / (tan * camera.aspect);
      const height = Math.abs(point.dot(vertical)) / tan;
      distance = Math.max(distance, point.dot(direction) + Math.max(width, height) * (close ? 1.23 : 1.12));
    }
    controls.target.copy(focus);
    camera.position.copy(focus).addScaledVector(direction, Math.min(controls.maxDistance, distance));
    controls.update();
    for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    draw();
  }

  function chargeFrame(time) {
    if (!charging) return;
    const t = ((time - chargeStart) / 1000) % 3.9;
    for (const [index, material] of electrodes) {
      const age = t - index * .105;
      const flash = THREE.MathUtils.smoothstep(age, 0, .16) * (1 - THREE.MathUtils.smoothstep(age, .38, 1.3));
      material.emissiveIntensity = 1 + 19.5 * flash;
    }
    draw();
    frame = requestAnimationFrame(chargeFrame);
  }

  function resize() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (dragged) draw();
    else select(current);
  }

  controls.addEventListener("change", draw);
  controls.addEventListener("start", () => { dragged = true; });
  for (const button of views) {
    button.disabled = false;
    button.addEventListener("click", () => select(button.dataset.view));
  }
  charge.disabled = false;
  charge.addEventListener("click", () => {
    charging = !charging;
    charge.setAttribute("aria-pressed", String(charging));
    charge.textContent = charging ? "蓄電を止める" : "蓄電を見る";
    if (charging) {
      chargeStart = performance.now();
      frame = requestAnimationFrame(chargeFrame);
    } else {
      cancelAnimationFrame(frame);
      for (const material of electrodes.values()) material.emissiveIntensity = 1;
      draw();
    }
  });
  model.updateMatrixWorld(true);
  status.hidden = true;
  new ResizeObserver(resize).observe(stage);
  resize();
}

start().catch(error => {
  console.error("Zegrado viewer:", error);
  status.textContent = "3Dモデルを表示できませんでした。GLBは下のボタンから取得できます。";
});
