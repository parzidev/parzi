// Modeli piksel piksel renge çevirir. Tarayıcı ve Node'da aynı çalışır.

const say = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const karistir = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function gez({ x, y, satirlar }, is) {
  satirlar.forEach((satir, j) => [...satir].forEach((harf, i) => {
    if (harf !== '.') is(x + i, y + j, harf);
  }));
}

export function pikseller(model) {
  const kare = Array.from({ length: model.boy }, () => Array(model.en).fill(null));

  for (const parca of model.parcalar) {
    gez(parca, (x, y, harf) => { kare[y][x] = say(parca.renkler[harf]); });
  }

  for (const lamba of model.lambalar) {
    const { acik, kapali } = model.lambaRenkleri[lamba.renk];
    gez(lamba, (x, y, harf) => {
      const seviye = harf - 1;
      const sonuk = seviye < 3 ? say(kapali[seviye]) : kare[y][x];
      const yanik = say(acik[seviye]);
      kare[y][x] = sonuk ? karistir(sonuk, yanik, lamba.isik) : yanik;
    });
  }
  return kare;
}
