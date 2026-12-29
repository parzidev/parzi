// Wandering crow
(function () {
    let messages = [];
    let partyMessages = [], partyDeck = [];
    let partying = false, nextPartyLineAt = 0, lastPartyLine = '';
    const partyRig = document.querySelector('.party-rig');
    const inParty = () => !!document.documentElement?.hasAttribute?.('data-party');
    let transitionMessages = [];
    let perchMessages = [];
    let anatomyReplies = [];
    let anatomyStarted = null, lastAnatomyReply = -Infinity;
    let anatomyDiscovered = false, previousAnatomyLine = '';
    const galataMessages = new Map();
    let eventMessages = {};
    const crowMessages = new Set();
    // One local speaker owns the bubble, including the shared bird's idle lines.
    const speechQueue = [];
    const recentSpeech = new Map();
    let activeSpeech = null;
    let secretSpeech = null;
    let speechReadyAt = 0;
    let ambientVersion = '';
    let speechSequence = 0;
    let observationsRead = 0;
    const interludes = new Set();

    // Party speech belongs to this tab, never to the bird's shared window state.
    function syncParty(now) {
        const enabled = inParty();
        if (partying === enabled) return;
        partying = enabled;
        activeSpeech = secretSpeech = null;
        speechQueue.length = 0;
        speechReadyAt = 0;
        nextPartyLineAt = now + 800;
    }

    function speakParty(now) {
        if (!partyMessages.length) return;
        if (!partyDeck.length) partyDeck = [...partyMessages];
        const choices = partyDeck.filter(line => line !== lastPartyLine);
        lastPartyLine = getRandomMessage(choices.length ? choices : partyDeck);
        partyDeck.splice(partyDeck.indexOf(lastPartyLine), 1);
        startSpeech({ kind: 'party', text: lastPartyLine }, now);
        nextPartyLineAt = now + randomBetween(11500, 16500);
    }

    function validAnchor(anchor) {
        if (typeof anchor?.getBoundingClientRect !== 'function') return false;
        const rect = anchor.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
    }

    function enqueueSpeech(message) {
        if (inParty()) return null;
        const now = Date.now();
        if (typeof message.text !== 'string' || !message.text.trim() || message.text.length > 500) return null;
        for (const [text, at] of recentSpeech) if (now - at > 45000) recentSpeech.delete(text);
        if (activeSpeech?.text === message.text || speechQueue.some(item => item.text === message.text)
            || recentSpeech.has(message.text)) return null;
        const item = { ...message, receivedAt: now, sequence: speechSequence++ };
        speechQueue.push(item);
        speechQueue.sort((a, b) => b.priority - a.priority || a.sequence - b.sequence);
        speechQueue.splice(8);
        return speechQueue.includes(item) ? item : null;
    }

    function startSpeech(item, now) {
        if (inParty() !== (item.kind === 'party')) return;
        const index = speechQueue.indexOf(item);
        if (index >= 0) speechQueue.splice(index, 1);
        activeSpeech = { ...item, startedAt: now, until: now + Math.max(item.kind === 'visitor' ? 5000 : 3500, item.text.length * 85) };
        recentSpeech.set(item.text, now);
        if (item.kind === 'ambient' || item.kind === 'interlude') observationsRead = 0;
        // Once a contextual line starts, old idle chatter loses its occasion.
        if (item.kind !== 'ambient') {
            for (let i = speechQueue.length - 1; i >= 0; i--) {
                if (speechQueue[i].kind === 'ambient') speechQueue.splice(i, 1);
            }
        }
        window.dispatchEvent(new CustomEvent('parzi:crow-spoke', {
            detail: { text: item.text, rain: item.rain === true, kind: item.kind }
        }));
    }

    function updateSpeech(now) {
        if (activeSpeech && now >= activeSpeech.until) {
            if (activeSpeech.kind === 'visitor' || activeSpeech.kind === 'social') observationsRead++;
            speechReadyAt = activeSpeech.until + 1200;
            activeSpeech = null;
        }
        if (partying) {
            if (!activeSpeech && !document.hidden && !nazarEntryUntil && !nazar?.carrying
                && consoleTrip?.kind !== 'sleep' && now >= nextPartyLineAt) speakParty(now);
            return;
        }
        for (let i = speechQueue.length - 1; i >= 0; i--) {
            const item = speechQueue[i];
            const lifetime = item.kind === 'social' ? 15000 : item.kind === 'ambient' ? 8000 : 45000;
            if ((item.stillRelevant && !item.stillRelevant()) || now - item.receivedAt > lifetime || (item.anchor && !validAnchor(item.anchor))) speechQueue.splice(i, 1);
        }
        if (!activeSpeech && !nazarEntryUntil && !nazar?.carrying && !document.hidden && now >= speechReadyAt && speechQueue.length) {
            const next = speechQueue[0];
            if (observationsRead >= 3 && interludes.size < 2 && next.kind === 'visitor' && next.priority <= 3) {
                const choices = messages.filter(text => !interludes.has(text)
                    && now - (recentSpeech.get(text) ?? -Infinity) > 45000);
                if (choices.length) {
                    const text = choices[Math.floor(Math.random() * choices.length)];
                    interludes.add(text);
                    startSpeech({ kind: 'interlude', text }, now);
                    return;
                }
            }
            startSpeech(next, now);
        }
    }
    let initialized = false;
    const memoryStorage = new Map();
    let storageAvailable = true;

    function readStorage(key) {
        if (storageAvailable) {
            try {
                const value = localStorage.getItem(key);
                memoryStorage.set(key, value);
                return value;
            } catch { storageAvailable = false; }
        }
        return memoryStorage.get(key) ?? null;
    }

    function writeStorage(key, value) {
        memoryStorage.set(key, value);
        if (storageAvailable) {
            try { localStorage.setItem(key, value); }
            catch { storageAvailable = false; }
        }
    }

    window.addEventListener('parzi:visitor-message', event => {
        const detail = event.detail || {};
        enqueueSpeech({ text: detail.text, kind: 'visitor', rain: detail.rain,
            stillRelevant: typeof detail.stillRelevant === 'function' ? detail.stillRelevant : null,
            priority: Number.isFinite(detail.priority) ? Math.max(1, Math.min(5, detail.priority)) : 1 });
    });

    const bot = document.createElement('button');
    bot.type = 'button';
    bot.className = 'wander-bot';
    bot.setAttribute('aria-label', 'Wandering crow');
    bot.dataset.direction = 'right';
    bot.innerHTML = `
        <canvas class="wander-bot__crow" width="144" height="144" aria-hidden="true"></canvas>
        <span class="wander-bot__bubble"></span>
    `;

    const STORAGE_KEY = 'wanderBotState';
    const WINDOWS_KEY = 'wanderBotWindows';
    const BOT_SIZE = 72;
    const OWNER_TIMEOUT = 2200;
    const WINDOW_TIMEOUT = 4000;
    const WRITE_INTERVAL = 90;
    const instanceId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const bubble = bot.querySelector('.wander-bot__bubble');
    bubble.setAttribute('aria-live', 'polite');
    window.addEventListener('parzi:social-aside', event => {
        const detail = event.detail;
        if (!initialized || document.hidden || !state || !validAnchor(detail?.anchor)) return;
        const item = enqueueSpeech({ text: detail.text, anchor: detail.anchor, kind: 'social',
            priority: 6, hold: detail.hold === true });
        if (!item) return;
        if (item.hold && !activeSpeech?.hold) startSpeech(item, Date.now());
        else if (!activeSpeech && Date.now() >= speechReadyAt) startSpeech(item, Date.now());
        renderBot();
        detail.shown = activeSpeech?.text === detail.text && bubble.classList.contains('is-visible');
    });
    window.addEventListener('parzi:secret-crow', event => {
        if (inParty()) return;
        const detail = event.detail;
        if (!Number.isSafeInteger(detail?.token)) return;
        if (detail.text === null) {
            if (secretSpeech?.token === detail.token) secretSpeech = null;
        } else if (typeof detail.text === 'string' && detail.text.length <= 500) {
            secretSpeech = { token: detail.token, text: detail.text, kind: 'secret', lang: 'en' };
        }
        if (initialized && state) renderBot();
    });
    let canvas = bot.querySelector('.wander-bot__crow');
    let context = null;
    let raven = null;
    let rendererAttempts = 0;
    let lastRavenDraw = 0;
    let lastReducedPose = '';

    function useSprite() {
        const replacement = canvas.cloneNode(false);
        replacement.width = replacement.height = BOT_SIZE * 2;
        canvas.replaceWith(replacement);
        canvas = replacement;
        context = canvas.getContext('2d');
        raven = null;
        lastReducedPose = '';
        lastDrawnFrame = '';
        bot.dataset.renderer = 'sprite';
    }
    function startRenderer() {
        if (!window.RavenRenderer) { useSprite(); return; }
        rendererAttempts++;
        try {
            raven = new window.RavenRenderer(canvas, { onFailure(error) {
                const lost = error.message.includes('context lost');
                useSprite();
                // A recovered GPU gets one fresh context; ordinary load failures stay on sprites.
                if (lost && rendererAttempts < 2) setTimeout(() => {
                    const replacement = canvas.cloneNode(false);
                    canvas.replaceWith(replacement);
                    canvas = replacement;
                    context = null;
                    startRenderer();
                }, 3000);
            } });
            raven?.ready.then(ready => { if (ready) bot.dataset.renderer = 'webgl'; }).catch(() => useSprite());
        } catch { useSprite(); }
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const flightImage = new Image();
    const perchImage = new Image();
    flightImage.src = 'images/crow-flight-32.png';
    perchImage.src = 'images/crow-perch-8.png';
    // Explicit source bounds isolate every bird from its neighbours in the atlas.
    const flightFrames = [
        [23,41,224,245], [245,55,444,245], [465,69,663,246], [684,83,882,246],
        [905,91,1102,246], [1124,92,1322,246], [1343,106,1543,246], [1563,115,1763,246],
        [23,292,224,432], [244,309,444,432], [465,328,664,433], [685,332,883,433],
        [904,345,1103,433], [1124,345,1321,433], [1341,347,1543,477], [1560,349,1761,466],
        [22,526,224,653], [242,524,443,638], [462,516,662,625], [682,510,881,611],
        [902,509,1101,611], [1122,511,1323,619], [1341,511,1540,612], [1561,484,1760,612],
        [24,679,224,831], [244,684,444,832], [465,680,664,832], [685,667,883,832],
        [903,659,1102,832], [1122,654,1323,832], [1342,646,1545,832], [1562,642,1764,832]
    ];
    const perchFrames = [
        [51,52,448,512], [491,138,887,513], [918,203,1313,501], [1340,274,1743,501],
        [56,583,433,828], [495,583,871,828], [931,583,1306,828], [1352,583,1728,827]
    ];
    const textPerchSelectors = ['.name', '.visitor-heading'];
    const edgePerchSelectors = ['.step-progress', '.album-cover-container', '.ferry-perch'];
    const perchSelectors = [...textPerchSelectors, ...edgePerchSelectors];
    const TOWER_REVISIT_DELAY = 30000;
    const PERCH_FOOT_X = 40.5;
    const PERCH_FOOT_Y = 67.75;
    const PERCH_FOOT_SPAN = 17;
    // Talon centres in the atlas; the first two landing poses are still airborne.
    const perchFeet = [null, null, [1141, 499], [1566, 499], [276.5, 826], [714, 826], [1149.5, 826], [1570, 826]];
    // Tip height relative to the top of each sprite crop.
    const flightTip = [157,143,129,115,107,106,93,84,93,75,56,53,41,41,42,42,42,42,48,55,55,56,56,84,105,100,105,119,127,130,138,144];
    const perchTip = [272,188,124,52,49,48,49,49];
    let spriteBeak = null;
    const glyphCanvas = document.createElement('canvas');
    const glyphContext = glyphCanvas.getContext('2d', { willReadFrequently: true });
    const glyphCache = new Map();
    let textPerchCache = new WeakMap();
    let crowSize = BOT_SIZE;
    let lastDrawnFrame = '';
    let lastFlightFrame = 0;
    let approachSprite = null;

    function stepSpriteFrame(from, target, steps) {
        const forward = (target - from + 32) % 32;
        const backward = (from - target + 32) % 32;
        const direction = forward <= backward ? 1 : -1;
        return (from + direction * Math.min(steps, forward, backward) + 32) % 32;
    }
    let state = readState();
    let lastSharedState = JSON.stringify(state);
    let mouseX = -9999;
    let mouseY = -9999;
    let lastWriteAt = 0;
    let towerSurfaces = [];
    let towerWasVisible = false;
    let towerArrivalPending = true;
    const towerVisits = new Map();
    const towerKinds = new Map();
    let lastTowerId = '';
    let towerProjectionCache = null;
    let towerStory = null;
    let towerAPI = null;
    let roofScene = null;
    let terraceScenePlayed = false;
    let rememberedVisitNight = '';
    const WINDOW_MEMORY_KEY = 'wanderBotGalataWindow';
    const istanbulNightDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
    });

    function nightKey(time) {
        // Keep evening, midnight and the following morning in the same night.
        return istanbulNightDate.format(new Date(time - 12 * 60 * 60 * 1000));
    }
    const towerLines = {
        finial: 'towerFinial', eave: 'towerEave', railing: 'towerRailing',
        sill: 'towerSill', ledge: 'towerLedge', step: 'towerStep', terrace: 'towerTerrace'
    };

    let viewportWidth = window.innerWidth;
    let hiddenAt = 0;
    let returnLineAt = 0;
    let returnEvent = performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ? 'backNavigation' : '';
    if (returnEvent) returnLineAt = Date.now() + 2300;

    // Local destinations and callbacks never enter shared storage.
    let carrotTrip = null;
    function finishCarrot() {
        const trip = carrotTrip;
        if (!trip) return;
        carrotTrip = null;
        trip.carrot?.remove();
        try { trip.done(); } catch { /* The snow scene may already have gone away. */ }
    }
    function cancelCarrotFlight() {
        if (!carrotTrip) return;
        finishCarrot();
        const latest = readState() || state;
        if (latest.ownerId === instanceId && state.ownerId === instanceId) { takeOff(); writeState(state); }
    }
    function carrotPoint(callback) {
        try {
            const point = callback();
            if (Number.isFinite(point?.x) && Number.isFinite(point?.y) && Number.isFinite(point?.size)
                && point.x >= 0 && point.x < window.innerWidth && point.y >= 0 && point.y < window.innerHeight)
                return { x: point.x, y: point.y, size: Math.max(4, Math.min(14, point.size)) };
        } catch { /* A removed snow scene cancels the visit. */ }
        return null;
    }
    function carrotDestination(origin) {
        const candidates = [];
        perchSelectors.forEach(selector => document.querySelectorAll(selector).forEach((element, index) => {
            const surface = getLocalPerchSurface(element, selector);
            if (!surface?.points.length) return;
            const perch = { windowId: instanceId, selector, index, ratio: .5,
                direction: state.direction, called: true, spoke: true };
            candidates.push({ perch, point: getPerchPoint(perch) });
        }));
        candidates.push(...towerSurfaces.map(towerCandidate));
        const win = getCurrentWindowShape();
        return candidates.find(({ point }) => point && point.x >= win.x + 4 && point.y >= win.y + 4
            && point.x + crowSize < win.x + window.innerWidth - 4
            && point.y + crowSize < win.y + window.innerHeight - 4
            && distance(point.x + crowSize / 2 - win.x, point.y + crowSize / 2 - win.y, origin.x, origin.y) > 140);
    }
    function updateCarrot(time) {
        const trip = carrotTrip;
        if (!trip) return false;
        if (document.hidden || state.ownerId !== instanceId || time - trip.at > 22000) {
            finishCarrot();
            if (state.ownerId === instanceId) takeOff();
            return false;
        }
        if (trip.carrot) {
            if (trip.destination && time - trip.takenAt >= 280) {
                approachPerch(trip.destination, true);
                trip.destination = null;
            }
            if (state.motion === 'perched') {
                trip.landedAt ||= time;
                if (time - trip.landedAt >= 1600) finishCarrot();
            } else if (!state.perch && time - trip.takenAt > 4500) finishCarrot();
            return false;
        }
        const point = carrotPoint(trip.locate);
        if (!point) { finishCarrot(); takeOff(); return false; }
        const win = getCurrentWindowShape();
        const tip = raven?.beakPoint || spriteBeak;
        const x = tip?.x ?? crowSize * (trip.direction === 'left' ? .2 : .8);
        const y = tip?.y ?? crowSize * .4;
        state.targetX = win.x + point.x - x;
        state.targetY = win.y + point.y - y;
        const elapsed = Math.max(0, Math.min(100, time - state.updatedAt));
        if (state.motion !== 'perched' && window.RavenFlight?.advance) window.RavenFlight.advance(state, elapsed, { reducedMotion: reducedMotion.matches });
        else {
            const blend = 1 - Math.exp(-elapsed / 220);
            state.x += (state.targetX - state.x) * blend;
            state.y += (state.targetY - state.y) * blend;
        }
        state.bank = 0;
        state.updatedAt = time;
        const gap = distance(state.x + x - win.x, state.y + y - win.y, point.x, point.y);
        if (gap < 10 && state.motion !== 'perched') {
            state.motion = 'perched'; state.motionAt = time;
            state.vx = state.vy = 0;
            return true;
        }
        if (state.motion === 'perched' && gap < (trip.pickAt ? 6 : 3) && tip) {
            if (!trip.pickAt) { trip.pickAt = time; state.gesture = { kind: 'pick', at: time }; }
            if (time - trip.pickAt >= 320) {
                const taken = carrotPoint(trip.take);
                if (!taken) { finishCarrot(); takeOff(); return false; }
                const carrot = document.createElement('span');
                carrot.setAttribute('aria-hidden', 'true');
                carrot.style.cssText = `position:absolute;left:0;top:0;width:${taken.size}px;height:${Math.max(2, Math.min(4, taken.size * .33))}px;background:#d0803b;clip-path:polygon(0 0,100% 50%,0 100%);transform-origin:0 50%;pointer-events:none`;
                trip.carrot = carrot;
                trip.takenAt = time;
                bot.appendChild(carrot);
                takeOff(true);
                trip.destination = carrotDestination(taken);
                if (trip.destination) {
                    trip.destination.perch.called = trip.destination.perch.spoke = true;
                    state.targetX = trip.destination.point.x;
                    state.targetY = trip.destination.point.y;
                }
                writeState(state);
            }
        }
        return true;
    }
    let consoleTrip = null;
    let stolenLetter = null;
    let heldLetter = null;
    let nazarEntryUntil = 0;
    let nazar = null;
    let lastPointer = null;
    function consolePoint(element) {
        try {
            if (!element || element.nodeType !== 1 || element.ownerDocument !== document || !element.isConnected) return null;
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            if (!rect.width || !rect.height || style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0) return null;
            if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) return null;
            const surface = getLocalPerchSurface(element, 'console');
            const point = surface?.points.reduce((best, p) => Math.abs(p.x - rect.width / 2) < Math.abs(best.x - rect.width / 2) ? p : best);
            return { x: rect.left + (point?.x ?? rect.width / 2), y: rect.top + (point?.y ?? 0) };
        } catch { return null; }
    }
    function claimConsole(kind, element = null) {
        finishCarrot();
        state = readState() || state || createState();
        state.ownerId = state.windowId = instanceId;
        state.perch = null;
        state.gesture = null;
        state.motion = 'flight';
        state.motionAt = state.updatedAt = Date.now();
        state.vx = state.vy = state.bank = 0;
        roofScene = null;
        consoleTrip = { kind, element, point: lastPointer || { x: window.innerWidth / 2, y: window.innerHeight / 2 }, at: Date.now(), arrived: 0, direction: state.direction || 'right' };
        const destination = element ? consolePoint(element) : consoleTrip.point;
        if (destination) consoleTrip.direction = destination.x + getCurrentWindowShape().x > state.x + crowSize / 2 ? 'right' : 'left';
        state.direction = consoleTrip.direction;
        writeState(state);
    }
    function restoreLetter() {
        if (stolenLetter) {
            const { node, before, after } = stolenLetter;
            if (node.isConnected && node.data === after) node.data = before;
        }
        stolenLetter = null;
        heldLetter?.remove();
        heldLetter = null;
        invalidateTextPerches();
    }
    function releaseConsole() {
        consoleTrip = null;
        state.gesture = null;
        takeOff();
    }
    function consoleUpdate(time) {
        if (!consoleTrip) return false;
        if (state.ownerId !== instanceId || document.hidden) {
            restoreLetter(); consoleTrip = null; return false;
        }
        const trip = consoleTrip;
        const win = getCurrentWindowShape();
        let point = trip.element ? consolePoint(trip.element) : trip.point;
        if (point && trip.element && ['steal', 'return'].includes(trip.kind)) {
            try {
                const node = stolenLetter?.node || Array.from(trip.element.childNodes).find(n => n.nodeType === 3 && n.data.includes('parzi'));
                if (node) {
                    const index = node.data.indexOf(stolenLetter ? 'pari' : 'parzi') + 3;
                    const range = document.createRange();
                    range.setStart(node, index); range.setEnd(node, Math.min(node.length, index + 1));
                    const rect = range.getBoundingClientRect();
                    if (rect.width && rect.height) point = { x: rect.left + rect.width / 2, y: point.y };
                }
            } catch { /* A changing heading still has a safe top-edge destination. */ }
        }
        if (!point) { restoreLetter(); releaseConsole(); return false; }
        if (trip.kind === 'steal') {
            if (stolenLetter && trip.pickPoint) point = trip.pickPoint;
            else trip.pickPoint = { ...point };
        }
        const scale = crowSize / BOT_SIZE;
        if (trip.support) {
            const support = getPerchPoint(trip.support);
            if (!support) { releaseConsole(); return false; }
            point = { x: support.x - win.x + (trip.direction === 'left' ? BOT_SIZE - PERCH_FOOT_X : PERCH_FOOT_X) * scale, y: support.y - win.y + PERCH_FOOT_Y * scale };
        }
        const footX = (trip.direction === 'left' ? BOT_SIZE - PERCH_FOOT_X : PERCH_FOOT_X) * scale;
        const x = Math.max(0, Math.min(window.innerWidth - crowSize, point.x - footX));
        const y = Math.max(0, Math.min(window.innerHeight - crowSize, point.y - PERCH_FOOT_Y * scale));
        state.targetX = win.x + x; state.targetY = win.y + y;
        if (trip.kind === 'sleep' && trip.arrived && trip.support) {
            state.x = state.targetX; state.y = state.targetY;
        }
        const elapsed = Math.max(0, Math.min(100, time - state.updatedAt));
        const blend = 1 - Math.exp(-elapsed / (reducedMotion.matches ? 100 : 220));
        state.x += (state.targetX - state.x) * blend;
        state.y += (state.targetY - state.y) * blend;
        state.updatedAt = time;
        if (distance(state.x, state.y, state.targetX, state.targetY) < 2) {
            state.x = state.targetX; state.y = state.targetY;
            if (!trip.arrived) { trip.arrived = time; state.motion = 'perched'; state.motionAt = time; }
            if (trip.kind === 'sleep') state.gesture ||= { kind: 'sleep', at: time };
            if (trip.kind === 'steal') {
                state.gesture ||= { kind: 'pick', at: time };
                if (time - trip.arrived >= 300 && !stolenLetter) {
                    const node = Array.from(trip.element.childNodes).find(n => n.nodeType === 3 && n.data.includes('parzi'));
                    if (!node) { releaseConsole(); return false; }
                    const before = node.data, index = before.indexOf('parzi') + 3;
                    const after = before.slice(0, index) + before.slice(index + 1);
                    stolenLetter = { node, before, after };
                    let origin = null;
                    try {
                        const range = document.createRange(); range.setStart(node, index); range.setEnd(node, index + 1);
                        const rect = range.getBoundingClientRect();
                        origin = { x: rect.left, y: rect.top, size: parseFloat(getComputedStyle(trip.element).fontSize) || 18, at: time };
                    } catch { /* Sprite environments can use the beak anchor directly. */ }
                    stolenLetter.origin = origin;
                    node.data = after;
                    heldLetter = document.createElement('span');
                    heldLetter.textContent = 'z'; heldLetter.setAttribute('aria-hidden', 'true');
                    const style = getComputedStyle(trip.element);
                    Object.assign(heldLetter.style, { position: 'absolute', pointerEvents: 'none', fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontSize: '18px', color: 'var(--text-color, inherit)', lineHeight: '1', left: '0', top: '0' });
                    bot.appendChild(heldLetter);
                    invalidateTextPerches();
                }
                if (time - trip.arrived >= 700) { releaseConsole(); return false; }
            } else if (trip.kind === 'return') {
                if (time - trip.arrived >= 350) { restoreLetter(); releaseConsole(); return false; }
            } else if (trip.kind !== 'sleep' && time - trip.arrived >= 5000) { releaseConsole(); return false; }
        } else { state.motion = 'flight'; trip.arrived = 0; state.gesture = null; }
        return true;
    }
    function crow(element) {
        claimConsole('visit', consolePoint(element) ? element : null);
    }
    crow.nazar = () => {
        const heading = document.getElementById('profile-heading');
        if (!initialized || !heading || document.hidden || consoleTrip || heldLetter || nazar?.carrying) return;
        if (!validAnchor(heading)) heading.scrollIntoView({ block: 'center', behavior: 'instant' });
        deliverNazar(heading);
    };
    crow.steal = () => {
        if (stolenLetter || consoleTrip?.kind === 'steal') return 'z';
        const heading = document.getElementById('profile-heading');
        if (!consolePoint(heading)) {
            try { heading?.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch { /* Unsupported targets cannot be stolen. */ }
        }
        if (!consolePoint(heading) || !Array.from(heading.childNodes).some(n => n.nodeType === 3 && n.data.includes('parzi'))) return undefined;
        claimConsole('steal', heading);
        return 'z';
    };
    crow.return = () => {
        if (stolenLetter) {
            const heading = document.getElementById('profile-heading');
            if (consolePoint(heading)) claimConsole('return', heading);
            else { restoreLetter(); if (consoleTrip) releaseConsole(); }
        } else if (consoleTrip?.kind === 'steal') releaseConsole();
    };
    crow.give = value => { if (value === 'z') crow.return(); };
    crow.sleep = () => {
        if (consoleTrip?.kind === 'sleep') return;
        const selected = consoleTrip?.element;
        if (selected && consolePoint(selected)) {
            const direction = consoleTrip.direction;
            claimConsole('sleep', selected); consoleTrip.direction = direction;
            return;
        }
        const current = state?.perch;
        if (current?.windowId === instanceId && getPerchPoint(current)) {
            claimConsole('sleep');
            consoleTrip.support = current;
            consoleTrip.direction = current.direction || consoleTrip.direction;
            return;
        }
        const support = [document.getElementById('profile-heading'), ...perchSelectors.flatMap(selector => Array.from(document.querySelectorAll(selector)))].find(element => consolePoint(element));
        if (support) claimConsole('sleep', support);
    };
    crow.wake = () => { if (consoleTrip?.kind === 'sleep') releaseConsole(); };
    Object.defineProperty(crow, 'thoughts', { get: () => {
        if (inParty()) return activeSpeech?.kind === 'party' ? activeSpeech.text : partyMessages[0];
        if (consoleTrip?.kind === 'sleep') return 'five more minutes.';
        if (stolenLetter) return 'this letter is mine.';
        if (consoleTrip && !consoleTrip.arrived) return 'on my way.';
        const element = consoleTrip?.element;
        if (element?.id === 'visitor-heading') return 'you make a decent perch.';
        if (element?.id === 'profile-heading') return 'parzi has a spare letter.';
        if (consoleTrip && !element && !consoleTrip.support) return 'right where you pointed.';
        const support = consoleTrip?.support || state?.perch;
        if (support?.towerId) return 'i can see the city from here.';
        if (support?.selector === '.ferry-perch') return 'waiting for the next crossing.';
        return state?.motion === 'perched' ? 'a decent place to sit.' : 'looking for somewhere to land.';
    } });
    window.crow = crow;
    console.log("crow: you weren't supposed to find me here.");
    window.addEventListener('pagehide', restoreLetter);

    loadMessages();
    startRenderer();

    function initialize() {
        document.body.appendChild(bot);
        initialized = true;
        crowSize = bot.offsetWidth || BOT_SIZE;
        speechReadyAt = Date.now() + 2300;
        startWandering();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else initialize();

    function startWandering() {
        updateWindowRegistry();

        if (!state || isOwnerStale(state)) {
            state = createState();
            const heading = document.getElementById('profile-heading');
            if (heading && validAnchor(heading) && Math.random() < 0.2) {
                nazarEntryUntil = Date.now() + 5000;
                if (!reducedMotion.matches) state.x = getCurrentWindowShape().x - crowSize - 4;
            }
            writeState(state);
        }

        if (messages.length && !crowMessages.has(state.message)) {
            setMessage(messages[0]);
        }

        setInterval(updateWindowRegistry, 500);
        requestAnimationFrame(tick);
    }

    function tick(now) {
        const sharedState = readStorage(STORAGE_KEY);
        if (sharedState !== lastSharedState) {
            state = readState() || createState();
            lastSharedState = sharedState;
        }

        if (state.ownerId !== instanceId) { nazarEntryUntil = 0; finishCarrot(); }
        if (state.ownerId !== instanceId && (consoleTrip || heldLetter)) {
            restoreLetter();
            consoleTrip = null;
        }
        if (isOwnerStale(state)) {
            state.ownerId = instanceId;
            if (state.motion === 'perched' && !state.perch) {
                state.motion = 'flight'; state.gesture = null;
            }
        }

        if (state.ownerId === instanceId) {
            updateOwnerState(now);
            if (!carrotTrip && consoleTrip?.kind !== 'sleep' && !nazarEntryUntil && !nazar?.carrying) maybeSpeakWhileIdle(Date.now());
            updateFacing(Date.now());
            if (now - lastWriteAt > WRITE_INTERVAL) {
                writeState(state);
                lastWriteAt = now;
            }
        }

        if (returnEvent && Date.now() >= returnLineAt) {
            if (Date.now() > returnLineAt + 6000) {
                returnEvent = '';
            } else if (!document.hidden && state.windowId === instanceId && state.messageUntil <= Date.now() && eventMessages[returnEvent]) {
                setMessage(eventMessages[returnEvent]);
                returnEvent = '';
            }
        }
        renderBot();
        requestAnimationFrame(tick);
    }

    function updateOwnerState(now) {
        const time = Date.now();
        towerSurfaces = getTowerSurfaces();
        if (nazarEntryUntil) {
            // Wait just offscreen until the intro has painted the name and the bird is ready.
            const heading = document.getElementById('profile-heading');
            if (time >= nazarEntryUntil || consoleTrip || state.perch || document.hidden || !validAnchor(heading)) nazarEntryUntil = 0;
            else if (!bot.dataset.renderer || !deliverNazar(heading)) {
                state.updatedAt = time;
                return;
            }
        }
        if (updateCarrot(time)) return;
        if (consoleUpdate(time)) return;
        state.motion ||= 'flight';
        const towerVisible = towerSurfaces.length > 0;
        if (towerVisible && !towerWasVisible && towerArrivalPending) {
            state.nextPerchAt = Math.min(state.nextPerchAt || Infinity, time + 1200);
        }
        towerWasVisible = towerVisible;
        state.nextPerchAt ||= time + randomBetween(2500, 4500);
        updateRoofScene(time);
        const mouseDistance = distance(state.x + crowSize / 2, state.y + crowSize / 2, mouseX, mouseY);

        if (state.perch) {
            const point = getPerchPoint(state.perch);
            if (!point || (mouseDistance < 110 && state.motion !== 'perched' && !state.perch.towerId && !state.perch.called && !state.perch.meeting)) {
                takeOff();
            } else {
                // Close the final approach in the moving funnel's reference frame.
                if (state.perch.selector === '.ferry-perch' && state.motion === 'approach'
                    && distance(state.x, state.y, state.targetX, state.targetY) < 85) {
                    state.x += point.x - state.targetX;
                    state.y += point.y - state.targetY;
                }
                state.targetX = point.x;
                state.targetY = point.y;
                if (state.motion === 'landing' || state.motion === 'perched') {
                    state.x = point.x;
                    state.y = point.y;
                    if (time - state.motionAt >= 340) state.motion = 'perched';
                    updateWindowVisit(time);
                    if (!state.perch) { state.updatedAt = time; return; }
                    if (roofScene?.stage === 'recover' && state.motion === 'perched') {
                        roofScene = null;
                        state.gesture = { kind: 'look-up', at: time };
                    }
                    if (state.gesture?.kind === 'look-up' && time - state.gesture.at > 1800) state.gesture = null;
                    if (!partying && !state.perch.spoke && time - state.motionAt >= 3000 && time < state.perchUntil
                        && !document.hidden && !activeSpeech && !speechQueue.length
                        && time >= speechReadyAt && time >= state.messageUntil && perchMessages.length) {
                        const towerPool = state.perch.towerId && galataMessages.get(state.perch.kind);
                        const pool = towerPool?.length ? towerPool
                            : state.perch.selector === '.visitor-heading' && eventMessages.windowPerch
                                ? [...perchMessages, eventMessages.windowPerch] : perchMessages;
                        const choices = pool.filter(line => !recentSpeech.has(line) || time - recentSpeech.get(line) > 45000);
                        const text = getRandomMessage(choices);
                        if (text) {
                            state.perch.spoke = true;
                            showMessage(text);
                            state.perchUntil = Math.max(state.perchUntil, state.messageUntil);
                        }
                    }
                    if (time >= state.perchUntil) takeOff();
                    else {
                        state.updatedAt = time;
                        return;
                    }
                }
            }
        }

        if (state.motion === 'takeoff' && time - state.motionAt >= 280) state.motion = 'flight';
        if (state.motion === 'flight' && time >= state.nextPerchAt) choosePerch();

        if (state.motion === 'flight' && (!state.targetX || !state.targetY || now - state.lastTargetAt > 8500 || distance(state.x, state.y, state.targetX, state.targetY) < 6)) {
            setRandomTarget();
        }

        const frames = Math.max(0, Math.min(100, time - state.updatedAt)) * 0.06;
        if (mouseDistance < 120 && !state.perch?.towerId && !state.perch?.called && !state.perch?.meeting) {
            state.targetX += (state.x - mouseX) * 0.025 * frames;
            state.targetY += (state.y - mouseY) * 0.025 * frames;
            clampTarget();
        }

        if (roofScene?.stage !== 'reach') {
            if (window.RavenFlight?.advance) {
                const result = window.RavenFlight.advance(state, Math.max(0, Math.min(100, time - state.updatedAt)), { reducedMotion: reducedMotion.matches });
                if (Number.isFinite(result?.bank)) state.bank = result.bank;
            } else {
                const speed = 1 - Math.pow(state.motion === 'approach' ? 0.982 : 0.993, frames);
                state.x += (state.targetX - state.x) * speed;
                state.y += (state.targetY - state.y) * speed;
            }
        }
        state.updatedAt = time;

        if (state.motion === 'approach' && distance(state.x, state.y, state.targetX, state.targetY) < 3) {
            state.x = state.targetX;
            state.y = state.targetY;
            if (roofScene?.stage === 'approach') {
                roofScene.stage = 'reach';
                roofScene.at = time;
                state.gesture = { kind: 'reach', at: time };
                state.vx = state.vy = state.bank = 0;
                return;
            }
            if (roofScene?.stage === 'reach') return;
            state.motion = 'landing';
            state.vx = state.vy = state.bank = 0;
            state.motionAt = time;
            state.perchUntil = time + (state.perch.meeting ? 1500 : randomBetween(4500, 8500));
            if (state.perch.towerId) {
                state.lastTowerLandingAt = time;
                const surface = towerSurfaces.find(point => point.id === state.perch.towerId);
                if (surface?.kind === 'sill' && surface.lit === true) state.perch.windowVisitAt = time;
                towerVisits.set(state.perch.towerId, time);
                towerKinds.set(state.perch.kind, time);
                lastTowerId = state.perch.towerId;
            }
        }

        const nextWindowId = getContainingWindowId(state.x, state.y);
        if (!nextWindowId) {
            state.crossedGap = true;
        } else if (nextWindowId !== state.windowId) {
            const quickReturn = nextWindowId === state.previousWindowId && time - state.windowEnteredAt < 15000;
            const line = quickReturn ? eventMessages.windowReturn : state.crossedGap ? eventMessages.windowGap : getRandomMessage(transitionMessages);
            state.previousWindowId = state.windowId;
            state.windowId = nextWindowId;
            state.windowEnteredAt = time;
            state.crossedGap = false;
            if (line && state.messageUntil <= time) showMessage(line);
        }
        if (nextWindowId) state.crossedGap = false;
    }

    function maybeSpeakWhileIdle(time) {
        if (partying || !messages.length || document.hidden || state.crossedGap || returnEvent ||
            time < state.messageUntil || time < (state.nextMessageAt || 0)) return;

        if (state.motion === 'perched' || state.motion === 'landing') return;

        const hour = new Date().getHours();
        const flightLines = [eventMessages.flight];
        if (!anatomyDiscovered) {
            const touch = window.matchMedia('(pointer: coarse)').matches;
            flightLines.push(touch ? eventMessages.anatomyTouch : eventMessages.anatomyKey);
        }
        if (hour >= 22 || hour < 6) flightLines.push(eventMessages.nightFlight);
        const win = getCurrentWindowShape();
        const portrait = document.getElementById('weather-portrait')?.getBoundingClientRect();
        const x = state.x - win.x + crowSize / 2;
        const y = state.y - win.y + crowSize / 2;
        const overPortrait = state.windowId === instanceId && portrait && x >= portrait.left && x <= portrait.right && y >= portrait.top && y <= portrait.bottom;
        if (overPortrait && eventMessages.cityTower && Math.random() < 0.4) {
            showMessage(Math.random() < 0.2 ? eventMessages.cityLyric : eventMessages.cityTower);
        } else {
            showMessage(getRandomMessage([...messages, ...flightLines.filter(Boolean)]));
        }
    }

    // Only the child renderer decides which physical surfaces face the camera.
    function getTowerSurfaces() {
        towerStory = null;
        towerAPI = null;
        const frame = document.querySelector?.('.galata-preview iframe');
        if (!frame || document.hidden) return [];
        const rect = frame.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight
            || rect.right <= 0 || rect.left >= window.innerWidth) return [];
        const style = getComputedStyle(frame);
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return [];
        try {
            towerAPI = frame.contentWindow?.galataPerches;
            const story = towerAPI?.getStory?.();
            const win = getCurrentWindowShape();
            if (story?.roofMode === 'terrace' && Number.isFinite(story.missingFinial?.x) && Number.isFinite(story.missingFinial?.y)) {
                const x = rect.left + story.missingFinial.x * rect.width;
                const y = rect.top + story.missingFinial.y * rect.height;
                if (x >= crowSize && x <= window.innerWidth - crowSize && y >= crowSize && y <= window.innerHeight - 8)
                    towerStory = { x: win.x + x, y: win.y + y };
            }
            const points = towerAPI?.getVisible();
            if (!Array.isArray(points)) return [];
            const key = [rect.left, rect.top, rect.width, rect.height, win.x, win.y,
                window.innerWidth, window.innerHeight, crowSize,
                points.map(point => `${point.id}:${point.x}:${point.y}:${point.lit}`).join('|')].join(':');
            if (towerProjectionCache?.raw === points && towerProjectionCache.key === key) return towerProjectionCache.surfaces;
            const surfaces = points.filter(point => typeof point.id === 'string' && towerLines[point.kind]
                && Number.isFinite(point.x) && Number.isFinite(point.y)
                && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)
                .map(point => ({ ...point,
                    x: win.x + rect.left + point.x * rect.width,
                    y: win.y + rect.top + point.y * rect.height }))
                .filter(point => point.x - win.x >= crowSize / 2
                    && point.x - win.x <= window.innerWidth - crowSize / 2
                    && point.y - win.y >= PERCH_FOOT_Y * crowSize / BOT_SIZE + 4
                    && point.y - win.y <= window.innerHeight - 8);
            towerProjectionCache = { raw: points, key, surfaces };
            return surfaces;
        } catch { return []; }
    }

    // Story phases stay in the owner tick: no deferred work can darken a departed window.
    function updateWindowVisit(time) {
        const perch = state.perch;
        if (!perch?.windowVisitAt || perch.windowVisitDone) return;
        if (document.hidden) { perch.windowVisitDone = true; state.gesture = null; return; }
        const elapsed = time - perch.windowVisitAt;
        if (!perch.windowFadedAt && elapsed >= 3600) {
            const surface = towerSurfaces.find(point => point.id === perch.towerId);
            perch.windowVisitDone = true;
            if (surface?.lit !== true) return;
            try {
                if (!towerAPI?.fadeWindow?.(perch.towerId)) return;
            } catch { return; }
            writeStorage(WINDOW_MEMORY_KEY, JSON.stringify({ id: perch.towerId, night: nightKey(time) }));
            perch.windowVisitDone = false;
            perch.windowFadedAt = time;
            state.gesture = { kind: 'watch-window', at: time };
            // Complete the small reaction before any ordinary resting deadline.
            state.perchUntil = Math.max(state.perchUntil, time + 4100);
        }
        if (perch.windowFadedAt) {
            const after = time - perch.windowFadedAt;
            if (after >= 2000 && after < 2700 && state.gesture?.kind !== 'tap-window')
                state.gesture = { kind: 'tap-window', at: perch.windowFadedAt + 2000 };
            if (after >= 2700) state.gesture = null;
            if (after >= 4100) { perch.windowVisitDone = true; takeOff(); }
        }
    }

    function updateRoofScene(time) {
        if (roofScene) {
            if (!towerStory || !towerSurfaces.some(point => point.id === state.perch?.towerId)) {
                takeOff();
            } else if (roofScene.stage === 'reach' && time - roofScene.at >= 650) {
                roofScene.stage = 'recover';
                state.gesture = null;
            }
            return;
        }
        if (terraceScenePlayed || !towerStory || document.hidden || state.motion !== 'flight' || state.perch) return;
        const rails = towerSurfaces.filter(point => point.kind === 'railing' && point.y > towerStory.y + 15);
        rails.sort((a, b) => distance(a.x, a.y, towerStory.x, towerStory.y) - distance(b.x, b.y, towerStory.x, towerStory.y));
        if (!rails.length) return;
        terraceScenePlayed = true;
        approachPerch(towerCandidate(rails[0]));
        roofScene = { stage: 'approach' };
    }

    function towerCandidate(surface) {
        const direction = surface.x > state.x + crowSize / 2 ? 'right' : 'left';
        const perch = { windowId: instanceId, towerId: surface.id, kind: surface.kind, direction };
        return { perch, point: getPerchPoint(perch) };
    }

    function approachPerch(candidate, carryingCarrot = false) {
        if (!candidate?.point) return;
        if (!carryingCarrot) finishCarrot();
        roofScene = null;
        state.gesture = null;
        state.perch = candidate.perch;
        state.motion = 'approach';
        state.motionAt = Date.now();
        state.targetX = candidate.point.x;
        state.targetY = candidate.point.y;
        state.lastTargetAt = performance.now();
        if (state.perch.towerId) towerArrivalPending = false;
    }

    function choosePerch() {
        const candidates = [];
        const win = getCurrentWindowShape();
        const time = Date.now();
        perchSelectors.forEach(selector => {
            document.querySelectorAll(selector).forEach((element, index) => {
                const surface = getLocalPerchSurface(element, selector);
                if (!surface) return;
                const preferred = surface.points[Math.floor(Math.random() * surface.points.length)];
                const ratio = preferred.x / surface.rect.width;
                const direction = win.x + surface.rect.left + preferred.x > state.x + crowSize / 2 ? 'right' : 'left';
                const perch = { windowId: instanceId, selector, index, ratio, direction };
                const point = getPerchPoint(perch);
                if (point) candidates.push({ perch, point });
            });
        });
        state.nextPerchAt = time + randomBetween(8000, 14000);
        const night = nightKey(time);
        if (rememberedVisitNight !== night) {
            try {
                const memory = JSON.parse(readStorage(WINDOW_MEMORY_KEY));
                const remembered = memory?.night < night && towerSurfaces.find(point =>
                    point.id === memory.id && point.kind === 'sill' && point.lit === true);
                if (remembered) {
                    rememberedVisitNight = night;
                    approachPerch(towerCandidate(remembered));
                    return;
                }
            } catch { /* Missing or malformed memory leaves ordinary visits intact. */ }
        }
        // Sample kinds before points so the many windows cannot crowd out the roof or steps.
        const towerReady = time - (state.lastTowerLandingAt ?? -Infinity) >= TOWER_REVISIT_DELAY;
        const available = towerReady ? towerSurfaces.filter(point => point.id !== lastTowerId
            && time - (towerVisits.get(point.id) ?? -Infinity) > 35000) : [];
        if (available.length && (towerArrivalPending || !candidates.length || Math.random() < 0.25)) {
            const litSills = available.filter(point => point.kind === 'sill' && point.lit === true);
            if (litSills.length && (towerArrivalPending || Math.random() < 0.4)) {
                approachPerch(towerCandidate(litSills[Math.floor(Math.random() * litSills.length)]));
                return;
            }
            const kinds = [...new Set(available.map(point => point.kind))];
            const oldest = Math.min(...kinds.map(kind => towerKinds.get(kind) || 0));
            const freshKinds = kinds.filter(kind => (towerKinds.get(kind) || 0) === oldest);
            const kind = freshKinds[Math.floor(Math.random() * freshKinds.length)];
            const surfaces = available.filter(point => point.kind === kind);
            const wornStone = surfaces.find(point => point.favorite);
            const landing = wornStone && Math.random() < .4 ? wornStone : surfaces[Math.floor(Math.random() * surfaces.length)];
            approachPerch(towerCandidate(landing));
        } else if (candidates.length) {
            approachPerch(candidates[Math.floor(Math.random() * candidates.length)]);
        }
    }

    function getPerchPoint(perch) {
        if (perch.windowId !== instanceId) return null;
        if (perch.meeting) return { x: perch.x - crowSize / 2, y: perch.y - crowSize / 2 };
        if (perch.towerId) {
            const surface = towerSurfaces.find(point => point.id === perch.towerId);
            if (!surface) return null;
            const scale = crowSize / BOT_SIZE;
            const footX = perch.direction === 'left' ? BOT_SIZE - PERCH_FOOT_X : PERCH_FOOT_X;
            if (roofScene && roofScene.stage !== 'recover' && towerStory)
                return { x: towerStory.x - footX * scale, y: towerStory.y - PERCH_FOOT_Y * scale };
            return { x: surface.x - footX * scale, y: surface.y - PERCH_FOOT_Y * scale };
        }
        if (!perchSelectors.includes(perch.selector)) return null;
        const element = document.querySelectorAll(perch.selector)[perch.index];
        if (!element) return null;
        const surface = getLocalPerchSurface(element, perch.selector);
        if (!surface) return null;
        const scale = crowSize / BOT_SIZE;
        const footX = (perch.direction === 'left' ? BOT_SIZE - PERCH_FOOT_X : PERCH_FOOT_X) * scale;
        let contact = null;
        let nearest = Infinity;
        surface.points.forEach(point => {
            const x = surface.rect.left + point.x - footX;
            const y = surface.rect.top + point.y - PERCH_FOOT_Y * scale;
            if (x < 4 || x + crowSize > window.innerWidth - 4 || y < 4 || y + crowSize > window.innerHeight - 4) return;
            const gap = Math.abs(point.x / surface.rect.width - perch.ratio);
            if (gap < nearest) {
                nearest = gap;
                contact = { x, y };
            }
        });
        if (!contact) return null;
        const win = getCurrentWindowShape();
        return { x: win.x + contact.x, y: win.y + contact.y };
    }

    function getLocalPerchSurface(element, selector, measureDot = false) {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        if (!rect.width || !rect.height || style.visibility !== 'visible' || style.display === 'none' || Number(style.opacity) === 0) return null;
        if (element.checkVisibility && !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return null;
        if (edgePerchSelectors.includes(selector)) {
            if (selector !== '.ferry-perch' && rect.width < PERCH_FOOT_SPAN * crowSize / BOT_SIZE) return null;
            return { rect, points: [{ x: rect.width / 2, y: 0 }] };
        }

        const fontSize = parseFloat(style.fontSize);
        if (!glyphContext || fontSize < 48) return null;
        const nodes = Array.from(element.childNodes).filter(node => node.nodeType === 3);
        const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const key = [font, style.fontKerning, style.letterSpacing, style.wordSpacing, style.lineHeight, style.textTransform, style.textAlign, rect.width, rect.height, crowSize, ...nodes.map(node => node.textContent)].join('|');
        let cached = textPerchCache.get(element);
        if (!cached || cached.key !== key) {
            let dot = null;
            const roof = new Float32Array(Math.ceil(rect.width));
            roof.fill(Infinity);
            const range = document.createRange();
            nodes.forEach(node => {
                let offset = 0;
                for (const character of node.textContent) {
                    const start = offset;
                    offset += character.length;
                    if (!/\p{L}/u.test(character)) continue;
                    let glyph = character;
                    if (style.textTransform === 'uppercase') glyph = glyph.toUpperCase();
                    if (style.textTransform === 'lowercase') glyph = glyph.toLowerCase();
                    const ink = getGlyphInk(glyph, font, style.fontKerning);
                    if (!ink) continue;
                    range.setStart(node, start);
                    range.setEnd(node, offset);
                    const bounds = range.getBoundingClientRect();
                    if (!bounds.width || !bounds.height) continue;
                    // Range includes the font box; alpha pixels locate the actual ink within it.
                    const fontScale = bounds.height / (ink.ascent + ink.descent);
                    const baseline = bounds.top - rect.top + ink.ascent * fontScale;
                    if (ink.dot) dot = {
                        x: bounds.left - rect.left + ink.dot.x * fontScale,
                        y: baseline + ink.dot.y * fontScale,
                        size: Math.max(11, Math.round(ink.dot.size * fontScale * 1.27))
                    };
                    ink.columns.forEach((top, column) => {
                        if (!Number.isFinite(top)) return;
                        const x = Math.round(bounds.left - rect.left + (ink.left + column) * fontScale);
                        if (x >= 0 && x < roof.length) roof[x] = Math.min(roof[x], baseline + top * fontScale);
                    });
                }
            });
            const halfSpan = Math.ceil(PERCH_FOOT_SPAN * crowSize / BOT_SIZE / 2);
            const points = [];
            for (let x = halfSpan; x < roof.length - halfSpan; x += 2) {
                let top = Infinity;
                let bottom = -Infinity;
                for (let column = x - halfSpan; column <= x + halfSpan; column++) {
                    top = Math.min(top, roof[column]);
                    bottom = Math.max(bottom, roof[column]);
                }
                // Both feet need an unbroken, nearly level patch of painted letter.
                if (Number.isFinite(bottom) && bottom - top <= 3 * crowSize / BOT_SIZE) points.push({ x, y: top + 0.5 });
            }
            cached = { key, points, dot };
            textPerchCache.set(element, cached);
        }
        return cached.points.length || measureDot ? { rect, points: cached.points, dot: cached.dot } : null;
    }

    function getGlyphInk(glyph, font, kerning) {
        const key = `${font}|${kerning}|${glyph}`;
        if (glyphCache.has(key)) return glyphCache.get(key);
        glyphContext.font = font;
        glyphContext.fontKerning = kerning;
        const metrics = glyphContext.measureText(glyph);
        if (!Number.isFinite(metrics.fontBoundingBoxAscent) || !Number.isFinite(metrics.fontBoundingBoxDescent) || metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent <= 0) return null;
        const left = Math.floor(-metrics.actualBoundingBoxLeft) - 1;
        const top = Math.floor(-metrics.actualBoundingBoxAscent) - 1;
        const width = Math.ceil(metrics.actualBoundingBoxRight) + 1 - left;
        const height = Math.ceil(metrics.actualBoundingBoxDescent) + 1 - top;
        if (!(width > 0 && height > 0)) return null;
        glyphCanvas.width = width * 2;
        glyphCanvas.height = height * 2;
        glyphContext.setTransform(2, 0, 0, 2, 0, 0);
        glyphContext.font = font;
        glyphContext.fontKerning = kerning;
        glyphContext.fillText(glyph, -left, -top);
        const pixels = glyphContext.getImageData(0, 0, glyphCanvas.width, glyphCanvas.height).data;
        const columns = new Float32Array(width);
        columns.fill(Infinity);
        for (let x = 0; x < width; x++) {
            for (let y = 0; y < glyphCanvas.height; y++) {
                if (pixels[(y * glyphCanvas.width + x * 2) * 4 + 3] >= 96 || pixels[(y * glyphCanvas.width + x * 2 + 1) * 4 + 3] >= 96) {
                    columns[x] = top + y / 2;
                    break;
                }
            }
        }
        const ink = { left, columns, ascent: metrics.fontBoundingBoxAscent, descent: metrics.fontBoundingBoxDescent };
        // The first separate band of ink is the dot. The stem may have different bearings.
        if (glyph === 'i') {
            let x0 = width * 2, x1 = -1, y0 = height * 2;
            for (let y = 0; y < height * 2; y++) {
                let painted = false;
                for (let x = 0; x < width * 2; x++) {
                    if (pixels[(y * width * 2 + x) * 4 + 3] < 96) continue;
                    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
                    y0 = Math.min(y0, y); painted = true;
                }
                if (!painted && x1 >= 0) {
                    if (y - y0 < height) ink.dot = {
                        x: left + (x0 + x1 + 1) / 4, y: top + (y0 + y) / 4,
                        size: Math.max(x1 - x0 + 1, y - y0) / 2
                    };
                    break;
                }
            }
        }
        if (glyphCache.size > 96) glyphCache.clear();
        glyphCache.set(key, ink);
        return ink;
    }

    function invalidateTextPerches() {
        textPerchCache = new WeakMap();
        glyphCache.clear();
        if (nazar && !nazar.carrying) placeNazar();
    }

    function deliverNazar(heading) {
        finishCarrot();
        const surface = getLocalPerchSurface(heading, '.name');
        if (!surface?.dot) return false;
        const perch = { windowId: instanceId, selector: '.name', index: 0, direction: 'right', nazar: true,
            ratio: (surface.dot.x - crowSize * 0.30) / surface.rect.width, called: true, spoke: true };
        const point = getPerchPoint(perch);
        if (!point) return false;
        nazarEntryUntil = 0;
        const bead = nazar?.bead || document.createElement('img');
        bead.className = 'nazar-bead';
        bead.alt = '';
        bead.src = 'images/nazar.svg';
        bead.style.width = bead.style.height = Math.min(surface.dot.size, 15) + 'px';
        bead.style.left = bead.style.top = '0';
        nazar = { heading, bead, carrying: true };
        if (reducedMotion.matches) {
            placeNazar();
            return true;
        }
        bot.appendChild(bead);
        state.ownerId = state.windowId = instanceId;
        approachPerch({ perch, point });
        writeState(state);
        return true;
    }

    function placeNazar() {
        const { heading, bead } = nazar;
        // Removing the z can leave no flat perch on narrow screens, but the i is still there.
        const dot = getLocalPerchSurface(heading, '.name', true)?.dot;
        if (!dot) return;
        bead.style.width = bead.style.height = dot.size + 'px';
        bead.style.left = dot.x + 'px';
        bead.style.top = dot.y + 'px';
        bead.style.transform = '';
        if (nazar.carrying) {
            heading.appendChild(bead);
            nazar.carrying = false;
            startSpeech({ kind: 'nazar', text: 'just in case.' }, Date.now());
        }
    }

    function carryNazar(time, localX, localY) {
        const { bead, heading } = nazar;
        if (state.ownerId !== instanceId || !state.perch?.nazar || document.hidden) {
            bead.remove();
            nazar = null;
            return;
        }
        const perched = state.motion === 'perched';
        if (perched && !state.gesture) state.gesture = { kind: 'pick', at: time };
        const age = perched ? time - state.gesture.at : 0;
        const tip = raven?.beakPoint || spriteBeak;
        let x = tip?.x ?? crowSize * 0.84, y = (tip?.y ?? crowSize * 0.43) - 1;
        let swing = Math.sin(time / 180) * (perched ? 2 : 9);
        if (age >= 300) {
            const surface = getLocalPerchSurface(heading, '.name');
            if (!surface?.dot) return;
            nazar.release ||= { x, y };
            const t = Math.min(1, (age - 300) / 250);
            const { rect, dot } = surface;
            x = nazar.release.x * (1 - t) + (rect.left + dot.x - localX) * t;
            y = nazar.release.y * (1 - t * t) + (rect.top + dot.y - localY - dot.size / 2) * t * t;
            bead.style.width = bead.style.height = (Math.min(dot.size, 15) + Math.max(0, dot.size - 15) * t) + 'px';
            swing *= 1 - t;
            if (t === 1) { placeNazar(); return; }
        }
        bead.style.transform = `translate(${x}px, ${y}px) translateX(-50%) rotate(${swing}deg)`;
    }

    function takeOff(carryingCarrot = false) {
        if (!carryingCarrot) finishCarrot();
        roofScene = null;
        state.gesture = null;
        state.perch = null;
        state.motion = 'takeoff';
        state.motionAt = Date.now();
        state.nextPerchAt = Date.now() + (partying ? randomBetween(3200, 5500) : randomBetween(8000, 14000));
        setRandomTarget();
    }

    function drawCrow() {
        const time = Date.now();
        const danceBeat = partying && !reducedMotion.matches && !carrotTrip && !nazar?.carrying && !consoleTrip
            ? partyRig?.beatAt?.(performance.now()) : undefined;
        bot.dataset.motion = state.motion || 'flight';
        if (raven) {
            const pose = `${state.motion}-${bot.dataset.direction}-${canvas.clientWidth}-${state.gesture?.kind || ''}`;
            if (reducedMotion.matches && pose === lastReducedPose) return;
            if (time - lastRavenDraw < 1000 / 30) return;
            if (raven.draw({
                motion: state.motion, time, motionAt: state.motionAt,
                direction: bot.dataset.direction, turn: state.turn, gesture: state.gesture,
                bank: state.bank, vx: state.vx, vy: state.vy, danceBeat,
                distanceToPerch: state.motion === 'approach' && state.perch
                    ? distance(state.x, state.y, state.targetX, state.targetY) : undefined,
                reducedMotion: reducedMotion.matches
            })) {
                lastRavenDraw = time;
                lastReducedPose = reducedMotion.matches ? pose : '';
            }
            return;
        }
        const perching = ['landing', 'perched', 'takeoff'].includes(state.motion);
        const image = perching ? perchImage : flightImage;
        if (!context || !image.complete || !image.naturalWidth) return;
        if (perching) approachSprite = null;
        let frame;
        let lift = 0;
        const elapsed = Math.max(0, time - (state.motionAt || time));
        if (reducedMotion.matches) frame = perching ? 4 : 3;
        else if (state.motion === 'landing') {
            // Lower the still-airborne poses into contact before folding the wings.
            frame = Math.min(4, Math.floor(elapsed / 68));
            lift = [6, 3, 0, 0, 0][frame];
        } else if (state.motion === 'takeoff') {
            // Start at the resting pose, then open the wings and release the feet.
            frame = elapsed < 45 ? 4 : Math.max(0, 3 - Math.floor((elapsed - 45) / 59));
            lift = [6, 3, 0, 0, 0][frame];
        } else if (state.motion === 'perched') {
            frame = Number.isFinite(danceBeat)
                ? [5, 4, 6, 4][Math.floor(danceBeat * 2) % 4]
                : [4, 4, 5, 4, 4, 6, 4, 7][Math.floor(elapsed / 1100) % 8];
        } else {
            const remaining = state.motion === 'approach' && state.perch
                ? distance(state.x, state.y, state.targetX, state.targetY) : Infinity;
            const cycle = time % 3152;
            // Traverse adjacent atlas poses into and out of the held glide.
            if (state.motion === 'approach' && state.perch) {
                approachSprite ||= { frame: lastFlightFrame, at: time };
                const steps = Math.floor(Math.max(0, time - approachSprite.at) / 20);
                const target = remaining < 85 ? 0 : 10;
                approachSprite.frame = stepSpriteFrame(approachSprite.frame, target, steps);
                approachSprite.at += steps * 20;
                frame = approachSprite.frame;
            } else {
                approachSprite = null;
                if (cycle < 1152) frame = Math.floor(cycle / 36);
                else if (cycle < 1512) frame = Math.floor((cycle - 1152) / 36);
                else if (cycle < 2792) frame = 10;
                else frame = Math.max(0, 10 - Math.floor((cycle - 2792) / 36));
            }
            lastFlightFrame = frame;
        }
        bot.dataset.motion = state.motion || 'flight';
        if (state.gesture?.kind === 'sleep') frame = 4;
        if (carrotTrip?.pickAt && !carrotTrip.carrot) frame = time - carrotTrip.pickAt < 300 ? 5 : 4;
        bot.dataset.frame = String(frame);
        const key = `${perching}-${frame}-${lift}-${bot.dataset.direction}`;
        if (key === lastDrawnFrame) return;
        lastDrawnFrame = key;
        const [left, top, right, bottom] = (perching ? perchFrames : flightFrames)[frame];
        const scale = perching ? 0.145 : 0.28;
        const sourceX = Math.max(0, left - 2);
        const sourceY = Math.max(0, top - 2);
        const width = Math.min(image.naturalWidth, right + 2) - sourceX;
        const height = Math.min(image.naturalHeight, bottom + 2) - sourceY;
        const feet = perching ? perchFeet[frame] : null;
        const x = feet ? PERCH_FOOT_X - (feet[0] - sourceX) * scale : perching ? (72 - (right - left) * scale) / 2 - 2 * scale : 55 - (right - 28 - sourceX) * scale;
        const y = feet ? PERCH_FOOT_Y - (feet[1] - sourceY) * scale : perching ? 68 - (bottom - sourceY) * scale : 42 - ([188, 377, 561, 761][Math.floor(frame / 8)] - sourceY) * scale;
        const tipX = x + (right - sourceX - 1) * scale;
        spriteBeak = {
            x: (bot.dataset.direction === 'left' ? 72 - tipX : tipX) * crowSize / 72,
            y: (Math.max(0, y - lift) + (top - sourceY + (perching ? perchTip : flightTip)[frame]) * scale) * crowSize / 72
        };
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.clearRect(0, 0, 72, 72);
        if (bot.dataset.direction === 'left') { context.translate(72, 0); context.scale(-1, 1); }
        context.drawImage(image, sourceX, sourceY, width, height, x, Math.max(0, y - lift), width * scale, height * scale);
    }

    function setRandomTarget() {
        const win = getRandomWindowShape();
        const margin = 32;
        state.targetX = randomBetween(win.x + margin, win.x + win.w - crowSize - margin);
        state.targetY = randomBetween(win.y + margin, win.y + win.h - crowSize - margin);
        state.lastTargetAt = performance.now();
    }

    function clampTarget() {
        const margin = 16;
        const bounds = getWorldBounds();
        state.targetX = Math.max(bounds.minX + margin, Math.min(bounds.maxX - crowSize - margin, state.targetX));
        state.targetY = Math.max(bounds.minY + margin, Math.min(bounds.maxY - crowSize - margin, state.targetY));
    }

    function updateFacing(time) {
        const dx = state.targetX - state.x;
        state.direction ||= state.perch?.direction || (dx < 0 ? 'left' : 'right');
        // Keep the bearing during small lateral corrections near a target.
        const desired = (carrotTrip && !carrotTrip.carrot ? carrotTrip.direction : null) || consoleTrip?.direction || state.perch?.direction || (Math.abs(dx) > 14 ? (dx < 0 ? 'left' : 'right') : state.direction);
        if (desired === state.direction) {
            state.turnRequestedAt = 0;
        } else {
            state.turnRequestedAt ||= time;
            if (state.perch || time - state.turnRequestedAt >= 100) {
                state.direction = desired;
                state.turnRequestedAt = 0;
            }
        }
        if (window.RavenRenderer) state.turn = RavenRenderer.turnToward(state.turn, state.direction, time);
    }

    function renderBot() {
        const win = getCurrentWindowShape();
        const time = Date.now();
        syncParty(time);
        const version = `${state.message}:${state.messageUntil}`;
        if (version !== ambientVersion) {
            ambientVersion = version;
            if (crowMessages.has(state.message) && state.messageUntil > time && !activeSpeech
                && !speechQueue.some(item => item.kind !== 'ambient')) {
                enqueueSpeech({ text: state.message, kind: 'ambient', priority: 0,
                    lang: state.message === eventMessages.cityLyric ? 'tr' : 'en' });
            }
        }
        updateSpeech(time);
        // A local observation stays readable when the shared bird visits another window.
        const speech = secretSpeech || activeSpeech;
        const onTower = !secretSpeech && state.perch?.towerId && state.perch.windowId === instanceId;
        const anchored = !carrotTrip && !consoleTrip && !heldLetter && !onTower && !nazar?.carrying && speech?.kind !== 'nazar';
        const anchor = anchored && speech?.anchor?.getBoundingClientRect();
        const local = anchored && speech && speech.kind !== 'ambient' && speech.kind !== 'party';
        const localX = anchor ? Math.max(16, Math.min(window.innerWidth - crowSize - 16, anchor.left + anchor.width / 2 - crowSize / 2)) : local ? Math.max(16, Math.min(window.innerWidth - crowSize - 16, state.x - win.x)) : state.x - win.x;
        const localY = anchor ? Math.max(Math.min(150, window.innerHeight - crowSize - 16), Math.min(window.innerHeight - crowSize - 16, anchor.bottom + 12)) : local ? Math.max(Math.min(160, window.innerHeight / 2), Math.min(window.innerHeight - crowSize - 16, state.y - win.y)) : state.y - win.y;
        const isVisible = localX > -crowSize && localY > -crowSize && localX < window.innerWidth && localY < window.innerHeight;
        bot.dataset.direction = state.direction || state.perch?.direction || bot.dataset.direction;
        // Scale only the painted bird around its talons; keep the button's touch area.
        const towerScale = onTower ? 0.92 : 1;
        const footX = bot.dataset.direction === 'left' ? BOT_SIZE - PERCH_FOOT_X : PERCH_FOOT_X;
        canvas.style.transformOrigin = `${footX / BOT_SIZE * 100}% ${PERCH_FOOT_Y / BOT_SIZE * 100}%`;
        canvas.style.transition = reducedMotion.matches ? 'none' : 'transform 600ms ease';
        canvas.style.transform = `scale(${towerScale})`;

        const facing = state.turn && window.RavenRenderer && !reducedMotion.matches
            ? RavenRenderer.sampleTurn(state.turn, Date.now()).facing
            : Number(bot.dataset.direction === 'left');
        const tilt = (carrotTrip && !carrotTrip.carrot) || ['landing', 'perched'].includes(state.motion) ? 0
            : Number.isFinite(state.bank) && window.RavenFlight ? state.bank
                : Math.min(7, Math.abs(state.targetX - state.x) * 0.018) * (1 - 2 * facing);

        bot.classList.toggle('is-away', !isVisible);
        bot.style.transform = `translate3d(${localX}px, ${localY}px, 0) rotate(${tilt}deg)`;
        if (isVisible && !document.hidden) {
            try { drawCrow(); }
            catch { useSprite(); }
        }

        if (carrotTrip?.carrot) {
            const tip = raven?.beakPoint || spriteBeak;
            const pivotX = footX * crowSize / BOT_SIZE, pivotY = PERCH_FOOT_Y * crowSize / BOT_SIZE;
            const x = pivotX + ((tip?.x ?? crowSize * (bot.dataset.direction === 'left' ? .2 : .8)) - pivotX) * towerScale;
            const y = pivotY + ((tip?.y ?? crowSize * .4) - pivotY) * towerScale;
            const angle = (bot.dataset.direction === 'left' ? 155 : 25) + Math.sin(time / 180) * 5;
            const halfHeight = parseFloat(carrotTrip.carrot.style.height) / 2 || 1;
            carrotTrip.carrot.style.transform = `translate(${x}px, ${y - halfHeight}px) rotate(${angle}deg)`;
        }
        if (nazar?.carrying) carryNazar(time, localX, localY);
        if (heldLetter) {
            const point = raven?.beakPoint;
            let x = point?.x ?? crowSize * (bot.dataset.direction === 'left' ? .20 : .80);
            let y = point?.y ?? crowSize * .40;
            x -= 3; y -= 5;
            let size = 18;
            const origin = stolenLetter?.origin;
            const rect = bot.getBoundingClientRect();
            if (origin && time - origin.at < 260 && !reducedMotion.matches) {
                const t = Math.min(1, (time - origin.at) / 260);
                x = (origin.x - rect.left) * (1 - t) + x * t;
                y = (origin.y - rect.top) * (1 - t) + y * t;
                size = origin.size * (1 - t) + 18 * t;
            }
            if (consoleTrip?.kind === 'return' && consoleTrip.arrived) {
                try {
                    const node = stolenLetter.node, index = node.data.indexOf('pari') + 3;
                    const range = document.createRange(); range.setStart(node, index); range.setEnd(node, index);
                    const slot = range.getBoundingClientRect();
                    const t = reducedMotion.matches ? 1 : Math.min(1, (time - consoleTrip.arrived) / 350);
                    x += (slot.left - rect.left - x) * t; y += (slot.top - rect.top - y) * t;
                    size += ((origin?.size || 18) - size) * t;
                } catch { /* Restore still completes if the DOM changes during return. */ }
            }
            heldLetter.style.fontSize = `${size}px`;
            heldLetter.style.transform = `translate(${x}px, ${y}px)`;
        }
        const line = consoleTrip?.kind === 'sleep' ? null : speech?.text;
        if (line && isVisible && !document.hidden) {
            bubble.lang = speech.lang || 'en';
            if (bubble.textContent !== line) bubble.textContent = line;
            bubble.classList.add('is-visible');
            bubble.style.marginLeft = '0px';
            bubble.classList.toggle('is-aside', (speech.kind === 'nazar' || speech.kind === 'party') && localY < 72);
            const bounds = bubble.getBoundingClientRect();
            const offset = bounds.left < 16 ? 16 - bounds.left : bounds.right > window.innerWidth - 16 ? window.innerWidth - 16 - bounds.right : 0;
            bubble.style.marginLeft = `${offset}px`;
        } else {
            bubble.classList.remove('is-visible');
        }
    }

    async function loadMessages() {
        try {
            const response = await fetch('data/crow-messages.json', { cache: 'no-store' });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (!Array.isArray(data.messages) || !Array.isArray(data.transitionMessages)) {
                throw new Error('Invalid crow messages data');
            }
            const isMessage = value => typeof value === 'string' && value.trim().length > 0;
            messages = data.messages.filter(isMessage);
            partyMessages = Array.isArray(data.partyMessages) ? data.partyMessages.filter(isMessage) : [];
            anatomyReplies = Array.isArray(data.anatomyReplies) ? data.anatomyReplies.filter(isMessage) : [];
            transitionMessages = data.transitionMessages.filter(isMessage);
            eventMessages = Object.fromEntries(Object.entries(data.events || {}).filter(([, value]) => isMessage(value)));
            for (const [kind, key] of Object.entries(towerLines)) {
                const variants = data.galataMessages?.[kind];
                const lines = [eventMessages[key], ...(Array.isArray(variants) ? variants : [])].filter(isMessage);
                galataMessages.set(kind, lines);
                for (const line of lines) crowMessages.add(line);
            }
            perchMessages = Array.isArray(data.perchMessages) ? data.perchMessages.filter(isMessage) : [];
            for (const message of [...messages, ...perchMessages, ...transitionMessages, ...Object.values(eventMessages)]) crowMessages.add(message);
            if (state && messages.length && !crowMessages.has(state.message)) {
                setMessage(messages[0]);
            }
        } catch (error) {
            console.warn('Crow messages could not be loaded:', error.message);
        }
    }

    function setMessage(message, clickedAt) {
        state = readState() || createState();
        showMessage(message);
        if (clickedAt) {
            state.lastClickAt = clickedAt;
            if (state.motion === 'perched') state.perchUntil = Math.max(state.perchUntil, state.messageUntil);
        }
        state.ownerId = isOwnerStale(state) ? instanceId : state.ownerId;
        writeState(state);
    }

    function tryEvent(key) {
        if (eventMessages[key] && Date.now() >= state.messageUntil) showMessage(eventMessages[key]);
    }

    function showMessage(message) {
        if (inParty()) return;
        state.message = message;
        state.messageUntil = Date.now() + Math.max(3000, message.length * 85);
        state.nextMessageAt = state.messageUntil + randomBetween(9000, 15000);
    }

    function randomBetween(min, max) {
        return Math.random() * Math.max(0, max - min) + min;
    }

    function distance(ax, ay, bx, by) {
        return Math.hypot(ax - bx, ay - by);
    }

    function createState() {
        const win = getCurrentWindowShape();
        const nextState = {
            x: win.x + 80,
            y: win.y + 120,
            targetX: win.x + 240,
            targetY: win.y + 220,
            lastTargetAt: performance.now(),
            updatedAt: Date.now(),
            ownerId: instanceId,
            windowId: instanceId,
            message: '',
            messageUntil: 0
        };

        return nextState;
    }

    function readState() {
        try {
            return JSON.parse(readStorage(STORAGE_KEY));
        } catch (error) {
            return null;
        }
    }

    function writeState(nextState) {
        lastSharedState = JSON.stringify(nextState);
        writeStorage(STORAGE_KEY, lastSharedState);
    }

    function isOwnerStale(nextState) {
        return !nextState.ownerId || Date.now() - nextState.updatedAt > OWNER_TIMEOUT;
    }

    function updateWindowRegistry() {
        const windows = readWindows();
        windows[instanceId] = {
            id: instanceId,
            ...getCurrentWindowShape(),
            updatedAt: Date.now()
        };

        Object.keys(windows).forEach(id => {
            if (Date.now() - windows[id].updatedAt > WINDOW_TIMEOUT) {
                delete windows[id];
            }
        });

        writeStorage(WINDOWS_KEY, JSON.stringify(windows));
    }

    function readWindows() {
        try {
            return JSON.parse(readStorage(WINDOWS_KEY)) || {};
        } catch (error) {
            return {};
        }
    }

    function getActiveWindows() {
        const windows = Object.values(readWindows());
        return windows.filter(win => Date.now() - win.updatedAt <= WINDOW_TIMEOUT);
    }

    function getRandomWindowShape() {
        const windows = getActiveWindows();
        if (!windows.length) return getCurrentWindowShape();
        return windows[Math.floor(Math.random() * windows.length)];
    }

    function getContainingWindowId(worldX, worldY) {
        const windows = getActiveWindows();
        for (const win of windows) {
            if (worldX >= win.x && worldX <= win.x + win.w && worldY >= win.y && worldY <= win.y + win.h) {
                return win.id;
            }
        }
        return '';
    }

    function getWorldBounds() {
        const windows = getActiveWindows();
        if (!windows.length) {
            const current = getCurrentWindowShape();
            return {
                minX: current.x,
                minY: current.y,
                maxX: current.x + current.w,
                maxY: current.y + current.h
            };
        }

        return windows.reduce((bounds, win) => ({
            minX: Math.min(bounds.minX, win.x),
            minY: Math.min(bounds.minY, win.y),
            maxX: Math.max(bounds.maxX, win.x + win.w),
            maxY: Math.max(bounds.maxY, win.y + win.h)
        }), {
            minX: Infinity,
            minY: Infinity,
            maxX: -Infinity,
            maxY: -Infinity
        });
    }

    function getCurrentWindowShape() {
        return {
            x: window.screenX ?? window.screenLeft,
            y: window.screenY ?? window.screenTop,
            w: window.innerWidth,
            h: window.innerHeight
        };
    }

    document.addEventListener('mousemove', event => {
        const win = getCurrentWindowShape();
        lastPointer = { x: event.clientX, y: event.clientY };
        mouseX = win.x + event.clientX;
        mouseY = win.y + event.clientY;
        const latestState = readState();
        if (latestState && latestState.ownerId !== instanceId && distance(latestState.x + crowSize / 2, latestState.y + crowSize / 2, mouseX, mouseY) < 120) {
            state = latestState;
            state.ownerId = instanceId;
            state.updatedAt = Date.now();
            writeState(state);
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelCarrotFlight();
            restoreLetter();
            if (consoleTrip) {
                consoleTrip = null;
                const latest = readState();
                if (!latest || latest.ownerId === instanceId) { takeOff(); writeState(state); }
            }
            secretSpeech = null;
            if (activeSpeech?.kind === 'social' && Date.now() - activeSpeech.startedAt < 2000) {
                recentSpeech.delete(activeSpeech.text);
            }
            activeSpeech = null;
            speechQueue.length = 0;
            speechReadyAt = Date.now() + 1200;
            hiddenAt = Date.now();
            returnEvent = '';
        } else if (hiddenAt && Date.now() - hiddenAt >= 60000) {
            returnEvent = 'tabReturn';
            returnLineAt = Date.now() + 2300;
        }
    });

    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            returnEvent = 'backNavigation';
            returnLineAt = Date.now() + 2300;
        }
    });

    window.addEventListener('scroll', () => {
        if (state?.ownerId !== instanceId || state.perch?.windowId !== instanceId || !['landing', 'approach'].includes(state.motion)) return;
        if (state.perch.towerId || state.perch.selector === '.ferry-perch') return;
        const point = getPerchPoint(state.perch);
        if (point && distance(point.x, point.y, state.targetX, state.targetY) < 12) return;
        tryEvent('landingInterrupted');
        takeOff();
        writeState(state);
    }, { passive: true });

    window.addEventListener('resize', () => {
        const narrowed = window.innerWidth < viewportWidth;
        viewportWidth = window.innerWidth;
        crowSize = bot.offsetWidth || BOT_SIZE;
        invalidateTextPerches();
        updateWindowRegistry();
        if (!state || state.ownerId !== instanceId) return;
        if (narrowed && state.motion === 'perched' && state.perch?.windowId === instanceId) {
            const point = getPerchPoint(state.perch);
            if (!point || distance(point.x, point.y, state.x, state.y) > crowSize / 2) {
                tryEvent('perchLost');
                takeOff();
                writeState(state);
            }
        }
        clampTarget();
    });

    if (document.fonts) {
        document.fonts.ready.then(invalidateTextPerches);
        document.fonts.addEventListener('loadingdone', invalidateTextPerches);
    }

    window.addEventListener('pagehide', cancelCarrotFlight);
    window.addEventListener('beforeunload', () => {
        finishCarrot();
        const windows = readWindows();
        delete windows[instanceId];
        writeStorage(WINDOWS_KEY, JSON.stringify(windows));

        const latestState = readState();
        if (latestState?.ownerId === instanceId) {
            latestState.ownerId = '';
            latestState.updatedAt = 0;
            writeState(latestState);
        }
    });

    window.addEventListener('parzi:snow-carrot', event => {
        const detail = event.detail;
        if (typeof detail?.done !== 'function') return;
        const latest = readState() || state;
        if (!initialized || document.hidden || !latest || latest.ownerId !== instanceId
            || carrotTrip || consoleTrip || heldLetter || nazar?.carrying || nazarEntryUntil || roofScene
            || latest.perch || ![undefined, 'flight'].includes(latest.motion)
            || !bot.dataset.renderer || (bot.dataset.renderer === 'sprite' && (!flightImage.complete || !flightImage.naturalWidth || !perchImage.complete || !perchImage.naturalWidth))
            || typeof detail.locate !== 'function' || typeof detail.take !== 'function') {
            try { detail.done(); } catch { /* Rejected scenes need no cleanup here. */ }
            return;
        }
        const point = carrotPoint(detail.locate);
        if (!point) { try { detail.done(); } catch {} return; }
        state = latest;
        carrotTrip = { locate: detail.locate, take: detail.take, done: detail.done, at: Date.now(),
            direction: point.x + getCurrentWindowShape().x > state.x + crowSize / 2 ? 'right' : 'left' };
        state.motion = 'approach';
        state.motionAt = Date.now();
        state.gesture = null;
        state.direction = carrotTrip.direction;
        state.windowId = instanceId;
        writeState(state);
    });

    window.addEventListener('parzi:ferry', () => {
        if (!initialized || document.hidden || consoleTrip?.kind === 'sleep') return;
        state = readState() || state;
        const perch = { windowId: instanceId, selector: '.ferry-perch', index: 0, ratio: 0.5,
            direction: state.direction || 'right', called: true };
        const point = getPerchPoint(perch);
        if (!point) return;
        perch.direction = point.x > state.x ? 'right' : 'left';
        const candidate = { perch, point: getPerchPoint(perch) };
        if (!candidate.point) return;
        state.ownerId = instanceId;
        state.windowId = instanceId;
        state.updatedAt = Date.now();
        if (state.perch?.windowId === instanceId && state.perch.selector === '.ferry-perch'
            && ['landing', 'perched'].includes(state.motion)) takeOff();
        else approachPerch(candidate);
        writeState(state);
    });

    window.addEventListener('parzi:cursor-meeting', event => {
        const point = event.detail;
        if (!initialized || document.hidden || reducedMotion.matches || state.ownerId !== instanceId
            || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
        state.motion ||= 'flight';
        if (state.perch || state.motion !== 'flight') return;
        const perch = { windowId: instanceId, meeting: true, x: point.x, y: point.y,
            direction: point.x > state.x + crowSize / 2 ? 'right' : 'left' };
        approachPerch({ perch, point: getPerchPoint(perch) });
        writeState(state);
    });

    window.addEventListener('parzi:galata-perch-request', event => {
        if (!initialized || document.hidden || consoleTrip?.kind === 'sleep') return;
        towerSurfaces = getTowerSurfaces();
        const surface = towerSurfaces.find(point => point.id === event.detail?.id);
        if (!surface) return;
        state = readState() || state;
        // A deliberate local tap may call the shared bird back from another tab.
        state.ownerId = instanceId;
        state.windowId = instanceId;
        state.updatedAt = Date.now();
        if (state.perch?.towerId === surface.id && ['landing', 'perched'].includes(state.motion)) {
            const line = eventMessages.towerAgain;
            if (line) showMessage(line);
            state.perchUntil = Math.max(state.perchUntil, state.messageUntil);
        } else {
            approachPerch(towerCandidate(surface));
        }
        writeState(state);
    });

    bot.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (consoleTrip?.kind === 'sleep') { crow.wake(); return; }
        state = readState() || state;
        const now = Date.now();
        syncParty(now);
        if (partying) {
            speakParty(now);
            renderBot();
            return;
        }
        const repeat = now - state?.lastClickAt;
        let message;
        if (state?.perch?.towerId && state.motion === 'perched') {
            const pool = galataMessages.get(state.perch.kind) || [];
            const fresh = pool.filter(line => line !== state.message && !recentSpeech.has(line));
            message = state.lastClickAt >= state.motionAt ? eventMessages.towerAgain
                : getRandomMessage(fresh) || eventMessages.towerClick;
            // A direct poke can interrupt idle chatter, while visitor and social speech keep priority.
            const item = enqueueSpeech({ text: message, kind: 'tower', priority: 2,
                stillRelevant: () => state.perch?.towerId && state.motion === 'perched' });
            if (item && (!activeSpeech || activeSpeech.kind === 'ambient')) startSpeech(item, now);
        } else if (state?.motion === 'perched' && eventMessages.restClick) {
            message = state.lastClickAt >= state.motionAt
                ? eventMessages.restAgain
                : getRandomMessage([eventMessages.restClick, eventMessages.restDecision]);
        } else {
            message = repeat >= 15000 && repeat <= 300000 ? eventMessages.repeatClick : getRandomMessage();
        }
        if (message) setMessage(message, now);
    });

    function getRandomMessage(pool = messages) {
        if (!pool.length) return null;
        const choices = pool.length > 1 ? pool.filter(message => message !== state?.message) : pool;
        return choices[Math.floor(Math.random() * choices.length)];
    }

    function anatomyCross(c, x, y) {
        c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y);
        c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
    }
    const anatomyTrail = [];
    function drawAnatomy(event) {
        const { context: c, label: drawLabel } = event.detail;
        if (!state || document.body.dataset.inertia) return;
        const win = getCurrentWindowShape();
        const rect = bot.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        if (![x,y].every(Number.isFinite)) return;
        const last = anatomyTrail.at(-1);
        if (last && Math.hypot(x-last.x,y-last.y) > 300) anatomyTrail.length = 0;
        if (!last || Math.hypot(x-last.x,y-last.y) > 2) anatomyTrail.push({x,y});
        if (anatomyTrail.length > 100) anatomyTrail.shift();
        c.globalAlpha = .5; c.beginPath();
        anatomyTrail.forEach((point,index) => index ? c.lineTo(point.x,point.y) : c.moveTo(point.x,point.y));
        c.stroke(); c.globalAlpha = 1;
        const tx = state.targetX - win.x + crowSize / 2, ty = state.targetY - win.y + crowSize / 2;
        if ([tx,ty].every(Number.isFinite) && Math.hypot(tx-x,ty-y) > 105) {
            c.setLineDash([3,5]); c.beginPath(); c.moveTo(x,y); c.lineTo(tx,ty); c.stroke(); c.setLineDash([]);
            anatomyCross(c,tx,ty);
            if (tx > 0 && tx < innerWidth && ty > 0 && ty < innerHeight) {
                const label = 'target ' + Math.round(tx) + ', ' + Math.round(ty);
                drawLabel(label, Math.max(4,Math.min(tx+10,c.canvas.clientWidth-c.measureText(label).width-4)), Math.max(14,Math.min(ty-10,innerHeight-6)));
            }
        }
        anatomyCross(c,x,y);
        if (x > 0 && x < innerWidth && y > 0 && y < innerHeight) {
            const label = (state.motion || 'flight') + '  ' + Math.round(x) + ', ' + Math.round(y);
            drawLabel(label,Math.max(4,Math.min(x+13,c.canvas.clientWidth-c.measureText(label).width-4)), Math.max(14,y-rect.height/2-10));
        }
    }
    window.addEventListener('parzi:anatomy', event => {
        anatomyTrail.length = 0;
        const now = Date.now();
        if (event.detail?.active) {
            anatomyStarted = now;
            return;
        }
        const started = anatomyStarted;
        anatomyStarted = null;
        // Ignore quick modifier taps and keep the drawing itself quiet.
        if (started === null || now - started < 900 || document.hidden || !initialized || !state) return;
        anatomyDiscovered = true;
        if (now - lastAnatomyReply < 45000 || secretSpeech) return;
        const item = enqueueSpeech({
            text: getRandomMessage(anatomyReplies.filter(line => line !== previousAnatomyLine)),
            kind: 'anatomy', priority: 2,
            stillRelevant: () => anatomyStarted === null && Date.now() - now < 8000
        });
        if (!item) return;
        lastAnatomyReply = now;
        previousAnatomyLine = item.text;
        if (!activeSpeech || activeSpeech.kind === 'ambient') startSpeech(item, now);
    });
    window.addEventListener('parzi:anatomy-draw', drawAnatomy);
})();
