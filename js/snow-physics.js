// Coordinates are CSS pixels; the ledge is y=0 and positive y points upward.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const MAX_BALLS = 12;
const SIDES = 28;

// Uneven snow around a new ball, as a fraction of its radius.
function clump(seed) {
  const phase = n => { const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return (v - Math.floor(v)) * Math.PI * 2; };
  const lumps = [[2, .075], [3, .045], [4, .018], [5, .008]].map(([k, size]) => [k, size, phase(k)]);
  return Float32Array.from({ length: SIDES }, (_, i) =>
    lumps.reduce((sum, [k, size, shift]) => sum + size * Math.cos(k * i / SIDES * Math.PI * 2 + shift), 0));
}

// Rolling presses the side touching the ground, and the ball turns a little sideways
// too, so short strokes reach every side in the end. Fresh snow sticks unevenly again.
function pack(ball, turn, growth) {
  const steps = Math.min(240, Math.ceil(Math.abs(turn) / .25));
  for (let s = 0; s < steps; s++) {
    const contact = Math.PI / 2 - ball.roll - turn * (s + .5) / steps;
    for (let i = 0; i < SIDES; i++) {
      const away = i / SIDES * Math.PI * 2 - contact;
      const d = Math.atan2(Math.sin(away), Math.cos(away)) / .6;
      ball.loose[i] *= Math.exp(-Math.abs(turn) / steps * (.04 + .45 * Math.exp(-d * d)));
    }
  }
  for (let i = 0; i < SIDES; i++) ball.loose[i] = Math.min(1, ball.loose[i] + growth * .5);
  ball.roll += turn;
}

// Two stacked balls share a flat face, sized by the smaller one. Returns how far
// that face is from the centre of the first ball, in its own radii.
export function flatten(r, other) {
  const half = .66 * Math.min(r, other) / r;
  return Math.min(1, Math.sqrt(1.06 - half * half));
}
export const sink = (r, other) => r * (1 - flatten(r, other)) + other * (1 - flatten(other, r));

export function createSnow(initialWidth) {
  let nextId = 1;
  let gesture = null;
  let baseline;
  const world = {
    width: 0, ceiling: Infinity, heights: new Float32Array(), balls: [], active: null,
    resize, step, down, move, up, cancel, deposit,
  };
  const depth = x => world.heights[clamp(Math.round(x), 0, world.heights.length - 1)] || 0;
  const floor = ball => depth(ball.x) + ball.r;
  const byId = id => world.balls.find(ball => ball.id === id);
  const children = ball => world.balls.filter(other => other.supportId === ball.id);
  const radiusLimit = () => Math.max(0.5, Math.min(30, world.width / 2, (world.ceiling - 31) / 2));
  const touchY = (ball, other) => other.y + other.r + ball.r - 0.5;
  // The weight presses the snow together as soon as it lands.
  const stackY = (ball, other) => touchY(ball, other) - sink(ball.r, other.r);
  const fits = (ball, other) => {
    // A dragged lower ball cannot be supported by one of its own descendants.
    const visited = new Set([ball.id]);
    for (let support = other; support; support = byId(support.supportId)) {
      if (visited.has(support.id)) return false;
      visited.add(support.id);
    }
    return stackY(ball, other) + ball.r <= world.ceiling - 4;
  };
  function attach(ball, other) {
    ball.supportId = other.id;
    ball.x = other.x; ball.y = stackY(ball, other);
    ball.vx = ball.vy = 0;
    ball.grounded = false;
  }
  function slideOff(ball, other) {
    let root = other;
    while (root.supportId && byId(root.supportId)) root = byId(root.supportId);
    const reach = Math.max(root.r, other.r) + ball.r + 5;
    let direction = ball.x < root.x ? -1 : 1;
    if (root.x + direction * reach < ball.r || root.x + direction * reach > world.width - ball.r) direction *= -1;
    ball.supportId = null;
    ball.x = clamp(root.x + direction * reach, ball.r, world.width - ball.r);
    ball.y = Math.min(ball.y, world.ceiling - 4 - ball.r);
    ball.vx = direction * 80;
    ball.vy = Math.min(ball.vy, -25);
  }
  function resize(width) {
    const previous = world.heights;
    world.width = Math.max(1, Number(width) || 1);
    world.heights = new Float32Array(Math.ceil(world.width) + 1);
    baseline = new Float32Array(world.heights.length);
    const drift = (x, spread) => Math.exp(-((x / spread) ** 2));
    for (let x = 0; x < baseline.length; x++) {
      baseline[x] = 9 + 1.7 * Math.sin(x / 49) + 1.2 * Math.sin(x / 19)
        + 5 * drift(x - 18, 24) + 9 * drift(x - world.width + 27, 31)
        + 4 * drift(x - world.width + 59, 15) + 3.4 * Math.max(0, Math.sin(x / 37 - 2.6)) ** 6;
      world.heights[x] = x < previous.length ? previous[x] : baseline[x];
    }
    for (const ball of world.balls) {
      ball.r = Math.min(ball.r, radiusLimit());
      ball.x = clamp(ball.x, ball.r, Math.max(ball.r, world.width - ball.r));
      ball.y = Math.max(ball.y, floor(ball));
    }
    if (gesture) gesture.x = clamp(gesture.x, 0, world.width);
  }
  function dig(x, radius, amount) {
    let removed = 0;
    for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(world.heights.length - 1, Math.ceil(x + radius)); i++) {
      const cut = Math.min(world.heights[i], amount * Math.max(0, 1 - Math.abs(i - x) / (radius + 1)));
      world.heights[i] -= cut;
      removed += cut;
    }
    return removed;
  }
  function makeBall(x, r) {
    if (world.balls.length >= MAX_BALLS) {
      const oldest = world.balls.find(ball => !ball.held &&
        !ball.supportId && !children(ball).length && ball.grounded &&
        Math.abs(ball.vx) < 2 && ball.vy === 0);
      if (oldest) dissolve(oldest);
    }
    if (world.balls.length >= MAX_BALLS) return null;
    r = Math.min(r, radiusLimit());
    const ball = { id: nextId++, x: clamp(x, r, world.width - r), y: 0, r, vx: 0, vy: 0, held: true, supportId: null, grounded: false,
      roll: 0, rolling: false, rough: clump(nextId + x), loose: new Float32Array(SIDES).fill(1) };
    ball.y = floor(ball);
    world.balls.push(ball);
    return ball;
  }
  function down(x, y) {
    if (gesture || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    x = clamp(x, 0, world.width);
    // Prefer the upper ball when mobile hit areas overlap.
    const candidates = world.balls.filter(ball => Math.hypot(x - ball.x, y - ball.y) <= ball.r + 10)
      .sort((a, b) => b.y - a.y);
    let ball = candidates[0];
    const existing = !!ball;
    if (!ball && (y < -16 || y > depth(x) + 24)) return false;
    // A ball on its own can go back to rolling; one in a figure is lifted out.
    const lifted = existing && !(ball.grounded && !children(ball).length);
    gesture = { ball, x, y, startX: x, startY: y, offsetX: ball ? ball.x - x : 0, offsetY: ball ? ball.y - y : 0, distance: 0, lifted, existing, vx: 0, vy: 0, idle: 0, originalSupport: ball?.supportId ?? null, rollX: x };
    // A snow press stays empty until actual horizontal rolling collects snow.
    // Existing figures stay connected until the gesture becomes a drag.
    if (ball) ball.vx = ball.vy = 0;
    world.active = ball || null;
    return true;
  }
  function move(x, y, dt = 1 / 60) {
    if (!gesture || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const g = gesture;
    let ball = g.ball;
    x = clamp(x, 0, world.width);
    dt = clamp(Number(dt) || 1 / 60, 1 / 240, 0.12);
    const dx = x - g.x, dy = y - g.y;
    g.distance += Math.hypot(dx, dy);
    g.vx = clamp(dx / dt, -1400, 1400);
    g.vy = clamp(dy / dt, -1400, 1400);
    g.idle = 0;
    if (!ball) {
      if (Math.abs(x - g.startX) < 7 || Math.abs(y - g.startY) > 22 || y > depth(x) + 24 || y < -16) {
        g.x = x; g.y = y;
        return true;
      }
      ball = makeBall(g.startX, 5);
      if (!ball) { g.x = x; g.y = y; return true; }
      g.ball = ball;
      g.offsetY = ball.y - g.startY;
      world.active = ball;
    }
    if (g.existing && g.distance < 7) { g.x = x; g.y = y; return true; }
    ball.held = true;
    ball.supportId = null;
    ball.grounded = false;
    if (!g.lifted && y - g.startY > (g.existing ? 10 : 22)) g.lifted = true;
    ball.rolling = !g.lifted;
    if (!g.lifted) {
      let area = 0;
      const travel = x - g.rollX;
      const steps = Math.min(1000, Math.ceil(Math.abs(travel)));
      for (let i = 1; i <= steps; i++) area += dig(g.rollX + travel * i / steps, 2, 2.8);
      g.rollX = x;
      const before = ball.r;
      ball.r = Math.min(radiusLimit(), Math.sqrt(ball.r * ball.r + area * 1.35 / Math.PI));
      pack(ball, travel / ball.r, Math.max(0, ball.r / before - 1));
      ball.x = clamp(x + g.offsetX, ball.r, world.width - ball.r);
      ball.y = floor(ball);
    } else {
      ball.x = clamp(x + g.offsetX, ball.r, world.width - ball.r);
      ball.y = Math.max(floor(ball), Math.min(world.ceiling - 4 - ball.r, y + g.offsetY));
    }
    g.x = x; g.y = y;
    return true;
  }
  function deposit(center, radius, fraction = 1) {
    const spread = Math.max(32, radius * 3);
    const end = Math.min(world.heights.length - 1, Math.ceil(center + spread));
    for (let x = Math.max(0, Math.floor(center - spread)); x <= end; x++) {
      const profile = Math.max(0, 1 - ((x - center) / spread) ** 2);
      world.heights[x] = Math.min(27, world.heights[x] + radius * .32 * fraction * profile * profile);
    }
  }
  function dissolve(ball) {
    let root = ball;
    while (root.supportId && byId(root.supportId)) root = byId(root.supportId);
    const group = [];
    const collect = item => { group.push(item); children(item).forEach(collect); };
    collect(root);
    // A pressed top ball is detached while held; put it back in its group.
    if (!group.includes(ball)) group.push(ball);
    for (const item of group) deposit(item.x, item.r);
    world.balls = world.balls.filter(item => !group.includes(item));
  }
  function up() {
    if (!gesture) return false;
    const g = gesture, ball = g.ball;
    if (!ball) { gesture = null; world.active = null; return true; }
    if (g.distance < 7 && g.existing) {
      ball.supportId = g.originalSupport;
      let base = ball;
      while (base.supportId && byId(base.supportId)) base = byId(base.supportId);
      let top = base, count = 1;
      while (children(top).length) { top = children(top)[0]; count++; }
      const figures = world.balls.filter(b => b.grounded && children(b).length);
      const partner = figures.length === 2 && figures.includes(base)
        ? figures.find(b => b !== base) : null;
      if (count >= 3 || (partner && count === 2)) {
        dissolve(top);
        if (partner && world.onParting) {
          // Retire the entire stack from hit testing while it melts.
          const stack = [];
          for (let b = partner; b; b = children(b)[0]) stack.push(b);
          world.balls = world.balls.filter(b => !stack.includes(b));
          world.onParting(stack, base.x);
        }
      }
    }
    ball.held = ball.rolling = false;
    ball.vx = g.lifted && g.distance >= 7 && g.idle < 0.14 ? g.vx * 0.78 : 0;
    ball.vy = g.lifted && g.distance >= 7 && g.idle < 0.14 ? g.vy * 0.78 : 0;
    if (g.distance >= 7 && g.lifted && Math.abs(ball.vx) < 300 && ball.vy <= 120) {
      const target = world.balls.filter(other => other !== ball && !other.held &&
        (other.grounded || other.supportId) && !children(other).length &&
        Math.abs(ball.x - other.x) < Math.max(14, (ball.r + other.r) * 0.52) &&
        ball.y >= touchY(ball, other) - 14 && ball.y <= touchY(ball, other) + 16)
        .sort((a, b) => b.y - a.y)[0];
      if (target) {
        if (fits(ball, target)) attach(ball, target);
        else slideOff(ball, target);
      }
    }
    gesture = null;
    world.active = null;
    return true;
  }
  function cancel() {
    if (!gesture) return false;
    gesture.vx = gesture.vy = 0;
    gesture.idle = 1;
    // Cancellation releases gently and never activates the tap action.
    gesture.distance = Math.max(gesture.distance, 8);
    return up();
  }
  function tick(dt) {
    for (const ball of world.balls) {
      if (ball.held) continue;
      const support = byId(ball.supportId);
      if (support && !support.held) {
        if (fits(ball, support)) { attach(ball, support); continue; }
        slideOff(ball, support);
      }
      ball.supportId = null;
      const oldY = ball.y;
      ball.vy -= 650 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.y + ball.r > world.ceiling - 4) {
        ball.y = Math.max(floor(ball), world.ceiling - 4 - ball.r);
        if (ball.vy > 0) ball.vy *= -0.25;
      }
      if (ball.x < ball.r || ball.x > world.width - ball.r) {
        ball.x = clamp(ball.x, ball.r, world.width - ball.r);
        ball.vx *= -0.36;
      }
      if (ball.vy <= 0) {
        const supports = world.balls.filter(other => other !== ball && !other.held && (other.grounded || other.supportId) && other.y < oldY && !children(other).some(child => child !== ball))
          .sort((a, b) => b.y - a.y);
        for (const other of supports) {
          const top = touchY(ball, other);
          if (Math.abs(ball.x - other.x) < Math.max(14, (ball.r + other.r) * 0.52) && oldY >= top - 14 && ball.y <= top + 0.5 && Math.abs(ball.vx) < 300) {
            if (fits(ball, other)) attach(ball, other);
            else slideOff(ball, other);
            break;
          }
        }
      }
      if (!ball.supportId && ball.y <= floor(ball)) {
        ball.y = floor(ball);
        ball.roll += ball.vx * dt / ball.r;
        ball.vy = ball.vy < -100 ? -ball.vy * 0.2 : 0;
        ball.vx *= Math.exp(-8 * dt);
        if (Math.abs(ball.vx) < 2) ball.vx = 0;
        ball.grounded = ball.vy === 0;
      } else ball.grounded = false;
    }
    for (let i = 0; i < world.balls.length; i++) {
      for (let j = i + 1; j < world.balls.length; j++) {
        const a = world.balls[i], b = world.balls[j];
        if (a.held || b.held || a.supportId === b.id || b.supportId === a.id) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const distance = Math.hypot(dx, dy), overlap = a.r + b.r - distance;
        if (overlap <= 0) continue;
        // An invalid upper ball must slide away, never rest on collision correction.
        const upper = a.y > b.y ? a : b, lower = upper === a ? b : a;
        if (upper.y > lower.y + lower.r * 0.4 && !fits(upper, lower)) {
          slideOff(upper, lower);
          continue;
        }
        const nx = distance > 0.001 ? dx / distance : 1;
        const ny = distance > 0.001 ? dy / distance : 0;
        // Resting figures remain anchors when another ball hits them.
        const fixedA = a.supportId || children(a).length;
        const fixedB = b.supportId || children(b).length;
        if (fixedA && fixedB) continue;
        const shareA = fixedA ? 0 : fixedB ? 1 : 0.5;
        const shareB = 1 - shareA;
        a.x = clamp(a.x - nx * overlap * shareA, a.r, world.width - a.r);
        b.x = clamp(b.x + nx * overlap * shareB, b.r, world.width - b.r);
        a.y = Math.max(floor(a), a.y - ny * overlap * shareA);
        b.y = Math.max(floor(b), b.y + ny * overlap * shareB);
        const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (approach < 0) {
          const impulse = -approach * 1.2;
          a.vx -= nx * impulse * shareA; a.vy -= ny * impulse * shareA;
          b.vx += nx * impulse * shareB; b.vy += ny * impulse * shareB;
        }
      }
    }
  }
  function step(dt) {
    dt = clamp(Number(dt) || 0, 0, 0.1);
    if (gesture) gesture.idle += dt;
    for (const ball of world.balls) ball.r = Math.min(ball.r, radiusLimit());
    for (let x = 0; x < world.heights.length; x++) {
      // Tracks refill slowly; deposited mounds gradually settle to the same cap.
      const target = baseline[x];
      world.heights[x] += clamp(target - world.heights[x], -dt * 0.07, dt * 0.16);
    }
    const steps = Math.ceil(dt / (1 / 120));
    for (let i = 0; i < steps; i++) tick(dt / steps);
  }
  resize(initialWidth);
  return world;
}
