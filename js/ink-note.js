/* Hand-drawn paths for the two arrangements of the handwritten note. */
(() => {
    'use strict';
    const ns = 'http://www.w3.org/2000/svg';
    // Baseline at y=0. Ascenders, descenders and exit strokes share one pen line.
    const glyphs = {
        a: [18, 'M0 0 Q3 0 5 -4 C8 -13 16 -13 15 -7 C14 -3 11 0 8 0 C5 0 5 -3 6 -6 M15 -10 Q12 0 15 0 Q17 0 19 -2'],
        b: [17, 'M0 0 Q4 -1 6 -8 L12 -27 Q13 -30 11 -28 C8 -24 5 -10 5 -5 C5 2 12 1 15 -4 C18 -9 15 -13 12 -10 Q10 -8 10 -6 Q13 -4 18 -5'],
        c: [15, 'M0 0 Q4 0 6 -4 C9 -12 16 -12 15 -9 Q14 -7 12 -8 M14 -10 C8 -12 3 -3 6 -1 Q9 2 16 -2'],
        d: [19, 'M0 0 Q3 0 5 -4 C8 -13 16 -13 15 -7 C14 -3 11 0 8 0 C5 0 5 -3 6 -6 M20 -27 L13 -4 Q11 2 15 0 Q17 0 20 -2'],
        e: [14, 'M0 0 Q4 0 6 -4 C9 -4 13 -7 13 -9 C13 -12 9 -11 7 -8 C3 -2 6 2 10 0 Q12 0 15 -2'],
        g: [18, 'M0 0 Q3 0 5 -4 C8 -13 16 -13 15 -7 C14 -3 11 0 8 0 C5 0 5 -3 6 -6 M16 -10 L12 3 C10 10 4 14 2 11 C1 8 6 5 13 4 Q17 3 20 0'],
        h: [19, 'M0 0 Q4 -1 6 -8 L12 -27 Q13 -30 11 -28 C8 -24 5 -11 4 -4 L3 0 M4 -3 C8 -10 14 -13 15 -10 C16 -8 12 -4 13 -1 Q14 2 20 -2'],
        i: [9, 'M0 0 Q4 0 5 -4 L7 -10 M7 -10 L5 -3 Q3 2 6 0 Q8 0 10 -2 |M9 -16 l.4 -.6'],
        l: [11, 'M0 0 Q4 -1 6 -8 L12 -27 Q13 -30 11 -28 C8 -24 5 -11 4 -4 Q3 2 7 0 Q9 0 12 -2'],
        n: [19, 'M0 0 Q4 0 5 -4 L7 -10 Q8 -12 7 -8 L4 0 M5 -3 C8 -9 14 -13 15 -10 C16 -8 12 -4 13 -1 Q14 2 20 -2'],
        o: [16, 'M0 0 Q4 0 6 -5 C8 -12 15 -12 15 -7 C15 -3 12 0 9 0 C6 0 5 -3 6 -6 M14 -5 Q16 -4 18 -5'],
        r: [13, 'M0 0 Q4 0 6 -5 L8 -10 Q9 -12 8 -8 Q8 -6 13 -8 Q10 -4 10 -2 Q10 1 14 -2'],
        s: [13, 'M0 0 Q4 -1 6 -5 Q8 -8 10 -11 C9 -7 13 -7 12 -4 C11 0 7 1 5 -1 Q7 1 14 -2'],
        t: [12, 'M0 0 Q4 -1 6 -6 L11 -20 M8 -10 L6 -4 Q4 2 8 0 Q10 0 13 -2 |M5 -11 Q9 -12 14 -12'],
        u: [18, 'M0 0 Q4 0 5 -4 L7 -10 M7 -10 L5 -4 Q3 1 7 0 Q11 0 15 -9 M15 -9 L13 -3 Q12 2 16 0 Q18 0 20 -2'],
        T: [24, 'M2 -21 Q12 -25 24 -23 M16 -23 C13 -16 10 -7 7 -2 Q5 1 1 0'],
        ',': [6, 'M3 -1 Q4 2 1 5'],
        '.': [6, 'M3 -1 l.5 -.5']
    };
    const desktop = ['The best thing is to do nothing at all,', 'the best thing is conscious inertia.'];
    const small = ['The best thing is', 'to do nothing at all,', 'the best thing is', 'conscious inertia.'];
    function widthOf(line) {
        return [...line].reduce((sum, char) => sum + (char === ' ' ? 8 : glyphs[char][0]), 0);
    }
    window.makeInkNote = compact => {
        const lines = compact ? small : desktop;
        const indent = compact ? [2, 11, 5, 12] : [2, 13];
        const row = 47;
        const width = Math.max(...lines.map((line, index) => widthOf(line) + indent[index])) + 14;
        const height = row * lines.length + 5;
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', `-5 -32 ${width + 10} ${height}`);
        svg.setAttribute('width', String(width + 10));
        svg.setAttribute('height', String(height));
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', 'The best thing is to do nothing at all, the best thing is conscious inertia.');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.38');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('preserveAspectRatio', 'xMinYMid meet');
        const strokes = [];
        lines.forEach((line, lineIndex) => {
            let x = indent[lineIndex];
            [...line].forEach((char, index) => {
                if (char === ' ') { x += 8; return; }
                const [advance, drawing] = glyphs[char];
                const baseline = row * lineIndex + Math.sin(index * 1.17 + lineIndex * 1.4) * .55;
                drawing.split('|').forEach(path => strokes.push({ d: path, transform: `translate(${x} ${baseline.toFixed(2)})` }));
                x += advance;
            });
        });
        const last = lines.length - 1;
        const underlineStart = compact ? indent[last] + 1 : indent[last] + widthOf('the best thing is ') + 3;
        const underlineEnd = widthOf(lines[last]) + indent[last] - 1;
        const underlineY = row * last + 7;
        strokes.push({ d: `M${underlineStart} ${underlineY} Q${(underlineStart + underlineEnd) / 2} ${underlineY + 2.8} ${underlineEnd} ${underlineY - .8}`, transform: '' });
        strokes.forEach((stroke, index) => {
            const path = document.createElementNS(ns, 'path');
            path.setAttribute('d', stroke.d);
            if (stroke.transform) path.setAttribute('transform', stroke.transform);
            path.setAttribute('pathLength', '1');
            path.style.setProperty('--ink-start', String(index / strokes.length));
            path.style.setProperty('--ink-duration', String(Math.min(1, 1.8 / strokes.length)));
            svg.appendChild(path);
        });
        return svg;
    };
})();
