(() => {
  if(window.weather===undefined)window.weather=null;
  window.mood = window.createMood();
  const el = id => document.getElementById(id);
  const stage = el('istanbul'), dialog = el('below');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const destinations = [...stage.querySelectorAll('[data-stop]')];
  const open = id => {
    if (dialog.open) return;
    if (id === 'films') location.assign(films.href);
    else window.panels.open(id);
  };
  const films = stage.querySelector('[data-stop=films]');
  const flight = window.createFlight?.(el('crow'), stage, open);
  const sea = window.createSea?.(el('water'));
  const city = window.createCity?.(el('sky'),el('hills'),el('city'),el('island'));
  const time = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'});
  const tick = () => el('clock').textContent = time.format(new Date());
  tick(); setInterval(tick, 10000);
  async function live(path, apply) {
    try {
      const res = await fetch('https://fitbit.parzi.dev/api/'+path+'?view=portfolio',{cache:'no-store',signal:AbortSignal.timeout(9000)});
      if (res.ok) apply(await res.json());
    } catch { /* The last reading is already set in the markup. */ }
  }
  function update() {
    live('adim', data => {
      const steps = parseInt(data?.['activities-steps']?.[0]?.value,10);
      if (steps >= 0) el('steps').textContent = steps.toLocaleString('en-US')+' steps';
    });
    live('sleep/suan', ({data}) => {
      if (typeof data?.is_sleeping === 'boolean') el('sleep').textContent = data.is_sleeping ? 'asleep' : 'awake';
    });
  }
  update(); setInterval(update,300000);
  el('list').onclick = () => open('index');
  el('profile').onclick = el('here').onclick = () => open('about');
  dialog.addEventListener('close',() => flight?.takeOff());
  // Coming back from the films page restores this one mid-landing.
  window.addEventListener('pageshow',e => { if(e.persisted) flight?.takeOff(); });
  window.addEventListener('keydown', e => {
    if (!dialog.open && !e.altKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase()==='l') {
      e.preventDefault();open('index');
    }
  });
  destinations.forEach(d => d.onclick = e => {
    if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = d.dataset.stop;
    if (!flight || reduced.matches) open(id);
    else flight.flyTo(id);
  });
  // Gliding is an alternate route through the same work. Never open a page on its own.
  const feature = el('feature'), items = window.panels.entries;
  const groups = ['apps','services','experiments'].map(kind => items.filter(item => item.kind === kind));
  const work = [];
  for (let i=0; i<Math.max(...groups.map(group=>group.length)); i++) {
    for (const group of groups) if (group[i]) work.push(group[i]);
  }
  let sequence=0, nextAt=6, shown=false;
  function steer(event) {
    if (event && feature.contains(event.target)) return;
    nextAt=t+6;
    if (document.activeElement!==feature) {
      feature.hidden=true;shown=false;
    }
  }
  function showWork() {
    if (reduced.matches || h<560) {feature.hidden=true;shown=false;return;}
    if (t<nextAt || document.activeElement===feature || feature.matches(':hover')) return;
    if (shown) {feature.hidden=true;shown=false;nextAt=t+1.6;return;}
    const item=work[sequence++%work.length];
    const image=feature.querySelector('img');
    image.src=item.icon || item.shot;
    image.className=item.icon?'icon':'still';
    feature.href=item.url;
    feature.querySelector('strong').textContent=item.name+' ↗';
    feature.querySelector('small').textContent=item.what;
    feature.hidden=false;shown=true;nextAt=t+5.8;
  }
  let w,h,t=0,prev=0;
  stage.addEventListener('pointerdown',steer);
  window.addEventListener('keydown',steer);
  dialog.addEventListener('close',()=>steer());
  feature.addEventListener('blur',()=>{nextAt=t+2;});

  const screen=el('openair');
  function dress() {
    const root=document.documentElement;
    root.classList.toggle('dark',mood.dark);
    root.style.setProperty('--dusk',mood.tintAlpha.toFixed(2));
    root.style.setProperty('--abyss',mood.dark?'#07283a':'#0a3d53');
    document.querySelector('meta[name=theme-color]').content=mood.sky[0];
  }
  // Follow the sun without repainting more often than the eye can tell.
  setInterval(()=>{
    const next=window.createMood();
    if(Math.abs(next.altitude-mood.altitude)>(mood.altitude>-14&&mood.altitude<16?.6:4)){window.mood=next;resize();}
  },60000);
  // The rooftop shows the real list, one hard cut every few seconds. Landing opens the film on screen.
  const still=screen.querySelector('img'), reel=window.films;
  let cut=Math.floor(Math.random()*reel.length);
  function nextStill() {
    const film=reel[cut++%reel.length], ready=new Image();
    ready.onload=()=>{still.src=ready.src;still.style.objectPosition=film.at;screen.classList.add('on');films.href='myfilms.html?film='+film.id;};
    ready.src='https://image.tmdb.org/t/p/w300/'+film.still;
  }
  nextStill();
  if(!reduced.matches)setInterval(()=>{if(!dialog.open&&!document.hidden)nextStill();},4200);
  // Weather over the Bosphorus. ?w=snow|rain|fog|cloud previews one.
  const sky=window.createWeather(el('weather'));
  window.readWeather(found=>{
    window.weather=found;window.mood=window.createMood();
    if(found.temperature!==null)el('degrees').textContent=found.temperature+'°C';
    el('degrees').title=found.name;
    resize();
  });
  function resize() {
    w=stage.clientWidth;h=stage.clientHeight;
    city?.resize(w,h); sea?.resize(w,h,.68*h,w*(w<700?mood.x+.03:mood.x));dress();flight?.resize(w,h);sky.resize(w,h);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if(dialog.open && t) {prev=now;return;}
    if(now-prev<15) return;
    t+=Math.min(.2,(now-prev)/1000);prev=now;
    const drift = reduced.matches ? 0 : flight?.getDrift() || 0;
    const spots = city?.draw(drift) || [{id:'experiments',x:w*.21,y:h*.38},{id:'films',x:w*.8,y:h*.46},{id:'services',x:w*.81,y:h*.7}];
    sea?.draw(reduced.matches ? 0 : t,drift);
    spots.push({id:'apps',...(sea?.perch()||{x:w*.37,y:h*.75})});
    for(const d of destinations) {
      const p=spots.find(s=>s.id===d.dataset.stop);
      d.style.left=p.x.toFixed(1)+'px';d.style.top=p.y.toFixed(1)+'px';
      if(p.screen){screen.style.width=p.screen.sw+'px';screen.style.height=p.screen.sh+'px';screen.style.transform=`translate3d(${(p.x-p.screen.sw/2).toFixed(1)}px,${p.screen.top.toFixed(1)}px,0)`;}
    }
    flight?.draw(t,spots,false,reduced.matches);
    sky.draw(t,reduced.matches);
    showWork();
  }
  window.addEventListener('resize',resize); resize(); frame(performance.now()+16);
})();
