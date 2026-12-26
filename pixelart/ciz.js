// Modeli piksel piksel renge çevirir. Tarayıcı ve Node'da aynı çalışır.

const say = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const karistir = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function gez({ x, y, satirlar }, is) {
  satirlar.forEach((satir, j) => [...satir].forEach((harf, i) => {
    if (harf !== '.') is(x + i, y + j, harf);
  }));
}

// Lambasız resim. Lambalar her karede bunun üstüne boyanır.
export function altResim(model) {
  const kare = Array.from({ length: model.boy }, () => Array(model.en).fill(null));
  for (const parca of model.parcalar) {
    gez(parca, (x, y, harf) => { kare[y][x] = say(parca.renkler[harf]); });
  }
  return kare;
}

// Parti ışığında renkler lambadan lambaya kayar, parlaklık da dalga gibi geçer.
// an: geçen milisaniye. null ise her lamba kendi renginde durur.
function hal(model, lamba, sira, an) {
  if (an === null) return { once: lamba.renk, sonra: lamba.renk, gecis: 0, isik: lamba.isik };
  const renkler = Object.keys(model.lambaRenkleri);
  const adim = an / model.parti.sure;
  const tam = Math.floor(adim);
  const renk = (n) => renkler[(((n - sira) % renkler.length) + renkler.length) % renkler.length];
  return {
    once: renk(tam),
    sonra: renk(tam + 1),
    gecis: Math.max(0, (adim - tam - 0.6) / 0.4),
    isik: lamba.isik * (0.775 + 0.225 * Math.cos((adim - sira) * Math.PI / 2)),
  };
}

export function lambaPikselleri(model, alt, an, is) {
  model.lambalar.forEach((lamba, sira) => {
    const { once, sonra, gecis, isik } = hal(model, lamba, sira, an);
    const a = model.lambaRenkleri[once];
    const b = model.lambaRenkleri[sonra];
    const ton = (tur, i) => karistir(say(a[tur][i]), say(b[tur][i]), gecis);
    const yanik = a.acik.map((_, i) => ton('acik', i));
    const sonuk = a.kapali.map((_, i) => ton('kapali', i));
    gez(lamba, (x, y, harf) => {
      const seviye = harf - 1;
      is(x, y, karistir(sonuk[seviye] ?? alt[y][x], yanik[seviye], isik));
    });
  });
}
