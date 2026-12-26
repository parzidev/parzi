// Modeli ve kedinin o anki durumunu alır, verilen alanın renklerini verir. Tarayıcı ve Node'da aynı çalışır.

const say = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hafiza = new Map();
const renk = (hex) => {
  if (!hafiza.has(hex)) hafiza.set(hex, say(hex));
  return hafiza.get(hex);
};
const karistir = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export const SAKIN = {
  suslu: true,
  an: null, // parti ışığının anı; null ise her lamba kendi renginde
  gece: 0, // 0 gündüz, 1 ışık kapalı
  kafa: 0, // kafa kaç piksel aşağıda
  kuyruk: 0,
  yildiz: 0,
  kulakSol: 0,
  kulakSag: 0,
  biyik: 0,
  goz: 'acik', // acik, yari, kapali, mutlu
  bakis: [0, 0], // iki göz ayrı baksın diye bakisSag da verilebilir
  bebek: 'genis', // dar, genis
  tuy: null, // { k, o, a, b } kontur, tüy, kulak içi, bıyık; null ise modelin rengi
  gozRenk: null, // [sol, sağ] için { k, t, s }
  lamba: null, // (sira, an) => ({ renk, isik }) parti düzeninin yerine geçer
  yildizGucu: 1,
  arka: null, // kedinin arkasına çizim: (koy) => koy(x, y, '#renk', parlar)
  on: null, // önüne çizim; koy'un son değeri 1 ise PNG'de kediyle birlikte iner
};

function noktalar({ x, y, satirlar }) {
  return satirlar.flatMap((satir, j) => [...satir].flatMap((harf, i) => (harf === '.' ? [] : [[x + i, y + j, harf]])));
}

const icinde = (alan, x, y) => x >= alan.x[0] && x <= alan.x[1] && y >= alan.y[0] && y <= alan.y[1];

const kalan = (n, bol) => ((n % bol) + bol) % bol;

function battaniyeRengi(b, x, y) {
  const [arka, on] = b.y;
  if (y < arka || y > on + 2) return null;
  const yari = b.yari[0] + (b.yari[1] - b.yari[0]) * Math.min(1, (y - arka) / (on - arka));
  const uzak = Math.abs(x - b.orta);
  if (uzak > yari) return null;
  if (y > on) return kalan(x, 3) === 0 ? null : b.renkler.sacak;
  if (y === on || uzak > yari - 1) return b.renkler.kenar;
  const olcek = yari / b.yari[0];
  const u = kalan(Math.round((x - b.orta) / olcek) - 6, b.tekrar);
  const v = kalan(Math.round((y - arka) * 1.6 / olcek) - 3, b.tekrar);
  const seritte = (n) => b.serit.some(([bas, son]) => n >= bas && n <= son);
  const acikta = (n) => n >= b.acik[0] && n <= b.acik[1];
  if (seritte(u) && seritte(v)) return b.renkler.kesisim;
  if (seritte(u) || seritte(v)) return b.renkler.serit;
  return acikta(u) && acikta(v) ? b.renkler.acik : b.renkler.ara;
}

// Odanın (x, y) noktasındaki rengi. Tahtalar ileriden öne doğru açılır.
function odaRengi({ duvar, supurgelik, yer, battaniye }, x, y, ortaX) {
  const ustte = battaniyeRengi(battaniye, x, y);
  if (ustte) return ustte;
  if (y < supurgelik.y[0]) return duvar;
  if (y < yer.y) return supurgelik.renkler[y - supurgelik.y[0]];
  const olcek = 1 + (y - yer.y) / 40;
  const u = (x - ortaX) / olcek + yer.tahta / 2;
  const sira = Math.floor(u / yer.tahta);
  if (Math.floor((u - 1 / olcek) / yer.tahta) !== sira) return yer.aralik;
  return yer.renkler[kalan(sira, 2)];
}

// Işık halka halka azalır; ara değer yok ki piksel art gibi dursun.
function isikHaritasi(alan, x0, y0, menzil) {
  const harita = [];
  for (let y = 0; y < alan.boy; y++) {
    for (let x = 0; x < alan.en; x++) {
      const kalan = 1 - Math.hypot(x + alan.x - x0, y + alan.y - y0) / menzil;
      const guc = kalan > 0 ? Math.ceil(kalan * kalan * 6) / 6 : 0;
      if (guc) harita.push([y * alan.en + x, guc]);
    }
  }
  return harita;
}

const orta = (n) => [n.reduce((t, p) => t + p[0], 0) / n.length, n.reduce((t, p) => t + p[1], 0) / n.length];

// alan: çizilecek yer. Kedinin resmi (0, 0) ile (en, boy) arasındadır, oda dışına da taşar.
export function hazirla(model, alan = { x: 0, y: 0, en: model.en, boy: model.boy }) {
  const parcalar = model.parcalar.map((parca) => {
    const renkler = Object.fromEntries(Object.entries(parca.renkler).map(([harf, hex]) => [harf, hex === 'zemin' ? null : say(hex)]));
    return { ...parca, renkler, noktalar: noktalar(parca) };
  });
  const ton = (liste) => liste.map(say);
  const lambaRenkleri = Object.fromEntries(Object.entries(model.lambaRenkleri)
    .map(([ad, { acik, kapali }]) => [ad, { acik: ton(acik), kapali: ton(kapali) }]));
  const lambalar = model.lambalar.map((lamba) => {
    const n = noktalar(lamba);
    return { lamba, noktalar: n, harita: isikHaritasi(alan, ...orta(n), model.gece.menzil) };
  });
  const yildiz = parcalar.find((parca) => parca.ad === 'yildiz');
  const oda = Array.from({ length: alan.en * alan.boy }, (_, i) => say(
    odaRengi(model.mekan, i % alan.en + alan.x, Math.floor(i / alan.en) + alan.y, model.en / 2)));
  return {
    model,
    alan,
    oda,
    parcalar,
    lambaRenkleri,
    lambalar,
    yildizIsigi: yildiz && { renk: yildiz.renkler.o, harita: isikHaritasi(alan, ...orta(yildiz.noktalar), model.gece.menzil) },
  };
}

// Parti ışığında her lamba sıradaki renge kendi anında, ara ton olmadan geçer.
function lambaRengi(model, lamba, sira, an) {
  if (an === null) return lamba.renk;
  const renkler = Object.keys(model.lambaRenkleri);
  const kayma = (sira * 0.37) % 1;
  return renkler[(Math.floor(an / model.parti.sure + kayma) + sira * 2) % renkler.length];
}

// Göz bebeği baktığı yöne bir piksel kayar, dıştaki halka hep bütün kalır.
const BEBEK = {
  dar: [[2, 1, '.u.'], [2, 2, 'puu'], [2, 3, 'uuu'], [2, 4, 'uiu'], [2, 5, '.i.']],
  genis: [[1, 1, '.uuu.'], [1, 2, 'uppuu'], [1, 3, 'upuuu'], [1, 4, 'uuuiu'], [1, 5, '.iii.']],
};

function gozCiz(parca, renkler, durum, bakis, koy) {
  const { x, y } = parca;
  if (durum.goz === 'kapali' || durum.goz === 'mutlu') {
    const kavis = durum.goz === 'mutlu' ? [4, 3, 2, 2, 2, 3, 4] : [3, 4, 5, 5, 5, 4, 3];
    kavis.forEach((j, i) => koy(x + i, y + j, renkler.k));
    return;
  }
  const acik = (py) => durum.goz !== 'yari' || py >= y + 3;
  const yerler = new Set(); // halkanın içi
  const halkada = (i, j) => !parca.satirlar[j - 1]?.[i] || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (parca.satirlar[j + b]?.[i + a] ?? '.') === '.');
  for (const [px, py, harf] of parca.noktalar) {
    if (!halkada(px - x, py - y)) yerler.add(`${px},${py}`);
    if (acik(py)) koy(px, py, renkler[harf]);
  }
  for (const [i, j, satir] of BEBEK[durum.bebek]) {
    [...satir].forEach((harf, n) => {
      const px = x + i + n + bakis[0];
      const py = y + j + bakis[1];
      if (harf !== '.' && acik(py) && yerler.has(`${px},${py}`)) koy(px, py, renkler[harf]);
    });
  }
  if (durum.goz === 'yari') for (let i = 1; i < 6; i++) koy(x + i, y + 3, renkler.k);
}

// kedide verilirse kediye ve süslerine ait pikseller 1 olur; şeffaf PNG bununla ayrılır.
export function kareCiz(hazir, verilen, kedide = null) {
  const durum = { ...SAKIN, ...verilen };
  const { model, alan, oda } = hazir;
  const { hareket } = model;
  const kare = oda.slice();
  const tuy = durum.tuy && Object.fromEntries(Object.entries(durum.tuy).map(([harf, hex]) => [harf, renk(hex)]));
  const parlar = new Uint8Array(kare.length); // karanlıkta kendi ışığı olan pikseller
  const koyucu = (dy, isikli, kediden = 1) => (x, y, renk) => {
    const sutun = x - alan.x;
    const satir = y + dy - alan.y;
    if (sutun < 0 || satir < 0 || sutun >= alan.en || satir >= alan.boy) return;
    const yer = satir * alan.en + sutun;
    kare[yer] = renk ?? oda[yer];
    if (kedide) kedide[yer] = renk ? kediden : 0;
    parlar[yer] = isikli;
  };

  const nesneKoy = (x, y, hex, isikli = 0, kedinin = 0) => {
    const sutun = x - alan.x;
    const satir = y - alan.y;
    if (sutun < 0 || satir < 0 || sutun >= alan.en || satir >= alan.boy) return;
    const yer = satir * alan.en + sutun;
    kare[yer] = renk(hex);
    parlar[yer] = isikli;
    if (kedide && kedinin) kedide[yer] = 1;
  };
  durum.arka?.(nesneKoy);

  for (const parca of hazir.parcalar) {
    if (durum.suslu ? parca.sade : parca.sus) continue;
    const { ad } = parca;
    let { renkler } = parca;
    if (tuy && ['kafa', 'govde', 'kuyruk'].includes(ad)) renkler = tuy;
    if (tuy && ad === 'biyik') renkler = { b: tuy.b };
    if (tuy && parca.sade) renkler = { ...renkler, k: tuy.k, c: tuy.o };
    const kafada = ['kafa', 'biyik', 'yay', 'yildiz'].includes(ad) || ad.endsWith('goz');
    const koy = koyucu(kafada ? durum.kafa : 0, ad.endsWith('goz') || (ad === 'yildiz' && durum.yildizGucu > 0) ? 1 : 0, ad === 'golge' ? 0 : 1);
    if (ad.endsWith('goz')) {
      const deri = (tuy ?? hazir.parcalar.find((p) => p.ad === 'kafa').renkler).o;
      const sagda = ad.startsWith('sag');
      const ozel = durum.gozRenk?.[sagda ? 1 : 0];
      if (ozel) renkler = { ...renkler, ...Object.fromEntries(Object.entries(ozel).map(([harf, hex]) => [harf, renk(hex)])) };
      const tuyKoy = koyucu(durum.kafa, 0);
      parca.noktalar.forEach(([x, y]) => tuyKoy(x, y, deri));
      for (let i = -1; i < 8; i++) for (let j = 0; j < 7; j++) tuyKoy(parca.x + i, parca.y + j, deri);
      gozCiz(parca, renkler, durum, sagda ? durum.bakisSag ?? durum.bakis : durum.bakis, koy);
      continue;
    }
    for (const [x, y, harf] of parca.noktalar) {
      let dx = 0;
      if (ad === 'kafa') {
        if (icinde(hareket.kulakSol, x, y)) dx = -durum.kulakSol;
        else if (icinde(hareket.kulakSag, x, y)) dx = durum.kulakSag;
      } else if (ad === 'kuyruk' && y < hareket.kuyrukKok) {
        dx = Math.round(durum.kuyruk * (hareket.kuyrukKok - y) / 14);
      } else if (ad === 'yay' || ad === 'yildiz') {
        dx = Math.round(durum.yildiz * Math.min(1, (hareket.yildizKok - y) / 14));
      } else if (ad === 'biyik') {
        dx = x < hareket.yuz[0] ? -durum.biyik : durum.biyik;
      }
      koy(x + dx, y, renkler[harf]);
    }
  }

  const isiklar = [];
  if (durum.suslu) {
    if (hazir.yildizIsigi) isiklar.push({ ...hazir.yildizIsigi, isik: 0.7 * durum.yildizGucu });
    hazir.lambalar.forEach(({ lamba, noktalar: n, harita }, sira) => {
      const ozel = lamba.isik > 0 ? durum.lamba?.(sira, durum.an ?? 0) : null;
      const { acik, kapali } = hazir.lambaRenkleri[ozel?.renk ?? lambaRengi(model, lamba, sira, durum.an)];
      const isik = ozel?.isik ?? lamba.isik;
      for (const [x, y, harf] of n) {
        const yer = (y - alan.y) * alan.en + x - alan.x;
        const seviye = harf - 1;
        // Siyah tüyde ışımanın rengi modelde yazılı, açık tüyde ise tüyle karışır.
        kare[yer] = tuy && seviye > 2
          ? karistir(kare[yer], acik[1], isik * (seviye === 3 ? 0.5 : 0.25))
          : karistir(seviye < 3 ? kapali[seviye] : kare[yer], acik[seviye], isik);
        if (isik > 0) parlar[yer] = tuy && seviye > 2 ? 0 : 1;
        if (kedide) kedide[yer] = 1;
      }
      if (isik > 0) isiklar.push({ renk: acik[1], harita, isik });
    });
  }

  durum.on?.(nesneKoy);

  if (!durum.gece) return kare;

  // Renkler toplanınca grileşir; her pikselde en yakın lambanın rengi baskın çıkar.
  const gelen = new Float32Array(kare.length * 3);
  const agirlik = new Float32Array(kare.length);
  const enGuclu = new Float32Array(kare.length);
  for (const { renk, harita, isik } of isiklar) {
    for (const [yer, guc] of harita) {
      const g = guc * isik;
      const pay = g ** 4;
      const soluk = Math.min(...renk) * 0.7; // rengi canlandır
      for (let i = 0; i < 3; i++) gelen[yer * 3 + i] += (renk[i] - soluk) / 255 * pay;
      agirlik[yer] += pay;
      enGuclu[yer] = Math.max(enGuclu[yer], g);
    }
  }
  return kare.map((renk, yer) => {
    if (parlar[yer]) return renk;
    const karanlik = renk.map((v, i) => {
      const isik = agirlik[yer] ? gelen[yer * 3 + i] / agirlik[yer] * enGuclu[yer] : 0;
      return Math.min(255, Math.round(v * (model.gece.oda[i] + isik * 0.7) + isik * 16));
    });
    return karistir(renk, karanlik, durum.gece);
  });
}
