// The caller supplies a context whose origin is the left end of the ledge.
export function drawSnowbank(ctx, world, dark) {
    const { width, heights } = world;
    const outline = dark ? '#d5d0c5' : '#bfc3c5';
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Follow the actual accumulated depth, with a gently softened upper edge.
    if (heights && heights.length && width > 0) {
        const depth = x => heights[Math.min(heights.length - 1, Math.max(0, Math.round(x)))] || 0;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -depth(0));
        for (let x = 2; x < width; x += 2) ctx.lineTo(x, -depth(x));
        ctx.lineTo(width, -depth(width));
        ctx.lineTo(width, 0);
        ctx.closePath();
        ctx.fillStyle = dark ? '#ecebe5' : '#fff';
        ctx.fill();
        ctx.beginPath();
        let drawing = false;
        for (let x = 0; x <= width; x += 2) {
            const h = depth(x);
            if (h > .05) {
                if (drawing) ctx.lineTo(x, -h);
                else ctx.moveTo(x, -h);
                drawing = true;
            } else drawing = false;
        }
        ctx.strokeStyle = outline;
        ctx.globalAlpha = dark ? .72 : .65;
        ctx.lineWidth = .65;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    ctx.restore();
}

export function drawSnowballs(ctx, balls, { dark, time, pointer, reduced, carrots }) {
    const outline = dark ? '#d5d0c5' : '#bfc3c5';
    const ink = '#55534f';
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const byId = new Map(balls.map(ball => [ball.id, ball]));
    const above = new Map();
    for (const ball of balls) {
        if (ball.supportId != null && byId.has(ball.supportId)) above.set(ball.supportId, ball);
    }
    const ordered = [...balls].sort((a, b) => a.y - b.y);
    for (const ball of ordered) {
        const { x, r } = ball;
        const y = -ball.y;
        const upper = above.get(ball.id);
        const lower = ball.supportId == null ? null : byId.get(ball.supportId);
        const isHead = !!lower && !upper;
        const hasArms = !!upper && !above.get(upper.id);
        const scarf = !!upper && !!lower && !above.get(upper.id);

        if (hasArms) {
            ctx.strokeStyle = dark ? '#a9937f' : '#857262';
            ctx.lineWidth = 1.25;
            for (const side of [-1, 1]) {
                const ax = x + side * r * .78;
                const ay = y - r * .08;
                ctx.beginPath();
                ctx.moveTo(ax, ay);
                ctx.lineTo(x + side * r * 1.43, y - r * .42);
                ctx.lineTo(x + side * r * 1.65, y - r * .57);
                ctx.moveTo(x + side * r * 1.38, y - r * .39);
                ctx.lineTo(x + side * r * 1.43, y - r * .7);
                ctx.stroke();
            }
        }

        const snow = ctx.createRadialGradient(x - r * .3, y - r * .38, r * .08, x, y, r * 1.1);
        snow.addColorStop(0, '#ffffff');
        snow.addColorStop(.72, dark ? '#f4f3ee' : '#fafbfb');
        snow.addColorStop(1, dark ? '#d9d9d3' : '#dfe2e3');
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = snow;
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = .8;
        ctx.stroke();

        // A few fixed, faint marks lend the packed snow a little texture.
        ctx.fillStyle = dark ? 'rgba(129,133,131,.22)' : 'rgba(125,132,135,.19)';
        for (const [dx, dy, size] of [[-.42,.18,.045],[.38,.29,.035],[-.13,.52,.03],[.5,-.22,.03]]) {
            ctx.beginPath();
            ctx.arc(x + dx * r, y + dy * r, Math.max(.35, size * r), 0, Math.PI * 2);
            ctx.fill();
        }

        if (scarf) {
            const neckY = y - r * .8;
            const flutter = reduced ? 0 : Math.sin(time * 2.3 + x * .03) * r * .06;
            ctx.fillStyle = '#a65c55';
            ctx.strokeStyle = '#8f504b';
            ctx.lineWidth = .65;
            ctx.beginPath();
            ctx.moveTo(x + r * .27, neckY + r * .06);
            ctx.quadraticCurveTo(x + r * .56, neckY + r * .23, x + r * .61 + flutter, neckY + r * .73);
            ctx.lineTo(x + r * .35 + flutter, neckY + r * .79);
            ctx.lineTo(x + r * .16, neckY + r * .16);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(x, neckY, r * .62, r * .15, 0, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
        }
        if (isHead) {
            const lookX = pointer ? Math.max(-1, Math.min(1, (pointer.x - x) / 120)) : 0;
            const lookY = pointer ? Math.max(-1, Math.min(1, (-pointer.y - y) / 120)) : 0;
            const fx = x + lookX * r * .15;
            const fy = y + lookY * r * .1;
            ctx.fillStyle = ink;
            for (const side of [-1, 1]) {
                ctx.beginPath();
                ctx.arc(fx + side * r * .2, fy - r * .12, Math.max(.8, r * .06), 0, Math.PI * 2);
                ctx.fill();
            }
            if (ball.carrotTaken) continue;
            const size = Math.max(4, r * (.38 + lookX * .06));
            const baseX = fx - r * .04, baseY = fy + r * .085;
            const half = Math.max(1, size / 6);
            carrots.set(ball, { x: baseX, y: baseY, size });
            ctx.fillStyle = '#d0803b';
            ctx.beginPath();
            ctx.moveTo(baseX, baseY - half);
            ctx.lineTo(baseX + size, baseY + size * .13);
            ctx.lineTo(baseX, baseY + half);
            ctx.closePath();
            ctx.fill();
        }
    }
    ctx.restore();
}
