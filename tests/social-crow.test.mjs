import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../js/social-crow.js', import.meta.url), 'utf8');
const key = 'parzi:social-crow:v1';
function make(store = new Map(), { shown = true, now = 10000000, iframe = false } = {}) {
    const events = new Map(), timers = new Map(), messages = [], destinations = [], holds = [];
    let timerId = 0;
    const document = { addEventListener: (k, f) => events.set(k, f), querySelector: () => ({}) };
    const window = { addEventListener: (k, f) => events.set(k, f), dispatchEvent: e => { messages.push(e.detail.text); holds.push(e.detail.hold); e.detail.shown = shown; }, setTimeout: (f, delay) => { const id = ++timerId; timers.set(id, { f, delay }); return id; }, clearTimeout: id => timers.delete(id), location: { assign: url => destinations.push(url) } };
    window.self = window; window.top = iframe ? {} : window;
    const context = { document, window, localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v) }, URL, Date: class extends Date { static now() { return now; } }, Math: { ...Math, random: () => 0, floor: Math.floor }, CustomEvent: class { constructor(name, { detail }) { this.type = name; this.detail = detail; } } };
    vm.runInNewContext(source, context);
    events.get('DOMContentLoaded')();
    return { messages, destinations, holds, store, document, heard(text) { events.get('parzi:crow-spoke')?.({ detail: { text } }); }, visibility(hidden) { document.hidden = hidden; events.get('visibilitychange')?.(); }, async settle() { for (let i=0; i<8; i++) await Promise.resolve(); }, click(platform, options = {}) { let prevented = false; const anchor = { href: platform === 'mail' ? 'mailto:me@parzi.dev' : `https://${platform}.com/parzi`, closest: () => true, ...options.anchor }; const event = { type: 'click', isTrusted: true, button: 0, target: { closest: () => anchor }, stopImmediatePropagation() {}, preventDefault() { prevented = true; }, ...options }; events.get(event.type)(event); return prevented; }, run() { const entries = [...timers.values()]; timers.clear(); entries.forEach(t => t.f()); }, state() { return JSON.parse(store.get(key)); } };
}
test('third ordinary GitHub click waits once and repeat clicks cannot bypass the wait', () => {
    const p = make();
    assert.equal(p.click('github'), false); assert.equal(p.click('github'), false);
    assert.equal(p.click('github'), true);
    assert.equal(p.state().githubHeld, true);
    assert.equal(p.click('github'), true);
    assert.equal(p.click('github', { ctrlKey: true }), true);
    assert.equal(p.click('github', { type: 'auxclick', button: 1 }), true);
    assert.equal(p.destinations.length, 0);
    p.run(); assert.equal(p.destinations.length, 1);
    assert.equal(p.click('github'), false);
});
test('hold navigates after two seconds; unavailable renderer and modifier clicks never hold', () => {
    const p = make(new Map([[key, JSON.stringify({ githubClicks: 2 })]]));
    assert.equal(p.click('github'), true); p.run(); assert.equal(p.destinations.length, 1);
    for (const options of [{ shown: false }, { iframe: true }]) {
        const q = make(new Map([[key, JSON.stringify({ githubClicks: 2 })]]), options);
        assert.equal(q.click('github'), false); assert.ok(!q.state().githubHeld);
    }
    const q = make(new Map([[key, JSON.stringify({ githubClicks: 2 })]]));
    assert.equal(q.click('github', { ctrlKey: true }), false);
    assert.equal(q.click('github', { type: 'auxclick', button: 1 }), false);
});
test('transitions survive navigation and another social link clears the prior platform', () => {
    const store = new Map(); make(store).click('instagram');
    const next = make(store); next.click('linkedin');
    assert.ok(next.messages.includes('checking whether i have a job?'));
    const interrupted = make(store); interrupted.click('mail');
    assert.equal(interrupted.state().lastPlatform, '');
});
test('Instagram counts separate occasions and only describes a direct route with observed first clicks', () => {
    const store = new Map();
    make(store).click('instagram'); make(store, { now: 10000001 }).click('instagram');
    assert.equal(JSON.parse(store.get(key)).instagramOccasions, 1);
    make(store, { now: 12000000 }).click('instagram');
    const third = make(store, { now: 14000000 }); third.click('instagram');
    assert.equal(third.state().instagramOccasions, 3);
    assert.ok(third.messages.includes('three visits. straight to the photos every time.'));
});
test('runtime blank target still pauses the third ordinary click in the source tab', () => {
    const p = make(new Map([[key, JSON.stringify({ githubClicks: 2 })]]));
    assert.equal(p.click('github', { anchor: { target: '_blank' } }), true);
    p.run(); assert.equal(p.destinations[0], 'https://github.com/parzi');
    const q = make(); q.click('instagram', { anchor: { target: '_blank' } });
    assert.equal(q.state().pending, undefined);
});

test('a foreground new-tab aside replays on return; a fully shown background aside does not', () => {
    const p = make(); p.click('instagram', { anchor: { target: '_blank' } });
    const initial = p.messages.length;
    p.visibility(true); p.visibility(false);
    assert.equal(p.messages.length, initial + 1);
    p.visibility(true); p.visibility(false);
    assert.equal(p.messages.length, initial + 1);
    const q = make(); q.click('instagram', { anchor: { target: '_blank' } });
    q.run(); const shown = q.messages.length;
    q.visibility(true); q.visibility(false);
    assert.equal(q.messages.length, shown);
});

test('Instagram follow aside holds the second click once across page opens', () => {
    const store = new Map();
    assert.equal(make(store).click('instagram'), false);
    const page = make(store);
    assert.equal(page.click('instagram', { anchor: { target: '_blank' } }), true);
    assert.equal(page.messages.at(-1), 'back again? send the follow request this time.');
    assert.deepEqual(page.holds, [true]);
    assert.equal(page.click('instagram', { type: 'auxclick', button: 1 }), true);
    assert.deepEqual(page.destinations, []);
    page.run();
    assert.deepEqual(page.destinations, ['https://instagram.com/parzi']);
    assert.equal(make(store).click('instagram'), false);
    assert.ok(!page.state().githubHeld);
});

test('three distinct GitHub-first visits predict the next choice and a heard prediction can be wrong', () => {
    const store = new Map();
    for (const now of [10000000, 12000000, 14000000]) {
        const page = make(store, { now });
        assert.equal(page.messages.length, 0);
        page.click('github');
    }
    const page = make(store, { now: 16000000 });
    assert.deepEqual(page.messages, ['github’s where you left it.']);
    page.heard(page.messages[0]);
    page.click('instagram');
    assert.equal(page.messages.at(-1), 'oh. photos today. my mistake.');
});
test('every social link gets its own line, heard again after leaving the page', () => {
    const link = name => ({ anchor: { classList: { contains: key => key === name } } });
    for (const [name, words] of [['mail', /mail|write/], ['spotify', /playlists|listens|spotify/], ['discord', /hi|discord/], ['twitter', /twitter|tweets/]]) {
        const p = make();
        assert.equal(p.click(name, link(name)), false);
        assert.equal(p.messages.length, 1);
        assert.match(p.messages[0], words);
        // Mail opens beside the page, so there is no way back to greet.
        assert.equal(Boolean(p.state().pending), name !== 'mail');
        p.click(name, link(name));
        assert.equal(p.messages.length, 1, 'a second click straight away stays quiet');
    }
    for (const name of ['linkedin', 'github']) {
        const p = make(); p.click(name);
        assert.equal(p.messages.length, 1);
    }
});
