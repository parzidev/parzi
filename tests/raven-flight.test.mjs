import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const context = vm.createContext({ window: {}, Date });
vm.runInContext(readFileSync(new URL('../js/raven-flight.js', import.meta.url), 'utf8'), context);
const { advance } = context.window.RavenFlight;
const state = (extra = {}) => ({ x: 0, y: 0, targetX: 500, targetY: 180, motion: 'approach', motionAt: Date.now(), ...extra });
test('approach captures within the existing 3px threshold without crossing the contact', () => {
    for (const elapsed of [16, 100, 2500, 10000]) {
        const bird = state();
        for (let time = 0; time < 16000 && Math.hypot(bird.x - 500, bird.y - 180) >= 3; time += elapsed) {
            advance(bird, elapsed);
            assert.ok(Number.isFinite(bird.vx) && Number.isFinite(bird.vy));
            assert.ok(bird.x <= 500.001 && bird.y <= 180.001);
            assert.ok(Math.abs(bird.bank) <= 13);
        }
        assert.ok(Math.hypot(bird.x - 500, bird.y - 180) < 3, String(elapsed));
        assert.ok(Math.hypot(bird.vx, bird.vy) < 12);
    }
});
test('reversing target preserves momentum then turns and captures', () => {
    const bird = state({ vx: 150, vy: -40, targetX: -200, targetY: 100 });
    advance(bird, 16);
    assert.ok(bird.vx > 0);
    assert.ok(Math.abs(bird.bank) <= 38 * 0.016 + 1e-8);
    for (let i = 0; i < 150; i++) advance(bird, 100);
    assert.ok(Math.hypot(bird.x + 200, bird.y - 100) < 3);
});
test('takeoff pushes upward once; reduced motion and contact have no bank', () => {
    const bird = state({ motion: 'takeoff' });
    advance(bird, 16);
    assert.ok(bird.vy < -75);
    const before = bird.vy;
    advance(bird, 1);
    assert.ok(Math.abs(bird.vy - before) < 1);
    advance(bird, 100, { reducedMotion: true });
    assert.equal(bird.bank, 0);
    bird.motion = 'perched';
    const { x, y } = bird;
    advance(bird, 1000);
    assert.equal(bird.x, x); assert.equal(bird.y, y);
    assert.equal(bird.vx, 0); assert.equal(bird.vy, 0);
});
test('missing velocity and long suspended frames stay finite', () => {
    const bird = state({ vx: NaN, vy: Infinity, bank: NaN });
    advance(bird, 600000);
    for (const key of ['x', 'y', 'vx', 'vy', 'bank']) assert.ok(Number.isFinite(bird[key]));
    assert.ok(Math.hypot(bird.x - 500, bird.y - 180) < 3);
});
