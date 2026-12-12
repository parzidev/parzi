/* Bosphorus, distant hills and a continuous stone foreground. */
(() => {
  'use strict';
  window.createGalataCity = function ({ container, scene, rendererCanvas }) {
    const T = window.THREE;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    Object.assign(rendererCanvas.style, { position: 'relative' });
    container.insertBefore(canvas, rendererCanvas);
    const ctx = canvas.getContext('2d');
    canvas.width = 1600; canvas.height = 1000;
    let W = 1600, H = 1000, lightKey = '', layers = [], lastFrame = '', dirty = true;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const ferry = document.createElement('canvas');
    ferry.width = 128; ferry.height = 28; ferry.setAttribute('aria-hidden', 'true');
    Object.assign(ferry.style, { position: 'absolute', pointerEvents: 'none', left: '10%', top: '69.2%' });
    container.insertBefore(ferry, rendererCanvas);
    let ferryAnimation = null, ferrySize = '', ferryViewport = null;
    function placeFerry(width, height) {
      width=Math.round(width);height=Math.round(height);
      ferryViewport={width,height};
      const key = width + ':' + height + ':' + motion.matches;
      if (key === ferrySize) return;
      ferrySize = key;
      const scale = height / H;
      ferry.style.width = 128 * scale + 'px'; ferry.style.height = 28 * scale + 'px';
      if (ferryAnimation) { ferryAnimation.cancel(); ferryAnimation = null; }
      if (ferry.animate) {
        ferryAnimation=ferry.animate([
          {transform:'translateX('+(-width*.1-128*scale)+'px)'},
          {transform:'translateX('+(width*.9+128*scale)+'px)'}
        ],{duration:140000,delay:-42000,iterations:Infinity,easing:'linear'});
        if(motion.matches)ferryAnimation.pause();
      }
    }
    motion.addEventListener?.('change', () => { ferrySize = ''; if(ferryViewport)placeFerry(ferryViewport.width,ferryViewport.height); });
    let day = 1, dusk = 0, night = 0;
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function rng(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
    function color(a, b, c, variation = 0) {
      return 'rgb(' + a.map((v, i) => Math.round(v * day + b[i] * dusk + c[i] * night + variation)).join(',') + ')';
    }
    function surface() { const c = document.createElement('canvas'); c.width = W + 160; c.height = H; return c; }
    function poly(c, points, fill) { c.fillStyle = fill; c.beginPath(); points.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); }
    // The paving stays fixed in world coordinates. Its geometry extends past all
    // viewing distances and fades into the waterfront before the clipping plane.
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
    const uniforms = {
      stone: { value: stone },
      sunlight: { value: new T.Vector3() },
      tint: { value: new T.Vector3() },
      forward: { value: new T.Vector2() },
      shore: { value: 34 },
      haze: { value: new T.Vector3() }
    };
    const ground = new T.Mesh(new T.PlaneBufferGeometry(5000, 5000), new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 point;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.);
          point = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform sampler2D stone;
        uniform vec3 sunlight, tint, haze;
        uniform vec2 forward;
        uniform float shore;
        varying vec2 point;
        void main() {
          float distanceInland = shore - dot(point, forward);
          float fade = smoothstep(-4., 12., distanceInland);
          float radius = length(point);
          vec3 slabs = texture2D(stone, point / 15.).rgb;
          vec3 col = tint * mix(slabs * 1.36, vec3(1.), smoothstep(10., 85., radius) * .90);
          float along = dot(point, -sunlight.xz / max(.001, length(sunlight.xz)));
          float crossway = sqrt(max(0., dot(point,point) - along * along));
          float penumbra = 0.25 + 0.07 * max(0., along);
          float castShade = (1. - smoothstep(8.2 - penumbra, 8.2 + penumbra, crossway))
            * smoothstep(0., 1., along) * (1. - smoothstep(12., 60., along))
            * smoothstep(.01, .21, sunlight.y);
          col *= 1. - .26 * castShade;
          col *= .52 + .48 * smoothstep(8.1, 11.9, radius);
          col = mix(col, haze, .45 * (1. - smoothstep(0., 24., distanceInland)));
          gl_FragColor = vec4(col, fade);
        }`
    }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -.015;
    scene.add(ground);

    function paint() {
      if(!layers.length || layers[0].width!==W+160)layers=Array.from({length:2},surface);
      else layers.forEach(layer=>layer.getContext('2d').clearRect(0,0,layer.width,H));
      const c = layers[0].getContext('2d');
      let g = c.createLinearGradient(0,0,0,H);
      g.addColorStop(0,color([163,184,191],[153,143,144],[28,35,42]));
      g.addColorStop(.52,color([218,218,203],[218,180,148],[58,62,64]));
      g.addColorStop(1,color([191,188,168],[145,126,108],[38,41,41]));
      c.fillStyle=g;c.fillRect(0,0,W+160,H);
      const glow = c.createRadialGradient(W*.23, H*.5, 0, W*.23,H*.5,W*.6);
      glow.addColorStop(0,color([239,230,207],[235,187,142],[57,60,62]));glow.addColorStop(1,'#ffffff00');
      c.globalAlpha=.42;c.fillStyle=glow;c.fillRect(0,0,W+160,H);c.globalAlpha=1;
      // Long, translucent cloud strands rather than a painted sun or iconic skyline.
      const random = rng(291);
      for(let i=0;i<20;i++) { c.save();c.translate(random()*(W+160),100+random()*380);c.scale(1, .035+random()*.02); const cloud=c.createRadialGradient(0,0,0,0,0,150);cloud.addColorStop(0,'rgba(242,233,215,'+(.035+day*.065)+')');cloud.addColorStop(1,'#ffffff00');c.fillStyle=cloud;c.fillRect(-150,-150,300,300);c.restore(); }
      const hills=layers[1].getContext('2d');
      // Low, unbuilt ridgelines disappear into the haze behind the water.
      for (let layer = 0; layer < 3; layer++) {
        const points = [[0,H]];
        for (let x=0; x<=W+168; x+=5) {
          const y = H*(.52+layer*.05) + Math.sin(x/251+layer*1.8)*22
            + Math.sin(x/93+layer)*9 + Math.sin(x/41+layer*.7)*3 + random()*1.2;
          points.push([x,y]);
        }
        points.push([W+168,H]);
        poly(hills,points,color([185-layer*9,195-layer*7,189-layer*6],
          [184-layer*10,158-layer*8,143-layer*6],[51-layer*5,59-layer*5,64-layer*5]));
      }
      // An uninterrupted channel separates the far bank from the descending near roofs.
      const seaY=H*.678;
      g=hills.createLinearGradient(0,seaY,0,H*.82);g.addColorStop(0,color([176,196,190],[183,163,141],[54,67,72]));g.addColorStop(1,color([151,177,175],[149,141,128],[37,51,58]));
      hills.fillStyle=g;hills.fillRect(0,seaY,W+160,H);
      const waterR=rng(813);hills.lineWidth=.6;
      for(let i=0;i<150;i++) { const x=waterR()*(W+160),y=seaY+waterR()*H*.13;hills.strokeStyle=color([216,222,204],[218,190,158],[94,108,110]);hills.globalAlpha=.12+waterR()*.25;hills.beginPath();hills.moveTo(x,y);hills.lineTo(x+5+waterR()*27,y);hills.stroke(); }hills.globalAlpha=1;
      const f=ferry.getContext('2d');f.clearRect(0,0,128,28);
      f.strokeStyle=color([232,234,217],[233,207,173],[145,162,158]);f.lineWidth=1;
      f.beginPath();f.moveTo(0,23);f.quadraticCurveTo(36,18,73,19);f.moveTo(12,27);f.lineTo(73,20);f.stroke();
      poly(f,[[65,15],[111,15],[105,21],[72,21]],color([83,106,107],[98,91,79],[45,59,65]));
      f.fillStyle=color([240,235,215],[234,208,172],[181,190,179]);f.fillRect(71,10,34,5);f.fillRect(81,6,14,4);
      f.fillStyle=color([95,117,119],[111,112,103],[82,105,111]);for(let x=75;x<104;x+=5)f.fillRect(x,11,3,2);
      f.fillStyle=color([103,107,97],[101,87,72],[60,65,63]);f.fillRect(91,3,3,4);
      // Fine film grain is fixed in the sky, so it never shimmers during interaction.
      c.fillStyle='#fff';c.globalAlpha=.025;
      for(let i=0;i<W*H/150;i++)c.fillRect(random()*(W+160),random()*H,1,1);
      c.globalAlpha=1;
      lastFrame='';
    }
    function setLight(sun) {
      uniforms.sunlight.value.copy(sun);
      const d = Math.round(smooth(-.12,.30,sun.y)*100)/100;
      const n = Math.round((1-smooth(-.32,.02,sun.y))*100)/100;
      const total = Math.max(1,d+n);
      day = d/total;
      night = n/total;
      dusk = Math.max(0,1-day-night);
      uniforms.tint.value.set(.68*day+.52*dusk+.15*night, .65*day+.45*dusk+.15*night, .59*day+.39*dusk+.16*night);
      uniforms.haze.value.set(.64*day+.63*dusk+.16*night, .72*day+.56*dusk+.21*night, .70*day+.49*dusk+.23*night);
      const key = day + ':' + night;
      if (key !== lightKey) { lightKey = key; dirty = true; }
    }

    const bank = new T.Vector3();
    function update(camera, { width, height, visible, azimuth, elevation }) {
      canvas.hidden = ferry.hidden = !visible;
      ground.visible = visible;
      if (ferryAnimation) visible && !motion.matches ? ferryAnimation.play() : ferryAnimation.pause();
      if (!visible) return;

      const nextW = Math.min(4096, Math.max(240, Math.round(width/height*H/8)*8));
      if (W !== nextW || !layers.length) {
        W = nextW;
        canvas.width = W;
        canvas.height = H;
        dirty = true;
      }
      if (dirty) { paint(); dirty = false; }
      placeFerry(width,height);

      const forward = uniforms.forward.value.set(-Math.sin(azimuth), -Math.cos(azimuth));
      const shore = uniforms.shore.value = 34 + 380 * smooth(.18, .78, elevation);
      camera.updateMatrixWorld(true);
      bank.set(forward.x * shore, 0, forward.y * shore).project(camera);
      const bankY = Math.min(1.4, Math.max(-.1, (1 - bank.y) * .5));
      const dy = Math.round((bankY - .78) * H);
      const dx = Math.round(Math.sin(azimuth-.54)*42);
      const key = [dx,dy,W].join(':');
      if (key === lastFrame) return;
      lastFrame = key;
      ferry.style.top = (69.2 + dy / 10) + '%';
      ctx.drawImage(layers[0], -80, 0);
      ctx.drawImage(layers[1], -80 + dx, dy);
    }
    return {setLight,update,ground};
  };
})();
