import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../js/crow-observations.js', import.meta.url), 'utf8');
function setup(values = new Map(), initialTime = Date.UTC(2026, 11, 4, 12)) {
    let now = initialTime;
    const doc = new Map(), win = new Map(), timers = new Map(), lines = [];
    let next = 0, heartbeat;
    const document = { hidden: false, readyState: 'complete', addEventListener: (name, cb) => doc.set(name, cb), querySelector: () => ({ textContent: 'rain on your end. kettle.' }) };
    const localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
    const window = { addEventListener: (name, cb) => win.set(name, cb), dispatchEvent: event => lines.push(event.detail.text), setTimeout: (cb, delay) => { timers.set(++next, { cb, at: now + delay }); return next; }, clearTimeout: key => timers.delete(key), setInterval: cb => { heartbeat = cb; return ++next; }, clearInterval() {} };
    class Clock extends Date { constructor(value = now) { super(value); } static now() { return now; } }
    vm.runInNewContext(source, { window, document, localStorage, Date: Clock, crypto: { randomUUID: () => 'tab-' + Math.random() }, CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } });
    return { lines, document, values, window, heartbeat: () => heartbeat(), select: () => doc.get('selectionchange')(), win: (name, detail) => win.get(name)?.({ detail }), click: target => doc.get('click')({ isTrusted: true, target: { closest: selector => target[selector] } }), visibility: hidden => { document.hidden = hidden; doc.get('visibilitychange')(); }, advance(ms) { now += ms; for (const [key, timer] of timers) if (timer.at <= now) { timers.delete(key); timer.cb(); } } };
}

test('copied IP is recalled only after the address changes', () => {
    const page = setup();
    page.win('parzi:ip-copied', { ip: '192.0.2.1' });
    page.win('parzi:visitor-ip', { ip: '192.0.2.1' });
    assert.equal(page.lines.length, 0);
    page.win('parzi:visitor-ip', { ip: '192.0.2.2' });
    assert.equal(page.lines.length, 1);
    assert.ok(/copy|saved/.test(page.lines[0]));
});

test('two separate skipped visits precede the watched-intro observation', () => {
    const values = new Map();
    const first = setup(values);
    first.win('parzi:intro-skipped');
    first.win('parzi:intro-skipped');
    const second = setup(values);
    second.win('parzi:intro-finished');
    assert.ok(!second.lines.some(line => /credits|stayed/.test(line)));
    second.win('parzi:intro-skipped');
    const third = setup(values);
    third.advance(16000);
    third.win('parzi:intro-finished');
    assert.ok(third.lines.some(line => /credits|stayed/.test(line)));
});

test('quick light reversal and cessation of three pokes are separate observations', () => {
    const page = setup();
    page.click({ '[data-theme-option]': { dataset: { themeOption: 'light' } } });
    page.advance(1000);
    page.click({ '[data-theme-option]': { dataset: { themeOption: 'dark' } } });
    assert.equal(page.lines.length, 1);
    page.advance(16000);
    for (let i = 0; i < 3; i++) page.click({ '.wander-bot': {} });
    page.advance(20000);
    assert.equal(page.lines.length, 2);
});

test('returning after leaving on a visible rain line produces a continuation', () => {
    const page = setup();
    page.win('parzi:crow-spoke', { text: 'rain on your end. kettle.', rain: true });
    page.visibility(true);
    page.advance(20000);
    page.visibility(false);
    assert.equal(page.lines.length, 1);
    assert.match(page.lines[0], /rain/);
});

test('daylight requires two spaced night visits and is remembered', () => {
    const values = new Map();
    const night = new Date(2026, 11, 1, 1).getTime();
    setup(values, night);
    setup(values, night + 10 * 60000);
    const early = setup(values, new Date(2026, 11, 1, 12).getTime());
    assert.ok(!early.lines.some(line => /daylight|midnight/.test(line)));
    setup(values, new Date(2026, 11, 2, 1).getTime());
    const day = setup(values, new Date(2026, 11, 2, 12).getTime());
    assert.ok(day.lines.some(line => /daylight|midnight/.test(line)));
    const next = setup(values, new Date(2026, 11, 3, 12).getTime());
    assert.ok(!next.lines.some(line => /daylight|midnight/.test(line)));
});

test('only fresh live tab heartbeats trigger the multiple-tab aside', () => {
    const now = Date.UTC(2026, 11, 4, 12);
    const fresh = new Map([['parzi:crow-observations:tabs', JSON.stringify({ other: now - 1000 })]]);
    assert.match(setup(fresh, now).lines[0], /tab/);
    const stale = new Map([['parzi:crow-observations:tabs', JSON.stringify({ old: now - 30000 })]]);
    assert.equal(setup(stale, now).lines.length, 0);
});

test('crossing midnight requires continuous visible time', () => {
    const start = new Date(2026, 11, 4, 23, 59, 55).getTime();
    const page = setup(new Map(), start);
    page.advance(10000);
    page.heartbeat();
    assert.match(page.lines[0], /yesterday/);
    const hidden = setup(new Map(), start);
    hidden.visibility(true);
    hidden.advance(10000);
    hidden.visibility(false);
    hidden.heartbeat();
    assert.equal(hidden.lines.length, 0);
});

test('low battery is remembered on the first charging sample of a later visit', () => {
    const store = new Map();
    const previous = setup(store);
    previous.win('parzi:battery-sample', { level: 3, charging: false });
    previous.win('pagehide');
    const page = setup(store);
    page.win('parzi:battery-sample', { level: 8, charging: true });
    page.win('parzi:battery-sample', { level: 9, charging: true });
    assert.deepEqual(page.lines, ['found the cable, then.']);
});

test('only selecting the profile name gets the reply', () => {
    const page = setup(), node = {};
    page.document.querySelector = () => ({ firstChild: node });
    const selection = { rangeCount: 1, anchorNode: {}, focusNode: node, toString: () => 'parzi' };
    page.window.getSelection = () => selection;
    page.select();
    assert.equal(page.lines.length, 0);
    selection.anchorNode = node;
    page.select();
    assert.deepEqual(page.lines, ['yes?']);
});

test('the clock answers once when clicked in daytime', () => {
    const page = setup();
    page.click({ '#current-time': {} });
    page.click({ '#current-time': {} });
    assert.equal(page.lines.length, 1);
});
