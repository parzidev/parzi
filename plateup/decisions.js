(() => {
 const groups=window.PLATEUP_DECISIONS, $=id=>document.getElementById(id);
 const dishKeys={tacos:'taco',pie:'meat-pie',stir_fry:'stir-fry',cakes:'cake',birthday_cake:'birthday-cake',wellington:'beef-wellington',sundae:'ice'};
 window.plateupDishKey=key=>dishKeys[key]||key;
 if(!Array.isArray(groups)||!groups.length){$('decision-result').textContent='Karar verisi bulunamadı.';return}
 const inputs=[['Sipariş','Boş tezgâh','Ocak yolu','Garson yolu','Masa yolu'],['İlk masa','İkinci masa','Kalan yemek','Yeni grup','Yol','Stok açığı'],['Doluluk','Kapasite','Temiz tabak','Talep','Tabak açığı'],['Talep','Dolu cihaz','Hazırlanan','Pişen','Yanma riski','Stok'],['Sıra','Kirli zemin','Kirli tabak','Temiz tabak','Kirli masa','Talep'],['Sıra','Talep','Kirli zemin','Bekleme','Kalan yemek','Hazır yemek'],['Talep','Dolu cihaz','Hazırlanan','Pişen','Yanma riski','Stok'],['Mutfak','Servis','Yıkama','Tarif süresi','Dün bekleme','Tabak açığı']];
 const outputs=[['Ocağa yakın','Garsona yakın','Masaya yakın','Tenha tezgâh'],['Siparişi al','Bekle'],['Bekle','Yıkamayı başlat'],['İlk istek','En çok istenen','Son istek','İlk varyant'],['Masayı topla','Yeri sil','Makineye git'],['Siparişi al','İlk hazır tabak','En acil masa','Az kalan masa'],['Ocaktan al','Hazırla','Pişir','Porsiyonla'],['Mutfak','Servis','Yıkama']];
 const titles=['Teslim yeri','Yeni sipariş','Makineyi çalıştırma','Üretim sırası','Temizlik sırası','Servis sırası','Mutfak işlemi','Satın alma'], heads=[[6,3,0],[5,1],[4,2],[7]], roles=['Aşçı · Doki Bomba','Garson · Yolcu','Bulaşıkçı · Rıdvan','Ekipman'];
 let g=Math.max(0,groups.findIndex(x=>x.key==='steak')),role=0,r=6,m=1,k=0;
 groups.forEach(x=>$('decision-menu').add(new Option(x.name,x.key))); roles.forEach((x,i)=>$('decision-role').add(new Option(x,i)));
 function setHeads(){ $('decision-head').replaceChildren(...heads[role].map(i=>new Option(titles[i],i))); r=heads[role][0] }
 const fmt=n=>Number(n).toFixed(2).replace('.',','), esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
 function draw(){
  const a=groups[g], rows=a.cases?.[r]||[], c=rows[k], net=a.nets?.[r]?.[m], stat=a.metrics?.[m];
  $('decision-menu').value=a.key; $('decision-role').value=role; $('decision-head').value=r;
  document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.model===m)));
  $('decision-sprite').innerHTML=window.MEALS?.[window.plateupDishKey(a.key)]?`<svg viewBox="0 0 32 24" aria-hidden="true" shape-rendering="crispEdges">${window.MEALS[window.plateupDishKey(a.key)]}</svg>`:'';
  $('decision-stats').textContent=stat?`${stat[0]}/${a.trials} deneme · ${stat[1]}/${a.trials*15} gün`:'';
  $('decision-prev').disabled=$('decision-next').disabled=rows.length<2;
  $('decision-index').textContent=c?`Örnek ${k+1}/${rows.length} · ${c.day}. gün · ${c.tick}. karar`:'Karar verisi yok';
  const count=a.counts?.[r]; $('decision-change').textContent=count&&count[0]?`${count[0].toLocaleString('tr-TR')} kararın ${count[1].toLocaleString('tr-TR')} tanesi değişti`:'';
  const st=a.stats; $('decision-totals').textContent=m===1&&st?`Seçilen model · 16 denemenin toplamı ${st.served} servis · ${st.tables} masa · ${st.cleaned} temizlik · ${st.washed} yıkanan tabak · ${st.burned} yanan yemek`:'';
  const svg=$('decision-graph'); svg.hidden=!c||!net; $('graph-wrap').hidden=!c||!net; $('decision-key').hidden=!c||!net; if(!c||!net){svg.innerHTML=''; svg.removeAttribute('aria-label'); $('decision-result').textContent=r===2?'Bu menüde tabak kullanılmıyor.':'Bu testlerde karşılaştırılabilir karar yok.';return}
  const model=c.models[m], ids=[0,1,2,3].filter(i=>c.mask&(1<<i)&&outputs[r][i]);
  $('decision-result').textContent=roles[role]+' · '+(outputs[r][model.win]||'Karar yok');
  const width=Math.max(280,Math.round($('graph-wrap').clientWidth)), small=width<600, left=small?87:145, right=width-(small?99:150), mid=(left+right)/2, X=[left,mid,right]; svg.setAttribute('viewBox',`0 0 ${width} 290`); const y=(i,n)=>50+i*190/Math.max(1,n-1); let lines='',nodes='',texts=`<text x="${left-10}" y="16" text-anchor="end" class="graph-heading">Girdi</text><text x="${mid}" y="16" text-anchor="middle" class="graph-heading">6 nöron</text><text x="${right+10}" y="16" class="graph-heading">Karar puanı</text>`;
  const line=(x1,y1,x2,y2,w)=>{if(w)lines+=`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${w<0?'#a83421':'#315748'}" stroke-width="${.5+Math.abs(w)*.55}" opacity=".55" ${w<0?'stroke-dasharray="4 3"':''}/>`};
  inputs[r].forEach((name,i)=>{const yy=y(i,inputs[r].length); texts+=`<text x="${left-10}" y="${yy}" text-anchor="end">${esc(name)}</text><text class="graph-value" x="${left-10}" y="${yy+14}" text-anchor="end">${fmt(c.x[i])}</text>`;nodes+=`<circle cx="${left}" cy="${yy-4}" r="5"/>`;model.h.forEach((_,j)=>line(X[0],yy-4,X[1],y(j,model.h.length)-4,net.w[6*i+j]))});
  model.h.forEach((v,j)=>{const yy=y(j,model.h.length);nodes+=`<circle cx="${mid}" cy="${yy-4}" r="5"/>`;ids.forEach((id,i)=>line(X[1],yy-4,X[2],y(i,ids.length)-4,net.o[4*j+id]))});
  ids.forEach((id,i)=>{const yy=y(i,ids.length);nodes+=`<circle cx="${right}" cy="${yy-4}" r="${id===model.win?7:5}" ${id===model.win?'class="winner"':''}/>`;texts+=`<text x="${right+10}" y="${yy}">${esc(outputs[r][id])}</text><text class="graph-value" x="${right+10}" y="${yy+14}">${fmt(model.y[id])}</text>`});
  svg.innerHTML=lines+nodes+texts;svg.setAttribute('aria-label',roles[role]+' · '+ids.map(i=>outputs[r][i]+' '+fmt(model.y[i])).join(', '));
 }
 setHeads(); $('decision-menu').onchange=e=>{g=groups.findIndex(x=>x.key===e.target.value);k=0;draw()};$('decision-role').onchange=e=>{role=+e.target.value;setHeads();k=0;draw()};$('decision-head').onchange=e=>{r=+e.target.value;k=0;draw()};document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{m=+b.dataset.model;draw()});
 $('decision-prev').onclick=()=>{k=(k-1+groups[g].cases[r].length)%groups[g].cases[r].length;draw()};$('decision-next').onclick=()=>{k=(k+1)%groups[g].cases[r].length;draw()};
 $('decision-table').innerHTML=groups.map((a,i)=>`<tr><th><button data-group="${i}">${esc(a.name)}</button></th>${a.metrics.map(s=>`<td>${s[0]}/${a.trials} · ${s[1]}/${a.trials*15}</td>`).join('')}</tr>`).join('');
 $('decision-table').onclick=e=>{const b=e.target.closest('[data-group]');if(b){g=+b.dataset.group;k=0;draw();$('decisions').scrollIntoView({behavior:'smooth'});$('decision-menu').focus({preventScroll:true})}};
 window.selectPlateupDecision=key=>{const i=groups.findIndex(x=>window.plateupDishKey(x.key)===key);if(i<0)return;g=i;k=0;draw();$('decisions').scrollIntoView({behavior:'smooth'})}; draw();
 let graphWidth=0; new ResizeObserver(entries=>{const w=entries[0].contentRect.width;if(w && Math.abs(w-graphWidth)>1){graphWidth=w;draw()}}).observe($('decisions'));
})();
