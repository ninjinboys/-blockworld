import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const poseButtons = [...document.querySelectorAll("[data-pose]")];
const viewButtons = [...document.querySelectorAll("[data-view]")];
const views = {
  quarter: [.86, .015, 1.24],
  front: [0, -.125, 1],
  side: [1, .075, 0],
  back: [0, .11, -1],
  top: [0, 1, .001],
  head: [.76, .13, 1],
  "head-front": [0, 0, 1],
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

  scene.add(new THREE.HemisphereLight(0xe6eeff, 0xd7c7bc, 2.10));
  for (const [color, intensity, x, y, z] of [
    [0xffede0, 2.35, -1.6, 2.5, 3],
    [0xffede0, 2.35, 1.6, 2.5, 3],
    [0xcde0ff, 5.2, 0, 2, -3.5],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const { scene: model } = await new GLTFLoader().loadAsync(new URL("./valzenos.glb?v=reign17", import.meta.url).href);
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
  const contactMaterial = shadow.material.clone();
  contactMaterial.color.setHex(0x24242b);
  contactMaterial.opacity = .78;
  const contactGeometry = new THREE.PlaneGeometry(.16, .18);
  const contacts = mesh.userData.groundContacts.map(() => {
    const pad = new THREE.Mesh(contactGeometry, contactMaterial);
    pad.rotation.x = shadow.rotation.x;
    pad.renderOrder = 1;
    scene.add(pad);
    return pad;
  });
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
  let view = Object.hasOwn(views, params.get("view")) ? params.get("view") : "front";
  let pose = params.get("pose") === "ground" ? "ground" : "spread";
  let manual = false;

  function draw() {
    renderer.render(scene, camera);
  }

  function frame() {
    const poseIndex = pose === "spread" ? 1 : 0;
    const { points, bounds } = poses[poseIndex];
    const direction = new THREE.Vector3(...views[view]).normalize();
    const center = bounds.getCenter(new THREE.Vector3());
    const verticalExtent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let distance;
    if (view === "head" || view === "head-front") {
      center.fromArray(mesh.userData.headTargets[poseIndex]).multiplyScalar(metersToViewerUnits);
      center.y += .034;
      distance = Math.max(.34, .29 / camera.aspect);
    } else {
      if (view === "front" || view === "back" || view === "top") center.x = 0;
      const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
      const up = new THREE.Vector3().crossVectors(direction, right);
      const offset = new THREE.Vector3();
      distance = 0;
      for (const point of points) {
        offset.subVectors(point, center);
        const x = Math.abs(offset.dot(right)) / camera.aspect;
        const y = Math.abs(offset.dot(up));
        distance = Math.max(distance, offset.dot(direction) + 1.085 * Math.max(x, y) / verticalExtent);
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
    const feet = pose === "spread" ? mesh.userData.spreadContacts : mesh.userData.groundContacts;
    contacts.forEach((pad, index) => {
      pad.visible = index < feet.length;
      if (pad.visible) {
        const [x, z] = feet[index];
        pad.position.set(x * metersToViewerUnits, -.0004, z * metersToViewerUnits);
      }
    });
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
