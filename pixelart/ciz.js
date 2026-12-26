// Modeli piksel piksel renge çevirir. Tarayıcı ve Node'da aynı çalışır.

const say = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const karistir = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function gez({ x, y, satirlar }, is) {
  satirlar.forEach((satir, j) => [...satir].forEach((harf, i) => {
    if (harf !== '.') is(x + i, y + j, harf);
  }));
}

// Lambasız resim. Lambalar her karede bunun üstüne boyanır.
// suslu false ise yıldız, yay, kablo gibi süsler de çizilmez.
export function altResim(model, suslu = true) {
  const kare = Array.from({ length: model.boy }, () => Array(model.en).fill(null));
  for (const parca of model.parcalar) {
    if (suslu ? parca.sade : parca.sus) continue;
    gez(parca, (x, y, harf) => { kare[y][x] = say(parca.renkler[harf]); });
  }
  return kare;
}

// Parti ışığında her lamba sıradaki renge kendi anında, ara ton olmadan geçer.
// an: geçen milisaniye. null ise her lamba kendi renginde durur.
function lambaRengi(model, lamba, sira, an) {
  if (an === null) return lamba.renk;
  const renkler = Object.keys(model.lambaRenkleri);
  const kayma = (sira * 0.37) % 1;
  return renkler[(Math.floor(an / model.parti.sure + kayma) + sira * 2) % renkler.length];
}

export function lambaPikselleri(model, alt, an, is) {
  model.lambalar.forEach((lamba, sira) => {
    const { acik, kapali } = model.lambaRenkleri[lambaRengi(model, lamba, sira, an)];
    gez(lamba, (x, y, harf) => {
      const seviye = harf - 1;
      const sonuk = seviye < 3 ? say(kapali[seviye]) : alt[y][x];
      is(x, y, karistir(sonuk, say(acik[seviye]), lamba.isik));
    });
  });
}
