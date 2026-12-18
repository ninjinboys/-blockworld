import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const poseButtons = [...document.querySelectorAll("[data-pose]")];
const viewButtons = [...document.querySelectorAll("[data-view]")];
const views = {
  quarter: [.78, .32, 1.25],
  front: [0, 0, 1],
  side: [1, 0, 0],
  back: [0, 0, -1],
  top: [0, 1, .00001],
  head: [.76, .13, 1],
  "head-front": [0, .065, 1],
  armor: [.31, 1.40, -.54],
};
const params = new URLSearchParams(location.search);

async function showModel() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  renderer.domElement.setAttribute("aria-label", stage.getAttribute("aria-label"));
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .012, 14);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = .08;
  controls.maxDistance = 8;
  controls.maxPolarAngle = Math.PI * .57;

  scene.add(new THREE.HemisphereLight(0xfff3ec, 0xaeb5c2, 2.17));
  for (const [color, intensity, x, y, z] of [
    [0xffebdb, 3.7, -1.6, 2.5, 3],
    [0xf3edf0, .65, 0, .7, 3.4],
    [0xd9e2f1, .48, 0, -1.2, 3.4],
    [0xe1e8ff, 2.5, 2.7, 1.7, -.7],
    [0xffd5c8, 2.9, -.5, 3, -2.5],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const { scene: model } = await new GLTFLoader().loadAsync(new URL("./valzenos.glb?v=skull1", import.meta.url).href);
  const mesh = model.getObjectByName("Valzenos");
  const positions = mesh.geometry.attributes.position;
  const deltas = mesh.geometry.morphAttributes.position[0];
  const metersToViewerUnits = 1 / 43.8;
  mesh.frustumCulled = false;
  model.scale.setScalar(metersToViewerUnits);
  scene.add(model);

  const groundTexture = document.createElement("canvas");
  groundTexture.width = groundTexture.height = 96;
  const brush = groundTexture.getContext("2d");
  const gradient = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, "#0e0e14ba");
  gradient.addColorStop(.45, "#1111177a");
  gradient.addColorStop(1, "#11111700");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 96, 96);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.83, 1.02), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(groundTexture), transparent: true, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.004;
  const makeContactShadows = locations => locations.map(([x, z]) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(.175, .168), shadow.material);
    pad.rotation.x = shadow.rotation.x;
    pad.position.set(x * metersToViewerUnits, -.002, z * metersToViewerUnits);
    scene.add(pad);
    return pad;
  });
  const contacts = {
    ground: makeContactShadows(mesh.userData.groundContacts),
    spread: makeContactShadows(mesh.userData.spreadContacts),
  };
  scene.add(shadow);

  const poses = [0, 1].map(weight => {
    const points = [];
    const bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    const delta = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).addScaledVector(delta.fromBufferAttribute(deltas, i), weight);
      point.multiplyScalar(metersToViewerUnits);
      bounds.expandByPoint(point);
      if (i % 9 === 0) points.push(point.clone());
    }
    return { points, bounds };
  });
  let view = Object.hasOwn(views, params.get("view")) ? params.get("view") : "quarter";
  let pose = params.get("pose") === "spread" ? "spread" : "ground";
  let manual = false;

  function draw() {
    renderer.render(scene, camera);
  }

  function frame() {
    const { points, bounds } = poses[pose === "spread" ? 1 : 0];
    const direction = new THREE.Vector3(...views[view]).normalize();
    const center = bounds.getCenter(new THREE.Vector3());
    center.x = 0;
    const closeup = view === "head" || view === "head-front";
    camera.fov = view === "quarter" || view === "armor" || closeup ? 34 : 18;
    camera.updateProjectionMatrix();
    const size = bounds.getSize(new THREE.Vector3());
    const verticalExtent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let distance;
    if (closeup) {
      center.set(0, pose === "spread" ? .245 : .198, bounds.max.z - .061);
      distance = Math.max(.35, .30 / camera.aspect);
    } else if (view === "armor") {
      center.set(0, size.y * (pose === "spread" ? .49 : .54), -.056);
      distance = Math.max(.50, .45 / camera.aspect);
    } else {
      const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
      const up = new THREE.Vector3().crossVectors(direction, right);
      const offset = new THREE.Vector3();
      distance = 0;
      for (const point of points) {
        offset.subVectors(point, center);
        const x = Math.abs(offset.dot(right)) / camera.aspect;
        const y = Math.abs(offset.dot(up));
        distance = Math.max(distance, offset.dot(direction) + 1.13 * Math.max(x, y) / verticalExtent);
      }
    }
    manual = false;
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, distance);
    controls.update();
    draw();
  }

  function selectPose() {
    mesh.morphTargetInfluences[0] = pose === "spread" ? 1 : 0;
    shadow.position.z = pose === "spread" ? -.034 : -.085;
    for (const [name, pads] of Object.entries(contacts)) {
      for (const pad of pads) pad.visible = pose === name;
    }
    for (const button of poseButtons) button.setAttribute("aria-pressed", String(button.dataset.pose === pose));
    frame();
  }

  function selectView() {
    for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    frame();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (manual) draw();
    else frame();
  }

  for (const button of poseButtons) {
    button.disabled = false;
    button.addEventListener("click", () => { pose = button.dataset.pose; selectPose(); });
  }
  for (const button of viewButtons) {
    button.disabled = false;
    button.addEventListener("click", () => { view = button.dataset.view; selectView(); });
  }
  controls.addEventListener("start", () => { manual = true; });
  controls.addEventListener("change", draw);
  resize();
  selectPose();
  selectView();
  new ResizeObserver(resize).observe(stage);
  status.hidden = true;
  stage.dataset.ready = "true";
}

showModel().catch(error => {
  console.error(error);
  status.textContent = "3Dモデルの表示に失敗しました。";
});
