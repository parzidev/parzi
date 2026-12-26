import assert from 'node:assert/strict';
import test from 'node:test';
import model from '../pixelart/siyah-kedi.js';
import { hazirla, kareCiz } from '../pixelart/ciz.js';
import { kediHuyu } from '../pixelart/davranis.js';

const hazir = hazirla(model);
const tam = (kare) => kare.length === model.en * model.boy
  && kare.every((renk) => renk?.length === 3 && renk.every((v) => Number.isInteger(v) && v >= 0 && v <= 255));

test('every pose fills every pixel, day and night, dressed and plain', () => {
  for (const goz of ['acik', 'yari', 'kapali', 'mutlu']) {
    for (const suslu of [true, false]) {
      for (const gece of [0, 0.5, 1]) {
        for (const yon of [-1, 1]) {
          assert.ok(tam(kareCiz(hazir, {
            goz, suslu, gece, an: 900, kafa: 2, kuyruk: 2.6 * yon, yildiz: 3.4 * yon, bakis: [yon, -yon], kulakSol: 1, kulakSag: 1, biyik: 1,
          })));
        }
      }
    }
  }
});

test('the cat falls asleep when ignored and wakes when touched', () => {
  const huy = kediHuyu(model, () => 0.5);
  huy.basla(0);
  assert.equal(huy.durum(100).goz, 'acik');
  assert.equal(huy.durum(27000).goz, 'kapali');
  huy.ilgi(27100);
  assert.equal(huy.durum(27200).goz, 'yari');
  assert.equal(huy.durum(27800).goz, 'acik');
});

test('the cat looks towards the pointer, then ahead again', () => {
  const huy = kediHuyu(model, () => 0.5);
  huy.basla(0);
  huy.bak(0, 90, 100);
  assert.deepEqual(huy.durum(200).bakis, [-1, 1]);
  assert.deepEqual(huy.durum(5000).bakis, [0, 0]);
});

test('petting closes the eyes happily for a moment', () => {
  const huy = kediHuyu(model, () => 0.5);
  huy.basla(0);
  huy.sev(100);
  assert.equal(huy.durum(500).goz, 'mutlu');
  assert.notEqual(huy.durum(3000).goz, 'mutlu');
});

test('only the cat is marked for the transparent download', () => {
  const kedide = new Uint8Array(model.en * model.boy);
  kareCiz(hazir, { suslu: false }, kedide);
  const yer = (x, y) => kedide[y * model.en + x];
  assert.equal(yer(48, 30), 1); // alın
  assert.equal(yer(80, 55), 1); // kuyruk
  assert.equal(yer(5, 5), 0); // duvar
  assert.equal(yer(26, 79), 0); // gölge
  assert.equal(yer(48, 6), 0); // çıkarılan yıldız
  kareCiz(hazir, {}, kedide);
  assert.equal(yer(48, 6), 1);
});

test('a lamp that is off does not light the dark room', () => {
  const ac = kareCiz(hazir, { gece: 1 });
  const eski = model.lambalar.map((lamba) => lamba.isik);
  model.lambalar.forEach((lamba) => { lamba.isik = 0; });
  const kapa = kareCiz(hazir, { gece: 1 });
  model.lambalar.forEach((lamba, i) => { lamba.isik = eski[i]; });
  const toplam = (kare) => kare.flat().reduce((t, v) => t + v, 0);
  assert.ok(toplam(ac) > toplam(kapa) * 1.1);
});
