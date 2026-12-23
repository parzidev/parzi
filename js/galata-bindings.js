(() => {
  'use strict';

  // Local edition covers with cloth spines and page blocks.
  const editions = [
    ['#243d4b', '#d8c69e', 0.38], ['#493d39', '#cdb894', 0.34],
    ['#454d43', '#d5c5a1', 0.48], ['#72634c', '#e0cda5', 0.33],
    ['#3a5150', '#d5c3a0', 0.42], ['#304854', '#d5b984', 0.55],
    ['#4c3941', '#dbc49b', 0.43], ['#ad936b', '#403c32', 0.34],
    ['#555557', '#ded0af', 0.35], ['#5d5140', '#e0c796', 0.37],
    ['#394b3f', '#d7c295', 0.44], ['#704e4d', '#e1c9a5', 0.42],
    ['#615c4b', '#e0cba2', 0.40], ['#675441', '#e0ca9f', 0.48],
    ['#753632', '#f2d4a3', 0.31], ['#55394a', '#ebcba6', 0.42],
    ['#4a4940', '#e1cda9', 0.36], ['#30483e', '#dfc79f', 0.35],
    ['#495655', '#ebd7ac', 0.38], ['#654b35', '#ecd4ad', 0.57],
    ['#305243', '#dbcbab', 0.42], ['#53445c', '#e0cbae', 0.36],
    ['#775030', '#f4d8a2', 0.43], ['#4c5144', '#eddbb6', 0.39],
    ['#764333', '#f0d4ab', 0.44], ['#273f55', '#dbcbaa', 0.49],
    ['#693334', '#ecd4ab', 0.62]
  ];

  // Plain boards follow the printed fronts. Shelf spines keep their own cloth colors.
  const boardColors = [
    '#090909', '#542d2a', '#746f6a', '#f8f7f5', '#155d83', '#0e1c23', '#362e2d',
    '#2b2c2c', '#62b9c8', '#000f1c', '#101010', '#c2c7cb', '#63829e', '#091633',
    '#bc151d', '#281a2d', '#f7f6f2', '#090909', '#071111', '#101010',
    '#009555', '#532f73', '#5b3722', '#faf9f6', '#f7f6f4', '#101939', '#9c2125'
  ];

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function texture(c) {
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 2;
    return t;
  }

  function cloth(ctx, w, h, color, seed) {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    // Fine deterministic crossed threads catch the light without a noisy bitmap.
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = x % 9 ? 'rgba(255,245,220,.025)' : 'rgba(0,0,0,.04)';
      ctx.fillRect(x, 0, 1, h);
    }
    for (let y = seed % 4; y < h; y += 4) {
      ctx.fillStyle = y % 12 ? 'rgba(255,245,225,.018)' : 'rgba(0,0,0,.035)';
      ctx.fillRect(0, y, w, 1);
    }
  }

  function line(ctx, points) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
  }

  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }

  function upper(text, book) {
    return String(text || '').toLocaleUpperCase(book.lang || 'en');
  }

  function wrapped(ctx, text, maxWidth, maxSize, maxLines) {
    let size = maxSize, lines;
    do {
      ctx.font = `${size}px Georgia, serif`;
      lines = [''];
      String(text || '').split(/\s+/).forEach(word => {
        const i = lines.length - 1, next = (lines[i] + ' ' + word).trim();
        if (lines[i] && ctx.measureText(next).width > maxWidth) lines.push(word); else lines[i] = next;
      });
      if (lines.length <= maxLines && lines.every(s => ctx.measureText(s).width <= maxWidth)) break;
      size -= 2;
    } while (size > 18);
    return { lines, size };
  }

  function editionId(book) {
    return 1 + ((Math.max(1, Number(book.id) || 1) - 1) % editions.length);
  }

  function style(book) {
    const edition = editions[editionId(book) - 1];
    return { color: edition[0], depth: edition[2] };
  }

  function coverRatio(book) {
    const ratio = Number(book.coverRatio);
    return Number.isFinite(ratio) && ratio > 0 ? ratio : 1.95 / 3;
  }

  function coverSource(book) {
    if (typeof book.cover !== 'string' || !book.cover.trim()) return null;
    try {
      const url = new URL(book.cover, document.baseURI);
      return url.origin === location.origin && /^https?:$/.test(url.protocol) ? url.href : null;
    } catch { return null; }
  }

  function coverPlaceholder(book, loading = false) {
    const c = canvas(Math.round(768 * coverRatio(book)), 768), ctx = c.getContext('2d');
    ctx.fillStyle = '#eee9df'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#514c43'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const title = wrapped(ctx, book.title, c.width - 64, 34, 4);
    ctx.font = `${title.size}px Georgia, serif`;
    title.lines.forEach((text, i) => ctx.fillText(text, c.width / 2, 310 + i * title.size * 1.2));
    ctx.font = '22px sans-serif';
    ctx.fillText(loading ? 'Loading cover…' : 'Cover unavailable', c.width / 2, 570, c.width - 48);
    return c;
  }

  function jacket(book) {
    const source = coverSource(book), c = coverPlaceholder(book, !!source);
    c.className = 'cover-jacket';
    c.style.aspectRatio = String(coverRatio(book));
    if (source) {
      const image = new Image();
      image.onload = () => {
        c.width = image.naturalWidth; c.height = image.naturalHeight;
        c.style.aspectRatio = String(c.width / c.height);
        c.getContext('2d').drawImage(image, 0, 0);
      };
      image.onerror = () => {
        const fallback = coverPlaceholder(book);
        c.getContext('2d').drawImage(fallback, 0, 0, c.width, c.height);
      };
      image.src = source;
    }
    return c;
  }

  function spineCanvas(book, small = false) {
    const id = editionId(book), colors = editions[id - 1];
    const c = canvas(small ? 96 : 192, small ? 384 : 768), ctx = c.getContext('2d');
    ctx.scale(c.width / 192, c.height / 768); cloth(ctx, 192, 768, colors[0], id);
    ctx.strokeStyle = colors[1]; ctx.fillStyle = colors[1]; ctx.lineWidth = 2;
    // Tooling, raised-band lines and a small printer's device distinguish each spine.
    if (id % 3 === 0) { ctx.strokeRect(13, 20, 166, 728); }
    for (const y of [42, 52, 710, 720]) line(ctx, [[18, y], [174, y]]);
    if (id % 2) { line(ctx, [[25, 68], [167, 68]]); line(ctx, [[25, 694], [167, 694]]); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(96, 382); ctx.rotate(Math.PI / 2);
    const title = upper(book.title, book), author = upper(book.author, book);
    let titleSize = 35;
    do { ctx.font = `${id % 4 === 2 ? 'italic ' : ''}${titleSize}px Georgia, serif`; if (ctx.measureText(title).width <= 500) break; titleSize--; } while (titleSize > 17);
    ctx.fillText(title, 0, -21, 500);
    let authorSize = 23;
    do { ctx.font = `${authorSize}px Georgia, serif`; if (ctx.measureText(author).width <= 480) break; authorSize--; } while (authorSize > 14);
    ctx.fillText(author, 0, 27, 480);
    ctx.restore();
    ctx.lineWidth = 1.5; circle(ctx, 96, 106, 19);
    line(ctx, [[85, 106], [96, 95], [107, 106], [96, 117], [85, 106]]);
    ctx.font = '19px Georgia, serif'; ctx.fillText(String(book.id), 96, 660);
    return c;
  }

  function pages(small) {
    const c = canvas(small ? 128 : 256, small ? 128 : 256), ctx = c.getContext('2d');
    ctx.fillStyle = '#e4d7bc'; ctx.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y += 2) {
      ctx.fillStyle = y % 10 ? 'rgba(124,101,69,.12)' : 'rgba(102,77,48,.24)';
      ctx.fillRect(0, y, c.width, 1);
    }
    return texture(c);
  }

  function create(book, options = {}) {
    const id = 1 + ((Number(book.id) || 1) - 1) % editions.length;
    const colors = editions[id - 1], d = colors[2], small = !!options.small;
    const group = new THREE.Group(); group.userData.depth = d;
    const material = (color, map) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: 0.9 });
    const boardColor = book.cover && boardColors[book.id - 1];
    const clothMat = material(boardColor ? new THREE.Color(boardColor).convertSRGBToLinear() : colors[0]);
    const paperMat = material('#f4ead5', pages(small));
    const source = coverSource(book);
    // Unlit sRGB artwork preserves the printed cover's colors under the scene lights.
    const frontMat = new THREE.MeshBasicMaterial({ map: texture(coverPlaceholder(book, !!source)), toneMapped: false });
    if (source) {
      const image = new Image();
      image.onload = () => {
        if (group.userData.disposed) return;
        const map = new THREE.Texture(image);
        map.encoding = THREE.sRGBEncoding; map.anisotropy = 2; map.needsUpdate = true;
        frontMat.map.dispose(); frontMat.map = map; frontMat.needsUpdate = true;
        options.onLoad?.(group);
      };
      image.onerror = () => {
        if (group.userData.disposed) return;
        frontMat.map.dispose(); frontMat.map = texture(coverPlaceholder(book)); frontMat.needsUpdate = true;
        options.onLoad?.(group);
      };
      image.src = source;
    }
    const spineMat = material('#ffffff', texture(spineCanvas(book, small)));
    const add = (geometry, mat, x, y, z) => { const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(x, y, z); group.add(mesh); return mesh; };
    const h = 3, w = h * coverRatio(book), board = 0.045;
    group.userData.width = w; group.userData.height = h;
    // The page block sits just inside the boards; its rounded outer corners remain visible in profile.
    const s = new THREE.Shape(), left = -w / 2 + .07, right = w / 2 - .055, bottom = -h / 2 + .065, top = h / 2 - .065, r = .055;
    s.moveTo(left, bottom); s.lineTo(right - r, bottom); s.quadraticCurveTo(right, bottom, right, bottom + r);
    s.lineTo(right, top - r); s.quadraticCurveTo(right, top, right - r, top); s.lineTo(left, top); s.closePath();
    const pageGeo = new THREE.ExtrudeGeometry(s, { depth: d - board * 2, bevelEnabled: false, curveSegments: small ? 2 : 5 });
    add(pageGeo, paperMat, 0, 0, -d / 2 + board);
    add(new THREE.BoxGeometry(w, h, board), clothMat, 0, 0, d / 2 - board / 2);
    add(new THREE.BoxGeometry(w, h, board), clothMat, 0, 0, -d / 2 + board / 2);
    add(new THREE.PlaneGeometry(w, h), frontMat, 0, 0, d / 2 + .001);
    add(new THREE.BoxGeometry(.09, h, d - .018), clothMat, -w / 2 + .045, 0, 0);
    const sp = add(new THREE.PlaneGeometry(d - .018, h), spineMat, -w / 2 - .001, 0, 0); sp.rotation.y = -Math.PI / 2;
    // Narrow woven headbands, inset between the boards.
    const band = material(colors[1]);
    for (const y of [-h / 2 + .06, h / 2 - .06]) add(new THREE.BoxGeometry(.045, .025, d - .10), band, -w / 2 + .105, y, 0);
    return group;
  }

  function dispose(group) {
    group.userData.disposed = true;
    const geometries = new Set(), materials = new Set(), textures = new Set();
    group.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach(mat => { if (mat) { materials.add(mat); if (mat.map) textures.add(mat.map); } });
    });
    textures.forEach(t => t.dispose()); materials.forEach(m => m.dispose()); geometries.forEach(g => g.dispose());
  }

  window.GalataBindings = { create, dispose, jacket, spineCanvas, style };
})();
