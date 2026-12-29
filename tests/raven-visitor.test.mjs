import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/wanderer.js', import.meta.url), 'utf8');
const flightSource = await readFile(new URL('../js/raven-flight.js', import.meta.url), 'utf8');
const { galataMessages, anatomyReplies, partyMessages } = JSON.parse(await readFile(new URL('../data/crow-messages.json', import.meta.url), 'utf8'));
function setup({ blocked = false, mobile = false, reduced = false, loaded = false, remote = false, rendererFailure = false, beakRenderer = false, imagesReady = false, tower = null, flight = false, initialNow = 100000, perches = {}, random = Math.random, ink = null } = {}) {
    let now = initialNow;
    let frame;
    let renderedBeak = { x: 58, y: 30 };
    const events = () => ({
        handlers: {},
        addEventListener(name, callback) { (this.handlers[name] ||= []).push(callback); },
        dispatchEvent(event) { for (const callback of this.handlers[event.type] || []) callback(event); }
    });
    const element = () => ({
        ...events(), dataset: {}, style: {}, textContent: '', offsetWidth: mobile ? 72 : 81,
        classList: { values: new Set(), add(x) { this.values.add(x); }, remove(x) { this.values.delete(x); }, toggle(x, on) { on ? this.add(x) : this.remove(x); }, contains(x) { return this.values.has(x); } },
        setAttribute() {}, cloneNode() { return element(); }, replaceWith() {}, getContext() { return ink; },
        getBoundingClientRect() { return { left: -30, right: 200 }; }
    });
    const bubble = element();
    const canvas = element();
    let paintedCanvas = canvas;
    canvas.replaceWith = replacement => { paintedCanvas = replacement; };
    const bot = element();
    bot.querySelector = selector => selector.includes('bubble') ? bubble : canvas;
    const document = { ...events(), readyState: loaded ? 'complete' : 'loading', hidden: false,
        createElement: name => name === 'button' ? bot : element(),
        body: { appendChild() {} }, querySelector: () => tower,
        querySelectorAll: selector => perches[selector] || [], getElementById: () => null };
    const window = { ...events(), innerWidth: mobile ? 375 : 1200, innerHeight: mobile ? 667 : 800,
        screenX: 0, screenY: 0, matchMedia: () => ({ matches: reduced }) };
    if (beakRenderer) window.RavenRenderer = class {
        ready = Promise.resolve(true);
        get beakPoint() { return renderedBeak; }
        draw({ gesture, time }) {
            const age = gesture?.kind === 'pick' ? (time - gesture.at) / 650 : 0;
            renderedBeak = { x: 58, y: 30 + (beakRenderer === 'moving' ? Math.sin(Math.min(1, age) * Math.PI) * 12 : 0) };
            return true;
        }
        static turnToward() { return null; }
    };
    if (rendererFailure) window.RavenRenderer = class { constructor() { throw Error('no GPU'); } static turnToward() { return null; } };
    const storage = new Map();
    if (remote) storage.set('wanderBotState', JSON.stringify({ x: 3000, y: 3000, targetX: 3000, targetY: 3000, updatedAt: now, ownerId: 'other', windowId: 'other', message: '', messageUntil: 0 }));
    const data = { messages: ['old greeting'], transitionMessages: [], perchMessages: ['ordinary perch'], galataMessages, anatomyReplies, partyMessages, events: { towerStep: 'took the stairs. last two, anyway.', towerClick: 'yes, galata. found somewhere to sit.', towerAgain: 'you can turn the tower. i’m keeping this spot.' } };
    class Clock extends Date { static now() { return now; } }
    const context = { document, window, CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } }, Date: Clock, Image: class { complete = imagesReady; naturalWidth = imagesReady ? 1800 : 0; naturalHeight = 900; }, console,
        Math: Object.assign(Object.create(Math), { random }),
        performance: { now: () => now, getEntriesByType: () => [] },
        getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1', fontSize: '80px' }),
        localStorage: { getItem(key) { if (blocked) throw Error('denied'); return storage.get(key) ?? null; }, setItem(key, value) { if (blocked) throw Error('denied'); storage.set(key, value); } },
        setTimeout() {}, setInterval() {}, requestAnimationFrame(callback) { frame = callback; },
        fetch: async () => ({ ok: true, json: async () => data }) };
    context.RavenRenderer = window.RavenRenderer;
    vm.createContext(context);
    if (flight) vm.runInContext(flightSource, context);
    vm.runInContext(source, context);
    return { document, window, bot, bubble, get beak() { return renderedBeak; }, get canvas() { return paintedCanvas; }, storage,
        async ready() { await new Promise(resolve => setImmediate(resolve)); document.dispatchEvent({ type: 'DOMContentLoaded' }); },
        send(text, priority = 0) { window.dispatchEvent({ type: 'parzi:visitor-message', detail: { text, priority } }); },
        setTime(time) { now = time; },
        step(ms = 0) { now += ms; frame(now); }
    };
}

for (const options of [{}, { mobile: true, reduced: true }, { blocked: true }, { loaded: true }, { remote: true }, { rendererFailure: true }]) {
    test(`visitor event is visible and local ${JSON.stringify(options)}`, async () => {
        const app = setup(options);
        app.send('You visited twice before.', 3);
        await app.ready();
        app.step(2400);
        assert.equal(app.bubble.textContent, 'You visited twice before.');
        assert.ok(app.bubble.classList.contains('is-visible'));
        assert.ok(!app.bot.classList.contains('is-away'));
        assert.equal(app.bubble.lang, 'en');
        assert.equal(app.bubble.style.marginLeft, '46px');
        assert.ok(![...app.storage.values()].some(value => value.includes('You visited')));
    });
}

test('party takes over the bubble, clicks and thoughts until the lights go out', async () => {
    const app = setup();
    let lights = false;
    app.document.documentElement = { hasAttribute: key => key === 'data-party' && lights };
    await app.ready();
    app.send('normal', 5);
    app.send('queued', 3);
    app.step(2400);
    assert.equal(app.bubble.textContent, 'normal');
    lights = true;
    app.step();
    assert.ok(!app.bubble.classList.contains('is-visible'));
    app.step(850);
    const heard = [app.bubble.textContent];
    app.send('visitor', 5);
    app.window.dispatchEvent({ type: 'parzi:secret-crow', detail: { token: 1, text: 'secret' } });
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail: { anchor: { getBoundingClientRect: () => ({ left: 30, top: 20, bottom: 70, right: 80 }) }, text: 'social', hold: true } });
    app.step(100);
    assert.equal(app.bubble.textContent, heard[0]);
    for (let i = 1; i < partyMessages.length; i++) {
        app.bot.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
        heard.push(app.bubble.textContent);
        assert.equal(app.window.crow.thoughts, heard.at(-1));
    }
    assert.deepEqual(new Set(heard), new Set(partyMessages));
    assert.ok(![...app.storage.values()].some(value => heard.some(line => value.includes(line))));
    app.step(17000);
    assert.ok(partyMessages.includes(app.bubble.textContent));
    assert.notEqual(app.bubble.textContent, heard.at(-1));
    lights = false;
    app.step();
    assert.ok(!app.bubble.classList.contains('is-visible'));
    app.send('back to normal', 1);
    app.step();
    assert.equal(app.bubble.textContent, 'back to normal');
});

test('priority, deduplication, hidden state and expiration', async () => {
    const app = setup();
    app.send('Instagram visit.', 1);
    app.send('Charging now.', 10);
    app.send('Charging now.', 10);
    await app.ready();
    app.step(2400);
    assert.equal(app.bubble.textContent, 'Charging now.');
    app.step(6300);
    assert.equal(app.bubble.textContent, 'Instagram visit.');
    app.document.hidden = true;
    app.document.dispatchEvent({ type: 'visibilitychange' });
    app.send('An old IP.', 2);
    app.step(46000);
    app.document.hidden = false;
    app.document.dispatchEvent({ type: 'visibilitychange' });
    app.step();
    assert.notEqual(app.bubble.textContent, 'An old IP.');
});

test('normal entry retains existing greeting without observations', async () => {
    const app = setup();
    await app.ready();
    app.step(2400);
    assert.equal(app.bubble.textContent, 'old greeting');
    assert.ok(app.bubble.classList.contains('is-visible'));
});

test('cursor meeting draws the local crow to the midpoint, perches briefly, then takes off', async () => {
    const app = setup();
    await app.ready();
    const before = crowState(app);
    const midpoint = { x: 600, y: 400 };
    app.document.dispatchEvent({ type: 'mousemove', clientX: midpoint.x, clientY: midpoint.y });
    app.window.dispatchEvent({ type: 'parzi:cursor-meeting', detail: midpoint });
    assert.equal(crowState(app).perch?.meeting, true);
    assert.equal(crowState(app).targetX, midpoint.x - 81 / 2);
    assert.equal(crowState(app).targetY, midpoint.y - 81 / 2);
    flyUntilLanded(app);
    assert.equal(crowState(app).x, midpoint.x - 81 / 2);
    assert.equal(crowState(app).y, midpoint.y - 81 / 2);
    app.step(1600);
    assert.equal(crowState(app).motion, 'takeoff');
    assert.ok(before.ownerId === crowState(app).ownerId);
});

test('cursor meeting ignores hidden, reduced-motion, and other-tab-owned birds', async () => {
    for (const options of [{ remote: true }, { reduced: true }, {}]) {
        const app = setup(options);
        await app.ready();
        const before = crowState(app);
        if (!options.remote && !options.reduced) app.document.hidden = true;
        app.window.dispatchEvent({ type: 'parzi:cursor-meeting', detail: { x: 600, y: 400 } });
        const after = crowState(app);
        assert.equal(after.perch?.meeting, undefined);
        assert.equal(after.motion, before.motion);
        assert.equal(after.ownerId, before.ownerId);
    }
});


test('social aside appears synchronously near an anchor and expires locally', async () => {
    const app = setup({ remote: true, mobile: true });
    const detail = { text: 'same code.', hold: true, anchor: { getBoundingClientRect: () => ({ left: 100, right: 140, width: 40, top: 220, bottom: 240 }) } };
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail });
    assert.equal(detail.shown, undefined);
    await app.ready();
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail });
    assert.equal(detail.shown, true);
    assert.equal(app.bubble.textContent, detail.text);
    assert.ok(app.bubble.classList.contains('is-visible'));
    assert.ok(!app.bot.classList.contains('is-away'));
    assert.match(app.bot.style.transform, /translate3d\(84px, 252px/);
    assert.ok(![...app.storage.values()].some(value => value.includes('same code.')));
    app.step(4000);
    assert.ok(!app.bubble.classList.contains('is-visible') || app.bubble.textContent !== detail.text);
});

test('social aside cannot claim visibility for a hidden or offscreen anchor', async () => {
    const app = setup();
    await app.ready();
    const detail = { text: 'hello', anchor: { getBoundingClientRect: () => ({ left: 1, right: 5, width: 4, top: -200, bottom: -100 }) } };
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail });
    assert.equal(detail.shown, undefined);
    app.document.hidden = true;
    detail.anchor.getBoundingClientRect = () => ({ left: 1, right: 5, width: 4, top: 200, bottom: 210 });
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail });
    assert.equal(detail.shown, undefined);
});

const socialAnchor = { getBoundingClientRect: () => ({ left: 100, right: 150, width: 50, top: 200, bottom: 220 }) };
function social(app, text, hold = false) {
    const detail = { text, anchor: socialAnchor, hold };
    app.window.dispatchEvent({ type: 'parzi:social-aside', detail });
    return detail;
}

test('social and visitor observations wait for reading and pauses, with FIFO ties', async () => {
    const app = setup();
    app.send('first visitor', 2);
    await app.ready();
    app.step(2400);
    assert.equal(social(app, 'social one').shown, false);
    social(app, 'social two');
    app.send('urgent visitor', 5);
    app.step(4999);
    assert.equal(app.bubble.textContent, 'first visitor');
    app.step(1);
    assert.ok(!app.bubble.classList.contains('is-visible'));
    app.step(1200);
    assert.equal(app.bubble.textContent, 'social one');
    app.step(4700);
    assert.equal(app.bubble.textContent, 'social two');
    app.step(4700);
    assert.equal(app.bubble.textContent, 'urgent visitor');
});

test('only mandatory navigation hold interrupts, and it remains protected', async () => {
    const app = setup();
    app.send('weather observation', 2);
    await app.ready(); app.step(2400);
    assert.equal(social(app, 'read before going', true).shown, true);
    app.send('important but later', 5);
    assert.equal(social(app, 'another mandatory hold', true).shown, false);
    social(app, 'ordinary aside');
    app.step(2000);
    assert.equal(app.bubble.textContent, 'read before going');
    app.step(2700);
    assert.equal(app.bubble.textContent, 'another mandatory hold');
});

test('ambient lines finish before context and never resume after interruption', async () => {
    const app = setup();
    await app.ready(); app.step(2400);
    assert.equal(app.bubble.textContent, 'old greeting');
    app.send('visitor after ambient', 4);
    app.step(3000);
    assert.equal(app.bubble.textContent, 'old greeting');
    app.step(1700);
    assert.equal(app.bubble.textContent, 'visitor after ambient');
    social(app, 'mandatory interruption', true);
    app.step(4700);
    assert.notEqual(app.bubble.textContent, 'visitor after ambient');
    assert.ok(!app.bubble.classList.contains('is-visible') || app.bubble.textContent !== 'old greeting');
});

test('briefly shown social line can replay on return, while fully read text is deduplicated', async () => {
    const app = setup();
    await app.ready();
    social(app, 'back to the photos', true);
    app.step(500);
    app.document.hidden = true;
    app.document.dispatchEvent({ type: 'visibilitychange' });
    app.document.hidden = false;
    app.document.dispatchEvent({ type: 'visibilitychange' });
    social(app, 'back to the photos');
    app.step(1200);
    assert.equal(app.bubble.textContent, 'back to the photos');
    app.step(3500);
    app.step(1200);
    assert.equal(social(app, 'back to the photos').shown, undefined);
});

test('a busy visitor queue leaves room for the crow without delaying an urgent observation', async () => {
    const app = setup();
    for (const line of ['one', 'two', 'three', 'four']) app.send(line, 2);
    await app.ready();
    app.step(2400);
    app.step(6200);
    app.step(6200);
    assert.equal(app.bubble.textContent, 'three');
    app.send('urgent', 5);
    app.step(6200);
    assert.equal(app.bubble.textContent, 'urgent');
    app.step(6200);
    assert.equal(app.bubble.textContent, 'old greeting');
    app.step(4700);
    assert.equal(app.bubble.textContent, 'four');
});

function towerFixture() {
    const rect = { left: 200, top: 200, width: 500, height: 500, right: 700, bottom: 700 };
    let story = null;
    const faded = [];
    let points = [{ id: 'step-a', kind: 'step', x: 0.5, y: 0.6 }];
    return { getBoundingClientRect: () => rect, rect,
        contentWindow: { galataPerches: { getVisible: () => points, getStory: () => story,
            fadeWindow(id) { const point = points.find(point => point.id === id && point.lit); if (!point) return false; faded.push(id); point.lit = false; return true; } } },
        faded, setStory(next) { story = next; },
        setPoints(next) { points = next; } };
}
const crowState = app => JSON.parse(app.storage.get('wanderBotState'));
function flyUntilLanded(app) {
    for (let i = 0; i < 220 && crowState(app).motion !== 'perched'; i++) app.step(100);
    assert.equal(crowState(app).motion, 'perched');
}

function ferryFixture() {
    const rect = { left: 490, top: 300, width: 14, height: 2 };
    return { rect, getBoundingClientRect: () => rect };
}

for (const options of [{}, { flight: true }, { flight: true, mobile: true, reduced: true }]) {
    test(`called ferry captures a moving funnel despite cursor and rides it ${JSON.stringify(options)}`, async () => {
        const ferry = ferryFixture();
        if (options.mobile) ferry.rect.left = 200;
        const app = setup({ ...options, remote: true, perches: { '.ferry-perch': [ferry] } });
        await app.ready();
        app.document.dispatchEvent({ type: 'mousemove', clientX: ferry.rect.left + 7, clientY: ferry.rect.top });
        app.window.dispatchEvent({ type: 'parzi:ferry' });
        assert.notEqual(crowState(app).ownerId, 'other');
        for (let i = 0; i < 600 && crowState(app).motion !== 'perched'; i++) {
            ferry.rect.left += Math.cos(i / 20) * 1.5;
            app.document.dispatchEvent({ type: 'mousemove', clientX: ferry.rect.left + 7, clientY: ferry.rect.top });
            if (i === 20) {
                ferry.rect.top -= 30;
                app.window.dispatchEvent({ type: 'scroll' });
            }
            app.step(100);
        }
        const landed = crowState(app);
        assert.equal(landed.motion, 'perched');
        assert.equal(landed.perch.selector, '.ferry-perch');
        ferry.rect.left += 12;
        ferry.rect.top -= 8;
        app.step(100);
        const riding = crowState(app);
        const scale = options.mobile ? 1 : 81 / 72;
        const foot = riding.perch.direction === 'left' ? 31.5 : 40.5;
        assert.ok(Math.abs(riding.x + foot * scale - (ferry.rect.left + 7)) < 1e-9);
        assert.ok(Math.abs(riding.y + 67.75 * scale - ferry.rect.top) < 1e-9);
        app.window.dispatchEvent({ type: 'parzi:ferry' });
        assert.equal(crowState(app).motion, 'takeoff');
        assert.equal(crowState(app).perch, null);
        app.step(100);
        assert.ok(Math.hypot(crowState(app).x - riding.x, crowState(app).y - riding.y) > 0);
    });
}

test('ferry is an ordinary candidate and hidden requests or lost anchors are safe', async () => {
    const ferry = ferryFixture();
    const ring = { getBoundingClientRect: () => ({ left: 530, top: 300, width: 60, height: 60 }) };
    const perches = { '.step-progress': [ring], '.ferry-perch': [ferry] };
    let roll = 0;
    const app = setup({ perches, random: () => roll });
    await app.ready();
    app.document.hidden = true;
    app.window.dispatchEvent({ type: 'parzi:ferry' });
    assert.equal(crowState(app).perch, undefined);
    app.document.hidden = false;
    app.step(100);
    app.step(5000);
    assert.equal(crowState(app).perch.selector, '.step-progress');
    const state = crowState(app);
    app.storage.set('wanderBotState', JSON.stringify({ ...state, perch: null, motion: 'flight', nextPerchAt: 1 }));
    roll = 0.99;
    app.step(100);
    assert.equal(crowState(app).perch.selector, '.ferry-perch');
    assert.equal(crowState(app).perch.called, undefined);
    app.window.dispatchEvent({ type: 'parzi:ferry' });
    perches['.ferry-perch'] = [];
    app.step(100);
    assert.equal(crowState(app).motion, 'takeoff');
    assert.equal(crowState(app).perch, null);
});

test('a tower first revealed after initialization draws an autonomous arrival', async () => {
    const tower = towerFixture();
    tower.rect.top = 900;
    const app = setup({ tower });
    await app.ready();
    app.step(20000);
    assert.equal(crowState(app).perch, undefined);
    tower.rect.top = 200;
    app.step(100);
    app.step(1300);
    assert.equal(crowState(app).perch.towerId, 'step-a');
    flyUntilLanded(app);
});

test('requested tower landing ignores stale cursor, tracks camera and scroll, and leaves lost anchors', async () => {
    const tower = towerFixture();
    const app = setup({ tower, remote: true });
    await app.ready();
    app.window.dispatchEvent({ type: 'mousemove', clientX: 450, clientY: 500 });
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'step-a' } });
    assert.notEqual(crowState(app).ownerId, 'other');
    flyUntilLanded(app);
    const before = crowState(app);
    // Camera rotation changes projection while preserving the physical anchor id.
    tower.setPoints([{ id: 'step-a', kind: 'step', x: 0.6, y: 0.6 }]);
    tower.rect.top -= 40;
    app.window.dispatchEvent({ type: 'scroll' });
    app.step(100);
    const after = crowState(app);
    assert.equal(after.motion, 'perched');
    assert.equal(app.canvas.style.transform, 'scale(0.92)');
    assert.equal(app.canvas.style.transition, 'transform 600ms ease');
    assert.equal(after.x, before.x + 50);
    assert.equal(after.y, before.y - 40);
    // Both renderers use this same scaled talon anchor.
    const footX = after.perch.direction === 'left' ? 72 - 40.5 : 40.5;
    assert.equal(after.x + footX * 81 / 72, 500);
    assert.equal(after.y + 67.75 * 81 / 72, 460);
    tower.setPoints([]);
    app.step(100);
    assert.equal(crowState(app).motion, 'takeoff');
    assert.equal(crowState(app).perch, null);
    assert.equal(app.canvas.style.transform, 'scale(1)');
});

test('tower clicks and resting speech refer to the actual tower perch', async () => {
    const tower = towerFixture();
    const app = setup({ tower });
    await app.ready();
    app.step(12000); // Expire the initial greeting.
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'step-a' } });
    flyUntilLanded(app);
    app.step(3200);
    const steps = ['took the stairs. last two, anyway.', ...galataMessages.step];
    const first = crowState(app).message;
    assert.ok(steps.includes(first));
    app.bot.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    app.step(100);
    const reply = crowState(app).message;
    assert.ok(steps.includes(reply));
    assert.notEqual(reply, first);
    assert.equal(app.bubble.textContent, reply);
    app.step(100);
    app.bot.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    assert.match(crowState(app).message, /turn the tower/);
});

test('invalid requests and removed or inaccessible iframe do not retain a tower perch', async () => {
    const tower = towerFixture();
    const app = setup({ tower });
    await app.ready();
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'missing' } });
    assert.equal(crowState(app).perch, undefined);
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'step-a' } });
    flyUntilLanded(app);
    Object.defineProperty(tower, 'contentWindow', { get() { throw Error('cross origin'); } });
    app.step(100);
    assert.equal(crowState(app).perch, null);
});

test('autonomous tower visits cover physical kinds instead of repeating one ledge', async () => {
    const tower = towerFixture();
    tower.setPoints([
        { id: 'finial', kind: 'finial', x: 0.5, y: 0.2 },
        { id: 'sill', kind: 'sill', x: 0.4, y: 0.5 },
        { id: 'step', kind: 'step', x: 0.5, y: 0.8 }
    ]);
    const app = setup({ tower });
    await app.ready();
    app.step(100);
    const seen = new Set();
    for (let i = 0; i < 3; i++) {
        const state = crowState(app);
        if (state.lastTowerLandingAt) app.setTime(state.lastTowerLandingAt + 35000);
        app.storage.set('wanderBotState', JSON.stringify({ ...state, perch: null, motion: 'flight', nextPerchAt: 1 }));
        app.step(100);
        flyUntilLanded(app);
        seen.add(crowState(app).perch.kind);
    }
    assert.equal(seen.size, 3);
});

test('ordinary landings favor page surfaces and pause repeat tower visits', async () => {
    const tower = towerFixture();
    const ring = { getBoundingClientRect: () => ({ left: 500, top: 300, width: 120, height: 120 }) };
    const album = { getBoundingClientRect: () => ({ left: 170, top: 300, width: 120, height: 120 }) };
    const perches = { '.step-progress': [ring], '.album-cover-container': [album] };
    let roll = 0;
    const app = setup({ tower, perches, random: () => roll });
    await app.ready();
    app.step(100);
    app.step(1300);
    flyUntilLanded(app);
    const towerLanding = crowState(app).lastTowerLandingAt;
    assert.equal(crowState(app).perch.towerId, 'step-a');
    tower.setPoints([{ id: 'step-b', kind: 'step', x: 0.5, y: 0.6 }]);

    function chooseNow() {
        const state = crowState(app);
        app.storage.set('wanderBotState', JSON.stringify({ ...state, perch: null, motion: 'flight', nextPerchAt: 1 }));
        app.step(100);
        return crowState(app).perch;
    }

    assert.equal(chooseNow().selector, '.step-progress');
    const ringApproach = crowState(app);
    const footX = ringApproach.perch.direction === 'left' ? 31.5 : 40.5;
    assert.equal(ringApproach.targetX + footX * 81 / 72, 560);
    assert.equal(ringApproach.targetY + 67.75 * 81 / 72, 300);
    perches['.step-progress'] = [];
    assert.equal(chooseNow().selector, '.album-cover-container');
    perches['.album-cover-container'] = [];
    assert.equal(chooseNow(), null, 'flight continues when only the tower is in view during the pause');
    app.setTime(towerLanding + 30000);
    perches['.step-progress'] = [ring];
    roll = 0.5;
    tower.rect.top = 900;
    app.step(100);
    tower.rect.top = 200;
    app.step(100);
    assert.equal(chooseNow().selector, '.step-progress');
    roll = 0;
    assert.equal(chooseNow().towerId, 'step-b');
});

for (const mobile of [false, true]) {
    test(`left-facing tower contact uses the renderer foot origin, mobile=${mobile}`, async () => {
        const tower = towerFixture();
        if (mobile) Object.assign(tower.rect, { left: 0, width: 350, right: 350 });
        const app = setup({ tower, mobile, reduced: true });
        await app.ready();
        const state = crowState(app);
        app.storage.set('wanderBotState', JSON.stringify({ ...state, x: 800 }));
        app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'step-a' } });
        flyUntilLanded(app);
        const landed = crowState(app);
        const scale = (mobile ? 72 : 81) / 72;
        assert.equal(landed.perch.direction, 'left');
        assert.equal(app.canvas.style.transformOrigin, '43.75% 94.09722222222221%');
        assert.equal(app.canvas.style.transform, 'scale(0.92)');
        assert.equal(app.canvas.style.transition, 'none');
        assert.equal(landed.x + (72 - 40.5) * scale, tower.rect.left + tower.rect.width / 2);
        assert.equal(landed.y + 67.75 * scale, tower.rect.top + tower.rect.height * 0.6);
    });
}


for (const reduced of [false, true]) {
    test(`missing roof reaches empty air once then rests on the real railing, reduced=${reduced}`, async () => {
        const tower = towerFixture();
        tower.setPoints([{ id: 'rail', kind: 'railing', x: 0.5, y: 0.45 }]);
        tower.setStory({ roofMode: 'terrace', missingFinial: { x: 0.5, y: 0.2 } });
        const app = setup({ tower, flight: true, reduced });
        await app.ready();
        let reaches = 0, lastGesture;
        for (let i = 0; i < 250; i++) {
            app.step(100);
            const state = crowState(app);
            const gesture = state.gesture?.kind;
            if (gesture === 'reach' && lastGesture !== gesture) reaches++;
            lastGesture = gesture;
            if (gesture === 'reach') {
                assert.equal(state.motion, 'approach');
                assert.equal(state.perch.towerId, 'rail');
            }
            if (state.gesture?.kind === 'look-up') break;
        }
        const landed = crowState(app);
        assert.equal(reaches, 1);
        assert.equal(landed.gesture?.kind, 'look-up');
        assert.equal(landed.motion, 'perched');
        assert.equal(landed.y + 67.75 * 81 / 72, 425);
        const foot = landed.perch.direction === 'left' ? 31.5 : 40.5;
        assert.equal(landed.x + foot * 81 / 72, 450);
        assert.ok(Number.isFinite(landed.vx));
        for (let i = 0; i < 350; i++) {
            app.step(100);
            assert.notEqual(crowState(app).gesture?.kind, 'reach');
        }
    });
}

test('lit sill fades only itself, waits, taps once, then leaves with actual flight', async () => {
    const tower = towerFixture();
    tower.setPoints([{ id: 'lit', kind: 'sill', x: 0.5, y: 0.6, lit: true },
        { id: 'neighbor', kind: 'sill', x: 0.7, y: 0.6, lit: true }]);
    const app = setup({ tower, flight: true });
    await app.ready();
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'lit' } });
    flyUntilLanded(app);
    app.step(2000);
    assert.equal(tower.faded.length, 0);
    for (let i = 0; i < 30 && !tower.faded.length; i++) app.step(100);
    assert.deepEqual(tower.faded, ['lit']);
    assert.equal(crowState(app).gesture.kind, 'watch-window');
    app.step(1500);
    assert.equal(crowState(app).gesture.kind, 'watch-window');
    app.step(500);
    assert.equal(crowState(app).gesture.kind, 'tap-window');
    app.step(800);
    assert.equal(crowState(app).gesture, null);
    assert.equal(crowState(app).perch.towerId, 'lit');
    app.step(1400);
    assert.equal(crowState(app).perch, null);
    assert.deepEqual(tower.faded, ['lit']);
});

for (const cancellation of ['rotation', 'hidden', 'new-request', 'light-off', 'inaccessible']) {
    test(`lit sill pending fade cancels on ${cancellation}`, async () => {
        const tower = towerFixture();
        tower.setPoints([{ id: 'lit', kind: 'sill', x: 0.5, y: 0.6, lit: true },
            { id: 'rail', kind: 'railing', x: 0.6, y: 0.5 }]);
        const app = setup({ tower });
        await app.ready();
        app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'lit' } });
        flyUntilLanded(app);
        if (cancellation === 'rotation') tower.setPoints([]);
        if (cancellation === 'hidden') app.document.hidden = true;
        if (cancellation === 'new-request') app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'rail' } });
        if (cancellation === 'light-off') tower.setPoints([{ id: 'lit', kind: 'sill', x: 0.5, y: 0.6, lit: false }]);
        if (cancellation === 'inaccessible') Object.defineProperty(tower, 'contentWindow', { get() { throw Error('removed'); } });
        for (let i = 0; i < 60; i++) app.step(100);
        assert.deepEqual(tower.faded, []);
    });
}

test('a visible lit sill is preferred for the first autonomous visit', async () => {
    const tower = towerFixture();
    tower.setPoints([{ id: 'rail', kind: 'railing', x: 0.5, y: 0.4 },
        { id: 'lit', kind: 'sill', x: 0.5, y: 0.6, lit: true }]);
    const app = setup({ tower });
    await app.ready();
    app.step(100);
    app.step(1300);
    assert.equal(crowState(app).perch.towerId, 'lit');
});

test('a removed terrace during reach aborts without leaving the crow floating or replaying', async () => {
    const tower = towerFixture();
    const rail = { id: 'rail', kind: 'railing', x: 0.5, y: 0.45 };
    tower.setPoints([rail]);
    tower.setStory({ roofMode: 'terrace', missingFinial: { x: 0.5, y: 0.2 } });
    const app = setup({ tower, flight: true });
    await app.ready();
    for (let i = 0; i < 250 && crowState(app).gesture?.kind !== 'reach'; i++) app.step(100);
    assert.equal(crowState(app).gesture?.kind, 'reach');
    tower.setPoints([]);
    app.step(100);
    assert.equal(crowState(app).perch, null);
    assert.equal(crowState(app).gesture, null);
    assert.equal(crowState(app).motion, 'takeoff');
    const old = crowState(app);
    app.step(100);
    assert.ok(Math.hypot(crowState(app).x - old.x, crowState(app).y - old.y) > 0);
    tower.setPoints([rail]);
    for (let i = 0; i < 100; i++) {
        app.step(100);
        assert.notEqual(crowState(app).gesture?.kind, 'reach');
    }
});

test('return from a stale frame keeps actual flight movement capped', async () => {
    const app = setup({ flight: true });
    await app.ready();
    const before = crowState(app);
    app.step(12000);
    const after = crowState(app);
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 20);
});


test('a watched window is remembered across midnight and preferred only on a later Istanbul night', async () => {
    const tower = towerFixture();
    const lit = { id: 'remembered', kind: 'sill', x: 0.5, y: 0.6, lit: true };
    const other = { id: 'ordinary', kind: 'railing', x: 0.6, y: 0.45 };
    tower.setPoints([lit, other]);
    const app = setup({ tower, initialNow: Date.parse('2026-12-06T20:00:00+03:00') });
    await app.ready();
    app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: lit.id } });
    flyUntilLanded(app);
    for (let i = 0; i < 40 && !tower.faded.length; i++) app.step(100);
    assert.deepEqual(JSON.parse(app.storage.get('wanderBotGalataWindow')), { id: lit.id, night: '2026-12-06' });
    function chooseAt(time, points) {
        app.setTime(Date.parse(time));
        tower.setPoints(points);
        const state = crowState(app);
        app.storage.set('wanderBotState', JSON.stringify({ ...state, perch: null, motion: 'flight', nextPerchAt: 1, updatedAt: Date.parse(time) }));
        app.step(100);
        return crowState(app).perch?.towerId;
    }
    lit.lit = true;
    // Same Istanbul night, although the calendar date has advanced. The just-used
    // physical window remains excluded from ordinary choices by lastTowerId.
    assert.equal(chooseAt('2026-12-07T00:30:00+03:00', [lit, other]), other.id);
    assert.equal(chooseAt('2026-12-07T20:00:00+03:00', [lit, other]), lit.id);
    // A recalled visit is attempted once this night even if interrupted before fading.
    assert.equal(chooseAt('2026-12-07T20:00:01+03:00', [lit, other]), other.id);
    // An unavailable remembered sill does not block a normal tower choice.
    assert.equal(chooseAt('2026-12-08T20:00:00+03:00', [other]), other.id);
});

test('secret crow cue preempts locally, revokes instantly and bypasses generic speech dedup', async () => {
    const app = setup();
    await app.ready();
    app.send('Other visitor line.', 5);
    app.step(2400);
    assert.equal(app.bubble.textContent, 'Other visitor line.');
    const cue = (token, text) => app.window.dispatchEvent({ type: 'parzi:secret-crow', detail: { token, text } });
    cue(1, '');
    assert.equal(app.bubble.classList.contains('is-visible'), false);
    const line = 'we were rich for about thirty seconds back then.';
    cue(1, line);
    assert.equal(app.bubble.textContent, line);
    assert.equal(app.bubble.classList.contains('is-visible'), true);
    cue(1, null);
    assert.equal(app.bubble.textContent, 'Other visitor line.');
    cue(2, line);
    assert.equal(app.bubble.textContent, line);
    cue(1, null);
    assert.equal(app.bubble.textContent, line);
    cue(2, null);
    assert.equal(app.bubble.textContent, 'Other visitor line.');
    assert.ok(![...app.storage.values()].some(value => value.includes(line)));
});

test('crow comments locally after inspecting the drawing, ignoring taps and rapid repeats', async () => {
    const app = setup();
    await app.ready();
    const lines = [];
    app.window.addEventListener('parzi:crow-spoke', ({ detail }) => {
        if (detail.kind === 'anatomy') lines.push(detail.text);
    });
    const inspect = ms => {
        app.window.dispatchEvent({ type: 'parzi:anatomy', detail: { active: true } });
        app.step(ms);
        app.window.dispatchEvent({ type: 'parzi:anatomy', detail: { active: false } });
        app.step();
    };
    inspect(100);
    assert.equal(lines.length, 0);
    inspect(1500);
    assert.ok(anatomyReplies.includes(app.bubble.textContent));
    assert.equal(lines.length, 1);
    inspect(6000);
    assert.equal(lines.length, 1);
    assert.ok(![...app.storage.values()].some(value => value.includes(lines[0])));
    app.step(46000);
    inspect(1500);
    assert.equal(lines.length, 2);
    assert.notEqual(lines[0], lines[1]);
});

function headingFor(app) {
    const node = { nodeType: 3, data: 'parzi', isConnected: true };
    const heading = { nodeType: 1, ownerDocument: app.document, isConnected: true, childNodes: [node],
        getBoundingClientRect: () => ({left: 300, top: 300, right: 500, bottom: 380, width: 200, height: 80}) };
    app.document.getElementById = () => heading;
    app.bot.appendChild = () => {};
    const create = app.document.createElement;
    app.document.createElement = name => Object.assign(create(name), { remove() {} });
    return { heading, node };
}
function settle(app, ms = 4000) { for (let n = 0; n < ms; n += 50) app.step(50); }

function nazarVisit(chance, reduced = false) {
    const perches = {};
    // A flat z and a separate 10px dot, followed by 5px of clear space above the stem.
    const ink = {
        setTransform() {}, fillText() {},
        measureText(glyph) {
            this.width = glyph === 'i' ? 10 : 32;
            return { fontBoundingBoxAscent: 70, fontBoundingBoxDescent: 10,
                actualBoundingBoxAscent: 60, actualBoundingBoxDescent: 0,
                actualBoundingBoxLeft: 0, actualBoundingBoxRight: this.width };
        },
        getImageData(_x, _y, width, height) {
            const data = new Uint8Array(width * height * 4);
            for (let y = 2; y < height - 2; y++) {
                if (this.width === 10 && y >= 22 && y < 32) continue;
                data.fill(255, (y * width + 2) * 4, (y * width + width - 2) * 4);
            }
            return { data };
        }
    };
    const app = setup({ perches, random: () => chance, reduced, flight: true, ink });
    const { node, heading } = headingFor(app);
    Object.defineProperty(node, 'textContent', { get: () => node.data });
    perches['.name'] = [heading];
    app.document.getElementById = id => id === 'profile-heading' ? heading : null;
    app.document.createRange = () => ({
        setStart(_node, i) { this.i = i; }, setEnd() {},
        getBoundingClientRect() { return { left: 300 + this.i * 40, top: 300, width: 40, height: 80 }; }
    });
    app.bot.appendChild = heading.appendChild = function(child) { child.parent = this; app.bead = child; };
    return { app, node, heading };
}

test('the crow carries the bead before speaking and the dot follows the stolen z', async () => {
    const { app, heading, node } = nazarVisit(0.1);
    await app.ready();
    const lines = [];
    app.window.addEventListener('parzi:crow-spoke', e => lines.push(e.detail.text));
    settle(app, 1000);
    assert.equal(app.bead.parent, app.bot);
    assert.equal(lines.length, 0);
    settle(app, 5600);
    const bead = app.bead;
    assert.equal(bead.parent, heading);
    assert.equal(bead.style.left, '165px');
    assert.equal(bead.style.top, '15px');
    assert.equal(node.data, 'parzi');
    assert.deepEqual(lines, ['just in case.']);
    app.window.crow.steal(); settle(app);
    assert.equal(bead.style.left, '125px');
    app.window.crow.return(); settle(app);
    assert.equal(bead.style.left, '165px');
    assert.equal(lines.filter(line => line === 'just in case.').length, 1);
});

test('an ordinary visit can request the bead with reduced motion and without a flight', async () => {
    const { app, heading } = nazarVisit(0.7, true);
    await app.ready(); settle(app, 1000);
    assert.equal(app.bead, undefined);
    app.window.crow.nazar();
    assert.equal(app.bead.parent, heading);
    assert.equal(app.bead.alt, '');
});

test('console pointer call claims local flight and thoughts do not mutate state', async () => {
    const app = setup({remote: true}); await app.ready();
    app.document.dispatchEvent({type: 'mousemove', clientX: 410, clientY: 280});
    app.window.crow(); settle(app);
    const before = app.storage.get('wanderBotState');
    assert.equal(app.window.crow.thoughts, 'right where you pointed.');
    assert.equal(app.storage.get('wanderBotState'), before);
    const state = JSON.parse(before);
    assert.ok(state.x < 410 && state.x > 300);
    assert.equal(state.motion, 'perched');
});

test('steal returns z synchronously, cancels early give, and restores original text after real pickup', async () => {
    const app = setup(); await app.ready(); const {node} = headingFor(app);
    assert.equal(app.window.crow.steal(), 'z');
    app.window.crow.give('z'); settle(app);
    assert.equal(node.data, 'parzi');
    assert.equal(app.window.crow.steal(), 'z'); settle(app);
    assert.equal(node.data, 'pari');
    app.window.crow.steal(); assert.equal(node.data, 'pari');
    app.window.crow.give('z'); settle(app);
    assert.equal(node.data, 'parzi');
    app.window.crow.return(); assert.equal(node.data, 'parzi');
});

test('sleep stays at visible support, wake and click release it', async () => {
    const app = setup(); await app.ready(); headingFor(app);
    app.window.crow.sleep(); settle(app, 15000);
    assert.equal(app.window.crow.thoughts, 'five more minutes.');
    assert.equal(JSON.parse(app.storage.get('wanderBotState')).gesture.kind, 'sleep');
    app.bot.dispatchEvent({type: 'click', preventDefault(){}, stopPropagation(){}});
    assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
    app.window.crow.sleep(); settle(app); app.window.crow();
    assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
});

test('hidden tab restores carried letter; invalid inspected values safely use pointer', async () => {
    const app = setup(); await app.ready(); const {node} = headingFor(app);
    app.window.crow.steal(); settle(app); assert.equal(node.data, 'pari');
    app.document.hidden = true;
    app.document.dispatchEvent({ type: 'visibilitychange' });
    assert.equal(node.data, 'parzi');
    assert.notEqual(JSON.parse(app.storage.get('wanderBotState')).motion, 'perched');
    app.document.hidden = false;
    assert.doesNotThrow(() => app.window.crow({ get nodeType() {throw Error('unsupported');} }));
    settle(app); assert.equal(node.data, 'parzi');
});


test('selected console support survives sleep and contextual thoughts follow arrival', async () => {
    const app = setup(); await app.ready(); const {heading} = headingFor(app);
    heading.id = 'visitor-heading';
    app.window.crow(heading);
    assert.equal(app.window.crow.thoughts, 'on my way.');
    settle(app);
    assert.equal(app.window.crow.thoughts, 'you make a decent perch.');
    const before = JSON.parse(app.storage.get('wanderBotState'));
    app.document.getElementById = () => null;
    app.window.crow.sleep(); settle(app, 8000);
    const after = JSON.parse(app.storage.get('wanderBotState'));
    assert.ok(Math.abs(before.x - after.x) < 1);
    assert.ok(Math.abs(before.y - after.y) < 1);
    assert.equal(after.gesture.kind, 'sleep');
    app.window.crow.wake(); assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
});

test('offscreen steal reveals heading, returns nothing when unavailable, and faces its destination', async () => {
    const app = setup(); await app.ready(); const {heading} = headingFor(app);
    let shown = false;
    const rect = heading.getBoundingClientRect;
    heading.getBoundingClientRect = () => shown ? rect() : ({left: 300, right: 500, top: -500, bottom: -420, width: 200, height: 80});
    assert.equal(app.window.crow.steal(), undefined);
    heading.scrollIntoView = () => { shown = true; };
    assert.equal(app.window.crow.steal(), 'z');
    const start = JSON.parse(app.storage.get('wanderBotState'));
    assert.equal(start.direction, 400 > start.x + 40.5 ? 'right' : 'left');
    settle(app); assert.equal(app.window.crow.thoughts, 'this letter is mine.');
    app.window.crow.return(); settle(app);
    heading.id = 'profile-heading'; app.window.crow(heading); settle(app);
    assert.equal(app.window.crow.thoughts, 'parzi has a spare letter.');
});


test('heading reflow after pickup does not restart approach or peck', async () => {
    const app = setup(); await app.ready(); const {heading, node} = headingFor(app);
    const rect = heading.getBoundingClientRect;
    heading.getBoundingClientRect = () => { const bounds = rect(); return node.data === 'pari' ? {...bounds, left: 330, width: 160} : bounds; };
    app.window.crow.steal();
    for (let n = 0; n < 150 && node.data !== 'pari'; n++) app.step(50);
    assert.equal(node.data, 'pari');
    app.step(50);
    const picked = JSON.parse(app.storage.get('wanderBotState'));
    settle(app, 200);
    const after = JSON.parse(app.storage.get('wanderBotState'));
    assert.equal(after.motion, 'perched');
    assert.equal(after.gesture.at, picked.gesture.at);
    assert.equal(after.x, picked.x);
});

for (const action of ['sleep', 'steal']) {
    test(`remote ownership clears local console ${action} before ownership can return`, async () => {
        const app = setup(); await app.ready(); const {node} = headingFor(app);
        app.window.crow[action](); settle(app);
        if (action === 'steal') assert.equal(node.data, 'pari');
        else assert.equal(app.window.crow.thoughts, 'five more minutes.');
        const remote = {...crowState(app), ownerId: 'remote-visible', windowId: 'remote-visible', motion: 'flight', gesture: null, perch: null};
        const serialized = JSON.stringify(remote);
        app.storage.set('wanderBotState', serialized);
        app.step(100);
        assert.equal(app.storage.get('wanderBotState'), serialized);
        assert.equal(node.data, 'parzi');
        assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
        app.step(20000);
        assert.notEqual(crowState(app).ownerId, 'remote-visible');
        assert.notEqual(crowState(app).gesture?.kind, 'sleep');
        assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
    });
}

test('sleeping tower support follows camera and scroll and releases when lost', async () => {
    const tower = towerFixture();
    const app = setup({tower}); await app.ready();
    app.window.dispatchEvent({type: 'parzi:galata-perch-request', detail: {id: 'step-a'}});
    flyUntilLanded(app); app.window.crow.sleep(); settle(app);
    const before = crowState(app);
    assert.equal(before.gesture.kind, 'sleep');
    tower.setPoints([{id: 'step-a', kind: 'step', x: .6, y: .6}]);
    tower.rect.top -= 40;
    app.window.dispatchEvent({type: 'scroll'}); app.step(100);
    const after = crowState(app);
    assert.equal(after.x, before.x + 50);
    assert.equal(after.y, before.y - 40);
    assert.equal(after.motion, 'perched');
    assert.equal(after.gesture.at, before.gesture.at);
    tower.setPoints([]); app.step(100);
    assert.notEqual(app.window.crow.thoughts, 'five more minutes.');
    assert.equal(crowState(app).motion, 'takeoff');
    assert.equal(crowState(app).gesture, null);
});

test('explicit ferry and tower requests cannot overwrite a sleeping console task', async () => {
    const tower = towerFixture(), ferry = ferryFixture();
    const app = setup({tower, perches: {'.ferry-perch': [ferry]}}); await app.ready();
    headingFor(app); app.window.crow.sleep(); settle(app);
    const before = crowState(app);
    for (const event of [{type: 'parzi:ferry'}, {type: 'parzi:galata-perch-request', detail: {id: 'step-a'}}]) {
        app.window.dispatchEvent(event); app.step(100);
        const after = crowState(app);
        assert.equal(after.motion, 'perched');
        assert.equal(after.perch, null);
        assert.equal(after.x, before.x); assert.equal(after.y, before.y);
        assert.equal(after.gesture.kind, 'sleep');
        assert.equal(after.gesture.at, before.gesture.at);
    }
});


function carrotRequest(app, point = { x: 700, y: 610, size: 12 }) {
    const visit = { taken: 0, finished: 0, point, carried: [], calls: [] };
    app.bot.appendChild = carrot => visit.carried.push(carrot);
    const create = app.document.createElement;
    app.document.createElement = name => Object.assign(create(name), { remove() { this.removed = true; } });
    app.window.dispatchEvent({ type: 'parzi:snow-carrot', detail: {
        locate() { visit.calls.push('locate'); return visit.point; },
        take() {
            const state = crowState(app);
            visit.contact = { x: state.x + app.beak.x - app.window.screenX, y: state.y + app.beak.y - app.window.screenY };
            visit.calls.push('take'); visit.taken++; return visit.point;
        },
        done() { visit.calls.push('done'); visit.finished++; }
    } });
    return visit;
}

for (const options of [{}, { flight: true }, { reduced: true, flight: true }, { beakRenderer: 'moving', flight: true }]) {
    test(`snow carrot is picked at the beak and carried to another visible perch ${JSON.stringify(options)}`, async () => {
        const ferry = ferryFixture();
        const app = setup({ beakRenderer: true, ...options, perches: { '.ferry-perch': [ferry] } });
        await app.ready();
        const visit = carrotRequest(app);
        assert.equal(visit.finished, 0);
        assert.equal(visit.taken, 0);
        for (let i = 0; i < 180 && !visit.taken; i++) app.step(50);
        assert.equal(visit.taken, 1);
        assert.ok(Math.hypot(visit.contact.x - visit.point.x, visit.contact.y - visit.point.y) < 8);
        assert.equal(visit.carried.length, 1);
        assert.match(visit.carried[0].style.cssText, /#d0803b/);
        assert.match(visit.carried[0].style.cssText, /width:12px/);
        assert.match(visit.carried[0].style.transform, /translate\(58px,/);
        assert.equal(visit.finished, 0);
        app.step(350);
        assert.equal(crowState(app).perch?.selector, '.ferry-perch');
        let landed = false;
        for (let i = 0; i < 260 && !visit.finished; i++) {
            app.step(50);
            if (crowState(app).motion === 'perched') landed = true;
        }
        assert.ok(landed);
        assert.equal(visit.finished, 1);
        assert.equal(visit.carried[0].removed, true);
        app.step(1000);
        assert.equal(visit.taken, 1);
        assert.equal(visit.finished, 1);
        assert.ok(![...app.storage.values()].some(value => /carrot|locate|takenAt/.test(value)));
    });
}

test('snow carrot with no available perch departs in normal flight', async () => {
    const app = setup({ beakRenderer: true, flight: true }); await app.ready();
    const visit = carrotRequest(app);
    for (let i = 0; i < 400 && !visit.finished; i++) app.step(50);
    assert.equal(visit.taken, 1);
    assert.equal(visit.finished, 1);
    assert.equal(crowState(app).perch, null);
    assert.equal(crowState(app).motion, 'flight');
});

for (const reason of ['unready', 'remote', 'hidden', 'console', 'perched', 'invalid']) {
    test(`snow carrot immediately releases an unavailable crow: ${reason}`, async () => {
        const app = setup({ beakRenderer: reason !== 'unready', remote: reason === 'remote' });
        if (reason !== 'unready') await app.ready();
        if (reason === 'hidden') app.document.hidden = true;
        if (reason === 'console') app.window.crow();
        if (reason === 'perched') app.window.dispatchEvent({ type: 'parzi:cursor-meeting', detail: { x: 300, y: 300 } });
        const visit = carrotRequest(app, reason === 'invalid' ? null : undefined);
        assert.equal(visit.finished, 1);
        assert.equal(visit.taken, 0);
        assert.equal(visit.carried.length, 0);
    });
}

for (const reason of ['hidden', 'remote', 'removed', 'take-null', 'console', 'pagehide', 'ferry', 'tower', 'timeout']) {
    test(`snow carrot cancellation completes once: ${reason}`, async () => {
        const ferry = ferryFixture(), tower = towerFixture();
        const app = setup({ beakRenderer: true, flight: true, tower, perches: { '.ferry-perch': [ferry] } }); await app.ready();
        let takes = 0, finishes = 0, valid = true;
        app.window.dispatchEvent({ type: 'parzi:snow-carrot', detail: {
            locate: () => valid ? { x: 700, y: 610, size: 12 } : null,
            take: () => { takes++; return null; }, done: () => { finishes++; }
        } });
        app.step(100);
        if (reason === 'hidden') { app.document.hidden = true; app.document.dispatchEvent({ type: 'visibilitychange' }); }
        if (reason === 'remote') app.storage.set('wanderBotState', JSON.stringify({ ...crowState(app), ownerId: 'other', updatedAt: 100100 }));
        if (reason === 'removed') valid = false;
        if (reason === 'console') app.window.crow();
        if (reason === 'pagehide') app.window.dispatchEvent({ type: 'pagehide' });
        if (reason === 'ferry') app.window.dispatchEvent({ type: 'parzi:ferry' });
        if (reason === 'tower') app.window.dispatchEvent({ type: 'parzi:galata-perch-request', detail: { id: 'step-a' } });
        if (reason === 'timeout') app.step(23000);
        for (let i = 0; i < 200 && !finishes; i++) app.step(50);
        assert.equal(finishes, 1);
        assert.equal(takes, reason === 'take-null' ? 1 : 0);
        app.window.dispatchEvent({ type: 'pagehide' }); app.step(100);
        assert.equal(finishes, 1);
        if (reason === 'console') assert.equal(app.window.crow.thoughts, 'on my way.');
        if (reason === 'remote') assert.equal(crowState(app).ownerId, 'other');
    });
}

test('a second snow request is declined without cancelling the accepted visit', async () => {
    const app = setup({ beakRenderer: true }); await app.ready();
    const first = carrotRequest(app);
    const second = carrotRequest(app);
    assert.equal(second.finished, 1);
    assert.equal(first.finished, 0);
    app.document.hidden = true; app.document.dispatchEvent({ type: 'visibilitychange' });
    assert.equal(first.finished, 1);
    assert.equal(second.finished, 1);
});


test('snow carrot uses the loaded sprite beak and preserves a small nose size', async () => {
    const ink = { setTransform() {}, clearRect() {}, translate() {}, scale() {}, drawImage() {} };
    const app = setup({ imagesReady: true, flight: true, ink }); await app.ready();
    const visit = carrotRequest(app, { x: 700, y: 610, size: 5 });
    for (let i = 0; i < 440 && !visit.finished; i++) app.step(50);
    assert.equal(visit.taken, 1);
    assert.equal(visit.finished, 1);
    assert.match(visit.carried[0].style.cssText, /width:5px;height:2px/);
    assert.equal(app.bot.dataset.renderer, 'sprite');
});

test('a carried carrot is removed when ownership moves away', async () => {
    const app = setup({ beakRenderer: true, flight: true }); await app.ready();
    const visit = carrotRequest(app);
    for (let i = 0; i < 180 && !visit.taken; i++) app.step(50);
    assert.equal(visit.taken, 1);
    app.storage.set('wanderBotState', JSON.stringify({ ...crowState(app), ownerId: 'other', updatedAt: crowState(app).updatedAt }));
    app.step(50);
    assert.equal(visit.finished, 1);
    assert.equal(visit.carried[0].removed, true);
});


test('hiding a stale local snow visit does not reclaim a remote owner', async () => {
    const app = setup({ beakRenderer: true }); await app.ready();
    const visit = carrotRequest(app);
    app.storage.set('wanderBotState', JSON.stringify({ ...crowState(app), ownerId: 'other' }));
    app.document.hidden = true; app.document.dispatchEvent({ type: 'visibilitychange' });
    assert.equal(visit.finished, 1);
    assert.equal(crowState(app).ownerId, 'other');
});
