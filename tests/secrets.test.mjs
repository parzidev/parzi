import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/secrets.js', import.meta.url), 'utf8');
function setup() {
    let now = 10000, nextId = 0, frame;
    const calls = [], messages = [], timers = new Map(), panels = [];
    const events = () => ({ handlers: {}, addEventListener(type, callback) { (this.handlers[type] ||= []).push(callback); }, dispatchEvent(event) { for (const callback of this.handlers[event.type] || []) callback(event); } });
    const document = { ...events(), hidden: false, body: { appendChild(panel) { panels.push(panel); } }, createElement() {
        const money = { innerHTML: '' }, clock = { innerHTML: '' };
        return { setAttribute() {}, classList: { add() {} }, style: { setProperty() {} }, querySelector: selector => selector === '.secret-hud__clock' ? clock : money, money, clock, remove() { this.removed = true; } };
    } };
    const window = { ...events(), matchMedia: () => ({ matches: false }), __swarmRebuild: { stop: () => calls.push('stop') },
        parziInertia: { enter: () => calls.push('parzi enter'), exit: options => calls.push(['parzi exit', options?.immediate === true]) },
        parziRetro: { enter: () => calls.push('retro enter'), exit: () => calls.push('retro exit') },
        parziNastenka: { enter: () => calls.push('nastenka enter'), exit: () => calls.push('nastenka exit') },
        setTimeout(callback, ms) { timers.set(++nextId, { callback, at: now + ms }); return nextId; }, clearTimeout(id) { timers.delete(id); }
    };
    window.addEventListener('parzi:secret-crow', event => messages.push(event.detail));
    vm.runInNewContext(source, { document, window, performance: { now: () => now }, requestAnimationFrame: callback => { frame = callback; return 1; }, cancelAnimationFrame: () => { frame = null; }, CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } }, console });
    const key = (key, options = {}) => window.dispatchEvent({ type: 'keydown', key, ...options });
    const type = (text, options) => { for (const char of text) key(char, options); };
    const advance = ms => { now += ms; if (frame) { const callback = frame; frame = null; callback(now); } for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.callback(); } };
    return { window, document, calls, panels, messages, timers, key, type, advance };
}
test('recognizes suffixes, mixed case and Turkish I without retaining unrelated keys', () => {
    const app = setup();
    app.type('unrelated ppPaRZİ');
    assert.deepEqual(app.calls, ['stop', 'parzi enter']);
    app.key('Escape');
    app.type('parzı');
    assert.equal(app.calls.at(-1), 'parzi enter');
});
test('ignores forms, editable areas, composing and modified shortcuts', () => {
    const app = setup();
    for (const options of [{ target: { isContentEditable: true } }, { target: { closest: () => ({}) } }, { isComposing: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { repeat: true }, { defaultPrevented: true }]) app.type('2004', options);
    assert.deepEqual(app.calls, []);
    app.type('2004');
    assert.deepEqual(app.calls, ['stop', 'retro enter']);
});
test('does not join stale, blurred or composing partial codes', () => {
    const app = setup();
    app.type('par'); app.advance(2000); app.type('zi');
    app.type('200'); app.window.dispatchEvent({ type: 'blur' }); app.type('4');
    app.type('hes'); app.key('Process', { isComposing: true }); app.type('oyam');
    assert.deepEqual(app.calls, []);
});
test('toggles, switches and Escape restore modes with correct exit semantics', () => {
    const app = setup();
    app.type('parzi2004');
    assert.deepEqual(app.calls, ['stop', 'parzi enter', ['parzi exit', true], 'stop', 'retro enter']);
    app.type('2004');
    assert.equal(app.calls.at(-1), 'retro exit');
    app.type('parzi'); app.key('Escape');
    assert.deepEqual(app.calls.at(-1), ['parzi exit', false]);
});
test('HESOYAM fills HUD, queues a revocable crow line, then cleans up', () => {
    const app = setup();
    app.type('hesoyam');
    assert.equal(app.panels.length, 1);
    app.advance(1400);
    assert.equal((app.panels[0].money.innerHTML.match(/<path /g) || []).length, 9);
    assert.match(app.panels[0].money.innerHTML, /translate\(19,2\)/);
    app.advance(1300);
    assert.equal(app.messages[0].text, '');
    assert.match(app.messages[1].text, /thirty seconds/);
    app.advance(6100); app.advance(450);
    assert.equal(app.panels[0].removed, true);
    assert.equal(app.messages.at(-1).text, null);
    assert.equal(app.messages.at(-1).token, app.messages[1].token);
    assert.equal(app.timers.size, 0);
});
test('Escape and hiding cancel delayed HUD effects, repeated entry leaves one HUD', () => {
    const app = setup();
    app.type('hesoyam'); app.key('Escape'); app.advance(10000);
    assert.deepEqual(app.messages.map(message => message.text), ['', null]);
    assert.equal(app.panels[0].removed, true);
    app.type('hesoyamhesoyamhesoyam');
    assert.equal(app.panels.filter(panel => !panel.removed).length, 1);
    app.document.hidden = true; app.document.dispatchEvent({ type: 'visibilitychange' });
    assert.equal(app.panels.filter(panel => !panel.removed).length, 0);
});

test('NASTENKA supports case, repeat, Escape and switching to every mode', () => {
    const app = setup();
    app.type('NaStEnKa');
    assert.deepEqual(app.calls, ['stop', 'nastenka enter']);
    app.type('nastenka');
    assert.equal(app.calls.at(-1), 'nastenka exit');
    app.type('nastenka'); app.key('Escape');
    assert.equal(app.calls.at(-1), 'nastenka exit');
    for (const code of ['parzi', '2004', 'hesoyam']) {
        app.type('nastenka'); app.type(code);
        assert.equal(app.calls.at(code === 'hesoyam' ? -2 : -3), 'nastenka exit');
        app.key('Escape');
    }
    app.type('parzinastenka');
    assert.deepEqual(app.calls.slice(-3), [['parzi exit', true], 'stop', 'nastenka enter']);
});

test('window close leaves 2004 only', () => {
    const app = setup();
    app.type('2004');
    app.window.dispatchEvent({ type: 'parzi:secret-exit' });
    assert.equal(app.calls.at(-1), 'retro exit');
    app.type('parzi');
    const before = app.calls.length;
    app.window.dispatchEvent({ type: 'parzi:secret-exit' });
    assert.equal(app.calls.length, before);
});
