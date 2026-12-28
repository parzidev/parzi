// The real sun over Istanbul decides every colour in the print.
// Preview: ?t=21:30 sets the clock, ?w=rain|snow|fog|cloud|clear sets the weather.
(() => {
  const query = new URLSearchParams(location.search), rad = Math.PI / 180;
  // Keyed by solar altitude in degrees.
  const plates = [
    { at: -13, sky: ['#061320', '#0a1d2d', '#0f2c3d', '#184152', '#275462'], cloud: '#2f5563', cloudAlpha: .34,
      hills: ['#1c4252', '#173949', '#12303f', '#0e2735'], bridge: '#3f6671', birds: '#0b2230',
      water: ['#1f4b5a', '#143b4b', '#0a2836', '#041722'], glint: ['#a9c4bd', '#f3edcf'], glintAlpha: .62,
      tint: '#07202f', tintAlpha: .74, lit: .46, mirror: .85 },
    { at: -5, sky: ['#1b3a58', '#3b5a75', '#7f7684', '#d18a74', '#f2a76f'], cloud: '#c98f82', cloudAlpha: .5,
      hills: ['#a37468', '#7f6468', '#585866', '#394e5e'], bridge: '#6d5f68', birds: '#17303f',
      water: ['#667680', '#3e6173', '#1d495d', '#082a3c'], glint: ['#d9906c', '#f7c58d'], glintAlpha: .55,
      tint: '#12304a', tintAlpha: .5, lit: .4, mirror: .6 },
    { at: 2.5, sky: ['#80bdc8', '#a6d1ce', '#d6dfc6', '#ffe1af', '#ffc38e'], cloud: '#fff4d2', cloudAlpha: .55,
      hills: ['#edb88e', '#d69f83', '#b88f7f', '#879392'], bridge: '#a37e70', birds: '#244d58',
      water: ['#59989b', '#40858d', '#225f71', '#093647'], glint: ['#f5b370', '#ffe09d'], glintAlpha: 1,
      tint: '#12304a', tintAlpha: 0, lit: .18, mirror: .12 },
    { at: 15, sky: ['#5fadc9', '#86c3d3', '#b2d9d8', '#dbe8d4', '#f4e9c8'], cloud: '#fffaf0', cloudAlpha: .8,
      hills: ['#bcc9b0', '#9db6a2', '#7f9f98', '#668d8e'], bridge: '#7d8f8a', birds: '#2c5a68',
      water: ['#74b9ba', '#4c9da6', '#26748a', '#0b4760'], glint: ['#f4e3b4', '#fff8dd'], glintAlpha: .75,
      tint: '#d8e6cf', tintAlpha: .07, lit: .03, mirror: 0 }
  ];
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const blend = (a, b, p) => {
    if (typeof a === 'number') return a + (b - a) * p;
    if (Array.isArray(a)) return a.map((v, i) => blend(v, b[i], p));
    const x = hex(a), y = hex(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * p).toString(16).padStart(2, '0')).join('');
  };
  function clock() {
    const local = new Date(Date.now() + 3 * 3600e3), forced = /^(\d\d?):(\d\d)$/.exec(query.get('t') || '');
    const minutes = forced ? +forced[1] * 60 + +forced[2] : local.getUTCHours() * 60 + local.getUTCMinutes();
    return { minutes, day: Math.floor((Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - Date.UTC(local.getUTCFullYear(), 0, 1)) / 864e5) };
  }
  function sun(minutes, day) {
    // NOAA fractional-year approximation, the same model the Galata page uses.
    const g = 2 * Math.PI / 365 * (day + (minutes - 720) / 1440), lat = 41.02 * rad;
    const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    let hour = (minutes + eq + 4 * 28.98 - 180) / 4 - 180;
    if (hour < -180) hour += 360;
    const altitude = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hour * rad)) / rad;
    return { altitude, hour };
  }
  function moonPhase() {
    // 0 new, .5 full. Mean synodic month from the new moon of 2000-01-06 18:14 UTC.
    const age = (Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588;
    return age - Math.floor(age);
  }
  // Cloud takes the colour out of the sky, never the light.
  const overcast = (color, amount) => {
    const [r, g, b] = hex(color), grey = .3 * r + .59 * g + .11 * b;
    return '#' + [r + (grey * .93 - r) * amount, g + (grey - g) * amount, b + (grey * 1.05 - b) * amount].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  };
  window.createMood = at => {
    const { minutes, day } = at === undefined ? clock() : { ...clock(), minutes: at }, { altitude, hour } = sun(minutes, day);
    let i = 0;
    while (i < plates.length - 2 && altitude > plates[i + 1].at) i++;
    const a = plates[i], b = plates[i + 1], p = Math.max(0, Math.min(1, (altitude - a.at) / (b.at - a.at))), mood = {};
    for (const key of Object.keys(a)) if (key !== 'at') mood[key] = blend(a[key], b[key], p);
    const night = altitude < -7;
    // The sun travels left to right through the open middle of the picture; the moon follows at night.
    const travel = night ? ((minutes + 1440 - 1020) % 1440) / 900 : (hour + 75) / 150;
    const height = night ? Math.sin(Math.PI * Math.max(.12, Math.min(.88, travel))) : Math.max(0, Math.min(1, altitude / 45));
    const cover = Math.max(0, ((window.weather?.cover ?? 0) - .45) / .55);
    for (const key of ['sky', 'hills', 'water', 'glint']) mood[key] = mood[key].map(c => overcast(c, cover * (altitude < -4 ? .3 : key === 'sky' ? .55 : .4)));
    mood.glintAlpha *= 1 - cover * .45;
    return Object.assign(mood, {
      minutes, altitude, night, dark: altitude < -1.2,
      x: .47 + .24 * Math.max(0, Math.min(1, travel)), lift: height,
      up: night || altitude > -1.4, moon: moonPhase(), cover
    });
  };
})();
