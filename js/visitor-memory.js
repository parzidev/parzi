// Browser-local visit history. No URL, form data or cookies leave this module.
document.addEventListener('DOMContentLoaded', () => {
    const endpoint = 'https://log.parzi.dev/api/visitor-memory';
    const prefix = 'parzi:visitor-memory:';
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const uuid = () => {
        if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
    const visitId = uuid();
    const openedAt = Date.now();
    const device = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? 'mobile' : /Windows|Macintosh|Linux|CrOS/i.test(navigator.userAgent) ? 'desktop' : 'other';
    let storage;
    try {
        storage = window.localStorage;
        storage.setItem(`${prefix}probe`, '1');
        storage.removeItem(`${prefix}probe`);
    } catch (_) { storage = null; }
    let browserId = uuid();
    let firstSeen = openedAt;
    let visits = 1;
    let clicks = 0;
    let previousInstagram = false;
    let lastIp = '';
    let sharedPhoneIp = '';
    let previousOpenIp = '';
    let currentIp = '';
    let sawDesktop = false;
    let vpn = false;
    let serverIpChanged = false;
    const lines = {
        vpn: ["a vpn? fine, i’ll pretend i don’t know you.", "new ip? hang on, let me look surprised.", "who’s this again… did you buy it?", "oh, first time here? welcome, then.", "you again? sorry, we’re strangers."],
        Rain: [
            "rain on your end. i'll put the kettle back on.",
            "oh. that tapping’s on your end.",
            "you can stay till it stops. i wasn’t using the branch.",
            "you missed a drop. back of your neck."
        ],
        Drizzle: [
            "barely raining where you are. just enough to stay in.",
            "drizzle again. you can have the dry branch.",
            "one drop on your glasses. right in the middle, of course.",
            "give it a minute. even the rain seems undecided."
        ],
        Snow: [
            "snow where you are. your tracks end at this tab.",
            "snowing over there. i left your place by the window.",
            "snow on the sill. still room for one crow.",
            "funny how quiet your street gets. i can hear the fridge now.",
            "fresh snow. somebody’s already ruined it with shoes."
        ],
        Thunderstorm: [
            "thunder over there. thought it was you knocking.",
            "a storm on your end. i'll leave the light on.",
            "saw the flash. go on, count. everyone does.",
            "if the power goes, i’ll assume you meant goodbye."
        ]
    };
    function pick(pool) { return pool[Math.floor(Math.random() * pool.length)]; }
    function rememberSharedNetwork() {
        if (sawDesktop && currentIp) {
            try { storage?.setItem(prefix + 'shared-phone-ip', currentIp); } catch (_) {}
        }
    }
    function reportIpChange(previousIp) {
        if (vpn) {
            say('ip-change', pick(lines.vpn), 5);
            return;
        }
        const knownPhone = device === 'mobile' && sharedPhoneIp && sharedPhoneIp === previousIp;
        say('ip-change', knownPhone ? 'different network. same phone. i kept your place.' : 'Your IP changed. I still remember you.', 4);
    }
    let ready = false;
    let compactHistory = false;
    let resolveIdentity;
    const identityReady = new Promise(resolve => { resolveIdentity = resolve; });
    let instagramActivated = false;
    let hiddenAt = null;
    let messageTimer = null;
    let lastMessageAt = -Infinity;
    const messages = [];
    const seenMessages = new Set();
    const set = (id, value, title = '') => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
            element.title = title;
            element.classList.remove('loading-value');
        }
    };
    function flushMessage() {
        messageTimer = null;
        if (document.hidden || !messages.length) return;
        const remaining = 12000 - (performance.now() - lastMessageAt);
        if (remaining > 0) {
            messageTimer = window.setTimeout(flushMessage, remaining);
            return;
        }
        messages.sort((a, b) => b.priority - a.priority);
        const message = messages.shift();
        window.dispatchEvent(new CustomEvent('parzi:visitor-message', { detail: message }));
        lastMessageAt = performance.now();
        if (messages.length) messageTimer = window.setTimeout(flushMessage, 12000);
    }
    function say(key, text, priority = 1) {
        if (seenMessages.has(key)) return;
        seenMessages.add(key);
        messages.push({ text, priority });
        messages.sort((a, b) => b.priority - a.priority);
        if (messages.length > 5) messages.length = 5;
        if (messageTimer === null) messageTimer = window.setTimeout(flushMessage, 1500);
    }
    function records() {
        const result = [];
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (!key?.startsWith(`${prefix}visit:`)) continue;
            try {
                const value = JSON.parse(storage.getItem(key));
                if (value.browser_id === browserId && Number.isFinite(value.opened_at)) result.push(value);
            } catch (_) { /* Ignore damaged history entries. */ }
        }
        return result;
    }
    function persistVisit() {
        if (!storage || compactHistory) return;
        try {
            storage.setItem(`${prefix}visit:${visitId}`, JSON.stringify({ browser_id: browserId, opened_at: openedAt, instagram: instagramActivated }));
        } catch (_) { storage = null; }
    }
    async function initialize() {
        function load() {
            if (!storage) return;
            try {
                const storedId = storage.getItem(`${prefix}id`);
                if (uuidPattern.test(storedId || '')) browserId = storedId;
                else storage.setItem(`${prefix}id`, browserId);
                const history = records();
                let summary = {};
                try { summary = JSON.parse(storage.getItem(`${prefix}summary`)) || {}; } catch (_) {}
                if (summary.browser_id !== browserId) summary = {};
                visits = (Number.isInteger(summary.visits) ? summary.visits : 0) + history.length + 1;
                firstSeen = Math.min(openedAt, Number.isFinite(summary.first_seen) ? summary.first_seen : openedAt, ...history.map(record => record.opened_at));
                previousInstagram = summary.instagram === true || history.some(record => record.instagram === true);
                lastIp = storage.getItem(`${prefix}ip`) || '';
                previousOpenIp = lastIp;
                sharedPhoneIp = storage.getItem(prefix + 'shared-phone-ip') || '';
                if (compactHistory) {
                    storage.setItem(`${prefix}summary`, JSON.stringify({ browser_id: browserId, visits, first_seen: firstSeen, instagram: previousInstagram || instagramActivated }));
                    // Migrate older per-open records while holding the browser-wide lock.
                    const keys = [];
                    for (let i = 0; i < storage.length; i++) {
                        const key = storage.key(i);
                        if (key?.startsWith(`${prefix}visit:`)) keys.push(key);
                    }
                    keys.forEach(key => storage.removeItem(key));
                } else persistVisit();
            } catch (_) { storage = null; }
        }
        try {
            if (navigator.locks?.request) {
                compactHistory = true;
                await navigator.locks.request('parzi-visitor-memory', load);
            }
            else load(); // Separate keys per open avoid lost counter updates without Web Locks.
        } catch (_) { compactHistory = false; load(); }
        ready = true;
        resolveIdentity();
        if (storage) {
            if (visits === 1) say('arrival', "don't think we've met. mind the cables.");
            else if (visits === 2) say('return', 'oh. you came back. still on the same branch.', 2);
            else if (openedAt - firstSeen >= 7 * 86400000) say('return', "been a while since we met. same old perch.", 2);
            else say('return', "i should leave a chair here for you.", 2);
            if (previousInstagram) say('previous-instagram', 'You opened the Instagram link on an earlier visit.', 3);
        }
        void send('open');
        if (storage) {
            void fetch('https://log.parzi.dev/api/visitor-links', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
                body: JSON.stringify({ ref: 'parzi', browser_id: browserId, device })
            }).catch(() => {});
        }
    }
    function updateClock(data, start, wallStart) {
        if (!Number.isFinite(data.server_time_ms)) return;
        const rtt = performance.now() - start;
        // Server timestamp is sampled somewhere inside this request; half RTT bounds it.
        const uncertainty = rtt / 2 + 100;
        const difference = wallStart + rtt / 2 - data.server_time_ms;
        const text = Math.abs(difference) <= uncertainty ? 'In sync' : `~${(Math.abs(difference) / 1000).toFixed(1)} s ${difference > 0 ? 'ahead' : 'behind'}`;
        set('visitor-clock', text, `Compared with server time; uncertainty ±${(uncertainty / 1000).toFixed(1)} s`);
    }
    async function request(body) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 6000);
        const start = performance.now();
        const wallStart = Date.now();
        try {
            const response = await fetch(endpoint, {
                method: body ? 'POST' : 'GET',
                ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true } : {}),
                credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal
            });
            if (!response.ok) throw new Error('Visitor memory unavailable');
            const data = await response.json();
            if (Math.abs(Date.now() - wallStart - (performance.now() - start)) < 1000) updateClock(data, start, wallStart);
            return data;
        } finally { window.clearTimeout(timeout); }
    }
    async function send(event) {
        try {
            const data = await request({ ref: 'parzi', browser_id: browserId, visit_id: visitId, event, device });
            if (event !== 'open') return;
            if (storage) {
                if (data.previous_instagram === true) say('previous-instagram', 'You opened the Instagram link on an earlier visit.', 3);
                if (data.ip_changed === true) {
                    serverIpChanged = true;
                    if (currentIp) reportIpChange(previousOpenIp);
                    else window.setTimeout(() => reportIpChange(previousOpenIp), 6000);
                }
            }
            const other = data.same_network_other_device;
            if (device === 'mobile' && (other === true || other === 'desktop')) {
                sawDesktop = true;
                rememberSharedNetwork();
                say('network-device', 'same wi-fi, smaller screen. funny.', 2);
            } else if (device === 'desktop' && (other === true || other === 'mobile')) {
                say('network-device', 'same wi-fi, bigger screen. funny.', 2);
            }
        } catch (_) { /* Local history and live events remain usable offline. */ }
    }
    set('visitor-clock', '—');
    void initialize();
    function activate(event) {
        if (!event.isTrusted || (event.type === 'auxclick' && event.button !== 1)) return;
        if (event.type !== 'auxclick') {
            clicks++;
            if (clicks === 4) say('clicks', 'heard that one from the other branch.');
        }
        const link = event.target?.closest?.('a');
        if (!link || instagramActivated) return;
        let url;
        try { url = new URL(link.href); } catch (_) { return; }
        if (!['instagram.com', 'www.instagram.com'].includes(url.hostname) || !['https:', 'http:'].includes(url.protocol)) return;
        instagramActivated = true;
        // Store synchronously before navigation; network delivery is best effort.
        if (ready) persistVisit();
        say('instagram', 'You opened the Instagram link.', 3);
        const record = () => {
            persistVisit();
            if (compactHistory && storage) {
                void navigator.locks.request('parzi-visitor-memory', () => {
                    try {
                        const summary = JSON.parse(storage.getItem(`${prefix}summary`));
                        if (summary?.browser_id === browserId) { summary.instagram = true; storage.setItem(`${prefix}summary`, JSON.stringify(summary)); }
                    } catch (_) {}
                }).catch(() => {});
            }
            void send('instagram');
        };
        if (ready) record();
        else void identityReady.then(record);
    }
    document.addEventListener('click', activate, true);
    document.addEventListener('auxclick', activate, true);
    window.addEventListener('parzi:visitor-ip', event => {
        const ip = event.detail?.ip;
        if (typeof ip !== 'string' || !ip.trim()) return;
        identityReady.then(() => {
            vpn = event.detail.vpn === true;
            if (serverIpChanged || (lastIp && lastIp !== ip)) reportIpChange(lastIp);
            currentIp = ip;
            rememberSharedNetwork();
            lastIp = ip;
            try { storage?.setItem(`${prefix}ip`, ip); } catch (_) { /* Optional memory. */ }
        });
    });
    window.addEventListener('parzi:visitor-weather', event => {
        const pool = lines[event.detail];
        if (Array.isArray(pool)) say('weather', pick(pool), 2);
    });
    window.addEventListener('parzi:visitor-charging', () => say('charging', 'You plugged in your device.', 4));
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = performance.now();
        else {
            if (hiddenAt !== null && performance.now() - hiddenAt > 15000) say('tab-return', 'You came back to this tab.', 2);
            hiddenAt = null;
            flushMessage();
            set('visitor-clock', '—');
            void request().catch(() => {});
        }
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            set('visitor-clock', '—');
            void request().catch(() => {}); // BFCache restoration is not another page open.
        }
    });
});
