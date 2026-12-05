import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";
import { zegradoEffects } from "./effects.js?v=zegrado-armor1";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const views = Array.from(document.querySelectorAll("[data-view]"));
const motionSelect = document.querySelector("#motion");
const playback = document.querySelector("#playback");
const timeline = document.querySelector("#timeline");
const skeletonButton = document.querySelector("#skeleton");
const wideClips = new Set(["SpineBurst","WaterStrike","ThunderBind","SkyRoar"]);
const flatViews = new Set(["front","side","top"]);
const directions = {
  quarter: [.86,.23,1],
  front: [0,.075,1],
  side: [1,.023,0],
  rear: [.72,.29,-1],
  top: [0,1,.001],
  head: [.87,.12,1],
};

function groundShadow(bounds, model) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const fade = ctx.createRadialGradient(64,64,8,64,64,63);
  fade.addColorStop(0,"#0c1620c4");
  fade.addColorStop(.68,"#0e172070");
  fade.addColorStop(1,"#0e172000");
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,128,128);

  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const shadows = new THREE.Group();
  const map = new THREE.CanvasTexture(canvas);
  function mark(width,length,lift) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,length),
      new THREE.MeshBasicMaterial({ map,transparent:true,depthWrite:false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = bounds.min.y + lift;
    shadows.add(mesh);
    return mesh;
  }
  const broad = mark(size.x*1.42,size.z*1.08,-.045);
  const scale = model.scale.x;
  const soles = (model.userData.footprints ?? []).map(([, , width,length],i) => ({
    contact: model.getObjectByName("Contact" + ["ForeL","HindL","ForeR","HindR"][i]),
    stamp: mark(width*scale*2.25,length*scale*2.15,-.023),
  }));
  const shift = new THREE.Vector3(), foot = new THREE.Vector3();
  const root = model.getObjectByName("Root");
  return {
    shadows,
    update(motion) {
      root.getWorldPosition(shift);
      broad.position.x = center.x + shift.x;
      broad.position.z = center.z + shift.z;
      broad.material.opacity = motion === "Swim" ? .12 : .7;
      for (const {contact,stamp} of soles) {
        contact.getWorldPosition(foot);
        stamp.position.x = foot.x;
        stamp.position.z = foot.z;
        stamp.material.opacity = .82*(1-THREE.MathUtils.smoothstep(foot.y,.075,.72));
      }
    },
  };
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ alpha:true,antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.domElement.setAttribute("aria-label","回転・拡大できるゼグラード");
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xddecff,0x8eacae,2.05));
  for (const [color,strength,x,y,z] of [
    [0xf6e9db,3.34,7,12,9],
    [0xb6dafc,2.8,-7,6,-11],
    [0xc7e6fc,1.17,-9,2,10],
  ]) {
    const light = new THREE.DirectionalLight(color,strength);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const {scene:model,animations} = await new GLTFLoader().loadAsync("./zegrado.glb?v=zegrado-armor1");
  const clips = new Map(animations.map(clip=>[clip.name,clip]));
  const mixer = new THREE.AnimationMixer(model);
  const sourceBounds = new THREE.Box3().setFromObject(model);
  const scale = 28/(sourceBounds.max.z-sourceBounds.min.z);
  model.scale.setScalar(scale);
  model.position.y = -sourceBounds.min.y*scale;
  model.updateMatrixWorld(true);
  model.traverse(part=>{ if (part.isSkinnedMesh) part.frustumCulled = false; });

  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const head = new THREE.Vector3(...model.userData.headTarget).applyMatrix4(model.matrixWorld);
  const skull = model.getObjectByName("Head");
  const headOffset = skull.worldToLocal(head.clone());
  const body = model.getObjectByName("Zegrado_skin");
  const positions = body.geometry.getAttribute("position");
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(),6);
  for (const part of [body,model.getObjectByName("ArmorScutes")]) {
    if (!part) continue;
    for (const map of [part.material.map,part.material.normalMap,part.material.roughnessMap]) {
      if (map) map.anisotropy = anisotropy;
    }
  }
  const shadow = groundShadow(bounds,model);
  const skeleton = new THREE.SkeletonHelper(model);
  // The first link leads to the root motion control above the body.
  skeleton.geometry.setDrawRange(2, Infinity);
  skeleton.material.vertexColors = false;
  skeleton.material.color.setHex(0xffc783);
  skeleton.material.depthTest = false;
  skeleton.material.depthWrite = false;
  skeleton.material.toneMapped = false;
  skeleton.renderOrder = 8;
  skeleton.visible = false;
  scene.add(model,shadow.shadows,skeleton);
  const effects = zegradoEffects(scene,model,body.material,model.getObjectByName("ArmorSeams")?.material);

  const perspective = new THREE.PerspectiveCamera(33,1,.04,250);
  const orthographic = new THREE.OrthographicCamera(-1,1,1,-1,.04,250);
  let camera = perspective;
  const controls = new OrbitControls(camera,renderer.domElement);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 148;
  controls.minZoom = .4;
  controls.maxZoom = 5;
  const up = new THREE.Vector3(0,1,0);
  const point = new THREE.Vector3();
  const horizontal = new THREE.Vector3();
  const vertical = new THREE.Vector3();
  const headPosition = new THREE.Vector3();
  const lastHead = new THREE.Vector3();
  const headTravel = new THREE.Vector3();
  const framing = new THREE.Box3();
  const motionPoints = [];
  let current = "quarter", dragged = false, aspect = 1, halfHeight = 1;
  let motion = "", activeAction, playing = false, frameId = 0, lastTime = 0;

  function draw() {
    model.updateMatrixWorld(true);
    if (current === "head") {
      skull.localToWorld(headPosition.copy(headOffset));
      headTravel.subVectors(headPosition,lastHead);
      camera.position.add(headTravel);
      controls.target.add(headTravel);
      lastHead.copy(headPosition);
      camera.lookAt(controls.target);
    }
    shadow.update(motion);
    effects(motion,activeAction?.time ?? 0,camera);
    renderer.render(scene,camera);
  }

  function updateProjection() {
    perspective.aspect = aspect;
    perspective.updateProjectionMatrix();
    orthographic.top = halfHeight;
    orthographic.bottom = -halfHeight;
    orthographic.left = -halfHeight*aspect;
    orthographic.right = halfHeight*aspect;
    orthographic.updateProjectionMatrix();
  }

  function fitPoints() {
    motionPoints.length = 0;
    const extent = model.userData.motionBounds?.[motion];
    if (!extent) return;
    for (const position of extent) motionPoints.push(new THREE.Vector3(...position).applyMatrix4(model.matrixWorld));
    if (motion === "ThunderBind") motionPoints.push(new THREE.Vector3(0,1.44,22.5));
    if (wideClips.has(motion)) {
      motionPoints.push(new THREE.Vector3(-7.8,1.4,7),new THREE.Vector3(7.8,1.4,7));
    }
  }

  function select(view) {
    current = view;
    dragged = false;
    const close = view === "head";
    const flat = flatViews.has(view);
    const direction = new THREE.Vector3(...directions[view]);
    if (aspect < .95 && view === "quarter") direction.set(.60,.38,1);
    if (aspect < .95 && view === "rear") direction.set(.57,.36,-1);
    direction.normalize();

    fitPoints();
    const animated = !close && motionPoints.length > 0;
    const focus = close ? head : animated ? framing.setFromPoints(motionPoints).getCenter(point.clone()) : center;
    horizontal.crossVectors(up,direction).normalize();
    vertical.crossVectors(direction,horizontal);
    const tan = Math.tan(THREE.MathUtils.degToRad(perspective.fov/2));
    let distance = close ? 6.2 : 12;
    halfHeight = 1;
    function include(sample) {
      sample.sub(focus);
      const width = Math.abs(sample.dot(horizontal))/aspect;
      const height = Math.abs(sample.dot(vertical));
      const radius = Math.max(width,height);
      if (flat) halfHeight = Math.max(halfHeight,radius*(animated ? 1.26 : 1.17));
      else distance = Math.max(distance,sample.dot(direction)+radius/tan*(close ? 1.32 : 1.17));
    }
    if (animated) {
      for (const vertex of motionPoints) include(point.copy(vertex));
    } else {
      for (let i = 0; i < positions.count; i += 5) {
        point.fromBufferAttribute(positions,i).applyMatrix4(body.matrixWorld);
        if (close && (point.z < head.z-3.9 || point.y < head.y-3.6)) continue;
        include(point);
      }
    }

    camera = flat ? orthographic : perspective;
    controls.object = camera;
    camera.zoom = 1;
    updateProjection();
    controls.target.copy(focus);
    if (close) {
      skull.localToWorld(lastHead.copy(headOffset));
      controls.target.copy(lastHead);
    }
    camera.position.copy(controls.target).addScaledVector(direction,flat ? 51 : Math.min(controls.maxDistance,distance));
    controls.update();
    for (const button of views) button.setAttribute("aria-pressed",String(button.dataset.view===view));
    draw();
  }

  function tick(now) {
    frameId = 0;
    if (!playing || !activeAction) return;
    const delta = lastTime ? Math.min(.09,(now-lastTime)/1000) : 0;
    lastTime = now;
    mixer.update(delta);
    timeline.value = activeAction.time;
    draw();
    if (playing) frameId = requestAnimationFrame(tick);
  }

  function setPlaying(value) {
    if (!activeAction) return;
    playing = value;
    activeAction.paused = !value;
    playback.textContent = value ? "一時停止" : "再生";
    if (!value) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (!frameId) {
      lastTime = 0;
      frameId = requestAnimationFrame(tick);
    }
  }

  function selectMotion(name, autoplay = true) {
    if (name && !clips.has(name)) return;
    if (activeAction) setPlaying(false);
    mixer.stopAllAction();
    motion = name;
    activeAction = undefined;
    playback.disabled = !name;
    timeline.disabled = !name;
    playback.textContent = "再生";
    timeline.value = 0;
    motionSelect.value = name;
    if (name) {
      const clip = clips.get(name);
      const loop = name === "Idle";
      activeAction = mixer.clipAction(clip).reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce,loop ? Infinity : 1);
      activeAction.clampWhenFinished = true;
      activeAction.play();
      timeline.max = clip.duration;
      setPlaying(autoplay);
    }
    stage.dataset.motion = name || "Stand";
    mixer.update(0);
    if (!dragged) select(current);
    else draw();
  }

  function resize() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    aspect = width/height;
    renderer.setSize(width,height,false);
    if (dragged) {
      updateProjection();
      draw();
    } else select(current);
  }

  controls.addEventListener("change",draw);
  controls.addEventListener("start",()=>{ dragged = true; });
  for (const button of views) {
    button.disabled = false;
    button.addEventListener("click",()=>select(button.dataset.view));
  }
  for (const option of motionSelect.options) {
    if (option.value) option.disabled = !clips.has(option.value);
  }
  motionSelect.disabled = false;
  motionSelect.addEventListener("change",()=>selectMotion(motionSelect.value));
  skeletonButton.disabled = false;
  skeletonButton.addEventListener("click",()=>{
    skeleton.visible = !skeleton.visible;
    skeletonButton.setAttribute("aria-pressed",String(skeleton.visible));
    draw();
  });
  playback.addEventListener("click",()=>{
    if (!activeAction) return;
    if (!playing && activeAction.time >= activeAction.getClip().duration-.015) activeAction.reset().play();
    setPlaying(!playing);
  });
  timeline.addEventListener("input",()=>{
    if (!activeAction) return;
    setPlaying(false);
    activeAction.time = Number(timeline.value);
    mixer.update(0);
    draw();
  });
  mixer.addEventListener("finished",({action})=>{
    if (action === activeAction) setPlaying(false);
  });
  document.addEventListener("visibilitychange",()=>{ lastTime = 0; });

  const params = new URLSearchParams(location.search);
  const angle = params.get("view");
  if (Object.hasOwn(directions,angle)) current = angle;
  status.hidden = true;
  new ResizeObserver(resize).observe(stage);
  resize();
  const requested = params.get("motion");
  if (clips.has(requested)) selectMotion(requested,!matchMedia("(prefers-reduced-motion: reduce)").matches);
}

start().catch(error => {
  console.error("Zegrado viewer:",error);
  status.textContent = "3Dモデルを表示できませんでした。GLBは下のボタンから取得できます。";
});
