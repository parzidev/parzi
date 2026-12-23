(() => {
  'use strict';

  function fitLines(ctx, text, style, maxSize, maxWidth, maxLines) {
    for (let size = maxSize; ; size -= 2) {
      ctx.font = style + ' ' + size + 'px Georgia, serif';
      const lines = [''];
      for (const word of text.split(/\s+/)) {
        const last = lines.length - 1;
        const next = (lines[last] + ' ' + word).trim();
        if (lines[last] && ctx.measureText(next).width > maxWidth) lines.push(word);
        else lines[last] = next;
      }
      if (size <= 32 || (lines.length <= maxLines && lines.every(line => ctx.measureText(line).width <= maxWidth))) {
        return { lines, size };
      }
    }
  }

  function drawQuote(ctx, quote) {
    const { lines, size } = fitLines(ctx, quote, 'italic', 60, 412, 6);
    const spacing = size * 1.4;
    const left = 254 - Math.min(412, Math.max(...lines.map(line => ctx.measureText(line).width))) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38291e';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(64, 51, 43, .72)';
    lines.forEach((line, index) => {
      const baseline = 350 + size * .31 + (index - (lines.length - 1) / 2) * spacing;
      ctx.fillText(line, left, baseline, 412);
      const width = Math.min(412, ctx.measureText(line).width);
      const y = baseline + size * .22;
      // Keep each pencil stroke slightly uneven and stable across redraws.
      const tilt = Math.sin(line.charCodeAt(0) + index);
      ctx.beginPath();
      ctx.moveTo(left - 3, y + tilt * 3);
      ctx.bezierCurveTo(left + width * .32, y - 5, left + width * .7, y + 6,
        left + width + 5 + tilt * 4, y - tilt * 3);
      ctx.lineWidth = 3.6 + tilt * .55;
      ctx.stroke();
    });
  }

  function drawTitle(ctx, volume) {
    const locale = volume.lang || 'en';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#412a1b';
    ctx.font = '29px Georgia, serif';
    ctx.fillText(volume.author.toLocaleUpperCase(locale), 763, 165, 428);
    const title = volume.title.toLocaleUpperCase(locale);
    const { lines, size } = fitLines(ctx, title, 'bold', 78, 430, 3);
    const spacing = size + 8;
    lines.forEach((line, index) => ctx.fillText(line, 763, 346 + (index - (lines.length - 1) / 2) * spacing, 430));
    ctx.fillRect(698, 460, 130, 3);
    ctx.font = 'italic 27px Georgia, serif';
    if (volume.subtitle) ctx.fillText(volume.subtitle, 763, 533, 424);
  }

  function pageTexture(T, volume) {
    const sheet = document.createElement('canvas');
    sheet.width = 768;
    sheet.height = 528;
    const ctx = sheet.getContext('2d');
    const wash = ctx.createLinearGradient(0, 0, sheet.width, 0);
    for (const [stop, color] of [[0,'#cfb78f'], [.28,'#fff1ce'], [.48,'#dfcca3'], [.5,'#95724d'],
      [.54,'#efdab0'], [.78,'#fff4d5'], [1,'#dcc396']]) wash.addColorStop(stop, color);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.scale(sheet.width / 1024, sheet.height / 704);
    drawTitle(ctx, volume);
    drawQuote(ctx, volume.quote);
    const print = new T.CanvasTexture(sheet);
    print.encoding = T.sRGBEncoding;
    print.anisotropy = 4;
    return print;
  }

  function roomAssets(T) {
    const grain = document.createElement('canvas');
    grain.width = 512;
    grain.height = 128;
    const wood = grain.getContext('2d');
    wood.fillStyle = '#75432a';
    wood.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y++) {
      wood.strokeStyle = y % 3 ? 'rgba(30,12,4,.18)' : 'rgba(220,169,102,.23)';
      wood.beginPath();
      wood.moveTo(0, y);
      wood.bezierCurveTo(160, y + Math.sin(y) * 4, 290, y + 3, 512, y);
      wood.stroke();
    }
    const woodMap = new T.CanvasTexture(grain);
    woodMap.encoding = T.sRGBEncoding;
    const plaster = document.createElement('canvas');
    plaster.width = 256;
    plaster.height = 512;
    const paint = plaster.getContext('2d');
    const pool = paint.createRadialGradient(160, 390, 5, 152, 355, 270);
    pool.addColorStop(0, '#ffe6b5');
    pool.addColorStop(.42, '#bb9b74');
    pool.addColorStop(1, '#514335');
    paint.fillStyle = pool;
    paint.fillRect(0, 0, 256, 512);
    const wallMap = new T.CanvasTexture(plaster);
    wallMap.encoding = T.sRGBEncoding;
    const spread = new T.PlaneBufferGeometry(.422, .284, 40, 2);
    const vertices = spread.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const t = Math.abs(vertices.getX(i)) / .211;
      vertices.setZ(i, .005 + .026 * Math.sin(Math.PI * Math.pow(t, .68)));
    }
    return {
      woodMap, wallMap, spread,
      cube: new T.BoxBufferGeometry(1, 1, 1),
      cover: new T.MeshBasicMaterial({ color: 0x672d25 }),
      paper: new T.MeshBasicMaterial({ color: 0xc9b28a })
    };
  }

  function readingRoom(T, bay, number, shared) {
    const { parent, pane, angle, radius, bottom, width, height } = bay;
    const volume = window.GalataCatalog[number - 1];
    const room = new T.Group();
    room.name = 'Gallery ' + number;
    room.rotation.y = angle;
    room.position.set(Math.sin(angle) * radius, bottom, Math.cos(angle) * radius);
    parent.add(room);
    const timber = new T.MeshBasicMaterial({ map: shared.woodMap });
    const wall = new T.MeshBasicMaterial({ map: shared.wallMap, side: T.BackSide });
    function block(group, material, x, y, z, w, h, d) {
      const object = new T.Mesh(shared.cube, material);
      object.scale.set(w, h, d);
      object.position.set(x, y, z);
      group.add(object);
      return object;
    }
    // A closed recess keeps the opposite windows out of the sightline.
    const backdrop = block(room, wall, 0, height / 2, -1.16, width + .13, height + .12, 2.30);
    block(room, timber, .14, .80, -.47, 1.53, .065, .76);
    block(room, timber, .14, .71, -.18, 1.44, .13, .07);
    block(room, timber, .14, .76, -.13, 1.48, .028, .05);
    for (const x of [-.52, .8]) block(room, timber, x, .35, -.18, .085, .70, .085);

    const book = new T.Group();
    book.position.set(.30, .847, -.23);
    book.rotation.x = -.85;
    room.add(book);
    block(book, shared.cover, 0, 0, -.019, .435, .296, .018);
    block(book, shared.paper, 0, 0, -.006, .418, .282, .019);
    // Rest the bottom edge on the table, with the pages tilted toward the glass.
    book.position.y += .148 * Math.cos(book.rotation.x);
    const stand = block(room, timber, .30, .91, -.36, .24, .19, .03);
    stand.rotation.x = -.4;
    const page = new T.MeshBasicMaterial({
      map: pageTexture(T, volume),
      side: T.DoubleSide
    });
    book.add(new T.Mesh(shared.spread, page));
    const dayWall = new T.Color(0x312a22), warmWall = new T.Color(0xffa456);
    const dayPaper = new T.Color(0xbdb7aa), warmPaper = new T.Color(0xffdcab);
    // Three renders opaque room geometry before the translucent glazing.
    backdrop.onBeforeRender = () => {
      const glow = Math.min(1, pane.emissiveIntensity * .79);
      wall.color.copy(dayWall).lerp(warmWall, glow);
      page.color.copy(dayPaper).lerp(warmPaper, glow);
      timber.color.setScalar(.53 + .47 * glow);
    };
  }

  // Reflection is evaluated along the view ray, so the sky slides over the
  // glazing as the camera moves. Keep the original per-room lamp schedules.
  const glassShader = `
    vec3 facing = inverseTransformDirection(normal, viewMatrix);
    vec3 incident = inverseTransformDirection(-normalize(vViewPosition), viewMatrix);
    vec3 ray = reflect(incident, facing);
    float az = atan(ray.x, ray.z);
    float skyHeight = ray.y + 0.13;
    float clouds = sin(az * 8.0 + ray.y * 27.0) * .03 + sin(az * 17.0 - ray.y * 39.0) * .017;
    vec3 horizon = mix(vec3(.022,.033,.055), vec3(.65,.72,.76), clearDay);
    vec3 highSky = mix(vec3(.004,.009,.024), vec3(.085,.23,.46), clearDay);
    vec3 sky = mix(horizon, highSky, smoothstep(-.12, .44, skyHeight + clouds));
    sky += vec3(1.0,.67,.36) * pow(max(0.0, dot(sunRay, ray)), 112.0) * clearDay;
    float ridge = .032 * sin(6.0 * az) + .012 * floor(sin(47.0 * az) * 2.0);
    sky *= mix(.16, 1.0, smoothstep(ridge - .012, ridge + .012, skyHeight));
    float glancing = pow(1.0 - clamp(dot(-incident, facing), 0.0, 1.0), 4.0);
    vec2 section = paneUV + vec2(dot(incident.xz, vec2(facing.z, -facing.x)), incident.y) * .14;
    float border = min(min(section.x, 1.0 - section.x), min(section.y, 1.0 - section.y));
    float reveal = .34 + .66 * smoothstep(.0, .17, border);
    // A soft passing shadow occurs only behind illuminated windows.
    vec2 p = (section - vec2(passage + facing.x * 2.6, .235)) * vec2(1.0, 2.25);
    float head = length((p - vec2(0., .16)) * vec2(1.18, 1.0));
    float shoulder = length((p + vec2(.0, .09)) * vec2(1., .55));
    float shade = step(.87, facing.z) * step(-.5, passage) *
      (1.0 - smoothstep(.05, .12, head) * smoothstep(.115, .23, shoulder));
    vec3 roomLight = totalEmissiveRadiance * reveal * (1.0 - .53 * shade);
    outgoingLight = vec3(.007,.010,.014) + sky * (.19 + .43 * glancing) + roomLight * .68;
    #ifdef READING_ROOM
      outgoingLight = sky * (.21 + .6 * glancing) + roomLight * .14;
      diffuseColor.a = .19 + .38 * glancing + .49 * shade * min(1., totalEmissiveRadiance.r);
    #endif
  `;

  window.createGalataWindows = (model, edge, render) => {
    const T = window.THREE;
    const sunRay = { value: new T.Vector3() };
    const clearDay = { value: 0 };
    const passage = { value: -1 };
    model.group.traverse(mesh => {
      if (!mesh.isMesh || !/^gallery(Glass|Pane)/.test(mesh.name)) return;
      const material = mesh.material;
      const furnished = !edge && mesh.name.startsWith('galleryGlass');
      if (furnished) {
        material.transparent = true;
        material.depthWrite = false;
        material.defines = { ...material.defines, READING_ROOM: 1 };
      }
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { sunRay, clearDay, passage });
        shader.vertexShader = 'varying vec2 paneUV;\n' + shader.vertexShader.replace(
          '#include <uv_vertex>', '#include <uv_vertex>\npaneUV = uv;');
        shader.fragmentShader = 'varying vec2 paneUV; uniform vec3 sunRay; uniform float clearDay, passage;\n' +
          shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
            glassShader + '\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );');
      };
    });
    if (!edge) {
      const shared = roomAssets(T);
      model.readingWindows.forEach((bay, index) => readingRoom(T, bay, index + 1, shared));
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer = null;
    let frame = null;
    let evening = false;
    function schedule(delay) {
      if (!evening || reducedMotion.matches || document.hidden || edge || timer !== null || frame !== null) return;
      timer = setTimeout(() => {
        timer = null;
        const start = performance.now();
        function step(now) {
          frame = null;
          const elapsed = (now - start) / 4100;
          if (!model.group.visible || elapsed >= 1 || document.hidden || reducedMotion.matches || !evening) {
            passage.value = -1;
            if (model.group.visible && !document.hidden) render(false);
            schedule(31000);
            return;
          }
          passage.value = elapsed * 1.8 - .4;
          render(false);
          frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);
      }, delay);
    }
    document.addEventListener('visibilitychange', () => schedule(4500));
    return {
      setLight(hour, sun) {
        sunRay.value.copy(sun);
        clearDay.value = T.MathUtils.smoothstep(sun.y, -.11, .22);
        evening = (hour >= 17 || hour < 7.25) && sun.y < .06;
        if (evening) schedule(1800);
        else {
          clearTimeout(timer);
          timer = null;
          passage.value = -1;
        }
      }
    };
  };
})();
