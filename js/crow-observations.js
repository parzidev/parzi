// Small observations use this browser's history and events from this page.
(() => {
    const prefix = 'parzi:crow-observations:';
    const once = new Set();
    function read(key, fallback) {
        try { return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback; }
        catch { return fallback; }
    }
    function write(key, value) {
        try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch { /* Optional memory. */ }
    }
    function say(key, pool, priority = 2) {
        if (document.hidden || once.has(key)) return;
        once.add(key);
        window.dispatchEvent(new CustomEvent('parzi:visitor-message', {
            detail: { text: pool[Math.floor(Math.random() * pool.length)], priority }
        }));
    }
    window.addEventListener('parzi:ip-copied', event => {
        if (typeof event.detail?.ip === 'string') write('copied-ip', event.detail.ip);
    });
    window.addEventListener('parzi:visitor-ip', event => {
        const copied = read('copied-ip', '');
        if (copied && event.detail?.ip && copied !== event.detail.ip) {
            say('copied-ip', ["kept a copy of the old one, did you?", "you saved the old address. sentimental."], 5);
            write('copied-ip', '');
        }
    });
    let firstBatterySample = true;
    window.addEventListener('parzi:battery-sample', event => {
        const { level, charging } = event.detail;
        if (!Number.isFinite(level) || level < 0 || level > 100 || typeof charging !== 'boolean') return;
        if (firstBatterySample && charging && read('low-battery', false)) {
            say('cable', ['found the cable, then.']);
        }
        firstBatterySample = false;
        write('low-battery', level <= 3 && !charging);
    });
    let skippedThisVisit = false;
    window.addEventListener('parzi:intro-skipped', () => {
        if (skippedThisVisit) return;
        skippedThisVisit = true;
        write('intro-skips', Math.min(10, read('intro-skips', 0) + 1));
    });
    window.addEventListener('parzi:intro-finished', () => {
        if (read('intro-skips', 0) >= 2) {
            say('intro-watched', ["oh. you stayed for this bit.", "let the credits roll this time, did you?"]);
            write('intro-skips', 0);
        }
    });
    function initialize() {
        const now = Date.now();
        const hour = new Date(now).getHours();
        const nightHistory = read('night-history', []);
        const nights = Array.isArray(nightHistory) ? nightHistory.filter(time => Number.isFinite(time) && time <= now).slice(-2) : [];
        if (hour >= 0 && hour < 5 && (!nights.length || now - nights.at(-1) >= 30 * 60000)) {
            write('night-history', [...nights, now].slice(-2));
        } else if (hour >= 8 && hour < 18 && nights.length >= 2 && !read('seen-daylight', false)) {
            say('daylight', ["so that’s you in daylight.", "oh. you exist before midnight too."]);
            write('seen-daylight', true);
        }
        let lastVisibleTick = document.hidden ? null : now;
        document.addEventListener('selectionchange', () => {
            const selection = window.getSelection();
            const nameNode = document.querySelector('#profile-heading')?.firstChild;
            if (nameNode && selection?.rangeCount === 1 && selection.anchorNode === nameNode
                && selection.focusNode === nameNode && selection.toString().trim() === 'parzi') {
                say('name', ['yes?'], 4);
            }
        });
        let lightAt = null;
        let pokes = 0;
        let pokeTimer;
        document.addEventListener('click', event => {
            if (!event.isTrusted) return;
            if (event.target?.closest?.('#current-time')) {
                const localHour = new Date().getHours();
                const istanbulHour = Number(new Intl.DateTimeFormat('en-GB', {
                    timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23'
                }).format(new Date()));
                if (localHour < 5) say('clock', [istanbulHour < 5 ? 'no, it’s late here too.' : 'still up? the clocks here have moved on.']);
                else if (istanbulHour < 5) say('clock', ['it’s late here. you can keep your hours.']);
                else if (istanbulHour === localHour) say('clock', ['same hour on both clocks. i checked too.']);
                else say('clock', [`your clock says ${String(localHour).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}. i’ll leave this one on istanbul.`]);
            }
            const option = event.target?.closest?.('[data-theme-option]');
            if (option?.dataset.themeOption === 'light') lightAt = Date.now();
            if (option?.dataset.themeOption === 'dark' && lightAt !== null) {
                if (Date.now() - lightAt < 5000) say('theme', ["yeah. bit much.", "i squinted too.", "there. better."]);
                lightAt = null;
            }
            if (event.target?.closest?.('.wander-bot')) {
                pokes++;
                window.clearTimeout(pokeTimer);
                if (pokes >= 3) pokeTimer = window.setTimeout(() => {
                    say('poking-stopped', ["you stopped. somehow that’s worse.", "oh. we’re done with that, then."]);
                }, 20000);
            }
        });
        let hiddenAt;
        let leftOnRain = false;
        let rainLine;
        window.addEventListener('parzi:crow-spoke', event => {
            rainLine = event.detail?.rain ? event.detail.text : null;
        });
        document.addEventListener('visibilitychange', () => {
            lastVisibleTick = document.hidden ? null : Date.now();
            if (document.hidden) {
                hiddenAt = Date.now();
                const line = document.querySelector('.wander-bot__bubble.is-visible')?.textContent || '';
                leftOnRain = Boolean(rainLine && line === rainLine);
            } else if (leftOnRain && hiddenAt && Date.now() - hiddenAt >= 15000) {
                say('rain-return', ["anyway. as i was saying. rain.", "still raining. you didn’t miss much."]);
                leftOnRain = false;
            }
        });
        // A heartbeat distinguishes live tabs from history left by a closed browser.
        const tabId = crypto.randomUUID();
        const tabs = () => {
            const value = read('tabs', {});
            return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        };
        function heartbeat() {
            const live = tabs();
            const time = Date.now();
            if (!document.hidden && lastVisibleTick !== null && time >= lastVisibleTick && time - lastVisibleTick <= 20000
                && new Date(lastVisibleTick).getHours() === 23 && new Date(time).getHours() === 0) {
                say('midnight', ['yesterday you were here too. a few seconds ago.']);
            }
            lastVisibleTick = document.hidden ? null : time;
            for (const id of Object.keys(live)) if (!Number.isFinite(live[id]) || time - live[id] > 20000) delete live[id];
            live[tabId] = time;
            write('tabs', live);
            if (Object.keys(live).length > 1) say('multiple-tabs', ["i was in the other tab. could’ve called.", "two tabs. i only brought one chair."]);
        }
        heartbeat();
        let interval = window.setInterval(heartbeat, 10000);
        window.addEventListener('pagehide', () => {
            window.clearInterval(interval);
            interval = null;
            window.clearTimeout(pokeTimer);
            const live = tabs();
            delete live[tabId];
            write('tabs', live);
        });
        window.addEventListener('pageshow', event => {
            if (event.persisted) {
                heartbeat();
                if (interval === null) interval = window.setInterval(heartbeat, 10000);
            }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else initialize();
})();
