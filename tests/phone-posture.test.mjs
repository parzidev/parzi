import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/visitor.js', import.meta.url), 'utf8');

function phone({ values = new Map(), day = 1, mobile = true } = {}) {
    const handlers = new Map(), timers = new Map(), messages = [];
    let now = 0, id = 0;
    function node() {
        const classes = new Set();
        return { classList: { add: c => classes.add(c), remove: c => classes.delete(c) }, visible: () => classes.has('is-visible'), closest() { return this; } };
    }
    const row = node(), tilt = node(), facing = node(), posture = node();
    const elements = { 'visitor-phone-hold-row': row, 'visitor-tilt': tilt, 'visitor-facing': facing, 'visitor-posture': posture };
    const listen = (key, fn) => handlers.set(key, fn);
    const orientation = { type: 'portrait-primary', angle: 0, addEventListener: listen };
    const window = {
        addEventListener: listen, innerWidth: 390, innerHeight: 844,
        localStorage: { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) },
        DeviceOrientationEvent: { requestPermission() { assert.fail('Unexpected permission prompt'); } },
        dispatchEvent(e) { if (e.type === 'parzi:visitor-message') messages.push(e.detail); },
        setInterval() {}, clearTimeout: k => timers.delete(k),
        setTimeout(fn, ms) { timers.set(++id, { at: now + ms, fn }); return id; }
    };
    const document = { addEventListener: listen, getElementById: id => elements[id] };
    class Clock extends Date { constructor() { super(2026, 11, day, 12); } }
    vm.runInNewContext(source, {
        document, window, screen: { orientation }, navigator: { userAgent: mobile ? 'iPhone' : 'Macintosh' },
        fetch: () => new Promise(() => {}), performance: { now: () => now }, Date: Clock,
        CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } }
    });
    handlers.get('DOMContentLoaded')();
    function advance(ms) {
        const end = now + ms;
        for (const [key, timer] of timers) {
            if (timer.at <= end) { timers.delete(key); now = timer.at; timer.fn(); }
        }
        now = end;
    }
    const orient = (beta, gamma, extra = {}) => handlers.get('deviceorientation')({ beta, gamma, ...extra });
    const motion = (x, y, z) => handlers.get('devicemotion')({ accelerationIncludingGravity: { x, y, z } });
    return { row, tilt, facing, posture, handlers, advance, orient, motion, orientation, messages, document,
        hold(beta, gamma = 0) { orient(beta, gamma); advance(500); return posture.textContent; } };
}

test('phone angles settle into distinct lines, including both sides and inverted holds', () => {
    for (const [beta, gamma, line] of [
        [0, 0, 'a table for one.'], [50, 0, 'one more page?'], [90, 0, 'eye to eye.'],
        [105, 0, 'one more pillow?'], [145, 0, 'nice ceiling.'], [-178, 0, 'nice ceiling.'],
        [-90, 0, 'my feet are up here.'], [-34, 0, 'something down there?'],
        [10, -32, 'left wing down.'], [10, 32, 'right wing down.'],
        [0, -85, 'left ear on the pillow?'], [0, 85, 'right ear on the pillow?']
    ]) assert.equal(phone().hold(beta, gamma), line);
});

test('angles and compass stay live while the words ignore brief movement', () => {
    const p = phone();
    p.hold(90);
    p.orient(36.31, 40.75, { webkitCompassHeading: 45 });
    assert.equal(p.tilt.textContent, '36.3° / 40.8°');
    assert.equal(p.facing.textContent, 'NE 45°');
    p.advance(320);
    assert.equal(p.hold(88), 'eye to eye.');
    assert.equal(p.hold(50), 'one more page?');
    assert.equal(p.hold(90), 'you blinked.');
});

test('only a settled ceiling on another local day is remembered', () => {
    const values = new Map();
    const p = phone({ values });
    p.orient(170, 0);
    p.advance(200);
    p.hold(45);
    assert.equal(values.size, 0);
    assert.equal(p.hold(170), 'nice ceiling.');
    assert.equal(phone({ values }).hold(140), 'nice ceiling.');
    assert.equal(phone({ values, day: 2 }).hold(160), 'i know this ceiling.');
    assert.equal(phone({ values: null }).hold(160), 'nice ceiling.');
    p.advance(6500);
    assert.equal(p.messages[0].text, 'don’t drop me on your face.');
    p.hold(30);
    assert.equal(p.messages[0].stillRelevant(), false);
    p.hold(170);
    p.advance(6500);
    assert.equal(p.messages.length, 1);
});

test('a screen rotation reinterprets sideways angles, including landscape in either direction', () => {
    for (const sign of [-1, 1]) {
        const p = phone();
        p.hold(0, -89 * sign);
        p.orientation.angle = sign * 90;
        p.handlers.get('change')();
        p.advance(500);
        assert.equal(p.posture.textContent, 'eye to eye.');
    }
});

test('motion fills missing angles without overriding fresh orientation or inventing degrees', () => {
    const p = phone();
    p.orient(40, 0);
    p.motion(0, 0, -9.8);
    p.advance(500);
    assert.equal(p.posture.textContent, 'one more page?');
    p.motion(0, 0, -9.8);
    p.advance(500);
    assert.equal(p.posture.textContent, 'nice ceiling.');
    assert.equal(p.tilt.visible(), false);
    const q = phone();
    q.orient(25, null);
    q.motion(0, 9.8, 0);
    q.advance(500);
    assert.equal(q.posture.textContent, 'eye to eye.');
    assert.equal(q.tilt.textContent, '25.0°');
});

test('no permission prompt, invented sensor data or desktop phone row', () => {
    const p = phone();
    p.orient(null, null);
    p.motion(null, null, null);
    p.advance(1000);
    assert.equal(p.posture.textContent, 'portrait');
    assert.equal(p.tilt.visible(), false);
    p.orientation.type = 'landscape-primary';
    p.handlers.get('change')();
    assert.equal(p.posture.textContent, 'landscape');
    const desktop = phone({ mobile: false });
    assert.equal(desktop.row.visible(), false);
    assert.equal(desktop.handlers.has('deviceorientation'), false);
});
