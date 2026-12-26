// Kedinin huyu: ne zaman göz kırpar, nereye bakar, ne zaman uyur.
// Zamanlar milisaniye. durum(an) sonucu doğrudan kareCiz'e verilir.

const UYKU = 25000;
const MUTLU = 2600;
const BAKMA = 4000;

export function kediHuyu(model, rastgele = Math.random) {
  const [yuzX, yuzY] = model.hareket.yuz;
  const arasi = (az, cok) => az + rastgele() * (cok - az);
  let sonIlgi = 0;
  let uyanis = -Infinity;
  let bakisAni = -Infinity;
  let bakis = [0, 0];
  let mutluBitis = -Infinity;
  let yildizAni = -Infinity;
  let kuyrukAni = -Infinity;
  let kirpma = 1800;
  let kulakAni = 5000;
  let kulak = 'kulakSol';

  const uyuyor = (an) => an - sonIlgi > UYKU;

  function ilgi(an) {
    if (uyuyor(an)) {
      uyanis = an;
      kulakAni = an;
      kirpma = an + 1500;
    }
    sonIlgi = an;
  }

  return {
    uyuyor,
    ilgi,
    basla(an) { sonIlgi = an; kirpma = an + 1800; kulakAni = an + 5000; },
    bak(x, y, an) {
      ilgi(an);
      const yon = (fark) => (Math.abs(fark) < 9 ? 0 : Math.sign(fark));
      bakis = [yon(x - yuzX), yon(y - yuzY)];
      bakisAni = an;
    },
    sev(an) { ilgi(an); mutluBitis = an + MUTLU; },
    yildizaDokun(an) { ilgi(an); yildizAni = an; bakis = [0, -1]; bakisAni = an; },
    kuyrugaDokun(an) { ilgi(an); kuyrukAni = an; bakis = [1, 1]; bakisAni = an; },

    durum(an) {
      const uykuda = uyuyor(an);
      const mutlu = an < mutluBitis;

      let goz = 'acik';
      if (an > kirpma + 200) kirpma = an + (rastgele() < 0.2 ? 250 : arasi(2500, 6000));
      if (an >= kirpma) goz = an - kirpma < 60 || an - kirpma > 140 ? 'yari' : 'kapali';
      if (an - uyanis < 500) goz = 'yari';
      if (mutlu) goz = 'mutlu';
      if (uykuda) goz = an - sonIlgi < UYKU + 900 ? 'yari' : 'kapali';

      if (an > kulakAni + 260) {
        kulakAni = an + arasi(5000, 12000);
        kulak = rastgele() < 0.5 ? 'kulakSol' : 'kulakSag';
      }
      const kulakta = an >= kulakAni && Math.floor((an - kulakAni) / 90) % 2 === 0 ? 1 : 0;

      const nefes = uykuda ? 5200 : 4200;
      const y = an - yildizAni;
      const k = an - kuyrukAni;
      return {
        goz,
        bakis: an - bakisAni < BAKMA ? bakis : [0, 0],
        uykuda,
        kafa: (an % nefes > nefes * 0.6 ? 1 : 0) + (uykuda ? 1 : 0),
        [kulak]: kulakta,
        biyik: mutlu && Math.floor(an / 100) % 2 ? 1 : 0,
        yildiz: y < 1800 ? 3.4 * Math.sin(y / 75) * (1 - y / 1800) : 0,
        kuyruk: k < 1500 ? 2.6 * Math.sin(k / 120) * (1 - k / 1500) : uykuda ? 0 : 1.5 * Math.sin(an / (mutlu ? 350 : 1100)),
      };
    },
  };
}
