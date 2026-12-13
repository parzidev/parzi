(() => {
    'use strict';

    const codes = ['parzi', '2004', 'hesoyam', 'nastenka'];
    const prefixes = new Set(codes.flatMap(code => Array.from(code, (_, index) => code.slice(0, index + 1))));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefix = '', typedAt = 0, active = '', hud = null, frame = 0, generation = 0;
    const timers = new Set();
    const later = (callback, delay) => {
        const timer = window.setTimeout(() => { timers.delete(timer); callback(); }, delay);
        timers.add(timer);
    };
    function clearHud() {
        if (hud) window.dispatchEvent(new CustomEvent('parzi:secret-crow', { detail: { token: generation, text: null } }));
        generation++;
        cancelAnimationFrame(frame);
        frame = 0;
        for (const timer of timers) window.clearTimeout(timer);
        timers.clear();
        if (hud) hud.remove();
        hud = null;
    }
    function leave(immediate = false) {
        const previous = active;
        active = '';
        clearHud();
        if (previous === 'parzi') window.parziInertia?.exit(immediate ? { immediate: true } : undefined);
        if (previous === '2004') window.parziRetro?.exit();
        if (previous === 'nastenka') window.parziNastenka?.exit();
    }
    // Compact, original block glyphs give the numbers their own drawn outline.
    const glyphs = {
        '0': 'M3 1H13L15 3V19L13 21H3L1 19V3ZM5 5V17H11V5Z',
        '1': 'M3 4 8 1H12V17H15V21H2V17H6V6L3 8Z',
        '2': 'M1 3 3 1H13L15 3V10L6 16V17H15V21H1V15L10 9V5H5V8H1Z',
        '3': 'M1 1H13L15 3V9L13 11 15 13V19L13 21H1V17H10V13H4V9H10V5H1Z',
        '4': 'M1 1H6V9H10V1H15V21H10V13H1Z',
        '5': 'M1 1H15V5H6V9H13L15 11V19L13 21H1V17H10V13H1Z',
        '6': 'M3 1H14V5H6V9H13L15 11V19L13 21H3L1 19V3ZM6 13V17H10V13Z',
        '7': 'M1 1H15V5L9 21H4L10 5H1Z',
        '8': 'M3 1H13L15 3V9L13 11 15 13V19L13 21H3L1 19V13L3 11 1 9V3ZM6 5V9H10V5ZM6 13V17H10V13Z',
        '9': 'M3 1H13L15 3V19L13 21H2V17H10V13H3L1 11V3ZM6 5V9H10V5Z',
        '$': 'M7 0H10V2H14V6H6V9H12L14 11V17L12 19H10V22H7V19H2V15H10V13H4L2 11V4L4 2H7Z',
        ':': 'M4 5H9V10H4ZM4 15H9V20H4Z'
    };
    function drawGlyphs(value) {
        let x = 2;
        const paths = Array.from(value, character => {
            const width = character === ':' ? 12 : 17;
            const path = glyphs[character] || '';
            const output = '<path transform="translate(' + x + ',2)" d="' + path + '"/>';
            x += width;
            return output;
        }).join('');
        return '<svg viewBox="0 0 ' + (x + 2) + ' 26" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">' + paths + '</svg>';
    }
    function istanbulTime() {
        return new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date());
    }
    function showHud() {
        const token = generation;
        const panel = document.createElement('div');
        panel.className = 'secret-hud';
        panel.setAttribute('role', 'status');
        panel.setAttribute('aria-label', '$250000. Health and armor restored.');
        panel.innerHTML = '<div class="secret-hud__top"><span class="secret-hud__clock" aria-hidden="true"></span>'
            + '<svg class="secret-hud__fist" viewBox="0 0 70 72" aria-hidden="true">'
            + '<path d="M16 34 11 31 9 24 13 20 17 21 17 14 21 11 27 13 30 8 36 9 39 14 44 11 49 14 51 20 55 18 60 21 60 34 57 38 57 46 51 53 49 62 23 62 20 54 15 50 12 43 13 38Z" fill="#f7f5e8" stroke="#111" stroke-width="4" stroke-linejoin="round"/>'
            + '<path d="M17 21 18 32 22 35 26 32 26 15 M27 29 30 32 34 30 35 12 M36 30 39 32 43 29 44 15 M45 29 49 31 52 28 51 20 M13 37 22 36 29 40 36 40 M20 51 29 48 38 48 M22 58H52" fill="none" stroke="#111" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
            + '</svg></div><div class="secret-hud__bars" aria-hidden="true">'
            + '<span class="secret-hud__track secret-hud__track--armor"><span class="secret-hud__fill"></span></span>'
            + '<span class="secret-hud__track secret-hud__track--health"><span class="secret-hud__fill"></span></span></div>'
            + '<span class="secret-hud__money" aria-hidden="true"></span>';
        hud = panel;
        document.body.appendChild(panel);
        window.dispatchEvent(new CustomEvent('parzi:secret-crow', { detail: { token, text: '' } }));
        const money = panel.querySelector('.secret-hud__money');
        const clock = panel.querySelector('.secret-hud__clock');
        function updateClock() {
            if (token !== generation) return;
            clock.innerHTML = drawGlyphs(istanbulTime());
            later(updateClock, 1000);
        }
        updateClock();
        const began = performance.now();
        function draw(now) {
            if (token !== generation) return;
            const progress = reduced.matches ? 1 : Math.min(1, (now - began) / 1400);
            money.innerHTML = drawGlyphs('$' + Math.round(250000 * (1 - Math.pow(1 - progress, 3))).toString().padStart(8, '0'));
            panel.style.setProperty('--secret-fill', String(progress));
            if (progress < 1) frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
        later(() => {
            if (token !== generation || active !== 'hesoyam') return;
            window.dispatchEvent(new CustomEvent('parzi:secret-crow', { detail: {
                token, text: 'we were rich for about thirty seconds back then.'
            } }));
        }, 2700);
        later(() => {
            if (token !== generation) return;
            panel.classList.add('secret-hud--leaving');
            later(() => { if (token === generation) leave(); }, reduced.matches ? 0 : 450);
        }, 8800);
    }
    function activate(code) {
        const same = code === active;
        leave(!same);
        if (same) return;
        const module = code === 'parzi' ? window.parziInertia : code === '2004' ? window.parziRetro
            : code === 'nastenka' ? window.parziNastenka : null;
        if (code !== 'hesoyam' && !module) return;
        window.__swarmRebuild?.stop();
        active = code;
        try {
            if (module) module.enter();
            else showHud();
        } catch (error) {
            leave();
            console.error('[secrets]', error);
        }
    }
    const reset = () => { prefix = ''; typedAt = 0; };
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape') { reset(); leave(); return; }
        const target = event.target;
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat || event.ctrlKey || event.altKey || event.metaKey
            || target?.isContentEditable || target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')) {
            reset();
            return;
        }
        if (event.key.length !== 1) { if (event.key !== 'Shift') reset(); return; }
        const key = event.key.replace(/[İı]/g, 'i').toLowerCase();
        const now = performance.now();
        if (now - typedAt > 1800) reset();
        typedAt = now;
        let next = prefix + key;
        while (next && !prefixes.has(next)) next = next.slice(1);
        prefix = next;
        if (codes.includes(prefix)) { const code = prefix; reset(); activate(code); }
    });
    window.addEventListener('parzi:room-exit', () => { if (active === 'parzi') { reset(); leave(); } });
    window.addEventListener('parzi:secret-exit', () => { if (active === '2004') { reset(); leave(); } });
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', () => {
        reset();
        if (document.hidden && active === 'hesoyam') leave();
    });
    window.addEventListener('pagehide', () => { reset(); leave(true); });
})();
