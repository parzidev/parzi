import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/wanderer.js', import.meta.url), 'utf8');
function setup({ blocked = false, mobile = false, reduced = false, loaded = false, remote = false, rendererFailure = false } = {}) {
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
    const bot = element();
    bot.querySelector = selector => selector.includes('bubble') ? bubble : canvas;
    const document = { ...events(), readyState: loaded ? 'complete' : 'loading', hidden: false,
        createElement: name => name === 'button' ? bot : element(),
        body: { appendChild() {} }, querySelectorAll: () => [], getElementById: () => null };
    const window = { ...events(), innerWidth: mobile ? 375 : 1200, innerHeight: mobile ? 667 : 800,
        screenX: 0, screenY: 0, matchMedia: () => ({ matches: reduced }) };
    if (rendererFailure) window.RavenRenderer = class { constructor() { throw Error('no GPU'); } static turnToward() { return null; } };
    const storage = new Map();
    if (remote) storage.set('wanderBotState', JSON.stringify({ x: 3000, y: 3000, targetX: 3000, targetY: 3000, updatedAt: now, ownerId: 'other', windowId: 'other', message: '', messageUntil: 0 }));
    const data = { messages: ['old greeting'], transitionMessages: [], events: {} };
    class Clock extends Date { static now() { return now; } }
    const context = { document, window, Date: Clock, Image: class {}, console,
        performance: { now: () => now, getEntriesByType: () => [] },
        localStorage: { getItem(key) { if (blocked) throw Error('denied'); return storage.get(key) ?? null; }, setItem(key, value) { if (blocked) throw Error('denied'); storage.set(key, value); } },
        setTimeout() {}, setInterval() {}, requestAnimationFrame(callback) { frame = callback; },
        fetch: async () => ({ ok: true, json: async () => data }) };
    context.RavenRenderer = window.RavenRenderer;
    vm.runInNewContext(source, context);
    return { document, window, bot, bubble, storage,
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
    app.step();
    assert.equal(app.bubble.textContent, 'old greeting');
    assert.ok(app.bubble.classList.contains('is-visible'));
});
