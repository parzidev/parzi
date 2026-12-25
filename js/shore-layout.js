// The old city from the water, as plain geometry. x runs right, y runs up from the quay.
const seeded = n => { const v = Math.sin(n * 91.7 + 47.3) * 24634.6345; return v - Math.floor(v); };
const spans = { suleymaniye: 60, galata: 16 };

// `clear` lists the stretches of shore that neither the clock nor the ferry hides.
export function layoutShore(width, clear) {
    const right = clear.length > 1 ? clear[clear.length - 1] : null;
    const marks = [], seats = {};
    let bridge = null;
    if (clear.length) {
        let [a, b] = clear[0];
        const roomy = right && right[1] - right[0] > 90;
        let maiden = right && (roomy ? right[0] + 22 : (right[0] + right[1]) / 2);
        if (!right && b - a > 60) { maiden = b - 20; b -= 44; }
        // One mosque opens the skyline on the third hill, Galata closes it by the ferry.
        const names = ['suleymaniye', 'galata'];
        const total = names.reduce((sum, name) => sum + spans[name], 0) + 4;
        const k = Math.max(.7, Math.min(1.12, (b - a) / total));
        if ((b - a) / total >= .8) marks.push({ name: 'suleymaniye', x: a + spans.suleymaniye * k / 2, y: 13, k, w: spans.suleymaniye * k });
        marks.push({ name: 'galata', x: b - spans.galata * k / 2, y: 11, k, w: spans.galata * k });
        const galata = marks[marks.length - 1];
        seats.parzi = { x: galata.x, y: galata.y + 36 * k, tier: 0, tower: true };
        if (maiden) {
            marks.push({ name: 'kizkulesi', x: maiden, y: -5, k: 1, w: 42 });
            seats.you = { x: maiden + 6, y: 18.6, tier: 0, tower: true };
        }
        if (roomy) {
            // Ortaköy keeps the other end, under the bridge.
            marks.push({ name: 'ortakoy', x: right[1] - 13, y: 3, k: 1, w: 30 });
            bridge = { tower: right[0] + 54, from: right[0] - 60, to: width };
        }
    }
    const rises = marks.filter(m => spans[m.name]);
    const hill = x => 9 + 2.5 * Math.sin(x / 47 + 1) + rises.reduce((sum, m) => sum + 7 * Math.exp(-(((x - m.x) / 42) ** 2)), 0);
    const near = (x, w, name) => marks.some(m => (!name || m.name === name) && x + w > m.x - m.w / 2 - 1 && x < m.x + m.w / 2 + 1);

    const houses = [], trees = [];
    const house = (tier, x, y, w, h, n) => {
        const cols = Math.max(1, Math.floor((w - 2) / 4.6)), rows = h >= 11 ? 2 : 1;
        const windows = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            windows.push({ x: x + w * (c + 1) / (cols + 1), y: y + h * (r + .52) / rows, tier });
        }
        houses.push({ tier, x, y, w, h, roof: tier ? 2 + seeded(n) * 1.5 : 2.5 + seeded(n) * 2, bay: !tier && seeded(n + 5) > .5, windows });
    };
    // Tight rooftops fill the slope between the monuments.
    for (let x = 8, i = 0; x < width - 16; i++) {
        const w = 7 + seeded(i + 210) * 7;
        if (!near(x, w)) {
            if (seeded(i + 200) > .32) house(1, x, hill(x) * .75, w, 6 + seeded(i + 220) * 3, i + 230);
            else trees.push({ x: x + 4, y: hill(x) * .75, h: 9 + seeded(i + 240) * 6, round: seeded(i + 250) > .45 });
        }
        x += w + seeded(i + 260) * 3;
    }
    // Yalis stand in the water along the front.
    for (let x = 5, i = 0; x < width - 18; i++) {
        const w = 12 + seeded(i) ** 1.5 * 17;
        house(0, x, 0, Math.min(w, width - 4 - x), 7 + seeded(i + 20) * 5.5, i + 40);
        x += w + 1.5;
        if (seeded(i + 60) > .6) { trees.push({ x: x + 3, y: 0, h: 11 + seeded(i + 80) * 6, round: seeded(i + 90) > .7 }); x += 7; }
        else x += seeded(i + 100) * 3;
    }
    // A window tucked behind a nearer roof can't belong to anybody.
    const covered = p => near(p.x, 0, 'kizkulesi') || houses.some(b => b.tier < p.tier && p.x > b.x - 3 && p.x < b.x + b.w + 3
        && p.y > b.y - 1 && p.y < b.y + b.h + b.roof + 2);
    const slots = houses.flatMap(b => b.windows).filter(p => !covered(p));
    return { hill, houses, trees, slots, marks, bridge, seats };
}

const hash = id => {
    let h = 2166136261;
    for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ h >>> 15, 2246822507);
    return ((h ^ h >>> 13) >>> 0) / 4294967296;
};

// He keeps Galata and the visitor keeps the Maiden's Tower. Everybody else gets a yali.
export function assignWindows({ slots, seats }, clear, ids) {
    const open = slots.filter(p => clear.some(([a, b]) => p.x >= a && p.x <= b));
    const taken = new Set(), result = new Map(Object.entries(seats));
    for (const id of ids) {
        const from = Math.floor(hash(id) * open.length);
        for (let i = 0; i < open.length; i++) {
            const p = open[(from + i) % open.length];
            if (taken.has(p)) continue;
            taken.add(p); result.set(id, p); break;
        }
    }
    return result;
}

const withArticle = new Set(['AE', 'BS', 'CD', 'CF', 'CZ', 'DO', 'GB', 'GM', 'KM', 'MV', 'NL', 'PH', 'SC', 'US']);
export function blinkLine(country, answered, owner) {
    if (owner) return answered ? 'he blinked back.' : 'that’s him. blink back.';
    let place = '';
    try { if (country) place = new Intl.DisplayNames(['en'], { type: 'region' }).of(country).toLowerCase(); } catch { /* No name, no place. */ }
    const who = place ? `someone in ${withArticle.has(country) ? 'the ' : ''}${place}` : 'someone over there';
    return `${who} blinked${answered ? ' back' : ''}.`;
}
