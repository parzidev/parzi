import { createSnow } from './snow-physics.js?v=20261227-press3';
import { drawSnowbank, drawSnowballs, drawThaw } from './snow-illustration.js?v=20261227-press3';
import { createCoupleObserver } from './snow-couple.js?v=20261224-four';

// The bank stays in the ferry scene. The balls can rise into the page above it.
export function attachSnow(host, motion, redraw) {
    const world = createSnow(host.clientWidth);
    const layer = document.createElement('canvas');
    layer.className = 'snow-balls';
    layer.setAttribute('aria-hidden', 'true');
    layer.width = layer.height = 0;
    const ballsCtx = layer.getContext('2d');
    const ledge = document.createElement('button');
    ledge.type = 'button';
    ledge.className = 'snow-ledge';
    ledge.setAttribute('aria-label', 'Roll snow and stack a snowman');
    ledge.setAttribute('aria-description', 'Use the arrow keys to move and Space to pick up or drop snow.');
    host.classList.add('with-snow');
    host.append(layer, ledge);
    let pointer = null, held = null, lastMove = 0, lastTime = null;
    let growth = motion.matches ? 1 : 0, layerHeight = 0;

    const couple = createCoupleObserver(world, host, detail => {
        window.dispatchEvent(new CustomEvent('parzi:visitor-message', { detail }));
    });

    const melting = new Set();
    function depositMelt(scene, fraction) {
        const x = scene.stack[0].x * world.width / scene.width;
        const added = fraction - scene.deposited;
        if (added <= 0) return;
        for (const ball of scene.stack) world.deposit(x, ball.r, added);
        scene.deposited = fraction;
    }
    function finishMelt(scene) {
        if (!melting.delete(scene)) return;
        depositMelt(scene, 1);
        clearTimeout(scene.timer);
        window.dispatchEvent(new CustomEvent('parzi:visitor-message', { detail: {
            text: "she asked him to stay until spring. he did. she couldn't.",
            priority: 5,
            stillRelevant: () => layer.isConnected && !document.hidden
        } }));
    }
    world.onParting = (stack, lostX) => {
        const scene = { stack, lostX, width: world.width, age: 0, deposited: 0 };
        melting.add(scene);
        if (motion.matches) scene.timer = setTimeout(() => {
            finishMelt(scene);
            redraw();
        }, 6500);
    };

    // Only the head that's actually drawn can lose its nose.
    const carrots = new Map();
    const preview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) && location.hash === '#kar';
    let nextVisit = 0, visitTimer = 0, visiting = null;
    function locateCarrot(head) {
        const nose = carrots.get(head);
        if (!nose || held !== null || document.hidden || !layer.isConnected || head.carrotTaken) return null;
        const rect = host.getBoundingClientRect();
        const x = rect.left + nose.x, y = rect.bottom + nose.y;
        if (x < 0 || x >= window.innerWidth || y < 0 || y >= window.innerHeight) return null;
        return { x, y, size: nose.size };
    }
    function scheduleVisit() {
        if (!carrots.size || visiting || visitTimer) return;
        const due = Math.min(...Array.from(carrots.keys(), head => head.carrotReady));
        visitTimer = setTimeout(offerCarrot, Math.max(0, Math.max(nextVisit, due) - Date.now()));
    }
    function offerCarrot() {
        visitTimer = 0;
        const now = Date.now();
        const head = Array.from(carrots.keys()).find(ball => ball.carrotReady <= now && locateCarrot(ball));
        nextVisit = now + 4000;
        if (!head) { scheduleVisit(); return; }
        visiting = head;
        const locate = () => visiting === head ? locateCarrot(head) : null;
        window.dispatchEvent(new CustomEvent('parzi:snow-carrot', { detail: {
            locate,
            take() {
                const point = locate();
                if (!point) return null;
                head.carrotTaken = true;
                nextVisit = Date.now() + (preview ? 15000 : 90000);
                redraw();
                return point;
            },
            done() {
                if (visiting !== head) return;
                visiting = null;
                scheduleVisit();
            }
        } }));
    }

    function measure() {
        world.ceiling = Math.max(host.clientHeight, host.getBoundingClientRect().bottom + window.scrollY);
    }
    const sizing = new ResizeObserver(measure);
    sizing.observe(host);
    sizing.observe(document.body);
    measure();

    function point(event) {
        const rect = host.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: rect.bottom - event.clientY };
    }

    function finish(cancelled) {
        if (held == null) return;
        const id = held;
        held = null;
        if (cancelled) world.cancel();
        else world.up();
        if (id !== 'keyboard' && ledge.hasPointerCapture(id)) ledge.releasePointerCapture(id);
        ledge.classList.remove('grabbing');
        if (motion.matches) {
            // Resolve a drop immediately when the ambient animation is paused.
            for (let i = 0; i < 20; i++) world.step(.1);
        }
        redraw();
        couple.notice();
    }
    ledge.onpointerdown = event => {
        if (event.button !== 0 || held != null) return;
        measure();
        pointer = point(event);
        if (!world.down(pointer.x, pointer.y)) return;
        couple.stop();
        held = event.pointerId;
        lastMove = event.timeStamp;
        ledge.setPointerCapture(held);
        ledge.classList.add('grabbing');
        redraw();
    };
    function move(next, timeStamp) {
        pointer = next;
        if (held !== null) {
            world.move(pointer.x, pointer.y, (timeStamp - lastMove) / 1000);
            if (world.active) growth = 1;
            lastMove = timeStamp;
            if (motion.matches) redraw();
        }
    }
    function track(event) {
        if (held === null || held === event.pointerId) move(point(event), event.timeStamp);
    }
    const card = host.parentElement;
    card.addEventListener('pointermove', track);
    ledge.onpointerup = event => {
        if (event.pointerId !== held) return;
        // Pausing before release means a drop, even when animation frames are paused.
        if (event.timeStamp - lastMove > 140 && world.active) world.move(pointer.x, pointer.y);
        finish(false);
    };
    ledge.onpointercancel = ledge.onlostpointercapture = event => {
        if (event.pointerId === held) finish(true);
    };
    // Keyboard movement uses the same rolling and lifting gestures as a drag.
    let cursor = null;
    function placeCursor() {
        cursor ??= { x: Math.round(world.width * .38), y: 8 };
        ledge.style.setProperty('--snow-x', cursor.x + 'px');
        ledge.style.setProperty('--snow-y', cursor.y + 'px');
    }
    ledge.onfocus = placeCursor;
    ledge.onblur = () => { if (held === 'keyboard') finish(true); };
    ledge.onkeydown = event => {
        if (held !== null && held !== 'keyboard') return;
        const step = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowDown: [0, -6], ArrowUp: [0, 6] }[event.key];
        if (!step) return;
        event.preventDefault();
        cursor.x = Math.max(0, Math.min(world.width, cursor.x + step[0]));
        cursor.y = Math.max(4, Math.min(world.ceiling, cursor.y + step[1]));
        placeCursor();
        move(cursor, event.timeStamp);
    };
    ledge.onclick = event => {
        if (event.detail || event.pointerType) return;
        placeCursor();
        if (held === 'keyboard') {
            world.move(cursor.x, cursor.y);
            finish(false);
        }
        else if (held === null && world.down(cursor.x, cursor.y)) {
            couple.stop();
            held = 'keyboard';
            lastMove = event.timeStamp;
        }
    };

    function paintBalls(width, time, dark, wind) {
        carrots.clear();
        if (!world.balls.length && !melting.size) {
            if (layerHeight) {
                layer.width = layer.height = layerHeight = 0;
                layer.style.height = '0px';
            }
            return;
        }
        // Grow in steps so throwing a ball doesn't reallocate the canvas every frame.
        let top = Math.max(0, ...world.balls.map(ball => ball.y + ball.r * 1.28)) + 3;
        for (const { stack } of melting) {
            const head = stack[stack.length - 1];
            top = Math.max(top, head.y + head.r * 1.28 + 3);
        }
        const ratio = Math.min(devicePixelRatio || 1, 2);
        const height = Math.ceil(top / 64) * 64;
        const pixels = Math.round(width * ratio);
        if (layer.width !== pixels || layerHeight < top || layerHeight > height + 128) {
            layer.width = pixels;
            layer.height = Math.ceil(height * ratio);
            layerHeight = height;
            layer.style.height = height + 'px';
        }
        ballsCtx.setTransform(1, 0, 0, 1, 0, 0);
        ballsCtx.clearRect(0, 0, layer.width, layer.height);
        ballsCtx.setTransform(layer.width / width, 0, 0, layer.height / layerHeight, 0, layer.height);
        for (const scene of melting) {
            const x = scene.stack[0].x * width / scene.width;
            drawThaw(ballsCtx, scene, x, world.heights[Math.round(x)] ?? 0,
                { dark, time, wind, reduced: motion.matches });
        }
        drawSnowballs(ballsCtx, world.balls, { dark, time, wind, pointer, reduced: motion.matches, carrots, active: world.active });
        for (const head of carrots.keys()) {
            head.carrotReady ??= Date.now() + (preview ? 15000 : 120000 + Math.random() * 45000);
        }
        scheduleVisit();
    }

    function paint(ctx, width, height, time, dark, wind = 0) {
        if (world.width !== width) world.resize(width);
        const dt = Math.min(.1, Math.max(0, time - (lastTime ?? time)));
        lastTime = time;
        if (dt) world.step(dt);
        for (const scene of melting) {
            scene.age += dt;
            const t = Math.max(0, Math.min(1, (scene.age - 1.2) / 5.3));
            depositMelt(scene, t * t * (3 - 2 * t));
            if (scene.age >= 6.5) finishMelt(scene);
        }
        growth = motion.matches ? 1 : Math.min(1, growth + dt / 2.5);
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.translate(0, height);
        if (growth < 1) ctx.scale(1, .18 + .82 * growth);
        drawSnowbank(ctx, world, dark);
        ctx.restore();
        paintBalls(width, time, dark, wind);

        while (ledge.childElementCount > world.balls.length) ledge.lastChild.remove();
        world.balls.forEach(({ x, y, r }, i) => {
            const target = ledge.children[i] || ledge.appendChild(document.createElement('span'));
            const size = Math.round(r + 9) * 2 + 'px';
            if (target.style.width !== size) target.style.width = target.style.height = size;
            const pos = 'translate(' + Math.round(x) + 'px,' + -Math.round(y) + 'px) translate(-50%,-50%)';
            if (target.style.transform !== pos) target.style.transform = pos;
        });
    }

    return {
        layer,
        paint,
        remove() {
            couple.stop();
            for (const scene of melting) clearTimeout(scene.timer);
            melting.clear();
            clearTimeout(visitTimer);
            carrots.clear();
            visiting = null;
            sizing.disconnect();
            host.classList.remove('with-snow');
            card.removeEventListener('pointermove', track);
            layer.remove();
            ledge.remove();
        }
    };
}
