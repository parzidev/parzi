// Istanbul's landmarks in the ferry's pen line. Units are pixels, y runs up from each base.
export function drawLandmark(c, mark, { ink, paper, light, snow }) {
    const { name, x: cx, y: base, k } = mark;
    const strength = light ? 1.15 : 1;
    c.save();
    c.translate(cx, -base);
    c.scale(k, k);
    c.lineJoin = c.lineCap = 'round';
    const paint = (alpha, wash, weight = .65, white = false) => {
        c.globalAlpha = 1; c.fillStyle = paper; c.fill();
        c.globalAlpha = white ? (light ? 1 : .74) : wash;
        c.fillStyle = white && light ? '#ffffff' : ink; c.fill();
        c.globalAlpha = Math.min(1, alpha * strength); c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
    };
    const line = (points, alpha = .6, weight = .55) => {
        c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, -y) : c.moveTo(x, -y));
        c.globalAlpha = Math.min(1, alpha * strength); c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
    };
    const shape = (points, wash = .2, alpha = .72, white) => {
        c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, -y) : c.moveTo(x, -y));
        c.closePath(); paint(alpha, wash, .65, white);
    };
    const box = (x, y, w, h, wash, alpha) => shape([[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]], wash, alpha);
    const dome = (x, y, rx, ry = rx, finial = 0) => {
        c.beginPath(); c.ellipse(x, -y, rx, ry, 0, Math.PI, 0); c.closePath(); paint(.78, .3, .65, snow);
        if (finial) line([[x, y + ry], [x, y + ry + finial]], .85, .7);
    };
    const minaret = (x, h, w = 1.9) => {
        shape([[x - w / 2, 0], [x - w * .42, h * .8], [x, h], [x + w * .42, h * .8], [x + w / 2, 0]], .34, .8);
        for (const at of [.56, .7]) line([[x - w * .95, h * at], [x + w * .95, h * at]], .9, 1);
        line([[x, h], [x, h + 2.5]], .85, .6);
    };
    const arches = (from, to, y, step) => {
        for (let x = from; x <= to + .01; x += step) {
            c.beginPath(); c.moveTo(x - .8, -y); c.lineTo(x - .8, -y - 2);
            c.arc(x, -y - 2, .8, Math.PI, 0); c.lineTo(x + .8, -y); c.closePath();
            c.globalAlpha = .42; c.fillStyle = ink; c.fill();
        }
    };

    if (name === 'suleymaniye') {
        for (const s of [-1, 1]) { minaret(s * 18, 53, 2.1); minaret(s * 28, 42, 1.9); }
        box(0, 0, 52, 8, .16); box(0, 8, 34, 7, .18);
        for (let i = -3; i <= 3; i++) dome(i * 7.6, 8, 2.8);
        for (const s of [-1, 1]) { dome(s * 11, 15, 6, 5); box(s * 13.5, 15, 2.4, 8, .26); dome(s * 13.5, 23, 1.6); }
        shape([[-11, 15], [-11, 20], [-8, 25], [8, 25], [11, 20], [11, 15]], .2);
        box(0, 24, 17.5, 3.2, .22); dome(0, 27.2, 9, 9, 4.5);
        arches(-7, 7, 24.4, 2.8); arches(-6, 6, 16.5, 4); arches(-22, 22, 2, 4.4);
    } else if (name === 'ortakoy') {
        // One tall dome over big windows, right on the quay.
        for (const side of [-1, 1]) minaret(side * 13, 37, 1.8);
        box(0, 0, 28, 7, .14);
        box(0, 0, 19, 16, .18); box(0, 16, 14, 2.6, .24);
        for (const side of [-1, 1]) dome(side * 8.4, 16, 1.5, 2.2);
        dome(0, 18.6, 7, 7, 3.5);
        arches(-5.4, 5.4, 9.4, 3.6); arches(-5.4, 5.4, 3, 3.6); arches(-4, 4, 16.6, 2.7);
    } else if (name === 'galata') {
        shape([[-6.6, 0], [-5.8, 31], [5.8, 31], [6.6, 0]], .14, .85);
        for (let y = 4; y < 29; y += 3.6) line([[-6.2 + (y % 2), y], [-2 + y % 3, y]], .2, .4);
        for (let y = 6; y < 29; y += 3.6) line([[1 + y % 2, y], [5.7, y]], .2, .4);
        arches(-3, 3, 11, 6); arches(0, 0, 18, 1);
        box(0, 31, 14, 2, .4, .9);
        box(0, 33, 11.6, 6.4, .16, .85); arches(-4, 4, 34, 2.7);
        box(0, 39.4, 14.4, 1.4, .4, .9);
        box(0, 40.8, 9.6, 4, .18, .85);
        shape([[-6.6, 44.8], [0, 61], [6.6, 44.8]], .4, .9, snow);
        line([[-2.4, 45], [0, 60]], .35, .4); line([[2.4, 45], [0, 60]], .35, .4);
        line([[0, 61], [0, 66]], .9, .7);
    } else if (name === 'kizkulesi') {
        shape([[-20, -1], [-17, 2.4], [16, 2.6], [20, -1]], .3, .8);
        line([[-24, -2], [-13, -2.4], [3, -1.9], [24, -2.2]], .5, .6);
        box(-4, 2.5, 22, 6, .12, .85);
        shape([[-16, 8.5], [-13, 11.5], [6, 11.5], [8, 8.5]], .32, .85, snow);
        arches(-12, 0, 3.8, 4);
        box(6, 2.5, 9.5, 17, .12, .9);
        box(6, 19.5, 12, 1.3, .4, .95);
        box(6, 20.8, 7, 5.6, .14, .9);
        box(6, 26.4, 8.8, 1, .4, .9);
        dome(6, 27.4, 3.6, 4.2);
        line([[6, 31.6], [6, 41]], .9, .7);
        c.beginPath(); c.moveTo(6.4, -40.6); c.quadraticCurveTo(9, -41.8, 11.6, -40.2); c.lineTo(11.6, -37); c.quadraticCurveTo(9, -38.4, 6.4, -37.2);
        c.closePath(); c.globalAlpha = .9; c.fillStyle = '#994b49'; c.fill();
        arches(6, 6, 8, 1);
    }
    c.restore();
}

// The far bridge: one tower stands clear of the ferry and the deck fades off the page.
export function drawBridge(c, { tower, from, to }, ink, light) {
    const deck = 21, top = 50, far = to + 24, strength = light ? 1.2 : 1;
    const stroke = (alpha, weight) => { c.globalAlpha = alpha * strength; c.lineWidth = weight; c.strokeStyle = ink; c.stroke(); };
    c.beginPath(); c.moveTo(from, -deck); c.lineTo(to, -deck); stroke(.5, 1.1);
    const sag = x => { const u = (x - tower) / (far - tower) * 2 - 1; return deck + 4 + (top - deck - 4) * u * u; };
    c.beginPath();
    for (let x = tower; x <= to; x += 3) x === tower ? c.moveTo(x, -sag(x)) : c.lineTo(x, -sag(x));
    stroke(.46, .7);
    c.beginPath();
    for (let x = tower + 5; x < to; x += 5) { c.moveTo(x, -deck); c.lineTo(x, -sag(x)); }
    stroke(.2, .4);
    c.beginPath(); c.moveTo(tower, -top); c.lineTo(tower - (top - deck) * 1.7, -deck); stroke(.46, .7);
    c.beginPath(); c.moveTo(tower - 1.5, 0); c.lineTo(tower - 1.1, -top); c.moveTo(tower + 1.5, 0); c.lineTo(tower + 1.1, -top);
    for (const y of [top, 38, 28]) { c.moveTo(tower - 1.5, -y); c.lineTo(tower + 1.5, -y); }
    stroke(.62, .8);
}
