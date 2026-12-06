(() => {
    const portrait = document.getElementById('portrait-flip');
    const [flower, petal] = portrait.closest('.profile-image').querySelectorAll('canvas');
    let drawn = false;

    function drawLily() {
        const ink = flower.getContext('2d');
        const loose = petal.getContext('2d');
        if (!ink || !loose) return;
        ink.scale(2, 2);
        loose.scale(2, 2);
        ink.lineCap = loose.lineCap = 'round';

        let seed = 1949;
        function grain() {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        }

        function stroke(path, color, width) {
            ink.strokeStyle = color;
            ink.lineWidth = width;
            ink.stroke(new Path2D(path));
        }

        stroke('M35 196 C45 151 49 96 72 56 C84 33 102 38 102 61', '#6b6752', 2.5);
        stroke('M34.6 195 C44 152 48 98 71 56 C83 35 99 37 101 57', '#aaa088', .8);
        const leaf = new Path2D('M48 144 Q24 130 16 99 Q38 113 48 144 M60 91 Q57 64 69 39 Q70 66 60 91');
        ink.fillStyle = '#8b8a69';
        ink.fill(leaf);
        stroke('M47 143 Q29 122 19 104 M60 87 Q62 61 67 46', '#5a6048', .8);
        stroke('M31 168 L43 171 M30 171 L42 174', '#ab977a', .8);

        // Each tepal follows its own folded midrib; fine rows of ink dots give it volume.
        function tepal(ctx, curve, width, shade) {
            const [startX, startY, midX, midY, endX, endY] = curve;
            for (let row = 1; row < 140; row++) {
                const t = row / 140, u = 1 - t;
                const x = u * u * startX + 2 * u * t * midX + t * t * endX;
                const y = u * u * startY + 2 * u * t * midY + t * t * endY;
                const dx = u * (midX - startX) + t * (endX - midX);
                const dy = u * (midY - startY) + t * (endY - midY);
                const length = Math.hypot(dx, dy);
                const half = width * Math.sin(Math.PI * t) ** .82;
                for (let rib = -13; rib <= 13; rib++) {
                    const v = rib / 13, offset = half * (v + .03 * (grain() - .5));
                    const px = x - dy / length * offset;
                    const py = y + dx / length * offset - (1 - v * v) * 2 * Math.sin(t * Math.PI);
                    const light = shade + 10 * Math.abs(v) + (v > 0 ? 5 : 0) + grain() * 11 - (rib === 0 ? 8 : 0);
                    ctx.fillStyle = 'hsl(342 32% ' + light + '%)';
                    ctx.fillRect(px, py, .52 + grain() * .55, .65 + grain() * .45);
                }
            }
        }

        tepal(ink, [102, 59, 89, 95, 70, 97], 7, 42);
        tepal(ink, [102, 59, 138, 71, 145, 91], 7.5, 40);
        tepal(ink, [102, 59, 117, 101, 134, 115], 10, 48);
        tepal(ink, [102, 59, 96, 113, 82, 120], 9, 54);
        tepal(ink, [101, 60, 82, 88, 59, 84], 8, 58);
        for (const [x, y] of [[105, 113], [115, 119], [122, 110]]) {
            stroke('M102 64 Q99 94 ' + x + ' ' + y, '#857455', .85);
            ink.beginPath();
            ink.ellipse(x, y, 1.25, 3, -.55, 0, Math.PI * 2);
            ink.fillStyle = '#8b5b40';
            ink.fill();
        }
        tepal(loose, [102, 59, 134, 86, 157, 76], 8.5, 57);
    }

    function setBack(open) {
        if (open && !drawn) {
            drawLily();
            drawn = true;
        }
        portrait.setAttribute('aria-pressed', String(open));
        if (open) portrait.setAttribute('aria-describedby', 'portrait-note');
        else portrait.removeAttribute('aria-describedby');
        if (open) portrait.dispatchEvent(new Event('parzi:lily-open', { bubbles: true }));
    }

    portrait.hidden = false;
    portrait.addEventListener('click', () => setBack(portrait.getAttribute('aria-pressed') === 'false'));
    portrait.addEventListener('keydown', event => {
        if (event.key === 'Escape') setBack(false);
    });
})();
