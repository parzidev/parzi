(() => {
    const canvas = document.querySelector('.party-rig');
    const root = document.documentElement;
    const screen = matchMedia('screen and (forced-colors: none) and (prefers-reduced-motion: no-preference)');
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!ctx) return;

    const tau = Math.PI * 2;
    const { cos, sin, pow, min } = Math;
    const wave = phase => .5 + .5 * cos(phase * tau);
    const hue = (h, light = 50) => 'hsl(' + h + ' 100% ' + light + '%)';
    let width, height, unit, reach, frame = 0, last = 0, start = 0;
    function resize() {
        width = innerWidth;
        height = innerHeight;
        const scale = min(devicePixelRatio || 1, 1.65, Math.sqrt(1750000 / (width * height)));
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        unit = min(width, height);
        reach = Math.hypot(width, height);
    }

    function glow(x, y, rx, ry, color, strength) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, color);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.globalAlpha = strength;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
    }

    // A continuous feathered cone instead of separate rays.
    function spotlight(i, beat, phase, color, kick) {
        const right = i % 2, bottom = i > 1;
        const x = width * (right ? .89 : .11);
        const y = height * (bottom ? 1.04 : -.04);
        const t = beat / 10 + i * .21;
        const axis = Math.atan2(height * .56, width * .4) +
            sin(tau * t) * .43 + cos(tau * (phase + i / 4)) * .14;
        const spread = .22 + .11 * wave(t + .25) + .04 * kick;
        const tint = hue(color, 59);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(right ? -1 : 1, bottom ? -1 : 1);
        ctx.rotate(axis);
        const cone = ctx.createConicGradient(-spread, 0, 0);
        const arc = spread * 2 / tau;
        cone.addColorStop(0, 'transparent');
        cone.addColorStop(arc * .5, tint);
        cone.addColorStop(arc, 'transparent');
        ctx.fillStyle = cone;
        ctx.globalAlpha = .26 + .13 * kick;
        ctx.fillRect(0, -reach * spread, reach, reach * spread * 2);
        glow(reach * .24, 0, reach * .55, unit * (.105 + .055 * kick), hue(color, 78), .4);
        ctx.restore();
        const r = unit * (.27 + .14 * kick);
        glow(x, y, r * 1.28, r, tint, .83);
        glow(x, y, unit * .15, unit * .15, '#fff', .9);
    }

    // Rows of reflected light revolve at different latitudes, with a soft glint on each pass.
    function mirrors(beat, phase, color) {
        const count = width < 600 ? 14 : 24;
        ctx.save();
        ctx.translate(width * .5, height * .5);
        ctx.rotate(.22 * sin(phase * tau) - .16);
        for (let row = -5; row <= 5; row++) {
            const curve = row * .13;
            for (let n = 0; n < count; n++) {
                const a = (n / count + beat / 46 + .014 * row) * tau;
                const z = cos(a);
                if (z <= 0) continue;
                const x = width * .79 * sin(a);
                const y = height * (curve * (1.36 - .54 * z) + .14 * sin(a * 2 + phase * tau));
                const shine = pow(wave(n * .371 + row * .178 + beat / 5), 4);
                const r = (.0038 + shine * .009) * unit;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(.28 + sin(a) * curve);
                ctx.globalAlpha = .2 + shine * .69;
                ctx.fillStyle = hue(color + row * 25 + n * 13, 83);
                ctx.fillRect(-r, -.62 * r, r * 2, r * 1.24);
                if (shine > .5) {
                    glow(0, 0, r * 4, r * 4, ctx.fillStyle, shine * .53);
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(-r * 3, -.55, r * 6, 1.1);
                    ctx.fillRect(-.55, -r * 2.3, 1.1, r * 4.6);
                }
                ctx.restore();
            }
        }
        ctx.restore();
    }

    // The crow samples the same clock, even when the two canvases draw at different rates.
    canvas.beatAt = now => frame ? (now - start) / 375 : undefined;

    function draw(now) {
        frame = requestAnimationFrame(draw);
        if (now - last < 1000 / 40) return;
        last = now;
        const beat = canvas.beatAt(now);
        const phase = beat / 16;
        const kick = pow(wave(beat / 2), 3);
        const color = 325 + 360 * phase + 18 * sin(beat * Math.PI / 2);
        ctx.globalCompositeOperation = 'source-over';
        const wash = ctx.createLinearGradient(0, 0, width, height * .62);
        wash.addColorStop(0, hue(color + 80, 60));
        wash.addColorStop(.33, hue(color, 59));
        wash.addColorStop(.69, hue(color - 85, 62));
        wash.addColorStop(1, hue(color - 165, 60));
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
            const angle = tau * (phase + i / 3);
            const x = width * (.5 + .46 * cos(angle));
            const y = height * (.5 + .53 * sin(angle * 2));
            const radius = .47 + wave(beat / 2 + i / 3) * .18;
            glow(x, y, width * radius, height * radius, hue(color + i * 115, 60), .68);
        }
        for (let i = 0; i < 4; i++) spotlight(i, beat, phase, color + 100 * i, i % 2 ? pow(wave(beat / 2 + .5), 3) : kick);
        mirrors(beat, phase, color);
    }

    function sync() {
        const active = root.hasAttribute('data-party') && screen.matches && !document.hidden;
        if (active && !frame) {
            resize();
            start = performance.now();
            frame = requestAnimationFrame(draw);
            window.addEventListener('resize', resize);
        } else if (!active && frame) {
            cancelAnimationFrame(frame);
            frame = 0;
            window.removeEventListener('resize', resize);
            canvas.width = canvas.height = 1;
        }
    }
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-party'] });
    screen.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
})();
