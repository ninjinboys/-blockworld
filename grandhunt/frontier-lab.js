import * as T from './vendor/three.module.min.js';
import { buildFrontierBeast, poseFrontierBeast } from './frontier-beasts-v11.js?v=frontier11';
import { buildScarlet } from './scarlet-wyvern.js?v=frontier12';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const stage = $('#stage');
const scene = new T.Scene();
scene.background = new T.Color(0x303b36);
scene.fog = new T.FogExp2(0x303b36, .00068);
const mobile = matchMedia('(pointer: coarse)').matches;
const renderer = new T.WebGLRenderer({antialias: !mobile, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.22 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
stage.prepend(renderer.domElement);

const camera = new T.PerspectiveCamera(37, 1, 1, 2400);
scene.add(new T.HemisphereLight(0xfff0df,0x7b938c,1.7));
const key = new T.DirectionalLight(0xffdfbf,2.65);
key.position.set(85,350,220);
key.castShadow = true;
key.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
Object.assign(key.shadow.camera,{left:-340,right:340,top:350,bottom:-350,far:780});
key.shadow.normalBias = 1;
key.shadow.bias = -.0003;
scene.add(key);
const rim = new T.DirectionalLight(0xd1e6f1,2);
rim.position.set(-215,190,-225);
scene.add(rim);
const floor = new T.Mesh(new T.PlaneGeometry(2000,2000),
  new T.MeshStandardMaterial({color:0x52544b,roughness:.96}));
floor.rotation.x = -Math.PI/2;
floor.receiveShadow = true;
scene.add(floor);

const models = new Map();
const modes = all('[data-m]');
const views = {
  front:[Math.PI/2,.09], side:[0,.085], back:[-Math.PI/2,.13],
  quarter:[.66,.17], rear:[-.67,.22], head:[.48,.12], reset:[.53,.17],
};
const center = new T.Vector3();
const aim = new T.Vector3();
let model, species, mode, view = 'reset';
let yaw, pitch, zoom = 1, elapsed = 0, paused = false;
let lastFrame = 0, lastShadow = -1000;
let invalidate = true;

function selectView(next) {
  view = next;
  [yaw,pitch] = views[view];
  zoom = 1;
  invalidate = true;
}

function chooseMode(next) {
  mode = next;
  elapsed = 0;
  paused = false;
  $('#pause').textContent = '一時停止';
  $('#pause').setAttribute('aria-pressed', 'false');
  modes.forEach(button => button.setAttribute('aria-pressed', String(mode === button.dataset.m)));
  if (mode === 'fly' || mode === 'land' || mode === 'spread') {
    if (view === 'head') selectView('quarter');
    zoom = 1;
  }
  invalidate = true;
}

function selectSpecies(kind) {
  if (model) model.root.visible = false;
  species = kind;
  if (!models.has(kind)) {
    if (kind === 'scarlet') models.set(kind, buildScarlet(scene));
    else {
      const shadow = buildFrontierBeast(scene, 'shadow');
      models.set(kind, { root:shadow.root, update:(t,action) => poseFrontierBeast(shadow,t,action) });
    }
  }
  model = models.get(kind);
  model.root.visible = true;
  $('#name').textContent = kind === 'scarlet' ? '烈翼竜 アルヴォル' : '黒影竜';
  $('#desc').textContent = kind === 'scarlet' ? '黒曜石の双叉冠を持つ火山性飛竜' : '刃状の前脚と棘を持つ夜行性捕食者';
  modes.forEach(button => {
    button.hidden = kind === 'shadow' && ['spread','fly','land'].includes(button.dataset.m);
  });
  all('[data-k]').forEach(button => button.setAttribute('aria-pressed', String(kind === button.dataset.k)));
  chooseMode('idle');
  selectView('reset');
}

all('[data-k]').forEach(button => { button.onclick = () => selectSpecies(button.dataset.k); });
modes.forEach(button => { button.onclick = () => chooseMode(button.dataset.m); });
all('[data-view]').forEach(button => { button.onclick = () => selectView(button.dataset.view); });
$('#pause').onclick = () => {
  paused = !paused;
  $('#pause').textContent = paused ? '再生' : '一時停止';
  $('#pause').setAttribute('aria-pressed', String(paused));
};

const pointers = new Map();
stage.onpointerdown = event => {
  stage.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,[event.clientX,event.clientY]);
};
stage.onpointermove = event => {
  const before = pointers.get(event.pointerId);
  if (!before) return;
  if (pointers.size === 1) {
    yaw -= (event.clientX-before[0])*.009;
    pitch = T.MathUtils.clamp(pitch+(event.clientY-before[1])*.008,-.24,1.3);
  } else {
    const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
    zoom *= Math.hypot(before[0]-other[0],before[1]-other[1]) /
      Math.max(1,Math.hypot(event.clientX-other[0],event.clientY-other[1]));
    zoom = T.MathUtils.clamp(zoom,.44,2.2);
  }
  pointers.set(event.pointerId,[event.clientX,event.clientY]);
  invalidate = true;
};
stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = event => pointers.delete(event.pointerId);
stage.onwheel = event => {
  event.preventDefault();
  zoom = T.MathUtils.clamp(zoom*Math.exp(event.deltaY*.0013),.44,2.2);
  invalidate = true;
};

function resize() {
  if (!stage.clientWidth || !stage.clientHeight) return;
  camera.aspect = stage.clientWidth/stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth,stage.clientHeight);
  invalidate = true;
}
new ResizeObserver(resize).observe(stage);

function frame(ms) {
  requestAnimationFrame(frame);
  if (ms-lastFrame < (mobile ? 28 : 15) && !invalidate) return;
  const dt = Math.min(.08,(ms-lastFrame)/1000);
  lastFrame = ms;
  if (paused && !invalidate) return;
  if (!paused) elapsed += dt;
  model.update(elapsed,mode);
  const wide = ['spread','land','fly'].includes(mode);
  const head = view === 'head';
  aim.set(head ? 113 : wide ? -16 : view==='rear' ? -66 : -39,
    head ? (mode==='roar'?134:118) : mode==='fly' ? 130 : wide?92:78,0);
  if (species === 'shadow') aim.set(head?39:-22,head?70:66,0);
  if (invalidate) center.copy(aim);
  else center.lerp(aim,.16);
  const straight = Math.abs(Math.sin(yaw));
  const width = head ? 116 : species==='shadow' ? 310 : wide ? 520 : 440-straight*250;
  const distance = zoom*Math.max(head?151:wide?560:view==='rear'?470:380,width/(.58*camera.aspect));
  camera.position.set(center.x+distance*Math.cos(pitch)*Math.sin(yaw),center.y+distance*Math.sin(pitch),
    center.z+distance*Math.cos(pitch)*Math.cos(yaw));
  camera.lookAt(center);
  if (invalidate || ms-lastShadow>(mobile?95:53)) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = ms;
  }
  renderer.render(scene,camera);
  invalidate = false;
  window.labReady = true;
}

selectSpecies('scarlet');
resize();
requestAnimationFrame(frame);
