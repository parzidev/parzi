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

    const [stoneColor, sc] = canvas(2048, 1024, '#9d988b');
    const [stoneHeight, sh] = canvas(2048, 1024, '#626262');
    // Uneven courses and chipped edges give the wall a hand-built surface.
    // Marks that cross the texture edge are repeated on the other side.
    const patches = [
      { x: 330, y: 245, w: 120, h: 55 },
      { x: 1120, y: 610, w: 150, h: 60 },
      { x: 1780, y: 425, w: 100, h: 40 }
    ];
    const polygon = (ctx, points, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath(); ctx.fill();
    };
    let y = 0;
    while (y < 1024) {
      const h = Math.min(1024 - y, 11 + Math.floor(random() * 10));
      let x = 0;
      while (x < 2048) {
        const repair = patches.some(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
        const w = Math.min(2048 - x, repair ? 11 + Math.floor(random() * 11) : 22 + Math.floor(random() * 43));
        const chip = () => 1 + random() * 2.5;
        const left = x + (x === 0 ? 0 : 1), right = x + w - (x + w === 2048 ? 0 : 1);
        const top = y + 1, bottom = y + h - 1;
        const points = [
          [left, top + chip()], [left + chip(), top],
          [left + w * 0.35, top + random() * 2], [right - chip(), top],
          [right, top + chip()], [right - random() * 2, y + h * 0.53],
          [right, bottom - chip()], [right - chip(), bottom],
          [left + w * 0.57, bottom - random() * 2], [left + chip(), bottom],
          [left, bottom - chip()], [left + random() * 2, y + h * 0.43]
        ];
        const tone = Math.floor(random() * 28 - 14);
        const base = repair ? [156, 130, 112] : [190, 183, 166];
        polygon(sc, points, `rgb(${base[0] + tone},${base[1] + tone},${base[2] + tone})`);
        const relief = 155 + Math.floor(random() * 48);
        polygon(sh, points, `rgb(${relief},${relief},${relief})`);
        for (let n = 0; n < 5; n++) {
          const px = x + random() * w, py = y + random() * h;
          sc.fillStyle = random() < 0.5 ? 'rgba(95,88,76,.13)' : 'rgba(242,233,210,.18)';
          sc.fillRect(px, py, 1 + random() * 5, 0.6 + random() * 2);
          sh.fillStyle = random() < 0.5 ? 'rgba(50,50,50,.18)' : 'rgba(245,245,245,.14)';
          sh.fillRect(px, py, 1 + random() * 4, 1);
        }
        // Small fragments partially fill some wider joints.
        if (!repair && random() < 0.12 && w > 30) {
          const fx = x + w * (0.25 + random() * 0.45), fy = y + h - 2;
          const fragment = [[fx, fy], [fx + 2, fy - 2], [fx + 6, fy - 1], [fx + 7, fy + 1], [fx + 1, fy + 1]];
          polygon(sc, fragment, '#aaa392'); polygon(sh, fragment, '#929292');
        }
        x += w;
      }
      y += h;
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
    weather(sc, 2048, 1024, 110, 0.08);
    // Fine pits are independent of the color map and read under raking light.
    for (let i = 0; i < 19000; i++) {
      sh.fillStyle = random() < 0.5 ? 'rgba(34,34,34,.18)' : 'rgba(250,250,250,.12)';
      sh.fillRect(random() * 2048, random() * 1024, 1 + random() * 2, 1);
    }
    // Match the two edges at the cylinder's UV seam.
    const closeSeam = (ctx, width, height) => {
      const edge = ctx.getImageData(0, 0, 1, height);
      ctx.putImageData(edge, width - 1, 0);
    };
    closeSeam(sc, 2048, 1024);
    closeSeam(sh, 2048, 1024);
    const stone = new THREE.MeshStandardMaterial({
      map: texture(stoneColor, true), bumpMap: texture(stoneHeight, false), bumpScale: 0.16,
      roughness: 0.95, metalness: 0
    });

    const [leadColor, lc] = canvas(1024, 1024, '#777c79');
    const [leadHeight, lh] = canvas(1024, 1024, '#858585');
    const panels = 32;
    for (let i = 0; i < panels; i++) {
      const x = i * 32;
      const tone = Math.floor(random() * 18 - 9);
      lc.fillStyle = `rgb(${119 + tone},${124 + tone},${121 + tone})`;
      lc.fillRect(x + 2, 0, 30, 1024);
      lc.fillStyle = 'rgba(46,52,51,.28)'; lc.fillRect(x, 0, 2, 1024);
      lc.fillStyle = 'rgba(220,220,207,.15)'; lc.fillRect(x + 2, 0, 1, 1024);
      lh.fillStyle = '#d0d0d0'; lh.fillRect(x, 0, 3, 1024);
      const offset = (i % 2) * 64;
      for (let y = offset; y < 1024; y += 128) {
        lc.fillStyle = 'rgba(52,57,55,.23)'; lc.fillRect(x + 3, y, 29, 2);
        lh.fillStyle = '#aaa'; lh.fillRect(x + 3, y, 29, 2);
      }
    }
    for (let i = 0; i < 12000; i++) {
      const x = random() * 1024, y = random() * 1024;
      lc.fillStyle = random() < 0.5 ? 'rgba(229,226,208,.07)' : 'rgba(40,45,43,.07)';
      lc.fillRect(x, y, 1 + random() * 5, 1 + random() * 3);
    }
    weather(lc, 1024, 1024, 75, 0.1);
    closeSeam(lc, 1024, 1024);
    closeSeam(lh, 1024, 1024);
    const lead = new THREE.MeshStandardMaterial({
      map: texture(leadColor, true), bumpMap: texture(leadHeight, false), bumpScale: 0.08,
      roughness: 0.86, metalness: 0.25
    });
    return { stone, lead };
  };
})();
