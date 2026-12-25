import { Flight, DT, fly, LIMIT_WIND, WATER, HEIGHTS, randomizer, sibling } from './flight.mjs?v=7';
import { createScene, drawEdge, edgeCell, drawBrain, drawHistory } from './flight-scene.mjs?v=7';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene($('scene'), () => paint());
const worker = new Worker(new URL('./flight-worker.mjs?v=7', import.meta.url), { type: 'module' });
let lives = [], chosen = 0, following = true, learning = false, finished = false, round = 0, flights = 0;
let sky = { wind: 0, x: -13, y: 9, phase: .4 }, picked = false;
let count = 1, birds, boat, marks = [], running = false, held = false;
let clock = 0, carry = 0, rest = 0, last = 0, frame = 0, visible = true, tries = 0;

const life = () => lives[chosen];
const number = n => n.toLocaleString('en-US');
const wind = v => v ? `${Math.abs(v)} m/s ${v > 0 ? '→' : '←'}` : 'calm';

const rng = randomizer(Math.floor(Math.random() * 2 ** 31));

// The first crow has the brain itself. Each of the others has it with every number
// moved a little, the way tries are made in training.
function gather() {
  boat = new Flight(sky);
  birds = Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4, far = .95 * Math.sqrt(i);
    const f = new Flight({ ...sky, x: sky.x + Math.cos(angle) * far * 1.5, y: Math.max(-5, sky.y + Math.sin(angle) * far) });
    f.facing = sky.x > 0 ? -1 : 1;
    return { f, trail: [], wing: i * 7, seat: 0, sat: 0, brain: null };
  });
}
gather();
function release() {
  if (!life()) return;
  gather();
  birds.forEach((b, i) => { b.brain = i ? sibling(life().brain, rng) : life().brain; });
  rest = carry = 0; running = true;
  $('outcome').textContent = '';
  resume();
}
// Between visitors' own tries, the weather explores what the crow can nearly do.
function nextSky() {
  tries++;
  if (picked) { sky = { ...sky, phase: tries * 1.3 % 6.28 }; return; }
  const open = [];
  life().map.forEach((v, i) => { if (v >= .5) open.push(i); });
  const pick = open[Math.floor(Math.random() * open.length)];
  const y = pick === undefined ? 9 : HEIGHTS[Math.floor(pick / 21)];
  const speed = pick === undefined ? 0 : (pick % 21 - 10) * 3;
  sky = { wind: speed, y, x: Math.random() < .5 ? -13 : 13, phase: Math.random() * 6.28 };
  $('wind').value = speed; $('windValue').textContent = wind(speed);
}
const OUTCOME = {
  landed: f => f.touch < 1.2 ? 'landed, barely a sound' : 'landed',
  crashed: () => 'hit the funnel too hard', splashed: () => 'in the sea',
  lost: () => 'blown away', tired: () => 'ran out of breath',
};
function ended() {
  running = false; rest = 0;
  const lead = birds[0].f, landed = birds.filter(b => b.f.result === 'landed').length;
  $('outcome').textContent = count > 1 ? `${landed} of ${count} landed` : OUTCOME[lead.result](lead);
  $('score').textContent = fly(life().brain, sky).score.toFixed(1);
}
function story() {
  const l = life();
  if (!l) return '';
  if (!following && chosen < lives.length - 1) return `This is the same crow ${l.flights ? `after ${number(l.flights)} flights` : 'on its first day'}. Drag the slider to the end to come back to today.`;
  if (!l.round && !learning) return 'Its brain is 134 random numbers. It doesn’t know what wings are for, or that the sea is wet. Let it try once.';
  if (finished) return `It has stopped getting better. After ${number(flights)} flights it can land almost anywhere its wings can take it. Now try to beat it: turn up the wind, or drop it somewhere mean.`;
  if (l.reach < .03) return 'Mostly sea so far. It gets a few more points for falling closer to the ferry, and that is enough to start with.';
  if (l.reach < .3) return 'It has found the funnel. On quiet days, that is. Watch the map: the filled squares are the days it can handle.';
  if (l.reach < .55) return 'It leans into the wind now. Nobody told it to. Leaning just kept scoring better.';
  return 'It gets down in real storms now, on a funnel that won’t hold still. What’s left on the map is mostly the edges.';
}
function labels() {
  const l = life();
  if (!l) return;
  $('age').textContent = l.round ? `After ${number(l.flights)} flights` : 'Newborn';
  $('reach').textContent = `${Math.round(l.reach * 100)}%`;
  $('flights').textContent = number(flights);
  $('story').textContent = story();
  $('learn').textContent = learning ? 'Pause' : finished ? 'Finished' : round ? 'Keep learning' : 'Let it learn';
  $('learn').disabled = finished;
  $('title').textContent = `${count > 1 ? 'These crows' : 'This crow'} ${finished ? 'can' : 'can’t'} fly.`;
  $('crowsValue').textContent = count; $('flockNote').hidden = count < 2;
  $('life').max = lives.length - 1; $('life').value = chosen; $('life').disabled = lives.length < 2;
  $('lifeValue').textContent = l.round ? `round ${number(l.round)}` : 'first day';
}
function paint() {
  const l = life();
  scene.draw(boat, birds, { marks, clock, waiting: held });
  if (!l) return;
  drawBrain($('brain'), l.brain, birds[0].f);
}
function panels() {
  if (!life()) return;
  drawEdge($('edge'), life().map, sky);
  drawHistory($('history'), lives, round);
}
function tick(now) {
  frame = 0;
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
  last = now; clock += dt;
  for (const b of birds) {
    b.wing += dt * (8 + 52 * b.f.beat);
    if (b.f.result === 'landed') b.sat += dt;
    if (b.f.result === 'splashed') b.f.y = Math.max(WATER - 2, b.f.y - dt * 2);
  }
  if (running) {
    carry += dt;
    while (carry >= DT && running) {
      carry -= DT;
      boat.time += DT; boat.sea();
      for (const b of birds) {
        const { f } = b;
        if (f.result) continue;
        f.step(b.brain);
        b.trail.push({ x: f.x, y: f.y });
        if (Math.abs(f.vx) > 1.5) f.facing = Math.sign(f.vx);
        if (!f.result) continue;
        if (f.result === 'landed') { b.seat = birds.filter(o => o.f.result === 'landed').length - 1; b.sat = reduced.matches ? 1 : 0; }
        marks.push({ x: f.x, y: f.y, landed: f.result === 'landed' });
        if (marks.length > 40) marks.shift();
      }
      if (birds.every(b => b.f.result)) ended();
    }
  } else if (!held && birds[0].f.result) {
    rest += dt;
    boat.time += dt; boat.sea();
    if (rest > (birds.some(b => b.f.result === 'landed') ? 1.8 : 1) && (learning || finished) && !reduced.matches) { nextSky(); panels(); release(); }
  }
  paint();
  // Reduced motion shows only the flights somebody asked for.
  if (visible && !document.hidden && (!reduced.matches || running)) resume(); else last = 0;
}
function resume() { if (!frame) frame = requestAnimationFrame(tick); }

worker.onmessage = ({ data }) => {
  if (data.type === 'born') {
    lives = [data]; chosen = 0; following = true; round = flights = 0; marks = []; picked = false;
    sky = { wind: 0, x: -13, y: 9, phase: .4 };
    $('wind').value = 0; $('windValue').textContent = 'calm';
    gather(); running = false;
    $('outcome').textContent = ''; $('score').textContent = '—';
  } else if (data.type === 'better') {
    lives.push(data);
    if (following) chosen = lives.length - 1;
  } else { round = data.round; flights = data.flights; }
  if (data.type === 'done') { learning = false; finished = true; }
  labels(); panels(); paint(); resume();
};
worker.onerror = () => { $('story').textContent = 'The crow could not wake up in this browser.'; };
const born = () => worker.postMessage({ type: 'born', seed: Math.floor(Math.random() * 2 ** 31) });

$('learn').onclick = () => {
  learning = !learning;
  worker.postMessage({ type: learning ? 'learn' : 'pause' });
  if (learning && !running) { following = true; chosen = lives.length - 1; release(); }
  labels();
};
$('drop').onclick = () => { if (birds[0].f.result) nextSky(); panels(); release(); };
$('forget').onclick = () => { learning = finished = false; born(); };
$('wind').oninput = event => {
  picked = true;
  sky = { ...sky, wind: Number(event.target.value) };
  $('windValue').textContent = wind(sky.wind);
  panels(); release();
};
$('crows').oninput = event => {
  count = Number(event.target.value); marks = [];
  labels(); release();
};
$('life').oninput = event => {
  chosen = Number(event.target.value); following = chosen === lives.length - 1; marks = [];
  labels(); panels(); release();
};
$('edge').onclick = event => {
  const cell = edgeCell($('edge'), event.offsetX, event.offsetY);
  if (!cell) return;
  picked = true;
  sky = { ...cell, x: sky.x < 0 ? -13 : 13, phase: .4 };
  $('wind').value = cell.wind; $('windValue').textContent = wind(cell.wind);
  panels(); release();
  $('scene').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
};
const stage = $('scene');
function carryTo(event) {
  const rect = stage.getBoundingClientRect(), p = scene.toWorld(event.clientX - rect.left, event.clientY - rect.top);
  sky = { ...sky, x: Math.max(-19, Math.min(19, p.x)), y: Math.max(-4, Math.min(17, p.y)) };
  gather(); paint();
}
stage.onpointerdown = event => {
  if (event.button !== 0 || !life()) return;
  stage.setPointerCapture(event.pointerId);
  held = picked = true; running = false; stage.classList.add('holding'); carryTo(event); resume();
};
stage.onpointermove = event => { if (held) carryTo(event); };
stage.onpointerup = stage.onpointercancel = () => {
  if (!held) return;
  held = false; stage.classList.remove('holding'); panels(); release();
};

const buttons = document.querySelectorAll('button[data-theme]');
function theme(next) {
  if (next) { document.documentElement.dataset.theme = next; try { localStorage.setItem('mode', next); } catch {} }
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === document.documentElement.dataset.theme)));
  paint(); panels();
}
buttons.forEach(b => { b.onclick = () => theme(b.dataset.theme); });
$('limit').textContent = `${LIMIT_WIND.toFixed(1)} m/s`;
new ResizeObserver(() => { paint(); panels(); }).observe(document.querySelector('main'));
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) resume(); }).observe(document.querySelector('main'));
document.addEventListener('visibilitychange', resume);
theme(); born();
