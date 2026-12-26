// Yirmi sürpriz. Her biri "ne kadar zaman geçti" sorusuna göre çizilir, durum saklamaz.
// Süreli olanlar bitince kendiliğinden kaybolur, ayar olanlar tekrar seçilene kadar kalır.

export const SURPRIZLER = [
  { id: 'gun', ad: 'Bir gün geçsin', sure: 12000 },
  { id: 'ay', ad: 'Bu geceki ay', sure: 9000 },
  { id: 'diskar', ad: 'Dışarıda kar' },
  { id: 'karga', ad: 'Pencereye karga', sure: 10000 },
  { id: 'fare', ad: 'Fare geçti', sure: 7000 },
  { id: 'lazer', ad: 'Lazer', sure: 15000 },
  { id: 'yumak', ad: 'Yün yumağı', sure: 7000 },
  { id: 'kelebek', ad: 'Burnunda kelebek', sure: 11000 },
  { id: 'hapsu', ad: 'Hapşu', sure: 3200 },
  { id: 'kesinti', ad: 'Elektrik kesildi', sure: 7000 },
  { id: 'melodi', ad: 'Lambalar çalsın', sure: 13200 },
  { id: 'ses', ad: 'Mırıltı sesi' },
  { id: 'pati', ad: 'Görünmez kedi', sure: 9000 },
  { id: 'duzen', ad: 'Işık düzeni' },
  { id: 'kurk', ad: 'Kürk değiştir' },
  { id: 'goz', ad: 'Göz rengi' },
  { id: 'gozluk', ad: 'Havalı kedi', sure: 9000 },
  { id: 'ruya', ad: 'Rüyasına bak', sure: 14000 },
  { id: 'fisek', ad: 'Yılbaşı gecesi', sure: 14000 },
  { id: 'odakar', ad: 'Odaya kar yağsın', sure: 16000 },
];
const SURE = Object.fromEntries(SURPRIZLER.map(({ id, sure }) => [id, sure]));

const KURKLER = [
  { ad: 'Siyah' },
  { ad: 'Sarman', tuy: { k: '#8a4516', o: '#d9853b', a: '#f3c58d', b: '#fff3df' }, goz: ['yesil', 'yesil'] },
  { ad: 'Van kedisi', tuy: { k: '#a3978a', o: '#f4eee4', a: '#dc9550', b: '#a3978a' }, goz: ['mavi', 'kehribar'] },
  { ad: 'Gri', tuy: { k: '#3f4653', o: '#7d8696', a: '#b3bac6', b: '#e8ebf0' }, goz: ['kehribar', 'kehribar'] },
];
const GOZLER = {
  kehribar: { k: '#c16925', t: '#e38538', s: '#f6bb4a' },
  yesil: { k: '#4c7a35', t: '#79ad4b', s: '#b6e06a' },
  mavi: { k: '#3565a8', t: '#5ca3f5', s: '#a5dcff' },
};
const GOZ_SIRASI = [null, ['yesil', 'yesil'], ['mavi', 'mavi'], ['mavi', 'kehribar']];
const DUZENLER = ['parti', 'kovalamaca', 'kalp', 'sabit'];

// Jingle Bells nakaratı (James Pierpont, 1857). [nota, vuruş]
const NOTALAR = [
  ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', 0.5], ['E', 4],
  ['F', 1], ['F', 1], ['F', 1.5], ['F', 0.5], ['F', 1], ['E', 1], ['E', 1], ['E', 0.5], ['E', 0.5], ['E', 1], ['D', 1], ['D', 1], ['E', 1], ['D', 2], ['G', 2],
];
const FREKANS = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
const VURUS = 380;
export const MELODI = NOTALAR.reduce((liste, [nota, vurus]) => {
  const bas = liste.length ? liste.at(-1).bas + liste.at(-1).sure : 0;
  return [...liste, { frekans: FREKANS[nota], bas, sure: vurus * VURUS }];
}, []);

const rasgele = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const sinirla = (v, az = 0, cok = 1) => Math.min(cok, Math.max(az, v));
const mod = (n, b) => ((n % b) + b) % b;
const hex = (renk) => `#${renk.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const karis = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function resim(koy, satirlar, renkler, x, y, { ters = false, isikli = 0, kedinin = 0, icinde = () => true } = {}) {
  satirlar.forEach((satir, j) => {
    const harfler = ters ? [...satir].reverse() : [...satir];
    harfler.forEach((harf, i) => {
      if (harf !== '.' && harf !== ' ' && icinde(x + i, y + j)) koy(x + i, y + j, renkler[harf], isikli, kedinin);
    });
  });
}

// ---- Pencere: İstanbul'un saati, mevsime göre gün uzunluğu, gerçek ay evresi ----

const CAM = { x: [4, 20], y: [9, 39] };
const camda = (x, y) => x >= CAM.x[0] && x <= CAM.x[1] && y >= CAM.y[0] && y <= CAM.y[1] && x !== 12 && y !== 24;
const GECE = [[17, 22, 46], [35, 42, 76]];
const GUNDUZ = [[120, 183, 224], [190, 224, 238]];
const ALACA = [[104, 88, 142], [240, 150, 96]];

export function istanbul(ms) {
  const t = new Date(ms + 3 * 3600000);
  const yilBasi = Date.UTC(t.getUTCFullYear(), 0, 1);
  return {
    saat: t.getUTCHours() + t.getUTCMinutes() / 60,
    gun: Math.floor((t.getTime() - yilBasi) / 86400000) + 1,
    ay: t.getUTCMonth() + 1,
    ayinGunu: t.getUTCDate(),
  };
}

// 0 yeni ay, 0.5 dolunay
export const ayEvresi = (ms) => mod((ms / 86400000 + 2440587.5 - 2451550.1) / 29.530588853, 1);

export function gunes(saat, gun) {
  const uzunluk = 12.1 + 2.95 * Math.sin(2 * Math.PI * (gun - 80) / 365);
  const dogus = 13.05 - uzunluk / 2;
  const batis = 13.05 + uzunluk / 2;
  const kala = Math.min(saat - dogus, batis - saat); // saat olarak ufkun üstünde kalma
  return { dogus, batis, aydinlik: sinirla(kala / 1.2 + 0.5), alaca: sinirla(1 - Math.abs(kala) / 1.1), yol: (saat - dogus) / uzunluk };
}

const SEHIR = { 4: 34, 5: 34, 6: 33, 7: 34, 8: 35, 9: 35, 10: 34, 11: 33, 12: 33, 13: 35, 14: 34, 15: 28, 16: 25, 17: 22, 18: 25, 19: 28, 20: 35 };
const KULE_BALKON = [14, 20];

function pencere(koy, { ms, saat, kar, an, sahne, t }) {
  const { gun } = istanbul(ms);
  const g = gunes(saat, gun);
  const cerceve = '#f0dfc6';
  for (let y = 6; y <= 42; y++) for (let x = 1; x <= 23; x++) koy(x, y, x === 1 || x === 23 || y === 6 ? '#845640' : cerceve);
  for (let x = 0; x <= 24; x++) { koy(x, 42, '#f7ebd7'); koy(x, 43, '#c9a27f'); koy(x, 44, '#845640'); }

  const gok = (y) => {
    const bant = Math.floor((y - CAM.y[0]) / 6) / 5;
    const temel = karis(karis(GECE[0], GECE[1], bant), karis(GUNDUZ[0], GUNDUZ[1], bant), g.aydinlik);
    return karis(temel, karis(ALACA[0], ALACA[1], bant), g.alaca * 0.8);
  };
  const isikli = 1; // dışarısı odanın ışığından etkilenmez
  for (let y = CAM.y[0]; y <= CAM.y[1]; y++) for (let x = CAM.x[0]; x <= CAM.x[1]; x++) if (camda(x, y)) koy(x, y, hex(gok(y)), isikli);
  const camKoy = (x, y, renk) => { if (camda(x, y)) koy(x, y, renk, isikli); };

  if (g.aydinlik < 0.35) {
    for (let i = 0; i < 13; i++) {
      if (Math.floor(an / 700 + i * 3) % 9) camKoy(4 + Math.floor(rasgele(i) * 17), 9 + Math.floor(rasgele(i + 40) * 20), i % 3 ? '#8b93bd' : '#f5edd0');
    }
    const evre = ayEvresi(ms);
    const buyuk = sahne === 'ay';
    const r = buyuk ? 4.4 : 2.5;
    const [mx, my] = buyuk ? [8, 16] : [8, 14];
    for (let j = -5; j <= 5; j++) {
      const yari = Math.sqrt(Math.max(0, r * r - j * j));
      for (let i = -5; i <= 5; i++) {
        if (i * i + j * j > r * r) continue;
        const sinir = yari * Math.cos(2 * Math.PI * evre);
        const aydin = evre < 0.5 ? i >= sinir : i <= -sinir;
        if (aydin || buyuk) camKoy(mx + i, my + j, aydin ? ((i * 3 + j * 5) % 7 === 2 ? '#d8cda6' : '#f8f0cf') : '#2b325a');
      }
    }
  } else {
    const gx = Math.round(4 + sinirla(g.yol) * 16);
    const gy = Math.round(30 - Math.sin(sinirla(g.yol) * Math.PI) * 17);
    resim(camKoy, ['.o.', 'ooo', '.o.'], { o: g.alaca > 0.4 ? '#ffd08a' : '#fff2b0' }, gx - 1, gy - 1);
  }

  if (sahne === 'fisek') fisekler(camKoy, t);

  const golge = hex(karis([24, 26, 46], [92, 108, 128], g.aydinlik));
  for (let x = CAM.x[0]; x <= CAM.x[1]; x++) for (let y = SEHIR[x]; y <= CAM.y[1]; y++) camKoy(x, y, golge);
  for (let x = KULE_BALKON[0]; x <= KULE_BALKON[1]; x++) camKoy(x, 29, golge);
  if (g.aydinlik < 0.6) [[5, 36], [7, 37], [10, 36], [16, 31], [18, 31], [17, 35], [14, 37]].forEach(([x, y]) => camKoy(x, y, '#f6c25c'));

  if (kar) {
    for (let i = 0; i < 34; i++) {
      const hiz = 0.005 + rasgele(i + 9) * 0.006;
      const y = CAM.y[0] + Math.floor(mod(rasgele(i) * 31 + an * hiz, 31));
      camKoy(CAM.x[0] + Math.floor(mod(rasgele(i + 70) * 17 + Math.sin(an / 900 + i) * 1.5, 17)), y, '#ffffff');
    }
    for (let x = CAM.x[0]; x <= CAM.x[1]; x++) camKoy(x, SEHIR[x], '#eef3f8');
    for (let x = 1; x <= 23; x++) if (x % 7 !== 3) koy(x, 41, '#ffffff', isikli);
  }
}

function fisekler(koy, t) {
  const renkler = ['#f1704a', '#faf158', '#80ccfa', '#b6f084', '#f59ad0'];
  for (let i = 0; i < 16; i++) {
    const s = t - i * 820;
    if (s < 0 || s > 1900) continue;
    const x = 6 + Math.floor(rasgele(i + 3) * 13);
    const y = 12 + Math.floor(rasgele(i + 21) * 10);
    if (s < 500) { koy(x, Math.round(34 - (34 - y) * s / 500), '#fff2b0'); continue; }
    const r = Math.min(6, (s - 500) / 110);
    for (let k = 0; k < 12; k++) {
      if (s > 1300 && (k + Math.floor(s / 100)) % 2) continue;
      const aci = k * Math.PI / 6;
      const renk = renkler[i % renkler.length];
      koy(Math.round(x + Math.cos(aci) * r), Math.round(y + Math.sin(aci) * r + (s - 500) / 700), s > 1500 ? '#fff2b0' : renk);
      if (k % 2) koy(Math.round(x + Math.cos(aci) * r / 2), Math.round(y + Math.sin(aci) * r / 2), renk);
    }
  }
}

// ---- Çizimler ----

const KARGA = { konuk: ['...kk..', '..kkkgg', '.kkkk..', 'kkkkk..', 'kkkk...', '..g.g..'], uc1: ['k.....k', '.kk.kk.', '..kkkgg', '...k...'], uc2: ['.......', '..kkkgg', '.kkkk..', 'k....k.'] };
const FARE = [['.......gg.', '..gggggggk', '.gggggggp.', 'p.g....g..'], ['.......gg.', '..gggggggk', 'pgggggggp.', '...g..g...']];
const KELEBEK = [['aa...aa', 'abakaba', 'aabkbaa', '.abkba.', '.aa.aa.'], ['.a...a.', '.aakaa.', '..bkb..', '..aka..', '..a.a..']];
const BALIK = ['..aaaa...a', '.aaaaaa.aa', 'aakaaaaaa.', '.aaaaaa.aa', '..aaaa...a'];
const GOZLUK = [
  'rrrrrrrrrr....rrrrrrrrrr',
  'rlwwlllllrrrrrrlwwlllllr',
  'rlwllllllr....rlwllllllr',
  'rllllllllr....rllllllllr',
  'rllllllllr....rllllllllr',
  'rllllllllr....rllllllllr',
  '.rllllllr......rllllllr.',
  '..rrrrrr........rrrrrr..',
];
const PATI = ['k.k', '.k.', 'kkk'];

export function surprizKutusu(model, { simdi = () => Date.now(), rastgele = Math.random } = {}) {
  const [yuzX, yuzY] = model.hareket.yuz;
  let aktif = null;
  let sonraki = 40000;
  const ayar = { diskar: false, ses: false, duzen: 0, kurk: 0, goz: 0 };
  const tepe = new Map(); // kar kedinin üstünde biriksin diye her sütunun en üst pikseli
  for (const parca of model.parcalar.filter(({ ad }) => ['kafa', 'govde', 'kuyruk'].includes(ad))) {
    parca.satirlar.forEach((satir, j) => [...satir].forEach((harf, i) => {
      if (harf !== '.') tepe.set(parca.x + i, Math.min(tepe.get(parca.x + i) ?? Infinity, parca.y + j));
    }));
  }

  const yon = (x, y) => [x - yuzX, y - yuzY].map((fark) => (Math.abs(fark) < 9 ? 0 : Math.sign(fark)));

  function tetikle(id, an) {
    if (SURE[id]) {
      aktif = { id, bas: an };
      return null;
    }
    aktif = null;
    if (id === 'diskar') { ayar.diskar = !ayar.diskar; return ayar.diskar ? 'Dışarıda kar var' : 'Kar durdu'; }
    if (id === 'ses') { ayar.ses = !ayar.ses; return ayar.ses ? 'Ses açık, kediyi sev' : 'Ses kapalı'; }
    if (id === 'duzen') { ayar.duzen = (ayar.duzen + 1) % DUZENLER.length; return `Işıklar: ${DUZENLER[ayar.duzen]}`; }
    if (id === 'kurk') { ayar.kurk = (ayar.kurk + 1) % KURKLER.length; ayar.goz = 0; return KURKLER[ayar.kurk].ad; }
    if (id === 'goz') { ayar.goz = (ayar.goz + 1) % GOZ_SIRASI.length; return `Gözler: ${(GOZ_SIRASI[ayar.goz] ?? ['kendi rengi']).filter((g, i, l) => l.indexOf(g) === i)
      .map((g) => (g === 'yesil' ? 'yeşil' : g)).join(' ve ')}`; }
    return null;
  }

  // Kendi haline bırakılınca arada bir küçük bir şey olur.
  function kendiliginden(an) {
    const { ay, ayinGunu, saat } = istanbul(simdi());
    if (!aktif && ay === 1 && ayinGunu === 1 && saat < 0.2) { tetikle('fisek', an); return; }
    if (an < sonraki) return;
    if (!aktif) tetikle(['karga', 'fare', 'kelebek', 'pati', 'hapsu'][Math.floor(rastgele() * 5)], an);
    sonraki = an + 45000 + rastgele() * 45000;
  }

  function durum(an, temel, { alan, imlec = null }) {
    if (aktif && an - aktif.bas >= SURE[aktif.id]) aktif = null;
    const id = aktif?.id;
    const t = aktif ? an - aktif.bas : 0;
    const d = { ...temel };
    const ms = simdi();
    const arka = [];
    const on = [];

    let { saat } = istanbul(ms);
    // Oda karanlıksa dışarısı da gece olsun.
    if (temel.gece > 0.5 && gunes(saat, istanbul(ms).gun).aydinlik > 0.2) saat = 23;
    if (id === 'gun') saat = mod(saat + t / SURE.gun * 24, 24);
    if (['ay', 'fisek', 'kesinti'].includes(id)) saat = 0;
    arka.push((koy) => pencere(koy, { ms, saat, kar: ayar.diskar, an, sahne: id, t }));

    const kurk = KURKLER[ayar.kurk];
    if (kurk.tuy) d.tuy = kurk.tuy;
    const gozler = GOZ_SIRASI[ayar.goz] ?? kurk.goz;
    if (gozler) d.gozRenk = gozler.map((ad) => GOZLER[ad]);

    const duzen = DUZENLER[ayar.duzen];
    if (duzen === 'sabit') d.an = null;
    if (duzen === 'kovalamaca') d.lamba = (sira) => ({ isik: mod(Math.floor(an / 130) - sira, 7) < 2 ? 1 : 0.1 });
    if (duzen === 'kalp') {
      const v = an % 1200;
      d.lamba = () => ({ renk: 'kirmizi', isik: v < 150 || (v > 300 && v < 480) ? 1 : 0.35 });
    }

    // Kedi uyumuyorsa olan bitene bakar.
    const bak = (x, y) => { if (!['kapali', 'mutlu'].includes(d.goz)) { d.goz = 'acik'; d.bakis = yon(x, y); } };
    const sol = alan.x;
    const sag = alan.x + alan.en;

    if (id === 'gun' || id === 'ay' || id === 'fisek') bak(10, 15);

    if (id === 'karga') {
      const kanat = Math.floor(an / 120) % 2 ? KARGA.uc1 : KARGA.uc2;
      const renkler = { k: '#0c0d14', g: '#6d6f7a' };
      let x = 12;
      if (t < 1500) x = -4 + t / 1500 * 9;
      else if (t > 8200) x = 5 + (t - 8200) / 1800 * 18;
      const ucuyor = t < 1500 || t > 8200;
      const y = ucuyor ? 30 - Math.round(Math.sin(Math.min(1, (t < 1500 ? 1500 - t : t - 8200) / 1500) * 1.5) * 10) : 36;
      arka.push((koy) => resim(koy, ucuyor ? kanat : KARGA.konuk, renkler, ucuyor ? Math.round(x) : 5, ucuyor ? y : 36, {
        isikli: 1, ters: !ucuyor && Math.floor(t / 1300) % 3 === 1, icinde: ucuyor ? camda : (px, py) => py <= 41 && px >= 2,
      }));
      bak(8, 36);
      if (Math.floor(t / 700) % 3 === 0) { d.kulakSol = 1; }
    }

    if (id === 'fare') {
      // Pencerenin altında bir an durur, sonra kedinin arkasından kaçar.
      const x = Math.round(t < 2200 ? sol - 12 + t / 2200 * (22 - sol) : t < 3600 ? 10 : 10 + (t - 3600) / 3400 * (sag + 4 - 10));
      const kosu = t >= 2200 && t < 3600 ? 0 : Math.floor(t / 90) % 2;
      arka.push((koy) => resim(koy, FARE[kosu], { g: '#8b8791', k: '#1c1920', p: '#e3a3a0' }, x, 57));
      bak(x + 5, 60);
      d.kuyruk = 2 * Math.sin(an / 140);
    }

    if (id === 'lazer') {
      const [x, y] = imlec ?? [45 + Math.sin(t / 700) * 40, 72 + Math.sin(t / 430) * 14];
      const [lx, ly] = [Math.round(x), Math.round(y)];
      on.push((koy) => {
        resim(koy, ['.rrr.', 'rrwrr', 'rwwwr', 'rrwrr', '.rrr.'], { r: '#ff2a2a', w: '#ffd0c8' }, lx - 2, ly - 2, { isikli: 1 });
      });
      bak(lx, ly);
      d.kuyruk = 2.2 * Math.sin(an / 110);
    }

    if (id === 'yumak') {
      const yol = sinirla(t / 6000);
      const x = sol - 6 + (1 - (1 - yol) ** 1.6) * (alan.en + 14);
      on.push((koy) => {
        for (let i = sol; i < x - 3; i++) koy(i, 90 + Math.round(Math.sin(i / 5) * 1.2), '#c43d3a');
        const aci = x / 4;
        for (let j = -4; j <= 4; j++) {
          for (let i = -4; i <= 4; i++) {
            if (i * i + j * j > 18) continue;
            const u = i * Math.cos(aci) + j * Math.sin(aci);
            const kenar = i * i + j * j > 12;
            koy(Math.round(x) + i, 87 + j, kenar ? '#8a2526' : mod(Math.round(u), 3) === 0 ? '#a83232' : '#e0564e');
          }
        }
      });
      bak(x, 87);
    }

    if (id === 'kelebek') {
      const gel = sinirla(t / 4000);
      const git = sinirla((t - 7500) / 3500);
      const konuk = gel === 1 && git === 0;
      let x = 86 - 42 * gel - 60 * git;
      let y = 6 + 30 * gel - 40 * git;
      if (!konuk) { x += Math.sin(t / 260) * 4; y += Math.sin(t / 170) * 3; }
      if (konuk) y += d.kafa ?? 0;
      const kanat = Math.floor(t / (konuk ? 420 : 110)) % 2;
      on.push((koy) => resim(koy, KELEBEK[kanat], { a: '#5ca3f5', b: '#f6bb4a', k: '#2a2030' }, Math.round(x), Math.round(y), { isikli: 1 }));
      if (konuk) {
        d.goz = 'acik';
        d.bakis = [1, 1];
        d.bakisSag = [-1, 1];
      } else bak(x, y);
    }

    if (id === 'hapsu') {
      if (t < 900) { d.goz = Math.floor(t / 220) % 2 ? 'yari' : 'acik'; d.bakis = [0, -1]; d.kafa = 0; } else if (t < 1250) { d.goz = 'kapali'; d.kafa = 3; } else if (t < 1900) d.goz = 'yari';
      if (t >= 900) {
        const s = t - 900;
        d.yildiz = 4 * Math.sin(s / 70) * Math.max(0, 1 - s / 2200);
        d.biyik = Math.floor(s / 80) % 2;
        d.lamba = (sira) => ({ isik: s < 350 ? 0 : rasgele(sira + Math.floor(s / 120)) < s / 1600 ? 1 : 0 });
        if (s < 600) on.push((koy) => { for (let i = 0; i < 12; i++) koy(Math.round(47 + (rasgele(i) - 0.5) * s / 11), Math.round(44 + rasgele(i + 5) * s / 45), '#e8f4ff'); });
      }
    }

    if (id === 'kesinti') {
      const s = t - 4200; // lambalar tek tek geri gelir
      d.gece = t < 6600 ? 1 : temel.gece ?? 0;
      d.lamba = (sira) => ({ isik: s > sira * 95 ? 1 : 0 });
      d.yildizGucu = s > 2100 ? 1 : 0;
      if (t < 300) d.gece = Math.floor(t / 70) % 2;
      if (t > 900 && t < 3800) { d.goz = t % 1500 < 160 ? 'kapali' : 'acik'; d.bakis = [[-1, 0], [1, 0], [0, 0]][Math.floor((t - 900) / 1000) % 3]; }
    }

    if (id === 'melodi') {
      const nota = MELODI.findIndex(({ bas, sure }) => t >= bas && t < bas + sure);
      const calan = nota >= 0 && t - MELODI[nota].bas < MELODI[nota].sure * 0.8;
      const renkler = Object.keys(model.lambaRenkleri);
      const ses = nota >= 0 ? Object.values(FREKANS).indexOf(MELODI[nota].frekans) : 0;
      d.lamba = (sira) => ({ renk: renkler[sira % 5], isik: calan && sira % 5 === ses ? 1 : 0.08 });
      d.kafa = nota >= 0 ? nota % 2 : 0;
      d.kuyruk = nota % 2 ? 2 : -2;
      if (d.goz !== 'kapali') d.goz = 'mutlu';
    }

    if (id === 'pati') {
      const adim = 9;
      const son = t / 6000 * alan.en;
      arka.push((koy) => {
        for (let i = 0; i * adim < alan.en; i++) {
          const yas = son - i * adim;
          if (yas < 0 || yas > alan.en * 0.45) continue;
          resim(koy, PATI, { k: '#6b412f' }, sol + i * adim, i % 2 ? 62 : 59);
        }
      });
      if (t < 6500) bak(sol + son, 62);
      d.kulakSol = Math.floor(t / 400) % 4 === 0 ? 1 : 0;
      d.kulakSag = Math.floor(t / 400) % 4 === 2 ? 1 : 0;
    }

    if (id === 'gozluk') {
      const y = t < 1500 ? Math.round(-10 + 42 * t / 1500) : t > 8000 ? Math.round(32 - 45 * (t - 8000) / 1000) : 32;
      const takili = y === 32;
      on.push((koy) => resim(koy, GOZLUK, { r: '#e14c35', l: '#12131c', w: '#80ccfa' }, 36, y + (d.kafa ?? 0), { kedinin: takili ? 1 : 0 }));
      if (!takili) bak(47, y < 20 ? 0 : 36);
      else d.lamba = (sira) => ({ isik: (Math.floor(t / 260) + sira) % 2 ? 1 : 0.15 });
    }

    if (id === 'ruya' || (!id && temel.uykuda)) {
      d.goz = 'kapali';
      d.kafa = 1 + (an % 5200 > 3100 ? 1 : 0);
      d.kuyruk = 0;
      const s = id ? t : an;
      if (s > 700) {
        on.push((koy) => {
          const icte = (x, y) => ((x - 77) / 13) ** 2 + ((y - 14) / 9) ** 2 <= 1;
          for (let y = 4; y <= 24; y++) {
            for (let x = 63; x <= 91; x++) {
              if (icte(x, y)) koy(x, y, '#fffaf0', 1);
              else if (icte(x + 1, y) || icte(x - 1, y) || icte(x, y + 1) || icte(x, y - 1)) koy(x, y, '#9f775c', 1);
            }
          }
          resim(koy, ['oo', 'oo'], { o: '#fffaf0' }, 68, 26, { isikli: 1 });
          koy(66, 29, '#fffaf0', 1);
          const kare = Math.floor(s / 4000) % 3;
          const sal = Math.round(Math.sin(s / 400));
          const ic = { isikli: 1, icinde: icte };
          if (kare === 0) resim(koy, BALIK, { a: '#5f9fd0', k: '#1c1920' }, 72 + Math.round(Math.sin(s / 700) * 2), 12 + sal, ic);
          if (kare === 1) resim(koy, FARE[Math.floor(s / 150) % 2], { g: '#8b8791', k: '#1c1920', p: '#e3a3a0' }, 72, 13, ic);
          if (kare === 2) resim(koy, ['.o.o.', 'ooooo', 'ooooo', '.ooo.', '..o..'], { o: '#e14c35' }, 75, 12 + sal, ic);
        });
      }
    }

    if (id === 'odakar') {
      const tane = Math.round(alan.en * 0.9);
      const silk = t > 12500;
      const birikim = silk ? 0 : Math.floor(t / 3200);
      on.push((koy) => {
        const durgun = sinirla((SURE.odakar - t) / 2500);
        for (let i = 0; i < tane * durgun; i++) {
          const y = alan.y + mod(rasgele(i) * alan.boy + t * (0.012 + rasgele(i + 300) * 0.014), alan.boy);
          const giris = alan.y + t * 0.03; // yukarıdan başlasın
          if (y > giris) continue;
          koy(Math.floor(sol + mod(rasgele(i + 900) * alan.en + Math.sin(t / 800 + i) * 2, alan.en)), Math.floor(y), '#ffffff');
        }
        for (const [x, y] of tepe) {
          const kafada = y < 47;
          for (let k = 0; k < birikim - (rasgele(x) < 0.4 ? 1 : 0); k++) koy(x, y - k + (kafada ? d.kafa ?? 0 : 0), k ? '#ffffff' : '#dfe9f2', 0, 1);
          if (silk && t < 13600) {
            const s = t - 12500;
            koy(Math.round(x + (x - 48) * s / 500 * rasgele(x + 2)), Math.round(y + s * s / 14000 - s / 60 * rasgele(x)), '#ffffff');
          }
        }
      });
      if (silk && t < 13600) { d.goz = 'kapali'; d.kulakSol = Math.floor(t / 70) % 2; d.kulakSag = 1 - d.kulakSol; d.yildiz = 3 * Math.sin(t / 60); d.biyik = d.kulakSol; } else if (t < 12500) bak(48, 0);
    }

    d.arka = (koy) => arka.forEach((is) => is(koy));
    d.on = (koy) => on.forEach((is) => is(koy));
    return d;
  }

  return { ayar, tetikle, kendiliginden, durum, aktif: () => aktif?.id ?? null, dur() { aktif = null; } };
}
