(() => {
    'use strict';

    const finePointer = window.matchMedia('(pointer: fine)');
    const label = document.createElement('span');
    label.className = 'visitor-cursor-label';
    label.textContent = 'you';
    label.hidden = true;
    label.setAttribute('aria-hidden', 'true');
    document.body.appendChild(label);

    const hide = () => { label.hidden = true; };

    window.addEventListener('pointermove', event => {
        if (!finePointer.matches || event.pointerType === 'touch') {
            hide();
            return;
        }
        label.hidden = false;
        const x = Math.max(0, Math.min(event.clientX + 12,
            document.documentElement.clientWidth - label.offsetWidth - 6));
        const y = Math.max(0, Math.min(event.clientY + 18,
            window.innerHeight - label.offsetHeight - 6));
        label.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
    }, { passive: true });

    window.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') hide();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hide();
    });
    finePointer.addEventListener('change', () => {
        if (!finePointer.matches) hide();
    });
})();

(() => {
    'use strict';

    const host = location.hostname;
    const local = (host === 'localhost' || host === '127.0.0.1') && location.port === '8765';
    if (!local && host !== 'parzi.dev' && host !== 'www.parzi.dev') return;

    // Fixed selector order is the wire protocol; never derive indices from layout order.
    const selectors = ['.site-header', '.profile-section', '.visitor-section', '.time-card',
        '.profile-education', '.spotify-card', '.sleep-section', '.fitbit-card',
        '.server-card', '.github-card', '.galata-preview', '.page-container'];
    const areas = selectors.map(selector => document.querySelector(selector));
    const remotes = new Map();
    const localLabel = document.querySelector('.visitor-cursor-label');
    const endpoint = local && new URLSearchParams(location.search).has('relay')
        ? 'ws://127.0.0.1:8080/__parzi/presence' : 'wss://log.parzi.dev/__parzi/presence';
    // Window lights share the cursor connection. Older relays and pages ignore these messages.
    const windows = new Map();
    let shoreListener = null, owned = false;
    const isOwner = id => /^parzi:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);
    const lightUp = () => { if (shoreListener) send(['light', country]); };
    window.parziPresence = {
        join(listener) {
            shoreListener = listener;
            if (owned) listener({ type: 'self' });
            for (const [id, cc] of windows) listener({ type: 'light', id, owner: isOwner(id), country: cc });
            lightUp();
        },
        leave() { shoreListener = null; send(['dark']); },
        glow(on) { send(['glow', on ? 1 : 0]); }
    };
    function receiveWindow([id, type, value]) {
        if (type === 'light' && typeof value === 'string' && /^(?:[A-Z]{2})?$/.test(value)) {
            windows.set(id, value);
            shoreListener?.({ type, id, owner: isOwner(id), country: value });
        } else if (type === 'dark') {
            windows.delete(id);
            shoreListener?.({ type, id, owner: isOwner(id) });
        } else if (type === 'glow' && windows.has(id)) {
            shoreListener?.({ type, id, owner: isOwner(id), on: value === 1 });
        }
    }
    let socket, reconnectTimer, sendTimer, localPoint = null, country = '', lastSend = 0;
    let retry = 1000, lastMeeting = 0, activeTouch = null;

    const flagSupported = (() => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) return false;
        context.font = '16px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        return context.measureText('🇹🇷').width < (context.measureText('🇹').width + context.measureText('🇷').width) * 0.9;
    })();
    let fallbackReady = false;
    const flag = cc => /^[A-Z]{2}$/.test(cc) && (flagSupported || fallbackReady)
        ? String.fromCodePoint(...Array.from(cc, char => 127397 + char.charCodeAt(0))) : '';
    if (!flagSupported && document.fonts) {
        document.fonts.load('12px "Parzi Country Flags"').then(fonts => {
            if (!fonts.length) return;
            fallbackReady = true;
            for (const remote of remotes.values()) {
                if (remote.owner) continue;
                remote.flag.classList.add('remote-cursor-flag--fallback');
                remote.flag.textContent = flag(remote.country);
            }
        }).catch(() => {});
    }
    const visible = () => !document.hidden && document.hasFocus();
    const pointInArea = (x, y) => {
        for (let i = 0; i < areas.length; i++) {
            if (!areas[i]) continue;
            const rect = areas[i].getBoundingClientRect();
            if (rect.width && rect.height && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
                return [i, (x - rect.left) / rect.width, (y - rect.top) / rect.height, country];
            }
        }
        return null;
    };
    const send = data => {
        if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
    };
    const publish = () => {
        clearTimeout(sendTimer);
        sendTimer = null;
        if (!localPoint || !visible()) return;
        const position = pointInArea(localPoint.x, localPoint.y);
        send(position || []);
        lastSend = Date.now();
        checkMeetings();
    };
    const schedule = () => {
        if (sendTimer) return;
        sendTimer = setTimeout(publish, Math.max(0, 67 - (Date.now() - lastSend)));
    };
    const hide = () => {
        localPoint = null;
        activeTouch = null;
        clearTimeout(sendTimer);
        sendTimer = null;
        send([]);
    };
    function checkMeetings() {
        if (!localPoint || !visible() || Date.now() - lastMeeting < 45000) return;
        for (const remote of remotes.values()) {
            if (!remote.screen || remote.element.hidden) continue;
            if (Math.hypot(localPoint.x - remote.screen.x, localPoint.y - remote.screen.y) <= 70) {
                lastMeeting = Date.now();
                window.dispatchEvent(new CustomEvent('parzi:cursor-meeting', { detail: {
                    x: (localPoint.x + remote.screen.x) / 2, y: (localPoint.y + remote.screen.y) / 2
                } }));
                break;
            }
        }
    }
    const render = remote => {
        const area = areas[remote.area];
        if (!area) { remote.element.hidden = true; return; }
        const rect = area.getBoundingClientRect();
        const x = rect.left + rect.width * remote.x, y = rect.top + rect.height * remote.y;
        remote.screen = { x, y };
        remote.element.hidden = !rect.width || !rect.height || x < 0 || y < 0 || x > innerWidth || y > innerHeight;
        remote.element.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    };
    const remove = id => {
        const remote = remotes.get(id);
        if (remote) remote.element.remove();
        remotes.delete(id);
    };
    const receive = event => {
        if (event.currentTarget !== socket) return;
        let data;
        try { data = JSON.parse(event.data); } catch (_) { return; }
        if (!Array.isArray(data) || typeof data[0] !== 'string' || !data[0] || data[0].length > 128) return;
        const id = data[0];
        if (id === 'self' && data.length === 2 && data[1] === 'parzi') {
            localLabel.textContent = 'parzi';
            owned = true;
            shoreListener?.({ type: 'self' });
            return;
        }
        if (data.length === 1) { remove(id); return; }
        if (typeof data[1] === 'string') { receiveWindow(data); return; }
        if (data.length !== 5 || !Number.isInteger(data[1]) || data[1] < 0 || data[1] >= areas.length ||
            !Number.isFinite(data[2]) || data[2] < 0 || data[2] > 1 ||
            !Number.isFinite(data[3]) || data[3] < 0 || data[3] > 1 ||
            typeof data[4] !== 'string' || !/^(?:[A-Z]{2})?$/.test(data[4])) return;
        let remote = remotes.get(id);
        if (!remote) {
            const element = document.createElement('span');
            element.className = 'remote-cursor';
            element.setAttribute('aria-hidden', 'true');
            element.innerHTML = '<svg viewBox="0 0 15 20" aria-hidden="true"><path d="M1 1v15l3.8-3.5 2.7 5.7 2.6-1.2-2.7-5.7 5.1-.6z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M1 1v15l3.8-3.5 2.7 5.7 2.6-1.2-2.7-5.7 5.1-.6z" fill="#111" stroke="#111" stroke-width=".7" stroke-linejoin="round"/></svg><span class="remote-cursor-flag"></span>';
            document.body.appendChild(element);
            const flagElement = element.lastElementChild;
            const owner = isOwner(id);
            if (owner) {
                flagElement.className = 'remote-cursor-name';
                flagElement.textContent = 'parzi';
                element.classList.add('remote-cursor--owner');
            }
            remote = { element, owner, flag: flagElement };
            remotes.set(id, remote);
        }
        Object.assign(remote, { area: data[1], x: data[2], y: data[3], seen: Date.now() });
        if (!remote.owner && remote.country !== data[4]) {
            remote.country = data[4];
            if (!flagSupported && fallbackReady) remote.flag.classList.add('remote-cursor-flag--fallback');
            remote.flag.textContent = flag(data[4]);
        }
        render(remote);
        checkMeetings();
    };
    const connect = () => {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
        if (document.hidden || (socket && socket.readyState < WebSocket.CLOSING)) return;
        let connection;
        try { connection = new WebSocket(endpoint); socket = connection; } catch (_) { reconnect(); return; }
        connection.addEventListener('open', () => { retry = 1000; lightUp(); if (localPoint) publish(); });
        connection.addEventListener('message', receive);
        connection.addEventListener('error', () => connection.close());
        connection.addEventListener('close', () => {
            if (socket !== connection) return;
            localLabel.textContent = 'you';
            for (const id of remotes.keys()) remove(id);
            windows.clear();
            owned = false;
            shoreListener?.({ type: 'reset' });
            reconnect();
        });
    };
    function reconnect() {
        if (document.hidden || reconnectTimer) return;
        reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, retry);
        retry = Math.min(retry * 2, 30000);
    }
    window.addEventListener('parzi:visitor-country', event => {
        country = typeof event.detail === 'string' && /^[A-Z]{2}$/.test(event.detail) ? event.detail : '';
        lightUp();
        if (localPoint) schedule();
    });
    window.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') { activeTouch = event.pointerId; localPoint = { x: event.clientX, y: event.clientY }; schedule(); }
    }, { passive: true });
    window.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' && event.pointerId !== activeTouch) return;
        localPoint = { x: event.clientX, y: event.clientY };
        schedule();
    }, { passive: true });
    window.addEventListener('pointerup', event => { if (event.pointerId === activeTouch) hide(); }, { passive: true });
    window.addEventListener('pointercancel', event => { if (event.pointerId === activeTouch) hide(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') hide(); });
    window.addEventListener('blur', hide);
    window.addEventListener('pagehide', () => { hide(); if (socket) socket.close(); });
    window.addEventListener('pageshow', event => { if (event.persisted) connect(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { hide(); clearTimeout(reconnectTimer); reconnectTimer = null; if (socket) socket.close(); }
        else if (!socket || socket.readyState >= WebSocket.CLOSING) connect();
    });
    const reposition = () => { for (const remote of remotes.values()) render(remote); if (localPoint) schedule(); checkMeetings(); };
    window.addEventListener('scroll', reposition, { passive: true });
    window.addEventListener('resize', reposition, { passive: true });
    setInterval(() => {
        const now = Date.now();
        for (const [id, remote] of remotes) if (now - remote.seen > 15000) remove(id);
        if (localPoint && visible()) publish();
    }, 5000);
    connect();
})();
