(() => {
  'use strict';

  let dispose;
  window.mountPlayer = function mountPlayer(list, startIndex = 0) {
    if (dispose) dispose();
    const ids = ['screen', 'frame', 'subtitle', 'toggle', 'prev', 'next', 'current', 'full', 'projector', 'strip', 'count', 'announcement'];
    const el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
    const cleanups = [], thumbs = [], cache = new Map();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const wrap = value => (value % list.length + list.length) % list.length;
    const on = (target, type, handler, options) => {
      if (!target) return;
      target.addEventListener(type, handler, options);
      cleanups.push(() => target.removeEventListener(type, handler, options));
    };
    let index = wrap(startIndex), shown = -1, offset = 0, request = 0;
    let wanted = !motion.matches && list.length > 1;
    const rect = el.projector.getBoundingClientRect();
    let visible = rect.bottom > 0 && rect.top < innerHeight;
    let running = false, loading = false, disposed = false, raf = 0, last = 0, thumbRaf = 0;
    let drag, swipe, suppressStrip = false, suppressScreen = false, lastProgress = '';
    const reel = el.strip.parentElement;

    function progress() {
      const value = Math.min(1, offset / list[shown].duration).toFixed(4);
      if (thumbs[shown] && value !== lastProgress) {
        thumbs[shown].style.setProperty('--shot-progress', value);
        lastProgress = value;
      }
    }

    function load(source, priority = 'auto') {
      if (!source) return Promise.resolve(null);
      if (cache.has(source)) return cache.get(source).ready;
      const image = new Image();
      image.fetchPriority = priority;
      image.decoding = 'async';
      const entry = { image };
      entry.ready = new Promise(resolve => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          document.removeEventListener('visibilitychange', hiddenReady);
          resolve(image.naturalWidth ? image : null);
        };
        const hiddenReady = () => { if (document.hidden && image.complete) finish(); };
        entry.cancel = () => { settled = true; document.removeEventListener('visibilitychange', hiddenReady); resolve(null); };
        document.addEventListener('visibilitychange', hiddenReady);
        image.onload = async () => {
          if (!document.hidden) { try { if (image.decode) await image.decode(); } catch (_) {} }
          finish();
        };
        image.onerror = finish;
        image.src = source;
      });
      cache.set(source, entry);
      return entry.ready;
    }

    function prune() {
      const keep = new Set([list[index]?.src, list[index]?.thumb, list[shown]?.src, list[(index + 1) % list.length]?.src]);
      for (const [source, entry] of cache) {
        if (keep.has(source)) continue;
        entry.cancel();
        entry.image.onload = entry.image.onerror = null;
        entry.image.removeAttribute('src');
        cache.delete(source);
      }
    }

    function preload() {
      if (!wanted || document.hidden || !visible || navigator.connection?.saveData) return;
      load(list[(index + 1) % list.length].src, 'low');
    }

    function thumbnails() {
      thumbRaf = 0;
      if (disposed) return;
      const box = reel.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      thumbs.forEach((shot, n) => {
        const image = shot.firstElementChild;
        if (image.hasAttribute('src')) return;
        const r = shot.getBoundingClientRect();
        if (n !== index && (r.right < box.left - 120 || r.left > box.right + 120)) return;
        image.src = list[n].thumb;
      });
    }

    function queueThumbnails() {
      if (!thumbRaf) thumbRaf = requestAnimationFrame(thumbnails);
    }

    function reveal() {
      if (drag?.active) return;
      const r = thumbs[index].getBoundingClientRect(), box = reel.getBoundingClientRect();
      if (r.left < box.left) reel.scrollLeft -= box.left - r.left + 8;
      else if (r.right > box.right) reel.scrollLeft += r.right - box.right + 8;
      thumbnails();
    }

    function subtitle(value) {
      const split = value.indexOf('; ');
      if (split < 0) { el.subtitle.textContent = value; return; }
      const second = document.createElement('span');
      second.style.display = 'block';
      second.textContent = value.slice(split + 2);
      el.subtitle.replaceChildren(document.createTextNode(value.slice(0, split + 2)), second);
    }

    function identify(scene, target) {
      subtitle(scene.subtitle);
      el.current.textContent = scene.label;
      el.current.href = el.screen.href = scene.url;
      el.current.setAttribute('aria-label', scene.label);
      el.screen.setAttribute('aria-label', scene.subtitle === scene.title ? scene.label : `${scene.label}. ${scene.subtitle}`);
      el.count.textContent = `${String(target + 1).padStart(2, '0')} / ${list.length}`;
    }

    async function render(announce = false) {
      const scene = list[index];
      const ticket = ++request, target = index;
      loading = true;
      sync();
      // The initial deep link and subtitle are usable even on a slow connection.
      if (shown < 0) identify(scene, target);
      const ready = load(scene.src, 'high');
      reveal();
      prune();
      let prepared = await ready;
      if (disposed || ticket !== request) return;
      if (!prepared && scene.thumb && scene.thumb !== scene.src) prepared = await load(scene.thumb);
      if (disposed || ticket !== request) return;
      if (shown >= 0) identify(scene, target);
      shown = target;
      lastProgress = '';
      offset = 0;
      el.frame.style.objectPosition = scene.position;
      el.frame.alt = scene.alt;
      el.frame.style.visibility = prepared ? '' : 'hidden';
      if (prepared) el.frame.src = prepared.src;
      else el.frame.removeAttribute('src');
      el.projector.dataset.scene = scene.id;
      thumbs.forEach((shot, n) => {
        shot.classList.toggle('is-active', n === target);
        shot.tabIndex = n === target ? 0 : -1;
        if (n === target) shot.setAttribute('aria-current', 'true');
        else shot.removeAttribute('aria-current');
      });
      progress();
      if (announce) el.announcement.textContent = `${target + 1} of ${list.length}, ${scene.title}`;
      loading = false;
      document.dispatchEvent(new CustomEvent('scenechange', { detail: { index: target, scene, image: prepared, loaded: Boolean(prepared) } }));
      sync();
      prune();
      preload();
    }

    function tick(now) {
      if (!running || disposed) return;
      offset += Math.min(.25, Math.max(0, now - last) / 1000);
      last = now;
      if (offset >= list[shown].duration) {
        index = wrap(shown + 1);
        render();
        return;
      }
      progress();
      raf = requestAnimationFrame(tick);
    }

    function sync() {
      const next = wanted && list.length > 0 && !loading && !document.hidden && visible;
      if (next !== running) {
        running = next;
        cancelAnimationFrame(raf);
        if (running) { last = performance.now(); raf = requestAnimationFrame(tick); }
      }
      if (el.toggle) {
        el.toggle.dataset.playing = String(wanted);
        el.toggle.setAttribute('aria-label', wanted ? 'pause' : 'play');
        el.toggle.title = wanted ? 'pause (space)' : 'play (space)';
      }
    }
    function pause() { wanted = false; sync(); }
    function play() { wanted = true; sync(); preload(); }
    function jump(value) { pause(); index = wrap(value); render(true); }

    if (el.strip) {
      el.strip.replaceChildren();
      list.forEach((scene, n) => {
        const shot = document.createElement('button'), image = document.createElement('img');
        shot.type = 'button';
        shot.className = 'shot';
        shot.tabIndex = n === index ? 0 : -1;
        shot.dataset.scene = scene.id;
        shot.title = scene.label;
        shot.setAttribute('aria-label', `${n + 1}, ${scene.label}`);
        image.alt = '';
        image.decoding = 'async';
        image.draggable = false;
        image.style.objectPosition = scene.thumbPosition || scene.position || '50% 50%';
        image.onerror = () => { image.style.visibility = 'hidden'; };
        shot.append(image);
        el.strip.append(shot);
        thumbs.push(shot);
        on(shot, 'click', event => {
          if (event.detail && suppressStrip) { event.preventDefault(); return; }
          jump(n);
        });
      });
      on(el.strip, 'focusin', event => { if (event.target.closest?.('.shot')) pause(); });
      on(reel, 'scroll', queueThumbnails, { passive: true });
      on(window, 'scroll', queueThumbnails, { passive: true });
      on(window, 'resize', queueThumbnails, { passive: true });
      on(el.strip, 'dragstart', event => event.preventDefault());
      on(el.strip, 'pointerdown', event => {
        suppressStrip = false;
        if (event.pointerType === 'touch') pause();
        if (!event.isPrimary || event.button !== 0 || !['mouse', 'pen'].includes(event.pointerType)) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: reel.scrollLeft, active: false };
      });
      on(window, 'pointermove', event => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        if (!drag.active) {
          if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
          drag.active = true;
          el.strip.classList.add('is-dragging');
          try { el.strip.setPointerCapture?.(drag.id); } catch (_) {}
        }
        event.preventDefault();
        reel.scrollLeft = drag.left - dx;
        queueThumbnails();
      }, { passive: false });
      function endDrag(event) {
        if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id)) return;
        const id = drag.id;
        suppressStrip = drag.active;
        drag = null;
        el.strip.classList.remove('is-dragging');
        try { if (el.strip.hasPointerCapture?.(id)) el.strip.releasePointerCapture(id); } catch (_) {}
      }
      on(window, 'pointerup', endDrag);
      on(window, 'pointercancel', endDrag);
      on(window, 'blur', endDrag);
      on(el.strip, 'lostpointercapture', endDrag);
    }
    on(el.toggle, 'click', () => wanted ? pause() : play());
    on(el.prev, 'click', () => jump(index - 1));
    on(el.next, 'click', () => jump(index + 1));
    on(document, 'keydown', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !visible || event.target.isContentEditable) return;
      const target = event.target, control = target.closest?.('input, textarea, select, button, a, [role="textbox"]');
      const inPlayer = el.projector?.contains(target), shot = target.closest?.('.shot');
      const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      if (control && !(inPlayer && arrow) && !(target === el.screen && (event.code === 'Space' || event.key === ' '))) return;
      if (arrow) {
        event.preventDefault();
        jump(index + (event.key === 'ArrowLeft' ? -1 : 1));
        if (shot) thumbs[index]?.focus({ preventScroll: true });
      } else if (event.code === 'Space' || event.key === ' ') {
        event.preventDefault();
        wanted ? pause() : play();
      }
    });
    // Only cancel the click belonging to this swipe. A new tap is intentional.
    on(el.screen, 'pointerdown', event => {
      suppressScreen = false;
      if (event.isPrimary && event.button === 0) swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    on(window, 'pointerup', event => {
      if (!swipe || swipe.id !== event.pointerId) return;
      const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        suppressScreen = true;
        jump(index + (dx < 0 ? 1 : -1));
      }
    });
    on(window, 'pointercancel', () => { swipe = null; });
    on(window, 'blur', () => { swipe = null; });
    on(el.screen, 'dragstart', event => event.preventDefault());
    on(el.screen, 'click', event => {
      if (event.detail && suppressScreen) { event.preventDefault(); event.stopPropagation(); }
    }, true);
    let expanded = false, restoreFocus;
    const inerted = new Map();
    const isFull = () => Boolean(document.fullscreenElement === el.projector || el.projector?.classList.contains('is-full'));
    function fullLabel() {
      const active = isFull();
      if (active !== expanded) {
        expanded = active;
        if (active) {
          let branch = el.projector;
          while (branch && branch !== document.body) {
            for (const sibling of branch.parentElement?.children || []) {
              if (sibling === branch || ['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)) continue;
              inerted.set(sibling, sibling.inert);
              sibling.inert = true;
            }
            branch = branch.parentElement;
          }
          el.full?.focus({ preventScroll: true });
        } else {
          inerted.forEach((value, node) => { node.inert = value; });
          inerted.clear();
          if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
          restoreFocus = null;
        }
      }
      if (el.full) {
        const label = active ? 'exit fullscreen' : 'fullscreen';
        el.full.title = label;
        el.full.setAttribute('aria-label', label);
      }
      queueThumbnails();
    }
    function exitFallback() {
      el.projector?.classList.remove('is-full');
      fullLabel();
    }
    on(el.full, 'click', async () => {
      if (el.projector?.classList.contains('is-full')) return exitFallback();
      if (document.fullscreenElement) {
        try { await document.exitFullscreen(); } catch (_) {}
        return;
      }
      restoreFocus = document.activeElement;
      try {
        if (!el.projector?.requestFullscreen || document.fullscreenEnabled === false) throw new Error();
        await el.projector.requestFullscreen();
        fullLabel();
      } catch (_) {
        el.projector?.classList.add('is-full');
        fullLabel();
      }
    });
    if (el.full) el.full.hidden = false;
    on(document, 'fullscreenchange', fullLabel);
    on(document, 'keydown', event => {
      if (!isFull()) return;
      if (event.key === 'Escape' && el.projector.classList.contains('is-full')) {
        event.preventDefault();
        exitFallback();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = [...el.projector.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(node => node.tabIndex >= 0 && !node.hidden && node.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first) return;
      if (!el.projector.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    on(document, 'focusin', event => {
      if (isFull() && !el.projector.contains(event.target)) el.full?.focus({ preventScroll: true });
    });
    on(document, 'visibilitychange', () => { sync(); if (!document.hidden) { queueThumbnails(); preload(); } });
    on(window, 'pageshow', () => { sync(); queueThumbnails(); });
    on(motion, 'change', event => { if (event.matches) pause(); });
    if (el.projector && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); if (visible) { queueThumbnails(); preload(); } });
      observer.observe(el.projector);
      cleanups.push(() => observer.disconnect());
    }
    dispose = () => {
      disposed = true;
      el.projector?.classList.remove('is-full');
      inerted.forEach((value, node) => { node.inert = value; });
      inerted.clear();
      request++;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(thumbRaf);
      cleanups.forEach(cleanup => cleanup());
      cache.forEach(entry => { entry.cancel(); entry.image.onload = entry.image.onerror = null; entry.image.removeAttribute('src'); });
      cache.clear();
    };
    fullLabel();
    render();
    return { jump, pause, play, get index() { return index; }, get playing() { return running; } };
  };
})();
