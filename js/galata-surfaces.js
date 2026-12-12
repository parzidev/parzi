(() => {
  'use strict';

  window.createGalataSurfaces = THREE => {
    let seed = 78123;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const canvas = (width, height, color) => {
      const result = document.createElement('canvas');
      result.width = width; result.height = height;
      const ctx = result.getContext('2d');
      ctx.fillStyle = color; ctx.fillRect(0, 0, width, height);
      return [result, ctx];
    };
    const texture = (source, color) => {
      const map = new THREE.CanvasTexture(source);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 4;
      if (color) map.encoding = THREE.sRGBEncoding;
      return map;
    };

    const stoneWidth = 2048, stoneHeightPx = 1024;
    const [stoneColor, sc] = canvas(stoneWidth, stoneHeightPx, '#9b9385');
    const [stoneHeight, sh] = canvas(stoneWidth, stoneHeightPx, '#777777');
    const [stoneRough, sr] = canvas(stoneWidth, stoneHeightPx, '#e9e9e9');
    const polygon = (ctx, points, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
    };
    // Sağlam, YILLIK 2, figs. 8–11: below +13.21 m the coarse mixed rubble is
    // less regular; above it the ashlar is smaller, flatter and more evenly coursed.
    // Recent photos (Galata Tower 01.jpg, 2026) guide the limestone and lime-joint tones.
    const masonryBreak = (1 - 13.21 / 32.6) * stoneHeightPx;
    const upperLimestone = [[159,151,139], [166,157,144], [172,163,149], [155,151,142], [164,155,143]];
    const lowerRubble = [[145,138,128], [159,149,135], [151,143,132], [162,151,138], [140,137,129], [165,155,141]];
    const color = (base, shade) => `rgb(${base.map(channel => Math.round(channel + shade)).join(',')})`;
    let y = 0;
    while (y < stoneHeightPx) {
      const lower = y >= masonryBreak;
      const next = Math.min(lower ? stoneHeightPx : masonryBreak, y + (lower ? 8 + random() * 9 : 6 + random() * 6));
      const phase = random() * Math.PI * 2;
      const waviness = lower ? 2.8 : 1.15;
      const drift = (x, course) => Math.sin(x / stoneWidth * Math.PI * 18 + course * .055) * waviness +
        Math.cos(x / stoneWidth * Math.PI * 6 + course * .031) * waviness;
      const palette = lower ? lowerRubble : upperLimestone;
      let x = -random() * 16;
      while (x < stoneWidth) {
        const w = lower ? 8 + random() * 32 : 9 + random() * 22;
        const mid = x + w * .5;
        const chipped = lower ? Math.min(4, w * .26) : 1.15;
        const top = y + drift(mid, y) + .75 + Math.sin(phase + mid * .047) * chipped * .42;
        const bottom = Math.max(top + 1, next + drift(mid, next) - .85 - random() * chipped * .55);
        const left = x + .55, right = x + w - .6;
        const chip = () => .3 + random() * chipped;
        const points = [
          [left, top + chip()], [left + chip() + 1, top + chip() * .3], [mid - w * .15, top + chip() - 1.5],
          [right - chip(), top + chip() * .45], [right, top + chip() * 1.35],
          [right - chip() * .8, (top + bottom) * .5], [right - chip() * .3, bottom - chip() * .55],
          [right - chip() - 1, bottom], [mid, bottom - chip() * .8],
          [left + chip(), bottom - chip() * .4], [left - chip() * .3, top + (bottom - top) * .6]
        ];
        const repaired = random() < (lower ? .045 : .025);
        const base = repaired ? [166, 155, 140] : palette[Math.floor(random() * palette.length)];
        // Broad, periodic patches span several stones rather than isolated bright blocks.
        const age = Math.sin(mid / stoneWidth * Math.PI * 32 + Math.sin(y * .028)) * Math.cos(y * .055 + Math.sin(mid / stoneWidth * Math.PI * 12));
        const tone = age * 12 + random() * 12 - 6;
        const protrusion = 149 + random() * (lower ? 38 : 24);
        const wrap = left < 0 ? [0, stoneWidth] : right > stoneWidth ? [0, -stoneWidth] : [0];
        for (const shift of wrap) {
          const outline = shift ? points.map(([px, py]) => [px + shift, py]) : points;
          const tint = sc.createLinearGradient(0, top - 1, 0, bottom + 1);
          tint.addColorStop(0, color(base, tone + 8));
          tint.addColorStop(.42, color(base, tone));
          tint.addColorStop(1, color(base, tone - (lower ? 15 : 9)));
          polygon(sc, outline, tint);
          polygon(sh, outline, color([protrusion, protrusion, protrusion], 0));
          const rough = 213 + Math.floor(random() * 35);
          polygon(sr, outline, color([rough, rough, rough], 0));
          // Broken edges and recessed scars interrupt the otherwise flat face.
          if (random() < .34 && bottom - top > 4) {
            const cx = x + shift + w * (.2 + random() * .6);
            const cy = top + (bottom - top) * (.25 + random() * .5);
            const scar = [[cx,cy],[cx + 2 + random() * 3,cy + .5],[cx + 1,cy + 1.8 + random() * 2]];
            polygon(sc, scar, 'rgba(80,74,65,.22)');
            polygon(sh, scar, 'rgba(65,65,65,.38)');
          }
          for (let i = 0; i < (lower ? 7 : 4); i++) {
            const px = x + shift + w * (.22 + random() * .57);
            const py = top + (bottom - top) * (.24 + random() * .42);
            sc.fillStyle = random() < .55 ? 'rgba(64,58,48,.14)' : 'rgba(220,209,184,.16)';
            sc.fillRect(px, py, .65 + random() * 2.1, .65 + random() * .8);
          }
        }
        x += w;
      }
      y = next;
    }
    // Soft, periodic stains add large-scale variation without a visible wrap seam.
    const weather = (ctx, width, height, count, alpha) => {
      for (let i = 0; i < count; i++) {
        const x = random() * width, y = random() * height;
        const radius = 28 + random() * 100;
        const dark = random() < 0.7;
        for (const shift of [-width, 0, width]) {
          const gradient = ctx.createRadialGradient(x + shift, y, 0, x + shift, y, radius);
          gradient.addColorStop(0, dark ? `rgba(75,72,65,${alpha})` : `rgba(242,235,216,${alpha})`);
          gradient.addColorStop(1, 'rgba(120,115,105,0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(x + shift - radius, y - radius, radius * 2, radius * 2);
        }
      }
    };
    weather(sc, stoneWidth, stoneHeightPx, 130, .12);
    // Thin rain trails cross multiple joints, with occasional mineral deposits.
    for (let i = 0; i < 480; i++) {
      const x = random() * stoneWidth, y = random() * stoneHeightPx;
      const length = 7 + random() * 55, width = .5 + random() * 2;
      sc.fillStyle = random() < .72 ? 'rgba(65,60,53,.07)' : 'rgba(222,213,192,.09)';
      sc.fillRect(x, y, width, length);
    }
    // Fine pits are independent of the color map and read under raking light.
    for (let i = 0; i < 19000; i++) {
      sh.fillStyle = random() < 0.5 ? 'rgba(34,34,34,.18)' : 'rgba(250,250,250,.12)';
      sh.fillRect(random() * stoneWidth, random() * stoneHeightPx, 1 + random() * 2, 1);
    }
    // Match the two edges at the cylinder's UV seam.
    const closeSeam = (ctx, width, height) => {
      const edge = ctx.getImageData(0, 0, 1, height);
      ctx.putImageData(edge, width - 1, 0);
    };
    closeSeam(sc, stoneWidth, stoneHeightPx);
    closeSeam(sh, stoneWidth, stoneHeightPx);
    closeSeam(sr, stoneWidth, stoneHeightPx);
    const stone = new THREE.MeshStandardMaterial({
      map: texture(stoneColor, true), bumpMap: texture(stoneHeight, false), bumpScale: .095,
      roughnessMap: texture(stoneRough, false), roughness: 1, metalness: 0
    });

    const [leadColor, lc] = canvas(1024, 1024, '#797b81');
    const [leadHeight, lh] = canvas(1024, 1024, '#858585');
    const [leadRough, lr] = canvas(1024, 1024, '#bdbdbd');
    const panels = 64;
    for (let i = 0; i < panels; i++) {
      const x = i * 16;
      const tone = Math.floor(random() * 18 - 9);
      lc.fillStyle = `rgb(${113 + tone},${116 + tone},${124 + tone})`;
      lc.fillRect(x + 2, 0, 14, 1024);
      const panelRough = 162 + Math.floor(random() * 57);
      lr.fillStyle = color([panelRough, panelRough, panelRough], 0); lr.fillRect(x + 2, 0, 14, 1024);
      lc.fillStyle = 'rgba(46,52,51,.28)'; lc.fillRect(x, 0, 2, 1024);
      lc.fillStyle = 'rgba(220,220,207,.15)'; lc.fillRect(x + 2, 0, 1, 1024);
      lh.fillStyle = '#d0d0d0'; lh.fillRect(x, 0, 3, 1024);
      lr.fillStyle = '#a4a4a4'; lr.fillRect(x, 0, 2, 1024);
      lc.fillStyle = 'rgba(210,208,195,.1)'; lc.fillRect(x + 4, 0, 1, 1024);
      const offset = (i % 2) * 64;
      for (let y = offset; y < 1024; y += 128) {
        lc.fillStyle = 'rgba(52,57,55,.23)'; lc.fillRect(x + 3, y, 13, 2);
        lh.fillStyle = '#aaa'; lh.fillRect(x + 3, y, 13, 2);
      }
    }
    for (let i = 0; i < 12000; i++) {
      const x = random() * 1024, y = random() * 1024;
      lc.fillStyle = random() < 0.5 ? 'rgba(229,226,208,.07)' : 'rgba(40,45,43,.07)';
      lc.fillRect(x, y, 1 + random() * 5, 1 + random() * 3);
    }
    weather(lc, 1024, 1024, 75, 0.1);
    for (let i = 0; i < 700; i++) {
      const x = random() * 1024, y = random() * 1024;
      const length = 8 + random() * 100;
      lc.fillStyle = random() < .55 ? 'rgba(49,55,54,.08)' : 'rgba(205,205,192,.09)';
      lc.fillRect(x, y, .5 + random() * 2, length);
      lr.fillStyle = 'rgba(240,240,240,.09)'; lr.fillRect(x, y, 1 + random() * 3, length);
    }
    closeSeam(lc, 1024, 1024);
    closeSeam(lh, 1024, 1024);
    closeSeam(lr, 1024, 1024);
    const lead = new THREE.MeshStandardMaterial({
      map: texture(leadColor, true), bumpMap: texture(leadHeight, false), bumpScale: 0.08,
      roughnessMap: texture(leadRough, false), roughness: 1, metalness: 0.38
    });
    const [brickColor, bc] = canvas(512,512,'#9e8973');
    const [brickHeight, bh] = canvas(512,512,'#707070');
    for(let row=0;row<16;row++)for(let col=-1;col<8;col++){
      const bx=col*72+(row%2)*36,by=row*32,tone=Math.floor(random()*26-13);
      bc.fillStyle=`rgb(${151+tone},${108+tone},${82+tone})`;bc.fillRect(bx+2,by+2,68,28);
      bh.fillStyle='#c4c4c4';bh.fillRect(bx+2,by+2,68,28);
    }
    weather(bc,512,512,20,.08);
    const brick=new THREE.MeshStandardMaterial({map:texture(brickColor,true),bumpMap:texture(brickHeight,false),bumpScale:.045,roughness:.97});
    const [marbleColor, mc] = canvas(512,512,'#dad5c8');
    weather(mc,512,512,34,.10);
    for(let vein=0;vein<12;vein++){
      mc.strokeStyle='rgba(114,111,100,.09)';mc.lineWidth=.5+random();mc.beginPath();
      let vx=random()*512;mc.moveTo(vx,0);
      for(let vy=32;vy<=512;vy+=32){vx+=(random()-.5)*34;mc.lineTo(vx,vy);}mc.stroke();
    }
    const marble=new THREE.MeshStandardMaterial({map:texture(marbleColor,true),roughness:.82});
    // World coordinates avoid stretching across tall, narrow architectural details.
    const limestone = (base, seams) => {
      const material = new THREE.MeshStandardMaterial({color:base, roughness:.96});
      material.color.convertSRGBToLinear();
      material.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 limestonePosition;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          vec4 limestoneLocal = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            limestoneLocal = instanceMatrix * limestoneLocal;
          #endif
          limestonePosition = (modelMatrix * limestoneLocal).xyz;
        `);
        shader.fragmentShader = `
          varying vec3 limestonePosition;
          float limestoneHash(vec3 p) {
            return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          }
          float limestoneNoise(vec3 p) {
            vec3 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(limestoneHash(i), limestoneHash(i + vec3(1,0,0)), f.x),
                           mix(limestoneHash(i + vec3(0,1,0)), limestoneHash(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(limestoneHash(i + vec3(0,0,1)), limestoneHash(i + vec3(1,0,1)), f.x),
                           mix(limestoneHash(i + vec3(0,1,1)), limestoneHash(i + vec3(1,1,1)), f.x), f.y), f.z);
          }
        ` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec3 lp = limestonePosition;
          float mottling = limestoneNoise(lp * 2.1);
          float fine = limestoneHash(floor(lp * 48.0));
          float pore = smoothstep(0.76, 0.94, fine);
          float runoff = smoothstep(0.64, 0.83, limestoneNoise(vec3(lp.x * 3.2, lp.y * 0.28, lp.z * 3.2)));
          float surfaceTone = 0.84 + 0.27 * mottling - 0.065 * pore - 0.15 * runoff;
          ${seams ? `
          float course = abs(fract(lp.y / 0.86 + 0.13) - 0.5);
          float wearMask = limestoneNoise(vec3(lp.x * 0.55, floor(lp.y / 0.86), lp.z * 0.55));
          float seam = smoothstep(0.478, 0.498, course) * smoothstep(0.46, 0.72, wearMask);
          surfaceTone -= seam * 0.13;
          ` : ''}
          diffuseColor.rgb *= surfaceTone;
        `);
      };
      material.customProgramCacheKey = () => seams ? 'galata-limestone-pale-v2' : 'galata-limestone-trim-v2';
      return material;
    };
    const pale = limestone(0xbfb09a, true);
    const trim = limestone(0xb2a28c, false);
    return { stone, lead, brick, marble, pale, trim };
  };

  window.createGalataInteriorFinishes = THREE => {
    const size = 1024;
    let seed = 2024;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    function finish(draw, side = THREE.FrontSide) {
      const source = document.createElement('canvas');
      source.width = source.height = size;
      draw(source.getContext('2d'));
      const map = new THREE.CanvasTexture(source);
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = 4;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      return new THREE.MeshStandardMaterial({ map, roughness: .86, side });
    }

    // The entrance lobby has three-tone cube tiles (ground-floor lift photograph, 2021).
    const tile = finish(ctx => {
      const halfWidth = 24, height = 28;
      const faceColors = ['#d3c9af', '#454542', '#a58b5f'];
      const faces = [
        [[0, 0], [-1, -.5], [0, -1], [1, -.5]],
        [[0, 0], [1, -.5], [1, .5], [0, 1]],
        [[0, 0], [0, 1], [-1, .5], [-1, -.5]]
      ];
      ctx.fillStyle = '#887f6d';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(197,184,161,.46)';
      for (let row = -1; row * height * 1.5 < size + height; row++) {
        const cy = row * height * 1.5;
        for (let x = row % 2 * halfWidth; x < size + halfWidth; x += 2 * halfWidth) {
          faces.forEach((points, index) => {
            ctx.beginPath();
            ctx.moveTo(x, cy);
            points.slice(1).forEach(([u, v]) => ctx.lineTo(x + u * halfWidth, cy + v * height));
            ctx.closePath();
            ctx.fillStyle = faceColors[index];
            ctx.fill();
            ctx.stroke();
          });
        }
      }
    });

    function board(ctx, x, y, length, width, vertical, base) {
      ctx.save();
      ctx.translate(x, y);
      if (vertical) { ctx.translate(width, 0); ctx.rotate(Math.PI / 2); }
      const shade = Math.round((random() - .5) * 23);
      ctx.fillStyle = `rgb(${base[0] + shade},${base[1] + shade},${base[2] + shade})`;
      ctx.fillRect(.35, .35, length - .7, width - .7);
      for (let fiber = 0; fiber < 7; fiber++) {
        const start = random() * length * .62;
        const across = 1 + random() * (width - 2);
        ctx.fillStyle = random() < .6 ? 'rgba(76,53,35,.09)' : 'rgba(247,227,198,.17)';
        ctx.fillRect(start, across, (length - start) * random(), .35 + random() * .7);
      }
      ctx.restore();
    }

    // Straight pale boards in the exhibit rooms; warm herringbone at the city model.
    const plank = finish(ctx => {
      ctx.fillStyle = '#a89176';
      ctx.fillRect(0, 0, size, size);
      const width = 20, length = 138;
      for (let row = 0; row * width < size; row++) {
        const offset = random() * length;
        for (let x = -offset; x < size; x += length) {
          board(ctx, x, row * width, length, width, false, [183, 161, 135]);
        }
      }
    });
    const parquet = finish(ctx => {
      ctx.fillStyle = '#80674d';
      ctx.fillRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI / 4);
      ctx.translate(-size / 2, -size / 2);
      const width = 13, unitsPerBoard = 4, period = unitsPerBoard * 2;
      const units = Math.ceil(size / width);
      const start = -Math.ceil(units / 3);
      const end = units - start;
      for (let row = start; row < end; row++) {
        for (let column = start; column < end; column++) {
          const diagonal = ((column - row) % period + period) % period;
          if (diagonal === 0 || diagonal === period - 1) {
            board(ctx, column * width, row * width, width * unitsPerBoard, width,
              diagonal === period - 1, [166, 133, 99]);
          }
        }
      }
    });

    // Exposed cool rubble and warm brick vault, as photographed in the stair in 2020 and 2024.
    function masonry(isBrick) {
      return finish(ctx => {
        ctx.fillStyle = isBrick ? '#a19278' : '#aaa18e';
        ctx.fillRect(0, 0, size, size);
        const palettes = isBrick ? [[120, 79, 58], [143, 92, 64], [106, 72, 57]] :
          [[108, 105, 92], [132, 126, 109], [95, 98, 91], [149, 136, 111]];
        let y = 0;
        for (let row = 0; y < size; row++) {
          const course = isBrick ? 28 : 54 + random() * 47;
          let x = isBrick ? -(row % 2) * 49 : -random() * 75;
          while (x < size) {
            const width = isBrick ? 98 : 55 + random() * 85;
            const inset = isBrick ? 3 : 5;
            const jitter = isBrick ? 2 : 17;
            const chip = () => random() * jitter;
            const edges = [
              [x + inset, y + inset + chip()], [x + inset + chip(), y + inset],
              [x + width - inset - chip(), y + inset + chip()], [x + width - inset, y + inset + chip() * 2],
              [x + width - inset - chip(), y + course - inset], [x + inset + chip(), y + course - inset - chip()]
            ];
            const base = palettes[Math.floor(random() * palettes.length)];
            const shade = Math.round(random() * 24 - 12);
            ctx.fillStyle = `rgb(${base[0] + shade},${base[1] + shade},${base[2] + shade})`;
            ctx.beginPath();
            ctx.moveTo(...edges[0]);
            for (const edge of edges.slice(1)) ctx.lineTo(...edge);
            ctx.closePath();
            ctx.fill();
            x += width;
          }
          y += course;
        }
        for (let fleck = 0; fleck < 15000; fleck++) {
          ctx.fillStyle = random() < .58 ? 'rgba(51,45,38,.13)' : 'rgba(232,216,182,.15)';
          ctx.fillRect(random() * size, random() * size, 1 + random() * 5, 1 + random() * 2);
        }
      }, THREE.DoubleSide);
    }

    return { tile, plank, parquet, stone: masonry(false), brick: masonry(true) };
  };
})();
