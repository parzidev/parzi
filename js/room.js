(() => {
    'use strict';
    const W = 1672, H = 941;
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });

    function mount(scene) {
        const art = scene.querySelector('.room-art');
        const view = scene.querySelector('.room-view');
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const controller = new AbortController();
        const options = { signal: controller.signal };
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        canvas.className = 'room-effects';
        canvas.setAttribute('aria-hidden', 'true');
        art.append(canvas);
        const context = canvas.getContext('2d');
        let frame = 0, last = -Infinity, teaUntil = 0, beaconUntil = 0, phoneUntil = 0;
        let screenOn = true, screenChanged = -Infinity, alive = true;
        const buttons = [];
        function hotspot(label, x, y, width, height, action) {
            const button = document.createElement('button');
            button.className = 'room-object';
            button.setAttribute('aria-label', label);
            button.style.cssText = `left:${x / W * 100}%;top:${y / H * 100}%;width:${width / W * 100}%;height:${height / H * 100}%`;
            button.addEventListener('click', () => { action(button); draw(performance.now()); }, options);
            art.appendChild(button);
            buttons.push(button);
            return button;
        }
        hotspot('Warm the tea', 850, 525, 92, 91, () => { teaUntil = performance.now() + 6000; });
        const monitor = hotspot('Turn monitor off', 302, 347, 305, 202, button => {
            screenOn = !screenOn;
            screenChanged = performance.now();
            button.setAttribute('aria-label', screenOn ? 'Turn monitor off' : 'Turn monitor on');
            button.setAttribute('aria-pressed', String(screenOn));
        });
        monitor.setAttribute('aria-pressed', 'true');
        const phone = hotspot('Wake phone', 313, 635, 108, 54, button => {
            phoneUntil = performance.now() + 10000;
            button.setAttribute('aria-label', 'Phone, ' + clock.format(new Date()));
        });
        hotspot('Light Maiden’s Tower', 1368, 168, 166, 154, () => { beaconUntil = performance.now() + 10000; });
        const fit = document.createElement('button');
        fit.className = 'room-fit';
        fit.setAttribute('aria-label', 'Show whole room');
        fit.setAttribute('aria-pressed', 'false');
        fit.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 3H3v5m11-5h5v5M3 14v5h5m11-5v5h-5"/></svg>';
        fit.addEventListener('click', () => {
            const fitted = scene.classList.toggle('room-overview');
            fit.setAttribute('aria-pressed', String(fitted));
            fit.setAttribute('aria-label', fitted ? 'Explore room' : 'Show whole room');
            if (!fitted) view.scrollLeft = Math.max(0, art.clientWidth * .85 - view.clientWidth / 2);
        }, options);
        scene.append(fit);
        const polygon = (points, color) => {
            context.fillStyle = color;
            context.beginPath();
            points.forEach(([x, y], i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
            context.closePath();
            context.fill();
        };
        function draw(now) {
            if (!context || !alive) return;
            const t = motion.matches ? 0 : now / 1000;
            if (phoneUntil && now >= phoneUntil) {
                phoneUntil = 0;
                phone.setAttribute('aria-label', 'Wake phone');
            }
            context.clearRect(0, 0, W, H);
            // Narrow, broken horizontal marks stay inside the painted water.
            for (let i = 0; i < 64; i++) {
                const x = 640 + ((i * 173) % 870), y = 331 + ((i * 47) % 116);
                if ((y > 400 && x > 1130) || (x > 1465 && y > 380)) continue;
                const a = .1 + .14 * (.5 + .5 * Math.sin(t * 1.7 + i * 2.3));
                context.fillStyle = `rgba(246,175,113,${a})`;
                context.fillRect(x + Math.round(Math.sin(t + i) * 3), y, 3 + i % 13, 1 + i % 2);
            }
            const hot = now < teaUntil;
            for (let strand = 0; strand < (hot ? 5 : 3); strand++) {
                for (let step = 0; step < 12; step++) {
                    const phase = (t * (hot ? 20 : 12) + step * 5 + strand * 17) % (hot ? 116 : 70);
                    const x = 881 + strand * 5 + Math.round(Math.sin(phase / 14 + strand) * 4);
                    const y = 540 - phase;
                    context.fillStyle = `rgba(234,222,215,${(1 - phase / (hot ? 116 : 70)) * (hot ? .38 : .2)})`;
                    context.fillRect(Math.round(x), Math.round(y), 2, 3);
                }
            }
            if (!screenOn || (!motion.matches && now - screenChanged < 280)) {
                polygon([[312,350],[604,347],[605,527],[312,546]], '#141728');
                if (!motion.matches && now - screenChanged < 280) {
                    const scale = Math.max(0, 1 - (now - screenChanged) / 280);
                    context.fillStyle = '#b8c9bd';
                    context.fillRect(458 - 140 * scale, 443, 280 * scale, 2);
                }
            }
            if (now < phoneUntil) {
                polygon([[325,642],[353,636],[407,665],[379,675]], '#a8c0b5');
                context.save();
                context.translate(350, 644);
                context.transform(.8, .43, -.6, .28, 0, 0);
                context.font = 'bold 18px monospace';
                context.fillStyle = '#17283c';
                context.fillText(clock.format(new Date()), 0, 0);
                context.restore();
            }
            if (now < beaconUntil) {
                const sweep = motion.matches ? -.18 : Math.sin(t * .65) * .15 - .04;
                const reach = 480;
                const x = 1434, y = 239;
                const gradient = context.createLinearGradient(x, y, x - reach, y);
                gradient.addColorStop(0, 'rgba(255,235,168,.34)');
                gradient.addColorStop(1, 'rgba(255,235,168,0)');
                polygon([[x,y],[x-reach,y+Math.sin(sweep-.055)*reach],[x-reach,y+Math.sin(sweep+.055)*reach]], gradient);
                const glow = context.createRadialGradient(x, y, 1, x, y, 21);
                glow.addColorStop(0, 'rgba(255,221,132,.85)');
                glow.addColorStop(1, 'rgba(255,175,77,0)');
                context.fillStyle = glow;
                context.fillRect(x-21,y-21,42,42);
                context.fillStyle = '#fff0b9';
                context.fillRect(x-4,y-3,8,6);
                for (let i = 0; i < 23; i++) {
                    const width = 5 + i * 1.5 + Math.sin(t * 2 + i) * 5;
                    context.fillStyle = `rgba(255,206,124,${.46 - i * .015})`;
                    context.fillRect(x-width/2+Math.sin(i*3+t)*12,323+i*5,width,2);
                }
            }
        }
        function tick(now) {
            if (!alive) return;
            if (!document.hidden && now - last >= 80) { draw(now); last = now; }
            frame = requestAnimationFrame(tick);
        }
        // One owned frame loop is cancelled at exit, including a mid-transition exit.
        frame = requestAnimationFrame(tick);
        draw(performance.now());
        return () => {
            alive = false;
            cancelAnimationFrame(frame);
            controller.abort();
            canvas.remove();
            fit.remove();
            buttons.forEach(button => button.remove());
        };
    }
    window.ParziRoom = { mount };
})();
