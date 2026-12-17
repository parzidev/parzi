// Pixel-art main dishes. Fragments share a 32 × 24 coordinate system.
(() => {
  const p = (d, fill, stroke = '#493229') => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`;
  const r = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const dots = (c, points) => points.map(([x,y,w=2,h=2]) => r(x,y,w,h,c)).join('');
  const bowl = (food, toppings) => p('M3 13H29L27 19H25V21H7V19H5Z','#e8c78e') + p('M4 11H28V15H26V17H6V15H4Z',food) + toppings + r(8,19,15,1,'#fff1cb');
  const noodles = (sauce, extras) => bowl('#e9b96d', p('M7 10H10V8H21V10H25V12H23V14H8V13H6Z',sauce) + dots('#ffe19a',[[7,12,4,1],[13,10,5,1],[18,14,5,1],[10,15,4,1]]) + extras);
  const salad = (extra) => bowl('#71a849', dots('#b9d66a',[[6,10,4,3],[12,8,4,4],[20,9,5,3],[9,14,4,2],[19,14,4,2]]) + extra);
  const roast = (body, top) => p('M4 12H6V8H9V6H22V8H26V11H28V17H26V20H23V21H8V20H5V18H4Z',body) + p('M7 11H9V8H21V9H24V12H22V14H9V13H7Z',top,'none') + dots('#f6ce86',[[9,9,6,1],[19,10,3,1],[7,16,2,2]]) + dots('#794029',[[11,17,3,2],[19,16,4,2],[24,14,2,2]]);
  const pie = (fill) => p('M4 13H28L26 20H24V21H8V20H6Z','#b66e37') + p('M4 11H6V8H9V7H23V8H26V10H28V13H4Z',fill) + dots('#ffe1a0',[[8,9,5,1],[18,9,4,1],[6,12,19,1]]) + dots('#a65a30',[[11,10,2,1],[20,11,2,1]]);
  const bread = (inside) => p('M3 14H29V18H27V20H5V18H3Z','#c9803c') + r(5,16,22,2,inside) + p('M3 12H29V14H3Z','#75a640') + p('M4 10H28V12H4Z','#a74832') + p('M4 10V8H6V6H10V5H22V6H26V8H28V10Z','#e8aa59') + dots('#ffe1a1',[[9,7],[16,6],[22,8]]);
  const meals = {
    'beef-wellington': roast('#cf893c','#e6b761') + p('M12 12H20V18H12Z','#994c44') + r(14,13,4,3,'#df8a78'),
    breakfast: p('M4 14H28V19H26V21H6V19H4Z','#e9d2a8') + p('M5 11H14V17H5Z','#f7eacb') + p('M8 12H11V15H8Z','#efad37') + p('M17 10H26V14H17Z','#a95736') + r(18,11,7,1,'#e79255') + r(17,16,8,2,'#b86c42'),
    burger: bread('#743e2c'),
    dumplings: p('M3 16H5V12H8V10H12V12H14V17H12V20H5V19H3Z','#e6ba77') + p('M12 16H14V11H17V9H21V11H24V16H22V20H14Z','#f2cd8c') + p('M21 17H23V13H26V12H29V18H27V21H22Z','#dbad6b') + dots('#fff0bd',[[7,12,3,1],[16,11,4,1],[24,14,3,1]]),
    fajitas: p('M3 15H29V19H27V21H5V19H3Z','#70442e') + dots('#d65037',[[6,10,5,4],[18,11,6,3]]) + dots('#efbc4f',[[11,8,4,6],[23,8,3,5]]) + dots('#76a94b',[[5,13,5,2],[15,12,5,3],[24,14,3,2]]) + dots('#bd7540',[[9,14,5,3],[19,14,5,3]]),
    fish: p('M3 12H6V10H9V8H21V10H24L29 7V18L24 15H22V18H10V17H7V15H3Z','#78a5a1') + p('M9 11H21V13H23V15H9Z','#c5d8be','none') + r(7,11,2,2,'#493229') + r(14,9,6,1,'#e2eee0'),
    'crab-cakes': p('M3 14H5V11H13V13H15V18H13V20H5V19H3Z','#cf793e') + p('M15 13H17V10H25V12H28V18H26V20H17V19H15Z','#df8d43') + dots('#f9d276',[[6,13,3,2],[10,16,2,2],[19,12,4,2],[23,16,2,2]]) + dots('#719449',[[7,17],[20,16]]),
    oysters: p('M3 12H14V18H12V20H6V18H4Z','#928a80') + p('M17 12H29V18H27V20H20V18H18Z','#928a80') + p('M5 12H12V16H6Z','#e9ddc3','none') + p('M19 12H27V16H20Z','#e9ddc3','none') + dots('#fff5dc',[[8,13,3,2],[22,13,3,2]]),
    hotdog: p('M3 12H29V17H27V20H5V18H3Z','#e8ad5a') + p('M4 11H27V15H4Z','#a44732') + p('M6 10H26V12H6Z','#e8b15e') + p('M7 13H11V12H15V14H19V12H24V13H26V14H20V15H15V13H11V14H7Z','#f3d15e','none'),
    lasagne: p('M4 10H27V19H25V21H6V19H4Z','#c77b37') + r(6,15,19,2,'#f1c675') + r(6,18,19,1,'#a34c32') + p('M4 9H27V12H4Z','#d65f3d') + dots('#f7d789',[[7,9,5,2],[15,10,5,2],[22,9,3,2]]) + dots('#6e9848',[[12,10],[20,9]]),
    'nut-roast': roast('#9d643b','#c99558') + dots('#f4d19b',[[10,13],[15,15],[21,12]]),
    'white-sauce-pasta': noodles('#f5e5bd',dots('#759c52',[[10,11],[19,12],[23,11]])),
    'meat-pie': pie('#d49a55'),
    pizza: p('M3 9H29L26 19H23V21H9V19H6Z','#c57c3c') + p('M5 9H27L24 17H22V19H10V17H8Z','#eab75c') + dots('#ba4936',[[8,10,4,3],[18,10,4,3],[13,15,4,3],[22,14,3,2]]) + dots('#f9df98',[[13,10,3,2],[19,15,3,2]]) + dots('#729949',[[10,15],[23,11]]),
    pomodoro: noodles('#d45e3b',dots('#749c4b',[[12,10],[20,12],[16,14]])),
    'roast-meat': roast('#a85434','#dc8a50'),
    salad: salad(dots('#df5b45',[[8,11,3,3],[20,12,3,3]]) + dots('#f4d873',[[15,12,3,2]])),
    'apple-salad': salad(dots('#e95b48',[[8,11,4,3],[19,12,4,3]]) + dots('#f7e1b1',[[9,11,2,2],[20,12,2,2]])),
    'potato-salad': salad(dots('#f1d483',[[8,11,4,3],[15,9,4,3],[21,13,4,3],[12,14,4,2]])),
    sandwich: p('M3 18L15 5H18L29 18V21H3Z','#db9d56') + p('M6 17L15 8H17L26 17Z','#f6dc9e') + p('M7 17H25V19H7Z','#78a448') + r(9,16,14,1,'#d5543c') + r(11,14,10,2,'#bd7950'),
    bolognese: noodles('#b74b32',dots('#e9a55d',[[10,10,3,2],[17,11,3,2],[22,12,2,2]])),
    steak: p('M3 13H5V9H9V7H23V9H27V12H29V17H27V19H23V21H8V20H5V18H3Z','#a95737') + p('M7 11H10V9H22V11H25V14H23V16H8V15H7Z','#d7824e','none') + dots('#753d2b',[[10,12,3,1],[16,10,3,1],[20,13,3,1]]) + r(8,10,4,1,'#f1ae70'),
    'stir-fry': bowl('#ead09a',dots('#e0643d',[[7,11,4,2],[20,13,4,2]]) + dots('#7ca84b',[[12,9,3,3],[23,10,3,3],[15,14,4,2]]) + dots('#c89657',[[9,14,3,2],[18,10,3,2]])),
    taco: p('M3 18H5V12H7V8H10V6H22V8H25V12H27V18H29V21H3Z','#e7af4e') + p('M7 16V12H9V10H23V12H25V16Z','#8d4e32') + dots('#78a64b',[[8,10,4,2],[15,9,4,2],[21,11,3,2]]) + dots('#e65b3e',[[11,12,3,2],[19,12,3,2]]) + dots('#f8d778',[[7,17,3,2],[22,17,3,2]]),
    turkey: roast('#b85f31','#df9550') + p('M22 13H26V11H28V9H30V13H28V16H25V18H22Z','#c77941') + p('M28 9H30V7H31V11H29Z','#f4e4bf') + r(9,10,8,1,'#f6c17c')
  };
  window.MEALS = {...window.MEALS, ...meals};
})();
