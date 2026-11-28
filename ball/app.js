(() => {
  'use strict';
  const API = 'https://p2p.parzi.dev/ball-api';
  const $ = id => document.getElementById(id);
  const field = $('field'), ball = $('ball'), status = $('status');
  const setup = $('setup'), edge = $('edge');
  const params = new URLSearchParams(location.hash.slice(1));
  const isPhone = params.has('room') && params.has('invite');
  if (isPhone) ball.hidden = true;
  let room, token, after = 0, paired = false, side = 'right', running = true;
  let x = 0, y = 0, vx = 0, vy = 0, dragging = false, lastFrame = 0, samples = [];
  let initialized = false, sending = false;
  let remotePreview = false, lastPreview = 0, lastPreviewY, lastPreviewShape, previewPending, previewFlight, previewTimer, previewTime = 0;
  const shapeNames = {ball:'Top', brick:'Tuğla', cube:'Küp', corner:'L', tee:'T', beam:'Çubuk'};
  const shapeButtons = [...document.querySelectorAll('[data-shape]')];
  let shape = 'ball', sideKnown = !isPhone, taking = false;

  function setShape(next = 'ball') {
    shape = Object.hasOwn(shapeNames,next) ? next : 'ball';
    ball.dataset.shape = shape;
    ball.setAttribute('aria-label', `${shapeNames[shape]}; ok tuşlarıyla hareket ettir`);
    shapeButtons.forEach(button => {
      const selected = button.dataset.shape === shape;
      button.setAttribute('aria-pressed', selected);
      button.classList.toggle('selected', selected);
    });
  }
  async function pickShape(next) {
    if (taking || sending || dragging || (!ball.hidden && remotePreview)) return;
    if (isPhone && (!paired || !sideKnown)) return;
    if (ball.hidden) {
      if (!paired) return;
      taking = true;
      try { await postEvent('take', {}); }
      catch (_) { return; }
      finally { taking = false; }
      remotePreview = false;
      ball.hidden = false;
      center();
    }
    setShape(next);
    const {w,h,d,dh} = dimensions();
    x = Math.max(0, Math.min(w-d,x));
    y = Math.max(0, Math.min(h-dh,y));
    paint();
    if (lastPreview) syncEdge();
  }
  const size = () => ball.offsetWidth;
  const dimensions = () => ({ w: field.clientWidth, h: field.clientHeight, d: size(), dh: ball.offsetHeight });
  function paint() { ball.style.transform = `translate(${x}px, ${y}px)`; }
  function center() { const {w,h,d,dh} = dimensions(); x = (w-d)/2; y = (h-dh)/2; vx = vy = 0; paint(); }
  function updateEdge() { edge.classList.toggle('left', side === 'left'); $('edge-label').textContent = isPhone ? '' : (side === 'left' ? 'TELEFON ←' : 'TELEFON →'); }
  async function request(path, options = {}) {
    const headers = { ...(options.body ? {'Content-Type':'application/json'} : {}), ...(token ? {'Authorization': `Bearer ${token}`} : {}) };
    const response = await fetch(API + path, {...options, headers});
    if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
    return response.json();
  }
  async function start() {
    $('retry').hidden = true;
    token = undefined; after = 0; paired = false; remotePreview = false; lastPreview = 0;
    if (!isPhone) { ball.hidden = false; setShape(); center(); }
    status.textContent = 'Bağlanıyor';
    try {
      if (isPhone) {
        room = params.get('room');
        const result = await request(`/rooms/${encodeURIComponent(room)}/join`, {method:'POST', body:JSON.stringify({invite:params.get('invite')})});
        token = result.token;
        history.replaceState(null, '', location.pathname + location.search);
        paired = true; status.textContent = 'Bağlandı';
        ball.hidden = true;
      } else {
        setup.hidden = false;
        const result = await request('/rooms', {method:'POST', body:'{}'});
        room = result.room; token = result.token;
        const url = new URL(location.href); url.hash = new URLSearchParams({room, invite:result.invite}).toString();
        $('qr').replaceChildren();
        if (typeof qrcode !== 'function') throw new Error('QR unavailable');
        const code = qrcode(0, 'M');
        code.addData(url.href); code.make();
        const count = code.getModuleCount(), scale = Math.max(3, Math.floor(232 / (count + 8)));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = (count + 8) * scale;
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = '#292a24';
        for (let row = 0; row < count; row++) {
          for (let col = 0; col < count; col++) {
            if (code.isDark(row, col)) context.fillRect((col + 4) * scale, (row + 4) * scale, scale, scale);
          }
        }
        $('qr').append(canvas);
        status.textContent = 'Telefon bekleniyor';
      }
      updateEdge();
      poll();
    } catch (error) {
      status.textContent = isPhone && [401, 403, 404, 409, 410].includes(error.status) ? 'Yeni QR kodu gerekli' : 'Bağlantı kurulamadı';
      $('retry').hidden = isPhone && [401, 403, 404, 409, 410].includes(error.status); setup.hidden = isPhone;
      console.error(error);
    }
  }
  async function poll() {
    while (running && token) {
      try {
        const data = await request(`/rooms/${encodeURIComponent(room)}/events?after=${after}`);
        for (const event of data.events) {
          after = Math.max(after, Number(event.id));
          if (event.type === 'joined' && !isPhone) {
            paired = true; setup.hidden = true; status.textContent = 'Bağlandı';
            await postEvent('side', {direction: side === 'right' ? 1 : -1});
          }
          if (event.type === 'side' && isPhone) {
            side = event.payload.direction > 0 ? 'left' : 'right';
            sideKnown = true;
            updateEdge();
          }
          if (event.type === 'take') {
            dragging = false; vx = vy = 0; lastPreview = 0; previewPending = undefined;
            remotePreview = true; ball.hidden = true;
          }
          if (event.type === 'preview') receivePreview(event.payload);
          if (event.type === 'ball') receive(event.payload);
        }
      } catch (error) {
        if (error.status === 404 || error.status === 401 || error.status === 403 || error.status === 409 || error.status === 410) {
          token = undefined; paired = false; status.textContent = isPhone ? 'Yeni QR kodu gerekli' : 'Bağlantı sona erdi'; $('retry').hidden = isPhone; return;
        }
        status.textContent = 'Bağlantı bekleniyor'; await new Promise(resolve => setTimeout(resolve, 1500)); continue;
      }
      if (paired) status.textContent = 'Bağlandı';
      await new Promise(resolve => setTimeout(resolve, paired ? 100 : 300));
    }
  }
  function placeOnArrival(normalizedY, fromLeft, fraction) {
    ball.hidden = false;
    const {w,h,d,dh} = dimensions();
    side = fromLeft ? 'left' : 'right';
    updateEdge();
    x = fromLeft ? (fraction - 1) * d : w - fraction * d;
    y = Math.max(0, Math.min(h-dh, normalizedY * h - dh/2));
    paint();
  }

  function receivePreview({y, fraction, direction, shape: incomingShape}) {
    remotePreview = true;
    if (!fraction) { ball.hidden = true; return; }
    sideKnown = true;
    setShape(incomingShape);
    placeOnArrival(y, direction > 0, fraction);
  }

  function receive({y, vx: incomingX, vy: incomingY, shape: incomingShape}) {
    if (![incomingX,incomingY,y].every(Number.isFinite)) return;
    remotePreview = false;
    sideKnown = true;
    setShape(incomingShape);
    placeOnArrival(y, incomingX > 0, 1);
    vx = incomingX; vy = incomingY; dragging = false;
  }

  function normalizedHeight() {
    const {h,dh} = dimensions();
    return Math.max(0, Math.min(1, (y+dh/2)/h));
  }

  function postEvent(type, payload) {
    return request(`/rooms/${encodeURIComponent(room)}/events`, {
      method:'POST', body:JSON.stringify({type,payload})
    });
  }

  function flushPreview() {
    if (previewTimer || previewFlight || !previewPending || sending) return;
    const delay = Math.max(0, 115 - (performance.now() - previewTime));
    if (delay > 0) {
      previewTimer = setTimeout(() => { previewTimer = undefined; flushPreview(); }, delay);
      return;
    }
    const payload = previewPending;
    previewPending = undefined;
    previewTime = performance.now();
    previewFlight = postEvent('preview', payload).catch(() => {}).finally(() => {
      previewFlight = undefined;
      flushPreview();
    });
  }

  function syncEdge() {
    if (!paired || remotePreview || sending) return;
    const {w,d} = dimensions();
    const direction = side === 'right' ? 1 : -1;
    const past = direction > 0 ? x + d - w : -x;
    const fraction = Math.max(0, Math.min(1, past/d));
    if (fraction === 1) {
      if (dragging) vx = direction * Math.max(80, Math.abs(vx));
      send();
      return;
    }
    if (!fraction && !lastPreview) return;
    const height = normalizedHeight();
    if (fraction === lastPreview && height === lastPreviewY && shape === lastPreviewShape) return;
    lastPreview = fraction;
    lastPreviewY = height;
    lastPreviewShape = shape;
    previewPending = {y:height, fraction, direction, shape};
    flushPreview();
  }

  async function send() {
    if (sending || !paired) return;
    sending = true;
    dragging = false;
    previewPending = undefined;
    const payload = {y:normalizedHeight(), vx, vy, shape};
    ball.hidden = true;
    try {
      await previewFlight;
      await postEvent('ball', payload);
      lastPreview = 0;
    } catch (error) {
      ball.hidden = false;
      const {w,d} = dimensions();
      x = side === 'right' ? w-d : 0;
      vx = -vx;
      paint();
      status.textContent = 'Gönderilemedi';
    } finally { sending = false; }
  }
  function frame(time) {
    if (!initialized && field.clientWidth) { center(); initialized = true; }
    const dt = lastFrame ? Math.min((time-lastFrame)/1000, .04) : 0; lastFrame = time;
    if (!dragging && !ball.hidden && !remotePreview) {
      const {w,h,d,dh} = dimensions(); x += vx*dt; y += vy*dt;
      if (y < 0) { y = 0; vy = Math.abs(vy)*.86; } else if (y > h-dh) { y = h-dh; vy = -Math.abs(vy)*.86; }
      if (x < 0 && !(paired && side === 'left')) { x = 0; vx = Math.abs(vx)*.86; }
      if (x > w-d && !(paired && side === 'right')) { x = w-d; vx = -Math.abs(vx)*.86; }
      if (vx || vy) syncEdge();
      const friction = Math.pow(.994, dt*60); vx *= friction; vy *= friction;
      if (Math.abs(vx)<1) vx=0; if (Math.abs(vy)<1) vy=0;
      paint();
    }
    requestAnimationFrame(frame);
  }
  ball.addEventListener('keydown', e => {
    const directions = {ArrowLeft:[-600,0], ArrowRight:[600,0], ArrowUp:[0,-600], ArrowDown:[0,600]};
    if (!directions[e.key] || remotePreview) return;
    e.preventDefault(); [vx,vy] = directions[e.key];
  });
  ball.addEventListener('pointerdown', e => {
    if (remotePreview) return;
    e.preventDefault(); dragging = true; vx = vy = 0; ball.setPointerCapture(e.pointerId);
    const rect = field.getBoundingClientRect(); samples = [{x:e.clientX,y:e.clientY,t:performance.now()}];
    ball.dataset.dx = e.clientX-rect.left-x; ball.dataset.dy = e.clientY-rect.top-y;
  });
  ball.addEventListener('pointermove', e => {
    if (!dragging) return;
    const rect = field.getBoundingClientRect(), {w,h,d,dh} = dimensions();
    const minimum = paired && side === 'left' ? -d : 0;
    const maximum = paired && side === 'right' ? w : w-d;
    x = Math.max(minimum,Math.min(maximum,e.clientX-rect.left-Number(ball.dataset.dx)));
    y = Math.max(0,Math.min(h-dh,e.clientY-rect.top-Number(ball.dataset.dy)));
    const now = performance.now(); samples.push({x:e.clientX,y:e.clientY,t:now}); samples = samples.filter(p => now-p.t < 100);
    const [dragX, dragY] = sampledVelocity(e, now);
    vx = dragX; vy = dragY;
    syncEdge(); paint();
  });
  function release(e) {
    if (!dragging) return; dragging = false;
    const now = performance.now(); samples.push({x:e.clientX,y:e.clientY,t:now});
    [vx,vy] = sampledVelocity(e, now);
  }
  function sampledVelocity(e, now) {
    const first = samples.find(p => now-p.t <= 100);
    if (!first) return [0, 0];
    const dt = Math.max((now-first.t)/1000,.016);
    const limit = speed => Math.max(-2200, Math.min(2200, speed));
    return [limit((e.clientX-first.x)/dt), limit((e.clientY-first.y)/dt)];
  }
  ball.addEventListener('pointerup', release); ball.addEventListener('pointercancel', () => { dragging = false; vx = vy = 0; });
  document.querySelectorAll('[data-side]').forEach(button => button.addEventListener('click', () => {
    side = button.dataset.side;
    document.querySelectorAll('[data-side]').forEach(item => { const selected = item === button; item.classList.toggle('selected',selected); item.setAttribute('aria-pressed',selected); }); updateEdge();
  }));
  shapeButtons.forEach(button => button.addEventListener('click', () => pickShape(button.dataset.shape)));
  setShape();
  $('retry').addEventListener('click', start);
  window.addEventListener('resize', () => { const {w,h,d,dh} = dimensions(); x = Math.max(0,Math.min(w-d,x)); y = Math.max(0,Math.min(h-dh,y)); paint(); });
  requestAnimationFrame(frame); start();
})();
