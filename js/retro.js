/* The same personal homepage, opened in its 2004 window. */
(() => {
    'use strict';
    const root = document.documentElement;
    const standalone = root.getAttribute('data-retro') === 'standalone';
    const pages = ['home', 'about', 'music', 'computer', 'links'];
    let current = null, cachedMarkup = null;
    const text = (scope, selector, value) => {
        const element = scope.querySelector(selector);
        if (element && element.textContent !== String(value)) element.textContent = value;
    };
    function localOpens() {
        try {
            const storage = window.localStorage, prefix = 'parzi:visitor-memory:', id = storage.getItem(prefix + 'id');
            if (!id) return null;
            const summary = JSON.parse(storage.getItem(prefix + 'summary') || 'null');
            let count = summary?.browser_id === id && Number.isInteger(summary.visits) && summary.visits >= 0 ? summary.visits : 0;
            for (let i = 0; i < storage.length; i++) {
                const key = storage.key(i);
                if (!key?.startsWith(prefix + 'visit:')) continue;
                try { const record = JSON.parse(storage.getItem(key)); if (record.browser_id === id && Number.isFinite(record.opened_at)) count++; } catch (_) {}
            }
            return count || null;
        } catch (_) { return null; }
    }
    function navigate(session, page, record = true) {
        if (!pages.includes(page) || !session.view) return;
        session.view.querySelectorAll('[data-xp-panel]').forEach(panel => { panel.hidden = panel.dataset.xpPanel !== page; });
        session.view.querySelectorAll('.xp-sidebar [data-xp-page]').forEach(button => {
            if (button.dataset.xpPage === page) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
        const music = session.view.querySelector('.spotify-card');
        if (music) session.view.querySelector(page === 'music' ? '[data-xp-music-page]' : '[data-xp-slot="music"]').appendChild(music);
        if (record && session.history[session.index] !== page) { session.history.splice(session.index + 1); session.history.push(page); session.index++; }
        session.view.querySelector('[data-xp-back]').disabled = session.index <= 0;
        session.view.querySelector('[data-xp-forward]').disabled = session.index >= session.history.length - 1;
        text(session.view, '[data-xp-address]', 'https://parzi.dev/' + (page === 'home' ? '' : page + '.htm'));
        const title = page === 'computer' ? 'My computer' : page === 'about' ? 'About me' : page.charAt(0).toUpperCase() + page.slice(1);
        text(session.view, '[data-xp-status]', title + ' · Done');
    }
    function clock(session) {
        text(session.view, '[data-xp-time]', new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour:'2-digit', minute:'2-digit' }).format(new Date()));
        text(session.view, '[data-xp-date]', new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', day:'numeric', month:'long', year:'numeric' }).format(new Date()));
        text(session.view, '[data-xp-online]', navigator.onLine ? 'Online' : 'Offline');
        if (!standalone) {
            text(session.view, '[data-xp-weather]', document.querySelector('#weather-description')?.textContent || '—');
            text(session.view, '[data-xp-contributions]', document.getElementById('github-total-contributions')?.textContent || '—');
            text(session.view, '[data-xp-stars]', document.getElementById('stars-count')?.textContent || '—');
        }
    }
    function pixelCrow(session) {
        const source = document.querySelector('.wander-bot__crow');
        if (source && !session.pixels) {
            session.pixels = document.createElement('canvas');
            session.pixels.width = session.pixels.height = 24;
            session.pixels.className = 'retro-crow';
            session.pixels.setAttribute('aria-hidden','true');
            source.parentElement.appendChild(session.pixels);
        }
        if (source && session.pixels) {
            const context = session.pixels.getContext('2d');
            if (context) { context.clearRect(0,0,24,24); try { context.drawImage(source,0,0,24,24); } catch (_) {} }
        }
    }
    function mount(session, view) {
        if (current !== session) return;
        session.view = view;
        if (!standalone) {
            document.body.appendChild(view);
            for (const [name, selector] of Object.entries({ portrait:'.profile-image', music:'.spotify-card', education:'.profile-education', server:'.server-card', github:'.github-card', steps:'.fitbit-card', sleep:'.sleep-section' })) {
                const node = document.querySelector('.page-container ' + selector), slot = view.querySelector('[data-xp-slot="' + name + '"]');
                if (!node || !slot) continue;
                const placeholder = document.createComment('2004 ' + name);
                node.before(placeholder); session.moved.push({ node, placeholder });
                slot.replaceChildren(node);
            }
        }
        root.setAttribute('data-retro', standalone ? 'standalone' : '');
        const count = localOpens();
        if (count !== null) {
            const counter = view.querySelector('.xp-counter');
            counter.setAttribute('aria-label', String(count));
            for (const digit of String(count).padStart(6,'0')) { const cell = document.createElement('span'); cell.textContent = digit; cell.setAttribute('aria-hidden','true'); counter.appendChild(cell); }
            view.querySelector('.xp-counter-wrap').hidden = false;
        }
        view.addEventListener('click', event => {
            const page = event.target.closest('[data-xp-page]');
            if (page) { navigate(session, page.dataset.xpPage); return; }
            if (event.target.closest('[data-xp-back]') && session.index > 0) navigate(session, session.history[--session.index], false);
            if (event.target.closest('[data-xp-forward]') && session.index < session.history.length - 1) navigate(session, session.history[++session.index], false);
            if (event.target.closest('.xp-close') && !standalone) { event.preventDefault(); window.dispatchEvent(new CustomEvent('parzi:secret-exit')); }
        });
        navigate(session,'home',false); clock(session);
        session.timer = window.setInterval(() => clock(session), 5000);
        if (!standalone) {
            pixelCrow(session);
            session.bird = window.setInterval(() => { if (!document.hidden) pixelCrow(session); }, 100);
        }
        window.scrollTo(0,0);
        if (standalone) loadStandalone(session);
    }
    async function enter() {
        if (current) return;
        const session = current = { abort:new AbortController(), moved:[], history:['home'], index:0, scroll:{ x:window.scrollX, y:window.scrollY }, focus:document.activeElement };
        try {
            if (!cachedMarkup) {
                const response = await fetch('/2004/index.html?v=20261226-age', { signal:session.abort.signal });
                if (!response.ok) throw new Error('2004 page unavailable');
                const html = new DOMParser().parseFromString(await response.text(),'text/html');
                const template = html.getElementById('retro-desktop');
                if (!template) throw new Error('2004 page unavailable');
                cachedMarkup = template;
            }
            if (current === session) mount(session,document.importNode(cachedMarkup,true));
        } catch (error) {
            if (current !== session) return;
            exit();
            window.dispatchEvent(new CustomEvent('parzi:secret-exit'));
            if (error.name !== 'AbortError') console.warn(error.message);
        }
    }
    function exit() {
        const session = current;
        if (!session) return;
        current = null; session.abort.abort(); window.clearInterval(session.timer); window.clearInterval(session.bird);
        for (const { node, placeholder } of session.moved) placeholder.replaceWith(node);
        session.pixels?.remove();
        if (!standalone) { session.view?.remove(); root.removeAttribute('data-retro'); }
        window.scrollTo(session.scroll.x,session.scroll.y);
        if (session.focus?.isConnected) session.focus.focus?.({ preventScroll:true });
        window.dispatchEvent(new Event('resize'));
    }
    async function loadStandalone(session) {
        const read = async (url, idleOn404 = false) => { const response = await fetch(url,{ signal:session.abort.signal }); if (idleOn404 && response.status === 404) return { is_playing:false }; if (!response.ok) throw new Error('Unavailable'); return response.json(); };
        const set = (selector,value) => { if (current === session) text(session.view,selector,value); };
        const track = async () => {
            try {
                const data = await read('https://spoti.parzi.dev/api/public/currently-playing?username=31stgqfrikmgl3jhingnah3qoz2y&view=portfolio', true);
                set('[data-xp-track]',data.is_playing ? data.track_name : data.available === false ? 'Spotify unavailable' : 'Nothing playing'); set('[data-xp-artist]',data.is_playing ? data.artists : '');
            } catch (_) {
                set('[data-xp-track]','Spotify unavailable');
                set('[data-xp-artist]','');
            }
            const target = session.view.querySelector('[data-xp-music-page]');
            if (current === session) target.replaceChildren(...Array.from(session.view.querySelector('[data-xp-slot="music"]').childNodes).map(node=>node.cloneNode(true)));
        };
        const stats = async () => {
            try {
                const data = await read('https://dashboard.parzi.dev/api');
                set('[data-xp-server-status]','Online'); set('[data-xp-cpu]',data.cpu_percent.toFixed(1)+'%');
                set('[data-xp-ram]',data.ram_used+' / '+data.ram_total+' ('+data.ram_percent.toFixed(1)+'%)');
                set('[data-xp-disk]',data.disk_used+' / '+data.disk_total+' ('+data.disk_percent.toFixed(1)+'%)');
                set('[data-xp-uptime]', formatServerAge(data.timestamp));
            } catch (_) {
                set('[data-xp-server-status]', 'Unavailable');
                set('[data-xp-uptime]', formatServerAge());
            }
        };
        track(); stats();
        session.network = window.setInterval(()=>{ if (!document.hidden) { track();stats(); } },30000);
        try { const data = await read('/data/github-activity.json'); set('[data-xp-contributions]',data.contributions.total);set('[data-xp-stars]',data.stats.stars); } catch (_) {}
        try { const data = await read('https://api.open-meteo.com/v1/forecast?latitude=41.18&longitude=28.73&current=temperature_2m,wind_speed_10m&wind_speed_unit=ms&timezone=Europe%2FIstanbul');set('[data-xp-weather]',Math.round(data.current.temperature_2m)+'°C · '+Math.round(data.current.wind_speed_10m)+' m/s'); } catch (_) { set('[data-xp-weather]','Weather unavailable'); }
        try { const data = await read('https://fitbit.parzi.dev/api/adim?view=portfolio'); const steps = data['activities-steps']?.[0]; if (steps) set('[data-xp-slot="steps"]',Number(steps.value).toLocaleString('en-GB')+' steps · '+steps.dateTime); } catch (_) {}
    }
    window.addEventListener('pagehide', event => { if (standalone && event.persisted) return; clearInterval(current?.network); exit(); });
    window.parziRetro = { enter, exit };
    if (standalone) {
        const launch = () => { const view = document.getElementById('retro-desktop'); if (!view) return; const session = current = { abort:new AbortController(), moved:[], history:['home'], index:0, scroll:{x:0,y:0} }; mount(session,view); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',launch,{once:true}); else launch();
        window.addEventListener('keydown',event=>{if(event.key==='Escape') location.assign('/');});
    }
})();
