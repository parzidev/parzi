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

  const edge = document.documentElement.classList.contains('edge');
  const container = document.getElementById('scene');
  const error = document.getElementById('error');
  const buttons = document.querySelectorAll('[data-roof]');
  const period = document.querySelector('.period');
  const floorControl = document.querySelector('.floor-control');
  const floorSelect = document.getElementById('floor-select');
  const timeSlider = document.getElementById('scene-time');
  const timeDisplay = document.getElementById('time-display');
  const liveTime = document.getElementById('live-time');
  const exhibitControl = document.getElementById('exhibit-control');
  const exhibitSelect = document.getElementById('exhibit-select');
  const exhibitInfo = document.getElementById('exhibit-info');
  const exhibitBack = document.getElementById('exhibit-back');
  const main = document.querySelector('main');
  let renderer;
  const noPerches = Object.freeze([]);
  const emptyPerches = () => noPerches;
  window.galataPerches = { getVisible: emptyPerches, getStory: () => ({ roofMode: 'roof', missingFinial: null }), fadeWindow: () => false };

  try {
    if (!window.THREE || typeof window.createGalataModel !== 'function') throw new Error('Model unavailable');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: edge });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !edge;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);

    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    if (edge) {
      canvas.setAttribute('role', 'slider');
      canvas.setAttribute('aria-label', 'Galata Kulesi dönüş açısı');
      canvas.setAttribute('aria-valuemin', '0');
      canvas.setAttribute('aria-valuemax', '359');
      canvas.setAttribute('aria-valuenow', '0');
      canvas.setAttribute('aria-valuetext', '0°');
    } else {
      canvas.setAttribute('aria-label', 'Galata Kulesi üç boyutlu görünümü. Yön tuşlarıyla döndürün, artı ve eksi tuşlarıyla yakınlaştırın; Shift ve yukarı veya aşağı okla yüksekliği değiştirin.');
      canvas.setAttribute('role', 'img');
    }

    const scene = new THREE.Scene();
    scene.background = edge ? null : new THREE.Color(0xe9e6df);
    scene.fog = new THREE.Fog(0xe9e6df, 130, 320);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
    const target = new THREE.Vector3(0, edge ? 31 : 28, 0);
    const model = window.createGalataModel(() => render());
    const istanbulCalendar = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul', hourCycle: 'h23', year: 'numeric', month: 'numeric',
      day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    let followClock = true;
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
      sky.intensity = THREE.MathUtils.lerp(cutaway ? .58 : .26, .8, daylight);
      light.intensity = THREE.MathUtils.lerp(cutaway ? .43 : .24, .9, daylight);
      light.position.set(sun.x * 145, Math.max(0, sun.y) * 145, sun.z * 145);
      if (sun.y < 0) light.position.lerp(nightLightPosition, 1 - THREE.MathUtils.smoothstep(sun.y, -.1, 0));
      light.castShadow = !edge && shadow > 0;
      ground.material.opacity = .23 * shadow;
    }
    function setLiveSceneTime() {
      const clock = istanbulClock();
      setSceneTime(clock.minutes, clock);
    }
    scene.add(model.group);
    model.group.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });

    const sky = new THREE.HemisphereLight(0xfaf8f1, 0xaaa398, 0.8);
    scene.add(sky);
    const light = new THREE.DirectionalLight(0xfff6e6, 0.9);
    const nightLightPosition = new THREE.Vector3(-55, 100, 65);
    light.position.copy(nightLightPosition);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, { left: -65, right: 65, top: 90, bottom: -50, near: 1, far: 460 });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.bias = -0.0002;
    scene.add(light);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.ShadowMaterial({ color: 0x777065, opacity: 0.19 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    if (!edge) scene.add(ground);

    const initialAzimuth = 0.54;
    let azimuth = initialAzimuth;
    let previewAngle = 0;
    let interior = null;
    let cutaway = false;
    let exhibits = [];
    let inspection = null;
    const exhibitRay = new THREE.Raycaster();
    const inspectionScene = new THREE.Scene();
    inspectionScene.add(sky.clone(), light.clone());
    const inspectionBackdrop = new THREE.Scene();
    const backdropCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    backdropCamera.position.z = 1;
    inspectionBackdrop.add(new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2),
      new THREE.MeshBasicMaterial({ color: 0xe9e6df, transparent: true, opacity: .62,
        depthTest: false, depthWrite: false })));
    const originalCanvasLabel = canvas.getAttribute('aria-label');

    function updateExhibitPicker() {
      if (!exhibitSelect || !exhibitControl) return;
      exhibitSelect.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Eser seç';
      exhibitSelect.appendChild(placeholder);
      const available = cutaway ? exhibits.filter(root => !floorSelect.value || root.userData.exhibit.floorId === floorSelect.value) : [];
      available.forEach(root => {
        const option = document.createElement('option');
        option.value = root.userData.exhibit.id;
        option.textContent = root.userData.exhibit.title;
        exhibitSelect.appendChild(option);
      });
      exhibitControl.hidden = available.length === 0 || Boolean(inspection);
    }
    function frameCamera(viewCamera, viewWidth, viewHeight) {
      const compact = !edge && width < 600;
      viewCamera.fov = compact ? 42 : 35;
      viewCamera.setViewOffset(viewWidth, viewHeight, width < 600 ? 0 : -viewWidth * .12, 0, viewWidth, viewHeight);
    }
    function fitInspection() {
      if (!inspection) return;
      const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
      const limitingAngle = Math.min(halfFov, Math.atan(Math.tan(halfFov) * camera.aspect));
      inspection.fitDistance = inspection.radius / Math.sin(limitingAngle) * (width < 600 ? 1.2 : 1.4);
      distance = Math.max(inspection.radius * 1.08, inspection.fitDistance * inspection.zoom);
    }
    function openExhibit(root, source) {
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
      inspection = { holder, source, root, roomCamera: camera.clone(), target: target.clone(), azimuth, elevation, distance,
        radius: size.length() * 4 / extent, zoom: 1 };
      inspectionScene.add(holder);
      root.visible = false;
      target.set(0, 0, 0);
      azimuth = .2;
      elevation = size.y < Math.max(size.x, size.z) * .5 ? .55 : .18;
      document.getElementById('exhibit-title').textContent = root.userData.exhibit.title;
      document.getElementById('exhibit-description').textContent = root.userData.exhibit.description;
      exhibitInfo.hidden = false;
      if (exhibitControl) exhibitControl.hidden = true;
      main?.classList.add('is-inspecting');
      canvas.setAttribute('aria-label', root.userData.exhibit.title + ' · üç boyutlu eser');
      exhibitBack.focus({ preventScroll: true });
      resize();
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
      exhibitInfo.hidden = true;
      main?.classList.remove('is-inspecting');
      canvas.setAttribute('aria-label', originalCanvasLabel);
      updateExhibitPicker();
      resize();
      (saved.source === 'picker' ? exhibitSelect : canvas)?.focus({ preventScroll: true });
    }
    function exhibitAt(clientX, clientY) {
      if (!cutaway || inspection || !interior) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      exhibitRay.setFromCamera(new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1,
        1 - (clientY - rect.top) / rect.height * 2), camera);
      const meshes = [];
      interior.group.traverseVisible(object => {
        if (!object.isMesh) return;
        let ancestor = object;
        while (ancestor && ancestor !== interior.group) {
          if (floorSelect.value && ancestor.userData.levelId && ancestor.userData.levelId !== floorSelect.value) return;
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
        if (root.userData.exhibit) return root;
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
    exhibitSelect?.addEventListener('change', () => {
      openExhibit(exhibits.find(root => root.userData.exhibit.id === exhibitSelect.value), 'picker');
    });
    exhibitBack?.addEventListener('click', closeExhibit);
    document.getElementById('exhibit-zoom-in')?.addEventListener('click', () => { if (inspection) zoom(.85); });
    document.getElementById('exhibit-zoom-out')?.addEventListener('click', () => { if (inspection) zoom(1.15); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && inspection) { event.preventDefault(); closeExhibit(); }
    });
    let elevation = 0.16;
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
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) visiblePerches.push(Object.freeze({ id: contact.id, kind: contact.kind, x, y, ...(contact.windowMaterial?.emissiveIntensity > .01 && !contact.windowMaterial.userData.crowFading ? { lit: true } : {}) }));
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

    function frameCutaway(level) {
      target.set(0, level ? level.height : 28, 0);
      azimuth = 0.20;
      elevation = level ? 0.18 : 0.08;
      // Fit the 18.3 m balcony with margin even on narrow portrait screens.
      const horizontalScale = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
      distance = level ? Math.max(45, 12 / horizontalScale) : 140;
    }

    function render(invalidatePerches = true) {
      if (invalidatePerches) visiblePerches = null;
      if (cutaway && !inspection) azimuth = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, azimuth));
      const horizontal = Math.cos(elevation) * distance;
      camera.position.set(target.x + Math.sin(azimuth) * horizontal, target.y + Math.sin(elevation) * distance, target.z + Math.cos(azimuth) * horizontal);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      if (!inspection) {
        renderer.render(scene, camera);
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
      width = container.clientWidth;
      height = container.clientHeight;
      renderer.setSize(width, height, false);
      let stageHeight = height;
      if (inspection) {
        frameCamera(inspection.roomCamera, width, height);
        let bottom = 0;
        if (width < 600) {
          const infoTop = exhibitInfo.getBoundingClientRect().top - container.getBoundingClientRect().top;
          bottom = Math.max(0, Math.min(height * .65, height - infoTop + 10));
          stageHeight = Math.max(1, height - bottom - Math.min(81, height * .15));
        }
        inspection.stage = { bottom, height: stageHeight };
      }
      frameCamera(camera, width, stageHeight);
      fitInspection();
      render();
    }
    function zoom(factor) {
      if (inspection) {
        inspection.zoom = Math.max(.55, Math.min(3, inspection.zoom * factor));
        distance = Math.max(inspection.radius * 1.08, inspection.fitDistance * inspection.zoom);
      } else distance = Math.max(18, Math.min(210, distance * factor));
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
      return !edge && window.parent === window && cutaway && interior && !inspection;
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
      const selected = levels.findIndex(level => level.id === floorSelect.value);
      const current = selected >= 0 ? selected : levels.reduce((best, level, index) =>
        Math.abs(level.height - target.y) < Math.abs(levels[best].height - target.y) ? index : best, 0);
      const next = Math.max(0, Math.min(levels.length - 1, current + steps));
      if (next === current) return;
      floorSelect.value = levels[next].id;
      floorSelect.dispatchEvent(new Event('change', { bubbles: true }));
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
      if (event.pointerType === 'mouse' && event.button === 1 && canScrollFloors()) {
        event.preventDefault();
        endFloorGesture();
        floorGesture = { pointerId: event.pointerId, y: event.clientY, remainder: 0 };
        canvas.classList.add('is-floor-scrolling');
        try { canvas.setPointerCapture(event.pointerId); } catch (_) { endFloorGesture(); }
        return;
      }
      if (floorGesture) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (edge && !event.isPrimary) {
        for (const pointer of pointers.values()) pointer.moved = true;
        return;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY,
        startX: event.clientX, startY: event.clientY, moved: false, started: performance.now() });
      canvas.setPointerCapture(event.pointerId);
      if (pointers.size === 2) {
        for (const pointer of pointers.values()) pointer.moved = true;
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    canvas.addEventListener('pointermove', event => {
      if (floorGesture) {
        if (event.pointerId !== floorGesture.pointerId) return;
        if (!(event.buttons & 4) || !canScrollFloors()) { endFloorGesture(event); return; }
        event.preventDefault();
        accumulateFloorScroll(floorGesture.y - event.clientY);
        floorGesture.y = event.clientY;
        return;
      }
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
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
        if (!inspection) target.y = Math.max(0, Math.min(62, target.y + dy * distance / height));
        const nextDistance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance && nextDistance) zoom(pinchDistance / nextDistance);
        pinchDistance = nextDistance;
      } else if (pointers.size === 1) {
        if (event.shiftKey && !inspection) {
          target.y = Math.max(0, Math.min(62, target.y + dy * distance / height));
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
      if (floorGesture && event.pointerId !== floorGesture.pointerId) return;
      if (floorGesture && event.pointerId === floorGesture.pointerId) { endFloorGesture(event); return; }
      const pointer = pointers.get(event.pointerId);
      if (!edge && pointer && !pointer.moved && event.isPrimary && performance.now() - pointer.started <= 600 &&
          Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) <= 4) {
        const root = exhibitAt(event.clientX, event.clientY);
        if (root) { showExhibitRipple(event.clientX, event.clientY); openExhibit(root, 'canvas'); }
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
    if (!edge) canvas.addEventListener('wheel', event => {
      if (floorGesture && canScrollFloors()) {
        const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? height : 1;
        event.preventDefault();
        accumulateFloorScroll(-event.deltaY * scale);
        return;
      }
      event.preventDefault();
      zoom(Math.exp(event.deltaY * 0.001));
    }, { passive: false });
    canvas.addEventListener('keydown', event => {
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
      switch (event.key) {
        case 'ArrowLeft': azimuth += 0.12; break;
        case 'ArrowRight': azimuth -= 0.12; break;
        case 'ArrowUp': if (event.shiftKey && !inspection) target.y = Math.min(62, target.y + 3); else elevation = Math.min(inspection ? 1.3 : 0.8, elevation + 0.08); break;
        case 'ArrowDown': if (event.shiftKey && !inspection) target.y = Math.max(0, target.y - 3); else elevation = Math.max(inspection ? -1.3 : -0.05, elevation - 0.08); break;
        case '+': case '=': zoom(0.9); break;
        case '-': case '_': zoom(1.1); break;
        default: return;
      }
      event.preventDefault();
      render();
    });
    buttons.forEach(button => button.addEventListener('click', () => {
      if (inspection) closeExhibit();
      const roof = button.dataset.roof;
      if (roof === 'interior') {
        try {
          if (!interior) {
            if (typeof window.createGalataInterior !== 'function') throw new Error('Interior unavailable');
            interior = window.createGalataInterior();
            scene.add(interior.group);
            interior.group.traverse(object => { if (object.userData.exhibit) exhibits.push(object); });
            interior.levels.slice().reverse().forEach(level => {
              const option = document.createElement('option');
              option.value = level.id;
              option.textContent = /^\d+$/.test(level.id) ? `${level.label}. kat · ${level.title}` : level.title;
              floorSelect.appendChild(option);
            });
          }
          cutaway = true;
          model.group.visible = false;
          interior.group.visible = true;
          floorControl.hidden = false;
          floorSelect.value = '';
          interior.selectLevel('');
          frameCutaway();
        } catch (failure) {
          console.error(failure);
          error.textContent = 'Kesit görünümü açılamadı.';
          error.hidden = false;
          return;
        }
      } else {
        if (cutaway) {
          target.set(0, 28, 0);
          azimuth = initialAzimuth;
          elevation = 0.16;
          distance = 140;
        }
        cutaway = false;
        model.group.visible = true;
        if (interior) interior.group.visible = false;
        floorControl.hidden = true;
        model.setRoof(roof);
      }
      updateExhibitPicker();
      error.hidden = true;
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
      period.textContent = roof === 'terrace' ? '1875–1964' : '';
      setSceneTime(timeSlider.valueAsNumber);
      render();
    }));
    floorSelect.addEventListener('change', () => {
      if (!interior || !cutaway) return;
      if (inspection) closeExhibit();
      interior.selectLevel(floorSelect.value);
      updateExhibitPicker();
      frameCutaway(interior.levels.find(level => level.id === floorSelect.value));
      render();
    });
    const weatherCard = edge && window.frameElement?.ownerDocument.querySelector('.time-card');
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
      followClock = false;
      liveTime.disabled = false;
      setSceneTime(timeSlider.valueAsNumber);
      render();
    });
    liveTime.addEventListener('click', () => {
      followClock = true;
      liveTime.disabled = true;
      refreshLights();
    });
    window.addEventListener('resize', resize);
    setLiveSceneTime();
    resize();
    timeSlider.disabled = false;
    function refreshLights() {
      if (document.hidden || !followClock) return;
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
