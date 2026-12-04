import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const buttons = Array.from(document.querySelectorAll("[data-view]"));
const poseButtons = Array.from(document.querySelectorAll("[data-pose]"));
const motionSelect = document.querySelector("#motion");
const playback = document.querySelector("#playback");
const timeline = document.querySelector("#timeline");
const loops = new Set(["Idle", "Walk", "Fly"]);
const aerial = new Set(["Takeoff", "Fly", "Land"]);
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
  const { scene: model, animations } = await new GLTFLoader().loadAsync("./magragan.glb?v=magragan21");
  const clips = new Map(animations.map(clip => [clip.name, clip]));
  const mixer = new THREE.AnimationMixer(model);
  const root = model.getObjectByName("Root");
  const meshes = [];
  const quality = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  model.traverse(node => {
    if (!node.isMesh) return;
    meshes.push(node);
    // The wings can travel beyond the rest-pose bounds during a stroke.
    node.frustumCulled = false;
    for (const texture of [node.material.map, node.material.normalMap, node.material.roughnessMap]) {
      if (texture) texture.anisotropy = quality;
    }
  });
  const shadow = createGroundShadow();
  scene.add(model, shadow);
  const center = new THREE.Vector3();
  const foldedCenter = new THREE.Vector3();
  const openCenter = new THREE.Vector3();
  const foldedBounds = new THREE.Box3();
  const openBounds = new THREE.Box3();
  const vertex = new THREE.Vector3();
  const offset = new THREE.Vector3();
  for (const mesh of meshes) {
    const positions = mesh.geometry.attributes.position;
    const delta = mesh.geometry.morphAttributes.position[0];
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      openBounds.expandByPoint(vertex);
      offset.fromBufferAttribute(delta, i);
      foldedBounds.expandByPoint(vertex.add(offset));
    }
  }
  foldedBounds.getCenter(foldedCenter);
  openBounds.getCenter(openCenter);
  const camera = new THREE.PerspectiveCamera(35, 1, .04, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 1.7;
  controls.maxDistance = 48;
  let current = "quarter";
  let dragged = false;
  let pose = "standing";
  let selected = "";
  let action;
  let fading;
  let followup;
  let fadeUntil = 0;
  let playing = false;
  let frameId = 0;
  let lastTime = 0;

  function draw() {
    const air = Math.max(0, root.position.y);
    shadow.position.x = root.position.x;
    shadow.position.z = root.position.z - .43;
    shadow.material.opacity = 1 / (1 + air * .78);
    shadow.scale.set(1 + air * .17, 1 + air * .17, 1);
    renderer.render(scene, camera);
  }

  function fitModel(direction, fold) {
    const horizontal = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
    const vertical = new THREE.Vector3().crossVectors(direction, horizontal);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5));
    let distance = 0;
    for (const mesh of meshes) {
      const positions = mesh.geometry.attributes.position;
      const delta = mesh.geometry.morphAttributes.position[0];
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i);
        if (fold) vertex.addScaledVector(offset.fromBufferAttribute(delta, i), fold);
        vertex.sub(center);
        const width = Math.abs(vertex.dot(horizontal)) / (tan * camera.aspect);
        const height = Math.abs(vertex.dot(vertical)) / tan;
        distance = Math.max(distance, vertex.dot(direction) + Math.max(width, height) * 1.12);
      }
    }
    return distance + (aerial.has(selected) ? 1.30 : selected === "WingSlam" ? .95 : 0);
  }

  function selectView(view) {
    current = view;
    dragged = false;
    const air = aerial.has(selected);
    const wide = pose === "flight" || air || selected === "WingSlam";
    center.copy(wide ? openCenter : foldedCenter);
    if (air) center.y += .84;
    const direction = new THREE.Vector3(...views[view]);
    if (view === "quarter" && !wide) direction.set(.58, .13, 1);
    direction.normalize();
    const close = closeViews[view];
    if (close) {
      controls.target.set(...(model.userData[close.targetKey] ?? close.target));
      controls.target.y += air ? .86 : selected === "Roar" ? .31 : 0;
    } else controls.target.copy(center);
    const distance = close
      ? Math.max(close.distance, close.portraitFit / camera.aspect)
      : fitModel(direction, wide ? 0 : 1);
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
  function renderLoop(now) {
    frameId = 0;
    if (!playing || !action) return;
    const elapsed = lastTime ? (now - lastTime) / 1000 : 0;
    lastTime = now;
    mixer.update(elapsed);
    if (followup) {
      const next = followup;
      followup = undefined;
      selectMotion(next, true, false);
    }
    if (fading && mixer.time >= fadeUntil) {
      fading.stop();
      fading = undefined;
    }
    timeline.value = action.time;
    draw();
    if (!frameId) frameId = requestAnimationFrame(renderLoop);
  }

  function setPlaying(value) {
    playing = value;
    playback.textContent = value ? "一時停止" : "再生";
    if (!value) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (!frameId) {
      lastTime = 0;
      frameId = requestAnimationFrame(renderLoop);
    }
  }

  function selectPose(next) {
    setPlaying(false);
    mixer.stopAllAction();
    action = undefined;
    fading = undefined;
    selected = "";
    pose = next;
    for (const mesh of meshes) mesh.morphTargetInfluences[0] = pose === "standing" ? 1 : 0;
    for (const button of poseButtons) button.setAttribute("aria-pressed", String(button.dataset.pose === pose));
    stage.dataset.pose = pose;
    delete stage.dataset.motion;
    motionSelect.value = "";
    playback.disabled = true;
    timeline.disabled = true;
    timeline.value = 0;
    selectView(current);
  }

  function selectMotion(name, play = true, refit = true) {
    const clip = clips.get(name);
    if (!clip) return;
    const previous = action;
    if (fading) fading.stop();
    fading = undefined;
    selected = name;
    pose = "";
    action = mixer.clipAction(clip);
    action.reset().setLoop(loops.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, loops.has(name) ? Infinity : 1);
    action.clampWhenFinished = true;
    action.play();
    if (previous && previous !== action && playing) {
      fading = previous.fadeOut(.16);
      fadeUntil = mixer.time + .16;
      action.fadeIn(.16);
    } else if (previous && previous !== action) previous.stop();
    motionSelect.value = name;
    playback.disabled = false;
    timeline.disabled = false;
    timeline.max = clip.duration;
    timeline.value = 0;
    for (const button of poseButtons) button.setAttribute("aria-pressed", "false");
    delete stage.dataset.pose;
    stage.dataset.motion = name;
    mixer.update(0);
    setPlaying(play);
    if (refit && !dragged) selectView(current);
    else draw();
  }

  mixer.addEventListener("finished", event => {
    if (event.action === action) followup = selected === "Takeoff" ? "Fly" : "Idle";
  });
  document.addEventListener("visibilitychange", () => { lastTime = 0; });
  motionSelect.disabled = false;
  motionSelect.addEventListener("change", () => selectMotion(motionSelect.value));
  playback.addEventListener("click", () => setPlaying(!playing));
  timeline.addEventListener("input", () => {
    setPlaying(false);
    if (fading) {
      fading.stop();
      fading = undefined;
      action.stopFading().setEffectiveWeight(1);
    }
    action.time = Math.min(Number(timeline.value), action.getClip().duration - .00001);
    mixer.update(0);
    draw();
  });

  const params = new URLSearchParams(location.search);
  const requested = params.get("view");
  if (Object.hasOwn(views, requested)) current = requested;
  const initialPose = params.get("pose");
  for (const button of poseButtons) {
    button.disabled = false;
    button.addEventListener("click", () => selectPose(button.dataset.pose));
  }
  resize();
  const initialClip = params.get("motion");
  if (clips.has(initialClip)) selectMotion(initialClip, !matchMedia("(prefers-reduced-motion: reduce)").matches);
  else if (initialPose === "standing" || initialPose === "flight") selectPose(initialPose);
  else selectMotion("Idle", !matchMedia("(prefers-reduced-motion: reduce)").matches);
  new ResizeObserver(resize).observe(stage);
  status.hidden = true;
  stage.dataset.ready = "true";
}

showModel().catch(error => {
  status.textContent = "3Dモデルを表示できませんでした。下のボタンからGLBをダウンロードできます。";
  console.error("Magragan:", error);
});
