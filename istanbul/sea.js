/* The Bosphorus, in layers of ink. Canvas coordinates are CSS pixels. */
(function () {
  'use strict';
  window.createSea = function (canvas) {
    let mood = window.mood || window.createMood();
    const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
    let ctx = canvas.getContext('2d', { alpha: true });
    const hull = document.createElement('canvas');
    const hullBrush = hull.getContext('2d');
    let hullLeft = 0, hullTop = 0, lastFrame = -1;
    const glints = [];
    const bed = document.createElement('canvas');
    const water = bed.getContext('2d');
    let w = 1, h = 1, horizon = .68, sun = .626, ratio = 1;
    let boatX = 0, boatY = 0, boatScale = 1;
    const ink = '#15383a', paper = '#f1dfb7', warm = '#c39b58';
    function random(n) {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }
    function polygon(points, fill, stroke, width) {
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || .8; ctx.stroke(); }
    }
    function path(d, fill, stroke, width) {
      const p = new Path2D(d);
      if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || .8; ctx.stroke(p); }
    }
    function line(points, color, width) {
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.strokeStyle = color; ctx.lineWidth = width || .8; ctx.stroke();
    }
    function ellipse(x, y, rx, ry, fill, stroke, width) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || .8; ctx.stroke(); }
    }
    function waterbed() {
      water.setTransform(ratio, 0, 0, ratio, 0, 0);
      water.clearRect(0, 0, w, h);
      const depth = h - horizon;
      const gradient = water.createLinearGradient(0, horizon, 0, h);
      gradient.addColorStop(0, mood.water[0]);
      gradient.addColorStop(.17, mood.water[1]);
      gradient.addColorStop(.6, mood.water[2]);
      gradient.addColorStop(1, mood.water[3]);
      water.fillStyle = gradient;
      water.fillRect(0, horizon, w, depth);
      // The waterfront continues down in fragmented reflections of masonry and shade.
      for (let col = 0; col < 110; col++) {
        const x = (col + .5) / 110 * w;
        const edge = Math.max(0, 1 - Math.abs(x / w - .15) / .28, 1 - Math.abs(x / w - .89) / .2);
        if (!edge) continue;
        const reach = depth * (.16 + random(col + 931) * .62);
        const width = w / 110 * (.6 + random(col + 719));
        for (let row = 0; row < 25; row++) {
          const p = row / 25;
          if (random(col * 39 + row * 11) < .3) continue;
          const y = horizon + p * reach;
          const offset = Math.sin(row * 1.5 + col) * (2 + p * 7);
          const alpha = edge * (1 - p) * .26;
          water.fillStyle = col % 4 ? `rgba(16,64,70,${alpha})` : `rgba(231,158,112,${alpha * (mood.dark ? .35 : .9)})`;
          water.fillRect(x + offset, y, width * (1 + p * .65), 1 + p * 2.1);
          if (row % 3 === 0 && col % 3 === 0) {
            water.fillStyle = `rgba(242,192,130,${alpha * (mood.dark ? .3 : .9)})`;
            water.fillRect(x + offset, y + 2.5, width * .6, .7);
          }
        }
      }
      // Etched horizontal strokes have longer, darker cuts in the foreground.
      const count = w < 700 ? 470 : 1000;
      for (let i = 0; i < count; i++) {
        const p = Math.pow(random(i * 7 + 1), .73);
        const y = horizon + p * depth;
        const x = random(i * 13 + 20) * (w + 100) - 50;
        const len = (2 + random(i * 5) * 32) * (.25 + p * 2.3);
        water.fillStyle = i % 5 === 0 ? 'rgba(8,48,61,.28)' : mood.dark ? 'rgba(150,196,196,.085)' : 'rgba(165,210,199,.19)';
        water.fillRect(x, y, len, .45 + p * .8);
        if (i % 7 === 0) water.fillRect(x + len * .2, y + 2 + p * 3, len * .36, .5);
      }
      // After dark the windows of both shores run down into the water.
      if (mood.mirror > .05) for (let i = 0; i < (w < 700 ? 34 : 74); i++) {
        const u = random(i * 3 + 401), x = (u < .55 ? u * .78 : .62 + (u - .55) * .86) * w;
        const reach = depth * (.14 + random(i * 9 + 77) * .5), hue = ['#ffc777', '#f7a959', '#ffe0a3', '#f08f55'][i % 4], wide = 2 + random(i * 5 + 3) * 7;
        for (let y = 0; y < reach; y += 2.6 + y * .018) {
          const p = y / reach, sway = Math.sin(y * .42 + i * 2.1) * (1 + p * 7) + (random(i * 31 + Math.round(y)) - .5) * 5 * p;
          if (random(i * 17 + Math.round(y * 3)) < .24 + p * .3) continue;
          water.fillStyle = rgba(hue, (1 - p) * .5 * mood.mirror);
          water.fillRect(x + sway - wide * (.5 + p), horizon + 2 + y, wide * (1 + p * 2), 1 + p * .9);
        }
      }
      // The low sun, or the moon, breaks into a broad copper and ivory path on the water.
      glints.length = 0;
      for (let row = 0; row < 145; row++) {
        const p = row / 144;
        const y = horizon + p * depth;
        const span = w * (.024 + p * .127);
        const center = sun + Math.sin(row * 2.6) * span * .17;
        const strips = 1 + Math.floor(random(row + 1200) * 5);
        for (let j = 0; j < strips; j++) {
          const x = center + (random(row * 11 + j * 7) - .5) * span * 2;
          const len = span * (.09 + random(row * 17 + j * 9) * .58);
          water.fillStyle = row % 4 ? rgba(mood.glint[0], (.5 - p * .21) * mood.glintAlpha) : rgba(mood.glint[1], (.78 - p * .28) * mood.glintAlpha);
          water.fillRect(x - len / 2, y, len, .7 + p * 1.35);
          if (row % 5 === 0 && j === 0) glints.push({x: x - len / 2, y: y, w: len, p: p});
        }
      }
    }
    function renderVessel(t) {
      ctx.save();
      ctx.translate(boatX, boatY);
      ctx.scale(boatScale, boatScale);
      ctx.translate(-143, -94);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // A restrained, broken wake and the vessel's heavy reflection.
      ctx.globalAlpha = .25;
      ellipse(133, 100, 133, 4, '#102f3b');
      ctx.globalAlpha = .42;
      line([[-80, 97], [-22, 96], [13, 97]], '#d0ddd0', 1);
      line([[-126, 102], [-43, 101], [-8, 102]], '#a7cbc3', .6);
      line([[-58, 106], [15, 103], [68, 104]], '#aacac0', .65);
      ctx.globalAlpha = 1;
      path('M9 72 Q114 78 257 69 L277 63 L266 82 Q254 92 229 94 L37 94 Q18 91 9 72Z', '#173e46', '#143436', 1.1);
      path('M12 73 Q146 80 275 65L271 73Q141 87 20 80Z', '#ead7ad', ink, .6);
      path('M24 86Q137 91 263 81L257 85Q133 96 33 91Z', '#784c3e');
      line([[28, 87], [87, 91], [229, 90], [260, 83]], '#a08457', .65);
      path('M27 71L27 53L242 53L250 70Z', paper, ink, .85);
      path('M37 51L39 35L222 35L233 51Z', '#ebd7aa', ink, .85);
      // Deep shadow within each open promenade.
      path('M31 56H238L244 69H31Z', '#27494a');
      path('M43 39H220L227 49H40Z', '#365354');
      for (let i = 0; i < 16; i++) {
        const x = 38 + i * 12.5;
        ctx.fillStyle = i % 5 === 1 ? '#48676a' : '#c8ad76';
        ctx.fillRect(x, 58, 7, 9);
        line([[x + 3.5, 58], [x + 3.5, 67]], '#254749', .65);
      }
      for (let x = 49; x < 215; x += 13) {
        ctx.fillStyle = '#b2a579'; ctx.fillRect(x, 40, 8, 8);
        line([[x + 4, 40], [x + 4, 48]], '#344e48', .65);
      }
      for (let x = 40; x < 236; x += 13) line([[x, 55], [x, 71]], paper, 1.5);
      for (let x = 46; x < 220; x += 13) line([[x, 38], [x, 50]], '#ead8b0', 1.25);
      path('M22 52Q132 54 246 51L246 54L22 55Z', '#f5e7c4', ink, .65);
      path('M34 34L224 34L230 37L33 37Z', '#f0dfbc', ink, .75);
      [49, 69].forEach(y => {
        line([[29, y], [239, y]], '#eddfb9', 1);
        line([[29, y - 4], [238, y - 4]], '#b4ae8c', .5);
        for (let x = 30; x < 240; x += 5) line([[x, y - 4], [x, y]], '#b4ae8c', .45);
      });
      path('M180 33L180 23L211 23L221 33Z', '#f4e3bd', ink, .8);
      path('M176 23L213 23L216 25L176 25Z', '#45605a', ink, .7);
      [184, 193, 202].forEach(x => { ctx.fillStyle = '#294a4c'; ctx.fillRect(x, 26, 6, 5); });
      path('M115 34L113 15L130 15L134 34Z', warm, ink, .85);
      path('M112 14L131 14L132 19L113 19Z', '#203e3e', ink, .65);
      path('M114 23L132 23L133 27L115 27Z', '#574f36');
      line([[117, 20], [119, 33]], '#e1bd78', .85);
      // Foremast, rigging, and the small Turkish flag.
      line([[69, 34], [69, 3]], ink, .9);
      line([[65, 8], [75, 8]], ink, .6);
      line([[69, 9], [37, 34]], '#586252', .45);
      line([[69, 9], [109, 34]], '#586252', .45);
      line([[202, 23], [202, 5]], ink, .75);
      line([[202, 8], [235, 51]], '#586252', .45);
      const flutter = Math.sin(t * 1.8) * .6;
      path(`M70 4Q76 ${2 + flutter} 83 5L82 12Q76 ${9 + flutter} 70 10Z`, '#ac4c3c', '#8c4436', .45);
      ellipse(75.3, 7.4, 1.8, 1.8, '#f1dfb7');
      ellipse(76, 7, 1.5, 1.6, '#ac4c3c');
      path('M79 6.5l.3.6.7.1-.5.5.1.7-.6-.3-.6.3.2-.7-.6-.5.7-.1Z', '#f1dfb7');
      [57, 97, 159, 217].forEach(x => {
        ellipse(x, 52.5, 3, 3, '#b76548', ink, .5);
        ellipse(x, 52.5, 1.55, 1.55, '#e5dbb7');
        line([[x - 2, 50.5], [x - 1, 51.5]], '#f1dfb7', .9);
        line([[x + 1, 53.5], [x + 2, 54.5]], '#f1dfb7', .9);
      });
      [82, 172].forEach(x => {
        ctx.fillStyle = paper; ctx.fillRect(x, 57, 8, 14);
        line([[x + 4, 58], [x + 4, 70]], '#7a856b', .6);
      });
      [45, 76, 107, 138, 169, 200, 231].forEach(x => ellipse(x, 81, 1.8, 1.4, '#baa77a', ink, .35));
      line([[20, 69], [20, 64], [26, 64]], ink, .8);
      line([[251, 68], [251, 61], [258, 61]], ink, .8);
      [45, 90, 151].forEach(x => line([[x, 33], [x, 29], [x + 6, 29]], ink, .65));
      path('M139 31q8-7 17 0Z', '#cbb787', ink, .6);
      line([[138, 32], [158, 32]], ink, .6);
      ctx.restore();
    }
    function distantBoat(t) {
      const x = w * .52 + Math.sin(t * .015) * w * .009;
      const y = horizon + (h - horizon) * .135;
      const s = Math.max(.13, Math.min(.29, w / 5400));
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.globalAlpha = .75;
      path('M-47 0H49L39 9H-34Z', '#2d5558');
      path('M-31-9H33L38 0H-36Z', mood.dark ? '#46646a' : '#d3c9a8');
      ctx.fillStyle = mood.dark ? '#ffd08a' : '#405e5b'; ctx.fillRect(-20, -7, 39, 4);
      ctx.fillStyle = '#8f855d'; ctx.fillRect(-7, -19, 7, 10);
      line([[-17, -9], [-17, -24]], '#4e6762', 1);
      line([[-65, 12], [42, 12]], '#c9d6bb', 1.2);
      ctx.restore();
    }
    function resize(width, height, horizonY, sunX) {
      mood = window.mood || mood;
      w = Math.max(1, width); h = Math.max(1, height);
      horizon = horizonY == null ? h * .68 : horizonY <= 1 ? h * horizonY : horizonY;
      sun = sunX == null ? w * (w < 700 ? .662 : .626) : sunX <= 1 ? sunX * w : sunX;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      bed.width = canvas.width; bed.height = canvas.height;
      const funnelLimit = w > h && h < 600 ? .72 : .74;
      boatScale = Math.min(w * (w < 700 ? .5 : .245) / 268, (h * (.855 - funnelLimit) - 1) / 80);
      boatX = w * (w < 700 ? .37 : .38); boatY = h * .855;
      waterbed();
      // Paint the intricate vessel once at device resolution.
      hull.width = Math.ceil(430 * boatScale * ratio);
      hull.height = Math.ceil(116 * boatScale * ratio);
      hullBrush.setTransform(ratio, 0, 0, ratio, 0, 0);
      hullLeft = 270 * boatScale; hullTop = 94 * boatScale;
      const mainBrush = ctx, savedX = boatX, savedY = boatY;
      ctx = hullBrush; boatX = hullLeft; boatY = hullTop;
      renderVessel(0);
      if (mood.tintAlpha > .01) {
        // Dusk settles on the paint, then the saloon lights come on.
        ctx.save(); ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = rgba(mood.tint, mood.tintAlpha * .82); ctx.fillRect(0, 0, hull.width, hull.height); ctx.restore();
        if (mood.dark) {
          ctx.save(); ctx.translate(boatX, boatY); ctx.scale(boatScale, boatScale); ctx.translate(-143, -94);
          for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 5 === 1 ? '#c98a4e' : i % 3 ? '#ffd48c' : '#ffc06b'; ctx.fillRect(38 + i * 12.5, 58, 3.2, 8.4); ctx.fillRect(41.9 + i * 12.5, 58, 3.1, 8.4); }
          for (let x = 49; x < 215; x += 13) { ctx.fillStyle = x % 3 ? '#ffcf86' : '#f0aa5c'; ctx.fillRect(x, 40.4, 3.6, 7.2); ctx.fillRect(x + 4.5, 40.4, 3.5, 7.2); }
          [184, 193, 202].forEach(x => { ctx.fillStyle = '#ffe2ab'; ctx.fillRect(x, 26.4, 5.4, 4.2); });
          ellipse(69, 3, 1.5, 1.5, '#fff0cc'); ellipse(276, 64, 1.7, 1.7, '#7fd09a');
          ctx.restore();
        }
      }
      ctx = mainBrush; boatX = savedX; boatY = savedY;
      lastFrame = -1;
    }
    function draw(t, drift) {
      t = Number.isFinite(t) ? t : 0; drift = Number.isFinite(drift) ? drift : 0;
      const frame = Math.floor(t * 24);
      if (frame === lastFrame) return;
      lastFrame = frame;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Every moving element stays below the horizon, so the sky is untouched.
      const top = Math.max(0, Math.floor(Math.min(horizon, h * .855 - 96 * boatScale)) - 2);
      ctx.clearRect(0, top, w, h - top);
      ctx.drawImage(bed, 0, top * ratio, bed.width, bed.height - top * ratio, 0, top, w, h - top);
      for (let i = 0; i < glints.length; i++) {
        const g = glints[i];
        const shimmer = Math.sin(t * .8 + i * 2.4);
        ctx.fillStyle = rgba(mood.glint[1], (.13 + (shimmer + 1) * .045) * (.4 + mood.glintAlpha * .6));
        ctx.fillRect(g.x + shimmer * (1.5 + g.p * 4), g.y, g.w, .65 + g.p);
      }
      distantBoat(t);
      boatX = w * (w < 700 ? .37 : .38) + Math.sin(t * .048) * w * .012 - drift * w * .008;
      boatY = h * .855 + Math.sin(t * .61) * .8;
      // Broken hull and window reflections drift with the ferry.
      for (let row = 0; row < 25; row++) {
        const p = row / 25, y = boatY + 4 + p * Math.min(h * .1, 70);
        const wiggle = Math.sin(t * .7 + row * 1.9) * (1 + p * 5);
        ctx.fillStyle = `rgba(13,47,55,${(1 - p) * .23})`;
        ctx.fillRect(boatX - 114 * boatScale + wiggle, y, 224 * boatScale * (1 - p * .35), .9 + p);
        if (row % 3 === 0) {
          ctx.fillStyle = `rgba(255,200,122,${(1 - p) * (mood.dark ? .62 : .24)})`;
          for (let j = 0; j < 6; j++) ctx.fillRect(boatX + (j * 30 - 90) * boatScale + wiggle, y + 1.4, (8 + p * 10) * boatScale, .7);
        }
      }
      ctx.drawImage(hull, boatX - hullLeft, boatY - hullTop, hull.width / ratio, hull.height / ratio);
    }
    return {
      resize: resize,
      draw: draw,
      perch: function () { return { x: boatX - 21 * boatScale, y: boatY - 80 * boatScale }; }
    };
  };
}());
