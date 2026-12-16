import * as THREE from "./vendor/three.module.min.js";

const cloudNoise = `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
               mix(hash(cell + vec2(0, 1)), hash(cell + 1.0), f.x), f.y);
  }
`;

export function addSky(scene, sunDirection, time, horizon) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sunDirection: { value: sunDirection }, time, horizon: { value: horizon }, night: { value: 0 } },
    vertexShader: `
      varying vec3 sight;
      void main() {
        sight = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 sight;
      uniform vec3 sunDirection;
      uniform vec3 horizon;
      uniform float time;
      uniform float night;
      ${cloudNoise}

      void main() {
        vec3 ray = normalize(sight);
        float elevation = max(ray.y, 0.0);
        float towardsSun = max(dot(ray, sunDirection), 0.0);
        vec3 color = mix(horizon, vec3(.061,.22,.43), pow(elevation,.57));
        color += vec3(.28,.15,.065) * pow(towardsSun,5.0) * (1.0 - .55 * elevation);
        color += vec3(1.0,.81,.48) * (pow(towardsSun,48.0)*.26 + smoothstep(.9992,.99966,towardsSun)*1.9);

        // Project the low banks and the finer streaks onto two wind-shifted layers.
        vec2 bank = ray.xz / (.14 + elevation) * vec2(5.3,3.6) + time * vec2(.004,-.003);
        float base = noise(bank);
        float billows = noise(bank * 2.12 + vec2(7.9,15.1));
        float weather = .56 * base + .31 * billows + .13 * noise(bank * 4.33 + 1.7);
        float lightEdge = base - noise(bank + sunDirection.xz * .29);
        float cover = smoothstep(.48,.64,weather) * smoothstep(.012,.18,elevation);
        vec2 fine = ray.xz / (.24 + elevation) * vec2(3.6,13.5) - time * vec2(.002,.001);
        float cirrus = smoothstep(.61,.86,noise(fine) * .66 + noise(fine * 2.1) * .34);
        cirrus *= smoothstep(.14,.38,elevation);
        vec3 bankColor = mix(vec3(.36,.44,.57),vec3(.95,.89,.77), smoothstep(-.14,.23,lightEdge+.13));
        bankColor += vec3(.19,.105,.025) * pow(towardsSun,5.0);
        color = mix(color,vec3(.76,.81,.89),cirrus*.44);
        color = mix(color,bankColor,cover*.89);

        vec3 moonAxis = normalize(vec3(-.54,.48,.69));
        float moonward = max(dot(ray,moonAxis),0.0);
        vec3 dusk = mix(horizon,vec3(.012,.024,.064),pow(elevation,.56));
        dusk += vec3(.37,.50,.77) * (pow(moonward,61.0)*.17 + smoothstep(.9992,.99961,moonward)*1.21);
        vec2 stars = ray.xz / (.18 + elevation) * 248.0;
        float seed = hash(floor(stars));
        float star = smoothstep(.991,.999,seed) * (1.0 - smoothstep(.02,.23,length(fract(stars)-.5)));
        dusk += vec3(.65,.74,.89) * star * smoothstep(.14,.42,elevation) * (1.0-cover);
        dusk = mix(dusk,mix(vec3(.028,.041,.075),vec3(.095,.13,.21),pow(moonward,8.0)),cover*.74);
        gl_FragColor = vec4(mix(color,dusk,night),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3550, 28, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  return sky;
}

function shoreDepth(land) {
  const tiles = 7;
  const { tileSize, tilesPerSide, waterLevel } = land;
  const stride = tilesPerSide * tiles + 1;
  const pixels = new Uint8Array(stride * stride);
  const texture = new THREE.DataTexture(pixels, stride, stride, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  const origin = new THREE.Vector2();
  let lastCol, lastRow;
  function update(player) {
    const col = Math.floor(player.x / tileSize) - 3, row = Math.floor(player.y / tileSize) - 3;
    if (col === lastCol && row === lastRow) return;
    lastCol = col;
    lastRow = row;
    origin.set(col * tileSize, row * tileSize);
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const heights = land.tileHeights(col + x, row + y);
        for (let j = 0; j <= tilesPerSide; j++) {
          const target = (y * tilesPerSide + j) * stride + x * tilesPerSide;
          const source = j * (tilesPerSide + 1);
          for (let i = 0; i <= tilesPerSide; i++) {
            pixels[target + i] = Math.round(THREE.MathUtils.clamp(waterLevel - heights[source + i] + 20,0,255));
          }
        }
      }
    }
    texture.needsUpdate = true;
  }
  return { texture, origin, size: tileSize * tiles, stride, update };
}

export function addWater(scene, land, sunDirection, time, underwater, night) {
  const shore = shoreDepth(land);
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    time, underwater, night, sunDirection: { value: sunDirection },
    depthMap: { value: shore.texture }, depthOrigin: { value: shore.origin },
    depthSpan: { value: shore.size }, depthTexels: { value: shore.stride },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 pointOnWater;
      void main() {
        pointOnWater = (modelMatrix * vec4(position,1.0)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D depthMap;
      uniform vec2 depthOrigin;
      uniform float depthSpan, depthTexels, time, underwater, night;
      uniform vec3 sunDirection;
      varying vec3 pointOnWater;
      ${cloudNoise}
      void main() {
        vec2 p = pointOnWater.xz;
        vec2 uv = (p-depthOrigin)/depthSpan;
        vec2 edge = min(uv,1.0-uv);
        float local = smoothstep(0.0,.065,min(edge.x,edge.y));
        float depth = texture2D(depthMap,(uv*(depthTexels-1.0)+.5)/depthTexels).r*255.0-20.0;
        depth = max(0.0,mix(155.0,depth,local));
        vec3 eye = cameraPosition - pointOnWater;
        float distanceToWater = length(eye);
        vec3 view = normalize(eye);
        float distanceFade = 1.0 - smoothstep(720.0,2900.0,distanceToWater);
        vec2 flow = vec2(noise(p*.0046),noise(p*.0061 + vec2(31.9,56.3)));
        float swell = dot(p,vec2(.011,.017)) - time*1.01 + 5.2*flow.x;
        float chop = dot(p,vec2(-.043,.055)) - time*1.52 + .76*sin(swell*.46) + 4.7*flow.y;
        float crossing = dot(p,vec2(.077,.029)) - time*1.82 + 4.2*flow.x;
        vec2 slope = cos(swell)*vec2(.029,.045) + cos(chop)*vec2(-.032,.038);
        slope += vec2(.036,.021)*cos(crossing)*distanceFade;
        slope += vec2(-.026,.021)*cos(swell+chop*.67);
        slope *= .32+.68*distanceFade;
        vec3 normal = normalize(vec3(slope.x,1.0,slope.y));
        float grazing = pow(1.0-max(dot(normal,view),0.0),4.0);
        vec3 reflected = reflect(-view,normal);
        vec3 light = normalize(mix(sunDirection,vec3(-.54,.48,.69),night));
        float specular = pow(max(0.0,dot(reflected,light)),74.0);
        float glow = pow(max(0.0,dot(reflected,light)),12.0);
        vec3 reflectedSky = mix(fogColor*1.16,vec3(.14,.38,.52),smoothstep(0.0,.75,reflected.y));
        reflectedSky *= mix(1.0,.48,night);

        float shelf = exp2(-depth*.039);
        vec3 surface = mix(vec3(.024,.124,.192),vec3(.062,.31,.295),shelf);
        surface *= (1.0 - .69*night) * (1.0 + .085*sin(swell) + .058*sin(chop));
        surface = mix(surface, reflectedSky, .13 + .68*grazing);
        surface += (specular*.67 + glow*.077) * mix(vec3(1.0,.77,.46),vec3(.46,.66,.95),night);

        // Foam follows the seabed contours and breaks up with the two wave directions.
        float surge = .5 + .5*sin(time*1.24 - depth*.50 + swell*.46);
        float broken = smoothstep(-.42,.84,sin(chop*.80) + .51*sin(crossing*1.31));
        float foam = (1.0-smoothstep(2.0,15.0,depth)) * (surge*.64+.36) * broken * local;
        float ripple = pow(.5+.5*sin(chop),12.0) * (.26+.74*shelf);
        surface += vec3(.056,.082,.074) * ripple * distanceFade * (1.0-.73*night);
        surface = mix(surface,mix(vec3(.76,.85,.78),vec3(.23,.38,.50),night),foam*.82);
        float opacity = clamp(.35 + .35*(1.0-shelf) + .25*grazing + .25*foam,0.0,.97);

        float underside = pow(.5+.5*sin(chop + sin(crossing)*.7),8.0);
        vec3 below = mix(vec3(.051,.19,.27),vec3(.18,.43,.42),underside * .74 + shelf*.21);
        below *= 1.0 - .50*night;
        gl_FragColor = vec4(mix(surface,below,underwater),mix(opacity,.47+.15*underside,underwater));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  const geometry = new THREE.PlaneGeometry(land.bounds.width + 10400, land.bounds.height + 10400).rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = land.waterLevel;
  scene.add(mesh);
  return { mesh, update: shore.update };
}
