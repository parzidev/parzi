// Modeli ve kedinin o anki durumunu alır, 91 x 93 rengi verir. Tarayıcı ve Node'da aynı çalışır.

const say = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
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
  bakis: [0, 0],
};

function noktalar({ x, y, satirlar }) {
  return satirlar.flatMap((satir, j) => [...satir].flatMap((harf, i) => (harf === '.' ? [] : [[x + i, y + j, harf]])));
}

const icinde = (alan, x, y) => x >= alan.x[0] && x <= alan.x[1] && y >= alan.y[0] && y <= alan.y[1];

// Işık halka halka azalır; ara değer yok ki piksel art gibi dursun.
function isikHaritasi(model, x0, y0, menzil) {
  const harita = [];
  for (let y = 0; y < model.boy; y++) {
    for (let x = 0; x < model.en; x++) {
      const kalan = 1 - Math.hypot(x - x0, y - y0) / menzil;
      const guc = kalan > 0 ? Math.ceil(kalan * kalan * 6) / 6 : 0;
      if (guc) harita.push([y * model.en + x, guc]);
    }
  }
  return harita;
}

const orta = (n) => [n.reduce((t, p) => t + p[0], 0) / n.length, n.reduce((t, p) => t + p[1], 0) / n.length];

export function hazirla(model) {
  const parcalar = model.parcalar.map((parca) => {
    const renkler = Object.fromEntries(Object.entries(parca.renkler).map(([harf, hex]) => [harf, say(hex)]));
    return { ...parca, renkler, noktalar: noktalar(parca) };
  });
  const ton = (liste) => liste.map(say);
  const lambaRenkleri = Object.fromEntries(Object.entries(model.lambaRenkleri)
    .map(([ad, { acik, kapali }]) => [ad, { acik: ton(acik), kapali: ton(kapali) }]));
  const lambalar = model.lambalar.map((lamba) => {
    const n = noktalar(lamba);
    return { lamba, noktalar: n, harita: isikHaritasi(model, ...orta(n), model.gece.menzil) };
  });
  const yildiz = parcalar.find((parca) => parca.ad === 'yildiz');
  return {
    model,
    parcalar,
    lambaRenkleri,
    lambalar,
    yildizIsigi: yildiz && { renk: yildiz.renkler.o, harita: isikHaritasi(model, ...orta(yildiz.noktalar), model.gece.menzil) },
  };
}

// Parti ışığında her lamba sıradaki renge kendi anında, ara ton olmadan geçer.
function lambaRengi(model, lamba, sira, an) {
  if (an === null) return lamba.renk;
  const renkler = Object.keys(model.lambaRenkleri);
  const kayma = (sira * 0.37) % 1;
  return renkler[(Math.floor(an / model.parti.sure + kayma) + sira * 2) % renkler.length];
}

// Gözün içi (bebek ve parlama) baktığı yöne bir piksel kayar, arkasında kalan yer iris olur.
function gozCiz(parca, durum, koy) {
  const { x, y, renkler } = parca;
  const { k, t, s } = renkler;
  if (durum.goz === 'kapali' || durum.goz === 'mutlu') {
    const kavis = durum.goz === 'mutlu' ? [4, 3, 2, 2, 2, 3, 4] : [3, 4, 5, 5, 5, 4, 3];
    kavis.forEach((j, i) => koy(x + i, y + j, k));
    return;
  }
  const ic = new Map(parca.noktalar
    .filter(([px, py, harf]) => 'uip'.includes(harf) || (harf === 'k' && py > y + 2 && px > x && px < x + 6))
    .map(([px, py, harf]) => [`${px},${py}`, renkler[harf]]));
  for (const [px, py, harf] of parca.noktalar) {
    if (durum.goz === 'yari' && py < y + 3) continue;
    const kaynak = `${px - durum.bakis[0]},${py - durum.bakis[1]}`;
    const icte = ic.has(`${px},${py}`);
    koy(px, py, icte ? ic.get(kaynak) ?? (py < y + 3 ? t : s) : renkler[harf]);
  }
  if (durum.goz === 'yari') for (let i = 1; i < 6; i++) koy(x + i, y + 3, k);
}

export function kareCiz(hazir, verilen) {
  const durum = { ...SAKIN, ...verilen };
  const { model } = hazir;
  const { hareket } = model;
  const kare = Array(model.en * model.boy).fill(null);
  const parlar = new Uint8Array(kare.length); // karanlıkta kendi ışığı olan pikseller
  const koyucu = (dy, isikli) => (x, y, renk) => {
    if (x < 0 || y + dy < 0 || x >= model.en || y + dy >= model.boy) return;
    const yer = (y + dy) * model.en + x;
    kare[yer] = renk;
    parlar[yer] = isikli;
  };

  for (const parca of hazir.parcalar) {
    if (durum.suslu ? parca.sade : parca.sus) continue;
    const { ad, renkler } = parca;
    const kafada = ['kafa', 'biyik', 'yay', 'yildiz'].includes(ad) || ad.endsWith('goz');
    const koy = koyucu(kafada ? durum.kafa : 0, ad.endsWith('goz') || ad === 'yildiz' || ad === 'parilti' ? 1 : 0);
    if (ad.endsWith('goz')) {
      const deri = hazir.parcalar.find((p) => p.ad === 'kafa').renkler.o;
      const tuyKoy = koyucu(durum.kafa, 0);
      parca.noktalar.forEach(([x, y]) => tuyKoy(x, y, deri));
      if (durum.goz !== 'acik') { // kapanan gözün çevresindeki çizgiler kaş gibi durmasın
        for (let i = -1; i < 8; i++) for (let j = 0; j < 7; j++) tuyKoy(parca.x + i, parca.y + j, deri);
      }
      gozCiz(parca, durum, koy);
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
    if (hazir.yildizIsigi) isiklar.push({ ...hazir.yildizIsigi, isik: 0.7 });
    hazir.lambalar.forEach(({ lamba, noktalar: n, harita }, sira) => {
      const { acik, kapali } = hazir.lambaRenkleri[lambaRengi(model, lamba, sira, durum.an)];
      const { isik } = lamba;
      for (const [x, y, harf] of n) {
        const yer = y * model.en + x;
        const seviye = harf - 1;
        kare[yer] = karistir(seviye < 3 ? kapali[seviye] : kare[yer], acik[seviye], isik);
        if (isik > 0) parlar[yer] = 1;
      }
      if (isik > 0) isiklar.push({ renk: acik[1], harita, isik });
    });
  }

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
