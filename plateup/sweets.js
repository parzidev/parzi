// Pixel-art dessert and drink sprites, drawn in a 32 × 24 coordinate space.
(() => {
  const p = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const r = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const ink='#493229', cream='#fff0c1', white='#fff8dc', red='#d94c49', pink='#f59ba2', gold='#e4a54e', brown='#9b5939';
  const plate = p('M2 19h28v2h-2v1H4v-1H2z',ink)+r(4,19,24,2,cream);
  const cake = (body, icing, top='') => plate+p('M5 8h22v11H5z',ink)+r(7,9,18,9,body)+r(7,12,18,2,icing)+r(7,8,18,3,icing)+top;
  const pie = (filling, detail) => plate+p('M4 14h24v5H4z M7 10h18v4H7z',ink)+r(6,14,20,4,gold)+r(8,11,16,3,filling)+detail;
  const cup = (liquid, garnish='') => p('M5 7h20v3h3v7h-3v2h-2v3H9v-2H7v-2H5z',ink)+r(7,9,16,9,cream)+r(9,18,12,2,cream)+r(9,9,12,3,liquid)+r(25,12,2,4,cream)+garnish;
  const glass = (filling, top) => p('M7 5h18v4h-1v9h-2v3H10v-3H8V9H7z',ink)+r(9,7,14,9,'#e2f2df')+r(10,11,12,7,filling)+r(12,18,8,2,filling)+top;
  const sprites = {
    'cake': cake('#e9b77a',pink,r(10,5,12,3,red)+r(13,4,5,1,white)),
    'big-cake': plate+p('M3 10h26v9H3z M6 5h20v5H6z',ink)+r(5,11,22,7,'#e8bb82')+r(5,13,22,2,pink)+r(8,6,16,4,cream)+r(8,5,16,2,pink)+r(10,3,3,2,red)+r(19,3,3,2,red),
    'birthday-cake': cake('#d89b63',pink,r(9,4,2,4,'#7ebbb2')+r(15,3,2,5,'#7ebbb2')+r(21,4,2,4,'#7ebbb2')+r(9,2,2,2,gold)+r(15,1,2,2,gold)+r(21,2,2,2,gold)),
    'brownies': plate+p('M4 10h23v9H4z M7 7h17v3H7z',ink)+r(6,11,19,7,'#794332')+r(8,8,15,3,brown)+r(9,12,2,2,'#e0a36b')+r(18,14,3,2,'#e0a36b'),
    'cheese-board': p('M2 17h28v5H2z',ink)+r(4,18,24,3,'#b3794c')+p('M5 16V9h9v7z M16 16V8h3l8 8z',ink)+r(6,10,7,6,'#f5d271')+p('M17 15V9h2l6 6z','#f8df8c')+r(8,12,2,2,gold)+r(19,12,2,2,gold),
    'cherry-pie': pie(red,p('M8 11h16v1H8z M11 10h2v5h-2z M18 10h2v5h-2z',cream)+r(8,16,16,1,'#f5c875')),
    'apple-pie': pie('#d98950',p('M8 11h16v1H8z M10 10h2v5h-2z M17 10h2v5h-2z',cream)+r(21,8,2,2,'#82a05b')),
    'pumpkin-pie': plate+p('M4 18 12 8h12l4 10v2H4z',ink)+p('M7 17 13 10h10l3 7z','#e8893e')+r(6,18,20,2,gold)+r(16,12,5,2,cream)+r(18,10,3,2,white),
    'coffee': cup('#704431',r(10,10,8,1,'#bd8051')),
    'tea': cup('#b96835',r(19,11,1,5,white)+r(19,16,3,2,'#e6c477')),
    'latte': cup('#b77d52',p('M12 10h3v1h2v-1h3v2h-2v1h-4v-1h-2z',white)),
    'iced-coffee': glass('#a96c47',r(11,8,4,3,white)+r(17,9,4,3,white)+r(20,3,2,5,ink)),
    'affogato': glass('#83503a',p('M10 10V7h2V5h8v2h2v3z',cream)+r(13,6,5,2,white)+r(17,9,4,2,brown)),
    'cookies': plate+p('M3 13h3v-3h8v2h3v6H3z M15 12h2V8h8v2h3v8H15z',ink)+r(5,13,10,5,gold)+r(7,11,6,2,gold)+r(17,11,9,7,'#d99a53')+r(19,9,5,2,'#d99a53')+r(8,13,2,2,brown)+r(20,12,2,2,brown)+r(23,15,2,2,brown),
    'cupcake': plate+p('M8 12h16l-2 8H10z M7 12V9h3V6h4V4h5v2h4v3h2v3z',ink)+p('M10 13h12l-2 6h-8z','#d77e65')+p('M9 10h3V7h4V5h2v2h4v3h1v1H9z',pink)+r(13,8,7,1,white)+r(15,3,3,2,red),
    'doughnuts': plate+p('M5 9h2V7h7v2h2v8h-2v2H7v-2H5z M16 8h2V6h7v2h2v9h-2v2h-7v-2h-2z',ink)+r(7,9,7,8,gold)+r(18,8,7,9,pink)+r(9,11,3,3,ink)+r(20,11,3,3,ink)+r(19,9,2,1,white)+r(23,15,1,2,white),
    'ice': p('M10 12h12l-1 3h-2v3h-2v4h-2v-4h-2v-3h-2z M8 10V7h2V5h3V3h6v2h3v2h2v3h-2v3H10v-3z',ink)+p('M12 13h8l-1 3h-2v3h-2v-3h-2z',gold)+p('M10 9V7h3V5h6v2h3v3H10z',cream)+r(12,7,4,1,white)+r(16,14,2,2,brown),
    'sundae': glass('#e8a5a3',p('M9 9V6h3V4h3V2h4v2h3v2h2v3z',cream)+r(12,6,8,2,white)+r(15,2,3,2,red)+r(18,10,3,3,brown)),
    'poached-pear': plate+p('M14 5h-2V3h3V1h2v4h3v3h2v3h2v5h-2v3H10v-3H8v-5h2V8h2V5z',ink)+p('M14 6h4v3h3v3h1v4h-2v2h-8v-2h-2v-4h2V9h2z','#efbd57')+r(13,9,2,5,cream)+r(16,2,3,3,'#7d9951'),
    'sticky-toffee-pudding': plate+p('M6 11h20v8H6z M9 8h14v3H9z',ink)+r(8,11,16,7,'#ad713f')+r(10,9,12,3,'#6e3e2d')+r(11,11,3,3,'#6e3e2d')+r(18,10,3,5,'#6e3e2d')+r(11,9,7,1,'#e7b66d'),
    'strawberry-trifle': glass('#f1bc82',r(10,10,12,3,red)+r(10,14,12,3,cream)+p('M10 7V5h3V3h6v2h3v2z',white)+r(14,2,4,3,red)+r(15,1,2,1,'#6f9a54')),
    'waffles': plate+p('M4 10h21v9H4z M8 6h20v9H8z',ink)+r(6,11,17,6,gold)+r(10,8,16,6,'#eab761')+p('M13 8v6m5-6v6m5-6v6M10 10h16m-16 3h16',ink)+r(15,7,4,3,cream)+r(16,7,3,1,white)
  };
  window.MEALS = {...window.MEALS, ...sprites};
})();
