import * as THREE from "three";

const smooth = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b);
const pulse = (t, start, peak, hold, end) => smooth(start, peak, t) * (1 - smooth(hold, end, t));
const waterStrikeLevel = 2.16;

function animateOrgans(material, strength = 1) {
  const wave = { value: -3 };
  const level = { value: 0 };
  const gain = { value: strength };
  material.onBeforeCompile = shader => {
    shader.uniforms.chargeClock = wave;
    shader.uniforms.chargeLevel = level;
    shader.uniforms.chargeGain = gain;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float chargeClock;\nuniform float chargeLevel;\nuniform float chargeGain;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef USE_EMISSIVEMAP
          float order = clamp((vEmissiveMapUv.x - 0.04) / 0.92, 0.0, 1.0);
          float age = chargeClock - order * 2.0;
          float pulse = smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.31, 0.97, age));
          float organ = smoothstep(0.07, 0.75, 1.0 - vEmissiveMapUv.y);
          totalEmissiveRadiance += vec3(0.13, 0.63, 1.0) * (2.8 * pulse + 1.8 * chargeLevel) * organ * chargeGain;
        #endif
      `);
  };
  return (time, energy) => {
    wave.value = time;
    level.value = energy;
  };
}

function electricRibbons(scene) {
  const capacity = 3360;
  const points = new Float32Array(capacity * 3);
  const edge = new Float32Array(capacity);
  const energy = new Float32Array(capacity);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("wing", new THREE.BufferAttribute(edge, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("strength", new THREE.BufferAttribute(energy, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      attribute float wing;
      attribute float strength;
      varying float fragmentWing;
      varying float fragmentStrength;
      void main() {
        fragmentWing = wing;
        fragmentStrength = strength;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float fragmentWing;
      varying float fragmentStrength;
      void main() {
        float side = abs(fragmentWing);
        vec3 light = mix(vec3(.20,.59,1.), vec3(.84,.97,1.), 1.0 - smoothstep(.05,.43,side));
        float glow = pow(max(0.0,1.0-side),1.95);
        gl_FragColor = vec4(light, glow * fragmentStrength);
      }
    `,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  scene.add(mesh);

  let count = 0, sequence = 0, tick = 0;
  const v = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const perpendicular = new THREE.Vector3();
  const second = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const next = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const viewRay = new THREE.Vector3();
  const screenSide = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3(1, 0, 0);
  const signs = [-1, 1, -1, -1, 1, 1];

  function noise(key) {
    const n = Math.sin(key * 12.9898 + tick * 19.317 + sequence * 3.839) * 43758.5453;
    return (n - Math.floor(n)) * 2 - 1;
  }

  function bolt(from, to, power, wobble, width = .061) {
    if (power <= .013 || count + 60 > capacity) return;
    axis.subVectors(to, from);
    const length = axis.length();
    if (length < .015) return;
    sequence += 1;
    axis.divideScalar(length);
    perpendicular.crossVectors(axis, Math.abs(axis.y) > .90 ? side : up).normalize();
    second.crossVectors(axis, perpendicular).normalize();
    const segments = length < 1.6 ? 6 : 10;
    previous.copy(from);
    for (let i = 1; i <= segments; i++) {
      const u = i / segments;
      const shift = wobble * Math.sin(Math.PI * u);
      next.lerpVectors(from, to, u)
        .addScaledVector(perpendicular, noise(i * 2) * shift)
        .addScaledVector(second, noise(i * 2 + 1) * shift);
      v.subVectors(next, previous);
      screenSide.crossVectors(v, viewRay.subVectors(eye, previous)).normalize();
      screenSide.multiplyScalar(width * (1 - .50 * u));
      for (let corner = 0; corner < 6; corner++) {
        const location = corner === 2 || corner === 3 || corner === 4 ? next : previous;
        const k = signs[corner];
        const index = count * 3;
        points[index] = location.x + k * screenSide.x;
        points[index + 1] = location.y + k * screenSide.y;
        points[index + 2] = location.z + k * screenSide.z;
        edge[count] = k;
        energy[count] = Math.min(1, power * (1 - .16 * u));
        count++;
      }
      previous.copy(next);
    }
  }

  return {
    begin(time, camera) {
      tick = Math.floor(time * 23);
      count = 0;
      sequence = 0;
      camera.getWorldPosition(eye);
    },
    bolt,
    finish() {
      geometry.setDrawRange(0,count);
      mesh.visible = count > 0;
      if (!count) return;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.wing.needsUpdate = true;
      geometry.attributes.strength.needsUpdate = true;
    },
  };
}

function waterSurface(scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      clock: { value: 0 }, ripple: { value: -1 }, origin: { value: new THREE.Vector2() },
    },
    vertexShader: `
      varying vec2 uvWater;
      varying vec2 worldWater;
      void main() {
        uvWater = uv;
        vec4 world = modelMatrix * vec4(position,1.0);
        worldWater = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float clock;
      uniform float ripple;
      uniform vec2 origin;
      varying vec2 uvWater;
      varying vec2 worldWater;
      void main() {
        float rim = 1.0 - smoothstep(.25,.71,length((uvWater-.5)*vec2(1.22,1.0)));
        float primary = sin(worldWater.y*1.8+worldWater.x*.53+clock*2.3
                            + .64*sin(worldWater.x*.76-clock*.9));
        float secondary = sin(worldWater.y*2.58-worldWater.x*.30-clock*1.44);
        float light = .67*pow(.5+.5*primary,7.0) + .33*pow(.5+.5*secondary,7.0);
        float distanceToStrike = length(worldWater - origin);
        float wave = ripple < 0.0 ? 0.0 :
          exp(-pow((distanceToStrike-ripple*15.0)/1.0,2.0)) * (1.0-smoothstep(.32,.98,ripple));
        vec3 blue = vec3(.065,.32,.433) + vec3(.13,.26,.31) * light + wave * vec3(.31,.75,1.);
        gl_FragColor = vec4(blue, rim * (.12 + .11*light + .33*wave));
      }
    `,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(37,42), material);
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = 2;
  water.visible = false;
  scene.add(water);
  return (motion, time, origin) => {
    water.visible = motion === "Swim" || motion === "WaterStrike";
    if (!water.visible) return;
    water.position.set(0, motion === "Swim" ? 7.45 : waterStrikeLevel, 3.3);
    material.uniforms.clock.value = time;
    material.uniforms.ripple.value = motion === "WaterStrike" && time > 1.34 ? time - 1.34 : -1;
    material.uniforms.origin.value.set(origin.x, origin.z);
  };
}

export function zegradoEffects(scene, model, material, armorSeams) {
  const glow = animateOrgans(material);
  const glowSeams = armorSeams && animateOrgans(armorSeams, .71);
  const ribbons = electricRibbons(scene);
  const water = waterSurface(scene);
  const organs = Array.from({ length: 11 }, (_, i) => model.getObjectByName(`Organ${i}`));
  const segments = organs.map(() => new THREE.Vector3());
  const muzzle = model.getObjectByName("Muzzle");
  const lower = model.getObjectByName("LowerMuzzle");
  const fin = model.getObjectByName("FinTip");
  const head = new THREE.Vector3(), jaw = new THREE.Vector3(), tip = new THREE.Vector3();
  const end = new THREE.Vector3(), start = new THREE.Vector3();
  const bolt = ribbons.bolt;

  function alongSpine(power, clock) {
    for (let i = 0; i < segments.length - 1; i++) {
      const flicker = .40 + .60 * Math.pow(Math.max(0, Math.sin(clock * 15.7 - .77 * i)), 2);
      bolt(segments[i], segments[i + 1], power * flicker, .19, .052);
    }
  }

  function outward(power, time, width) {
    for (let i = 0; i < 10; i++) {
      const base = segments[(i * 3) % 9];
      const angle = i * Math.PI * .2 + time * .13;
      const length = width * (.76 + .24 * Math.sin(1.3 + i * 2.91));
      end.set(base.x + Math.cos(angle) * length, .22 + .35 * ((i * 3) % 5),
        base.z + Math.sin(angle) * length);
      bolt(base,end,power*(.52+.45*(i % 3)/2),.74,.10);
    }
  }

  return (motion, time, camera) => {
    muzzle.getWorldPosition(head);
    water(motion,time,head);
    ribbons.begin(time,camera);
    let wave = -3, energy = 0;
    const active = motion && motion !== "Idle" && motion !== "Walk" && motion !== "Swim";
    if (active) {
      organs.forEach((organ,i) => organ.getWorldPosition(segments[i]));
      lower.getWorldPosition(jaw);
      fin.getWorldPosition(tip);
    }

    switch (motion) {
      case "Charge": {
        wave = time;
        energy = .29 * pulse(time, .74,2.10,2.66,3.69);
        alongSpine(.39 * pulse(time,1.08,1.84,2.75,3.59),time);
        break;
      }
      case "ThunderFang": {
        const strike = pulse(time,.48,.751,.840,1.05);
        energy = strike*.42;
        bolt(head,jaw,strike,.26,.092);
        for (const sign of [-1,1]) {
          end.set(head.x+sign*.80, head.y-.40, head.z+1.12);
          bolt(jaw,end,strike*.84,.38,.072);
        }
        break;
      }
      case "LightningRush": {
        energy = .87*pulse(time,.28,.59,1.26,1.87);
        alongSpine(energy,time);
        for (let i = 1; i < 7; i += 2) {
          const origin = segments[i];
          end.set(origin.x + (i % 4 === 1 ? -1 : 1) * 1.25, origin.y-.75, origin.z-2.75);
          bolt(origin,end,energy*.84,.58,.080);
        }
        break;
      }
      case "TailSweep": {
        energy = .46*pulse(time,.53,.93,1.08,1.52);
        bolt(segments[7],segments[9],energy,.44,.073);
        bolt(segments[9],tip,energy*1.72,.35,.111);
        end.copy(tip).add(start.subVectors(tip,segments[9]).setLength(1.42));
        bolt(tip,end,energy,.51,.086);
        break;
      }
      case "SpineBurst": {
        wave = 1.62*time;
        const field = pulse(time,1.30,1.47,1.57,1.72) + .72*pulse(time,1.67,1.80,1.88,2.12);
        energy = .86*field;
        if (field > 0) outward(field,time,5.9);
        break;
      }
      case "WaterStrike": {
        wave = time;
        const splash = pulse(time,1.25,1.43,1.56,2.33);
        energy = .66*splash;
        if (splash > 0) {
          start.set(head.x,waterStrikeLevel+.027,head.z);
          bolt(head,start,splash,.26,.091);
          for (let i = 0; i < 8; i++) {
            const angle = .45 + i*Math.PI*.25;
            const distance = 1.2 + 11 * Math.min(.80,Math.max(0,time-1.31))*(.8+.18*(i%3));
            end.set(start.x+Math.sin(angle)*distance,waterStrikeLevel+.036,start.z+Math.cos(angle)*distance);
            bolt(start,end,splash*.97,.40,.085);
          }
        }
        break;
      }
      case "ThunderBind": {
        const strike = [1.01,1.43,1.85].reduce((strength, mark) =>
          strength + pulse(time,mark-.071,mark,mark+.035,mark+.13),0);
        energy = .60*strike;
        end.set(0,1.44,22.5);
        bolt(head,end,strike,.61,.103);
        bolt(jaw,end,strike*.83,.40,.071);
        break;
      }
      case "SkyRoar": {
        wave = 1.73*time;
        const blast = pulse(time,1.62,1.79,2.03,2.46);
        energy = .27 * pulse(time,.64,1.30,1.59,2.18) + blast*.90;
        if (blast > 0) {
          outward(blast,time,8.6);
          bolt(head,jaw,blast,.43,.089);
        }
        break;
      }
      case "Overcharge": {
        wave = time * 1.92;
        energy = .91*pulse(time,.38,.95,3.55,4.30);
        alongSpine(energy,time*1.3);
        for (let i = 1; i < 8; i += 2) {
          end.copy(segments[i]).add(start.set((i % 4 === 1 ? -1 : 1) * .83,-.57,-.32));
          bolt(segments[i],end,energy*.57,.32,.065);
        }
        break;
      }
    }

    glow(wave,energy);
    glowSeams?.(wave,energy);
    ribbons.finish();
  };
}
