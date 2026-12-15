(() => {
    'use strict';
    const root = document.documentElement;
    const sections = [
        ['.profile-section', 'js/main.js', 'js/age.js'],
        ['.visitor-section', 'js/visitor.js'],
        ['.time-card', 'js/bosphorus.js', 'js/weather.js'],
        ['.profile-education', 'index.html'],
        ['.spotify-card', 'js/spotify.js'],
        ['.sleep-section', 'js/zzz.js'],
        ['.fitbit-card', 'js/fitbit.js'],
        ['.server-card', 'js/server.js'],
        ['.github-card', 'js/github.js'],
        ['.galata-preview', 'js/galata-model.js']
    ];
    const base = 'https://github.com/parzidev/parzi/blob/main/';
    let active = false, pinned = false, holding = false, touchTimer, held = false;
    const observer = new ResizeObserver(() => position());
    const markings = document.createElement('div');
    markings.className = 'anatomy-markings';
    markings.hidden = true;
    document.body.appendChild(markings);
    function link(text, file) {
        const a = document.createElement('a');
        a.href = base + file; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = text;
        a.addEventListener('click', event => {
            if (event.altKey) { event.preventDefault(); window.open(a.href, '_blank', 'noopener,noreferrer'); }
        });
        return a;
    }
    const labels = sections.map(([selector, file, extra]) => {
        const marker = document.createElement('div'); marker.className = 'anatomy-marker';
        const caption = document.createElement('span'); caption.className = 'anatomy-caption';
        caption.append(link(file.split('/').pop(), file));
        if (extra) caption.append(' / ', link(extra.split('/').pop(), extra));
        const dimension = document.createElement('span'); dimension.className = 'anatomy-dimension';
        marker.append(caption, dimension); markings.append(marker);
        return { selector, marker };
    });
    const extras = document.createElement('div'); extras.className = 'anatomy-extras';
    extras.append(link('wanderer.js', 'js/wanderer.js'), link('swarm-rebuild.js', 'js/swarm-rebuild.js'));
    markings.append(extras);
    function position() {
        if (!active) return;
        for (const { selector, marker } of labels) {
            const element = document.querySelector(selector);
            if (!element || element.getClientRects().length === 0) { marker.hidden = true; continue; }
            const rect = element.getBoundingClientRect(); marker.hidden = false;
            marker.style.left = `${rect.left + window.scrollX}px`;
            const inset = selector === '.time-card' || selector === '.profile-education' ? 17 : -3;
            marker.style.top = `${rect.top + window.scrollY + inset}px`;
            marker.style.width = `${rect.width}px`; marker.style.height = `${rect.height}px`;
            marker.classList.toggle('anatomy-marker--narrow', rect.width < 400);
            marker.querySelector('.anatomy-dimension').textContent = Math.round(rect.width) + ' px';
        }
        const header = document.querySelector('.site-header')?.getBoundingClientRect();
        if (header) {
            if (window.innerWidth <= 680) {
                extras.style.left = `${header.left + window.scrollX}px`;
                extras.style.top = `${header.bottom + window.scrollY + 7}px`;
                extras.style.transform = 'none';
            } else {
                extras.style.left = `${header.left + window.scrollX + header.width / 2}px`;
                extras.style.top = `${header.top + window.scrollY + header.height / 2}px`;
                extras.style.transform = 'translate(-50%, -50%)';
            }
        }
    }
    // The outline and readout follow the element under the pointer without affecting layout.
    const inspector = document.createElement('div');
    inspector.className = 'anatomy-inspector';
    inspector.hidden = true;
    inspector.setAttribute('aria-hidden', 'true');
    inspector.innerHTML = '<div class="anatomy-inspector__box"></div><div class="anatomy-inspector__padding"></div><div class="anatomy-inspector__margin"></div><div class="anatomy-inspector__info"></div>';
    document.body.appendChild(inspector);
    const outline = inspector.children[0], padding = inspector.children[1], margin = inspector.children[2], info = inspector.children[3];
    let selected = null, pointer = null, inspectFrame = 0;
    const number = value => Math.round(value * 10) / 10;
    function inspect() {
        inspectFrame = 0;
        if (!active || !selected?.isConnected) { inspector.hidden = true; return; }
        const rect = selected.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) { inspector.hidden = true; return; }
        const css = getComputedStyle(selected);
        inspector.hidden = false;
        Object.assign(outline.style, {left: rect.left+'px', top: rect.top+'px', width: rect.width+'px', height: rect.height+'px'});
        const num = value => parseFloat(value) || 0;
        const left = num(css.borderLeftWidth) + num(css.paddingLeft), right = num(css.borderRightWidth) + num(css.paddingRight);
        const top = num(css.borderTopWidth) + num(css.paddingTop), bottom = num(css.borderBottomWidth) + num(css.paddingBottom);
        Object.assign(padding.style, {left: (rect.left+left)+'px', top: (rect.top+top)+'px', width: Math.max(0,rect.width-left-right)+'px', height: Math.max(0,rect.height-top-bottom)+'px'});
        padding.hidden = !(left || right || top || bottom);
        const ml = num(css.marginLeft), mr = num(css.marginRight), mt = num(css.marginTop), mb = num(css.marginBottom);
        margin.hidden = !(ml || mr || mt || mb);
        Object.assign(margin.style, {left: (rect.left-ml)+'px', top: (rect.top-mt)+'px', width: Math.max(0,rect.width+ml+mr)+'px', height: Math.max(0,rect.height+mt+mb)+'px'});
        const firstClass = [...selected.classList].find(name => !name.startsWith('anatomy-'));
        const name = selected.tagName.toLowerCase() + (selected.id ? '#'+selected.id : firstClass ? '.'+firstClass : '');
        const gap = /grid|flex/.test(css.display) && css.gap !== 'normal' && css.gap !== '0px' ? ' · gap '+css.gap : '';
        const rgb = css.color.match(/\d+/g);
        const color = rgb && rgb.length >= 3 ? '#'+rgb.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('') : css.color;
        info.textContent = name+'  '+number(rect.width)+' × '+number(rect.height)+' px\n'+css.display+gap+' · '+css.fontSize+' / '+css.lineHeight+' · '+color+'\npadding '+css.padding+' · margin '+css.margin;
        info.style.left = '8px'; info.style.top = '8px';
        const box = info.getBoundingClientRect();
        const preferredX = rect.right + 8 + box.width <= innerWidth ? rect.right + 8 : rect.left - box.width - 8;
        const x = Math.max(8, Math.min(preferredX, innerWidth-box.width-8));
        const preferredY = rect.top >= box.height + 8 ? rect.top-box.height-8 : rect.bottom+8;
        const y = Math.max(8, Math.min(preferredY, innerHeight-box.height-8));
        info.style.left = x+'px'; info.style.top = y+'px';
    }
    function scheduleInspect() { if (active && !inspectFrame) inspectFrame = requestAnimationFrame(inspect); }
    function choose(element) {
        if (!element || !element.closest?.('.page-container') || element.closest('.anatomy-markings') || element.matches('.page-container, main')) {
            selected = null; inspector.hidden = true; return;
        }
        selected = element.closest('svg') || element;
        scheduleInspect();
    }
    window.addEventListener('pointermove', event => { pointer = {x:event.clientX,y:event.clientY}; if (active) choose(event.target); }, {passive:true});
    window.addEventListener('pointerdown', event => { if (active && event.pointerType === 'touch') { pointer = null; choose(event.target); } }, {passive:true});
    window.addEventListener('focusin', event => { if (active) { pointer = null; choose(event.target); } });
    document.documentElement.addEventListener('pointerleave', () => { pointer = null; selected = null; inspector.hidden = true; });
    window.addEventListener('scroll', () => { if (pointer && active) choose(document.elementFromPoint(pointer.x,pointer.y)); else scheduleInspect(); }, {passive:true});
    window.addEventListener('resize', scheduleInspect);
    function setActive(next) {
        if (active === next) return;
        active = next; markings.hidden = !active;
        if (active) root.dataset.anatomy = 'on'; else delete root.dataset.anatomy;
        window.dispatchEvent(new CustomEvent('parzi:anatomy', { detail: { active } }));
        if (active) { if (pointer) choose(document.elementFromPoint(pointer.x, pointer.y)); else if (document.activeElement !== document.body) choose(document.activeElement); labels.forEach(({selector}) => { const el = document.querySelector(selector); if (el) observer.observe(el); }); position(); }
        else { observer.disconnect(); selected = null; inspector.hidden = true; cancelAnimationFrame(inspectFrame); inspectFrame = 0; }
    }
    const available = () => !root.hasAttribute('data-retro') && !root.hasAttribute('data-nastenka')
        && !document.body.hasAttribute('data-inertia') && !document.querySelector('.page-container')?.hidden;
    const clear = () => { clearTimeout(touchTimer); touchTimer = null; holding = pinned = false; setActive(false); };
    const modeObserver = new MutationObserver(() => { if (!available() && active) clear(); });
    modeObserver.observe(root, { attributes: true, attributeFilter: ['data-retro', 'data-nastenka'] });
    modeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-inertia'] });
    const editable = target => target?.isContentEditable || target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape') { clear(); return; }
        if (event.key === 'Alt' && available() && !event.repeat && !event.ctrlKey && !event.metaKey && !event.shiftKey && !editable(event.target)) { holding = true; setActive(true); }
    });
    window.addEventListener('keyup', event => { if (event.key === 'Alt') { holding = false; setActive(pinned); } });
    window.addEventListener('parzi:anatomy-key', event => { if (event.detail?.escape) { clear(); return; } if (!available()) { clear(); return; } holding = !!event.detail?.active; setActive(pinned || holding); });
    window.addEventListener('blur', () => { clearTimeout(touchTimer); setTimeout(() => { if (document.activeElement?.tagName !== 'IFRAME') { holding = false; setActive(pinned); } }, 50); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
    window.addEventListener('pagehide', clear);
    window.addEventListener('resize', position);

    const address = document.querySelector('.site-address');
    address?.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'touch' || !available()) return;
        held = false; touchTimer = setTimeout(() => { held = true; pinned = !pinned; setActive(pinned || holding); }, 650);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => address?.addEventListener(type, () => { clearTimeout(touchTimer); touchTimer = null; }));
    address?.addEventListener('contextmenu', event => { if (held || touchTimer) event.preventDefault(); });
    address?.addEventListener('click', event => { if (held) { event.preventDefault(); held = false; } });
})();
