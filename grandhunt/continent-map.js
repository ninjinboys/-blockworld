"use strict";

function rasterContinentMap(land, bounds, wide, tall, detail) {
  const palette = Object.fromEntries(Object.entries(land.habitats).map(([key, habitat]) => {
    const value = Number.parseInt(habitat.map.slice(1), 16);
    return [key, [value >> 16, (value >> 8) & 255, value & 255]];
  }));
  const pixels = new Uint8ClampedArray(wide * tall * 4);
  const elevations = new Float32Array(wide * tall);
  const readHeight = detail && bounds.width < 4500 ? land.heightAt : land.rawHeight;
  const dx = bounds.width / wide, dy = bounds.height / tall;
  for (let j = 0; j < tall; j++) {
    const y = bounds.top + (j + .5) * dy;
    for (let i = 0; i < wide; i++) elevations[j * wide + i] = readHeight(bounds.left + (i + .5) * dx, y);
  }
  for (let j = 0; j < tall; j++) {
    const y = bounds.top + (j + .5) * dy;
    for (let i = 0; i < wide; i++) {
      const x = bounds.left + (i + .5) * dx;
      const index = j * wide + i;
      const h = elevations[index], wet = h < land.waterLevel;
      const east = elevations[j * wide + Math.min(i + 1, wide - 1)];
      const south = elevations[Math.min(j + 1, tall - 1) * wide + i];
      const depth = Math.max(0, Math.min(1, (land.waterLevel - h) / (detail ? 420 : 810)));
      const contour = !wet && h > 100 && h % (detail ? 35 : 140) < (detail ? 3 : 12) ? 12 : 0;
      const grade = (h - east + h - south) * (detail ? .77 : .23);
      const light = wet ? -depth * 22 : Math.max(-38, Math.min(26, grade)) - contour;
      const offset = index * 4;
      if (wet && h > -490) {
        pixels[offset] = 66 - depth * 21 + light;
        pixels[offset + 1] = 116 - depth * 22 + light;
        pixels[offset + 2] = 132 - depth * 18 + light;
      } else {
        const color = palette[land.regionAt(x, y)];
        for (let c = 0; c < 3; c++) pixels[offset + c] = color[c] + light;
      }
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

function mapSurfaces(land) {
  let worker, initialized = false, nextId = 0;
  const pending = new Map();

  function stopWorker() {
    worker?.terminate();
    worker = null;
    for (const job of pending.values()) job.fallback();
    pending.clear();
  }

  return (bounds, wide, tall, detail, done) => {
    function complete(pixels, width, height) {
      const map = document.createElement("canvas");
      map.width = width;
      map.height = height;
      map.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
      done({ ...bounds, map });
    }

    function fallback() {
      const width = Math.round(wide * .5), height = Math.round(tall * .5);
      setTimeout(() => complete(rasterContinentMap(land, bounds, width, height, detail), width, height), 0);
    }

    if (!initialized) {
      initialized = true;
      try {
        worker = new Worker(new URL("continent-map-worker.js?v=performance1", document.baseURI));
        worker.onmessage = ({ data }) => {
          const job = pending.get(data.id);
          if (!job) return;
          pending.delete(data.id);
          if (data.pixels) job.complete(data.pixels, data.wide, data.tall);
          else job.fallback();
        };
        worker.onerror = (event) => {
          event.preventDefault();
          stopWorker();
        };
      } catch {
        worker = null;
      }
    }
    if (!worker) {
      fallback();
      return;
    }
    const id = ++nextId;
    pending.set(id, { complete, fallback });
    try {
      worker.postMessage({ id, bounds, wide, tall, detail });
    } catch {
      stopWorker();
    }
  };
}

function createContinentMap(land, minimap, canvas) {
  const panel = document.getElementById("continent-map");
  const town = document.getElementById("map-camp");
  const travel = document.getElementById("map-travel");
  const world = land.bounds;
  const context = canvas.getContext("2d");
  const miniContext = minimap.getContext("2d");
  const surface = mapSurfaces(land);
  const pointers = new Map();
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  let background, localMap, detailedMap;
  let backgroundRequested = false, localPending = false, detailPending = false;
  let player, target, miniPlayer, miniTarget, miniTargetPosition;
  let moment;
  let view = { x: 0, y: 0, zoom: 1, scale: 1, width: 0, height: 0 };

  for (const post of land.camps) {
    const option = document.createElement("option");
    option.value = post.id;
    option.textContent = post.name;
    town.append(option);
  }

  function preload() {
    if (backgroundRequested) return;
    backgroundRequested = true;
    surface({ left: world.minX, top: world.minY, width: world.width, height: world.height }, 620, 429, false, image => {
      background = image;
      miniPlayer = null;
      render();
    });
  }

  function centerArea(x, y, width, height) {
    return { left: x - width / 2, top: y - height / 2, width, height };
  }

  function imageAt(ctx, image, viewWidth, viewHeight, scale, x, y) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image.map, viewWidth / 2 + (image.left - x) * scale,
      viewHeight / 2 + (image.top - y) * scale, image.width * scale, image.height * scale);
  }

  function paths(ctx, project, visible, wide, alpha, cave) {
    ctx.save();
    ctx.strokeStyle = cave ? "#dec0dc" : "#f2d9a0";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(cave ? [4, 3] : []);
    for (const route of cave ? land.tunnels : land.roads) {
      ctx.globalAlpha = alpha * (route.main || cave ? 1 : .57);
      ctx.lineWidth = wide * (route.main || cave ? 1 : .75);
      ctx.beginPath();
      let open = false;
      for (const [x, y] of route.points) {
        if (!visible(x, y)) {
          open = false;
          continue;
        }
        const point = project(x, y);
        if (open) ctx.lineTo(point[0], point[1]);
        else ctx.moveTo(point[0], point[1]);
        open = true;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function pin(ctx, x, y, size, fill, outline, round = false) {
    ctx.beginPath();
    if (round) ctx.arc(x, y, size, 0, Math.PI * 2);
    else {
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size, y);
      ctx.closePath();
    }
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = outline;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  }

  function miniature(rider, quarry) {
    const w = minimap.width, h = minimap.height;
    const width = 2310, height = width * h / w;
    const scale = w / width;
    const focusX = clamp(rider.x, world.minX + width / 2, world.maxX - width / 2);
    const focusY = clamp(rider.y, world.minY + height / 2, world.maxY - height / 2);
    if (!localPending && (!localMap || Math.hypot(focusX - localMap.x, focusY - localMap.y) > 360)) {
      localPending = true;
      surface(centerArea(focusX, focusY, width + 1120, height + 1120), 130, 94, true, image => {
        localPending = false;
        localMap = { ...image, x: focusX, y: focusY };
        miniPlayer = null;
      });
    }
    if (miniPlayer && miniTarget === quarry && Math.hypot(rider.x - miniPlayer.x, rider.y - miniPlayer.y) < 10 &&
        (!quarry || Math.hypot(quarry.x - miniTargetPosition.x, quarry.y - miniTargetPosition.y) < 10)) return;
    miniPlayer = { x: rider.x, y: rider.y };
    miniTarget = quarry;
    miniTargetPosition = quarry ? { x: quarry.x, y: quarry.y } : null;
    if (localMap && Math.hypot(focusX - localMap.x, focusY - localMap.y) <= 560) {
      imageAt(miniContext, localMap, w, h, scale, focusX, focusY);
    } else {
      miniContext.fillStyle = "#192b36";
      miniContext.fillRect(0, 0, w, h);
      if (background) imageAt(miniContext, background, w, h, scale, focusX, focusY);
    }
    const project = (x, y) => [w / 2 + (x - focusX) * scale, h / 2 + (y - focusY) * scale];
    const visible = (x, y) => Math.abs(x - focusX) < width / 2 + 300 && Math.abs(y - focusY) < height / 2 + 300;
    paths(miniContext, project, visible, 1.4, .76, false);
    paths(miniContext, project, visible, 1.5, .84, true);
    for (const post of land.camps) {
      if (visible(post.board.x, post.board.y)) pin(miniContext, ...project(post.board.x, post.board.y), 4.3, "#b9e1cd", "#254b41");
    }
    if (quarry) {
      const [x, y] = project(quarry.x, quarry.y);
      pin(miniContext, clamp(x, 6, w - 6), clamp(y, 6, h - 6), 4.8, "#e6b36a", "#44301e");
    }
    pin(miniContext, ...project(rider.x, rider.y), 3.6, "#fff4dc", "#283324", true);
  }

  function render() {
    if (panel.hidden) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const scale = Math.min(width / world.width, height / world.height) * view.zoom * .965;
    const halfX = Math.min(world.width * .5, width * .5 / scale);
    const halfY = Math.min(world.height * .5, height * .5 / scale);
    view.x = clamp(view.x, world.minX + halfX, world.maxX - halfX);
    view.y = clamp(view.y, world.minY + halfY, world.maxY - halfY);
    Object.assign(view, { scale, width, height });
    const project = (x, y) => [width / 2 + (x - view.x) * scale, height / 2 + (y - view.y) * scale];
    const visible = (x, y) => Math.abs(x - view.x) < width / (2 * scale) + 400 && Math.abs(y - view.y) < height / (2 * scale) + 400;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = "#192b36";
    context.fillRect(0, 0, width, height);
    let surfaceImage = background;
    if (view.zoom > 7) {
      const span = Math.max(halfX * 2.8, halfY * 2.8);
      const { x, y } = view;
      const nearby = detailedMap && Math.hypot(x - detailedMap.x, y - detailedMap.y) <= span * .23;
      if (!detailPending && (!nearby || Math.abs(span - detailedMap.width) > span * .25)) {
        detailPending = true;
        surface(centerArea(x, y, span, span), 242, 242, true, image => {
          detailPending = false;
          detailedMap = { ...image, x, y };
          render();
        });
      }
      if (nearby && Math.abs(x - detailedMap.x) + halfX <= detailedMap.width / 2 &&
          Math.abs(y - detailedMap.y) + halfY <= detailedMap.height / 2) surfaceImage = detailedMap;
    }
    if (surfaceImage) imageAt(context, surfaceImage, width, height, scale, view.x, view.y);
    paths(context, project, visible, Math.min(2.5, .9 + view.zoom * .30), .8, false);
    paths(context, project, visible, 1.7, .95, true);
    const written = [];
    function label(text, px, py, color, font, bold) {
      context.font = `${bold ? 700 : 500} ${font}px "Noto Sans JP","Hiragino Sans",sans-serif`;
      const measure = context.measureText(text).width;
      const box = { l: px - measure / 2 - 3, r: px + measure / 2 + 3, t: py - font, b: py + 5 };
      if (box.l < 3 || box.r > width - 3 || box.t < 0 || box.b > height ||
          written.some(p => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t)) return;
      context.textAlign = "center";
      context.lineJoin = "round";
      context.lineWidth = 3.1;
      context.strokeStyle = "#172428e3";
      context.strokeText(text, px, py);
      context.fillStyle = color;
      context.fillText(text, px, py);
      written.push(box);
    }
    for (const post of land.camps) {
      if (!visible(post.x, post.y)) continue;
      const [x, y] = project(post.x, post.y);
      pin(context, x, y, 5.3, post.id === town.value ? "#e9deaa" : "#b9e1cd", "#1d413b");
      label(post.name, x, y - 9, "#fff0c2", width < 530 ? 10 : 12, true);
    }
    for (const zone of land.labels) {
      if (!visible(zone.x, zone.y)) continue;
      const [x, y] = project(zone.x, zone.y);
      label(zone.name, x, y, "#e6e9d4", width < 530 ? 9 : 11, false);
    }
    if (target && visible(target.x, target.y)) pin(context, ...project(target.x, target.y), 7.2, "#f4c47d", "#44301e");
    if (visible(player.x, player.y)) pin(context, ...project(player.x, player.y), 5.1, "#fff5dc", "#283324", true);
  }

  function zoom(factor, x = view.width / 2, y = view.height / 2) {
    const next = clamp(view.zoom * factor, 1, 21);
    if (next !== view.zoom) {
      view.x += (x - view.width / 2) / view.scale * (1 - view.zoom / next);
      view.y += (y - view.height / 2) / view.scale * (1 - view.zoom / next);
      view.zoom = next;
    }
    render();
  }

  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    moment = pointers.size === 1 ? { distance: 0 } : null;
  });
  canvas.addEventListener("pointermove", event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    const other = [...pointers.values()].find(point => point !== pointer);
    if (other) {
      const before = Math.hypot(pointer.x - other.x, pointer.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      const rect = canvas.getBoundingClientRect();
      view.x -= dx / (view.scale * 2);
      view.y -= dy / (view.scale * 2);
      zoom(after / Math.max(1, before), (event.clientX + other.x) / 2 - rect.left, (event.clientY + other.y) / 2 - rect.top);
    } else {
      view.x -= dx / view.scale;
      view.y -= dy / view.scale;
      if (moment) moment.distance += Math.hypot(dx, dy);
      render();
    }
    Object.assign(pointer, { x: event.clientX, y: event.clientY });
  });
  function release(event) {
    if (pointers.delete(event.pointerId) && event.type === "pointerup" && moment?.distance < 6) {
      const rect = canvas.getBoundingClientRect();
      const x = view.x + (event.clientX - rect.left - view.width / 2) / view.scale;
      const y = view.y + (event.clientY - rect.top - view.height / 2) / view.scale;
      const post = land.camps.find(entry => Math.hypot(entry.x - x, entry.y - y) * view.scale < 13);
      if (post) {
        town.value = post.id;
        render();
      }
    }
    if (!pointers.size) moment = null;
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(name, release);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoom(event.deltaY < 0 ? 1.18 : 1 / 1.18, event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  canvas.addEventListener("keydown", event => {
    const directions = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    view.x += direction[0] * 56 / view.scale;
    view.y += direction[1] * 56 / view.scale;
    render();
  });
  document.getElementById("map-in").addEventListener("click", () => zoom(1.56));
  document.getElementById("map-out").addEventListener("click", () => zoom(1 / 1.56));
  document.getElementById("map-center").addEventListener("click", () => {
    view.x = player.x;
    view.y = player.y;
    view.zoom = 9;
    render();
  });
  town.addEventListener("change", render);
  new ResizeObserver(render).observe(canvas);

  return {
    miniature,
    preload,
    open(rider, quarry, canTravel) {
      player = rider;
      target = quarry;
      view.x = view.y = 0;
      view.zoom = 1;
      travel.disabled = !canTravel;
      panel.hidden = false;
      preload();
      render();
      document.getElementById("close-map").focus();
    },
    close() {
      panel.hidden = true;
      pointers.clear();
      moment = null;
    },
  };
}
