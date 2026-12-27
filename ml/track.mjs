// The road is cached separately from the animated race layer.
export function createTrack(canvas) {
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  let cachedRoad, cachedHalfWidth, cachedWidth, cachedHeight, cachedTheme;
  const W = 1200, H = 480;
  function trace(c, points) {
    c.beginPath();
    if (!points.length) return;
    c.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
  }
  function position(path, frame) {
    if (!path || !path.length) return null;
    const i = Math.min(path.length - 1, Math.max(0, Math.floor(frame)));
    const p = path[i], q = path[Math.min(i + 1, path.length - 1)];
    const t = Math.min(1, Math.max(0, frame - i));
    const da = Math.atan2(Math.sin(q.a - p.a), Math.cos(q.a - p.a));
    return {x:p.x + (q.x-p.x)*t, y:p.y + (q.y-p.y)*t, a:p.a + da*t};
  }
  function staticLayer(road, theme, width, height) {
    layer.width = width; layer.height = height;
    const c = layer.getContext('2d'); c.setTransform(width/W,0,0,height/H,0,0);
    const dark = theme === 'dark', points = road.points, hw = road.halfWidth;
    c.fillStyle = dark ? '#171716' : '#f2f3f4'; c.fillRect(0,0,W,H);
    // Fine paper stipple and meandering contour lines.
    c.fillStyle = dark ? '#ffffff0b' : '#1414140a';
    for (let i=0;i<2600;i++) { const x=(i*719)%W, y=(i*379+Math.floor(i/13)*17)%H; c.fillRect(x,y,.7,.7); }
    c.strokeStyle = dark ? '#ffffff12' : '#16161612'; c.lineWidth=.7;
    for(let n=-4;n<18;n++) { c.beginPath(); for(let x=0;x<=W;x+=10) { const y=n*35+20+12*Math.sin(x/105+n*.53)+6*Math.sin(x/43+n); if(x===0)c.moveTo(x,y);else c.lineTo(x,y); } c.stroke(); }
    // Restrained drafting grid and registration marks.
    c.strokeStyle = dark ? '#ffffff0b' : '#1616160a'; c.lineWidth = 1;
    for(let x=40;x<W;x+=40){c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}
    for(let y=40;y<H;y+=40){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
    c.strokeStyle = dark ? '#ffffff32' : '#16161630';
    for(let x=40;x<W;x+=80) { c.beginPath(); c.moveTo(x,12); c.lineTo(x,18); c.moveTo(x,H-12); c.lineTo(x,H-18); c.stroke(); }
    c.lineJoin='round'; c.lineCap='butt';
    trace(c,points); c.lineWidth=hw*2+15; c.strokeStyle=dark?'#dedbd1':'#252522'; c.stroke();
    trace(c,points); c.lineWidth=hw*2+8; c.strokeStyle='#b65d4e'; c.stroke();
    trace(c,points); c.lineWidth=hw*2+8; c.strokeStyle='#e8e3d5'; c.setLineDash([13,13]); c.stroke(); c.setLineDash([]);
    trace(c,points); c.lineWidth=hw*2; c.strokeStyle=dark?'#3c3c39':'#454541'; c.stroke();
    trace(c,points); c.lineWidth=1; c.strokeStyle='#ffffff25'; c.setLineDash([8,12]); c.stroke(); c.setLineDash([]);
    // Starting slots follow the first road segment.
    if(points.length>1) {
      const p=points[0], q=points[1], a=Math.atan2(q.y-p.y,q.x-p.x);
      c.save(); c.translate(p.x,p.y); c.rotate(a); c.strokeStyle='#f0eee680'; c.lineWidth=1;
      for(let i=0;i<4;i++) for(const side of [-1,1]) { const x=18+i*19, y=side*hw*.42; c.beginPath();c.moveTo(x-5,y-5);c.lineTo(x+5,y-5);c.lineTo(x+5,y+5);c.stroke(); }
      c.restore();
      const e=points[points.length-1], prev=points[points.length-2], ea=Math.atan2(e.y-prev.y,e.x-prev.x);
      c.save(); c.translate(e.x,e.y); c.rotate(ea); const size=7;
      for(let x=0;x<2;x++) for(let y=-Math.floor(hw/size);y<Math.floor(hw/size);y++) {c.fillStyle=(x+y)%2?'#252522':'#f1efe7';c.fillRect(x*size-7,y*size,size,size);}
      c.restore();
      c.font='600 10px system-ui, sans-serif'; c.letterSpacing='2px'; c.fillStyle=dark?'#d8d5ca':'#514f49';
      c.fillText('START',p.x, p.y > H/2 ? 22 : H-16); c.fillText('FINISH',e.x-35, e.y > H/2 ? 22 : H-16);
    }
  }
  function trail(car, frame, color, length) {
    const path=car.path; if(!path || path.length<2) return;
    const end=Math.min(path.length-1,Math.floor(frame)), start=Math.max(0,end-length);
    if(end<=start) return;
    ctx.beginPath();ctx.moveTo(path[start].x,path[start].y);
    for(let i=start+1;i<=end;i++)ctx.lineTo(path[i].x,path[i].y);
    ctx.strokeStyle=color;ctx.lineWidth=0.9;ctx.stroke();ctx.setLineDash([]);
  }
  function carShape(p, color, alpha, stopped, lead, ghost=false) {
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.globalAlpha=alpha;
    if(stopped) {ctx.strokeStyle=ghost?'#e0ddd5':'#ec8067';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-6,-6);ctx.lineTo(6,6);ctx.moveTo(-6,6);ctx.lineTo(6,-6);ctx.stroke();}
    ctx.fillStyle='#1b1b19';
    for(const x of [-4,3]) for(const y of [-4,4]) {ctx.beginPath();ctx.roundRect(x-2,y-1.5,4,3,1);ctx.fill();}
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(3,-2);ctx.lineTo(-4,-2.4);ctx.lineTo(-7,-1.5);ctx.lineTo(-7,1.5);ctx.lineTo(-4,2.4);ctx.lineTo(3,2);ctx.closePath();ctx.fill();
    ctx.fillStyle='#b95543';ctx.fillRect(1,-.7,5,1.4);ctx.fillStyle='#282824';ctx.beginPath();ctx.arc(-1,0,1.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#eee8d8';ctx.beginPath();ctx.arc(-1,0,1,0,Math.PI*2);ctx.fill();
    if(lead){ctx.strokeStyle='#f6f1e2';ctx.lineWidth=.6;ctx.stroke();}
    ctx.restore();
  }
  return { draw({road,cars=[],frame=0,theme='light',ghosts=[],showTrails=false}) {
    if(!road?.points?.length) return;
    const rect=canvas.getBoundingClientRect(), dpr=Math.min(window.devicePixelRatio || 1,2);
    const width=Math.max(1,Math.round(rect.width*dpr)), height=Math.max(1,Math.round(rect.height*dpr));
    if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
    if(road!==cachedRoad || road.halfWidth!==cachedHalfWidth || width!==cachedWidth || height!==cachedHeight || theme!==cachedTheme){staticLayer(road,theme,width,height);cachedRoad=road;cachedHalfWidth=road.halfWidth;cachedWidth=width;cachedHeight=height;cachedTheme=theme;}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);ctx.drawImage(layer,0,0);
    ctx.setTransform(width/W,0,0,height/H,0,0);ctx.lineCap='round';ctx.lineJoin='round';
    const local = car => frame - (car.delay || 0);
    if(showTrails){
      for(const car of ghosts || []) {const f=local(car);if(f>=0){ctx.setLineDash([3,4]);trail(car,f,theme==='dark'?'#f2eee460':'#dedbd090',70);}}
      for(const car of cars) {const f=local(car);if(f>=0)trail(car,f,'#e99a7b55',45);}
    }
    for(const car of ghosts || []) {const f=local(car);if(f<0)continue;const p=position(car.path,f);if(!p)continue;const crashed=f>=car.path.length-1&&!car.finished;carShape(p,'#c6c4bc',.4,crashed,false,true);}
    let leader=null, leadPosition=null;
    for(const car of cars){const f=local(car);if(f<0)continue;const p=position(car.path,f);if(!p)continue;const ended=f>=car.path.length-1, crashed=ended&&!car.finished;
      if(!ended && (!leadPosition || p.x>leadPosition.x)){leader=car;leadPosition=p;}
      carShape(p,crashed?'#c66e5b':'#f0e9d8',crashed?.42:ended?.25:.58,crashed,false);
    }
    if(leader)carShape(leadPosition,'#e67659',.98,false,true);
  }};
}
