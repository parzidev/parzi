(() => {
  'use strict';

  const edge = document.documentElement.classList.contains('edge');
  const container = document.getElementById('scene');
  const error = document.getElementById('error');
  const buttons = document.querySelectorAll('[data-roof]');
  const period = document.querySelector('.period');
  const timeSlider = document.getElementById('scene-time');
  const timeDisplay = document.getElementById('time-display');
  const liveTime = document.getElementById('live-time');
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
    const model = window.createGalataModel();
    const istanbulClock = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul', hourCycle: 'h23', hour: '2-digit', minute: '2-digit'
    });
    let followClock = true;
    function setSceneTime(time) {
      const [hours, minutes] = time.split(':').map(Number);
      timeSlider.value = hours * 60 + minutes;
      timeSlider.setAttribute('aria-valuetext', time);
      timeDisplay.value = time;
      const hour = hours + minutes / 60;
      model.setWindowLights(hour);
      model.updateWindowFades(performance.now());
      const daylight = THREE.MathUtils.smoothstep(hour, 5.75, 7.5) * (1 - THREE.MathUtils.smoothstep(hour, 16.75, 18.5));
      sky.intensity = THREE.MathUtils.lerp(.26, .8, daylight);
      light.intensity = THREE.MathUtils.lerp(.24, .9, daylight);
    }
    scene.add(model.group);
    model.group.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });

    const sky = new THREE.HemisphereLight(0xfaf8f1, 0xaaa398, 0.8);
    scene.add(sky);
    const light = new THREE.DirectionalLight(0xfff6e6, 0.9);
    light.position.set(-55, 100, 65);
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, { left: -65, right: 65, top: 90, bottom: -50, near: 1, far: 250 });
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
    let elevation = 0.16;
    let distance = edge ? 109 : 140;
    const pointers = new Map();
    let pinchDistance = null;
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

    function render(invalidatePerches = true) {
      if (invalidatePerches) visiblePerches = null;
      const horizontal = Math.cos(elevation) * distance;
      camera.position.set(target.x + Math.sin(azimuth) * horizontal, target.y + Math.sin(elevation) * distance, target.z + Math.cos(azimuth) * horizontal);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    function resize() {
      width = container.clientWidth;
      height = container.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Give the tower a little more room on narrow screens.
      camera.fov = !edge && width < 600 ? 42 : 35;
      camera.setViewOffset(width, height, width < 600 ? 0 : -width * 0.12, 0, width, height);
      render();
    }
    function zoom(factor) {
      distance = Math.max(18, Math.min(210, distance * factor));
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
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (edge && !event.isPrimary) {
        for (const pointer of pointers.values()) pointer.moved = true;
        return;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY,
        startX: event.clientX, startY: event.clientY, moved: false, started: performance.now() });
      canvas.setPointerCapture(event.pointerId);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    canvas.addEventListener('pointermove', event => {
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
        target.y = Math.max(0, Math.min(62, target.y + dy * distance / height));
        const nextDistance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDistance && nextDistance) zoom(pinchDistance / nextDistance);
        pinchDistance = nextDistance;
      } else if (pointers.size === 1) {
        if (event.shiftKey) {
          target.y = Math.max(0, Math.min(62, target.y + dy * distance / height));
        } else {
          azimuth -= dx * 0.008;
          elevation = Math.max(-0.05, Math.min(0.8, elevation + dy * 0.006));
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
      const pointer = pointers.get(event.pointerId);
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
    const endPointer = event => { pointers.delete(event.pointerId); pinchDistance = null; };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);
    if (!edge) canvas.addEventListener('wheel', event => { event.preventDefault(); zoom(Math.exp(event.deltaY * 0.001)); }, { passive: false });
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
        case 'ArrowUp': if (event.shiftKey) target.y = Math.min(62, target.y + 3); else elevation = Math.min(0.8, elevation + 0.08); break;
        case 'ArrowDown': if (event.shiftKey) target.y = Math.max(0, target.y - 3); else elevation = Math.max(-0.05, elevation - 0.08); break;
        case '+': case '=': zoom(0.9); break;
        case '-': case '_': zoom(1.1); break;
        default: return;
      }
      event.preventDefault();
      render();
    });
    buttons.forEach(button => button.addEventListener('click', () => {
      const roof = button.dataset.roof;
      model.setRoof(roof);
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
      period.textContent = roof === 'terrace' ? '1875–1964' : '';
      render();
    }));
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
      const minutes = timeSlider.valueAsNumber;
      const hoursText = String(Math.floor(minutes / 60)).padStart(2, '0');
      const minutesText = String(minutes % 60).padStart(2, '0');
      setSceneTime(hoursText + ':' + minutesText);
      render();
    });
    liveTime.addEventListener('click', () => {
      followClock = true;
      liveTime.disabled = true;
      refreshLights();
    });
    window.addEventListener('resize', resize);
    setSceneTime(istanbulClock.format(new Date()));
    resize();
    timeSlider.disabled = false;
    function refreshLights() {
      if (document.hidden || !followClock) return;
      setSceneTime(istanbulClock.format(new Date()));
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
