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
    ['#615c4b', '#e0cba2', 0.40], ['#675441', '#e0ca9f', 0.48]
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

  function artwork(ctx, id) {
    // A small, distinct emblem for each story, drawn in a common engraved vocabulary.
    ctx.save(); ctx.translate(256, 455); ctx.lineWidth = 2.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 1) { // Moonlit bridge, waterfront roofs and reflected light
      circle(ctx, 0, -112, 24);
      ctx.globalAlpha = .3;
      for (let i = 0; i < 12; i++) {
        const x = -160 + i * 27, roof = -40 - (i * 17 % 55);
        ctx.fillRect(x, roof, 25, 65 - roof);
        line(ctx, [[x, roof], [x + 12, roof - 13], [x + 25, roof]]);
      }
      ctx.globalAlpha = 1;
      line(ctx, [[-155, 16], [-115, 16], [-95, 3], [95, 3], [115, 16], [155, 16]]);
      line(ctx, [[-145, 30], [-110, 30], [-95, 18], [95, 18], [110, 30], [145, 30]]);
      ctx.beginPath(); ctx.moveTo(-105, 30); ctx.quadraticCurveTo(0, 122, 105, 30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-92, 30); ctx.quadraticCurveTo(0, 99, 92, 30); ctx.stroke();
      for (let x = -90; x <= 90; x += 15) line(ctx, [[x, 3], [x, -7]]);
      for (let i = 0; i < 9; i++) {
        let y = 69 + i * 9, offset = (i % 3) * 13;
        line(ctx, [[-154 + offset, y], [-38 - offset / 2, y]]);
        line(ctx, [[36 + offset / 2, y], [154 - offset, y]]);
        line(ctx, [[-18 - offset / 3, y + 3], [24 + offset / 3, y + 3]]);
      }
    } else if (id === 2) { // descending stair
      line(ctx, [[-100, -105], [-100, 105], [110, 105]]);
      for (let i = 0; i < 6; i++) line(ctx, [[-75 + i * 30, -80 + i * 30], [-45 + i * 30, -80 + i * 30], [-45 + i * 30, -50 + i * 30]]);
      circle(ctx, 72, -75, 12);
    } else if (id === 3) { // window and rain
      line(ctx, [[-83, 100], [-83, -105], [83, -105], [83, 100], [-83, 100], [-83, 0], [83, 0]]);
      line(ctx, [[0, -105], [0, 100]]);
      for (let x = -60; x < 80; x += 28) line(ctx, [[x, -80], [x - 12, -48]]);
      line(ctx, [[-62, 70], [-25, 38], [5, 62], [40, 28], [70, 53]]);
    } else if (id === 4) { // winding path and trees
      ctx.beginPath(); ctx.moveTo(-40, 120); ctx.bezierCurveTo(100, 40, -95, 10, 25, -105); ctx.stroke();
      for (let x of [-105, 94]) { line(ctx, [[x, 90], [x, -60]]); line(ctx, [[x - 34, -25], [x, -83], [x + 34, -25]]); }
    } else if (id === 5) { // imagined city
      for (let i = 0; i < 5; i++) { const x = -120 + i * 48, top = -30 - (i % 3) * 37; line(ctx, [[x, 105], [x, top], [x + 39, top], [x + 39, 105]]); line(ctx, [[x, top], [x + 19, top - 23], [x + 39, top]]); }
      line(ctx, [[-135, 105], [135, 105]]);
    } else if (id === 6) { // A working sailboat on a rough sea
      ctx.globalAlpha = .7;
      ctx.beginPath(); ctx.moveTo(0, -125); ctx.lineTo(3, 30); ctx.lineTo(92, 30); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .35;
      ctx.beginPath(); ctx.moveTo(-7, -103); ctx.lineTo(-83, 30); ctx.lineTo(-7, 30); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      line(ctx, [[-120, 45], [-90, 75], [78, 75], [115, 45], [-120, 45]]);
      line(ctx, [[0, 45], [0, -125], [92, 30], [0, 30], [-83, 30], [0, -103]]);
      for (let i = 0; i < 8; i++) line(ctx, [[8 + i * 8, -93 + i * 15], [8 + i * 8, 23]]);
      for (let i = 0; i < 8; i++) {
        const y = 85 + i * 8, shift = i % 2 ? 15 : 0;
        line(ctx, [[-155, y], [-110 + shift, y - 5], [-65 + shift, y], [-20 + shift, y - 5], [25 + shift, y], [70 + shift, y - 5], [120 + shift, y], [155, y - 4]]);
      }
    } else if (id === 7) { // wolf, moon and plain
      circle(ctx, 60, -75, 35);
      line(ctx, [[-110, 75], [-75, 37], [-48, 32], [-30, -15], [-10, 20], [25, 30], [48, 58], [20, 64], [10, 100]]);
      line(ctx, [[-75, 38], [-90, 100], [-110, 100]]); line(ctx, [[-130, 108], [130, 108]]);
    } else if (id === 8) { // sun and horizon
      circle(ctx, 0, -35, 64); circle(ctx, 0, -35, 78);
      for (let y = 66; y <= 106; y += 13) line(ctx, [[-125, y], [125, y]]);
    } else if (id === 9) { // shuttered room
      line(ctx, [[-100, -105], [100, -105], [100, 100], [-100, 100], [-100, -105]]);
      for (let y = -75; y <= 60; y += 24) line(ctx, [[-75, y], [75, y]]);
      line(ctx, [[-120, 110], [120, 110]]);
    } else if (id === 10) { // egg and emerging bird
      ctx.beginPath(); ctx.ellipse(0, 5, 78, 105, 0, 0, Math.PI * 2); ctx.stroke();
      line(ctx, [[-65, 20], [-35, 5], [-13, 27], [9, 2], [35, 25], [65, 8]]);
      line(ctx, [[-40, -47], [0, -67], [40, -47], [0, -55], [-40, -47]]);
    } else if (id === 11) { // Portrait and its altered reflection
      ctx.strokeRect(-105, -125, 210, 250); ctx.strokeRect(-95, -115, 190, 230);
      ctx.strokeRect(-86, -106, 172, 212);
      ctx.globalAlpha = .3; ctx.fillRect(0, -104, 84, 208); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.ellipse(0, -35, 40, 55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-67, 103); ctx.quadraticCurveTo(-60, 28, -20, 24); ctx.lineTo(0, 40); ctx.lineTo(20, 24); ctx.quadraticCurveTo(60, 28, 67, 103); ctx.stroke();
      line(ctx, [[0, -89], [0, 40]]);
      line(ctx, [[-29, -44], [-12, -47]]); line(ctx, [[12, -46], [29, -42]]);
      line(ctx, [[-19, -13], [0, -9], [19, -14]]);
      for (let i = 0; i < 9; i++) line(ctx, [[6 + i * 4, -82 + i * 3], [6 + i * 4, 4 - i * 2]]);
      for (let i = 0; i < 5; i++) { circle(ctx, -96 + i * 48, -115, 3); circle(ctx, -96 + i * 48, 115, 3); }
    } else if (id === 12) { // clock and flowers
      circle(ctx, 0, -34, 62); line(ctx, [[0, -85], [0, -34], [34, -13]]);
      for (let x of [-77, 77]) { line(ctx, [[x, 112], [x, 30]]); circle(ctx, x, 24, 15); }
      line(ctx, [[-110, 112], [110, 112]]);
    } else if (id === 13) { // cafe table and Paris roofs
      line(ctx, [[-125, -25], [-90, -65], [-55, -25], [-20, -90], [20, -25], [55, -75], [95, -25], [125, -25]]);
      ctx.beginPath(); ctx.ellipse(0, 35, 72, 17, 0, 0, Math.PI * 2); ctx.stroke();
      line(ctx, [[0, 52], [0, 105], [-45, 105], [45, 105]]); line(ctx, [[-15, 10], [-15, 28], [15, 28], [15, 10], [-15, 10]]);
    } else { // stalks and a page
      ctx.strokeRect(-70, -105, 140, 210);
      for (let x of [-35, 0, 35]) { line(ctx, [[x, 75], [x, -65]]); for (let y = -45; y < 40; y += 24) { line(ctx, [[x, y], [x - 13, y - 13]]); line(ctx, [[x, y + 9], [x + 13, y - 4]]); } }
    }
    // Short engraved accents complete each vignette without introducing extra text.
    const details = [
      [[-118,-82],[-106,-82],[-112,-88],[-112,-76]],
      [[55,-30],[78,-30],[78,-15]], [[-48,84],[-20,60],[8,78]],
      [[-108,-8],[-94,-24],[-80,-8]], [[-100,73],[-100,59],[-88,59]],
      [[-103,112],[-70,112]], [[-50,65],[-34,50],[-19,65]],
      [[-100,-98],[-88,-98]], [[-60,82],[60,82]],
      [[-15,-80],[0,-90],[15,-80]], [[-94,-102],[-94,-80]],
      [[-12,-34],[12,-34]], [[44,74],[62,90]], [[-55,88],[55,88]]
    ];
    line(ctx, details[id - 1]);
    ctx.restore();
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

  function backCanvas(book, id, colors, small) {
    const c = canvas(small ? 256 : 512, small ? 384 : 768), ctx = c.getContext('2d');
    ctx.scale(c.width / 512, c.height / 768);
    cloth(ctx, 512, 768, colors[0], id);
    ctx.strokeStyle = colors[1]; ctx.fillStyle = colors[1];
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // A quiet printer's device on the cloth back.
    ctx.globalAlpha = .38;
    ctx.save(); ctx.translate(128, 200); ctx.scale(.5, .5); artwork(ctx, id); ctx.restore();
    ctx.globalAlpha = .65; ctx.lineWidth = 1;
    line(ctx, [[155, 594], [357, 594]]);
    ctx.font = '19px Georgia, serif'; ctx.fillText(upper(book.author, book), 256, 630, 350);
    return c;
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
    const clothMat = material(colors[0]), paperMat = material('#f4ead5', pages(small));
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
    const backMat = material('#ffffff', texture(backCanvas(book, id, colors, small)));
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
    const back = add(new THREE.PlaneGeometry(w, h), backMat, 0, 0, -d / 2 - .001); back.rotation.y = Math.PI;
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
