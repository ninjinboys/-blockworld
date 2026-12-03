import * as THREE from "three";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "./vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const buttons = Array.from(document.querySelectorAll("[data-view]"));

async function showModel() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  renderer.domElement.setAttribute("aria-label", "回転・拡大できる断顎竜");
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .04, 24);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = .27;
  controls.maxDistance = 6;
  controls.maxPolarAngle = Math.PI * .53;

  scene.add(new THREE.HemisphereLight(0xf6ead7, 0x977261, 1.72));
  for (const [color, intensity, x, y, z] of [
    [0xffdeba, 3.0, 2.3, 3.8, 2.2],
    [0xc4dbff, 1.36, -3.0, 2.0, 1.1],
    [0xe5ad6a, 2.74, 1.15, 3.1, -3.4],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const { scene: model } = await new GLTFLoader().loadAsync("./ironjaw.glb");
  model.traverse(node => {
    if (node.isMesh) {
      for (const texture of [node.material.map, node.material.normalMap, node.material.roughnessMap]) {
        if (texture) texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      }
    }
  });
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());

  const contact = document.createElement("canvas");
  contact.width = contact.height = 96;
  const brush = contact.getContext("2d");
  const shadow = brush.createRadialGradient(48, 48, 6, 48, 48, 48);
  shadow.addColorStop(0, "#11130d9c");
  shadow.addColorStop(.53, "#11130d6a");
  shadow.addColorStop(1, "#11130d00");
  brush.fillStyle = shadow;
  brush.fillRect(0, 0, 96, 96);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.2), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(contact), transparent: true, depthWrite: false,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, box.min.y - .01, center.z);
  scene.add(ground);

  const views = {
    quarter: { direction: [3.7, .96, 1.35], distance: 2.75, target: center },
    profile: { direction: [4, .56, .66], distance: 2.78, target: center },
    back: { direction: [1.56, 1.1, -3.45], distance: 3.0, target: center },
    head: { direction: [2.55, .53, 1.04], distance: 1.11, target: new THREE.Vector3(-.62, .47, .73) },
  };
  let current = "quarter";
  let manual = false;
  function draw() { renderer.render(scene, camera); }

  function frame(name) {
    const { direction, distance, target } = views[name];
    current = name;
    manual = false;
    controls.target.copy(target);
    const fit = Math.max(1, (name === "head" ? .89 : 1.35) / camera.aspect);
    camera.position.copy(target).addScaledVector(new THREE.Vector3(...direction).normalize(), distance * fit);
    controls.update();
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === name));
    draw();
  }

  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener("click", () => frame(button.dataset.view));
  }
  controls.addEventListener("start", () => { manual = true; });
  controls.addEventListener("change", draw);
  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (manual) draw();
    else frame(current);
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  status.hidden = true;
  stage.dataset.ready = "true";
}

showModel().catch(error => {
  console.error(error);
  status.textContent = "3D表示を開始できませんでした。GLBは下のボタンから開けます。";
});
