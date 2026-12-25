import { layoutShore, assignWindows, blinkLine } from './shore-layout.js?v=20261225-two';
import { drawLandmark, drawBridge } from './shore-landmarks.js?v=20261225-two';

// Every lit window on the far bank is somebody who has the page open right now.
export function attachShore(host, motion, redraw) {
    const presence = window.parziPresence;
    const lamps = new Map();
    const backdrop = document.createElement('canvas');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shore-window';
    button.setAttribute('aria-label', 'Hold to blink your window light');
    host.append(button);
    let layout = null, seats = new Map(), drawnKey = '', seatKey = '', lastTime = null;
    let ownerOnline = false, iAmParzi = false, lastBlink = -Infinity, introduced = false, inView = false;

    const lamp = id => {
        if (!lamps.has(id)) lamps.set(id, { level: 0, lit: false, held: false, since: 0, until: 0, country: '' });
        return lamps.get(id);
    };
    const wake = () => { if (motion.matches) redraw(); };
    function press(entry, held) {
        if (held === entry.held) return;
        entry.held = held;
        if (held) entry.since = performance.now();
        // A quick tap still gets one whole flash.
        else entry.until = Math.max(performance.now(), entry.since + 420);
        wake();
        if (!held && motion.matches) setTimeout(redraw, 440);
    }
    function flash(id) {
        const entry = lamp(id);
        press(entry, true);
        setTimeout(() => press(entry, false), 1900);
    }
    const say = (text, priority, stillRelevant) => window.dispatchEvent(new CustomEvent('parzi:visitor-message', {
        detail: { text, priority, stillRelevant: () => button.isConnected && (!stillRelevant || stillRelevant()) }
    }));

    const mine = () => iAmParzi ? 'parzi' : 'you';
    function household() {
        lamp('you').lit = !iAmParzi;
        lamp('parzi').lit = iAmParzi || ownerOnline || window.parziAsleep === false;
        wake();
    }
    function introduce() {
        if (introduced || !inView || document.hidden) return;
        introduced = true;
        if (!iAmParzi) say("that one's you.", 4);
        if (window.parziAsleep === true && !ownerOnline && !iAmParzi) say("his light's off. keep it down.", 3, () => window.parziAsleep === true);
        else if (window.parziAsleep === false && !iAmParzi) say("his light's on. he's up.", 3, () => window.parziAsleep === false);
    }
    // The window answers when the crow points at it.
    const pointed = event => {
        if (event.detail?.text === "that one's you.") flash('you');
        if (event.detail?.text === "his light's on. he's up.") flash('parzi');
    };
    const slept = () => household();

    function receive(message) {
        const { type, id, owner } = message;
        if (type === 'self') { iAmParzi = true; household(); seatKey = ''; wake(); return; }
        if (type === 'reset') {
            for (const key of lamps.keys()) if (key !== 'you' && key !== 'parzi') lamps.delete(key);
            ownerOnline = iAmParzi = false;
            press(lamp('parzi'), false);
            seatKey = '';
            household();
            return;
        }
        const key = owner ? 'parzi' : id;
        if (type === 'light') {
            if (owner) { ownerOnline = true; household(); return; }
            Object.assign(lamp(key), { lit: true, country: message.country });
            seatKey = '';
            wake();
        } else if (type === 'dark') {
            if (owner) { ownerOnline = false; press(lamp(key), false); household(); return; }
            const entry = lamps.get(key);
            if (entry) { entry.lit = false; press(entry, false); wake(); }
        } else if (type === 'glow') {
            const entry = lamp(key);
            press(entry, message.on);
            if (message.on && inView) {
                say(blinkLine(entry.country, performance.now() - lastBlink < 20000, owner), 5);
            }
        }
    }

    let holding = false;
    function hold(on) {
        if (holding === on) return;
        holding = on;
        press(lamp(mine()), on);
        if (on) lastBlink = performance.now();
        presence?.glow(on);
    }
    const release = () => hold(false);
    button.onpointerdown = event => {
        if (event.button !== 0) return;
        button.setPointerCapture(event.pointerId);
        hold(true);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = button.onblur = release;
    button.oncontextmenu = event => event.preventDefault();
    button.onkeydown = event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); hold(true); } };
    button.onkeyup = release;
    window.addEventListener('blur', release);
    window.addEventListener('parzi:crow-spoke', pointed);
    window.addEventListener('parzi:sleep', slept);
    let introTimer = 0;
    const visibility = new IntersectionObserver(([entry]) => {
        inView = entry.intersectionRatio > .6;
        clearTimeout(introTimer);
        // Give the sleep reading a moment to arrive.
        if (inView) introTimer = setTimeout(introduce, 2500);
    }, { threshold: [0, .61] });
    visibility.observe(host);

    function drawBackdrop(scene, foot, ratio) {
        const { width, height, ink, paper, light, snow } = scene;
        backdrop.width = Math.round(width * ratio);
        backdrop.height = Math.round(height * ratio);
        const c = backdrop.getContext('2d');
        c.setTransform(ratio, 0, 0, ratio, 0, foot * ratio);
        c.lineJoin = c.lineCap = 'round';
        const trace = points => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, -y) : c.moveTo(x, -y)); };
        const stroke = (alpha, weight) => { c.globalAlpha = alpha; c.lineWidth = weight; c.strokeStyle = ink; c.stroke(); };
        const fill = (color, alpha = 1) => { c.globalAlpha = alpha; c.fillStyle = color; c.fill(); };
        const strength = light ? 1.2 : 1;

        const ridge = [];
        for (let x = 0; x <= width; x += 5) ridge.push([x, layout.hill(x)]);
        trace([[0, 0], ...ridge, [width, 0]]); fill(paper); fill(ink, .05);

        const tree = ({ x, y, h, round }) => {
            c.beginPath();
            if (round) {
                c.ellipse(x, -y - h * .72, h * .42, h * .3, 0, 0, Math.PI * 2);
                fill(paper); fill(ink, .12); stroke(.34 * strength, .5);
                trace([[x, y], [x, y + h * .45]]); stroke(.34 * strength, .5);
            } else {
                c.moveTo(x, -y - h);
                c.quadraticCurveTo(x + h * .17, -y - h * .35, x + 1.2, -y);
                c.lineTo(x - 1.2, -y);
                c.quadraticCurveTo(x - h * .17, -y - h * .35, x, -y - h);
                fill(paper); fill(ink, .3); stroke(.42 * strength, .5);
            }
        };
        const build = b => {
            const alpha = [.66, .4][b.tier] * strength;
            const { x, y, w, h, roof } = b;
            c.beginPath(); c.rect(x, -y - h, w, h); fill(paper); stroke(alpha, .6);
            const eave = b.tier ? 1 : 1.8, slope = Math.min(w * .28, 5);
            trace([[x - eave, y + h], [x + slope, y + h + roof], [x + w - slope, y + h + roof], [x + w + eave, y + h]]);
            c.closePath(); fill(paper);
            if (snow) fill(light ? '#ffffff' : ink, light ? 1 : .72); else fill(ink, .16);
            stroke(alpha, .6);
            if (!b.tier) {
                for (let yy = 2.5; yy < h - 1; yy += 2.6) { trace([[x + 1, yy], [x + w - 1, yy]]); stroke(.1 * strength, .4); }
                if (b.bay) {
                    c.beginPath(); c.rect(x + w * .3, -h * .96, w * .4, h * .5); fill(paper); stroke(alpha, .55);
                    trace([[x + w * .34, h * .46], [x + w * .38, h * .34]]); stroke(alpha * .8, .5);
                    trace([[x + w * .66, h * .46], [x + w * .62, h * .34]]); stroke(alpha * .8, .5);
                }
            }
            for (const p of b.windows) {
                const s = b.tier ? .75 : 1;
                c.beginPath(); c.rect(p.x - 1.2 * s, -p.y - 1.7 * s, 2.4 * s, 3.4 * s);
                fill(ink, b.tier ? .2 : .26);
            }
        };
        const pen = { ink, paper, light, snow };
        if (layout.bridge) drawBridge(c, layout.bridge, ink, light);
        layout.trees.filter(p => p.y > 0).forEach(tree);
        layout.houses.filter(b => b.tier).forEach(build);
        layout.marks.filter(m => m.name !== 'kizkulesi').forEach(m => drawLandmark(c, m, pen));
        layout.trees.filter(p => p.y === 0).forEach(tree);
        layout.houses.filter(b => !b.tier).forEach(build);
        trace([[0, 0], [width, 0]]); stroke(.5 * strength, .7);
        for (let x = 6; x < width; x += 9) { trace([[x, 0], [x, -2]]); stroke(.24 * strength, .5); }
        layout.marks.filter(m => m.name === 'kizkulesi').forEach(m => drawLandmark(c, m, pen));
        // The bank dissolves into the page at both ends.
        c.globalCompositeOperation = 'destination-in';
        c.globalAlpha = 1;
        const edge = c.createLinearGradient(0, 0, width, 0), margin = Math.min(.05, 30 / width);
        edge.addColorStop(0, '#0000'); edge.addColorStop(margin, '#000');
        edge.addColorStop(1 - margin, '#000'); edge.addColorStop(1, '#0000');
        c.fillStyle = edge;
        c.fillRect(0, -foot, width, height);
    }

    function brightness(entry, now) {
        if (!entry.lit && !entry.held) return 0;
        const active = entry.held || now < entry.until;
        if (!active) return .55;
        if (motion.matches) return 1;
        return .56 + .44 * Math.cos((now - entry.since) / 1000 * Math.PI * 2 * .9);
    }

    function paint(ctx, scene) {
        const { width, height, water, t, night, fog, light, ink, paper, snow, mobile, textRight, boatX, halfBoat } = scene;
        const foot = water - 7;
        const ratio = Math.min(devicePixelRatio || 1, 2);
        const left = mobile ? 6 : Math.max(24, textRight + 14), margin = halfBoat + (mobile ? 12 : 22);
        const clear = [[left, boatX - margin], [boatX + margin, width - (mobile ? 6 : 26)]].filter(([a, b]) => b - a > 30)
            .map(pair => pair.map(Math.round));
        const key = [width, height, Math.round(foot), ink, paper, snow, light, ratio, clear].join();
        if (key !== drawnKey) {
            layout = layoutShore(width, clear);
            drawBackdrop(scene, foot, ratio);
            drawnKey = key; seatKey = '';
        }
        const seating = String(lamps.size);
        if (seating !== seatKey) {
            seats = assignWindows(layout, clear, [...lamps.keys()].filter(id => id !== 'you' && id !== 'parzi'));
            seatKey = seating;
        }
        const own = seats.get(mine());
        button.hidden = !own;
        if (own) {
            button.style.left = `${Math.max(0, Math.min(width - 48, own.x - 24))}px`;
            button.style.top = `${foot - own.y - 26}px`;
        }
        ctx.save();
        ctx.globalAlpha = fog ? .5 : night ? .92 : .85;
        ctx.drawImage(backdrop, 0, 0, width, height);
        ctx.lineCap = 'round';
        const now = performance.now();
        const dt = lastTime === null ? 1 : Math.min(.2, (now - lastTime) / 1000);
        lastTime = now;
        // A dark page wants lamps at any hour. Only the light page keeps daytime mirrors.
        const lamplight = night || !light;
        for (const [id, entry] of lamps) {
            const target = brightness(entry, now);
            entry.level = motion.matches ? target : entry.level + (target - entry.level) * (1 - Math.exp(-dt * 11));
            if (entry.level < .01) {
                if (!entry.lit && id !== 'you' && id !== 'parzi') { lamps.delete(id); }
                continue;
            }
            const p = seats.get(id);
            if (!p) continue;
            const x = p.x, y = foot - p.y, level = entry.level;
            const rgb = id === 'parzi' ? (light ? '204,88,48' : '226,139,96') : light ? '205,132,20' : '224,176,98';
            const radius = (lamplight ? 7 + 15 * level : 5 + 10 * level) * (fog ? 1.7 : 1);
            const halo = ctx.createRadialGradient(x, y, .5, x, y, radius);
            halo.addColorStop(0, `rgba(${rgb},${(fog ? .34 : .5) * level})`);
            halo.addColorStop(1, `rgba(${rgb},0)`);
            ctx.globalAlpha = 1;
            ctx.fillStyle = halo;
            ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
            const size = p.tower ? 1.3 : p.tier ? .85 : 1.05;
            ctx.globalAlpha = Math.min(1, (light ? .5 : .35) + level * .8);
            ctx.fillStyle = `rgb(${rgb})`;
            ctx.fillRect(x - 1.4 * size, y - 1.9 * size, 2.8 * size, 3.8 * size);
            ctx.strokeStyle = `rgb(${rgb})`;
            if (lamplight) {
                // The light comes down to the water in broken strokes.
                const strokes = 9;
                for (let i = 0; i < strokes; i++) {
                    const py = foot + (p.tower && id === 'you' ? 7 : 3) + i * (height - foot - 5) / strokes;
                    const px = x + Math.sin(t * .9 + i * 1.7 + x) * (.8 + i * .28);
                    const span = (1.6 + i * .42) * (.6 + level * .7);
                    ctx.globalAlpha = level * .62 * (1 - i / (strokes + 1)) * (fog ? .4 : 1);
                    ctx.lineWidth = .9;
                    ctx.beginPath(); ctx.moveTo(px - span, py); ctx.lineTo(px + span, py); ctx.stroke();
                }
            } else if (level > .6) {
                // By day it is a hand mirror catching the sun.
                const ray = 9 * (level - .5) * 2;
                ctx.globalAlpha = level;
                ctx.lineWidth = .7;
                ctx.beginPath();
                ctx.moveTo(x - ray, y); ctx.lineTo(x + ray, y);
                ctx.moveTo(x, y - ray); ctx.lineTo(x, y + ray);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    household();
    presence?.join(receive);
    return {
        paint,
        hide() { button.hidden = true; release(); },
        remove() {
            release();
            presence?.leave();
            clearTimeout(introTimer);
            visibility.disconnect();
            window.removeEventListener('blur', release);
            window.removeEventListener('parzi:crow-spoke', pointed);
            window.removeEventListener('parzi:sleep', slept);
            button.remove();
        }
    };
}
