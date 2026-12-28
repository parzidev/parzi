(() => {
  'use strict';
  const flightFrames = [
    [23,41,224,245],[245,55,444,245],[465,69,663,246],[684,83,882,246],
    [905,91,1102,246],[1124,92,1322,246],[1343,106,1543,246],[1563,115,1763,246],
    [23,292,224,432],[244,309,444,432],[465,328,664,433],[685,332,883,433],
    [904,345,1103,433],[1124,345,1321,433],[1341,347,1543,477],[1560,349,1761,466],
    [22,526,224,653],[242,524,443,638],[462,516,662,625],[682,510,881,611],
    [902,509,1101,611],[1122,511,1323,619],[1341,511,1540,612],[1561,484,1760,612],
    [24,679,224,831],[244,684,444,832],[465,680,664,832],[685,667,883,832],
    [903,659,1102,832],[1122,654,1323,832],[1342,646,1545,832],[1562,642,1764,832]
  ];
  const perchFrames = [[51,52,448,512],[491,138,887,513],[918,203,1313,501],[1340,274,1743,501],[56,583,433,828],[495,583,871,828],[931,583,1306,828],[1352,583,1728,827]];
  const feet = [null,null,[1141,499],[1566,499],[276.5,826],[714,826],[1149.5,826],[1570,826]];
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const ease = n => n*n*(3-2*n);
  window.createFlight = function createFlight(canvas, stage, onLand) {
    const ctx = canvas.getContext('2d');
    const flying = new Image();
    const perched = new Image();
    let w=1,h=1,dpr=1,x=0,y=0,vx=0,vy=0,drift=0,face=1,bank=0;
    let initialized=false,paused=false,reduced=false,spots=[],phase='flight';
    let lastT=null,origin=null,clock=0,userAt=-100,tx=0,ty=0,pointerHeld=false;
    let targetID=null,approach=null,landedAt=0,nearID=null,nearTime=0;
    let landNotified=false,pose=0,poseStarted=null,poseElapsed=0,visualTime=0,steeringFocus=false;
    const keys = new Set();
    const idleRoute=[[.47,.43],[.77,.33],[.89,.53],[.66,.73],[.36,.82],[.12,.62],[.14,.36],[.43,.29],[.68,.42],[.84,.68],[.61,.83],[.26,.72],[.12,.49],[.30,.34]];
    const markLanding = id => stage.querySelectorAll('[data-stop]').forEach(el=>el.classList.toggle('flying-in',el.dataset.stop===id));
    const limits = () => {
      const size=w<600?108:166;
      return {left:size*.31,right:w-size*.31,top:size*.76,bottom:h-size*.51};
    };
    function idleGoal(time) {
      const cycle=time/4.6,index=Math.floor(cycle),u=cycle-index,n=idleRoute.length;
      const p0=idleRoute[(index+n-1)%n],p1=idleRoute[index%n],p2=idleRoute[(index+1)%n],p3=idleRoute[(index+2)%n];
      const value=axis=>.5*((2*p1[axis])+(-p0[axis]+p2[axis])*u+(2*p0[axis]-5*p1[axis]+4*p2[axis]-p3[axis])*u*u+(-p0[axis]+3*p1[axis]-3*p2[axis]+p3[axis])*u*u*u);
      return {x:value(0)*w,y:value(1)*h};
    }
    const interactive = e => !!(e.target && e.target.closest && e.target.closest('a,button,input,textarea,select,dialog,[role="dialog"],[contenteditable="true"]'));
    const typing = target => !!(target && target.closest && target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"]'));
    const dialogOpen = () => !!document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not([hidden])');
    const blocked = () => paused || dialogOpen();
    const nearest = (px,py) => spots.reduce((best,s) => {
      const distance=Math.hypot(s.x-px,s.y-py);
      return !best || distance<best.distance ? {spot:s,distance} : best;
    },null);
    function pointerPosition(e) {
      const rect=stage.getBoundingClientRect();
      const edge=limits();
      tx=clamp((e.clientX-rect.left)*w/rect.width,edge.left,edge.right);
      ty=clamp((e.clientY-rect.top)*h/rect.height,edge.top,edge.bottom);
      userAt=clock;
    }
    stage.addEventListener('pointermove',e => {
      if(blocked() || interactive(e) || (e.pointerType!=='mouse' && !pointerHeld)) return;
      if(phase==='perched' || phase==='approach') return;
      pointerPosition(e);
    });
    stage.addEventListener('pointerdown',e => {
      if(blocked() || interactive(e) || phase==='approach') return;
      pointerHeld=true;
      if(phase==='perched') takeOff();
      pointerPosition(e);
      if(e.pointerType!=='mouse') { e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (_) {} }
    });
    stage.addEventListener('pointerup',e => {
      if(!pointerHeld) return;
      pointerHeld=false;
      if(blocked() || interactive(e) || phase==='approach' || typing(document.activeElement)) return;
      pointerPosition(e);
      const close=nearest(tx,ty);
      if(close && close.distance<(w<600?62:48)) flyTo(close.spot.id);
    });
    stage.addEventListener('pointercancel',() => {pointerHeld=false;});
    window.addEventListener('pointerdown',()=>{steeringFocus=false;},true);
    window.addEventListener('keydown',e => {
      if(e.key==='Tab') {steeringFocus=false;return;}
      if(blocked() || typing(e.target) || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();steeringFocus=true;
        if(phase!=='flight') takeOff();
        if(!keys.size) {tx=x;ty=y;}
        keys.add(e.key); userAt=clock;
      } else if(e.key==='Enter' && !e.repeat && (!interactive(e) || steeringFocus) && !pointerHeld) {
        const close=nearest(x,y);
        if(close) { e.preventDefault(); flyTo(close.spot.id); }
      }
    });
    window.addEventListener('keyup',e => { keys.delete(e.key); });
    window.addEventListener('blur',() => {keys.clear();pointerHeld=false;});
    function resize(width,height) {
      const oldW=w,oldH=h;
      w=Math.max(1,width);h=Math.max(1,height);dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      canvas.style.width=w+'px';canvas.style.height=h+'px';
      if(!initialized) {x=w*.47;y=h*.43;tx=x;ty=y;initialized=true;}
      else {x=x/oldW*w;y=y/oldH*h;tx=tx/oldW*w;ty=ty/oldH*h;}
      if(phase==='flight') {
        const edge=limits();
        x=clamp(x,edge.left,edge.right);y=clamp(y,edge.top,edge.bottom);
        tx=clamp(tx,edge.left,edge.right);ty=clamp(ty,edge.top,edge.bottom);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function flyTo(id) {
      if(blocked() || typing(document.activeElement)) return;
      const target=spots.find(s=>s.id===id);
      if(!target) return;
      targetID=id;keys.clear();nearID=null;nearTime=0;landNotified=false;pointerHeld=false;
      approach={x,y,at:clock,duration:reduced ? .05 : clamp(Math.hypot(target.x-x,target.y-y)/1000,.5,.85)};
      phase='approach';markLanding(id);
    }
    function takeOff() {
      phase='flight';targetID=null;approach=null;nearID=null;nearTime=0;markLanding(null);
      const edge=limits();
      ty=clamp(y-85,edge.top,edge.bottom);tx=clamp(x+face*95,edge.left,edge.right);userAt=clock-2.5;
      keys.clear();pointerHeld=false;landNotified=false;poseElapsed=.28;pose=0;
    }
    function updatePose(dt) {
      if(reduced) {pose=0;return;}
      if(poseStarted===null) return;
      if(phase==='approach' && approach && clock-approach.at>approach.duration*.52) {
        const delta=((0-pose+48)%32)-16;
        pose=(pose+clamp(delta,-34*dt,34*dt)+32)%32;
        return;
      }
      poseElapsed+=dt;
      const elapsed=Math.max(0,poseElapsed-.28);
      const cycle=elapsed%(32*.055+.54);
      pose=poseElapsed<.28 ? 0 : cycle<.55 ? cycle/.055 : cycle<1.09 ? 10 : (cycle-.54)/.055;
    }
    function renderSprite(time) {
      const sitting=phase==='perched';
      let frame;
      if(sitting) frame=reduced?4:[4,4,4,5,4,4,6,4][Math.floor((time-landedAt)*.55)%8];
      else frame=Math.round(pose)%32;
      const image=sitting?perched:flying;
      if(!image.complete || !image.naturalWidth) return;
      if(!sitting && poseStarted===null) {poseStarted=clock;poseElapsed=0;pose=0;frame=0;}
      const bounds=(sitting?perchFrames:flightFrames)[frame];
      const [left,top,right,bottom]=bounds;
      const sourceWidth=right-left,sourceHeight=bottom-top;
      const approachProgress=phase==='approach' && approach ? clamp((clock-approach.at)/approach.duration,0,1) : 0;
      const fullWidth=w<600?108:166,restWidth=w<600?70:92;
      const width=sitting ? restWidth : fullWidth+(restWidth-fullWidth)*ease(clamp((approachProgress-.45)/.55,0,1));
      const scale=width/sourceWidth;
      let dx=-width*.53,dy;
      if(sitting) {dx=-(feet[frame][0]-left)*scale;dy=-(feet[frame][1]-top)*scale;}
      else dy=(top-[188,377,561,761][Math.floor(frame/8)])*scale;
      ctx.save();
      ctx.translate(x,y);ctx.rotate(sitting?0:bank);ctx.scale(face,1);
      ctx.filter=window.mood?.dark?'brightness(.98) contrast(1.12) sepia(.3) saturate(.5) hue-rotate(150deg)':'brightness(.52) sepia(.35) saturate(.55) hue-rotate(135deg)';
      ctx.drawImage(image,left,top,sourceWidth,sourceHeight,dx,dy,width,sourceHeight*scale);
      ctx.restore();
    }
    function draw(time,landingSpots,isPaused,isReduced) {
      if(origin===null) origin=time;
      clock=time-origin;
      const dt=lastT===null?1/60:clamp(time-lastT,0,.05);lastT=time;
      spots=Array.isArray(landingSpots)?landingSpots:[];
      paused=!!isPaused;reduced=!!isReduced;
      const inactive=blocked();
      if(inactive || typing(document.activeElement)) {keys.clear();pointerHeld=false;nearID=null;nearTime=0;}
      const previousX=x,previousY=y;
      if(!inactive) {
        if(phase==='approach') {
          const spot=spots.find(s=>s.id===targetID);
          if(!spot) takeOff();
          else {
            const p=clamp((clock-approach.at)/approach.duration,0,1),q=ease(p);
            x=approach.x+(spot.x-approach.x)*q;
            const bodyOffset=(w<600?70:92)*.22;
            y=approach.y+(spot.y-bodyOffset-approach.y)*q-(reduced?0:Math.sin(Math.PI*p)*Math.min(75,h*.08));
            if(p>=1) {
              x=spot.x;y=spot.y;phase='perched';landedAt=clock;
            }
          }
        } else if(phase==='perched') {
          const spot=spots.find(s=>s.id===targetID);
          if(spot) {x=spot.x;y=spot.y;}
          if(!landNotified && clock-landedAt>=.20 && !pointerHeld && !typing(document.activeElement)) {
            landNotified=true;
            if(typeof onLand==='function') onLand(targetID);
          }
        } else {
          const horizontal=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
          const vertical=(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0);
          const edge=limits();
          if(keys.size) {tx=clamp(tx+horizontal*380*dt,edge.left,edge.right);ty=clamp(ty+vertical*310*dt,edge.top,edge.bottom);userAt=clock;}
          const manual=clock-userAt<5;
          let goalX=tx,goalY=ty;
          if(!manual && !reduced) {
            const goal=idleGoal(clock);
            goalX=goal.x;goalY=goal.y;
          }
          goalX=clamp(goalX,edge.left,edge.right);goalY=clamp(goalY,edge.top,edge.bottom);
          const response=reduced?1:1-Math.exp(-dt*(manual?5:1.15));
          if(manual || !reduced) {x+=(goalX-x)*response;y+=(goalY-y)*response;}
          const close=manual?nearest(x,y):null;
          const deliberate=!pointerHeld && !keys.size && !typing(document.activeElement) && close && close.distance<25 && Math.hypot(tx-close.spot.x,ty-close.spot.y)<32 && Math.hypot(x-previousX,y-previousY)/Math.max(dt,.001)<75;
          if(deliberate) {
            if(nearID!==close.spot.id) {nearID=close.spot.id;nearTime=0;}
            nearTime+=dt;
            if(nearTime>.6) flyTo(nearID);
          } else {nearID=null;nearTime=0;}
        }
      }
      vx=(x-previousX)/Math.max(dt,.001);vy=(y-previousY)/Math.max(dt,.001);
      if(Math.abs(vx)>9) face=vx>0?1:-1;
      const targetBank=reduced?0:clamp(vy*.0007*face,-.15,.15);
      bank+=(targetBank-bank)*(1-Math.exp(-dt*5));
      drift+=(clamp((x/w-.5)*2,-1,1)-drift)*(1-Math.exp(-dt*.7));
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      if(!inactive) {visualTime=clock;updatePose(dt);}
      renderSprite(visualTime);
    }
    function imageReady() {
      if(!initialized) return;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      renderSprite(visualTime);
    }
    flying.onload=imageReady;perched.onload=imageReady;
    flying.src='/images/crow-flight-32.png';perched.src='/images/crow-perch-8.png';
    return {resize,draw,flyTo,takeOff,getDrift:()=>reduced?0:drift};
  };
})();
