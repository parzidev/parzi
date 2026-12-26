(() => {
  const $ = (id) => document.getElementById(id),
    mount = $('decisions');
  if (!mount) return;
  const names = new Map((window.PLATEUP_DISHES || []).map((d) => [d.id, d]));
  const copy = {
    tr: {
      title: 'Botların kararları',
      intro:
        '20 menü, menü başına 16 simülasyon. İlk modelde 225/320, seçilen modelde 284/320 deneme 15 günü tamamladı.',
      open: 'Karar örneklerini aç',
      loading: 'Karar verisi yükleniyor…',
      failed: 'Karar verisi yüklenemedi.',
      retry: 'Yeniden dene',
      menu: 'Menü',
      bot: 'Bot',
      head: 'Karar',
      model: 'Model',
      models: ['İlk model', 'Seçilen model'],
      roles: ['Aşçı', 'Garson', 'Bulaşıkçı', 'Ekipman'],
      titles: [
        'Teslim yeri',
        'Yeni sipariş',
        'Makineyi çalıştırma',
        'Üretim sırası',
        'Temizlik sırası',
        'Servis sırası',
        'Mutfak işlemi',
        'Satın alma',
      ],
      inputs: [
        ['Sipariş', 'Boş tezgâh', 'Ocak yolu', 'Garson yolu', 'Masa yolu'],
        ['İlk masa', 'İkinci masa', 'Kalan yemek', 'Yeni grup', 'Yol', 'Stok açığı'],
        ['Doluluk', 'Kapasite', 'Temiz tabak', 'Talep', 'Tabak açığı'],
        ['Talep', 'Dolu cihaz', 'Hazırlanan', 'Pişen', 'Yanma riski', 'Stok'],
        ['Sıra', 'Kirli zemin', 'Kirli tabak', 'Temiz tabak', 'Kirli masa', 'Talep'],
        ['Sıra', 'Talep', 'Kirli zemin', 'Bekleme', 'Kalan yemek', 'Hazır yemek'],
        ['Talep', 'Dolu cihaz', 'Hazırlanan', 'Pişen', 'Yanma riski', 'Stok'],
        ['Mutfak', 'Servis', 'Yıkama', 'Tarif süresi', 'Dün bekleme', 'Tabak açığı'],
      ],
      outputs: [
        ['Ocağa yakın', 'Garsona yakın', 'Masaya yakın', 'Tenha tezgâh'],
        ['Siparişi al', 'Bekle'],
        ['Bekle', 'Yıkamayı başlat'],
        ['İlk istek', 'En çok istenen', 'Son istek', 'İlk varyant'],
        ['Masayı topla', 'Yeri sil', 'Makineye git'],
        ['Siparişi al', 'İlk hazır tabak', 'En acil masa', 'Az kalan masa'],
        ['Ocaktan al', 'Hazırla', 'Pişir', 'Porsiyonla'],
        ['Mutfak', 'Servis', 'Yıkama'],
      ],
      none: 'Bu testlerde karşılaştırılabilir karar yok.',
      plates: 'Bu menüde tabak kullanılmıyor.',
      example: 'Örnek',
      day: 'gün',
      tick: 'karar',
      prev: 'Önceki örnek',
      next: 'Sonraki örnek',
      changed: 'değişen karar',
      input: 'Girdi',
      hidden: '6 nöron',
      output: 'Karar puanı',
      positive: 'Düz çizgi: pozitif bağlantı',
      negative: 'Kesikli çizgi: negatif bağlantı',
      compare: 'Menüleri karşılaştır',
      completed: 'Tamamlanan deneme',
      days: 'Tamamlanan gün',
      total: '16 simülasyonun toplamı',
      served: 'servis',
      tables: 'masa',
      cleaned: 'temizlik',
      washed: 'yıkanan tabak',
      burned: 'yanan yemek',
      explain:
        'Menü bağlantıları o menünün karar örneğini açar. Tamamlanan deneme, 15 günü bitiren simülasyondur; gün, tamamlanan gün toplamıdır. Grafikte girdiler kayıtlı durumu, bağlantılar model ağırlıklarını, puanlar olası kararları gösterir. Dolu düğüm seçilen karardır. Canlı oyun sonucu değildir.',
    },
    en: {
      title: 'Bot decisions',
      intro:
        '20 menus, 16 simulations per menu. 225/320 initial-model trials and 284/320 selected-model trials completed 15 days.',
      open: 'Open decision examples',
      loading: 'Loading decision data…',
      failed: 'Decision data could not be loaded.',
      retry: 'Try again',
      menu: 'Menu',
      bot: 'Bot',
      head: 'Decision',
      model: 'Model',
      models: ['Initial model', 'Selected model'],
      roles: ['Chef', 'Waiter', 'Dishwasher', 'Equipment'],
      titles: [
        'Drop-off location',
        'New order',
        'Start dishwasher',
        'Production order',
        'Cleaning order',
        'Serving order',
        'Kitchen action',
        'Purchasing',
      ],
      inputs: [
        ['Order', 'Free counter', 'Hob distance', 'Waiter distance', 'Table distance'],
        ['First table', 'Second table', 'Food remaining', 'New group', 'Distance', 'Stock shortage'],
        ['Load', 'Capacity', 'Clean plates', 'Demand', 'Plate shortage'],
        ['Demand', 'Busy appliance', 'Prepared', 'Cooking', 'Burn risk', 'Stock'],
        ['Queue', 'Dirty floor', 'Dirty plates', 'Clean plates', 'Dirty table', 'Demand'],
        ['Queue', 'Demand', 'Dirty floor', 'Waiting', 'Food remaining', 'Ready food'],
        ['Demand', 'Busy appliance', 'Prepared', 'Cooking', 'Burn risk', 'Stock'],
        ['Kitchen', 'Serving', 'Washing', 'Recipe time', 'Prior waiting', 'Plate shortage'],
      ],
      outputs: [
        ['Near hob', 'Near waiter', 'Near table', 'Quiet counter'],
        ['Take order', 'Wait'],
        ['Wait', 'Start washing'],
        ['First request', 'Most requested', 'Last request', 'First variant'],
        ['Clear table', 'Mop floor', 'Go to machine'],
        ['Take order', 'First ready plate', 'Most urgent table', 'Fewest left'],
        ['Remove from hob', 'Prepare', 'Cook', 'Portion'],
        ['Kitchen', 'Serving', 'Washing'],
      ],
      none: 'No comparable decision in these tests.',
      plates: 'This menu does not use plates.',
      example: 'Example',
      day: 'day',
      tick: 'decision',
      prev: 'Previous example',
      next: 'Next example',
      changed: 'decisions changed',
      input: 'Input',
      hidden: '6 neurons',
      output: 'Decision score',
      positive: 'Solid line: positive connection',
      negative: 'Dashed line: negative connection',
      compare: 'Compare menus',
      completed: 'Completed trials',
      days: 'Completed days',
      total: 'Total across 16 simulations',
      served: 'items served',
      tables: 'tables',
      cleaned: 'cleaning actions',
      washed: 'plates washed',
      burned: 'burnt dishes',
      explain:
        'Menu links open recorded decisions for that menu. A completed trial finishes the 15-day simulation; days are the total completed days. Graph inputs show the recorded state, connections show model weights and scores show possible decisions. The filled node is the chosen decision. These are not live game results.',
    },
  };
  let lang,
    groups = null,
    loading = null,
    error = false,
    g = 0,
    role = 0,
    r = 6,
    m = 1,
    k = 0,
    pending = 'steak';
  const heads = [[6, 3, 0], [5, 1], [4, 2], [7]],
    esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const dishName = (a) => {
    const d = names.get(window.plateupDishKey(a.key));
    return d ? (lang === 'en' ? d.en : d.name) : a.name;
  };
  function render() {
    lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
    const t = copy[lang];
    mount.classList.add('decisions');
    mount.setAttribute('aria-labelledby', 'decisions-title');
    mount.innerHTML = `<div class="decision-heading"><h2 id="decisions-title">${t.title}</h2><p>${t.intro}</p></div>`;
    if (!groups) {
      mount.insertAdjacentHTML(
        'beforeend',
        `<p id="decision-load-status" role="status">${loading ? t.loading : error ? t.failed : ''}</p><button type="button" id="decision-load" ${loading ? 'disabled' : ''}>${error ? t.retry : t.open}</button>`,
      );
      $('decision-load').onclick = () =>
        load().then(() => ($('decision-menu') || $('decision-load')).focus({ preventScroll: true }));
      return;
    }
    mount.insertAdjacentHTML(
      'beforeend',
      `<div class="decision-controls"><span id="decision-sprite"></span><label>${t.menu}<select id="decision-menu"></select></label><label>${t.bot}<select id="decision-role"></select></label><label>${t.head}<select id="decision-head"></select></label><div class="model-controls" role="group" aria-label="${t.model}">${t.models.map((v, i) => `<button type="button" data-model="${i}" aria-pressed="${i === m}">${v}</button>`).join('')}</div></div><div class="decision-meta"><strong id="decision-result" role="status"></strong><span id="decision-stats"></span></div><div class="graph-scroll" id="graph-wrap" role="region" tabindex="0" aria-label="${t.title}"><svg id="decision-graph" viewBox="0 0 850 320" role="img"></svg></div><p id="decision-key" class="decision-key"><span>${t.positive}</span><span>${t.negative}</span></p><p id="decision-totals" class="decision-totals"></p><div class="decision-example"><button type="button" id="decision-prev">${t.prev}</button><span id="decision-index"></span><button type="button" id="decision-next">${t.next}</button><span id="decision-change"></span></div><details class="decision-compare"><summary>${t.compare}</summary><p>${t.explain}</p><div class="data-scroll" role="region" tabindex="0" aria-label="${t.compare}"><table class="data-table"><thead><tr><th scope="col">${t.menu}</th>${t.models.map((v) => `<th scope="col">${v}: ${t.completed.toLocaleLowerCase(lang)} / ${t.days.toLocaleLowerCase(lang)}</th>`).join('')}</tr></thead><tbody id="decision-table"></tbody></table></div></details>`,
    );
    groups.forEach((a) => $('decision-menu').add(new Option(dishName(a), a.key)));
    t.roles.forEach((v, i) => $('decision-role').add(new Option(v, i)));
    setHeads(false);
    $('decision-menu').onchange = (e) => {
      g = groups.findIndex((a) => a.key === e.target.value);
      k = 0;
      draw();
    };
    $('decision-role').onchange = (e) => {
      role = +e.target.value;
      setHeads(true);
      k = 0;
      draw();
    };
    $('decision-head').onchange = (e) => {
      r = +e.target.value;
      k = 0;
      draw();
    };
    mount.querySelectorAll('[data-model]').forEach(
      (b) =>
        (b.onclick = () => {
          m = +b.dataset.model;
          draw();
        }),
    );
    $('decision-prev').onclick = () => step(-1);
    $('decision-next').onclick = () => step(1);
    $('decision-table').innerHTML = groups
      .map(
        (a, i) =>
          `<tr><th scope="row"><button type="button" class="data-link" data-group="${i}">${esc(dishName(a))}</button></th>${a.metrics.map((s) => `<td>${s[0]}/${a.trials} · ${s[1]}/${a.trials * 15}</td>`).join('')}</tr>`,
      )
      .join('');
    $('decision-table').onclick = (e) => {
      const b = e.target.closest('[data-group]');
      if (b) {
        g = +b.dataset.group;
        k = 0;
        draw();
        $('decision-menu').focus({ preventScroll: true });
        mount.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    };
    draw();
  }
  function setHeads(reset) {
    const t = copy[lang];
    $('decision-head').replaceChildren(...heads[role].map((i) => new Option(t.titles[i], i)));
    if (reset) r = heads[role][0];
    $('decision-head').value = r;
  }
  function step(n) {
    const len = groups[g].cases?.[r]?.length || 0;
    if (!len) return;
    k = (k + n + len) % len;
    draw();
  }
  function draw() {
    if (!groups || !$('decision-graph')) return;
    const t = copy[lang],
      a = groups[g],
      rows = a.cases?.[r] || [],
      c = rows[k],
      net = a.nets?.[r]?.[m],
      stat = a.metrics?.[m],
      fmt = (n) =>
        Number(n).toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
    $('decision-menu').value = a.key;
    $('decision-role').value = role;
    $('decision-head').value = r;
    mount
      .querySelectorAll('[data-model]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.model === m)));
    const art = window.MEALS?.[window.plateupDishKey(a.key)];
    $('decision-sprite').innerHTML = art
      ? `<svg viewBox="0 0 32 24" aria-hidden="true" shape-rendering="crispEdges">${art}</svg>`
      : '';
    $('decision-stats').textContent = stat
      ? `${t.completed}: ${stat[0]}/${a.trials} · ${t.days}: ${stat[1]}/${a.trials * 15}`
      : '';
    $('decision-prev').disabled = $('decision-next').disabled = rows.length < 2;
    $('decision-index').textContent = c
      ? `${t.example} ${k + 1}/${rows.length} · ${t.day} ${c.day} · ${t.tick} ${c.tick}`
      : t.none;
    const count = a.counts?.[r];
    $('decision-change').textContent = count?.[0]
      ? `${count[1].toLocaleString(lang)} / ${count[0].toLocaleString(lang)} ${t.changed}`
      : '';
    const st = a.stats;
    $('decision-totals').textContent =
      m === 1 && st
        ? `${t.total}: ${st.served} ${t.served} · ${st.tables} ${t.tables} · ${st.cleaned} ${t.cleaned} · ${st.washed} ${t.washed} · ${st.burned} ${t.burned}`
        : '';
    const svg = $('decision-graph');
    $('graph-wrap').hidden = $('decision-key').hidden = !c || !net;
    if (!c || !net) {
      svg.replaceChildren();
      svg.removeAttribute('aria-label');
      $('decision-result').textContent = r === 2 ? t.plates : t.none;
      return;
    }
    const model = c.models[m],
      ids = [0, 1, 2, 3].filter((i) => c.mask & (1 << i) && t.outputs[r][i]);
    $('decision-result').textContent = `${t.roles[role]} · ${t.outputs[r][model.win] || t.none}`;
    const left = 155,
      mid = 405,
      right = 630,
      y = (i, n) => 60 + (i * 200) / Math.max(1, n - 1);
    let lines = '',
      nodes = '',
      labels = `<text x="${left - 12}" y="20" text-anchor="end" class="graph-heading">${t.input}</text><text x="${mid}" y="20" text-anchor="middle" class="graph-heading">${t.hidden}</text><text x="${right + 12}" y="20" class="graph-heading">${t.output}</text>`;
    const line = (x1, y1, x2, y2, w) => {
      if (w)
        lines += `<path class="${w < 0 ? 'negative' : 'positive'}" d="M${x1} ${y1}L${x2} ${y2}" stroke-width="${0.5 + Math.abs(w) * 0.55}" ${w < 0 ? 'stroke-dasharray="4 3"' : ''}/>`;
    };
    t.inputs[r].forEach((v, i) => {
      const yy = y(i, t.inputs[r].length);
      labels += `<text x="${left - 12}" y="${yy}" text-anchor="end">${esc(v)}</text><text class="graph-value" x="${left - 12}" y="${yy + 16}" text-anchor="end">${fmt(c.x[i])}</text>`;
      nodes += `<rect x="${left - 5}" y="${yy - 9}" width="10" height="10"/>`;
      model.h.forEach((_, j) => line(left, yy - 4, mid, y(j, model.h.length) - 4, net.w[6 * i + j]));
    });
    model.h.forEach((v, j) => {
      const yy = y(j, model.h.length);
      nodes += `<rect x="${mid - 5}" y="${yy - 9}" width="10" height="10"/>`;
      ids.forEach((id, i) => line(mid, yy - 4, right, y(i, ids.length) - 4, net.o[4 * j + id]));
    });
    ids.forEach((id, i) => {
      const yy = y(i, ids.length);
      const radius = id === model.win ? 7 : 5;
      nodes += `<rect x="${right - radius}" y="${yy - 4 - radius}" width="${radius * 2}" height="${radius * 2}" ${id === model.win ? 'class="winner"' : ''}/>`;
      labels += `<text x="${right + 12}" y="${yy}">${esc(t.outputs[r][id])}</text><text class="graph-value" x="${right + 12}" y="${yy + 16}">${fmt(model.y[id])}</text>`;
    });
    svg.innerHTML = lines + nodes + labels;
    svg.setAttribute(
      'aria-label',
      `${t.roles[role]}: ${t.inputs[r].map((v, i) => `${v} ${fmt(c.x[i])}`).join(', ')}. ${ids.map((i) => `${t.outputs[r][i]} ${fmt(model.y[i])}`).join(', ')}. ${t.outputs[r][model.win]}`,
    );
  }
  function load() {
    if (groups) return Promise.resolve();
    if (loading) return loading;
    error = false;
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('./decisions-data.js?v=20261226e', document.baseURI).href;
      script.onload = () => {
        if (!Array.isArray(window.PLATEUP_DECISIONS) || !window.PLATEUP_DECISIONS.length) {
          script.remove();
          reject(new Error('No decision data'));
          return;
        }
        groups = window.PLATEUP_DECISIONS;
        g = Math.max(
          0,
          groups.findIndex((a) => window.plateupDishKey(a.key) === pending),
        );
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Decision load failed'));
      };
      document.head.append(script);
    })
      .then(() => {
        loading = null;
        render();
      })
      .catch(() => {
        loading = null;
        error = true;
        render();
      });
    render();
    return loading;
  }
  window.selectPlateupDecision = (id) => {
    if (!window.PLATEUP_DECISION_IDS.includes(id)) return;
    pending = id;
    if (groups) {
      g = Math.max(
        0,
        groups.findIndex((a) => window.plateupDishKey(a.key) === id),
      );
      k = 0;
      role = 0;
      setHeads(true);
      draw();
      $('decision-menu').focus({ preventScroll: true });
    } else
      load().then(() => {
        if (groups) $('decision-menu').focus({ preventScroll: true });
      });
    mount.scrollIntoView({ behavior: 'auto', block: 'start' });
  };
  render();
  document.addEventListener('plateup-language', render);
})();
