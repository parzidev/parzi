(() => {
  const trialData = [
    {
      Deneme: 36,
      Gün: 10,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 10,
      'Tamamlanan masalar': 1,
      'Süresi dolanlar': 1,
      Duraksamalar: 2,
    },
    {
      Deneme: 37,
      Gün: 10,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 9,
      'Tamamlanan masalar': 1,
      'Süresi dolanlar': 1,
      Duraksamalar: 2,
    },
    {
      Deneme: 38,
      Gün: 10,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 4,
      'Tamamlanan masalar': 0,
      'Süresi dolanlar': 1,
      Duraksamalar: 1,
    },
    {
      Deneme: 39,
      Gün: 10,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 4,
      'Tamamlanan masalar': 0,
      'Süresi dolanlar': 1,
      Duraksamalar: 1,
    },
    {
      Deneme: 40,
      Gün: 10,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 9,
      'Tamamlanan masalar': 2,
      'Süresi dolanlar': 0,
      Duraksamalar: 1,
    },
    {
      Deneme: 41,
      Gün: 10,
      Sonuç: 'Kazandı',
      'Servis kalemleri': 16,
      'Tamamlanan masalar': 5,
      'Süresi dolanlar': 0,
      Duraksamalar: 1,
    },
    {
      Deneme: 42,
      Gün: 11,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 6,
      'Tamamlanan masalar': 1,
      'Süresi dolanlar': 1,
      Duraksamalar: 1,
    },
    {
      Deneme: 43,
      Gün: 11,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 12,
      'Tamamlanan masalar': 2,
      'Süresi dolanlar': 1,
      Duraksamalar: 2,
    },
    {
      Deneme: 44,
      Gün: 11,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 14,
      'Tamamlanan masalar': 2,
      'Süresi dolanlar': 1,
      Duraksamalar: 2,
    },
    {
      Deneme: 45,
      Gün: 11,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 1,
      'Tamamlanan masalar': 0,
      'Süresi dolanlar': 1,
      Duraksamalar: 1,
    },
    {
      Deneme: 46,
      Gün: 11,
      Sonuç: 'Kazandı',
      'Servis kalemleri': 22,
      'Tamamlanan masalar': 5,
      'Süresi dolanlar': 0,
      Duraksamalar: 2,
    },
    {
      Deneme: 47,
      Gün: 12,
      Sonuç: 'Kazandı',
      'Servis kalemleri': 15,
      'Tamamlanan masalar': 6,
      'Süresi dolanlar': 0,
      Duraksamalar: 5,
    },
    {
      Deneme: 48,
      Gün: 13,
      Sonuç: 'Kaybetti',
      'Servis kalemleri': 1,
      'Tamamlanan masalar': 0,
      'Süresi dolanlar': 1,
      Duraksamalar: 3,
    },
    {
      Deneme: 49,
      Gün: 13,
      Sonuç: 'Kazandı',
      'Servis kalemleri': 15,
      'Tamamlanan masalar': 5,
      'Süresi dolanlar': 0,
      Duraksamalar: 2,
    },
  ];
  const independent = [
    {
      menu: 'coffee',
      dish_id: 16318784,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'steak',
      dish_id: -959076098,
      trials: 10,
      prior_days: 140,
      workshop_days: 150,
      prior_wins: 9,
      workshop_wins: 10,
    },
    {
      menu: 'tacos',
      dish_id: 506626805,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'pizza',
      dish_id: 550743424,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'burger',
      dish_id: -1778969928,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'salad',
      dish_id: 1356267749,
      trials: 10,
      prior_days: 140,
      workshop_days: 140,
      prior_wins: 9,
      workshop_wins: 9,
    },
    {
      menu: 'fish',
      dish_id: 1743900205,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'hotdog',
      dish_id: 1626323920,
      trials: 10,
      prior_days: 149,
      workshop_days: 150,
      prior_wins: 9,
      workshop_wins: 10,
    },
    {
      menu: 'breakfast',
      dish_id: -2075899,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'pie',
      dish_id: -133939790,
      trials: 10,
      prior_days: 130,
      workshop_days: 130,
      prior_wins: 5,
      workshop_wins: 5,
    },
    {
      menu: 'turkey',
      dish_id: 1551533879,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'dumplings',
      dish_id: 367917843,
      trials: 10,
      prior_days: 138,
      workshop_days: 138,
      prior_wins: 8,
      workshop_wins: 8,
    },
    {
      menu: 'stir_fry',
      dish_id: -1653221873,
      trials: 10,
      prior_days: 79,
      workshop_days: 79,
      prior_wins: 1,
      workshop_wins: 1,
    },
    {
      menu: 'pomodoro',
      dish_id: 1764920765,
      trials: 10,
      prior_days: 103,
      workshop_days: 103,
      prior_wins: 2,
      workshop_wins: 2,
    },
    {
      menu: 'fajitas',
      dish_id: 544487102,
      trials: 10,
      prior_days: 131,
      workshop_days: 131,
      prior_wins: 6,
      workshop_wins: 6,
    },
    {
      menu: 'sandwich',
      dish_id: -1272159363,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'sundae',
      dish_id: 934171642,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'cakes',
      dish_id: 1113735761,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'birthday_cake',
      dish_id: -1528287489,
      trials: 10,
      prior_days: 150,
      workshop_days: 150,
      prior_wins: 10,
      workshop_wins: 10,
    },
    {
      menu: 'wellington',
      dish_id: 330865089,
      trials: 10,
      prior_days: 66,
      workshop_days: 76,
      prior_wins: 0,
      workshop_wins: 0,
    },
  ];
  const selection = [
    {
      menu: 'coffee',
      dish_id: 16318784,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603999.205879999,
      candidate_score: 4603999.19766,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'steak',
      dish_id: -959076098,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603807.081870001,
      candidate_score: 4603808.07282,
      accepted: 1,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'tacos',
      dish_id: 506626805,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603975.44641,
      candidate_score: 4603963.44495,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'pizza',
      dish_id: 550743424,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603975.1944699995,
      candidate_score: 4603959.193390001,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'burger',
      dish_id: -1778969928,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603931.21672,
      candidate_score: 4603926.22047,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'salad',
      dish_id: 1356267749,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603999.313069999,
      candidate_score: 4603999.31906,
      accepted: 1,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'fish',
      dish_id: 1743900205,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603927.14161,
      candidate_score: 4603936.1437,
      accepted: 1,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'hotdog',
      dish_id: 1626323920,
      trials: 4,
      baseline_days: 59,
      candidate_days: 60,
      baseline_wins: 3,
      candidate_wins: 4,
      baseline_score: 3593577.939812857,
      candidate_score: 4603810.06977,
      accepted: 1,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'breakfast',
      dish_id: -2075899,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603937.05368,
      candidate_score: 4603937.05368,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'pie',
      dish_id: -133939790,
      trials: 4,
      baseline_days: 50,
      candidate_days: 50,
      baseline_wins: 3,
      candidate_wins: 3,
      baseline_score: 3503704.980518759,
      candidate_score: 3503704.979748759,
      accepted: 0,
      exported_days: 50,
      exported_wins: 3,
    },
    {
      menu: 'turkey',
      dish_id: 1551533879,
      trials: 4,
      baseline_days: 49,
      candidate_days: 49,
      baseline_wins: 3,
      candidate_wins: 3,
      baseline_score: 3493798.681174779,
      candidate_score: 3493817.531492301,
      accepted: 1,
      exported_days: 49,
      exported_wins: 3,
    },
    {
      menu: 'dumplings',
      dish_id: 367917843,
      trials: 4,
      baseline_days: 59,
      candidate_days: 59,
      baseline_wins: 3,
      candidate_wins: 3,
      baseline_score: 3593797.032419066,
      candidate_score: 3593761.41764243,
      accepted: 0,
      exported_days: 59,
      exported_wins: 3,
    },
    {
      menu: 'stir_fry',
      dish_id: -1653221873,
      trials: 4,
      baseline_days: 29,
      candidate_days: 29,
      baseline_wins: 0,
      candidate_wins: 0,
      baseline_score: 293585.61783327546,
      candidate_score: 293479.1138653685,
      accepted: 0,
      exported_days: 29,
      exported_wins: 0,
    },
    {
      menu: 'pomodoro',
      dish_id: 1764920765,
      trials: 4,
      baseline_days: 43,
      candidate_days: 43,
      baseline_wins: 1,
      candidate_wins: 1,
      baseline_score: 1433749.1328679477,
      candidate_score: 1433749.1328679477,
      accepted: 0,
      exported_days: 43,
      exported_wins: 1,
    },
    {
      menu: 'fajitas',
      dish_id: 544487102,
      trials: 4,
      baseline_days: 57,
      candidate_days: 57,
      baseline_wins: 2,
      candidate_wins: 2,
      baseline_score: 2573756.2774749435,
      candidate_score: 2573676.694654775,
      accepted: 0,
      exported_days: 57,
      exported_wins: 2,
    },
    {
      menu: 'sandwich',
      dish_id: -1272159363,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603999.150970001,
      candidate_score: 4603999.13655,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'sundae',
      dish_id: 934171642,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603999.37215,
      candidate_score: 4603999.37215,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'cakes',
      dish_id: 1113735761,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603999.33319,
      candidate_score: 4603999.32256,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'birthday_cake',
      dish_id: -1528287489,
      trials: 4,
      baseline_days: 60,
      candidate_days: 60,
      baseline_wins: 4,
      candidate_wins: 4,
      baseline_score: 4603943.29366,
      candidate_score: 4603943.29366,
      accepted: 0,
      exported_days: 60,
      exported_wins: 4,
    },
    {
      menu: 'wellington',
      dish_id: 330865089,
      trials: 4,
      baseline_days: 30,
      candidate_days: 30,
      baseline_wins: 0,
      candidate_wins: 0,
      baseline_score: 303243.3373362232,
      candidate_score: 303288.1157113464,
      accepted: 1,
      exported_days: 30,
      exported_wins: 0,
    },
  ];
  const mount = document.getElementById('data');
  const dishes = window.PLATEUP_DISHES;
  const dishBySource = new Map(dishes.flatMap((d) => d.sourceIds.map((id) => [id, d])));
  const menus = new Map(independent.map((row) => [row.menu, dishBySource.get(row.dish_id)]));
  window.plateupDishKey = (key) => menus.get(key)?.id || key;
  window.PLATEUP_DECISION_IDS = [...menus.values()].map((d) => d.id);

  const categories = {
    'Ana yemekler': 'Mains',
    Başlangıçlar: 'Starters',
    'Yan yemekler': 'Sides',
    Tatlılar: 'Desserts',
    İçecekler: 'Drinks',
  };
  const text = {
    tr: {
      title: 'Tarif ve deneme verileri',
      recipes: 'Tarifler',
      trials: 'Gerçek oyun',
      independent: 'Bağımsız testler',
      selection: 'Model seçimi',
      search: 'Tabloda ara',
      all: 'Tümü',
      count: 'kayıt',
      empty: 'Eşleşen kayıt yok.',
      reset: 'Filtreleri temizle',
      columns: 'Sütun açıklamaları',
      name: 'Yemek',
      category: 'Kategori',
      ingredients: 'Malzemeler',
      variants: 'Seçenekler',
      decision: 'Bot kararları',
      open: 'Kararı gör',
      none: 'Yok',
      missing: 'Belirtilmemiş',
      trial: 'Deneme',
      day: 'Gün',
      outcome: 'Sonuç',
      served: 'Servis edilen ürün',
      tables: 'Tamamlanan masa',
      expired: 'Süresi dolan',
      stalls: 'Duraksama',
      won: 'Kazandı',
      lost: 'Kaybetti',
      n: 'Deneme sayısı',
      prior_days: 'Eski model · gün',
      workshop_days: 'Atölye · gün',
      prior_wins: 'Eski model · tam tur',
      workshop_wins: 'Atölye · tam tur',
      baseline_days: 'İlk · gün',
      candidate_days: 'Aday · gün',
      baseline_wins: 'İlk · tam tur',
      candidate_wins: 'Aday · tam tur',
      baseline_score: 'İlk puan',
      candidate_score: 'Aday puanı',
      accepted: 'Aday seçildi',
      exported_days: 'Seçilen · gün',
      exported_wins: 'Seçilen · tam tur',
      yes: 'Evet',
      no: 'Hayır',
      change: 'Tam tur sayısı',
      better: 'Arttı',
      same: 'Aynı kaldı',
      worse: 'Azaldı',
      recipesNote:
        'Yemek ve kategori, tarifin adını ve menüdeki grubunu gösterir. Malzemeler tarifte kullanılan ürünlerdir. Seçenekler, yemeğin çeşitleri ve ek malzemeleridir. Bot kararları, varsa o menüden bir simülasyon örneği açar.',
      trialsNote:
        'Biftekçi kaydında deneme, oynanan turun sıra numarasıdır. Gün ve sonuç, hangi günün oynandığını ve geçilip geçilmediğini gösterir. Servis edilen ürün, masaya götürülen ürünlerin sayısıdır. Tamamlanan masa, hesabı kapanan grupları sayar. Son iki sütun, bekleme süresinin dolduğu ve ilerlemenin durduğu olayları sayar.',
      independentNote:
        'Yemek, simülasyondaki menüyü gösterir. Deneme sayısı, her modelin bu menüyle kaç kez sınandığıdır. Eski model ile Atölye modeli karşılaştırılır. Gün, bitirilen günlerin toplamıdır. Tam tur, 15 günü tamamlayan denemelerin sayısıdır.',
      selectionNote:
        'Yemek, simülasyondaki menüdür. Deneme sayısı her model için ayrıdır. İlk model eğitimden önceki, aday ise eğitimden sonraki modeldir. Gün, bitirilen günlerin toplamıdır. Tam tur, 15 günü tamamlayan deneme sayısıdır. Puan, modelleri karşılaştırmak için kullanılır. Aday seçildi sütunu hangi modelin kaydedildiğini belirtir. Son iki sütun kaydedilen modelin sonuçlarıdır.',
      live: 'Biftekçi · 10–13. günler',
      simulated: 'Simülasyon',
    },
    en: {
      title: 'Recipes and trial results',
      recipes: 'Recipes',
      trials: 'In-game trials',
      independent: 'Independent tests',
      selection: 'Model selection',
      search: 'Search table',
      all: 'All',
      count: 'records',
      empty: 'No matching records.',
      reset: 'Clear filters',
      columns: 'Column guide',
      name: 'Dish',
      category: 'Category',
      ingredients: 'Ingredients',
      variants: 'Variants',
      decision: 'Bot decisions',
      open: 'View decision',
      none: 'None',
      missing: 'Not listed',
      trial: 'Trial',
      day: 'Day',
      outcome: 'Result',
      served: 'Items served',
      tables: 'Tables completed',
      expired: 'Timeouts',
      stalls: 'Stalls',
      won: 'Won',
      lost: 'Lost',
      n: 'Trials',
      prior_days: 'Previous · days',
      workshop_days: 'Workshop · days',
      prior_wins: 'Previous · full runs',
      workshop_wins: 'Workshop · full runs',
      baseline_days: 'Initial · days',
      candidate_days: 'Candidate · days',
      baseline_wins: 'Initial · full runs',
      candidate_wins: 'Candidate · full runs',
      baseline_score: 'Initial score',
      candidate_score: 'Candidate score',
      accepted: 'Candidate chosen',
      exported_days: 'Selected · days',
      exported_wins: 'Selected · full runs',
      yes: 'Yes',
      no: 'No',
      change: 'Full runs',
      better: 'Increased',
      same: 'Unchanged',
      worse: 'Decreased',
      recipesNote:
        'Dish and category give the recipe name and menu section. Ingredients are the items used to make it. Variants list other versions and optional extras. Bot decisions opens a recorded simulation for that menu when available.',
      trialsNote:
        'Trial is the attempt number in the steak restaurant. Day and result show which day was played and whether the team cleared it. Items served counts individual deliveries. Tables completed counts groups that paid. Timeouts count waits that expired. Stalls count times when progress stopped.',
      independentNote:
        'Dish identifies the simulated menu. Trials is the number of runs per model on that menu. Previous and Workshop refer to the earlier model and the one included in the Workshop build. Days adds up all completed days. Full runs counts attempts that finished all 15 days.',
      selectionNote:
        'Dish identifies the simulated menu. Trials counts runs per model. Initial is the model before training and Candidate is the one after training. Days adds up completed days. Full runs counts attempts that finished all 15 days. Scores are used to compare models. Candidate chosen tells you whether the new model was saved. The last two columns show results for the saved model.',
      live: 'Steak restaurant · days 10–13',
      simulated: 'Simulation',
    },
  };
  const datasets = {
    recipes: {
      data: dishes,
      filter: 'category',
      cols: ['name', 'category', 'ingredients', 'variants', 'decision'],
    },
    trials: {
      data: trialData,
      filter: 'outcome',
      cols: ['trial', 'day', 'outcome', 'served', 'tables', 'expired', 'stalls'],
    },
    independent: {
      data: independent,
      filter: 'change',
      cols: ['name', 'n', 'prior_days', 'workshop_days', 'prior_wins', 'workshop_wins'],
    },
    selection: {
      data: selection,
      filter: 'accepted',
      cols: [
        'name',
        'n',
        'baseline_days',
        'candidate_days',
        'baseline_wins',
        'candidate_wins',
        'baseline_score',
        'candidate_score',
        'accepted',
        'exported_days',
        'exported_wins',
      ],
    },
  };
  let kind = 'recipes',
    query = '',
    filter = '',
    sort = 'name',
    direction = 1,
    lang,
    t;
  const get = (id) => document.getElementById(id);
  const norm = (str) =>
    String(str)
      .toLocaleLowerCase('tr')
      .replaceAll('ı', 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const escape = (str) => String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const category = (c) => (lang === 'en' ? categories[c] : c);
  const dishName = (d) => (lang === 'en' ? d.en : d.name);

  function rows() {
    if (kind === 'recipes')
      return dishes.map((d) => {
        const recipe = lang === 'en' ? window.RECIPES_EN[d.id] : d;
        return {
          id: d.id,
          name: dishName(d),
          category: category(d.category),
          ingredients: recipe.ingredients || t.missing,
          variants: recipe.variants.join(', ') || t.none,
          decision: window.PLATEUP_DECISION_IDS.includes(d.id) ? t.open : '',
          group: d.category,
        };
      });
    if (kind === 'trials')
      return trialData.map((r) => ({
        trial: r.Deneme,
        day: r.Gün,
        outcome: r.Sonuç === 'Kazandı' ? t.won : t.lost,
        served: r['Servis kalemleri'],
        tables: r['Tamamlanan masalar'],
        expired: r['Süresi dolanlar'],
        stalls: r.Duraksamalar,
        group: r.Sonuç === 'Kazandı' ? 'won' : 'lost',
      }));
    return datasets[kind].data.map((r) => {
      const d = menus.get(r.menu);
      const change = Math.sign(r.workshop_wins - r.prior_wins);
      return {
        ...r,
        name: dishName(d),
        id: d.id,
        n: r.trials,
        accepted: r.accepted ? t.yes : t.no,
        group: kind === 'selection' ? (r.accepted ? 'yes' : 'no') : ['worse', 'same', 'better'][change + 1],
      };
    });
  }

  function render() {
    lang = document.documentElement.lang;
    t = text[lang];
    const set = datasets[kind];
    mount.setAttribute('aria-labelledby', 'data-title');
    mount.innerHTML = `
    <h2 id="data-title">${t.title}</h2>
    <div class="data-tabs" role="group" aria-label="${t.title}">
    ${Object.entries(datasets)
      .map(
        ([key, value]) =>
          `<button data-kind="${key}" aria-pressed="${key === kind}">${t[key]} <small>${value.data.length}</small></button>`,
      )
      .join('')}
    </div>
    <div class="data-controls">
      <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
      <input type="search" id="data-search" aria-label="${t.search}" placeholder="${t.search}"></label>
      <select id="data-filter" aria-label="${t[set.filter]}"></select>
      <p id="data-count" role="status"></p>
    </div>
    <details class="data-help"><summary>${t.columns}</summary><p>${t[kind + 'Note']}</p></details>
    <div class="data-scroll" role="region" aria-label="${t[kind]}" tabindex="0">
      <table class="data-table"><caption class="sr-only">${t[kind]}</caption><thead></thead><tbody></tbody></table>
    </div>
    <div id="data-empty" hidden><p>${t.empty}</p><button class="data-link">${t.reset}</button></div>`;
    const select = get('data-filter'),
      search = get('data-search');
    select.add(new Option(t[set.filter] + ' · ' + t.all, ''));
    const groups = [...new Set(rows().map((r) => r.group))];
    for (const key of groups) select.add(new Option(kind === 'recipes' ? category(key) : t[key], key));
    select.value = filter;
    search.value = query;
    search.oninput = () => {
      query = search.value;
      draw();
    };
    select.onchange = () => {
      filter = select.value;
      draw();
    };
    get('data-empty').querySelector('button').onclick = () => {
      search.value = select.value = query = filter = '';
      draw();
      search.focus();
    };
    draw();
  }

  function cell(r, key) {
    const v = r[key];
    if (key === 'name')
      return `<span class="dish-cell"><svg viewBox="0 0 32 24" aria-hidden="true" shape-rendering="crispEdges">${window.MEALS[r.id]}</svg>${escape(v)}</span>`;
    if (key === 'decision')
      return v
        ? `<button class="data-link" data-decision="${r.id}" aria-label="${v} · ${escape(r.name)}">${v} ↗</button>`
        : t.none;
    if (key === 'outcome' || key === 'accepted') return `<span class="result ${r.group}">${v}</span>`;
    if (key.endsWith('_wins') || key.endsWith('_days')) {
      const total = r.n * (key.endsWith('_days') ? 15 : 1);
      return `<span class="measure">${v}<span aria-hidden="true" style="--amount:${(100 * v) / total}%"></span></span>`;
    }
    if (typeof v === 'number') return v.toLocaleString(lang, { maximumFractionDigits: 9 });
    return escape(v);
  }

  function draw() {
    const cols = datasets[kind].cols;
    const data = rows();
    const words = norm(query).trim().split(/\s+/);
    const result = data.filter((row) => {
      if (filter && row.group !== filter) return false;
      const haystack = norm(cols.map((c) => row[c]).join(' '));
      return words.every((word) => haystack.includes(word));
    });
    const collator = new Intl.Collator(lang, { numeric: true });
    result.sort(
      (a, b) =>
        direction * (typeof a[sort] === 'number' ? a[sort] - b[sort] : collator.compare(a[sort], b[sort])),
    );
    mount.querySelector('thead').innerHTML =
      '<tr>' +
      cols
        .map((c) => {
          const order = c !== sort ? 'none' : direction === 1 ? 'ascending' : 'descending';
          return `<th scope="col" aria-sort="${order}"><button data-sort="${c}">${t[c]}<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M1 6l5-5 5 5Z"/><path d="M1 10l5 5 5-5Z"/></svg></button></th>`;
        })
        .join('') +
      '</tr>';
    mount.querySelector('tbody').innerHTML = result
      .map(
        (row) =>
          '<tr>' +
          cols
            .map((key, i) => (i ? `<td>${cell(row, key)}</td>` : `<th scope="row">${cell(row, key)}</th>`))
            .join('') +
          '</tr>',
      )
      .join('');
    const context = kind === 'recipes' ? '' : (kind === 'trials' ? t.live : t.simulated) + ' · ';
    get('data-count').textContent = context + result.length + ' / ' + data.length + ' ' + t.count;
    get('data-empty').hidden = Boolean(result.length);
    const scroller = mount.querySelector('.data-scroll');
    scroller.scrollTop = 0;
    scroller.scrollLeft = 0;
  }

  mount.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { kind: next, sort: key, decision } = button.dataset;
    if (next && next !== kind) {
      kind = next;
      sort = datasets[kind].cols[0];
      direction = 1;
      query = filter = '';
      render();
      mount.querySelector(`[data-kind="${kind}"]`).focus({ preventScroll: true });
    } else if (key) {
      const scroller = mount.querySelector('.data-scroll'),
        left = scroller.scrollLeft;
      direction = sort === key ? -direction : 1;
      sort = key;
      draw();
      scroller.scrollLeft = left;
      mount.querySelector(`[data-sort="${sort}"]`).focus({ preventScroll: true });
    } else if (decision) window.selectPlateupDecision(decision);
  });
  render();
  document.addEventListener('plateup-language', render);
})();
