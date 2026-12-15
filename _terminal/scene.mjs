const WIDTH = 76;
const HEIGHT = 21;
const LOOP = 84;

function ascii(value, limit = WIDTH) {
  return String(value ?? '').replace(/[^\x20-\x7e]/g, '').slice(0, limit);
}

function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function weatherText(weather) {
  if (!weather) return 'weather --';
  const code = number(weather.code);
  const condition = code === 0 ? 'clear' : code <= 3 && code !== null ? 'cloudy'
    : [45, 48].includes(code) ? 'fog' : isRain(code) ? 'rain'
    : [71, 73, 75, 77, 85, 86].includes(code) ? 'snow' : 'weather --';
  const temp = number(weather.temp);
  const wind = number(weather.wind);
  return `${temp === null ? '--' : Math.round(temp)} C  ${condition}  wind ${wind === null ? '--' : wind.toFixed(1)} m/s`;
}

function isRain(code) {
  return [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code);
}

function percent(value) {
  const n = number(value);
  return n === null ? '--' : `${Math.round(Math.max(0, Math.min(100, n)))}%`;
}

function uptime(value) {
  const n = number(value);
  if (n === null || n < 0) return '--';
  return `${Math.floor(n / 86400)}d ${Math.floor(n / 3600) % 24}h ${Math.floor(n / 60) % 60}m`;
}

/** A 14-second scene at six frames per second. Pure, printable ASCII only. */
export function renderFrame({ tick = 0, now = new Date(), weather = null, stats = null, quote = '' } = {}) {
  const phase = ((Math.floor(number(tick) ?? 0) % LOOP) + LOOP) % LOOP;
  const canvas = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(' '));
  const put = (x, y, text) => {
    if (y < 0 || y >= HEIGHT) return;
    for (const [i, char] of [...ascii(text)].entries()) {
      if (x + i >= 0 && x + i < WIDTH) canvas[y][x + i] = char;
    }
  };
  const date = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date(0);
  // Istanbul is UTC+3 year-round; avoid host timezone and ICU dependencies.
  const clock = new Date(date.getTime() + 3 * 3600000).toISOString().slice(11, 19);
  put(2, 0, 'parzi / software engineer');
  put(2, 1, 'github.com/parzidev  .  me@parzi.dev');
  put(2, 3, `ISTANBUL  ${clock}    ${weatherText(weather)}`);

  if (isRain(weather?.code)) {
    for (let y = 5; y < 11; y++) {
      for (let x = 3; x < WIDTH - 2; x++) {
        if ((x * 7 + y * 11 - phase * 3 + 840) % 29 === 0) put(x, y, "'");
      }
    }
  }

  // Galata, the Karakoy roofs and the domes across the water.
  put(16, 5, '|');
  put(15, 6, '/^\\');
  put(14, 7, '/___\\');
  put(14, 8, '|: :|');
  put(14, 9, '|_:_|');
  put(3, 10, '__/\\___/\\__|___|__/\\___/\\___');
  put(14, 10, '|___|');
  put(49, 6, 'i             i');
  put(49, 7, '|      .      |');
  put(48, 8, '/|\\');
  put(55, 8, '/ \\');
  put(62, 8, '/|\\');
  put(48, 9, '_|_');
  put(54, 9, '/___\\');
  put(62, 9, '_|_');
  put(35, 10, '___/\\___|__|_[]_[]_[]_|__|____/\\___');

  // A crow approaches Galata, settles, then speaks once per cycle.
  if (phase < 20) {
    const x = Math.round(66 - phase * 52 / 19);
    put(x, 4, phase % 6 < 3 ? '\\_o_/' : '/-o-\\');
  } else {
    put(15, 4, '(_>');
  }

  // Long low hull, two passenger decks and twin funnels: Sehir Hatlari.
  const ferryX = 9 + Math.floor(phase * 25 / LOOP);
  const bob = phase % 24 < 12 ? 0 : 1;
  // Water goes behind the vessel. Reflection drifts a cell every three frames.
  const ripple = Math.floor(phase / 3) % 4;
  const drift = ripple <= 2 ? ripple : 1;
  put(2, 16, '~  ~     .  ~      .     ~       .   ~      .     ~      .   ~    .   ~');
  put(7 + drift, 17, '.   -  .       --     .    -       .      --    .       -    .');
  const ferry = [
    '          _  _       |',
    '      ___|_||_|______|__',
    '     /_[]_[]_[]_[]_[]___\\',
    ' ___/ [] [] [] [] [] []  \\___',
    ' \\_________________________/',
  ];
  ferry.forEach((line, i) => put(ferryX, 11 + i + bob, line));
  put(Math.max(2, ferryX - 6), 16 + bob, '~ ~~~  ~~~~~~  ~~~~~~~~~~~~~~~~~');
  const spoken = ascii(quote, 60).trim();
  if (phase >= 26 && spoken) put(2, 18, `crow: "${spoken}"`);
  put(2, 20, `server  cpu ${percent(stats?.cpu_percent)}  ram ${percent(stats?.ram_percent)}  disk ${percent(stats?.disk_percent)}  up ${uptime(stats?.uptime_seconds)}`);
  return canvas.map(row => row.join(''));
}
