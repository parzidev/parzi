// The origin is at the left end of the ledge, with the snow above it.
export function drawSnowbank(ctx, { width, heights, balls }, dark) {
    // Round off the edges of a rolled track without refilling the hollow.
    const at = x => heights[Math.min(heights.length - 1, Math.max(0, x))];
    function ridge(x) {
        const h = (at(x - 8) + 3 * at(x - 4) + 4 * at(x) + 3 * at(x + 4) + at(x + 8)) / 12;
        return -h * (1 + .055 * Math.sin(x / 9) + .04 * Math.sin(x / 5.7 + 2));
    }
    ctx.save();
    ctx.beginPath();
    let prev = ridge(0);
    ctx.moveTo(0, prev);
    for (let x = 4; x < width + 4; x += 4) {
        const y = ridge(x);
        ctx.quadraticCurveTo(x - 4, prev, x - 2, (prev + y) / 2);
        prev = y;
    }
    ctx.lineTo(width, prev);
    ctx.lineTo(width, 1);
    ctx.lineTo(0, 1);
    ctx.closePath();
    const snow = ctx.createLinearGradient(0, -14, 0, 0);
    snow.addColorStop(0, dark ? '#f7f8fa' : '#fff');
    snow.addColorStop(1, dark ? '#e8ecf1' : '#e0e6eb');
    ctx.fillStyle = snow;
    if (!dark) {
        ctx.shadowColor = 'rgba(84,100,120,.23)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = -1;
    }
    ctx.fill();
    // Let the base settle into a small drift with a smooth transition on either side.
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    for (const { x, y, r, grounded } of balls) {
        if (!grounded) continue;
        const l = x - 1.66 * r, h = x + 1.59 * r;
        const foot = r - y;
        ctx.beginPath();
        ctx.moveTo(l, ridge(Math.round(l)) + 1);
        ctx.bezierCurveTo(x - r * 1.1, foot, x - r * .86, foot - .3 * r, x - r * .48, foot - r * .29);
        ctx.quadraticCurveTo(x, foot - r * .5, x + r * .6, foot - r * .31);
        ctx.bezierCurveTo(x + r * 1.02, foot - r * .26, x + r * 1.16, foot, h, ridge(Math.round(h)) + 1);
        ctx.lineTo(h, 1);
        ctx.lineTo(l, 1);
        ctx.fill();
    }
    ctx.restore();
}

// A soft, slightly lopsided handful of snow. The same ball keeps its shape in flight.
function mound(ctx, ball, upper, lower, dark) {
    const { r, id } = ball;
    const lean = Math.sin(id * 2.4) * .14;
    const w = 1 + .045 * Math.cos(id * 3.6);
    const top = upper ? 1 + .24 * Math.min(1, upper.r / r) : .99;
    const base = lower ? 1 + .19 * Math.min(1, lower.r / r) : ball.grounded ? 1.13 : 1;
    const spread = ball.grounded ? 1.06 : 1;
    ctx.save();
    ctx.translate(ball.x, -ball.y);
    const width = ball.grounded ? 1.18 : lower ? 1.09 : 1;
    ctx.scale(r * width, r);
    if (!lower && !upper && !ball.grounded) ctx.rotate(ball.roll || 0);
    ctx.beginPath();
    ctx.moveTo(lean, -top);
    ctx.bezierCurveTo(.65 + lean, -top, w + lean, -.53, w, .07);
    ctx.bezierCurveTo(w - lean, .72, .64 * spread, base, -.03, base);
    ctx.bezierCurveTo(-.68 * spread, base, -spread - lean, .74, -spread, .12);
    ctx.bezierCurveTo(-spread, -.48, -.57 + lean, -top, lean, -top);
    ctx.closePath();
    const tint = ctx.createLinearGradient(-.4, -.95, .4, 1);
    tint.addColorStop(0, dark ? '#f5f6fa' : '#fff');
    tint.addColorStop(.64, dark ? '#eff1f5' : '#ffffff');
    tint.addColorStop(1, dark ? '#e9edf3' : '#edf1f5');
    ctx.fillStyle = tint;
    ctx.shadowColor = dark ? 'rgba(232,240,255,.2)' : 'rgba(61,79,101,.28)';
    ctx.shadowBlur = dark ? 1.7 : 3;
    ctx.fill();
    ctx.restore();
}

function twigs(ctx, ball, dark) {
    const { r, x, y, id } = ball;
    ctx.strokeStyle = dark ? '#adb0ad' : '#868984';
    ctx.lineWidth = Math.max(1.25, r * .092);
    for (const side of [-1, 1]) {
        const end = -y - r * (.37 + .12 * Math.sin(id + side));
        ctx.beginPath();
        ctx.moveTo(x + side * r * .83, -y + r * .08);
        ctx.quadraticCurveTo(x + side * r * 1.17, -y + r * .06, x + side * r * 1.42, end);
        ctx.moveTo(x + side * r * 1.27, end + r * .17);
        ctx.lineTo(x + side * r * 1.24, end - r * .09);
        ctx.stroke();
    }
}

function scarf(ctx, body, head, time, reduced) {
    const r = Math.min(body.r * 1.07, head.r * 1.18);
    const swing = reduced ? 0 : .045 * Math.sin(2.1 * time + body.id);
    ctx.save();
    ctx.translate(head.x, -body.y - body.r + .2);
    ctx.rotate(.07 * Math.sin(head.id * 2));
    ctx.scale(r, r);
    ctx.fillStyle = '#e48e56';
    ctx.beginPath();
    ctx.moveTo(.23, .05);
    ctx.quadraticCurveTo(.36, .5, .35 + swing, 1.06);
    ctx.quadraticCurveTo(.57 + swing, 1.07, .78 + swing, .98);
    ctx.quadraticCurveTo(.79, .43, .59, .02);
    ctx.fill();
    ctx.fillStyle = '#efa16c';
    ctx.beginPath();
    ctx.moveTo(-.85, -.16);
    ctx.quadraticCurveTo(0, .02, .81, -.16);
    ctx.bezierCurveTo(.95, -.18, .91, .22, .75, .26);
    ctx.quadraticCurveTo(.01, .42, -.77, .24);
    ctx.bezierCurveTo(-.96, .2, -.95, -.17, -.85, -.16);
    ctx.fill();
    ctx.restore();
}

export function drawSnowballs(ctx, balls, { dark, time, pointer, reduced, carrots }) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const byId = new Map(balls.map(ball => [ball.id, ball]));
    const above = new Map(balls.filter(b => b.supportId).map(b => [b.supportId, b]));
    const ordered = [...balls].sort((a, b) => a.y - b.y);
    for (const ball of ordered) {
        const upper = above.get(ball.id);
        if (upper && !above.has(upper.id)) twigs(ctx, ball, dark);
        mound(ctx, ball, upper, byId.get(ball.supportId), dark);
    }
    for (const ball of ordered) {
        const body = byId.get(ball.supportId);
        if (!body || above.has(ball.id)) continue;
        if (body.supportId) scarf(ctx, body, ball, time, reduced);
        const { r, x, y } = ball;
        const lookX = pointer ? Math.max(-1, Math.min(1, (pointer.x - x) / 120)) : 0;
        const lookY = pointer ? Math.max(-1, Math.min(1, (y - pointer.y) / 120)) : 0;
        const fx = x + lookX * r * .18 + Math.sin(ball.id * 2.4) * r * .06;
        const fy = -y + lookY * r * .1;
        ctx.fillStyle = '#73767c';
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(fx + side * r * .285, fy - r * .16, Math.max(.8, r * .062), 0, Math.PI * 2);
            ctx.fill();
        }
        if (ball.carrotTaken) continue;
        const size = Math.max(4, r * (.38 + lookX * .06));
        const baseX = fx - r * .05, baseY = fy + r * .105;
        const half = Math.max(1, size / 6);
        carrots.set(ball, { x: baseX, y: baseY, size });
        ctx.fillStyle = '#e7a076';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - half);
        ctx.quadraticCurveTo(baseX + size * .54, baseY - half, baseX + size, baseY + size * .05);
        ctx.quadraticCurveTo(baseX + size * .63, baseY + half, baseX, baseY + half);
        ctx.quadraticCurveTo(baseX - half, baseY, baseX, baseY - half);
        ctx.fill();
    }
    ctx.restore();
}
