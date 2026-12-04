import * as THREE from "three";
import { GLTFLoader } from "../ironjaw/vendor/loaders/GLTFLoader.js";
import { OrbitControls } from "../ironjaw/vendor/controls/OrbitControls.js";

const stage = document.querySelector("#stage");
const status = document.querySelector("#status");
const views = Array.from(document.querySelectorAll("[data-view]"));
const charge = document.querySelector("#charge");
const finish = document.querySelector("#finish");
const directions = {
  quarter: [.86, .23, 1],
  front: [0, .075, 1],
  side: [1, .023, 0],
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
  const shadows = new THREE.Group();
  const map = new THREE.CanvasTexture(canvas);
  function mark(x, z, width, length, opacity, lift) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, bounds.min.y + lift, z);
    shadows.add(mesh);
  }
  mark(center.x, center.z, size.x * 1.42, size.z * 1.08, .76, -.045);
  return shadows;
}

function previewFinishes(geometry) {
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  const positions = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const colors = new Float32Array(positions.count * 3);
  const chargeSurface = new Float32Array(positions.count * 2);
  const navy = new THREE.Color(0x203a55);
  const blue = new THREE.Color(0x4e7294);
  const silver = new THREE.Color(0xa7b8c4);
  const color = new THREE.Color();
  const point = new THREE.Vector3();
  const anchors = [
    [.51, .68], [.466, .53], [.376, .395], [.262, .368],
    [.135, .416], [.006, .409], [-.113, .33], [-.215, .22],
    [-.262, .073], [-.258, -.075], [-.217, -.203], [-.151, -.282],
    [-.059, -.35], [.002, -.437], [.026, -.565], [.02, -.676],
    [-.026, -.765], [-.103, -.847], [-.181, -.919],
  ].map(([y, z]) => {
    const near = new THREE.Vector3(0, y, z);
    const surface = near.clone();
    let distance = Infinity;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      const gap = near.distanceToSquared(point);
      if (gap < distance) {
        distance = gap;
        surface.copy(point);
      }
    }
    return surface;
  });

  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    const { x, y, z } = point;
    const mottling = Math.sin(x * 39 + y * 21 + z * 29) * .07 +
      Math.cos(x * 92 + y * 71 - z * 45) * .05;
    const underside = THREE.MathUtils.smoothstep(-normals.getY(i), .18, .83);
    const throat = THREE.MathUtils.smoothstep(normals.getZ(i), .35, .96) *
      THREE.MathUtils.smoothstep(z, .26, .61) * (1 - THREE.MathUtils.smoothstep(y, .02, .30));
    color.copy(navy).lerp(blue, .32 + mottling + Math.max(normals.getY(i), 0) * .26);
    color.lerp(silver, Math.max(underside * .91, throat * .81)).toArray(colors, i * 3);

    let distance = Infinity;
    let closest = 0;
    for (let j = 0; j < anchors.length; j++) {
      const gap = point.distanceToSquared(anchors[j]);
      if (gap < distance) {
        distance = gap;
        closest = j;
      }
    }
    chargeSurface[i * 2] = 1 - THREE.MathUtils.smoothstep(Math.sqrt(distance), .012, .068);
    chargeSurface[i * 2 + 1] = closest * .112;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("chargeSurface", new THREE.BufferAttribute(chargeSurface, 2));

  const original = new THREE.MeshStandardMaterial({ color: 0xb7c1ca, roughness: .84 });
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .70, metalness: .04 });
  const clock = { value: -1 };
  painted.onBeforeCompile = shader => {
    shader.uniforms.chargeClock = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 chargeSurface;\nvarying vec2 vChargeSurface;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvChargeSurface = chargeSurface;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float chargeClock;\nvarying vec2 vChargeSurface;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float pulseAge = chargeClock - vChargeSurface.y;
        float pulse = smoothstep(0.0, 0.14, pulseAge)
          * (1.0 - smoothstep(0.33, 0.93, pulseAge));
        totalEmissiveRadiance += vec3(0.12, 0.59, 1.0) * 2.7 * pulse * vChargeSurface.x;
      `);
  };
  return { original, painted, clock };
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
  const { scene: model } = await new GLTFLoader().loadAsync("./zegrado.glb?v=zegrado-source1");
  const sourceBounds = new THREE.Box3().setFromObject(model);
  const scale = 28 / (sourceBounds.max.z - sourceBounds.min.z);
  model.scale.setScalar(scale);
  model.position.y = -sourceBounds.min.y * scale;
  model.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const head = new THREE.Vector3(0, .375, .735).applyMatrix4(model.matrixWorld);
  const body = model.children.find(node => node.isMesh);
  const positions = body.geometry.getAttribute("position");
  const appearances = previewFinishes(body.geometry);
  body.material = appearances.original;
  scene.add(model, groundShadow(bounds));

  const perspective = new THREE.PerspectiveCamera(33, 1, .04, 250);
  const orthographic = new THREE.OrthographicCamera(-1, 1, 1, -1, .04, 250);
  let camera = perspective;
  const controls = new OrbitControls(camera, renderer.domElement);
  const flatViews = new Set(["front", "side", "top"]);
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 148;
  controls.minZoom = .4;
  controls.maxZoom = 5;
  const up = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3();
  const horizontal = new THREE.Vector3();
  const vertical = new THREE.Vector3();
  let current = "quarter", dragged = false;
  let aspect = 1, halfHeight = 1;
  let charging = false, painted = false, frame = 0, chargeStart = 0;

  function draw() { renderer.render(scene, camera); }

  function updateProjection() {
    perspective.aspect = aspect;
    perspective.updateProjectionMatrix();
    orthographic.top = halfHeight;
    orthographic.bottom = -halfHeight;
    orthographic.left = -halfHeight * aspect;
    orthographic.right = halfHeight * aspect;
    orthographic.updateProjectionMatrix();
  }

  function select(view) {
    current = view;
    dragged = false;
    const close = view === "head";
    const flat = flatViews.has(view);
    const portrait = aspect < .95;
    const direction = new THREE.Vector3(...directions[view]);
    if (portrait && view === "quarter") direction.set(.60, .38, 1);
    if (portrait && view === "rear") direction.set(.57, .36, -1);
    direction.normalize();
    const focus = close ? head : center;
    horizontal.crossVectors(up, direction).normalize();
    vertical.crossVectors(direction, horizontal);
    const tan = Math.tan(THREE.MathUtils.degToRad(perspective.fov / 2));
    let distance = close ? 6.2 : 12;
    halfHeight = 1;
    for (let i = 0; i < positions.count; i += 5) {
      point.fromBufferAttribute(positions, i).applyMatrix4(body.matrixWorld);
      if (close && (point.z < head.z - 3.9 || point.y < head.y - 3.6)) continue;
      point.sub(focus);
      const width = Math.abs(point.dot(horizontal)) / aspect;
      const height = Math.abs(point.dot(vertical));
      const radius = Math.max(width, height);
      if (flat) halfHeight = Math.max(halfHeight, radius * 1.17);
      else distance = Math.max(distance, point.dot(direction) + radius / tan * (close ? 1.27 : 1.14));
    }
    camera = flat ? orthographic : perspective;
    controls.object = camera;
    camera.zoom = 1;
    updateProjection();
    controls.target.copy(focus);
    camera.position.copy(focus).addScaledVector(direction, flat ? 51 : Math.min(controls.maxDistance, distance));
    controls.update();
    for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    draw();
  }

  function chargeFrame(time) {
    if (!charging) return;
    appearances.clock.value = ((time - chargeStart) / 1000) % 3.8;
    draw();
    frame = requestAnimationFrame(chargeFrame);
  }

  function setCharging(active) {
    charging = active;
    charge.setAttribute("aria-pressed", String(active));
    charge.textContent = active ? "蓄電を止める" : "蓄電を見る";
    if (active) {
      chargeStart = performance.now();
      frame = requestAnimationFrame(chargeFrame);
    } else {
      cancelAnimationFrame(frame);
      appearances.clock.value = -1;
      draw();
    }
  }

  function showPaint(active) {
    painted = active;
    finish.setAttribute("aria-pressed", String(active));
    finish.textContent = active ? "元の表示に戻す" : "配色を見る";
    body.material = active ? appearances.painted : appearances.original;
    if (!active && charging) setCharging(false);
    else draw();
  }

  function resize() {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setSize(width, height, false);
    if (dragged) {
      updateProjection();
      draw();
    } else select(current);
  }

  controls.addEventListener("change", draw);
  controls.addEventListener("start", () => { dragged = true; });
  for (const button of views) {
    button.disabled = false;
    button.addEventListener("click", () => select(button.dataset.view));
  }
  finish.disabled = false;
  finish.addEventListener("click", () => showPaint(!painted));
  charge.disabled = false;
  charge.addEventListener("click", () => {
    if (!painted) showPaint(true);
    setCharging(!charging);
  });
  status.hidden = true;
  new ResizeObserver(resize).observe(stage);
  resize();
}

start().catch(error => {
  console.error("Zegrado viewer:", error);
  status.textContent = "3Dモデルを表示できませんでした。GLBは下のボタンから取得できます。";
});
