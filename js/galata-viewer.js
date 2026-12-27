(() => {
  'use strict';

  function sunDirection(minutes, { year, month, day, utcOffsetMinutes }) {
    const radians = Math.PI / 180;
    const latitude = 41.0256 * radians;
    const longitude = 28.9742;
    const yearStart = Date.UTC(year, 0, 1);
    const dayIndex = (Date.UTC(year, month - 1, day) - yearStart) / 86400000;
    const yearDays = (Date.UTC(year + 1, 0, 1) - yearStart) / 86400000;
    // NOAA fractional-year model for declination and the equation of time.
    const season = 2 * Math.PI / yearDays * (dayIndex + (minutes - 720) / 1440);
    const c = Math.cos(season), s = Math.sin(season);
    const c2 = Math.cos(2 * season), s2 = Math.sin(2 * season);
    const equationOfTime = 229.18 * (.000075 + .001868 * c - .032077 * s - .014615 * c2 - .040849 * s2);
    const declination = .006918 - .399912 * c + .070257 * s - .006758 * c2 + .000907 * s2
      - .002697 * Math.cos(3 * season) + .00148 * Math.sin(3 * season);
    const hourAngle = ((minutes + equationOfTime + 4 * longitude - utcOffsetMinutes) / 4 - 180) * radians;
    const cosDeclination = Math.cos(declination);
    const sinDeclination = Math.sin(declination);
    const meridian = cosDeclination * Math.cos(hourAngle);
    // The documented south entrance faces +Z; model +X is west.
    return {
      x: cosDeclination * Math.sin(hourAngle),
      y: Math.sin(latitude) * sinDeclination + Math.cos(latitude) * meridian,
      z: Math.sin(latitude) * meridian - Math.cos(latitude) * sinDeclination
    };
  }

  // Analytic fixture fields keep the small preview to one shadowed light. The
  // irradiance uses the mapped surface normal, so mortar and seams catch light.
  function architecturalLighting(group) {
    const night = { value: 0 };
    const skyFill = { value: 0 };
    const skyDirection = { value: new THREE.Vector3(0, 1, 0) };
    const materials = new Set();
    group.traverse(object => {
      if (!object.isMesh || /galleryPane|galleryGlass/.test(object.name)) return;
      const candidates = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of candidates) {
        if (!material.isMeshStandardMaterial || material.transparent || materials.has(material) ||
          /galleryPane|galleryGlass/.test(material.name)) continue;
        materials.add(material);
        const compile = material.onBeforeCompile;
        const programKey = material.customProgramCacheKey.bind(material);
        const previousKey = programKey();
        material.onBeforeCompile = function (shader, renderer) {
          compile.call(this, shader, renderer);
          shader.uniforms.galataNight = night;
          if (material.name === 'stone') {
            shader.uniforms.galataSkyFill = skyFill;
            shader.uniforms.galataSkyDirection = skyDirection;
            shader.fragmentShader = 'uniform float galataSkyFill;\nuniform vec3 galataSkyDirection;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', `
              #include <lights_fragment_begin>
              #if defined(RE_IndirectDiffuse) && NUM_HEMI_LIGHTS > 0
                // Broad sky irradiance follows the mapped normal, including the
                // surface hook's micro relief. It never depends on colour or AO.
                vec3 galataSkyView = transformDirection(galataSkyDirection, viewMatrix);
                float galataSkyWeight = 0.5 + 0.5 * dot(geometry.normal, galataSkyView);
                irradiance += hemisphereLights[0].skyColor * galataSkyWeight * galataSkyFill
                  #ifndef PHYSICALLY_CORRECT_LIGHTS
                    * PI
                  #endif
                  ;
              #endif
            `);
          }
          shader.vertexShader = 'varying vec3 galataPosition;\n' + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
            #include <project_vertex>
            vec4 galataLocal = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              galataLocal = instanceMatrix * galataLocal;
            #endif
            galataPosition = (modelMatrix * galataLocal).xyz;
          `);
          shader.fragmentShader = `
            uniform float galataNight;
            varying vec3 galataPosition;
            // Two adjacent fixtures overlap without a continuous glowing ring.
            // Units follow the model; a finite source radius softens near-field falloff.
            float galataFixture(vec3 point, vec3 surfaceNormal, float angle,
              float radius, float height, float aimRadius, float aimHeight, float reach) {
              vec3 radial = vec3(sin(angle), 0.0, cos(angle));
              vec3 source = radial * radius + vec3(0.0, height, 0.0);
              vec3 toLight = source - point;
              float distanceSquared = dot(toLight, toLight);
              vec3 lightDirection = toLight * inversesqrt(max(distanceSquared, 0.01));
              vec3 beamDirection = normalize(radial * (aimRadius - radius) + vec3(0.0, aimHeight - height, 0.0));
              // Only the six low fixtures have a larger diffuser. Upper lamps
              // retain their existing cone and finite-source falloff.
              float lowFixture = 1.0 - step(1.0, height);
              float beam = smoothstep(mix(0.60, 0.54, lowFixture),
                0.96, dot(-lightDirection, beamDirection));
              float rangeFade = 1.0 - smoothstep(reach * 0.72, reach, sqrt(distanceSquared));
              return max(dot(surfaceNormal, lightDirection), 0.0) * beam * rangeFade /
                (distanceSquared + mix(2.25, 12.0, lowFixture));
            }
            float galataFixtureRing(vec3 point, vec3 surfaceNormal, float count, float offset,
              float radius, float height, float aimRadius, float aimHeight, float reach) {
              float spacing = 6.28318530718 / count;
              float angle = 0.0;
              if (dot(point.xz, point.xz) > 0.0001) angle = atan(point.x, point.z);
              float first = floor((angle - offset) / spacing) * spacing + offset;
              return galataFixture(point, surfaceNormal, first, radius, height, aimRadius, aimHeight, reach) +
                galataFixture(point, surfaceNormal, first + spacing, radius, height, aimRadius, aimHeight, reach);
            }
          ` + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `
            #include <aomap_fragment>
            if (galataNight > 0.001) {
              float galataY = galataPosition.y;
              // The PBR normal already includes the material's normal map.
              vec3 galataNormal = inverseTransformDirection(normal, viewMatrix);
              // These are light footprints only. Occlusion comes from the model's
              // geometry and existing shadow map, never a radius/height AO mask.
              float galataIrradiance = 0.0;
              if (galataY < 33.0) {
                galataIrradiance += galataFixtureRing(galataPosition, galataNormal,
                  6.0, 0.0, 11.3, 0.8, 8.25, 13.0, 36.0) * 210.0 *
                  (1.0 - smoothstep(30.5, 33.0, galataY));
              }
              if (galataY > 32.3 && galataY < 40.0) {
                // Gallery openings sit at integer bays; uplights face the piers between them.
                galataIrradiance += galataFixtureRing(galataPosition, galataNormal,
                  14.0, 0.22439947526, 9.25, 32.5, 8.2, 36.5, 9.0) * 34.0 *
                  smoothstep(32.3, 33.0, galataY) * (1.0 - smoothstep(39.0, 40.0, galataY));
              }
              if (galataY > 40.15 && galataY < 45.25) {
                // A softer balcony-level wash reaches the upper room's stonework.
                galataIrradiance += galataFixtureRing(galataPosition, galataNormal,
                  14.0, 0.0, 9.0, 39.9, 7.2, 42.5, 8.0) * 9.0 *
                  smoothstep(40.15, 40.55, galataY) * (1.0 - smoothstep(44.8, 45.25, galataY));
              }
              if (galataY > 44.8) {
                galataIrradiance += galataFixtureRing(galataPosition, galataNormal,
                  4.0, 0.0, 9.5, 44.5, 4.7, 52.0, 24.0) * 90.0 *
                  smoothstep(44.8, 45.6, galataY);
              }
              // Diffuse Lambert response preserves stone colour and metal roughness;
              // no emissive paint or artificial specular lift is added to the facade.
              reflectedLight.directDiffuse += material.diffuseColor * 0.31830988618 *
                vec3(1.0, 0.80, 0.58) * galataIrradiance * galataNight;
            }
          `);
        };
        material.customProgramCacheKey = () => previousKey + ':galata-uplight-v3-sky:' + (material.name === 'stone' ? 'stone' : 'standard');
        material.needsUpdate = true;
      }
    });
    return { night, skyFill, skyDirection };
  }

  // The isolated White Nights scene gives each gallery opening its own lamp.
  // Main-page panes retain their original shared materials and daily schedules.
  function separateNightPanes(model) {
    const bays = model.readingWindows;
    const sourcePanes = bays.map(bay => bay.pane);
    const lampTexture = sourcePanes.find(material => material.emissiveMap)?.emissiveMap;
    const panes = sourcePanes.map(material => {
      const pane = material.clone();
      pane.emissive.setHex(0xffb763).convertSRGBToLinear();
      pane.emissiveMap = lampTexture || null;
      pane.emissiveIntensity = 1.7;
      return pane;
    });
    model.group.traverse(mesh => {
      if (!mesh.isMesh || !/^galleryGlass/.test(mesh.name)) return;
      const candidates = sourcePanes.map((pane, index) => pane === mesh.material ? index : -1).filter(index => index >= 0);
      if (!candidates.length) return;
      const geometry = mesh.geometry;
      const positions = geometry.attributes.position;
      geometry.clearGroups();
      let groupStart = 0, previous = -1;
      for (let vertex = 0; vertex < positions.count; vertex += 3) {
        const angle = Math.atan2(positions.getX(vertex) + positions.getX(vertex + 1) + positions.getX(vertex + 2),
          positions.getZ(vertex) + positions.getZ(vertex + 1) + positions.getZ(vertex + 2));
        const selected = candidates.reduce((best, index) => {
          const gap = Math.abs(Math.atan2(Math.sin(angle - bays[index].angle), Math.cos(angle - bays[index].angle)));
          const bestGap = Math.abs(Math.atan2(Math.sin(angle - bays[best].angle), Math.cos(angle - bays[best].angle)));
          return gap < bestGap ? index : best;
        }, candidates[0]);
        if (selected !== previous) {
          if (previous >= 0) geometry.addGroup(groupStart, vertex - groupStart, previous);
          groupStart = vertex;
          previous = selected;
        }
      }
      if (previous >= 0) geometry.addGroup(groupStart, positions.count - groupStart, previous);
      mesh.material = panes;
    });
    bays.forEach((bay, index) => { bay.pane = panes[index]; });
    return panes;
  }

  const edge = document.documentElement.classList.contains('edge');
  const compact = edge || Math.min(window.innerWidth, window.innerHeight) < 600;
  const nastenka = edge && new URLSearchParams(location.search).has('nastenka');
  const container = document.getElementById('scene');
  const error = document.getElementById('error');
  const buttons = document.querySelectorAll('[data-roof]');
  const period = document.querySelector('.period');
  const timeSlider = document.getElementById('scene-time');
  const timeDisplay = document.getElementById('time-display');
  const liveTime = document.getElementById('live-time');
  const exhibitInfo = document.getElementById('exhibit-info');
  const exhibitBack = document.getElementById('exhibit-back');
  const main = document.querySelector('main');
  const sceneTitle = document.getElementById('scene-title');
  const sceneCaption = document.getElementById('scene-caption');
  let renderer;
  const noPerches = Object.freeze([]);
  const emptyPerches = () => noPerches;
  window.galataPerches = { getVisible: emptyPerches, getStory: () => ({ roofMode: 'roof', missingFinial: null }), fadeWindow: () => false };

  try {
    if (!window.THREE || typeof window.createGalataModel !== 'function') throw new Error('Model unavailable');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);

    const canvas = renderer.domElement;
    canvas.tabIndex = nastenka ? -1 : 0;
    if (nastenka) { canvas.style.pointerEvents = 'none'; canvas.setAttribute('aria-hidden', 'true'); }
    if (edge) {
      canvas.setAttribute('role', 'slider');
      canvas.setAttribute('aria-label', 'Galata Kulesi dönüş açısı');
      canvas.setAttribute('aria-valuemin', '0');
      canvas.setAttribute('aria-valuemax', '359');
      canvas.setAttribute('aria-valuenow', '0');
      canvas.setAttribute('aria-valuetext', '0°');
    } else {
      canvas.setAttribute('aria-label', 'Galata Kulesi üç boyutlu görünümü. Yön tuşlarıyla döndürün, artı ve eksiyle yakınlaştırın, Shift ve yön tuşlarıyla taşıyın.');
      canvas.setAttribute('role', 'img');
    }

    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = nastenka ? new THREE.Fog(0x101113, 140, 320)
      : edge ? new THREE.Fog(0xe9e6df, 130, 320) : new THREE.Fog(0xe9e6dd, 410, 950);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, edge ? 500 : 1800);
    const target = new THREE.Vector3(0, edge ? 31 : 28, 0);
    const model = window.createGalataModel(() => render(), compact);
    const nightPanes = nastenka ? separateNightPanes(model) : null;
    const towerBird = edge ? null : window.createGalataBird?.(model, render);
    const windows = window.createGalataWindows(model, edge, render);
    const uplighting = architecturalLighting(model.group);
    const istanbulCalendar = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul', hourCycle: 'h23', year: 'numeric', month: 'numeric',
      day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    let followClock = !nastenka;
    function istanbulClock(now = new Date()) {
      const { year, month, day, hour, minute } = Object.fromEntries(istanbulCalendar.formatToParts(now)
        .filter(part => part.type !== 'literal').map(part => [part.type, Number(part.value)]));
      const utcOffsetMinutes = (Date.UTC(year, month - 1, day, hour, minute) / 60000) - Math.floor(now.getTime() / 60000);
      return { year, month, day, utcOffsetMinutes, minutes: hour * 60 + minute };
    }
    function setSceneTime(minutes, clock = istanbulClock()) {
      const hoursText = String(Math.floor(minutes / 60)).padStart(2, '0');
      const minutesText = String(minutes % 60).padStart(2, '0');
      const time = hoursText + ':' + minutesText;
      timeSlider.value = minutes;
      timeSlider.setAttribute('aria-valuetext', time);
      timeDisplay.value = time;
      model.setWindowLights(minutes / 60);
      model.updateWindowFades(performance.now());
      const sun = sunDirection(minutes, clock);
      const daylight = THREE.MathUtils.smoothstep(sun.y, -.07, .26);
      const shadow = THREE.MathUtils.smoothstep(sun.y, 0, .16);
      if (!edge) {
        const dusk = cutaway ? 0 : 1 - THREE.MathUtils.smoothstep(sun.y, -.105, .055);
        main.style.setProperty('--dusk', dusk);
        main.classList.toggle('is-dusk', dusk > .55);
      }
      uplighting.night.value = 1 - THREE.MathUtils.smoothstep(sun.y, -.08, .035);
      uplighting.skyFill.value = cutaway || nastenka ? 0 :
        .55 * THREE.MathUtils.smoothstep(sun.y, -.16, -.08);
      uplighting.skyDirection.value.set(-sun.x * .65, 1, -sun.z * .65).normalize();
      windows.setLight(minutes / 60, sun);
      sky.intensity = THREE.MathUtils.lerp(.13, .53, daylight);
      sky.color.setHex(0xaab8cc).lerp(new THREE.Color(0xdce7ee), daylight);
      sky.groundColor.setHex(0x777064);
      light.intensity = 1.20 * shadow;
      light.color.setHex(0xfff2dc).lerp(new THREE.Color(0xffd19b), 1 - THREE.MathUtils.smoothstep(sun.y, .02, .32));
      light.position.set(sun.x * 145, sun.y * 145 + 29, sun.z * 145);
      light.castShadow = shadow > 0;
      ground.material.opacity = .32 * shadow;
      if (city) city.setLight(sun);
      // Section and collection views are displayed with steady museum lighting.
      // Exterior solar darkness must not hide the floors or their exhibits.
      if (cutaway) {
        sky.intensity = .66;
        sky.color.setHex(0xfaf8f1);
        sky.groundColor.setHex(0xaaa398);
        light.intensity = .9;
        light.color.setHex(0xfff6e6);
        light.position.set(-55, 100, 65);
        light.castShadow = false;
        ground.material.opacity = 0;
        if (inLibrary()) {
          sky.intensity = .24;
          sky.color.setHex(0xe3e0d5);
          sky.groundColor.setHex(0x896854);
          light.intensity = .08;
        }
      }
    }
    function setLiveSceneTime() {
      const clock = istanbulClock();
      setSceneTime(clock.minutes, clock);
    }
    scene.add(model.group);
    model.group.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });

    const sky = new THREE.HemisphereLight(0xdce7ee, 0x777064, .46);
    scene.add(sky);
    const light = new THREE.DirectionalLight(0xfff6e6, 0.9);
    light.position.set(-55, 100, 65);
    light.target.position.set(0, 29, 0);
    scene.add(light.target);
    light.castShadow = true;
    const shadowSize = compact ? 1024 : 2048;
    light.shadow.mapSize.set(shadowSize, shadowSize);
    // The light's horizontal axis stays perpendicular to the solar azimuth.
    // A 26 m span covers every tower/terrace caster with margin at all hours,
    // while preserving the full vertical shadow reach and the existing map budget.
    Object.assign(light.shadow.camera, { left: -13, right: 13, top: 36, bottom: -36, near: 90, far: 205 });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.bias = -0.00012;
    light.shadow.normalBias = .018;
    light.shadow.radius = 1;
    scene.add(light);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.ShadowMaterial({ color: 0x777065, opacity: 0.19 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    const city = !edge && typeof window.createGalataCity === 'function'
      ? window.createGalataCity({ container, rendererCanvas: canvas }) : null;
    if (!edge && !city) scene.add(ground);

    const initialAzimuth = nastenka ? 0 : 0.54;
    let azimuth = initialAzimuth;
    let previewAngle = 0;
    let interior = null;
    let interiorBounds = null;
    let cutaway = false;
    let inspection = null;
    let libraryPaused = false;
    let autoFrame = nastenka || !edge;
    let selectedFloorId = '';
    const inLibrary = () => cutaway && selectedFloorId === 'basement' && !inspection;
    let roomZoom = 1;
    let roomLights;
    function setReadingLights(inside) {
      if (inside && !roomLights) {
        roomLights = new THREE.Group();
        const lamp = (color, strength, range, x, y, z) => {
          const source = new THREE.PointLight(color, strength, range, 1.6);
          source.position.set(x, y, z);
          roomLights.add(source);
        };
        // The reading bay and the entrance are lit independently of the sun outside.
        lamp(0xffebcf, 1.48, 4.55, -.23, -1.47, -2.25);
        lamp(0xffd098, 1.22, 4.6, .76, -1.48, 2.52);
        lamp(0xffe1bd, .50, 7.6, 0, -1.9, 0);
        scene.add(roomLights);
      }
      if (roomLights) roomLights.visible = inside;
    }
    const roomLook = new THREE.Vector3();
    const roomEntry = document.querySelector('.library-entry');
    const homeLink = document.querySelector('.stage-back:not(.library-entry)');
    function clearTourHash() {
      if (location.hash === '#floors' || location.hash === '#library') {
        history.replaceState(null,'',location.pathname + location.search);
      }
    }
    function exitTour() {
      if (!cutaway) return;
      clearTourHash();
      setView(model.group.userData.roofMode);
      canvas.focus({preventScroll:true});
    }
    if (!edge) homeLink?.addEventListener('click', event => {
      if (cutaway) { event.preventDefault(); exitTour(); }
    });
    const exhibitRay = new THREE.Raycaster();
    const inspectionScene = new THREE.Scene();
    const inspectionSky = new THREE.HemisphereLight(0xfaf8f1, 0xaaa398, .66);
    const inspectionLight = new THREE.DirectionalLight(0xfff6e6, .9);
    inspectionLight.position.set(-55, 100, 65);
    inspectionScene.add(inspectionSky, inspectionLight);
    const inspectionBackdrop = new THREE.Scene();
    const backdropCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    backdropCamera.position.z = 1;
    inspectionBackdrop.add(new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2),
      new THREE.MeshBasicMaterial({ color: 0xe9e6dd, transparent: true, opacity: .86,
        depthTest: false, depthWrite: false })));
    const originalCanvasLabel = canvas.getAttribute('aria-label');

    function frameCamera(viewCamera, viewWidth, viewHeight) {
      viewCamera.fov = inLibrary() ? roomFov() : !edge && viewWidth < 600 ? 42 : 35;
      viewCamera.aspect = viewWidth / Math.max(1, viewHeight);
      if (edge && !nastenka) viewCamera.setViewOffset(viewWidth, viewHeight, viewWidth < 600 ? 0 : -viewWidth * .12, 0, viewWidth, viewHeight);
      else if (nastenka) viewCamera.setViewOffset(viewWidth, viewHeight, 0, -viewHeight * .04, viewWidth, viewHeight);
      else viewCamera.clearViewOffset();
      viewCamera.updateProjectionMatrix();
    }
    function fitInspection() {
      if (!inspection) return;
      const half = inspection.size.clone().multiplyScalar(.5);
      const sinAzimuth = Math.sin(azimuth), cosAzimuth = Math.cos(azimuth);
      const sinElevation = Math.sin(elevation), cosElevation = Math.cos(elevation);
      const halfWidth = Math.abs(cosAzimuth) * half.x + Math.abs(sinAzimuth) * half.z;
      const halfHeight = Math.abs(sinAzimuth * sinElevation) * half.x
        + Math.abs(cosElevation) * half.y + Math.abs(cosAzimuth * sinElevation) * half.z;
      const halfDepth = Math.abs(sinAzimuth * cosElevation) * half.x
        + Math.abs(sinElevation) * half.y + Math.abs(cosAzimuth * cosElevation) * half.z;
      const verticalScale = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      inspection.fitDistance = Math.max(halfHeight / verticalScale / .66,
        halfWidth / (verticalScale * camera.aspect) / .82) + halfDepth;
      distance = Math.max(inspection.radius * 1.08, inspection.fitDistance * inspection.zoom);
    }
    function revealStage() {
      if (edge || window.innerWidth > 760) return;
      const stage = container.closest('.museum-stage') || container;
      const bounds = stage.getBoundingClientRect();
      if (bounds.top < 0 || bounds.top > window.innerHeight * .15) {
        stage.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    }
    function openExhibit(root) {
      if (!root || inspection || !exhibitInfo || !exhibitBack) return;
      const clone = root.clone(true);
      const holder = new THREE.Group();
      holder.add(clone);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder);
      const size = box.getSize(new THREE.Vector3());
      const extent = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(extent) || extent <= 0) return;
      const center = box.getCenter(new THREE.Vector3());
      // Normalize the real exhibit geometry without changing shared geometry/materials.
      holder.scale.setScalar(8 / extent);
      holder.position.copy(center).multiplyScalar(-8 / extent);
      inspection = { holder, root, roomCamera: camera.clone(), target: target.clone(), azimuth, elevation, distance, autoFrame,
        radius: size.length() * 4 / extent, size: size.clone().multiplyScalar(8 / extent), zoom: 1 };
      inspectionScene.add(holder);
      root.visible = false;
      target.set(0, 0, 0);
      azimuth = .2;
      elevation = size.y < Math.max(size.x, size.z) * .5 ? .55 : .18;
      document.getElementById('exhibit-title').textContent = root.userData.exhibit.title;
      document.getElementById('exhibit-description').textContent = root.userData.exhibit.description;
      exhibitInfo.hidden = false;
      main?.classList.add('is-inspecting');
      canvas.setAttribute('aria-label', root.userData.exhibit.title + ' · üç boyutlu eser');
      updateSceneLabels();
      exhibitBack.focus({ preventScroll: true });
      resize();
      revealStage();
    }
    function closeExhibit() {
      if (!inspection) return;
      const saved = inspection;
      inspectionScene.remove(saved.holder);
      saved.root.visible = true;
      inspection = null;
      target.copy(saved.target);
      azimuth = saved.azimuth;
      elevation = saved.elevation;
      distance = saved.distance;
      autoFrame = saved.autoFrame;
      exhibitInfo.hidden = true;
      main?.classList.remove('is-inspecting');
      canvas.setAttribute('aria-label', originalCanvasLabel);
      resize();
      updateSceneLabels();
      canvas.focus({ preventScroll: edge || window.innerWidth > 760 });
    }
    function exhibitAt(clientX, clientY) {
      if (libraryPaused || !cutaway || inspection || !interior) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      exhibitRay.setFromCamera(new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2), camera);
      const meshes = [];
      interior.group.traverseVisible(object => {
        if (!object.isMesh) return;
        let ancestor = object;
        while (ancestor && ancestor !== interior.group) {
          if (selectedFloorId && ancestor.userData.levelId && ancestor.userData.levelId !== selectedFloorId) return;
          ancestor = ancestor.parent;
        }
        // Glass is see-through; opaque walls and display furniture still occlude.
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some(material => material.visible && material.opacity >= .25)) meshes.push(object);
      });
      const hit = exhibitRay.intersectObjects(meshes, false)[0];
      if (!hit) return null;
      let root = hit.object;
      while (root && root !== interior.group) {
        if (root.userData.libraryDoor || root.userData.library || root.userData.exhibit) return root;
        root = root.parent;
      }
      return null;
    }
    function showExhibitRipple(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.setAttribute('aria-hidden', 'true');
      Object.assign(ripple.style, { position: 'absolute', pointerEvents: 'none', width: '24px', height: '24px',
        border: '1px solid #756b56', borderRadius: '50%', left: Math.max(20, Math.min(rect.width - 20, clientX - rect.left)) - 12 + 'px',
        top: Math.max(20, Math.min(rect.height - 20, clientY - rect.top)) - 12 + 'px' });
      container.appendChild(ripple);
      if (ripple.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        ripple.animate([{ opacity: .7, transform: 'scale(.6)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 300 });
      }
      window.setTimeout(() => ripple.remove(), 300);
    }
    exhibitBack?.addEventListener('click', closeExhibit);
    document.getElementById('exhibit-zoom-in')?.addEventListener('click', () => { if (inspection) zoom(.85); });
    document.getElementById('exhibit-zoom-out')?.addEventListener('click', () => { if (inspection) zoom(1.15); });
    document.addEventListener('keydown', event => {
      if (libraryPaused || event.key !== 'Escape') return;
      if (inspection) { event.preventDefault(); closeExhibit(); }
      else if (cutaway && document.getElementById('instrument-options')?.hidden) { event.preventDefault(); exitTour(); }
    });
    let elevation = nastenka ? .07 : 0.16;
    let distance = edge ? 109 : 140;
    const pointers = new Map();
    let pinchDistance = null;
    let floorGesture = null;
    let width = 1;
    let height = 1;

    let visiblePerches = null;
    let perchRect = null;
    let fadeFrame = null;
    const contactRay = new THREE.Raycaster();
    const worldContact = new THREE.Vector3();
    const contactDirection = new THREE.Vector3();
    const projectedContact = new THREE.Vector3();
    const radialDirection = new THREE.Vector3();
    function getVisiblePerches() {
      if (!edge || renderer.getContext().isContextLost() || !width || !height) return noPerches;
      const rect = canvas.getBoundingClientRect();
      const rectKey = [rect.left, rect.top, rect.width, rect.height, window.innerWidth, window.innerHeight].join(',');
      if (visiblePerches && perchRect === rectKey) return visiblePerches;
      perchRect = rectKey;
      const solids = model.perchOccluders.filter(solid => solid.parent.visible).map(solid => {
        solid.mesh.updateMatrix();
        solid.mesh.matrixWorld.multiplyMatrices(solid.parent.matrixWorld, solid.mesh.matrix);
        return solid.mesh;
      });
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      visiblePerches = [];
      for (const contact of model.perches) {
        if (!contact.parent.visible) continue;
        worldContact.copy(contact.position).applyMatrix4(contact.parent.matrixWorld);
        contactDirection.copy(camera.position).sub(worldContact);
        // Perimeter contacts belong to the facing half, even through a window opening.
        if (contact.kind !== 'finial') {
          radialDirection.set(contact.position.x, 0, contact.position.z).transformDirection(contact.parent.matrixWorld);
          if (radialDirection.dot(contactDirection) <= 0) continue;
        }
        projectedContact.copy(worldContact).project(camera);
        if (projectedContact.z < -1 || projectedContact.z > 1 || Math.abs(projectedContact.x) > 1 || Math.abs(projectedContact.y) > 1) continue;
        const rayLength = contactDirection.length();
        contactRay.set(camera.position, contactDirection.negate().normalize());
        contactRay.far = Math.max(0, rayLength - .045);
        if (contactRay.intersectObjects(solids, false).length) continue;
        const x = (rect.left + (projectedContact.x + 1) * rect.width / 2) / viewportWidth;
        const y = (rect.top + (1 - projectedContact.y) * rect.height / 2) / viewportHeight;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) visiblePerches.push(Object.freeze({ id: contact.id, kind: contact.kind, x, y, ...(contact.favorite ? { favorite: true } : {}), ...(contact.windowMaterial?.emissiveIntensity > .01 && !contact.windowMaterial.userData.crowFading ? { lit: true } : {}) }));
      }
      return (visiblePerches = Object.freeze(visiblePerches));
    }
    function getStory() {
      const roofMode = model.group.userData.roofMode;
      if (roofMode !== 'terrace' || renderer.getContext().isContextLost()) return { roofMode, missingFinial: null };
      const rect = canvas.getBoundingClientRect();
      const finial = model.roofFinial;
      projectedContact.copy(finial.position).applyMatrix4(finial.parent.matrixWorld).project(camera);
      const x = (rect.left + (projectedContact.x + 1) * rect.width / 2) / window.innerWidth;
      const y = (rect.top + (1 - projectedContact.y) * rect.height / 2) / window.innerHeight;
      const visible = projectedContact.z >= -1 && projectedContact.z <= 1 && x >= 0 && x <= 1 && y >= 0 && y <= 1;
      return { roofMode, missingFinial: visible ? { x, y } : null };
    }
    function fadeWindow(id) {
      if (!getVisiblePerches().some(contact => contact.id === id && contact.lit)) return false;
      if (!model.fadeWindow(id, performance.now())) return false;
      visiblePerches = null;
      if (fadeFrame === null) fadeFrame = requestAnimationFrame(animateWindowFade);
      return true;
    }
    function animateWindowFade(now) {
      fadeFrame = null;
      const active = model.updateWindowFades(now);
      render(false);
      if (active) fadeFrame = requestAnimationFrame(animateWindowFade);
    }
    const perchApi = { getVisible: getVisiblePerches, getStory, fadeWindow };
    if (edge) window.galataPerches = perchApi;
    canvas.addEventListener('webglcontextlost', () => { visiblePerches = null; window.galataPerches = { getVisible: emptyPerches, getStory: () => ({ roofMode: 'roof', missingFinial: null }), fadeWindow: () => false }; });
    canvas.addEventListener('webglcontextrestored', () => {
      if (edge) window.galataPerches = perchApi;
      render();
    });

    // Inside the room the camera turns in place. Zoom changes its lens, never its position.
    function roomFov() {
      const aspect = width / Math.max(1, height);
      const lens = Math.max(Math.tan(THREE.MathUtils.degToRad(27)), Math.min(.98, .485 / aspect));
      return THREE.MathUtils.radToDeg(2 * Math.atan(lens / roomZoom));
    }
    function turnRoom(dx,dy) {
      const units = 2 * Math.tan(THREE.MathUtils.degToRad(roomFov() / 2)) / height;
      azimuth += dx * units;
      elevation = THREE.MathUtils.clamp(elevation + dy * units,-1.18,1.18);
      autoFrame = false;
    }
    function fitOverview() {
      const verticalScale = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const horizontalScale = verticalScale * camera.aspect;
      const level = cutaway && interior?.levels.find(item => item.id === selectedFloorId);
      if (nastenka) {
        distance = Math.max(33 / verticalScale / .94, 10 / horizontalScale / .92);
      } else if (level?.id === 'basement') {
        camera.fov = roomFov();
      } else if (level) {
        distance = Math.max(30, 12 / horizontalScale / .82 + 5, 5 / verticalScale / .82 + 5);
      } else {
        const halfHeight = cutaway ? (interiorBounds.max.y - interiorBounds.min.y) / 2 : 33;
        distance = Math.max(halfHeight / verticalScale / .82 + 8, 14 / horizontalScale / .82 + 8);
      }
    }
    function frameCutaway(level) {
      if (level?.id === 'basement') {
        roomZoom = 1;
        target.set(0, level.height + .35, 0);
      } else if (level) target.set(0, level.height, 0);
      else interiorBounds.getCenter(target);
      azimuth = inLibrary() ? 0 : .20;
      elevation = inLibrary() ? 0 : level ? .18 : .08;
      frameCamera(camera, width, height);
      autoFrame = true;
      fitOverview();
    }
    function resetView() {
      if (libraryPaused) return;
      if (inspection) {
        target.set(0, 0, 0);
        inspection.zoom = 1;
        azimuth = .2;
        elevation = .18;
        fitInspection();
      } else if (cutaway) {
        frameCutaway(interior.levels.find(level => level.id === selectedFloorId));
      } else {
        target.set(0, 30, 0);
        azimuth = initialAzimuth;
        elevation = .12;
        autoFrame = true;
        fitOverview();
      }
      render();
    }

    // Generated from the actual model. A depth-only pass keeps rear edges out of the drawing.
    const anatomyMeshes = [];
    let anatomyDepth, anatomyLines;
    function anatomyEnabled() {
      return edge && !nastenka && window.parent !== window && window.frameElement?.ownerDocument.documentElement.dataset.anatomy === 'on';
    }
    function drawAnatomy() {
      if (!anatomyDepth) {
        anatomyDepth = new THREE.MeshBasicMaterial({ colorWrite: false });
        anatomyLines = new THREE.LineBasicMaterial({ color: 0x765747, transparent: true, opacity: .8 });
        const meshes = [];
        model.group.traverse(mesh => { if (mesh.isMesh) meshes.push(mesh); });
        for (const mesh of meshes) {
          const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 12), anatomyLines);
          lines.renderOrder = 2;
          lines.visible = false;
          mesh.add(lines);
          anatomyMeshes.push({ mesh, lines });
        }
      }
      const root = window.frameElement.ownerDocument.documentElement;
      anatomyLines.color.set(getComputedStyle(root).getPropertyValue('--anatomy-ink').trim() || '#765747');
      const original = anatomyMeshes.map(({ mesh, lines }) => {
        const material = mesh.material;
        mesh.material = anatomyDepth;
        lines.visible = true;
        return material;
      });
      const fog = scene.fog;
      scene.fog = null;
      try { renderer.render(scene, camera); }
      finally {
        scene.fog = fog;
        anatomyMeshes.forEach(({ mesh, lines }, index) => {
          mesh.material = original[index];
          lines.visible = false;
        });
      }
    }

    function render(invalidatePerches = true) {
      if (libraryPaused) return;
      if (invalidatePerches) visiblePerches = null;
      if (inLibrary()) {
        const horizontal = Math.cos(elevation);
        camera.position.copy(target);
        camera.fov = roomFov();
        roomLook.set(-Math.sin(azimuth) * horizontal, Math.sin(elevation), -Math.cos(azimuth) * horizontal);
        camera.lookAt(roomLook.add(target));
      } else {
        if (cutaway && !inspection) azimuth = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, azimuth));
        const horizontal = Math.cos(elevation) * distance;
        camera.position.set(target.x + Math.sin(azimuth) * horizontal, target.y + Math.sin(elevation) * distance, target.z + Math.cos(azimuth) * horizontal);
        camera.lookAt(target);
      }
      camera.updateProjectionMatrix();
      if (city) city.update(camera, { width, height, azimuth, elevation, visible: !cutaway && !inspection });
      if (!inspection) {
        towerBird?.update(camera, !cutaway);
        if (anatomyEnabled()) drawAnatomy();
        else renderer.render(scene, camera);
        return;
      }
      renderer.render(scene, inspection.roomCamera);
      renderer.autoClear = false;
      try {
        renderer.render(inspectionBackdrop, backdropCamera);
        renderer.clearDepth();
        const { bottom, height: stageHeight } = inspection.stage;
        renderer.setViewport(0, bottom, width, stageHeight);
        renderer.render(inspectionScene, camera);
      } finally {
        renderer.setViewport(0, 0, width, height);
        renderer.autoClear = true;
      }
    }
    function resize() {
      if (libraryPaused) return;
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      if (inspection) {
        frameCamera(inspection.roomCamera, width, height);
        inspection.stage = { bottom: 0, height };
      }
      frameCamera(camera, width, height);
      if (inspection) fitInspection();
      else if (autoFrame) fitOverview();
      render();
    }
    const navigationRay = new THREE.Raycaster();
    const navigationPlane = new THREE.Plane();
    function zoomAnchor(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2);
      camera.updateMatrixWorld(true);
      navigationRay.setFromCamera(pointer, camera);
      const meshes = [];
      const root = cutaway ? interior.group : model.group;
      root.updateMatrixWorld(true);
      root.traverseVisible(object => {
        if (!object.isMesh) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some(material => material.visible && material.opacity >= .25)) meshes.push(object);
      });
      const hit = navigationRay.intersectObjects(meshes, false)[0];
      if (hit) return hit.point;
      navigationPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), target);
      return navigationRay.ray.intersectPlane(navigationPlane, new THREE.Vector3()) || target.clone();
    }
    function panCamera(dx, dy, anchor) {
      autoFrame = false;
      camera.updateMatrixWorld(true);
      const depth = anchor ? anchor.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) : distance;
      const scale = 2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / height;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const movement = right.multiplyScalar(-dx * scale).addScaledVector(up, dy * scale);
      target.add(movement);
      camera.position.add(movement);
    }
    function zoom(factor, clientX, clientY) {
      if (libraryPaused) return;
      if (inLibrary()) {
        roomZoom = THREE.MathUtils.clamp(roomZoom / factor, .76, 4.6);
      } else if (inspection) {
        inspection.zoom = Math.max(.35, Math.min(3, inspection.zoom * factor));
        distance = Math.max(inspection.radius * .65, inspection.fitDistance * inspection.zoom);
      } else {
        autoFrame = false;
        const anchor = Number.isFinite(clientX) && Number.isFinite(clientY) ? zoomAnchor(clientX, clientY) : target.clone();
        const clearance = camera.position.distanceTo(anchor);
        const minimumDistance = Math.min(distance, Math.max(.7, distance * .25 / Math.max(.25, clearance)));
        const nextDistance = Math.max(minimumDistance, Math.min(350, distance * factor));
        target.sub(anchor).multiplyScalar(nextDistance / distance).add(anchor);
        distance = nextDistance;
      }
      render();
    }
    function turnPreview(angle) {
      const next = THREE.MathUtils.euclideanModulo(angle, 360);
      if (next === previewAngle) return;
      previewAngle = next;
      azimuth = initialAzimuth - THREE.MathUtils.degToRad(next);
      const degrees = Math.round(next) % 360;
      canvas.setAttribute('aria-valuenow', degrees);
      canvas.setAttribute('aria-valuetext', degrees + '°');
      render();
    }
    function canScrollFloors() {
      return !libraryPaused && !edge && window.parent === window && cutaway && interior && !inspection;
    }
    function endFloorGesture(event) {
      if (!floorGesture || (event && event.pointerId !== floorGesture.pointerId)) return;
      const pointerId = floorGesture.pointerId;
      floorGesture = null;
      canvas.classList.remove('is-floor-scrolling');
      if (canvas.hasPointerCapture?.(pointerId)) {
        try { canvas.releasePointerCapture(pointerId); } catch (_) { /* Capture may already be ending. */ }
      }
    }
    function changeFloorBy(steps) {
      const levels = interior?.levels.slice().sort((a, b) => a.height - b.height) || [];
      if (!levels.length) return;
      const selected = levels.findIndex(level => level.id === selectedFloorId);
      const current = selected >= 0 ? selected : levels.reduce((best, level, index) =>
        Math.abs(level.height - target.y) < Math.abs(levels[best].height - target.y) ? index : best, 0);
      const next = Math.max(0, Math.min(levels.length - 1, current + steps));
      if (next === current) return;
      selectFloor(levels[next].id);
    }
    function selectFloor(id) {
      if (!canScrollFloors()) return;
      selectedFloorId = id;
      const hash = inLibrary() ? '#library' : '#floors';
      if (location.hash !== hash) history.replaceState(null, '', hash);
      interior.selectLevel(selectedFloorId);
      frameCutaway(interior.levels.find(level => level.id === id));
      updateSceneLabels();
      setSceneTime(timeSlider.valueAsNumber);
      render();
    }
    function accumulateFloorScroll(amount) {
      if (!floorGesture || !amount) return;
      floorGesture.remainder += amount;
      const steps = Math.trunc(floorGesture.remainder / 65);
      if (!steps) return;
      changeFloorBy(steps);
      floorGesture.remainder -= steps * 65;
    }
    canvas.addEventListener('mousedown', event => {
      if (event.button === 1 && canScrollFloors()) event.preventDefault();
    });
    canvas.addEventListener('pointerdown', event => {
      if (libraryPaused) return;
      if (event.pointerType === 'mouse' && event.button === 1 && canScrollFloors()) {
        event.preventDefault();
        endFloorGesture();
        floorGesture = { pointerId: event.pointerId, y: event.clientY, remainder: 0 };
        canvas.classList.add('is-floor-scrolling');
        try { canvas.setPointerCapture(event.pointerId); } catch (_) { endFloorGesture(); }
        return;
      }
      if (floorGesture) return;
      if (event.pointerType === 'mouse' && event.button !== 0 && (edge || event.button !== 2)) return;
      if (edge && !event.isPrimary) {
        for (const pointer of pointers.values()) pointer.moved = true;
        return;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY,
        startX: event.clientX, startY: event.clientY, button: event.button, moved: false, started: performance.now() });
      canvas.setPointerCapture(event.pointerId);
      if (pointers.size === 2) {
        for (const pointer of pointers.values()) pointer.moved = true;
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    // The door sits behind the marble surround on the +Z side of the tower.
    // Project the surround to keep the target aligned when panning or zooming.
    const portal = new THREE.Vector3();
    function atEntrance(event) {
      if (edge || cutaway || inspection || libraryPaused || camera.position.z <= 8.45) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const x of [-1.75, 1.75]) for (const y of [1.55, 5.2]) {
        portal.set(x, y, 8.45).project(camera);
        if (portal.z < -1 || portal.z > 1) return false;
        const px = rect.left + (portal.x + 1) * rect.width / 2;
        const py = rect.top + (1 - portal.y) * rect.height / 2;
        left = Math.min(left,px); right = Math.max(right,px);
        top = Math.min(top,py); bottom = Math.max(bottom,py);
      }
      const radius = event.pointerType === 'touch' ? 24 : 16;
      return Math.abs(event.clientX - (left + right) / 2) <= Math.max(radius,(right - left) / 2)
        && Math.abs(event.clientY - (top + bottom) / 2) <= Math.max(radius,(bottom - top) / 2);
    }
    canvas.addEventListener('pointermove', event => {
      if (libraryPaused) return;
      if (floorGesture) {
        if (event.pointerId !== floorGesture.pointerId) return;
        if (!(event.buttons & 4) || !canScrollFloors()) { endFloorGesture(event); return; }
        event.preventDefault();
        accumulateFloorScroll(floorGesture.y - event.clientY);
        floorGesture.y = event.clientY;
        return;
      }
      const previous = pointers.get(event.pointerId);
      if (!previous) {
        if (!edge && !cutaway && event.pointerType === 'mouse') {
          canvas.style.cursor = atEntrance(event) ? 'pointer' : '';
        } else if (event.pointerType === 'mouse' && selectedFloorId === 'basement') {
          const hit = exhibitAt(event.clientX,event.clientY)?.userData;
          canvas.style.cursor = hit?.bookId || hit?.libraryDoor ? 'pointer' : '';
        }
        return;
      }
      const dx = event.clientX - previous.x;
      const dy = event.clientY - previous.y;
      const moved = previous.moved || Math.hypot(event.clientX - previous.startX, event.clientY - previous.startY) > 4;
      pointers.set(event.pointerId, { ...previous, x: event.clientX, y: event.clientY, moved });
      if (edge) {
        turnPreview(previewAngle + dx * 180 / width);
        return;
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const midpointX = (a.x + b.x) / 2, midpointY = (a.y + b.y) / 2;
        if (inLibrary()) turnRoom(dx * .5,dy * .5);
        else {
          const anchor = inspection ? null : zoomAnchor(midpointX - dx * .5, midpointY - dy * .5);
          panCamera(dx * .5, dy * .5, anchor);
        }
        const nextDistance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance && nextDistance) zoom(pinchDistance / nextDistance, midpointX, midpointY);
        else render();
        pinchDistance = nextDistance;
      } else if (pointers.size === 1) {
        autoFrame = false;
        if (inLibrary()) turnRoom(dx,dy);
        else if (event.shiftKey || previous.button === 2) {
          panCamera(dx, dy);
        } else {
          azimuth -= dx * 0.008;
          elevation = Math.max(inspection ? -1.3 : -0.05, Math.min(inspection ? 1.3 : 0.8, elevation + dy * 0.006));
        }
        render();
      }
    });
    function litPaneAt(clientX, clientY, visible) {
      const litIds = new Set(visible.filter(point => point.lit).map(point => point.id));
      if (!litIds.size) return null;
      const rect = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, camera);
      const meshes = [];
      model.group.traverseVisible(object => { if (object.isMesh) meshes.push(object); });
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) return null;
      const contact = model.perches.find(point => litIds.has(point.id) && point.windowMaterial === hit.object.material);
      return contact ? visible.find(point => point.id === contact.id) : null;
    }
    canvas.addEventListener('pointerup', event => {
      if (libraryPaused) return;
      if (floorGesture && event.pointerId !== floorGesture.pointerId) return;
      if (floorGesture && event.pointerId === floorGesture.pointerId) { endFloorGesture(event); return; }
      const pointer = pointers.get(event.pointerId);
      if (!edge && pointer && pointer.button === 0 && !pointer.moved && event.isPrimary && performance.now() - pointer.started <= 600 &&
          Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) <= 4) {
        if (atEntrance(event)) { location.hash = '#library'; return; }
        const root = exhibitAt(event.clientX, event.clientY);
        if (root) {
          if (root.userData.libraryDoor) { exitTour(); return; }
          if (root.userData.library) {
            if (inLibrary() && !root.userData.bookId) return;
            window.GalataLibrary?.open(root.userData.bookId);
          } else {
            showExhibitRipple(event.clientX, event.clientY);
            openExhibit(root);
          }
        }
      }
      if (!edge || !pointer || pointer.moved || Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 4 || !event.isPrimary || performance.now() - pointer.started > 600 || window.parent === window) return;
      const visible = getVisiblePerches();
      let closest = litPaneAt(event.clientX, event.clientY, visible);
      let closestDistance = event.pointerType === 'touch' ? 26 : 19;
      for (const point of closest ? [] : visible) {
        const gap = Math.hypot(point.x * window.innerWidth - event.clientX, point.y * window.innerHeight - event.clientY);
        if (gap < closestDistance) { closest = point; closestDistance = gap; }
      }
      if (closest) {
        try {
          if (window.parent.location.origin === window.location.origin) {
            window.parent.dispatchEvent(new window.parent.CustomEvent('parzi:galata-perch-request', { detail: { id: closest.id } }));
          }
        } catch (_) { /* Cross-origin hosts cannot command the parent crow. */ }
      }
    });
    const endPointer = event => {
      if (floorGesture && event.pointerId === floorGesture.pointerId) endFloorGesture(event);
      pointers.delete(event.pointerId);
      pinchDistance = null;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);
    if (!edge) canvas.addEventListener('contextmenu', event => event.preventDefault());
    if (!edge) canvas.addEventListener('wheel', event => {
      if (libraryPaused) return;
      if (floorGesture && canScrollFloors()) {
        const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? height : 1;
        event.preventDefault();
        accumulateFloorScroll(-event.deltaY * scale);
        return;
      }
      event.preventDefault();
      const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? height : 1;
      zoom(Math.exp(Math.max(-1, Math.min(1, event.deltaY * scale * .001))), event.clientX, event.clientY);
    }, { passive: false });
    canvas.addEventListener('keydown', event => {
      if (libraryPaused) return;
      if (edge) {
        switch (event.key) {
          case 'ArrowLeft': case 'ArrowDown': turnPreview(previewAngle - 3); break;
          case 'ArrowRight': case 'ArrowUp': turnPreview(previewAngle + 3); break;
          case 'Home': turnPreview(0); break;
          case 'End': turnPreview(359); break;
          default: return;
        }
        event.preventDefault();
        return;
      }
      if (inLibrary() && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
        event.preventDefault();
        const angle = .18 / roomZoom;
        if (event.key === 'Home' || event.key === 'End') {
          azimuth = event.key === 'Home' ? 0 : Math.PI; elevation = 0; roomZoom = 1;
        } else {
          if (event.key === 'ArrowLeft') azimuth += angle;
          if (event.key === 'ArrowRight') azimuth -= angle;
          if (event.key === 'ArrowUp') elevation = Math.min(1.18, elevation + angle);
          if (event.key === 'ArrowDown') elevation = Math.max(-1.18, elevation - angle);
        }
        render();
        return;
      }
      switch (event.key) {
        case 'ArrowLeft': if (event.shiftKey) panCamera(40, 0); else azimuth += .12; break;
        case 'ArrowRight': if (event.shiftKey) panCamera(-40, 0); else azimuth -= .12; break;
        case 'ArrowUp': if (event.shiftKey) panCamera(0, 40); else elevation = Math.min(inspection ? 1.3 : 0.8, elevation + 0.08); break;
        case 'ArrowDown': if (event.shiftKey) panCamera(0, -40); else elevation = Math.max(inspection ? -1.3 : -0.05, elevation - 0.08); break;
        case '+': case '=': zoom(0.9); break;
        case '-': case '_': zoom(1.1); break;
        default: return;
      }
      event.preventDefault();
      autoFrame = false;
      render();
    });
    function ensureInterior() {
      if (interior) return;
      if (typeof window.createGalataInterior !== 'function') throw new Error('Interior unavailable');
      interior = window.createGalataInterior();
      interiorBounds = new THREE.Box3().setFromObject(interior.group);
      interior.group.visible = false;
      scene.add(interior.group);
    }
    const floorPicker = document.getElementById('scene-floor');
    floorPicker?.addEventListener('change', () => selectFloor(floorPicker.value));
    function updateSceneLabels() {
      canvas.style.cursor = '';
      if (floorPicker) {
        floorPicker.hidden = edge || !cutaway || !!inspection;
        if (!floorPicker.hidden && !floorPicker.options.length) {
          floorPicker.add(new Option('Tüm katlar',''));
          for (const level of interior.levels) {
            floorPicker.add(new Option(/^\d+$/.test(level.id) ? level.label + '. kat' : level.label,level.id));
          }
        }
        floorPicker.value = selectedFloorId;
      }
      if (!edge) {
        const inside = inLibrary();
        main.classList.toggle('touring',cutaway);
        main.classList.toggle('in-library',inside);
        setReadingLights(inside);
        homeLink?.setAttribute('aria-label',inside ? 'Back to tower' : cutaway ? 'Kuleye dön' : 'Ana sayfa');
        homeLink?.setAttribute('title',inside ? 'Back to tower' : cutaway ? 'Kuleye dön' : 'Ana sayfa');
        roomEntry?.setAttribute('href',inside ? '#library/shelf' : '#library');
        roomEntry?.setAttribute('aria-label',inside ? 'Books' : 'Library');
        roomEntry?.setAttribute('title',inside ? 'Books' : 'Library');
        if (!inspection) canvas.setAttribute('aria-label',inside ? 'Galata Library. Use the arrow keys to look around, Home for the books, End for the door.' : originalCanvasLabel);
        if (inside) window.GalataLibrary?.loadCatalog();
      }
      const level = cutaway && interior?.levels.find(item => item.id === selectedFloorId);
      const roof = model.group.userData.roofMode;
      if (sceneTitle) sceneTitle.textContent = inspection ? inspection.root.userData.exhibit.title
        : level ? level.title : cutaway ? 'Kulenin içi' : roof === 'terrace' ? '1875–1964' : 'Bugünkü görünüm';
      if (sceneCaption) sceneCaption.textContent = inspection ? 'Koleksiyon'
        : level ? (/^\d+$/.test(level.id) ? `${level.label}. kat` : level.label)
        : cutaway ? 'Tüm katlar' : '';
    }
    function setView(roof, levelId = '') {
      if (libraryPaused) return false;
      if (inspection) closeExhibit();
      if (roof === 'interior') {
        try {
          ensureInterior();
          cutaway = true;
          model.group.visible = false;
          interior.group.visible = true;
          selectedFloorId = levelId;
          interior.selectLevel(levelId);
          frameCutaway(interior.levels.find(level => level.id === levelId));
        } catch (failure) {
          console.error(failure);
          error.textContent = 'İç görünüm açılamadı.';
          error.hidden = false;
          return false;
        }
      } else {
        cutaway = false;
        selectedFloorId = '';
        frameCamera(camera,width,height);
        model.group.visible = true;
        if (interior) interior.group.visible = false;
        model.setRoof(roof);
        resetView();
      }
      error.hidden = true;
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice.dataset.roof === roof)));
      period.textContent = '';
      updateSceneLabels();
      setSceneTime(timeSlider.valueAsNumber);
      render();
      return true;
    }
    if (!edge) window.GalataTower = {
      showFloors(library = false) {
        // Closing a book should keep the reader facing the same shelf.
        if (cutaway && library === inLibrary()) return true;
        const shown = setView('interior', library ? 'basement' : '');
        if (shown) { revealStage(); canvas.focus({preventScroll:true}); }
        return shown;
      },
      touring: () => cutaway,
      inLibrary,
      exitTour,
      setLibraryBooks(books) {
        if (!interior?.setLibraryBooks) return;
        interior.setLibraryBooks(books);
        if (cutaway) render();
      },
      pauseLibrary(paused) {
        const next = Boolean(paused);
        if (next === libraryPaused) return;
        libraryPaused = next;
        if (next) {
          endFloorGesture();
          for (const id of pointers.keys()) {
            if (canvas.hasPointerCapture?.(id)) {
              try { canvas.releasePointerCapture(id); } catch (_) { /* Gesture already ended. */ }
            }
          }
          pointers.clear();
          pinchDistance = null;
        } else resize();
      }
    };
    buttons.forEach(button => button.addEventListener('click', () => {
      clearTourHash();
      setView(button.dataset.roof);
    }));
    document.getElementById('scene-reset')?.addEventListener('click', resetView);
    document.getElementById('scene-zoom-in')?.addEventListener('click', () => zoom(.85));
    document.getElementById('scene-zoom-out')?.addEventListener('click', () => zoom(1.15));
    const weatherCard = edge && !nastenka && window.frameElement?.ownerDocument.querySelector('.time-card');
    if (weatherCard) {
      const updateRoof = () => {
        const { weatherPeriod, windSpeed } = weatherCard.dataset;
        const mode = weatherPeriod === 'night' && Number(windSpeed) > 5 ? 'terrace' : 'roof';
        if (mode === model.group.userData.roofMode) return;
        model.setRoof(mode);
        render();
      };
      new MutationObserver(updateRoof).observe(weatherCard, {
        attributes: true, attributeFilter: ['data-weather-period', 'data-wind-speed']
      });
      updateRoof();
    }
    timeSlider.addEventListener('input', () => {
      if (libraryPaused) return;
      followClock = false;
      liveTime.disabled = false;
      setSceneTime(timeSlider.valueAsNumber);
      render();
    });
    liveTime.addEventListener('click', () => {
      if (libraryPaused) return;
      followClock = true;
      liveTime.disabled = true;
      refreshLights();
    });
    window.addEventListener('resize', resize);
    if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(container);
    if (nastenka) {
      setSceneTime(0);
      uplighting.night.value = .13;
      sky.intensity = .15;
      sky.color.setHex(0x9ba9c2);
      model.group.traverse(mesh => {
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          if ('emissiveIntensity' in material && !nightPanes.includes(material)) material.emissiveIntensity = 0;
        }
      });
      let previousCount = nightPanes.length;
      window.setNastenkaTime = seconds => {
        if (!Number.isFinite(seconds)) return;
        const elapsed = Math.max(0, seconds);
        const count = elapsed >= 15 ? 0 : elapsed >= 10 ? 1
          : Math.max(1, nightPanes.length - Math.floor(elapsed / 10 * (nightPanes.length - 1)));
        if (count === previousCount) return;
        previousCount = count;
        // Index zero is Beyaz Geceler. All other rooms close before it.
        nightPanes.forEach((pane, index) => { pane.emissiveIntensity = index < count ? 1.7 : 0; });
        render();
      };
    } else setLiveSceneTime();
    if (edge && !nastenka && window.parent !== window) {
      const parentWindow = window.parent;
      const parentRoot = window.frameElement.ownerDocument.documentElement;
      const refreshAnatomy = () => render(false);
      const anatomyObserver = new MutationObserver(refreshAnatomy);
      anatomyObserver.observe(parentRoot, { attributes: true, attributeFilter: ['data-anatomy', 'data-theme'] });
      const forward = (active, escape = false) => parentWindow.dispatchEvent(new CustomEvent('parzi:anatomy-key', { detail: { active, escape } }));
      window.addEventListener('keydown', event => {
        if (event.key === 'Escape') { forward(false, true); return; }
        if (event.key !== 'Alt' || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat
            || event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
        event.preventDefault();
        forward(true);
      });
      window.addEventListener('keyup', event => { if (event.key === 'Alt') { event.preventDefault(); forward(false); } });
      window.addEventListener('blur', () => { if (!parentWindow.document.hasFocus()) forward(false); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) forward(false); });
      window.addEventListener('pagehide', event => {
        forward(false);
        if (event.persisted) return;
        anatomyObserver.disconnect();
        anatomyDepth?.dispose();
        anatomyLines?.dispose();
        anatomyMeshes.forEach(({ lines }) => lines.geometry.dispose());
      });
    }
    if (!edge) target.set(0, 30, 0);
    resize();
    updateSceneLabels();
    timeSlider.disabled = false;
    if (!edge) ['scene-reset', 'scene-zoom-in', 'scene-zoom-out'].forEach(id => {
      const button = document.getElementById(id);
      if (button) button.disabled = false;
    });
    function refreshLights() {
      if (libraryPaused || document.hidden || !followClock) return;
      setLiveSceneTime();
      render();
    }
    window.setInterval(refreshLights, 60000);
    document.addEventListener('visibilitychange', refreshLights);
  } catch (failure) {
    window.galataPerches = { getVisible: emptyPerches, getStory: () => ({ roofMode: 'roof', missingFinial: null }), fadeWindow: () => false };
    if (renderer) renderer.dispose();
    container.replaceChildren();
    if (edge) error.textContent = 'Galata';
    error.hidden = false;
    buttons.forEach(button => { button.disabled = true; });
  }
})();
