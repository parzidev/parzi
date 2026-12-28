// What is falling on Istanbul right now, from Open-Meteo.
(() => {
  const forced = new URLSearchParams(location.search).get('w');
  const kinds = { clear: 0, partly: .4, cloud: 1, fog: .9, drizzle: .95, rain: 1, storm: 1, snow: .95 };
  const names = { clear: 'clear', partly: 'partly cloudy', cloud: 'overcast', fog: 'fog', drizzle: 'drizzle', rain: 'rain', storm: 'thunderstorm', snow: 'snow' };
  const kindOf = code => code === 0 || code === 1 ? 'clear' : code === 2 ? 'partly' : code === 3 ? 'cloud' : code < 50 ? 'fog' : code < 60 ? 'drizzle' : code >= 95 ? 'storm' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow' : 'rain';
  const describe = (kind, cover, temperature, wind) => ({ kind, name: names[kind], cover: cover ?? kinds[kind], temperature, wind });
  window.readWeather = async apply => {
    if (forced in kinds) return apply(describe(forced, kinds[forced], null, 14));
    async function read() {
      try {
        const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.02&longitude=28.98&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&timezone=Europe%2FIstanbul', { signal: AbortSignal.timeout(9000) });
        const { current } = await res.json();
        if (!Number.isFinite(current?.temperature_2m)) return;
        apply(describe(kindOf(current.weather_code), current.cloud_cover / 100, Math.round(current.temperature_2m), current.wind_speed_10m));
      } catch { /* A clear sky is drawn until the next reading. */ }
    }
    await read();
    setInterval(read, 900000);
  };
  window.createWeather = canvas => {
    const ctx = canvas.getContext('2d'), drops = Array.from({ length: 420 }, (_, i) => [Math.random(), Math.random(), .35 + Math.random() * .65, i]);
    let w = 1, h = 1, empty = true;
    return {
      resize(width, height) {
        w = width; h = height;
        const ratio = Math.min(1.5, devicePixelRatio || 1);
        canvas.width = w * ratio; canvas.height = h * ratio; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); empty = true;
      },
      draw(t, still) {
        const now = window.weather, kind = now?.kind, falling = ['drizzle', 'rain', 'storm', 'snow'].includes(kind);
        if (!falling && kind !== 'fog') { if (!empty) { ctx.clearRect(0, 0, w, h); empty = true; } return; }
        if (!empty && (still || kind === 'fog' && Math.floor(t * 8) === this.beat)) return;
        this.beat = Math.floor(t * 8);
        ctx.clearRect(0, 0, w, h); empty = false;
        const dark = window.mood.dark, lean = Math.min(.5, (now.wind || 0) / 60);
        if (kind === 'fog') {
          for (let i = 0; i < 5; i++) {
            const y = h * (.36 + i * .085), drift = Math.sin(t * .05 + i * 1.7) * w * .06, bank = ctx.createLinearGradient(0, y - h * .11, 0, y + h * .11);
            const color = dark ? '118,146,152' : '235,238,228';
            bank.addColorStop(0, `rgba(${color},0)`); bank.addColorStop(.5, `rgba(${color},.36)`); bank.addColorStop(1, `rgba(${color},0)`);
            ctx.fillStyle = bank; ctx.fillRect(-w * .1 + drift, y - h * .11, w * 1.2, h * .22);
          }
          return;
        }
        const count = Math.round(drops.length * (kind === 'drizzle' ? .3 : 1) * Math.min(1, w / 1100 + .25));
        if (kind === 'snow') {
          ctx.fillStyle = dark ? '#f4f1e2' : '#ffffff';
          for (const [a, b, size, i] of drops.slice(0, count)) {
            const y = (b + t * .045 * (.5 + size)) % 1, x = (a + y * lean + Math.sin(t * .6 + i) * .008 + 1) % 1;
            ctx.globalAlpha = .4 + size * .55; ctx.beginPath(); ctx.arc(x * w, y * h, size * 2.7, 0, 7); ctx.fill();
          }
        } else {
          ctx.strokeStyle = dark ? '#c3d8d8' : '#f3f7ee'; ctx.lineWidth = 1; ctx.globalAlpha = dark ? .34 : .5; ctx.beginPath();
          for (const [a, b, size] of drops.slice(0, count)) {
            const y = (b + t * 1.25 * (.6 + size * .6)) % 1, x = (a + y * lean + 1) % 1, length = 9 + size * 20;
            ctx.moveTo(x * w, y * h); ctx.lineTo(x * w + lean * length * .7, y * h + length);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
  };
})();
