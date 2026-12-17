import * as THREE from "three";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "./vendor/controls/OrbitControls.js";
import { fieldPoseAuthor } from "../apex-motion.js?v=ostelgar-bite-grab1";
import { legChains, roarClip } from "./roar.js?v=ostelgar-roar-pace1";
import { biteHeadChain, downBiteClip } from "./down-bite.js?v=ostelgar-bite-grab1";
import { closeAttackClips } from "./close-attacks.js?v=ostelgar-close1";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const alsgar = stage.dataset.model === "alsgar";
const viewButtons = Array.from(document.querySelectorAll("[data-view]"));
const motionButtons = Array.from(document.querySelectorAll("[data-motion]"));
const loopingMotions = new Set(["Idle", "Walk", "Run", "Search"]);
const motionBlendSeconds = .16;
// Ground speed matches the planted portion of each exported gait.
const gaitSpeeds = new Map([
  ["Walk", .308 / (.662 * 1.68)],
  ["Run", .330 / (.446 * .92)],
]);

async function showModel() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = alsgar ? 1.01 : 1.19;
  renderer.domElement.setAttribute("aria-label", stage.getAttribute("aria-label"));
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .04, 24);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = .27;
  controls.maxDistance = 6;
  controls.maxPolarAngle = Math.PI * .53;

  scene.add(new THREE.HemisphereLight(0xf1f1f1, 0x818181, 1.72));
  const lights = [
    [0xf2f2f2, 3.0, 2.3, 3.8, 2.2],
    [0xdadada, 1.36, -3.0, 2.0, 1.1],
    [0xd5d5d5, 2.74, 1.15, 3.1, -3.4],
  ].map(([color, intensity, x, y, z]) => {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
    return { light, x };
  });

  const source = new URL(alsgar ? "../alsgar/alsgar.glb?v=1" : "./ironjaw-special.glb?v=1", import.meta.url);
  const { scene: model, animations } = await new GLTFLoader().loadAsync(source.href);
  const mixer = new THREE.AnimationMixer(model);
  let motions = animations;
  if (!alsgar) {
    const author = fieldPoseAuthor(model, animations, legChains, biteHeadChain);
    motions = animations.map(clip => {
      if (clip.name === "Roar") return roarClip(author);
      if (clip.name === "DownBite" || clip.name === "DownBiteReach") return downBiteClip(author, clip);
      return clip;
    });
    motions.push(...closeAttackClips(author));
  }
  const actions = new Map(motions.map(clip => [clip.name, mixer.clipAction(clip)]));
  model.traverse(node => {
    if (node.isMesh) {
      if (node.isSkinnedMesh) node.frustumCulled = false;
      for (const texture of [node.material.map, node.material.normalMap, node.material.roughnessMap]) {
        if (texture) texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      }
    }
  });
  scene.add(model);
  const effects = alsgar ?
    (await import("../alsgar/light.js?v=1")).createRadiantEffects(scene, model) :
    (await import("./dark-effects.js?v=1")).createDarkEffects(scene, model);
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
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.45), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(contact), transparent: true, depthWrite: false,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center.x, -.012, center.z);
  scene.add(ground);

  const surface = document.createElement("canvas");
  surface.width = surface.height = 256;
  const gravel = surface.getContext("2d");
  let seed = 130411;
  function randomGround() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 160; i++) {
    const x = randomGround() * 256;
    const y = randomGround() * 256;
    const width = .7 + randomGround() * 2.1;
    gravel.fillStyle = i % 4 === 0 ? "#797c694b" : "#15181252";
    gravel.beginPath();
    gravel.ellipse(x, y, width, width * .43, randomGround() * Math.PI, 0, 2 * Math.PI);
    gravel.fill();
  }
  const surfaceMap = new THREE.CanvasTexture(surface);
  surfaceMap.colorSpace = THREE.SRGBColorSpace;
  surfaceMap.wrapS = surfaceMap.wrapT = THREE.RepeatWrapping;
  surfaceMap.repeat.set(4, 4);
  const floorLength = 6.2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, floorLength), new THREE.MeshBasicMaterial({
    map: surfaceMap, transparent: true, opacity: .6, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -.021, center.z);
  scene.add(floor);

  const hips = model.getObjectByName("pelvis");
  const restHips = hips?.getWorldPosition(new THREE.Vector3());
  const footPins = [];
  const contactGeometry = new THREE.PlaneGeometry(.37, .39);
  model.traverse(node => {
    if (!node.isBone || !/^toe[_.]?[lr]$/i.test(node.name)) return;
    const pad = new THREE.Mesh(contactGeometry, ground.material.clone());
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = -.008;
    scene.add(pad);
    footPins.push({ bone: node, shadow: pad, restHeight: node.getWorldPosition(new THREE.Vector3()).y });
  });

  const groundPoint = new THREE.Vector3();
  const footForward = new THREE.Vector3();
  const footRotation = new THREE.Quaternion();
  function updateContact() {
    if (hips) {
      hips.getWorldPosition(groundPoint);
      ground.position.x = center.x + groundPoint.x - restHips.x;
      ground.position.z = center.z + groundPoint.z - restHips.z;
    }
    for (const { bone, shadow, restHeight } of footPins) {
      bone.getWorldPosition(groundPoint);
      bone.getWorldQuaternion(footRotation);
      footForward.set(0, 1, 0).applyQuaternion(footRotation);
      const height = Math.max(0, groundPoint.y - restHeight);
      shadow.position.x = groundPoint.x + footForward.x * .055;
      shadow.position.z = groundPoint.z + footForward.z * .055;
      shadow.material.opacity = .64 * Math.max(0, 1 - height / .095) ** 2;
    }
  }

  const views = {
    quarter: { direction: [4, 1.12, 1.82], distance: alsgar ? 3.63 : 4.38,
      target: alsgar ? center.clone().add(new THREE.Vector3(0, 0, .19)) : center },
    front: { direction: [0, 0, 1], distance: 3.12, target: new THREE.Vector3(0, .60, .31) },
    profile: { direction: [-4, .62, .15], distance: alsgar ? 3.50 : 3.88, target: center },
    back: { direction: [1.64, 1.2, -3.45], distance: 4.05, target: center },
    top: { direction: [0, 1, -.001], distance: 5.38, target: new THREE.Vector3(0, center.y, center.z) },
    chest: { direction: [1.41, .31, .91], distance: 1.76, target: new THREE.Vector3(0, .842, .312) },
    tail: { direction: [1.42, .70, -.30], distance: 2.62, target: new THREE.Vector3(0, .72, -.99) },
    head: { direction: [2.55, .73, 1.41], distance: 1.22, target: new THREE.Vector3(0, .73, 1.02) },
  };
  const params = new URLSearchParams(location.search);
  const preview = params.get("view");
  let current = Object.hasOwn(views, preview) ? preview : "quarter";
  let manual = false;
  function draw() {
    updateContact();
    effects.update(motion, activeAction?.time ?? 0);
    renderer.render(scene, camera);
  }

  function frame(name) {
    const { direction, distance, target } = views[name];
    current = name;
    manual = false;
    controls.target.copy(target);
    const centered = name === "front" || name === "top";
    for (const { light, x } of lights) light.position.x = centered ? 0 : x;
    const closeView = centered || name === "head" || name === "chest" || name === "tail";
    const fit = Math.max(1, (closeView ? .89 : 1.35) / camera.aspect);
    camera.position.copy(target).addScaledVector(new THREE.Vector3(...direction).normalize(), distance * fit);
    controls.update();
    for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === name));
    draw();
  }

  const head = model.getObjectByName("head");
  const restHead = head?.getWorldPosition(new THREE.Vector3());
  const movedHead = new THREE.Vector3();
  const cameraShift = new THREE.Vector3();
  let animationFrame = 0;
  let prevTime = 0;
  let motion = "stand";
  let activeAction;
  let outgoingAction;
  let blendEnd = 0;

  for (const button of viewButtons) {
    button.disabled = false;
    button.addEventListener("click", () => frame(button.dataset.view));
  }

  function trackHead() {
    if (!head || current !== "head" || manual) return;
    head.getWorldPosition(movedHead).sub(restHead).add(views[current].target);
    cameraShift.copy(movedHead).sub(controls.target);
    camera.position.add(cameraShift);
    controls.target.copy(movedHead);
    camera.lookAt(controls.target);
  }

  function tick(time) {
    animationFrame = 0;
    const delta = prevTime ? Math.min((time - prevTime) / 1000, .24) : 0;
    mixer.update(delta);
    const speed = gaitSpeeds.get(motion) ?? 0;
    surfaceMap.offset.y = (surfaceMap.offset.y - speed * delta * surfaceMap.repeat.y / floorLength) % 1;
    prevTime = time;
    if (outgoingAction && mixer.time >= blendEnd) {
      outgoingAction.stop();
      outgoingAction = undefined;
    }
    trackHead();
    draw();
    if (motion !== "stand" && !animationFrame) animationFrame = requestAnimationFrame(tick);
  }

  function selectMotion(name) {
    motion = name;
    for (const button of motionButtons) button.setAttribute("aria-pressed", String(button.dataset.motion === name));
    const action = actions.get(name);
    if (!action) {
      mixer.stopAllAction();
      activeAction = outgoingAction = undefined;
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      trackHead();
      draw();
      return;
    }

    if (outgoingAction) outgoingAction.stop();
    outgoingAction = activeAction === action ? undefined : activeAction;
    activeAction = action;
    const looping = loopingMotions.has(name);
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    action.clampWhenFinished = !looping;
    action.setLoop(looping ? THREE.LoopRepeat : THREE.LoopOnce, looping ? Infinity : 1).play();
    if (outgoingAction) {
      outgoingAction.crossFadeTo(action, motionBlendSeconds, false);
      blendEnd = mixer.time + motionBlendSeconds;
    }
    if (!animationFrame) {
      prevTime = 0;
      animationFrame = requestAnimationFrame(tick);
    }
  }

  mixer.addEventListener("finished", ({ action }) => {
    if (action !== activeAction) return;
    queueMicrotask(() => {
      if (action === activeAction) selectMotion("Idle");
    });
  });
  for (const button of motionButtons) {
    button.disabled = button.dataset.motion !== "stand" && !actions.has(button.dataset.motion);
    button.addEventListener("click", () => selectMotion(button.dataset.motion));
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
  const previewMotion = params.get("motion");
  if (actions.has(previewMotion)) selectMotion(previewMotion);
  status.hidden = true;
  stage.dataset.ready = "true";
}

showModel().catch(error => {
  console.error(error);
  status.textContent = "3D表示を開始できませんでした。GLBは下のボタンから開けます。";
});
