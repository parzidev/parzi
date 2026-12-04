import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { randomUUID, webcrypto } from 'node:crypto';

const source = await readFile(new URL('../js/visitor-memory.js', import.meta.url), 'utf8');
function storage() {
    const values = new Map();
    return { get length() { return values.size; }, key: i => [...values.keys()][i], getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}
async function page({ store = storage(), fail = false, response = {}, delayOpen = null, locks = true, userAgent = 'Macintosh' } = {}) {
    const documentEvents = new Map(), windowEvents = new Map(), timers = new Map();
    const elements = Object.fromEntries(['clock', 'clicks', 'first-visit', 'visits'].map(id => [`visitor-${id}`, { classList: { remove() {} } }]));
    const calls = [], links = [], messages = [];
    let now = 0, timerId = 0;
    const document = { hidden: false, getElementById: id => elements[id], addEventListener: (name, cb) => documentEvents.set(name, cb) };
    const window = { localStorage: store, addEventListener: (name, cb) => windowEvents.set(name, cb), dispatchEvent: event => messages.push(event.detail), setTimeout: (cb, ms) => { const id = ++timerId; timers.set(id, { cb, at: now + ms }); return id; }, clearTimeout: id => timers.delete(id) };
    const navigator = { userAgent, ...(locks ? { locks: { request: async (_, cb) => cb() } } : {}) };
    const context = { window, document, navigator, crypto: { ...webcrypto, randomUUID, getRandomValues: data => webcrypto.getRandomValues(data) }, Date, Uint8Array, URL, AbortController, performance: { now: () => now }, CustomEvent: class { constructor(name, options) { this.type = name; this.detail = options.detail; } }, fetch: async (url, options) => { if (url.endsWith("/visitor-links")) { links.push(JSON.parse(options.body)); return { ok: true }; } calls.push({ url, ...options }); if (delayOpen && options.body && JSON.parse(options.body).event === 'open') await delayOpen; if (fail) throw Error('offline'); return { ok: true, json: async () => ({ server_time_ms: Date.now(), ...response }) }; } };
    vm.runInNewContext(source, context);
    documentEvents.get('DOMContentLoaded')();
    const settle = async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); };
    await settle();
    return { elements, calls, links, messages, document, async doc(name, event = {}) { documentEvents.get(name)?.(event); await settle(); }, async win(name, event = {}) { windowEvents.get(name)?.(event); await settle(); }, async advance(ms) { const end = now + ms; for (;;) { const entry = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!entry) break; timers.delete(entry[0]); now = entry[1].at; entry[1].cb(); await settle(); } now = end; } };
}

test('counts real opens and trusted clicks, remembers link activation without claiming a follow', async () => {
    const store = storage();
    const first = await page({ store });
    await first.doc('click', { isTrusted: false });
    await first.doc('click', { isTrusted: true, target: { closest: () => ({ href: 'https://www.instagram.com/parzi.dev' }) } });
    assert.equal(JSON.parse(first.calls[1].body).event, 'instagram');
    assert.deepEqual(first.links, [{ ref: 'parzi', browser_id: JSON.parse(first.calls[0].body).browser_id, device: 'desktop' }]);
    const repeat = await page({ store });
    assert.equal(JSON.parse(first.calls[0].body).browser_id, JSON.parse(repeat.calls[0].body).browser_id);
    assert.notEqual(JSON.parse(first.calls[0].body).visit_id, JSON.parse(repeat.calls[0].body).visit_id);
    await repeat.advance(15000);
    assert.ok(repeat.messages.some(message => message.text.includes('earlier visit')));
    assert.ok(repeat.messages.every(message => !message.text.includes('follow')));
    for (const call of first.calls) {
        assert.equal(call.credentials, 'omit');
        assert.equal(call.referrerPolicy, 'no-referrer');
        assert.equal(call.cache, 'no-store');
        assert.deepEqual(Object.keys(JSON.parse(call.body)).sort(), ['browser_id', 'device', 'event', 'ref', 'visit_id']);
    }
});

test('offline and unavailable storage do not imply returning familiarity', async () => {
    const blocked = { setItem() { throw Error('blocked'); } };
    const result = await page({ store: blocked, fail: true });
    assert.equal(result.elements['visitor-clock'].textContent, '—');
    await result.advance(20000);
    assert.equal(result.messages.length, 0);
    await result.doc('click', { isTrusted: true });
});

test('IP change, charging and tab return use actual events; BFCache does not add visits', async () => {
    const store = storage();
    store.setItem('parzi:visitor-memory:ip', '192.0.2.1');
    const result = await page({ store });
    await result.win('parzi:visitor-ip', { detail: { ip: '192.0.2.1' } });
    await result.advance(1500);
    assert.equal(result.messages[0].text, "don't think we've met. mind the cables.");
    await result.win('parzi:visitor-ip', { detail: { ip: '192.0.2.2' } });
    await result.win('parzi:visitor-charging');
    await result.advance(25000);
    assert.equal(result.messages.length, 3);
    assert.ok(result.messages.some(message => message.text === 'Your IP changed. I still remember you.'));
    assert.ok(result.messages.some(message => message.text.includes('plugged in')));
    result.document.hidden = true;
    await result.doc('visibilitychange');
    await result.advance(20000);
    result.document.hidden = false;
    await result.doc('visibilitychange');
    await result.advance(15000);
    assert.ok(result.messages.some(message => message.text.includes('came back')));
    await result.win('pageshow', { persisted: true });
    assert.equal(result.calls.filter(call => call.method === 'POST').length, 1);
    assert.equal(result.calls.filter(call => call.method === 'GET').length, 2);
});

test('clock direction and server facts retain their limited meaning', async () => {
    const result = await page({ response: { server_time_ms: Date.now() + 5000, same_network_other_device: 'mobile' } });
    assert.match(result.elements['visitor-clock'].textContent, /behind/);
    await result.advance(1500);
    assert.equal(result.messages[0].text, 'same wi-fi, bigger screen. funny.');
    const ahead = await page({ response: { server_time_ms: Date.now() - 5000 } });
    assert.match(ahead.elements['visitor-clock'].textContent, /ahead/);
});

test('separate concurrent opens keep one browser identity and unique visit records', async () => {
    const store = storage();
    const [one, two] = await Promise.all([page({ store }), page({ store })]);
    assert.equal(JSON.parse(one.calls[0].body).browser_id, JSON.parse(two.calls[0].body).browser_id);
    const third = await page({ store });
    await third.advance(1500);
    assert.equal(third.messages[0].text, 'i should leave a chair here for you.');
});


test('middle-click records Instagram before a delayed open request resolves', async () => {
    let resolveOpen;
    const delayOpen = new Promise(resolve => { resolveOpen = resolve; });
    const store = storage();
    const result = await page({ store, delayOpen });
    await result.doc('auxclick', { type: 'auxclick', button: 1, isTrusted: true, target: { closest: () => ({ href: 'https://instagram.com/parzi.dev' }) } });
    assert.equal(result.calls.length, 2);
    assert.equal(JSON.parse(result.calls[1].body).event, 'instagram');
    await result.doc('click', { isTrusted: true, target: { closest: () => ({ href: 'https://instagram.com/parzi.dev' }) } });
    assert.equal(result.calls.length, 2);
    resolveOpen();
    const repeat = await page({ store });
    await repeat.advance(1500);
    assert.ok(repeat.messages.some(message => message.text.includes('earlier visit')));
    assert.ok(store.length < 5, 'Web Locks path keeps compact history');
});

test('without Web Locks, unique records keep page opens and clicks offline', async () => {
    const store = storage();
    await page({ store, locks: false, fail: true });
    await page({ store, locks: false, fail: true });
    const third = await page({ store, locks: false, fail: true });
    await third.advance(1500);
    assert.equal(third.messages[0].text, 'i should leave a chair here for you.');
});

test('four trusted clicks trigger a single crow aside', async () => {
    const result = await page();
    await result.doc('click', { isTrusted: false });
    for (let i = 0; i < 3; i++) await result.doc('click', { isTrusted: true });
    await result.advance(15000);
    assert.equal(result.messages.length, 1);
    await result.doc('click', { isTrusted: true });
    await result.advance(15000);
    assert.equal(result.messages[1].text, 'heard that one from the other branch.');
});

test('crow notices a phone arriving after a desktop on the same network', async () => {
    const phone = await page({ userAgent: 'iPhone', response: { same_network_other_device: true } });
    await phone.advance(1500);
    assert.equal(phone.messages[0].text, 'same wi-fi, smaller screen. funny.');
});

test('a returning phone notices leaving the network it shared with a desktop', async () => {
    const store = storage();
    const phone = await page({ store, userAgent: 'iPhone', response: { same_network_other_device: true } });
    await phone.win('parzi:visitor-ip', { detail: { ip: '192.0.2.1' } });
    const away = await page({ store, userAgent: 'iPhone', response: { ip_changed: true } });
    await away.win('parzi:visitor-ip', { detail: { ip: '192.0.2.2' } });
    await away.advance(15000);
    assert.equal(away.messages[0].text, 'different network. same phone. i kept your place.');
    assert.ok(away.messages.every(m => !m.text.includes('Your IP changed')));
});

test('VPN on a changed address gets a single recognition line', async () => {
    const store = storage();
    store.setItem('parzi:visitor-memory:ip', '192.0.2.1');
    const result = await page({ store, response: { ip_changed: true } });
    await result.win('parzi:visitor-ip', { detail: { ip: '192.0.2.2', vpn: true } });
    await result.advance(25000);
    assert.equal(result.messages.filter(m => m.priority === 5).length, 1);
    assert.ok(!result.messages.some(m => m.text.includes('Your IP changed')));
});

test('only wet or snowy visitor conditions produce a weather line', async () => {
    for (const condition of ['Rain', 'Drizzle', 'Snow', 'Thunderstorm', 'Clear']) {
        const result = await page({ store: null });
        await result.win('parzi:visitor-weather', { detail: condition });
        await result.advance(2000);
        assert.equal(result.messages.length, condition === 'Clear' ? 0 : 1);
    }
});
