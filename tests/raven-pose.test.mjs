import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const context = vm.createContext({ window: {}, Date });
vm.runInContext(readFileSync(new URL('../js/raven-renderer.js', import.meta.url), 'utf8'), context);
const Renderer = context.window.RavenRenderer;
const data = readFileSync(new URL('../images/raven-b.glb', import.meta.url));
const jsonLength = data.readUInt32LE(12);
const model = JSON.parse(data.subarray(20, 20 + jsonLength).toString());
const binaryOffset = 20 + jsonLength + 8;
const positions = model.meshes.map(mesh => mesh.primitives.map(primitive => {
    const accessor = model.accessors[primitive.attributes.POSITION];
    const view = model.bufferViews[accessor.bufferView];
    const values = [];
    for (let i = 0; i < accessor.count; i++) {
        const offset = binaryOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0) + i * (view.byteStride || 12);
        values.push([data.readFloatLE(offset), data.readFloatLE(offset + 4), data.readFloatLE(offset + 8)]);
    }
    return values;
}));
function recorder() {
    const renderer = Object.create(Renderer.prototype);
    let projection, matrix, mesh;
    const frames = [];
    renderer.canvas = { clientWidth: 72, clientHeight: 72, width: 72, height: 72 };
    renderer.loaded = true;
    renderer.model = model;
    renderer.locations = { projection: 'projection', model: 'model', base: 'base', position: -1, normal: -1, color: -1 };
    renderer.meshes = model.meshes.map((item, id) => item.primitives.map((primitive, part) => ({
        base: [id, part], attributes: { position: { count: positions[id][part].length } },
    })));
    renderer.gl = {
        viewport() {}, clearColor() {}, clear() {}, enable() {}, disable() {}, useProgram() {},
        uniformMatrix4fv(location, transpose, value) { if (location === 'projection') projection = value; else matrix = value; },
        uniform4fv(location, value) { mesh = value; },
        drawArrays() { frames.push({ projection, matrix, mesh }); },
    };
    return { renderer, draw(input) { frames.length = 0; renderer.draw(input); return frames.slice(); } };
}
const point = (matrix, p) => [0, 1, 2].map(row => matrix[12 + row] + p.reduce((sum, value, col) => sum + matrix[col * 4 + row] * value, 0));

test('real wing geometry stays within the 72px canvas through strokes, glide and transitions', () => {
    for (const direction of ['left', 'right', 'turning']) {
        const renderer = recorder();
        for (const motion of ['takeoff', 'flight', 'approach', 'landing', 'perched']) {
            const duration = motion === 'flight' ? 5100 : motion === 'landing' ? 340 : 280;
            for (let age = 0; age <= duration; age += 17) {
                const frames = renderer.draw({ motion, direction, time: 20000 + age, motionAt: 20000,
                    vx: 80, bank: direction === 'left' ? -13 : 13,
                    turn: direction === 'turning' ? { goal: 0.5, from: 0.5, velocity: 0, startedAt: 20000 + age } : undefined,
                    distanceToPerch: motion === 'approach' ? 3 + (1 - age / duration) * 90 : undefined });
                for (const { matrix, projection, mesh: [id, part] } of frames) {
                    for (const vertex of positions[id][part]) {
                        const projected = point(projection, point(matrix, vertex));
                        assert.ok(projected.every(Number.isFinite));
                        assert.ok(Math.abs(projected[0]) <= 1 && Math.abs(projected[1]) <= 1,
                            `${direction} ${motion} ${age} ${model.nodes.find(node => node.mesh === id).name}: ${projected}`);
                    }
                }
            }
        }
    }
});

test('approach contact and touchdown start have identical geometry', () => {
    const renderer = recorder();
    const approach = renderer.draw({ motion: 'approach', time: 20000, distanceToPerch: 3, vx: 4 });
    const landing = renderer.draw({ motion: 'landing', time: 20000, motionAt: 20000 });
    assert.deepEqual(landing, approach);
});

test('talons stay anchored while perched and while the body absorbs touchdown', () => {
    const renderer = recorder();
    const feet = frames => frames.filter(frame => [6, 7].includes(frame.mesh[0]));
    const idle = feet(renderer.draw({ motion: 'perched', time: 20000, motionAt: 10000 }));
    assert.deepEqual(feet(renderer.draw({ motion: 'perched', time: 23700, motionAt: 10000 })), idle);
    const contact = Renderer.samplePose({ motion: 'landing', time: 20170, motionAt: 20000 });
    assert.equal(contact.tuck, 0);
    assert.equal(contact.lift, 0);
    assert.ok(Math.abs(contact.pitch) < 1e-12);
    assert.ok(contact.compression > 0.04);
});

test('party nods and opens wings on the rebound without moving the talons', () => {
    const renderer = recorder();
    const input = { motion: 'perched', time: 2200, motionAt: 0 };
    const dip = Renderer.samplePose({ ...input, danceBeat: 0 });
    const rebound = Renderer.samplePose({ ...input, danceBeat: 0.5 });
    assert.ok(dip.head < rebound.head && dip.compression > rebound.compression && dip.wing < rebound.wing);
    const feet = beat => renderer.draw({ ...input, danceBeat: beat }).filter(frame => [6, 7].includes(frame.mesh[0]));
    assert.deepEqual(feet(0), feet(0.5));
    for (const override of [{ reducedMotion: true }, { motion: 'landing' }, { gesture: { kind: 'sleep', at: 0 } }]) {
        assert.deepEqual(Renderer.samplePose({ ...input, ...override, danceBeat: 1 }), Renderer.samplePose({ ...input, ...override }));
    }
});

test('reduced motion freezes autonomous pose and suppresses explicit gestures', () => {
    for (const motion of ['perched', 'flight', 'approach', 'landing', 'takeoff']) {
        const input = { motion, reducedMotion: true, motionAt: 0, gesture: { kind: 'tap-window', at: 0 } };
        assert.deepEqual(Renderer.samplePose({ ...input, time: 100 }), Renderer.samplePose({ ...input, time: 15000 }));
    }
});

test('flight holds a glide and explicit tower attention overrides idle gaze', () => {
    const pose = time => Renderer.samplePose({ motion: 'flight', time, flightAt: 0 });
    assert.equal(pose(2800).wing, pose(3500).wing);
    assert.ok(Math.abs(pose(100).wing - pose(350).wing) > 0.5);
    const plain = Renderer.samplePose({ time: 5500 });
    const watch = Renderer.samplePose({ time: 5500, gesture: { kind: 'watch-window', at: 5000 } });
    assert.ok(plain.headYaw > 0);
    assert.equal(watch.headYaw, 0.32);
    assert.equal(watch.head, 0);
});

test('grooming turns toward the visible shoulder and brushes the actual folded wing with anchored talons', () => {
    for (const direction of ['right', 'left']) {
        const renderer = recorder();
        const motionAt = 20000;
        const input = { direction, motion: 'perched', motionAt };
        const rest = renderer.draw({ ...input, time: motionAt });
        const feet = frames => frames.filter(frame => [6, 7].includes(frame.mesh[0]));
        for (let age = 0; age <= 3600; age += 30) {
            const frames = renderer.draw({ ...input, time: motionAt + age });
            assert.deepEqual(feet(frames), feet(rest));
            for (const { matrix, projection, mesh: [id, part] } of frames) {
                for (const vertex of positions[id][part]) {
                    const p = point(projection, point(matrix, vertex));
                    assert.ok(Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1, `groom ${direction} ${age}: ${p}`);
                }
            }
        }
        const brush = renderer.draw({ ...input, time: motionAt + 2150 });
        const beakMatrix = brush.find(frame => frame.mesh[0] === 1 && frame.mesh[1] === 2).matrix;
        const tip = point(beakMatrix, [0.395, 0.015, 0]);
        const wingID = direction === 'right' ? 2 : 3;
        const wingVertices = brush.filter(frame => frame.mesh[0] === wingID)
            .flatMap(frame => positions[wingID][frame.mesh[1]].map(vertex => point(frame.matrix, vertex)));
        const distance = Math.min(...wingVertices.map(vertex => Math.hypot(...vertex.map((value, i) => value - tip[i]))));
        assert.ok(distance < 0.12, `beak/near wing distance ${direction}: ${distance}`);
        assert.notDeepEqual(brush.find(frame => frame.mesh[0] === wingID).matrix,
            rest.find(frame => frame.mesh[0] === wingID).matrix);
    }
});

test('grooming is selected once per perch and yields smoothly to an explicit gesture', () => {
    const input = { motion: 'perched', motionAt: 20000, time: 22150 };
    const active = Renderer.samplePose(input);
    assert.equal(active.groomWing, 1);
    assert.equal(Renderer.samplePose({ ...input, motionAt: 21000, time: 23150 }).groomWing, 0);
    assert.equal(Renderer.samplePose({ ...input, time: 23500 }).groomWing, 0);
    const gesture = { kind: 'watch-window', at: 22000 };
    assert.ok(Renderer.samplePose({ ...input, time: 22080, gesture }).groomWing > 0);
    assert.equal(Renderer.samplePose({ ...input, time: 22350, gesture }).groomWing, 0);
    assert.equal(Renderer.samplePose({ ...input, time: 22350, gesture }).headYaw, 0.32);
    assert.equal(Renderer.samplePose({ ...input, reducedMotion: true }).groomWing, 0);
});

test('sleep settles and pick reaches its deepest dip at 300ms', () => {
    const sample = (kind, time, reducedMotion = false) => Renderer.samplePose({ motion: 'perched', motionAt: 10000, time, gesture: { kind, at: 10000 }, reducedMotion });
    assert.equal(sample('sleep', 11200).headYaw, sample('sleep', 15000).headYaw);
    assert.equal(sample('sleep', 10000, true).headYaw, sample('sleep', 15000, true).headYaw);
    assert.ok(sample('pick', 10300).head < sample('pick', 10100).head);
    assert.ok(sample('pick', 10300).head < sample('pick', 10500).head);
});
test('beak point follows the projected head geometry', () => {
    for (const direction of ['left', 'right']) {
        const r = recorder();
        const frames = r.draw({ direction, motion: 'perched', time: 10300, motionAt: 10000, gesture: { kind: 'pick', at: 10000 } });
        const frame = frames.find(f => f.mesh[0] === 1 && f.mesh[1] === 2);
        const projected = point(frame.projection, point(frame.matrix, [0.395, 0.015, 0]));
        assert.ok(Math.abs(r.renderer.beakPoint.x - (projected[0] + 1) * 36) < 0.001);
        assert.ok(Math.abs(r.renderer.beakPoint.y - (1 - projected[1]) * 36) < 0.001);
    }
});
