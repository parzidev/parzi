import { flatten, sink as pressDepth } from './snow-physics.js?v=20261227-press3';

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

// How far the snow reaches from the centre in one direction, in radii.
function reach(ball, angle, upper, lower) {
    const { rough, loose, roll } = ball;
    const sides = rough.length;
    const at = (((angle - roll) / (Math.PI * 2) * sides) % sides + sides) % sides;
    const i = Math.floor(at), j = (i + 1) % sides;
    let lump = rough[i] * loose[i] * (1 - at + i) + rough[j] * loose[j] * (at - i);
    const facing = direction => Math.cos(angle - direction);
    if (!lower && (ball.grounded || ball.rolling)) {
        // Sit in the ground without a gap or a deep dent.
        lump += (.06 - lump) * Math.exp((facing(Math.PI / 2) - 1) / .16);
    }
    let far = 1 + lump;
    // Where two balls meet, the snow flattens and swells a little around the joint.
    for (const [other, direction, tuck] of [[upper, -Math.PI / 2, .07], [lower, Math.PI / 2, 0]]) {
        const front = other ? facing(direction) : 0;
        if (front <= 0) continue;
        const edge = (Math.acos(Math.min(1, front)) - .75) / .32;
        const swell = .05 * Math.exp(-edge * edge);
        far += (1 + swell - far) * Math.min(1, Math.exp((front - 1) / .3) * 1.35);
        far = Math.min(far, (flatten(ball.r, other.r) + tuck) / front);
    }
    return far;
}

// The outline stays uneven until enough rolling has packed it round.
function mound(ctx, ball, upper, lower, dark) {
    const { r } = ball;
    ctx.save();
    ctx.translate(ball.x, -ball.y);
    ctx.scale(r, r);
    const points = Array.from({ length: 36 }, (_, i) => {
        const angle = i / 18 * Math.PI;
        const far = reach(ball, angle, upper, lower);
        return [Math.cos(angle) * far, Math.sin(angle) * far];
    });
    ctx.beginPath();
    points.forEach(([x, y], i) => {
        const [nextX, nextY] = points[(i + 1) % points.length];
        if (!i) {
            const [lastX, lastY] = points[points.length - 1];
            ctx.moveTo((lastX + x) / 2, (lastY + y) / 2);
        }
        ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    });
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

const smooth = n => {
    const t = Math.max(0, Math.min(1, n));
    return t * t * (3 - 2 * t);
};

function twigs(ctx, ball, dark, join) {
    const { r, x, y, id } = ball;
    ctx.strokeStyle = dark ? '#adb0ad' : '#868984';
    ctx.lineWidth = Math.max(1.1, r * .07);
    for (const side of [-1, 1]) {
        const joined = join?.side === side ? join.amount : 0;
        const startX = x + side * r * (reach(ball, side < 0 ? Math.PI : 0) - .1);
        const restX = x + side * r * 1.58;
        const restY = -y - r * (.37 + .12 * Math.sin(id + side));
        const endX = joined ? restX + (join.x - restX) * joined : restX;
        const endY = joined ? restY + (join.y - restY) * joined : restY;
        const bendX = x + (endX - x) * .8;
        const bendY = -y + r * .06;
        ctx.beginPath();
        ctx.moveTo(startX, -y + r * .08);
        ctx.quadraticCurveTo(bendX, bendY, endX, endY);
        ctx.moveTo(.0625 * startX + .375 * bendX + .5625 * endX,
            .0625 * (-y + r * .08) + .375 * bendY + .5625 * endY);
        ctx.lineTo(endX - side * r * .17, endY - r * .07);
        ctx.stroke();
    }
}

function scarf(ctx, body, head, time, reduced, wind) {
    const r = Math.min(body.r * .9, head.r * .96);
    const strength = Math.min(1, Math.abs(wind) / 10);
    const phase = time * (2.3 + strength) + body.id;
    const ripple = reduced ? 0 : strength * (.17 * Math.sin(phase) + .05 * Math.sin(phase * 2.3));
    const pull = strength * .93 + ripple;
    const drop = 1.05 - pull * .37;
    ctx.save();
    ctx.translate(head.x, -body.y - body.r * flatten(body.r, head.r));
    ctx.rotate(.07 * Math.sin(head.id * 2));
    ctx.scale(wind < 0 ? -r : r, r);
    ctx.fillStyle = '#e48e56';
    ctx.beginPath();
    ctx.moveTo(.26, .05);
    ctx.bezierCurveTo(.34, .5, .36 + pull * .44, drop - .22, .34 + pull, drop);
    ctx.quadraticCurveTo(.48 + pull, drop + .02, .64 + pull * .92, drop - .06 - pull * .18);
    ctx.bezierCurveTo(.66 + pull * .4, drop - .41, .58, .32, .54, .02);
    ctx.fill();
    ctx.fillStyle = '#efa16c';
    ctx.beginPath();
    ctx.moveTo(-.7, -.18);
    ctx.quadraticCurveTo(0, .02, .7, -.18);
    ctx.bezierCurveTo(.82, -.18, .82, .1, .7, .12);
    ctx.quadraticCurveTo(0, .32, -.7, .12);
    ctx.bezierCurveTo(-.82, .1, -.82, -.18, -.7, -.18);
    ctx.fill();
    ctx.restore();
}

const settled = new WeakMap();

function powder(ctx, head, amount, dark) {
    if (!amount) return;
    const r = head.r;
    ctx.save();
    ctx.translate(head.x, -head.y - r * (reach(head, -Math.PI / 2) - .01));
    ctx.scale(r * Math.sqrt(amount), r * amount);
    ctx.fillStyle = dark ? '#fff' : '#f9fcff';
    ctx.shadowColor = dark ? '#d9e0ec' : '#9faec1';
    ctx.shadowBlur = 1.5;
    ctx.shadowOffsetY = .6;
    ctx.beginPath();
    ctx.moveTo(-.72, .29);
    ctx.bezierCurveTo(-.68, .07, -.5, -.09, -.3, -.08);
    ctx.bezierCurveTo(-.16, -.25, .16, -.23, .3, -.11);
    ctx.bezierCurveTo(.55, -.12, .7, .1, .73, .28);
    ctx.bezierCurveTo(.42, .12, .28, .26, .08, .14);
    ctx.bezierCurveTo(-.18, .06, -.42, .28, -.72, .29);
    ctx.fill();
    ctx.restore();
}

// Lower layers lose volume first. Each remaining ball rests on the one below.
export function drawThaw(ctx, scene, x, ground, options) {
    const { stack, age, lostX } = scene;
    const t = Math.max(0, (age - 1.2) / 5.3);
    const base = stack[0];
    ctx.save();
    ctx.translate(x, -ground);
    const sink = smooth((t - .67) / .31);
    let floor = 0, below = 0;
    const remaining = stack.map((ball, i) => {
        const level = i / (stack.length - 1);
        const loss = smooth((t - level * .19) / (.82 + level * .12));
        const r = ball.r * (1 - .87 * loss);
        const y = floor + r - (i ? pressDepth(r, below) : 0);
        below = r;
        floor = y + r - .5 - r * .32 * loss;
        return { ...ball, x: 0, y, r };
    });
    const height = Math.max(...remaining.map(ball => ball.y + 1.3 * ball.r));
    const crown = Math.max(...remaining.map(ball => ball.y + ball.r));
    for (const ball of remaining) ball.y -= (crown + 7) * sink;
    // Let the last round silhouette disappear behind the snowline.
    ctx.beginPath();
    ctx.rect(-100, -height - 6, 200, height + 7);
    ctx.clip();
    drawSnowballs(ctx, remaining, { ...options, details: 1 - smooth((t - .44) / .31),
        pointer: { x: lostX - base.x, y: base.r }, carrots: new Map() });
    ctx.restore();
}

export function drawSnowballs(ctx, balls, { dark, time, wind = 0, pointer, reduced, carrots, active, details = 1 }) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const byId = new Map(balls.map(ball => [ball.id, ball]));
    const above = new Map(balls.filter(b => b.supportId).map(b => [b.supportId, b]));
    const ordered = [...balls].sort((a, b) => a.y - b.y);
    const heads = balls.filter(b => b.supportId && !above.has(b.id));
    for (const ball of balls) {
        if (!heads.includes(ball)) { settled.delete(ball); continue; }
        let base = ball, touched = false;
        while (base) {
            if (base === active || base.held) touched = true;
            if (!base.supportId) break;
            base = byId.get(base.supportId);
        }
        if (touched || !base?.grounded) settled.delete(ball);
        else if (!settled.has(ball)) settled.set(ball, time);
    }
    const pair = heads.length === 2 && heads.every(h => settled.has(h));
    const together = pair ? time - Math.max(...heads.map(h => settled.get(h))) : 0;
    let join;
    if (pair) {
        const [a, b] = heads.map(h => byId.get(h.supportId));
        const width = a.r + b.r;
        if (Math.abs(a.x - b.x) < width * 1.91 && Math.abs(a.y - b.y) < width * .64) {
            join = { x: (a.x * b.r + b.x * a.r) / width, y: -(a.y + b.y) / 2 - width * .13,
                amount: reduced ? 1 : smooth((together - .55) / 1.45) };
        }
    }
    for (const ball of ordered) {
        const upper = above.get(ball.id);
        if (upper && !above.has(upper.id)) {
            if (join) join.side = Math.sign(join.x - ball.x);
            ctx.save();
            ctx.globalAlpha *= details;
            twigs(ctx, ball, dark, join);
            ctx.restore();
        }
        mound(ctx, ball, upper, byId.get(ball.supportId), dark);
    }
    ctx.globalAlpha *= details;
    for (const ball of heads) {
        const body = byId.get(ball.supportId);
        if (body.supportId) scarf(ctx, body, ball, time, reduced, wind);
        const { r, x, y } = ball;
        const idle = time - (settled.get(ball) ?? time);
        powder(ctx, ball, smooth((idle - 18) / 45), dark);
        let lookX = pointer ? Math.max(-1, Math.min(1, (pointer.x - x) / 120)) : 0;
        let lookY = pointer ? Math.max(-1, Math.min(1, (y - pointer.y) / 120)) : 0;
        if (pair && !reduced) {
            const partner = heads[0] === ball ? heads[1] : heads[0];
            const phase = (together + (heads[0] === ball ? .65 : 0)) % 10;
            const glance = smooth((phase - 2) / .7) * smooth((5.8 - phase) / .85);
            const dx = partner.x - x, dy = y - partner.y;
            const distance = Math.max(1, Math.hypot(dx, dy));
            lookX += (dx / distance - lookX) * glance;
            lookY += (dy / distance - lookY) * glance;
        }
        const fx = x + lookX * r * .18;
        const fy = -y + lookY * r * .1;
        ctx.fillStyle = '#4b4f57';
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(fx + side * r * .285, fy - r * .16, Math.max(.85, r * .068), 0, Math.PI * 2);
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
