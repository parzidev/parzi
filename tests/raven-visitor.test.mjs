import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/wanderer.js', import.meta.url), 'utf8');
const { galataMessages } = JSON.parse(await readFile(new URL('../data/crow-messages.json', import.meta.url), 'utf8'));
function setup({ blocked = false, mobile = false, reduced = false, loaded = false, remote = false, rendererFailure = false, tower = null } = {}) {
    let now = 100000;
    let frame;
    const events = () => ({
        handlers: {},
        addEventListener(name, callback) { (this.handlers[name] ||= []).push(callback); },
        dispatchEvent(event) { for (const callback of this.handlers[event.type] || []) callback(event); }
    });
    const element = () => ({
        ...events(), dataset: {}, style: {}, textContent: '', offsetWidth: mobile ? 72 : 81,
        classList: { values: new Set(), add(x) { this.values.add(x); }, remove(x) { this.values.delete(x); }, toggle(x, on) { on ? this.add(x) : this.remove(x); }, contains(x) { return this.values.has(x); } },
        setAttribute() {}, cloneNode() { return element(); }, replaceWith() {}, getContext() { return null; },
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
        body: { appendChild() {} }, querySelector: () => tower, querySelectorAll: () => [], getElementById: () => null };
    const window = { ...events(), innerWidth: mobile ? 375 : 1200, innerHeight: mobile ? 667 : 800,
        screenX: 0, screenY: 0, matchMedia: () => ({ matches: reduced }) };
    if (rendererFailure) window.RavenRenderer = class { constructor() { throw Error('no GPU'); } static turnToward() { return null; } };
    const storage = new Map();
    if (remote) storage.set('wanderBotState', JSON.stringify({ x: 3000, y: 3000, targetX: 3000, targetY: 3000, updatedAt: now, ownerId: 'other', windowId: 'other', message: '', messageUntil: 0 }));
    const data = { messages: ['old greeting'], transitionMessages: [], perchMessages: ['ordinary perch'], galataMessages, events: { towerStep: 'took the stairs. last two, anyway.', towerClick: 'yes, galata. found somewhere to sit.', towerAgain: 'you can turn the tower. i’m keeping this spot.' } };
    class Clock extends Date { static now() { return now; } }
    const context = { document, window, CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } }, Date: Clock, Image: class {}, console,
        performance: { now: () => now, getEntriesByType: () => [] },
        getComputedStyle: () => ({ visibility: 'visible', display: 'block', opacity: '1' }),
        localStorage: { getItem(key) { if (blocked) throw Error('denied'); return storage.get(key) ?? null; }, setItem(key, value) { if (blocked) throw Error('denied'); storage.set(key, value); } },
        setTimeout() {}, setInterval() {}, requestAnimationFrame(callback) { frame = callback; },
        fetch: async () => ({ ok: true, json: async () => data }) };
    context.RavenRenderer = window.RavenRenderer;
    vm.runInNewContext(source, context);
    return { document, window, bot, bubble, get canvas() { return paintedCanvas; }, storage,
        async ready() { await new Promise(resolve => setImmediate(resolve)); document.dispatchEvent({ type: 'DOMContentLoaded' }); },
        send(text, priority = 0) { window.dispatchEvent({ type: 'parzi:visitor-message', detail: { text, priority } }); },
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
    let points = [{ id: 'step-a', kind: 'step', x: 0.5, y: 0.6 }];
    return { getBoundingClientRect: () => rect, rect,
        contentWindow: { galataPerches: { getVisible: () => points } },
        setPoints(next) { points = next; } };
}
const crowState = app => JSON.parse(app.storage.get('wanderBotState'));
function flyUntilLanded(app) {
    for (let i = 0; i < 220 && crowState(app).motion !== 'perched'; i++) app.step(100);
    assert.equal(crowState(app).motion, 'perched');
}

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
        app.storage.set('wanderBotState', JSON.stringify({ ...state, perch: null, motion: 'flight', nextPerchAt: 1 }));
        app.step(100);
        flyUntilLanded(app);
        seen.add(crowState(app).perch.kind);
    }
    assert.equal(seen.size, 3);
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
