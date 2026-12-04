import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const buttons = Array.from(document.querySelectorAll("[data-view]"));
const poseButtons = Array.from(document.querySelectorAll("[data-pose]"));
const views = {
  quarter: [.40, .12, 1],
  front: [0, .10, 1],
  side: [1, .08, .02],
  back: [0, .19, -1],
  top: [0, 1, .002],
  breast: [0, -.08, 1],
  head: [.76, .015, 1],
};
const closeViews = {
  breast: { target: [-.29, -1.45, 3.18], targetKey: "frontTarget", distance: 6.8, portraitFit: 8.3 },
  head: { target: [-.29, -1.29, 3.39], targetKey: "headTarget", distance: 5.3, portraitFit: 6.2 },
};

function createGroundShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 10, 64, 64, 64);
  gradient.addColorStop(0, "rgba(12, 10, 8, 0.53)");
  gradient.addColorStop(.58, "rgba(12, 10, 8, 0.27)");
  gradient.addColorStop(1, "rgba(12, 10, 8, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 5.6),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -.004, -.43);
  return shadow;
}

async function showModel() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.setAttribute("aria-label", "回転・拡大できるマグラガン");
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcbd6e3, 0x84736b, 1.85));
  for (const [color, intensity, x, y, z] of [
    [0xffe2c7, 3.45, -4, 8, 6],
    [0xccdcff, 2.32, 6, 5, -9],
    [0xffb88e, 1.06, 5, 1.8, 8],
    [0xe8d4ba, .46, 0, -4, 8],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const { scene: defaultPose, scenes: poseScenes } = await new GLTFLoader().loadAsync("./magragan.glb?v=magragan15");
  const models = new Map(poseScenes.map(model => [model.name, model]));
  const standing = models.get("standing");
  const quality = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const model of models.values()) {
    model.traverse(node => {
      if (!node.isMesh) return;
      for (const texture of [node.material.map, node.material.normalMap, node.material.roughnessMap]) {
        if (texture) texture.anisotropy = quality;
      }
    });
  }
  const shadow = createGroundShadow();
  scene.add(shadow);
  const center = new THREE.Vector3();
  const meshes = [];
  let model;
  const camera = new THREE.PerspectiveCamera(35, 1, .04, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 1.7;
  controls.maxDistance = 48;
  let current = "quarter";
  let dragged = false;

  function draw() {
    renderer.render(scene, camera);
  }

  function fitModel(direction) {
    const horizontal = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
    const vertical = new THREE.Vector3().crossVectors(direction, horizontal);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5));
    let distance = 0;
    const point = new THREE.Vector3();
    for (const mesh of meshes) {
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).sub(center);
        const width = Math.abs(point.dot(horizontal)) / (tan * camera.aspect);
        const height = Math.abs(point.dot(vertical)) / tan;
        distance = Math.max(distance, point.dot(direction) + Math.max(width, height) * 1.12);
      }
    }
    return distance;
  }

  function selectView(view) {
    current = view;
    dragged = false;
    const direction = new THREE.Vector3(...views[view]);
    if (view === "quarter" && model === standing) direction.set(.58, .13, 1);
    direction.normalize();
    const close = closeViews[view];
    if (close) controls.target.set(...(model.userData[close.targetKey] ?? close.target));
    else controls.target.copy(center);
    const distance = close ? Math.max(close.distance, close.portraitFit / camera.aspect) : fitModel(direction);
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    controls.update();
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    draw();
  }

  controls.addEventListener("start", () => { dragged = true; });
  controls.addEventListener("change", draw);
  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener("click", () => selectView(button.dataset.view));
  }
  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (dragged) draw();
    else selectView(current);
  }
  function selectPose(pose) {
    if (model) scene.remove(model);
    model = models.get(pose);
    scene.add(model);
    meshes.length = 0;
    model.traverse(node => { if (node.isMesh) meshes.push(node); });
    new THREE.Box3().setFromObject(model).getCenter(center);
    shadow.visible = model.userData.ground === 0;
    for (const button of poseButtons) button.setAttribute("aria-pressed", String(button.dataset.pose === pose));
    stage.dataset.pose = pose;
    dragged = false;
    resize();
  }

  const params = new URLSearchParams(location.search);
  const requested = params.get("view");
  if (Object.hasOwn(views, requested)) current = requested;
  const initialPose = params.get("pose");
  selectPose(models.has(initialPose) ? initialPose : defaultPose.name);
  for (const button of poseButtons) {
    button.disabled = !models.has(button.dataset.pose);
    button.addEventListener("click", () => selectPose(button.dataset.pose));
  }
  new ResizeObserver(resize).observe(stage);
  status.hidden = true;
  stage.dataset.ready = "true";
}

showModel().catch(error => {
  status.textContent = "3Dモデルを表示できませんでした。下のボタンからGLBをダウンロードできます。";
  console.error("Magragan:", error);
});
