/* A headland in the Bosphorus: open water, low unbuilt hills and one ferry.
   Everything is fixed in world space and drawn on its own light canvas behind
   the tower, so the ferry can move without redrawing the tower model. */
(() => {
  'use strict';
  window.createGalataCity = function ({ container, rendererCanvas }) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.autoClear = false;
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    Object.assign(rendererCanvas.style, { position: 'relative' });
    container.insertBefore(canvas, rendererCanvas);

    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function rng(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }

    const paving = document.createElement('canvas');
    paving.width = paving.height = 1024;
    const p = paving.getContext('2d'), random = rng(74);
    p.fillStyle = '#807e78';
    p.fillRect(0, 0, 1024, 1024);
    for (let row = 0; row < 32; row++) {
      for (let col = -1; col < 16; col++) {
        const x = 64 * col + (row % 2) * 32;
        const y = row * 32;
        const v = Math.round(175 + random() * 23);
        p.fillStyle = 'rgb(' + (v + 5) + ',' + (v + 2) + ',' + (v - 6) + ')';
        p.fillRect(x + .7, y + .6, 62.6, 30.8);
        p.fillStyle = 'rgba(255,255,245,.25)';
        p.fillRect(x + 1, y + 1, 62, 1);
      }
    }
    const stone = new T.CanvasTexture(paving);
    stone.wrapS = stone.wrapT = T.RepeatWrapping;
    stone.anisotropy = 4;

    // Day, dusk and night values for each part of the view.
    const palette = {
      skyTop: [[163,184,191],[153,143,144],[28,35,42]],
      skyLow: [[220,219,204],[222,182,148],[58,62,64]],
      cloud: [[242,236,221],[240,205,174],[74,79,82]],
      hillNear: [[151,166,150],[140,125,109],[37,45,47]],
      hillMid: [[167,181,171],[160,138,122],[43,51,55]],
      hillFar: [[185,196,190],[184,158,142],[51,59,64]],
      waterNear: [[136,168,168],[136,131,122],[31,45,52]],
      waterFar: [[178,198,192],[190,166,142],[54,67,72]],
      shallow: [[170,193,181],[168,151,129],[45,61,65]],
      glint: [[222,228,212],[232,202,168],[94,108,110]],
      grass: [[146,153,122],[128,112,88],[33,39,36]]
    };
    const uniforms = {
      stone: { value: stone },
      sunlight: { value: new T.Vector3(0, 1, 0) },
      tint: { value: new T.Vector3() },
      eye: { value: new T.Vector3() },
      right: { value: new T.Vector3() },
      up: { value: new T.Vector3() },
      ahead: { value: new T.Vector3() },
      time: { value: 0 },
      boat: { value: new T.Vector4() },
      wake: { value: 0 }
    };
    for (const name in palette) uniforms[name] = { value: new T.Vector3() };

    const view = new T.Mesh(new T.PlaneBufferGeometry(2, 2), new T.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false,
      vertexShader: `
        uniform vec3 right, up, ahead;
        varying vec3 ray;
        void main() {
          ray = ahead + right * position.x + up * position.y;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        precision highp float;
        uniform sampler2D stone;
        uniform vec3 sunlight, tint, eye;
        uniform vec3 ${Object.keys(palette).join(', ')};
        uniform vec4 boat;
        uniform float time, wake;
        varying vec3 ray;
        const float INLAND = .94, OPEN = 5.25;
        const vec3 BANKS = vec3(430., 640., 980.);

        float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
        float noise(vec2 v) {
          vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y);
        }
        float turn(float a, float b) { return abs(mod(a - b + 3.14159265, 6.2831853) - 3.14159265); }
        // Whole-number frequencies close the ridges into a seamless circle.
        // The hills part in one direction, where the strait meets open sea.
        vec3 ridges(float a) {
          float gap = turn(a, OPEN);
          vec3 h = vec3(
            25. + 9. * sin(3. * a + 1.) + 5. * sin(7. * a + 2.) + 2. * sin(17. * a) + .7 * sin(43. * a),
            50. + 13. * sin(2. * a + .5) + 7. * sin(5. * a + 2.2) + 3. * sin(13. * a) + 1. * sin(37. * a + 1.),
            82. + 18. * sin(2. * a + 3.) + 9. * sin(5. * a) + 5. * sin(11. * a + 1.) + 1.5 * sin(31. * a));
          return h * vec3(smoothstep(.30, .85, gap), smoothstep(.20, .75, gap), smoothstep(.12, .70, gap));
        }
        // Negative on land. A rounded headland joined to a widening mainland.
        float coast(vec2 v) {
          float a = atan(v.x, v.y);
          float head = length(v) - (43. + 5. * sin(2. * a + .6) + 3. * sin(3. * a + 2.) + 1.2 * sin(7. * a));
          vec2 axis = vec2(sin(INLAND), cos(INLAND));
          float along = dot(v, axis), side = v.x * axis.y - v.y * axis.x;
          float edge = 25. + .5 * max(0., along) + 5. * sin(along * .045) + 2. * sin(along * .13);
          float neck = max(abs(side) - edge, -along);
          float k = clamp(.5 + .5 * (neck - head) / 14., 0., 1.);
          return mix(neck, head, k) - 14. * k * (1. - k);
        }
        vec3 skyColor(vec3 d) {
          float h = max(0., d.y);
          vec3 c = mix(skyLow, skyTop, smoothstep(.01, .24, h));
          float a = atan(d.x, d.z);
          vec2 q = vec2(cos(a), sin(a)) * 2.2;
          float strands = noise(vec2(q.x * 2. + 9., h * 46.)) * noise(vec2(q.y * 2. + 4., h * 31. + 7.))
            + .3 * noise(vec2((q.x + q.y) * 5., h * 90.)) - .15;
          return mix(c, cloud, .6 * smoothstep(.18, .62, strands) * smoothstep(.01, .10, h));
        }
        vec3 waterColor(vec2 v, float away, float offshore) {
          vec3 c = mix(waterNear, waterFar, smoothstep(60., 620., away));
          c = mix(c, shallow, .75 * (1. - smoothstep(0., 13., offshore)));
          float fine = 1. - smoothstep(90., 330., away), broad = 1. - smoothstep(250., 900., away);
          float swell = noise(v * vec2(.05, .07) + time * .025) - .5;
          // Short, thin crests lie across the breeze and fade before they can shimmer.
          vec2 breeze = vec2(v.x * .8 + v.y * .6, v.y * .8 - v.x * .6);
          float ripple = noise(breeze * vec2(.34, 1.3) + vec2(time * .05, time * .22))
            * noise(breeze * vec2(.13, .8) - vec2(time * .04, time * .12) + 17.);
          c *= 1. + .07 * swell * broad;
          c = mix(c, glint, .15 * smoothstep(.28, .80, ripple) * fine);
          float wash = offshore + 1.1 * noise(v * .3) + .7 * sin(time * .35);
          c = mix(c, glint, .7 * (1. - smoothstep(.5, 1.7, abs(wash - 1.4))));
          vec2 astern = v - boat.xy;
          float behind = -dot(astern, boat.zw), across = abs(astern.x * boat.w - astern.y * boat.z);
          float arms = 1. - smoothstep(.5, 1.5, abs(across - 1.8 - behind * .13));
          float churn = 1. - smoothstep(.6, 2.4, across);
          float trail = smoothstep(4., 12., behind) * (1. - smoothstep(25., 85., behind));
          return mix(c, glint, wake * trail * max(arms * .8, churn * .45));
        }
        vec3 landColor(vec2 v, float offshore) {
          float radius = length(v);
          vec3 slabs = texture2D(stone, v / 15.).rgb;
          vec3 c = tint * mix(slabs * 1.36, vec3(1.), smoothstep(10., 85., radius) * .90);
          float patches = noise(v * .06) * .6 + noise(v * .21) * .4;
          vec3 meadow = grass * (.92 + .16 * patches);
          c = mix(c, meadow, smoothstep(40., 74., radius + 22. * (patches - .5)) * smoothstep(3., 11., -offshore));
          c *= 1. - .16 * (1. - smoothstep(0., 2.2, -offshore));
          return c;
        }
        float towerShade(vec2 v) {
          float along = dot(v, -sunlight.xz / max(.001, length(sunlight.xz)));
          float crossway = sqrt(max(0., dot(v, v) - along * along));
          float penumbra = .25 + .07 * max(0., along);
          return (1. - smoothstep(8.2 - penumbra, 8.2 + penumbra, crossway))
            * smoothstep(0., 1., along) * (1. - smoothstep(12., 60., along)) * smoothstep(.01, .21, sunlight.y);
        }
        void main() {
          vec3 d = normalize(ray);
          float toGround = d.y < -.00001 ? -eye.y / d.y : 1e7;
          vec2 v = eye.xz + d.xz * min(toGround, 60000.);
          vec3 color = skyColor(d);
          bool hit = false;
          float qa = max(1e-6, dot(d.xz, d.xz)), qb = dot(eye.xz, d.xz), qc = dot(eye.xz, eye.xz);
          for (int i = 0; i < 3; i++) {
            float bank = i == 0 ? BANKS.x : i == 1 ? BANKS.y : BANKS.z;
            float root = qb * qb - qa * (qc - bank * bank);
            if (hit || root < 0.) continue;
            float t = (-qb + sqrt(root)) / qa;
            if (t < 0. || t > toGround) continue;
            vec3 at = eye + d * t;
            vec3 tops = ridges(atan(at.x, at.z));
            float top = i == 0 ? tops.x : i == 1 ? tops.y : tops.z;
            if (top < .5 || at.y > top) continue;
            vec3 tone = i == 0 ? hillNear : i == 1 ? hillMid : hillFar;
            // Haze gathers at the foot of each ridge.
            color = mix(tone, waterFar, .45 * (1. - smoothstep(0., top * .8, at.y)));
            hit = true;
          }
          if (!hit && toGround < 1e6) {
            float radius = length(v), away = length(vec3(v.x, 0., v.y) - eye);
            float offshore = coast(v);
            float blur = clamp(away * .004, .25, 2.5);
            vec3 sea = waterColor(v, away, offshore), land = landColor(v, offshore);
            color = mix(land, sea, smoothstep(-blur, blur, offshore));
            color *= 1. - mix(.26, .10, smoothstep(-blur, blur, offshore)) * towerShade(v);
            color *= .52 + .48 * smoothstep(8.1, 11.9, radius);
            color = mix(color, mix(waterFar, hillNear, step(offshore, 0.)), .6 * smoothstep(170., 430., radius));
            color = mix(color, skyLow, smoothstep(900., 9000., away));
            if (radius > BANKS.x) {
              vec3 tops = ridges(atan(v.x, v.y));
              // Land past the last ridge dissolves into the sky instead of ending in a band.
              vec3 inland = mix(mix(hillNear, hillMid, .5), hillFar, smoothstep(BANKS.x, BANKS.z, radius));
              inland = mix(inland, skyLow, smoothstep(BANKS.z, 2600., radius));
              color = mix(color, inland, smoothstep(10., 20., min(tops.x, tops.y)));
            }
          }
          color += (hash(gl_FragCoord.xy * .013) - .5) * .008;
          gl_FragColor = vec4(color, 1.);
        }`
    }));
    view.frustumCulled = false;
    view.renderOrder = -1;
    const scene = new T.Scene();
    scene.add(view);

    // A double-ended ferry, so it can return along the same route.
    const ferry = new T.Group();
    const paints = {};
    function paint(name, day, dusk, night) {
      palette['ferry-' + name] = [day, dusk, night];
      return paints['ferry-' + name] = new T.MeshBasicMaterial();
    }
    const hullPaint = paint('hull', [70,91,93], [86,78,69], [30,40,45]);
    const deckPaint = paint('deck', [238,234,217], [231,204,170], [96,106,106]);
    const roofPaint = paint('roof', [214,212,197], [205,180,151], [76,86,88]);
    const glassPaint = paint('glass', [95,117,119], [214,164,104], [240,196,126]);
    const funnelPaint = paint('funnel', [146,103,78], [130,88,66], [58,50,47]);
    const hullShape = new T.Shape();
    hullShape.moveTo(-13, 0);
    hullShape.quadraticCurveTo(-9, 3, -5, 3); hullShape.lineTo(5, 3); hullShape.quadraticCurveTo(9, 3, 13, 0);
    hullShape.quadraticCurveTo(9, -3, 5, -3); hullShape.lineTo(-5, -3); hullShape.quadraticCurveTo(-9, -3, -13, 0);
    const hull = new T.Mesh(new T.ExtrudeBufferGeometry(hullShape, { depth: 2, bevelEnabled: false, curveSegments: 8 }), hullPaint);
    hull.rotation.x = -Math.PI / 2;
    ferry.add(hull);
    function block(material, w, h, d, y) {
      const mesh = new T.Mesh(new T.BoxBufferGeometry(w, h, d), material);
      mesh.position.y = y + h / 2;
      ferry.add(mesh);
    }
    block(deckPaint, 17, 1.9, 5, 2); block(glassPaint, 15.4, .8, 5.1, 2.6); block(roofPaint, 18, .25, 5.4, 3.9);
    block(deckPaint, 12, 1.6, 4, 4.15); block(glassPaint, 10.6, .7, 4.1, 4.6); block(roofPaint, 12.8, .22, 4.4, 5.75);
    block(funnelPaint, 1.8, 2.4, 1.5, 5.95);
    ferry.scale.setScalar(.82);
    scene.add(ferry);

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Radians from +z towards +x; both ends stay clear of the mainland.
    const ROUTE = { middle: .94 + Math.PI, reach: 1.85, radius: 235, period: 360, start: -.12 };
    function placeFerry(seconds) {
      const phase = 2 * Math.PI * seconds / ROUTE.period + ROUTE.start;
      const angle = ROUTE.middle + ROUTE.reach * Math.sin(phase), speed = Math.cos(phase);
      const way = speed < 0 ? -1 : 1;
      const x = Math.sin(angle) * ROUTE.radius, z = Math.cos(angle) * ROUTE.radius;
      const dx = Math.cos(angle) * way, dz = -Math.sin(angle) * way;
      ferry.position.set(x, -.3, z);
      ferry.rotation.y = Math.atan2(-dz, dx);
      uniforms.boat.value.set(x, z, dx, dz);
      uniforms.wake.value = smooth(.05, .5, Math.abs(speed));
    }

    function setLight(sun) {
      uniforms.sunlight.value.copy(sun);
      const d = smooth(-.12, .30, sun.y), n = 1 - smooth(-.32, .02, sun.y);
      const total = Math.max(1, d + n), day = d / total, night = n / total, dusk = Math.max(0, 1 - day - night);
      uniforms.tint.value.set(.68*day+.52*dusk+.15*night, .65*day+.45*dusk+.15*night, .59*day+.39*dusk+.16*night);
      for (const name in palette) {
        const [a, b, c] = palette[name];
        const [r, g, l] = a.map((v, i) => (v * day + b[i] * dusk + c[i] * night) / 255);
        if (paints[name]) paints[name].color.setRGB(r, g, l);
        else uniforms[name].value.set(r, g, l);
      }
    }

    let camera = null, shown = false, frame = null, size = '', elapsed = 0, last = 0;
    function draw() {
      uniforms.time.value = elapsed;
      placeFerry(elapsed);
      renderer.clear();
      renderer.render(scene, camera);
    }
    function tick(now) {
      frame = null;
      if (!shown || motion.matches) return;
      frame = requestAnimationFrame(tick);
      if (now - last < 32) return;
      // A hidden tab resumes where it stopped instead of jumping ahead.
      elapsed += Math.min(.1, (now - last) / 1000);
      last = now;
      draw();
    }
    function play() {
      if (frame === null && shown && !motion.matches) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }
    motion.addEventListener?.('change', play);

    function update(nextCamera, { width, height, visible }) {
      canvas.hidden = !visible;
      shown = visible;
      if (!visible) return;
      camera = nextCamera;
      const key = width + ':' + height;
      if (key !== size) { size = key; renderer.setSize(width, height, false); }
      camera.updateMatrixWorld(true);
      const tall = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
      uniforms.right.value.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(tall * camera.aspect);
      uniforms.up.value.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(tall);
      uniforms.ahead.value.setFromMatrixColumn(camera.matrixWorld, 2).negate();
      draw();
      play();
    }
    return { setLight, update };
  };
})();
