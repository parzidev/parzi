(() => {
  'use strict';

  let dispose;

  window.mountPlayer = function mountPlayer(scenes, startIndex = 0) {
    if (dispose) dispose();
    const list = Array.isArray(scenes) ? scenes : [];
    const ids = ['screen', 'frame', 'subtitle', 'toggle', 'prev', 'next', 'elapsed', 'duration', 'current', 'full', 'projector', 'strip', 'seek', 'count', 'announcement'];
    const el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
    const cleanups = [];
    const on = (target, event, fn, options) => {
      if (!target) return;
      target.addEventListener(event, fn, options);
      cleanups.push(() => target.removeEventListener(event, fn, options));
    };
    const holds = list.map(scene => Number.isFinite(Number(scene.duration)) && Number(scene.duration) > 0 ? Number(scene.duration) : 5);
    const starts = holds.reduce((times, hold) => [...times, times[times.length - 1] + hold], [0]);
    const total = starts[starts.length - 1];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wrap = value => list.length ? ((Math.trunc(Number(value) || 0) % list.length) + list.length) % list.length : 0;
    let index = wrap(startIndex);
    let offset = 0;
    let wanted = !motion.matches && list.length > 1;
    let visible = !el.projector || (() => {
      const rect = el.projector.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    })();
    let running = false;
    let raf = 0;
    let lastTime = 0;
    let disposed = false;
    let suppressClickUntil = 0;
    let pointer;
    let scrub;
    let suppressShotClickUntil = 0;
    let lastSubtitle;
    let subtitleHidden = false;
    let lastSeekText = '';
    let stripRaf = 0;
    const progressValues = {};
    const thumbs = [];
    const filmsPage = document.body.dataset.page === 'films';
    let frameFailed = false;
    const clock = seconds => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
    const text = (node, value) => { if (node && node.textContent !== value) node.textContent = value; };
    const sceneIdentity = scene => {
      const title = scene.title || scene.alt || 'current scene';
      const subtitle = scene.subtitle || '';
      if (!subtitle) return title;
      return subtitle.toLowerCase().includes(title.toLowerCase()) ? subtitle : `${title}. ${subtitle}`;
    };

    function setSubtitle(value) {
      if (!el.subtitle || lastSubtitle === value) return;
      lastSubtitle = value;
      const split = filmsPage ? value.indexOf('; ') : -1;
      if (split < 0) { text(el.subtitle, value); return; }
      const secondLine = document.createElement('span');
      secondLine.style.display = 'block';
      secondLine.textContent = value.slice(split + 2);
      el.subtitle.replaceChildren(document.createTextNode(value.slice(0, split + 2)), secondLine);
    }

    function setImage(image, scene, thumbnail = false) {
      if (!image) return;
      if (!thumbnail) frameFailed = false;
      image.alt = thumbnail ? '' : (scene.alt || scene.title || '');
      image.style.objectPosition = scene.position || '50% 50%';
      image.style.visibility = '';
      let fallbackUsed = false;
      image.onerror = () => {
        if (!fallbackUsed && scene.fallback && scene.fallback !== scene.src) {
          fallbackUsed = true;
          if (/\/images\/hava\//.test(scene.fallback)) image.style.objectPosition = '50% 41%';
          image.src = scene.fallback;
        } else {
          image.onerror = null;
          if (filmsPage) {
            image.style.visibility = 'hidden';
            if (!thumbnail) {
              frameFailed = true;
              setSubtitle(scene.subtitle || scene.title || '');
              updateSubtitleCue();
            }
          }
        }
      };
      if (thumbnail && scene.thumb) { image.src = scene.thumb; return; }
      if (scene.src || scene.fallback) {
        if (!scene.src && /\/images\/hava\//.test(scene.fallback)) image.style.objectPosition = '50% 41%';
        image.src = scene.src || scene.fallback;
      }
      else { image.removeAttribute('src'); image.style.visibility = 'hidden'; }
    }

    function updateSubtitleCue() {
      const hidden = running && !frameFailed && offset >= Math.max(0, holds[index] - 0.35);
      if (!el.subtitle || hidden === subtitleHidden) return;
      subtitleHidden = hidden;
      el.subtitle.classList.toggle('is-end-cue', hidden);
      el.subtitle.style.visibility = hidden ? 'hidden' : '';
    }

    function setProgress(property, value) {
      const percent = `${value.toFixed(2)}%`;
      if (!el.projector || progressValues[property] === percent) return;
      progressValues[property] = percent;
      el.projector.style.setProperty(property, percent);
    }

    function updateProgress() {
      const elapsed = (starts[index] || 0) + offset;
      text(el.elapsed, clock(elapsed));
      if (el.seek) {
        el.seek.value = elapsed;
        const valueText = `${clock(elapsed)} of ${clock(total)}`;
        if (valueText !== lastSeekText) {
          lastSeekText = valueText;
          el.seek.setAttribute('aria-valuetext', valueText);
        }
      }
      setProgress('--progress', total ? elapsed / total * 100 : 0);
      setProgress('--shot-progress', holds[index] ? offset / holds[index] * 100 : 0);
      updateSubtitleCue();
    }

    function updateThumbnailLoading() {
      if (!el.strip) return;
      const parent = el.strip.parentElement;
      const box = (parent || el.strip).getBoundingClientRect();
      const left = Math.max(0, box.left);
      const right = Math.min(window.innerWidth, box.right);
      thumbs.forEach((shot, n) => {
        const rect = shot.getBoundingClientRect();
        const eager = n === index || (rect.right > left && rect.left < right);
        const image = shot.firstElementChild;
        if (!image) return;
        const loading = eager ? 'eager' : 'lazy';
        const decoding = eager ? 'sync' : 'async';
        if (image.loading !== loading) image.loading = loading;
        if (image.decoding !== decoding) image.decoding = decoding;
      });
    }

    function scheduleThumbnailLoading() {
      if (stripRaf) return;
      stripRaf = requestAnimationFrame(() => {
        stripRaf = 0;
        if (!disposed) updateThumbnailLoading();
      });
    }

    function revealThumb() {
      if (scrub && scrub.active) return;
      const shot = thumbs[index];
      if (!shot || !el.strip) return;
      const parent = el.strip.parentElement;
      const scroller = el.strip.scrollWidth > el.strip.clientWidth ? el.strip : parent;
      if (!scroller) return;
      const itemRect = shot.getBoundingClientRect();
      const box = scroller.getBoundingClientRect();
      if (itemRect.left < box.left) scroller.scrollLeft -= box.left - itemRect.left + 8;
      else if (itemRect.right > box.right) scroller.scrollLeft += itemRect.right - box.right + 8;
      updateThumbnailLoading();
    }

    function render(announce = false) {
      const scene = list[index];
      if (!scene) return;
      setImage(el.frame, scene);
      setSubtitle(scene.subtitle || '');
      text(el.current, scene.label || scene.title || '');
      const identity = sceneIdentity(scene);
      if (el.current) el.current.setAttribute('aria-label', scene.label && !identity.includes(scene.label) ? `${identity} · ${scene.label}` : identity);
      for (const link of [el.screen, el.current]) {
        if (!link) continue;
        if (scene.url) link.href = scene.url;
        else link.removeAttribute('href');
      }
      if (el.screen) el.screen.setAttribute('aria-label', identity);
      if (el.projector) {
        el.projector.dataset.scene = scene.id || String(index);
        el.projector.dataset.kind = scene.kind || '';
      }
      text(el.count, `${String(index + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`);
      thumbs.forEach((shot, n) => {
        shot.classList.toggle('is-active', n === index);
        shot.setAttribute('aria-pressed', String(n === index));
        if (n === index) shot.setAttribute('aria-current', 'true');
        else shot.removeAttribute('aria-current');
      });
      revealThumb();
      updateProgress();
      if (announce) text(el.announcement, `${index + 1} of ${list.length}: ${scene.title}`);
      const next = list[(index + 1) % list.length];
      if (next && next.src) { const preload = new Image(); preload.src = next.src; }
      document.dispatchEvent(new CustomEvent('scenechange', { detail: { index, scene } }));
    }

    function tick(now) {
      if (!running || disposed) return;
      offset += Math.max(0, now - lastTime) / 1000;
      lastTime = now;
      let changed = false;
      while (offset >= holds[index]) {
        offset -= holds[index];
        index = (index + 1) % list.length;
        changed = true;
      }
      if (changed) render();
      else updateProgress();
      raf = requestAnimationFrame(tick);
    }

    function sync() {
      const blocked = document.hidden || !visible || Boolean(document.querySelector('dialog[open], [aria-modal="true"]'));
      const shouldRun = wanted && list.length > 0 && !blocked;
      if (running !== shouldRun) {
        running = shouldRun;
        cancelAnimationFrame(raf);
        if (running) { lastTime = performance.now(); raf = requestAnimationFrame(tick); }
      }
      updateSubtitleCue();
      if (el.toggle) {
        el.toggle.dataset.playing = String(running);
        el.toggle.setAttribute('aria-label', running ? 'pause' : 'play');
        el.toggle.title = running ? 'pause (space)' : 'play (space)';
        el.toggle.setAttribute('aria-pressed', String(running));
      }
    }

    function pause() { wanted = false; sync(); }
    function play() { wanted = true; sync(); }
    function jump(value) {
      pause();
      index = wrap(value);
      offset = 0;
      render(true);
    }

    if (el.strip) {
      el.strip.replaceChildren();
      const desktopHome = document.body.dataset.page === 'home' && window.innerWidth >= 950;
      const initialVisible = desktopHome ? list.length : Math.ceil(window.innerWidth / (window.innerWidth <= 700 ? 124 : 142));
      list.forEach((scene, n) => {
        const shot = document.createElement('button');
        shot.type = 'button';
        shot.className = 'shot';
        shot.dataset.scene = scene.id || String(n);
        shot.style.setProperty('--hold', String(holds[n]));
        const identity = filmsPage ? sceneIdentity(scene) : (scene.label || scene.title);
        shot.title = identity;
        shot.setAttribute('aria-label', `${n + 1}: ${identity}`);
        const image = document.createElement('img');
        const eager = n < initialVisible || n === index;
        image.loading = eager ? 'eager' : 'lazy';
        image.decoding = eager ? 'sync' : 'async';
        setImage(image, scene, true);
        shot.append(image);
        image.draggable = false;
        on(shot, 'click', event => {
          if (event.detail !== 0 && performance.now() < suppressShotClickUntil) {
            event.preventDefault();
            return;
          }
          jump(n);
        });
        thumbs.push(shot);
        el.strip.append(shot);
      });
      on(el.strip, 'scroll', scheduleThumbnailLoading, { passive: true });
      on(el.strip.parentElement, 'scroll', scheduleThumbnailLoading, { passive: true });
      on(window, 'resize', scheduleThumbnailLoading, { passive: true });
      on(el.strip, 'dragstart', event => event.preventDefault());
      on(el.strip, 'pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || !['mouse', 'pen'].includes(event.pointerType)) return;
        const shot = event.target.closest && event.target.closest('.shot');
        if (!shot || !el.strip.contains(shot)) return;
        suppressShotClickUntil = 0;
        scrub = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
      });
      function scrubAt(x) {
        let target = index;
        let fraction = 0;
        let nearest = Infinity;
        thumbs.forEach((shot, n) => {
          const rect = shot.getBoundingClientRect();
          const distance = Math.max(rect.left - x, x - rect.right, 0);
          if (rect.right <= rect.left || distance >= nearest) return;
          nearest = distance;
          target = n;
          fraction = Math.max(0, Math.min(1, (x - rect.left) / (rect.right - rect.left)));
        });
        const changed = index !== target;
        index = target;
        offset = holds[index] * fraction;
        if (changed) render();
        else updateProgress();
      }
      on(window, 'pointermove', event => {
        if (!scrub || scrub.id !== event.pointerId) return;
        if (!scrub.active) {
          const dx = Math.abs(event.clientX - scrub.x);
          if (dx < 4 || dx < Math.abs(event.clientY - scrub.y)) return;
          scrub.active = true;
          pause();
          if (el.strip.setPointerCapture) el.strip.setPointerCapture(scrub.id);
        }
        event.preventDefault();
        scrubAt(event.clientX);
      }, { passive: false });
      function finishScrub(event) {
        if (!scrub || (event.pointerId !== undefined && event.pointerId !== scrub.id)) return;
        if (scrub.active) {
          if (event.type === 'pointerup') scrubAt(event.clientX);
          suppressShotClickUntil = performance.now() + 700;
          text(el.announcement, `${index + 1} of ${list.length}: ${list[index].title}`);
        }
        const pointerId = scrub.id;
        scrub = null;
        if (el.strip.hasPointerCapture && el.strip.hasPointerCapture(pointerId)) el.strip.releasePointerCapture(pointerId);
      }
      on(window, 'pointerup', finishScrub);
      on(window, 'pointercancel', finishScrub);
      on(window, 'blur', finishScrub);
      on(el.strip, 'lostpointercapture', finishScrub);
      on(el.strip, 'wheel', event => { if (scrub && scrub.active) event.preventDefault(); }, { passive: false });
      on(el.strip, 'click', event => {
        if (event.detail !== 0 && performance.now() < suppressShotClickUntil) {
          event.preventDefault();
          event.stopPropagation();
        }
      }, true);
    }
    if (el.seek) {
      el.seek.min = '0';
      el.seek.max = String(total);
      el.seek.step = '1';
      el.seek.setAttribute('aria-label', 'seek through scenes');
      on(el.seek, 'input', () => {
        if (!list.length) return;
        pause();
        const value = Math.max(0, Math.min(total, Number(el.seek.value) || 0));
        const nextIndex = Math.max(0, holds.findIndex((hold, n) => value < starts[n + 1]));
        const target = value === total ? list.length - 1 : nextIndex;
        const changed = index !== target;
        index = target;
        offset = Math.max(0, value - (starts[index] || 0));
        if (changed) render(true);
        else updateProgress();
      });
    }
    text(el.duration, clock(total));
    on(el.toggle, 'click', () => wanted ? pause() : play());
    on(el.prev, 'click', () => jump(index - 1));
    on(el.next, 'click', () => jump(index + 1));
    for (const [button, label] of [[el.prev, 'previous scene'], [el.next, 'next scene']]) {
      if (button) { button.title = label; button.setAttribute('aria-label', label); }
    }
    on(document, 'keydown', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open], [aria-modal="true"]')) return;
      const target = event.target;
      const onStage = target === el.screen || (el.screen && el.screen.contains(target));
      const onShot = target.closest && target.closest('.shot');
      const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      const onTransport = [el.prev, el.next].some(button => button && (button === target || button.contains(target)));
      if (target.isContentEditable || (target.closest && target.closest('input, textarea, select, button, a, [role="textbox"]') && !onStage && !onShot && !(onTransport && arrow))) return;
      if (!visible) return;
      if ((event.code === 'Space' || event.key === ' ') && !onShot) { event.preventDefault(); wanted ? pause() : play(); }
      if (arrow) {
        event.preventDefault();
        jump(index + (event.key === 'ArrowLeft' ? -1 : 1));
        if (onShot && thumbs[index]) thumbs[index].focus({ preventScroll: true });
      }
    });
    on(el.screen, 'pointerdown', event => {
      if (event.isPrimary && event.button === 0) pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    on(window, 'pointerup', event => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        suppressClickUntil = performance.now() + 700;
        jump(index + (dx < 0 ? 1 : -1));
      }
    });
    on(window, 'pointercancel', () => { pointer = null; });
    on(el.screen, 'dragstart', event => event.preventDefault());
    on(el.screen, 'click', event => {
      if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
    }, true);
    on(el.full, 'click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (el.projector && el.projector.requestFullscreen) await el.projector.requestFullscreen();
      } catch (_) { /* Fullscreen can be declined by the browser. */ }
    });
    if (el.full && (!el.projector || !el.projector.requestFullscreen || document.fullscreenEnabled === false)) el.full.hidden = true;
    function fullLabel() {
      if (!el.full) return;
      const label = document.fullscreenElement ? 'exit fullscreen' : 'fullscreen';
      el.full.title = label;
      el.full.setAttribute('aria-label', label);
    }
    on(document, 'fullscreenchange', fullLabel);
    on(document, 'visibilitychange', sync);
    on(motion, 'change', event => { if (event.matches) pause(); });
    if (el.projector && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        sync();
      });
      observer.observe(el.projector);
      cleanups.push(() => observer.disconnect());
    }
    const dialogs = new MutationObserver(sync);
    dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'aria-modal'] });
    cleanups.push(() => dialogs.disconnect());
    dispose = () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(stripRaf);
      cleanups.forEach(cleanup => cleanup());
      if (el.frame) el.frame.onerror = null;
      if (el.subtitle && subtitleHidden) {
        el.subtitle.classList.toggle('is-end-cue', false);
        el.subtitle.style.visibility = '';
      }
    };
    render();
    fullLabel();
    sync();
    return { jump, pause, play, get index() { return index; }, get playing() { return running; } };
  };
})();
