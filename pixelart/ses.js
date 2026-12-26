// Sesler tarayıcıda üretilir, dosya yok. İlk tıklamadan önce hiçbir şey çalmaz.
let baglam = null;
let calanlar = [];

function hazirla() {
  baglam ??= new (window.AudioContext ?? window.webkitAudioContext)();
  if (baglam.state === 'suspended') baglam.resume();
  return baglam;
}

function calsin(dugum, bas, bit) {
  dugum.start(bas);
  dugum.stop(bit);
  calanlar.push(dugum);
  dugum.onended = () => { calanlar = calanlar.filter((d) => d !== dugum); };
}

export function nota(frekans, gecikme = 0, sure = 300) {
  const b = hazirla();
  const bas = b.currentTime + gecikme / 1000;
  const bit = bas + sure / 1000;
  const osilator = b.createOscillator();
  const guc = b.createGain();
  osilator.type = 'triangle';
  osilator.frequency.value = frekans;
  guc.gain.setValueAtTime(0.0001, bas);
  guc.gain.linearRampToValueAtTime(0.16, bas + 0.012);
  guc.gain.exponentialRampToValueAtTime(0.0001, bit);
  osilator.connect(guc).connect(b.destination);
  calsin(osilator, bas, bit);
}

// Mırıltı: saniyede 25 kez açılıp kapanan boğuk hışırtı, nefesle kabarır.
export function mirla(sure = 2600) {
  const b = hazirla();
  const bas = b.currentTime;
  const bit = bas + sure / 1000;
  const tampon = b.createBuffer(1, b.sampleRate, b.sampleRate);
  const veri = tampon.getChannelData(0);
  for (let i = 0; i < veri.length; i++) veri[i] = Math.random() * 2 - 1;
  const hisirti = b.createBufferSource();
  hisirti.buffer = tampon;
  hisirti.loop = true;
  const suzgec = b.createBiquadFilter();
  suzgec.type = 'lowpass';
  suzgec.frequency.value = 220;
  const titreme = b.createGain();
  titreme.gain.value = 0.5;
  const motor = b.createOscillator();
  const derinlik = b.createGain();
  motor.frequency.value = 25;
  derinlik.gain.value = 0.5;
  motor.connect(derinlik).connect(titreme.gain);
  const guc = b.createGain();
  guc.gain.setValueAtTime(0, bas);
  guc.gain.linearRampToValueAtTime(0.5, bas + 0.4);
  guc.gain.linearRampToValueAtTime(0.25, bas + sure / 2000);
  guc.gain.linearRampToValueAtTime(0.5, bit - 0.6);
  guc.gain.linearRampToValueAtTime(0, bit);
  hisirti.connect(suzgec).connect(titreme).connect(guc).connect(b.destination);
  calsin(hisirti, bas, bit);
  calsin(motor, bas, bit);
}

export function sus() {
  calanlar.forEach((dugum) => { try { dugum.stop(); } catch { /* zaten durmuş */ } });
  calanlar = [];
}
