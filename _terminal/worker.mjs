import { renderFrame } from './scene.mjs';

const WEATHER = 'https://api.open-meteo.com/v1/forecast?latitude=41.185&longitude=28.74&current=temperature_2m,weather_code,wind_speed_10m&wind_speed_unit=ms';
const QUOTES = [
  'git checkout yesterday. keep my changes, though.',
  'when did the rain stop?',
  'they took the aerial down. i still slow down over that roof.',
  'i took out two cups.',
  'oh. it was waiting for enter.',
  'the build finished twelve minutes ago.',
];
const headers = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  'X-Content-Type-Options': 'nosniff',
  'X-Accel-Buffering': 'no',
};

function logVisit(env, ctx) {
  if (env.TERMINAL_LOG === 'off') return;
  const task = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const response = await fetch('https://log.parzi.dev/__parzi/visit?ref=parzi-terminal', {
        method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ event: 'web_page_view', ref: 'parzi-terminal', page_url: 'https://parzi.dev/' }),
        signal: controller.signal,
      });
      await response.body?.cancel();
    } catch { /* Logging must never block the terminal. */ }
    finally { clearTimeout(timer); }
  })();
  ctx?.waitUntil(task);
}

export default {
  async fetch(request, env = {}, ctx) {
    const url = new URL(request.url);
    const main = url.hostname === 'parzi.dev';
    const direct = /^parzi-terminal\.[a-z0-9-]+\.workers\.dev$/i.test(url.hostname)
      || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    const terminal = (main || direct) && url.pathname === '/' && request.method === 'GET'
      && /^curl\//i.test(request.headers.get('user-agent') || '')
      && !/\b(?:text\/html|application\/xhtml\+xml)\b/i.test(request.headers.get('accept') || '');
    if (!terminal) return main ? fetch(request) : new Response('Not found\n', { status: 404, headers });
    logVisit(env, ctx);
    const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];

    let stopped = false, tick = 0, previous = null, started = Date.now();
    let weather = null, stats = null, nextPoll = 0, polling = false, weatherStarted = false;
    let sleepTimer, wake;
    const pending = new Set();
    const stop = () => {
      stopped = true;
      clearTimeout(sleepTimer);
      wake?.();
      for (const controller of pending) controller.abort();
      request.signal.removeEventListener('abort', stop);
    };
    request.signal.addEventListener('abort', stop, { once: true });
    if (request.signal.aborted) stop();
    async function json(address) {
      const controller = new AbortController();
      pending.add(controller);
      const timer = setTimeout(() => controller.abort(), 1200);
      try {
        const response = await fetch(address, { signal: controller.signal });
        if (!response.ok) { await response.body?.cancel(); return null; }
        return await response.json();
      } catch { return null; }
      finally { clearTimeout(timer); pending.delete(controller); }
    }
    async function cacheRead(cache) {
      let timer;
      try {
        return await Promise.race([
          cache?.match(WEATHER).then(response => response?.json()),
          new Promise(resolve => { timer = setTimeout(() => resolve(null), 100); }),
        ]);
      } catch { return null; }
      finally { clearTimeout(timer); }
    }
    async function weatherData() {
      const cache = globalThis.caches?.default;
      let data = await cacheRead(cache);
      if (stopped) return;
      if (!data?.current) {
        data = await json(WEATHER);
        if (data?.current && !stopped && cache) {
          // Cache writes never delay rendering or suppress fresh data.
          const write = Promise.resolve().then(() => cache.put(WEATHER, new Response(JSON.stringify(data), {
            headers: { 'Cache-Control': 'public, max-age=600', 'Content-Type': 'application/json' },
          }))).catch(() => {});
          ctx?.waitUntil(write);
        }
      }
      if (!stopped && data?.current) weather = {
        temp: data.current.temperature_2m, wind: data.current.wind_speed_10m, code: data.current.weather_code,
      };
    }
    function poll() {
      if (stopped || polling || Date.now() < nextPoll) return;
      nextPoll = Date.now() + 4000;
      polling = true;
      void Promise.all([
        json('https://dashboard.parzi.dev/api').then(data => { if (!stopped && data) stats = data; }),
        weatherStarted ? Promise.resolve() : (weatherStarted = true, weatherData()),
      ]).finally(() => { polling = false; });
    }
    if (url.searchParams.get('plain') === '1') {
      await Promise.all([
        json('https://dashboard.parzi.dev/api').then(data => { stats = data; }),
        weatherData(),
      ]);
      stop();
      return new Response(renderFrame({ tick: 83, now: new Date(), weather, stats, quote }).join('\r\n') + '\r\n', { headers });
    }
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async pull(controller) {
        const due = started + tick * 1000 / 6;
        const delay = due - Date.now();
        if (!stopped && delay > 0) await new Promise(resolve => {
          wake = resolve;
          sleepTimer = setTimeout(resolve, delay);
        });
        wake = null;
        if (stopped || tick === 84) { stop(); controller.close(); return; }
        // A slow reader gets the final snapshot rather than an extended animation.
        if (Date.now() >= started + 83 * 1000 / 6) tick = 83;
        poll();
        const lines = renderFrame({ tick, now: new Date(), weather, stats, quote });
        let output = '';
        if (!previous) output = lines.join('\r\n') + '\r\n';
        else {
          // Cursor starts and ends just below the rows owned by this response.
          for (let row = 0; row < lines.length; row++) {
            if (lines[row] !== previous[row]) {
              const up = lines.length - row;
              output += `\x1b[${up}A\r${lines[row]}\r\x1b[${up}B`;
            }
          }
          // Flush line-buffered curl without scrolling past the scene.
          if (output) output += '\x1b[1A\r\n';
        }
        previous = lines;
        tick++;
        controller.enqueue(encoder.encode(output));
      },
      cancel() { stop(); },
    }, { highWaterMark: 0 });
    return new Response(stream, { headers });
  },
};
