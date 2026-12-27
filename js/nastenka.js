/* A quiet view of the current ferry and Galata. */
(() => {
    'use strict';

    let active = false;
    let frame, clock, start = null, savedScroll, savedFocus, scene, sceneTabindex, sceneLabel;

    function updateTower() {
        if (!frame || start === null) return;
        const elapsed = Math.min(16, (performance.now() - start) / 1000);
        try { frame.contentWindow?.setNastenkaTime?.(elapsed); } catch (_) { /* Same-origin frame may not be ready. */ }
        if (elapsed >= 16) {
            window.clearInterval(clock);
            clock = null;
        }
    }

    function enter() {
        if (active) return;
        active = true;
        savedScroll = { x: window.scrollX, y: window.scrollY };
        savedFocus = document.activeElement;
        document.documentElement.setAttribute('data-nastenka', '');
        scene = document.querySelector('.time-card');
        if (scene) {
            sceneTabindex = scene.getAttribute('tabindex');
            sceneLabel = scene.getAttribute('aria-label');
            scene.setAttribute('tabindex', '-1');
            scene.setAttribute('aria-label', 'White Nights');
            try { scene.focus({ preventScroll: true }); } catch (_) { scene.focus(); }
        }
        frame = document.createElement('iframe');
        frame.className = 'nastenka-tower';
        frame.title = 'Galata';
        frame.tabIndex = -1;
        frame.setAttribute('aria-hidden', 'true');
        frame.src = 'galata.html?edge&nastenka&v=20261228-masonry4';
        const tower = frame;
        frame.addEventListener('load', () => {
            if (!active || frame !== tower) return;
            start = performance.now();
            updateTower();
            window.clearInterval(clock);
            clock = window.setInterval(updateTower, 150);
        });
        document.body.appendChild(frame);
        window.scrollTo(0, 0);
        window.dispatchEvent(new CustomEvent('parzi:nastenka-scene', { detail: { active: true } }));
    }

    function exit() {
        if (!active) return;
        active = false;
        window.clearInterval(clock);
        clock = null;
        start = null;
        frame?.remove();
        frame = null;
        document.documentElement.removeAttribute('data-nastenka');
        if (scene) {
            if (sceneTabindex === null) scene.removeAttribute('tabindex');
            else scene.setAttribute('tabindex', sceneTabindex);
            if (sceneLabel === null) scene.removeAttribute('aria-label');
            else scene.setAttribute('aria-label', sceneLabel);
            scene = null;
        }
        window.dispatchEvent(new CustomEvent('parzi:nastenka-scene', { detail: { active: false } }));
        if (savedScroll) window.scrollTo(savedScroll.x, savedScroll.y);
        if (savedFocus?.isConnected && typeof savedFocus.focus === 'function') {
            try { savedFocus.focus({ preventScroll: true }); } catch (_) { /* Focus is optional. */ }
        }
    }

    window.parziNastenka = { enter, exit };
})();
