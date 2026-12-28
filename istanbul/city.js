// A panoramic print of the Golden Horn. The three plates move at different depths.
(() => {
  const tau=Math.PI*2;
  let seed=42;
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const range=(a,b)=>a+(b-a)*rand();
  const pick=items=>items[Math.floor(rand()*items.length)];
  window.createCity=function(sky,hills,city,island,options={}) {
    let mood=window.createMood(),cinema;
    let w,h,H,mob,c,ratio,towerX,towerY,mosqueX,mosqueY,lighthouse;
    let toning=false;
    // Printed colours sink into the evening; lamps are painted raw.
    const tone=col=>{
      if(!toning||typeof col!=='string'||mood.tintAlpha<.002)return col;
      const mix=[1,3,5].map(i=>{const v=parseInt(col.slice(i,i+2),16);return Math.round(v+(parseInt(mood.tint.slice(i,i+2),16)-v)*mood.tintAlpha).toString(16).padStart(2,'0')});
      return '#'+mix.join('')+col.slice(7);
    };
    const raw=draw=>{const was=toning;toning=false;draw();toning=was};
    const lamp=v=>['#ffcf86','#f8b765','#ffe2ab','#f3a457'][Math.floor(v*997)%4];
    const rect=(x,y,a,b,col)=>{c.fillStyle=tone(col);c.fillRect(x,y,a,b)};
    const line=(x,y,X,Y,col,width=1)=>{c.strokeStyle=tone(col);c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
    const shape=(coords,col)=>{
      c.beginPath();c.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
      c.closePath();c.fillStyle=tone(col);c.fill();
    };
    const oval=(x,y,r,a,col)=>{c.fillStyle=tone(col);c.beginPath();c.ellipse(x,y,r,a,0,0,tau);c.fill()};
    const path=(d,col)=>{c.fillStyle=tone(col);c.fill(new Path2D(d))};
    function start(canvas,extra) {
      const e=extra?48:0;
      canvas.width=Math.ceil((w+e*2)*ratio);canvas.height=Math.ceil(h*ratio);
      c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,e*ratio,0);
    }
    function atmosphere() {
      const g=c.createLinearGradient(0,0,0,H);
      mood.sky.forEach((col,i)=>g.addColorStop(i*.25,col));
      rect(0,0,w,H+1,g);
      celestial();
      // A closed sky: long flat banks, printed one over another.
      for(let i=0;i<Math.round(mood.cover*15);i++){
        const yy=h*(.05+.5*rand()),xx=range(-.25,.85)*w,ww=w*range(.35,.8),hh=h*range(.018,.05),bank=[xx,yy];
        for(let k=1;k<52;k++){const p=k/52;bank.push(xx+ww*p,yy-Math.sin(Math.PI*p)**.8*hh*(.62+.24*Math.sin(9*p+i*2)+range(-.07,.07)))}
        bank.push(xx+ww,yy,xx+ww*.7,yy+hh*.2,xx+ww*.2,yy+hh*.12);
        shape(bank,fade(mood.cloud,mood.cloudAlpha*(mood.night?.5:.42)));
      }
      for(const [cx,cy,length,depth] of [[.17,.293,.39,.017],[.03,.319,.39,.007],[.87,.17,.28,.014],[.92,.191,.30,.005],[.74,.458,.48,.01],[.57,.483,.32,.005],[.31,.525,.27,.009],[.53,.177,.15,.003],[.8,.32,.13,.003]]) {
        const xx=(cx-length*.5)*w,yy=h*cy,ww=length*w,hh=h*depth;
        const edges=[xx,yy];
        for(let i=1;i<44;i++){
          const p=i/44;
          edges.push(xx+ww*p,yy-Math.sin(Math.PI*p)**2*hh*(1+Math.sin(13*p)*.4+range(-.15,.15)));
        }
        edges.push(xx+ww,yy,xx+ww*.83,yy+1,xx+ww*.36,yy+hh*.23);
        shape(edges,fade(mood.cloud,mood.cloudAlpha));
        for(let k=0;k<5;k++)rect(xx+range(.05,.74)*ww,yy+range(.1,.57)*hh,ww*range(.03,.38),range(.35,1.3),fade(mood.cloud,Math.min(1,mood.cloudAlpha*1.3)));
      }
    }
    const fade=(color,alpha)=>color+Math.round(255*Math.max(0,Math.min(1,alpha))).toString(16).padStart(2,'0');
    function celestial() {
      if(mood.night)for(let i=0;i<(mob?90:210);i++){
        const y=rand()**1.6*H*.86,size=range(.5,1.45);
        rect(rand()*w,y,size,size,fade('#e9e6cf',range(.14,.72)*(1-y/H)*(1-mood.cover)));
      } else for(let i=0;i<4;i++)rand();
      if(!mood.night&&mood.altitude<1){
        // Afterglow stays on the ridge where the sun went down.
        const gx=w*(mob?mood.x+.03:mood.x),ember=c.createRadialGradient(gx,H*.88,0,gx,H*.88,w*(mob?.7:.42));
        const strength=Math.min(1,(mood.altitude+7)/4);
        ember.addColorStop(0,fade('#ffb36f',.75*strength));ember.addColorStop(.5,fade('#f58f63',.26*strength));ember.addColorStop(1,'#f58f6300');
        rect(0,0,w,H,ember);
      }
      if(!mood.up)return;
      const x=w*(mob?mood.x+.03:mood.x),r=mood.night?Math.min(w*.075,h*.052):Math.min(w*.165,h*.145)*(1-.42*mood.lift);
      const y=mood.night?h*(.43-.2*mood.lift):h*(mob?.387:.393)+(mood.altitude<2.5?(2.5-mood.altitude)*h*.052:0)-h*.17*mood.lift;
      c.save();c.globalAlpha=1-mood.cover*(mood.night?.42:.4);
      const glow=c.createRadialGradient(x,y,r*.88,x,y,r*(mood.night?4.6:2.65));
      glow.addColorStop(0,mood.night?'#c9d8c93b':'#ffe8b897');glow.addColorStop(1,mood.night?'#c9d8c900':'#ffe1af00');
      rect(0,0,w,H,glow);
      if(mood.night){
        oval(x,y,r,r,'#f3ecd0');
        for(const [a,b,q] of [[-.3,-.22,.2],[.22,.1,.27],[-.12,.38,.16],[.36,-.38,.11],[-.5,.2,.1]])oval(x+a*r,y+b*r,q*r,q*r*.86,'#cfd0b84d');
        // Shadow side of tonight's moon: outer limb, then back along the terminator.
        const k=Math.cos(mood.moon*2*Math.PI),side=mood.moon<.5?-1:1,edge=[];
        for(let i=0;i<=40;i++){const q=-Math.PI/2+Math.PI*i/40;edge.push(x+side*(r+1)*Math.cos(q),y+(r+1)*Math.sin(q))}
        for(let i=40;i>=0;i--){const q=-Math.PI/2+Math.PI*i/40;edge.push(x-side*k*(r+1)*Math.cos(q),y+(r+1)*Math.sin(q))}
        c.save();c.translate(x,y);c.rotate(-.35);c.translate(-x,-y);shape(edge,fade(mood.sky[2],.94));c.restore();
      } else {
        const low=1-Math.min(1,mood.lift*2.2),sun=c.createLinearGradient(0,y-r,0,y+r);
        sun.addColorStop(0,low>.5?'#f6724e':'#ffd98a');sun.addColorStop(1,low>.5?'#ffac68':'#ffedbd');
        oval(x,y,r,r,sun);
      }
      c.restore();
    }
    function ridges() {
      // Distant gulls form irregular banks over the open water.
      for (const [x,y,k,angle] of [[.334,.232,.78,.25],[.366,.21,.42,-.23],[.395,.241,.55,-.08],[.35,.265,.33,.04],[.75,.158,.38,-.4],[.765,.137,.51,.14],[.80,.165,.28,.1]]) {
        c.save();c.translate(w*x,h*y);c.rotate(angle);
        const span=k*Math.min(w/1000,1.25);
        c.scale(span,span);
        path('M-17-2Q-10-6 0 0Q6-7 16-6Q7-4 1 3L-1 3Q-7-2-17-2Z',mood.birds);
        c.restore();
      }
      for(let i=0;i<4;i++) {
        const col=mood.hills[i];
        const coords=[-50,H+2];
        let y=0;
        for(let x=-50;x<w+60;x+=3){
          const p=x/w;
          y=h*(.54+i*.032+Math.sin(p*10+i*2.4)*.022+Math.cos(p*23+i*1.4)*.008)+range(-1,1);
          coords.push(x,y);
          if(i>0)rect(x,y-range(0,6),range(1,5),12,col);
        }
        coords.push(w+60,H+2);shape(coords,col);
      }
    }
    function bridge() {
      c.save();c.translate(w*.54,H);const width=w*.195,ht=h*.133;
      c.strokeStyle=mood.bridge;c.lineWidth=1;
      const bottom=-ht*.34;
      for(const x of [-width/2,width/2]){
        for(let i=-1;i<=1;i+=2)line(x+i*2,0,x+i*1.65,-ht,mood.bridge,1.6);
        for(const p of [.42,.68,.95])line(x-2,-ht*p,x+2,-ht*p,mood.bridge,1);
      }
      const sag=x=>-ht*(.405+.57*(2*x/width)**2);
      c.beginPath();
      for(let x=-width/2;x<width/2;x+=.8)c.lineTo(x,sag(x));
      c.stroke();
      for(let x=-width/2;x<width/2;x+=5)line(x,sag(x),x,bottom,mood.bridge,.52);
      for(let i of [-1,1])line(i*width/2,-ht,i*width*.88,bottom,mood.bridge,.85);
      line(-width,bottom,width,bottom,mood.bridge,2.4);
      if(mood.dark){
        for(let x=-width/2;x<=width/2;x+=7)oval(x,sag(x),.95,.95,'#ffd9a0d9');
        for(let x=-width;x<width;x+=9)rect(x,bottom-1.4,1.7,1.1,'#ffc57dc9');
        for(const x of [-width/2,width/2])oval(x,-ht-1,1.6,1.6,'#e5573f');
      }
      c.restore();
    }
    function arch(x,y,s,b,col) {
      c.beginPath();c.arc(x,y+s,s,Math.PI,0);c.lineTo(x+s,y+b);c.lineTo(x-s,y+b);c.closePath();c.fillStyle=tone(col);c.fill();
    }
    const ink='#133e4a';
    function galata(x,y,scale){
      c.save();c.translate(x,y);c.scale(scale,scale);
      // Roof, stone gallery, arched windows and cylindrical masonry.
      const left='#224c58',dark='#103644',lit='#f9c17f';
      shape([-31,91,31,91,35,227,-35,227],left);
      shape([12,92,31,92,35,227,11,227], '#9f7770');
      shape([24,93,31,93,35,227,27,227],lit);
      for(let row=0;row<33;row++)for(let i=0;i<6;i++){
        const xx=-30+i*10+range(-2,2);
        rect(xx,104+row*3.4,range(3,10),range(.6,2.5),pick(['#0b334127','#eed49926','#664f561f']));
      }
      for(const yy of [130,167,201]){
        for(const xx of [-24,-8,10,25]){if(mood.dark&&(xx+yy)%3)raw(()=>arch(xx,yy,2.2,10,'#ffc776'));else arch(xx,yy,xx===25?1.8:2.4,10,dark);rect(xx-1,yy+4,1,5,'#f5bb764f')}
        rect(-32,yy+13,65,1.5,'#0e364672');
      }
      if(mood.dark)raw(()=>{
        const flood=c.createLinearGradient(0,102,0,227);
        flood.addColorStop(0,'#ffbb6a5e');flood.addColorStop(.35,'#ffb0601f');flood.addColorStop(1,'#ffbf7573');
        shape([-31,104,31,104,35,227,-35,227],flood);
      });
      for(let i=0;i<3;i++)rect(-37+i*2,99+i*3,74-i*4,3,i===2?dark:'#355960');
      rect(-34,72,68,27,'#9f7967');
      rect(-34,72,49,27,'#305c65');rect(25,72,9,27,lit);
      for(let i=0;i<9;i++){
        const v=-1+2*i/8,xx=31.5*Math.sin(v*1.33),r=1.1+Math.cos(v*1.36)*2;
        if(mood.dark)raw(()=>arch(xx,79,r,16,'#ffca7c'));else arch(xx,79,r,16,dark);
        if(i>=4)rect(xx-r*.5,84,1.3,7,'#f6bf78');
      }
      rect(-38,96,76,4,dark);rect(-38,95,76,1.2,'#f7c687');
      for(let k=-36;k<=36;k+=3)rect(k,91,.9,5,dark);
      rect(-38,90,76,1,dark);
      rect(-37,70,74,6,dark);rect(-34,66,68,4,'#8c7260');
      shape([-37,69,0,6,37,69],dark);
      shape([0,6,37,69,19,69],'#88675e');
      shape([0,6,31,69,37,69],'#f8ba76');
      for(let xx=-30;xx<=30;xx+=7)line(0,7,xx,69,'#c5aaa14d',.55);
      line(0,0,0,10,dark,1.7);oval(0,5,2,2,dark);
      c.restore();
    }
    function mosque(x,y,k) {
      c.save();c.translate(x,y);c.scale(k,k);
      const shade='#41676a',edge='#2f555f',light='#e8ac76',roof='#345963';
      function dome(xx,yy,r,ht) {
        c.save();c.translate(xx,yy);c.scale(r,ht);
        path('M-1 0Q-.96-.79 0-1Q.96-.79 1 0Z',roof);
        path('M-1 0Q-.96-.79 0-1Q-.67-.75-.71 0Z',light);
        c.restore();
        rect(xx-r-1,yy,r*2+2,2,edge);line(xx,yy-ht-5,xx,yy-ht+1,edge,.9);
      }
      for(const side of [-1,1])for(const outer of [false,true]){
        const xx=side*(outer?78:53),yy=outer?31:0;
        shape([xx-3,185,xx-1.7,yy+31,xx,yy,xx+1.7,yy+31,xx+3,185],edge);
        rect(xx-2.4,yy+36,1.2,120,light);
        for(let j=0;j<(outer?2:3);j++){
          const by=yy+38+16*j;
          shape([xx-4,by,xx+4,by,xx+2,by+5,xx-2,by+5],edge);
          rect(xx-4,by-2,8,2,edge);rect(xx-4,by-2,4,.8,light);
        }
      }
      rect(-62,116,124,80,shade);rect(-35,88,70,48,shade);
      rect(-35,88,13,48,'#b58973');
      dome(0,88,34,30);
      line(0,59,0,47,edge,1.2);oval(0,51,1.8,1.8,edge);
      for(let i=-3;i<=3;i++)if(mood.dark)raw(()=>arch(i*8,92,1.7,6,'#ffcb80'));else arch(i*8,92,1.7,6,ink);
      if(mood.dark)raw(()=>{const wash=c.createLinearGradient(0,60,0,140);wash.addColorStop(0,'#ffc27a0a');wash.addColorStop(1,'#ffc27a4a');rect(-35,88,70,48,wash);rect(-62,118,124,40,wash)});
      for(const s of [-1,1]){dome(s*33,116,21,17);rect(s*32-4,100,8,21,edge);dome(s*32,99,5,6)}
      for(let n=-4;n<=4;n++){dome(n*15,134,7.8,8);arch(n*15,139,3,10,edge)}
      c.restore();
    }
    function tree(x,y,size,col) {
      if(rand()<.38){
        oval(x,y-size*.6,size*.11,size*.63,col);
        rect(x-.7,y-size*.6,1.4,size,col);
      } else {
        for(let a=0;a<6;a++)oval(x+range(-.31,.32)*size,y-range(.1,.57)*size,size*range(.2,.34),size*range(.23,.43),col);
      }
    }
    function houses(start,end,roof,k,palette,shade,tiles,win,detail) {
      for(let x=start;x<end;){
        const ww=range(11,28)*k,yy=roof(x/w)+range(-7,7)*k,bh=H-yy+2;
        const face=pick(palette),edge=ww*range(.13,.34);
        if(bh<0){x+=ww;continue}
        rect(x,yy,ww,bh,face);
        const left=x<w*.53;
        rect(left?x+ww-edge:x,yy,edge,bh,shade);
        const pitch=range(1,7)*k;
        const tile=pick(tiles);
        shape([x-1,yy+.8,x+ww*.26,yy-pitch,x+ww*.83,yy-pitch,x+ww+1,yy+.8],tile);
        rect(x-.8,yy,ww+1.6,1.4*k,tile);
        if(rand()<.53)rect(x+ww*.2,yy-pitch-3*k,2.5*k,5*k,tile);
        if(detail && rand()<.22) {
          const a=x+ww*.72;
          line(a,yy,a,yy-11*k,win,.65);
          line(a-3*k,yy-9*k,a+4*k,yy-9*k,win,.6);
        }
        if(detail || k>.42){
          const n=Math.floor(ww/(k*5));
          for(let j=0;j<Math.min(5,(bh/k-5)/6);j++)for(let a=0;a<n;a++){
            const wx=x+(a+.52)*ww/n;
            const v=rand(),wy=yy+(3.4+j*6)*k;
            if(mood.dark&&v<mood.lit)raw(()=>rect(wx-k*.78,wy,k*1.8,k*3,lamp(v)));
            else rect(wx-k*.78,wy,k*1.8,k*3,!mood.dark&&v<mood.lit?'#f8cb8eab':win);
            if(detail && j===1 && a>0) rect(wx-1.7*k,yy+12.7*k,3.5*k,.8*k,tile);
          }
        }
        if(rand()<.35)tree(x,yy+k*7,k*range(8,24),pick(tiles));
        x+=ww-range(0,.18)*ww;
      }
    }
    function district(){
      const u=Math.min(h/860,w/(mob?620:1190)), lay=p=>Math.exp(-((p-.115)**2)/.052),right=p=>Math.exp(-((p-.917)**2)/.04);
      const base=p=>H-h*((mob?.103:.143)*lay(p)+.092*right(p)+.023);
      houses(-53,w+49,p=>base(p)-h*.025,.66*u,['#bd9681','#c69b81','#a58d7c'],'#dca380',['#a27d72','#987774'],'#896e6a',false);
      mosqueX=w*(mob?.831:.84);mosqueY=h*(mob?.424:.34);
      const mk=(base(mosqueX/w)-mosqueY+h*.04)/161;
      mosque(mosqueX,mosqueY,Math.min(mk,w*.00197));
      houses(-55,w+54,p=>base(p)+5*Math.sin(p*39),u*.92,['#8c8177','#ae8270','#7a8380','#e5ab82','#a37968'],'#d8a182',['#8e6058','#6d7270','#6c7572'],'#4e6263a0',false);
      towerX=w*(mob?.204:.176);towerY=h*(mob?.36:.292);
      galata(towerX,towerY,Math.min((base(towerX/w)-towerY+h*.08)/211,w*.0025));
      houses(-52,w+50,p=>base(p)+h*.046+6*Math.sin(p*26),1.18*u,['#5c7572','#b98263','#a27364','#607573','#cd9369'],'#edb87b',['#315564','#884f49','#365d62'],'#234959cd',true);
      houses(-54,w+53,p=>base(p)+h*.093+5*Math.sin(p*45),u*1.48,['#3e6467','#37606a','#87615b','#987566','#c47f61'],'#d69e70',['#183f4b','#234d57','#643f3c'],'#163f4b',true);
      houses(-54,w+55,p=>base(p)+h*.136,u*1.85,['#214c56','#345e63','#1e4652','#2d4c53'],'#ac7857',['#133743','#173844'],'#112f39',true);
      if(!options.bare)openAir(u);
      rect(-50,H-2,w+100,3,'#234d54');
      mosqueY+=47*Math.min(mk,w*.00197);
    }
    function openAir(u) {
      // A white wall on two posts, the way a summer cinema stands on a roof.
      const sw=mob?Math.min(w*.235,104):Math.min(w*.112,178),sh=sw*.54,x=w*(mob?.515:.372),roof=H-h*(mob?.034:.045),top=roof-sh-sw*.085;
      rect(x-sw*.66,roof,sw*1.32,H-roof+2,'#214c56');rect(x-sw*.69,roof-1,sw*1.38,sw*.022,'#133743');
      for(let i=0;i<9;i++){const v=rand();if(mood.dark&&v<.4)raw(()=>rect(x-sw*.58+i*sw*.138,roof+sw*.08,sw*.045,sw*.075,lamp(v)));else rect(x-sw*.58+i*sw*.138,roof+sw*.08,sw*.045,sw*.075,'#112f39')}
      for(const q of [-.43,.43])rect(x+q*sw-1.5,top,3,roof-top,'#133743');
      rect(x-sw*.525,top-sw*.022,sw*1.05,sh+sw*.044,'#133743');rect(x-sw*.5,top,sw,sh,'#f3ead0');
      for(let i=-6;i<=6;i++){const cx=x+i*sw*.078;rect(cx-sw*.02,roof-sw*.05,sw*.04,sw*.05,'#0f2c36');oval(cx,roof-sw*.066,sw*.016,sw*.018,'#0f2c36')}
      if(mood.dark)raw(()=>{const beam=c.createRadialGradient(x,top+sh/2,sw*.4,x,top+sh/2,sw*1.05);beam.addColorStop(0,'#dfe8df2e');beam.addColorStop(1,'#dfe8df00');rect(x-sw*1.05,top-sw*.8,sw*2.1,sw*1.6,beam)});
      cinema={x,top,sw,sh};
    }
    function islet() {
      const k=Math.min(w*(mob?.00131:.00088),h*.00136);
      const x=w*(mob?.839:.836),y=h*(mob?.799:.856);
      lighthouse={x,y:y-k*89};
      c.save();c.translate(x,y);c.scale(k,k);
      const deep='#113441',shade='#28515a',red='#b5533c',light='#ffda9c',clay='#c7926d',white='#fff1c3';
      for(let i=0;i<125;i++){
        const p=rand();
        const s=p<.22?56:23;
        rect(range(-s-10,s)-9,p*45+4,range(3,24),range(.6,1.6),pick(['#102f3e86','#082633a3','#ffc68b52']));
      }
      // Kız Kulesi and the small quay, seen from the water.
      shape([-89,1,-78,-5,-36,-8,26,-8,47,-5,57,1],deep);
      rect(-76,-7,118,4,shade);rect(-68,-8,105,2,clay);
      rect(-58,-26,60,19,light);rect(-58,-12,63,5,clay);
      shape([-62,-25,-52,-35,-12,-35,-6,-25],red);
      shape([-62,-25,-52,-35,-43,-35,-48,-25],'#e68c51');
      rect(-61,-26,55,2,deep);
      for(let i=-52;i<-15;i+=8){if(mood.dark)raw(()=>arch(i,-22,1.8,7,'#ffcb80'));else arch(i,-22,1.8,7,deep);rect(i,-19,.7,3,clay)}
      rect(-16,-57,31,49,clay);rect(-15,-57,11,49,light);
      rect(-16,-52,31,3,shade);rect(11,-51,4,43,shade);
      for(let xx of [-10,2,9]){if(mood.dark)raw(()=>{arch(xx,-45,1.6,7,'#ffd08a');arch(xx,-32,1.4,5,'#f8b765')});else{arch(xx,-45,1.6,7,deep);arch(xx,-32,1.4,5,deep)}}
      rect(-17,-54,33,2,light);rect(-19,-58,38,4,deep);
      for(let xx=-18;xx<=18;xx+=3)rect(xx,-63,.9,6,deep);
      rect(-19,-64,38,1,deep);rect(-12,-71,24,13,light);
      for(let xx=-8;xx<=9;xx+=5)if(mood.dark)raw(()=>arch(xx,-69,1.7,8,'#ffe0a0'));else arch(xx,-69,1.7,8,deep);
      rect(-14,-73,28,3,deep);
      path('M-12-73 Q-13-80-6-82 L-2-86H2L6-82Q13-80 12-73Z',shade);
      path('M-12-73 Q-13-80-6-82 L-2-86H0L-4-81Q-9-77-8-73Z',light);
      rect(-1,-89,2,5,deep);
      // The flag has its own mast on the quay.
      rect(23,-54,1,48,deep);
      path('M24-53Q30-55 35-52Q39-51 44-52L44-42Q38-41 34-43Q30-45 24-43Z','#cb452f');
      oval(31,-48,3,3,white);oval(32,-48.5,2.5,2.5,'#cb452f');oval(36,-48,.7,.7,white);
      for(const xx of [-65,-61,-26,30,33,42])rect(xx,-11,1.5,6,deep);
      line(-66,-10,-62,-10,deep,1);
      if(mood.dark)raw(()=>{for(let i=0;i<14;i++)rect(-20+Math.sin(i*2.3)*(7+i),5+i*3.4,26-i*1.2,1.1,fade('#ffcf86',.5-i*.032))});
      rect(-75,0,123,1,'#f7c48287');rect(-85,3,154,1,'#f7c48252');
      c.restore();
    }
    function texture() {
      const sheet=document.createElement('canvas');sheet.width=sheet.height=240;
      const ctx=sheet.getContext('2d'),pixels=ctx.createImageData(240,240);
      for(let i=0;i<pixels.data.length;i+=4){
        const gray=128+(rand()+rand()+rand()-1.5)*107;
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=gray;
        pixels.data[i+3]=255;
      }
      ctx.putImageData(pixels,0,0);
      document.getElementById('paper').style.backgroundImage='url('+sheet.toDataURL()+')';
    }
    if(document.getElementById('paper'))texture();
    return {
      resize(width,height){
        w=width;h=height;H=.68*h;mob=w<700;ratio=Math.min(2,window.devicePixelRatio||1);
        mood=window.mood||mood;toning=false;seed=678;start(sky);atmosphere();seed=1311;start(hills,true);ridges();bridge();toning=true;seed=2077;start(city,true);district();if(island){start(island,true);islet();}toning=false;
      },
      draw(drift){
        const dx=-drift*(mob?10:29);
        hills.style.transform='translate3d('+dx*.32+'px,0,0)';
        city.style.transform='translate3d('+dx+'px,0,0)';
        island.style.transform='translate3d('+dx*1.38+'px,0,0)';
        return [{id:'experiments',x:towerX+dx,y:towerY},{id:'films',x:cinema.x+dx,y:cinema.top-cinema.sw*.022,screen:cinema},{id:'services',x:lighthouse.x+dx*1.38,y:lighthouse.y}];
      }
    };
  };
})();
