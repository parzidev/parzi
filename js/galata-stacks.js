/* Fitted circular basement library. No network assets or frame callbacks. */
(function () {
  'use strict';
  window.createGalataStacks = function (T, parent) {
    var root=new T.Group();root.name='Kütüphane';root.userData.library=true;parent.add(root);
    var rear=new T.Group(),front=new T.Group(),inside=new T.Group();
    root.add(rear,front,inside);rear.name='Arka kitaplık';front.name='Ön kitaplık';inside.name='İç mekân yüzeyleri';
    var shared=[],books=[],bookResources=[],tau=Math.PI*2;
    function texture(canvas){var t=new T.CanvasTexture(canvas);t.encoding=T.sRGBEncoding;t.anisotropy=4;shared.push(t);return t;}
    function canvas(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
    function material(options){var m=new T.MeshStandardMaterial(options);m.userData.baseOpacity=m.opacity;shared.push(m);return m;}
    function mesh(p,g,m){var o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;o.userData.castsShadow=true;p.add(o);return o;}
    function box(p,m,w,h,d,x,y,z,ry){var o=mesh(p,new T.BoxBufferGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.y=ry||0;return o;}
    // Baked once, with the same nicks and stains on every visit.
    var seed=1461;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    function stain(ctx,x,y,w,h,color){
      ctx.save();ctx.translate(x,y);ctx.scale(w,h);
      var wash=ctx.createRadialGradient(0,0,0,0,0,1);
      wash.addColorStop(0,color);wash.addColorStop(1,'transparent');
      ctx.fillStyle=wash;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    function patina(ctx,w,h,count){
      for(var i=0;i<count;i++){
        var size=1+random()*random()*5;
        ctx.fillStyle=random()<.58?'rgba(26,14,7,.24)':'rgba(255,223,172,.23)';
        ctx.fillRect(random()*w,random()*h,size,.6+random()*size*.56);
      }
    }
    var grain=canvas(1024,512),gc=grain.getContext('2d');
    gc.fillStyle='#74452c';gc.fillRect(0,0,1024,512);
    for(var n=0;n<120;n++){
      stain(gc,random()*1024,random()*512,40+random()*230,5+random()*90,
        n%3?'rgba(25,12,8,.35)':'rgba(202,139,76,.32)');
    }
    for(n=0;n<1250;n++){
      var row=random()*512,start=random()*1230-210,len=28+random()*590;
      gc.strokeStyle=n%3?'rgba(242,183,104,.15)':'rgba(23,10,5,.45)';gc.lineWidth=.35+random()*1.9;
      gc.beginPath();
      for(var x=start;x<start+len;x+=7){
        var y=row+4*Math.sin(x*.012+row*.042)+1.6*Math.sin(x*.025+row*.017)+random()*.65;
        if(x===start)gc.moveTo(x,y);else gc.lineTo(x,y);
      }
      gc.stroke();
    }
    for(n=0;n<9;n++){
      var kx=32+random()*960,ky=12+random()*488;
      stain(gc,kx,ky,33,7,'rgba(20,7,2,.85)');
      gc.strokeStyle='rgba(35,14,5,.45)';
      for(var k=1;k<=4;k++){gc.beginPath();gc.ellipse(kx,ky,k*11,k*2.1,.03,0,tau);gc.stroke();}
    }
    patina(gc,1024,512,8500);
    // Blend the end grain where the boards wrap around the room.
    for(n=0;n<64;n++){
      gc.globalAlpha=(1-n/64)*.5;
      gc.drawImage(grain,1023-n,0,1,512,n,0,1,512);
      gc.globalAlpha=(1-n/64);
      gc.drawImage(grain,n,0,1,512,1023-n,0,1,512);
    }
    gc.globalAlpha=1;
    var woodMap=texture(grain);woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;var wood=material({map:woodMap,bumpMap:woodMap,bumpScale:.013,roughness:.8});
    var endMap=woodMap.clone();endMap.center.set(.5,.5);endMap.rotation=Math.PI/2;endMap.needsUpdate=true;shared.push(endMap);
    var upright=material({map:endMap,bumpMap:endMap,bumpScale:.007,roughness:.72});
    // Individual oak boards at the back, with age-darkened joints and water marks.
    var boards=canvas(1024,1024),bc=boards.getContext('2d');
    bc.save();bc.translate(1024,0);bc.rotate(Math.PI/2);bc.drawImage(grain,0,0,1024,1024);bc.restore();
    for(var bx=0;bx<1024;){
      var span=79+Math.floor(random()*64);
      bc.fillStyle='rgba(25,15,9,'+(.12+random()*.29)+')';bc.fillRect(bx,0,span,1024);
      bc.fillStyle='rgba(21,10,6,.85)';bc.fillRect(bx,0,3,1024);
      bc.fillStyle='rgba(233,178,114,.31)';bc.fillRect(bx+3,0,2,1024);
      for(n=0;n<7;n++)stain(bc,bx+random()*span,random()*1024,3+random()*22,12+random()*185,'rgba(18,10,6,.35)');
      bx+=span;
    }
    var panelMap=texture(boards);panelMap.wrapS=panelMap.wrapT=T.RepeatWrapping;
    var backWood=material({map:panelMap,color:0xb4aba2,bumpMap:panelMap,bumpScale:.021,roughness:.94});
    var dark=material({color:0x19130f,metalness:.37,roughness:.8}),brass=material({color:0xb38849,metalness:.58,roughness:.46});
    // Smooth pale patches on the edges that get handled, dark lacquer below.
    var lipCanvas=canvas(1024,64),lc=lipCanvas.getContext('2d');
    lc.drawImage(grain,0,180,1024,100,0,0,1024,64);
    for(n=0;n<135;n++){
      var nx=random()*1024,ny=random()<.74?random()*8:60+random()*4;
      stain(lc,nx,ny,6+random()*49,1+random()*8,'rgba(235,186,119,.62)');
      lc.fillStyle='rgba(238,185,114,.45)';lc.fillRect(nx,ny,1+random()*15,random()*2);
    }
    for(n=0;n<70;n++){
      var sx=random()*1024,sy=random()*64;
      lc.strokeStyle=n%3?'#2a160d99':'#f5c48499';lc.lineWidth=random()*1.6+.4;
      lc.beginPath();lc.moveTo(sx,sy);lc.lineTo(sx+random()*26,sy+random()*9-5);lc.stroke();
    }
    lc.fillStyle='rgba(18,9,4,.64)';lc.fillRect(0,47,1024,7);
    lc.fillStyle='rgba(252,210,149,.45)';lc.fillRect(0,54,1024,2);
    patina(lc,1024,64,1750);
    var edgeMap=texture(lipCanvas);edgeMap.wrapS=T.RepeatWrapping;
    var lip=material({map:edgeMap,roughness:.82,bumpMap:edgeMap,bumpScale:.006});
    // Geometry follows the wall exactly. Horizontal fibres follow the curved board.
    function arcGeometry(ri,ro,y0,y1,a,b){
      var positions=[],uv=[],steps=Math.max(2,Math.ceil((b-a)*24));
      function v(r,t,y){return [Math.sin(t)*r,y,-Math.cos(t)*r];}
      function quad(a,b,c,d){[a,c,b,a,d,c].forEach(function(p){positions.push(p[0],p[1],p[2]);uv.push(Math.atan2(p[0],-p[2])*2.2,p[1]*.7+(Math.hypot(p[0],p[2])-ri)*.8);});}
      for(var j=0;j<steps;j++){
        var s=a+(b-a)*j/steps,e=a+(b-a)*(j+1)/steps;
        var i0=v(ri,s,y0),i1=v(ri,e,y0),o0=v(ro,s,y0),o1=v(ro,e,y0);
        var it0=v(ri,s,y1),it1=v(ri,e,y1),ot0=v(ro,s,y1),ot1=v(ro,e,y1);
        quad(i0,it0,it1,i1);quad(o1,ot1,ot0,o0);quad(it0,ot0,ot1,it1);quad(i1,o1,o0,i0);
        if(!j)quad(o0,ot0,it0,i0);if(j===steps-1)quad(i1,it1,ot1,o1);
      }
      var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
    }
    var shadeCanvas=canvas(16,256),sh=shadeCanvas.getContext('2d'),fade=sh.createLinearGradient(0,0,0,256);
    fade.addColorStop(0,'rgba(18,8,3,.65)');fade.addColorStop(.17,'rgba(18,8,3,.12)');fade.addColorStop(.65,'rgba(18,8,3,.025)');fade.addColorStop(1,'rgba(18,8,3,.43)');
    sh.fillStyle=fade;sh.fillRect(0,0,16,256);
    var shadeMat=new T.MeshBasicMaterial({map:texture(shadeCanvas),transparent:true,opacity:.99,depthWrite:false});shadeMat.userData.baseOpacity=.99;shared.push(shadeMat);
    var doorHalf=.27,bayHalf=.43;
    var ranges=[[-Math.PI+doorHalf,-Math.PI/2,front],[-Math.PI/2,Math.PI/2,rear],[Math.PI/2,Math.PI-doorHalf,front]];
    ranges.forEach(function(r){
      var a=r[0],b=r[1],p=r[2];
      var backing=arcGeometry(4.40,4.47,.10,3.25,a,b);
      var uvs=backing.attributes.uv;
      for(var i=0;i<uvs.count;i++)uvs.setXY(i,uvs.getX(i)*.73+.48,uvs.getY(i)*.49);
      mesh(p,backing,backWood);
      [[.24,1.37],[1.49,2.73],[2.85,3.10]].forEach(function(ys){
        var geometry=arcGeometry(4.394,4.395,ys[0],ys[1],a,b),uv=geometry.attributes.uv,pos=geometry.attributes.position;
        for(var q=0;q<uv.count;q++)uv.setXY(q,.5,(pos.getY(q)-ys[0])/(ys[1]-ys[0]));
        var occlusion=mesh(p,geometry,shadeMat);occlusion.castShadow=false;occlusion.receiveShadow=false;occlusion.userData.castsShadow=false;
      });
      // Continuous plinth, two usable shelves, upper ledge and built-up cornice.
      [[3.67,4.47,0,.13],[3.69,4.44,.13,.24],[3.69,4.44,1.37,1.49],
       [3.69,4.44,2.73,2.85],[3.62,4.49,3.17,3.29],[3.66,4.46,3.10,3.17]].forEach(function(d){mesh(p,arcGeometry(d[0],d[1],d[2],d[3],a,b),wood);});
      [.22,1.47,2.83].forEach(function(y){
        var trim=arcGeometry(3.673,3.697,y-.096,y+.016,a,b);
        var coords=trim.attributes.uv,points3=trim.attributes.position;
        for(var i=0;i<coords.count;i++)coords.setXY(i,coords.getX(i)*.83+y*.53,(points3.getY(i)-y+.096)/.112);
        mesh(p,trim,lip);
        // Eased nosing: round section on the inner edge catches a narrow highlight.
        var curve=new T.EllipseCurve(0,0,3.69,3.69,a-Math.PI/2,b-Math.PI/2,false,0);
        var points=curve.getPoints(Math.ceil((b-a)*30)).map(function(p){return new T.Vector3(p.x,y,p.y);});
        // Ellipse parameter is rotated to the same x=sin(theta), z=-cos(theta) convention.
        mesh(p,new T.TubeBufferGeometry(new T.CatmullRomCurve3(points),points.length-1,.018,5,false),upright);
      });
    });
    var bays=[{a:-bayHalf,b:bayHalf,hero:true}],boundaries=[-bayHalf,bayHalf];
    for(var side=-1;side<=1;side+=2){
      for(var j=0;j<6;j++){
        var a=bayHalf+(Math.PI-doorHalf-bayHalf)*j/6,b=bayHalf+(Math.PI-doorHalf-bayHalf)*(j+1)/6;
        bays.push(side>0?{a:a,b:b}:{a:-b,b:-a});boundaries.push(side*b);
      }
    }
    bays.sort(function(a,b){return Math.abs((a.a+a.b)/2)-Math.abs((b.a+b.b)/2);});
    boundaries.forEach(function(a){
      var p=Math.cos(a)>=0?rear:front;
      var post=box(p,upright,.085,3.00,.75,Math.sin(a)*4.065,1.72,-Math.cos(a)*4.065,-a);
      // Stopped front stile and small cap at each joint; no bright ornamental strip.
      box(p,upright,.105,2.96,.06,Math.sin(a)*3.69,1.72,-Math.cos(a)*3.69,-a);
      post.userData.joinery=true;
    });
    // Aged brass sconces with a turned shade, a swan neck and an opal globe.
    var enamel=material({color:0x172821,metalness:.32,roughness:.42});
    var glass=canvas(32,128),glassCtx=glass.getContext('2d'),tint=glassCtx.createLinearGradient(0,0,0,128);
    tint.addColorStop(0,'#5a3618');tint.addColorStop(.3,'#ac6628');tint.addColorStop(.5,'#ffe8aa');
    tint.addColorStop(.64,'#fff5d1');tint.addColorStop(.8,'#ffcf7e');tint.addColorStop(1,'#a66b31');
    glassCtx.fillStyle=tint;glassCtx.fillRect(0,0,32,128);
    var opal=new T.MeshBasicMaterial({map:texture(glass)});opal.userData.baseOpacity=1;shared.push(opal);
    var haloCanvas=canvas(256,256),hc=haloCanvas.getContext('2d');
    stain(hc,128,128,128,128,'rgba(255,162,61,.62)');
    stain(hc,128,128,58,58,'rgba(255,198,92,.86)');
    var glow=new T.MeshBasicMaterial({map:texture(haloCanvas),transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.21});
    glow.userData.baseOpacity=.21;shared.push(glow);
    function sconce(a){
      var fixture=new T.Group();inside.add(fixture);
      fixture.position.set(Math.sin(a)*3.658,2.24,-Math.cos(a)*3.658);fixture.rotation.y=-a;
      function turn(profile,mat){
        var g=new T.LatheBufferGeometry(profile.map(function(p){return new T.Vector2(p[0],p[1]);}),24);
        var item=mesh(fixture,g,mat);item.position.z=.284;return item;
      }
      var plate=mesh(fixture,new T.SphereBufferGeometry(.115,18,12),brass);
      plate.scale.set(.62,1.06,.23);plate.position.y=.078;
      var arm=new T.CubicBezierCurve3(new T.Vector3(0,.015,0),new T.Vector3(0,.04,.24),
        new T.Vector3(0,.46,.284),new T.Vector3(0,.183,.284));
      mesh(fixture,new T.TubeBufferGeometry(arm,20,.014,8,false),brass);
      turn([[0,-.085],[.048,-.081],[.078,-.053],[.09,.002],[.082,.06],[.052,.112],[0,.112]],opal);
      turn([[.19,.045],[.19,.057],[.15,.069],[.087,.11],[.075,.146],[.055,.155],[0,.155]],enamel);
      turn([[.001,.048],[.185,.04],[.195,.045],[.195,.056],[.184,.058]],brass);
      turn([[0,.149],[.055,.149],[.055,.167],[.037,.17],[.037,.19],[0,.19]],brass);
      turn([[0,-.124],[.021,-.118],[.024,-.096],[.05,-.091],[.054,-.077],[0,-.077]],brass);
      var pool=new T.PointLight(0xffac55,1.78,2.75,1.85);pool.position.set(0,-.29,.52);fixture.add(pool);
      var halo=mesh(fixture,new T.PlaneBufferGeometry(.97,.97),glow);halo.position.set(0,0,.50);
      halo.castShadow=halo.receiveShadow=halo.userData.castsShadow=false;
    }
    sconce(-bayHalf);sconce(bayHalf);
    // Loose silk anchored to the underside of the shelf and the neighbouring stile.
    // Lines sit behind the spines so the shelf remains usable as the collection grows.
    var silk=new T.LineBasicMaterial({color:0xe2d6ba,transparent:true,opacity:.26,depthWrite:false});
    shared.push(silk);
    function web(a,dir,top,width,height){
      var strands=[],ends=[],origin=new T.Vector3(.038,-.006,0);
      function thread(from,to,droop){
        var mid=from.clone().lerp(to,.5);mid.y-=droop;mid.z+=random()*.035;
        var path=new T.QuadraticBezierCurve3(from,mid,to).getPoints(7);
        for(var i=0;i<path.length-1;i++)strands.push(path[i],path[i+1]);
      }
      for(var i=0;i<8;i++){
        var t=i/7,extent=.7+random()*.35;
        var end=new T.Vector3(width*extent*Math.pow(1-t,1.45)+.038,-height*t*t,-random()*.06);
        ends.push(end);thread(origin,end,.01*random());
      }
      for(var r=.13;r<1;r+=.08+random()*.15){
        var prev;
        ends.forEach(function(end){
          var point=origin.clone().lerp(end,r*(.96+random()*.09));
          if(prev && random()>.16)thread(prev,point,.006+random()*.025*r);
          prev=point;
        });
      }
      var cobweb=new T.LineSegments(new T.BufferGeometry().setFromPoints(strands),silk);
      cobweb.position.set(Math.sin(a)*3.84,top,-Math.cos(a)*3.84);
      cobweb.rotation.y=-a;cobweb.scale.x=dir;inside.add(cobweb);
    }
    web(-bayHalf,-1,2.729,.68,.49);web(bayHalf,1,1.369,.47,.25);
    web(boundaries[4],1,2.729,.78,.41);web(boundaries[9],-1,2.729,.42,.57);
    web(Math.PI-doorHalf,-1,2.729,.61,.36);
    // The entry has an actual curved leaf and a substantial stone arch, not a label.
    var door=new T.Group();door.name='Kemerli ahşap kapı';door.userData.libraryDoor=true;front.add(door);
    function arch(shape,w,spring,base,reverse){
      var pts=[[-w,base],[w,base],[w,spring]];
      for(var k=1;k<=32;k++){var a=k*Math.PI/32;pts.push([Math.cos(a)*w,spring+Math.sin(a)*w]);}
      if(reverse)pts.reverse();pts.forEach(function(p,i){if(i)shape.lineTo(p[0],p[1]);else shape.moveTo(p[0],p[1]);});shape.closePath();return shape;
    }
    var stoneCanvas=canvas(512,512),sc=stoneCanvas.getContext('2d');sc.fillStyle='#988975';sc.fillRect(0,0,512,512);
    for(n=0;n<480;n++)stain(sc,random()*512,random()*512,random()*68+3,random()*76+6,
      n%2?'rgba(44,34,23,.31)':'rgba(228,218,192,.3)');
    patina(sc,512,512,15600);
    var stoneMap=texture(stoneCanvas);stoneMap.wrapS=stoneMap.wrapT=T.RepeatWrapping;
    var stone=material({map:stoneMap,bumpMap:stoneMap,bumpScale:.035,roughness:.98});
    var frameShape=arch(new T.Shape(),1.20,1.75,0),hole=arch(new T.Path(),1.00,1.75,.02,true);frameShape.holes.push(hole);
    var frame=mesh(door,new T.ExtrudeBufferGeometry(frameShape,{depth:.25,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,steps:1}),stone);frame.position.z=4.01;
    // Enclose the complete wall up to the ceiling; the closed door sits in front of this stone backing.
    var masonry=canvas(1024,1024),mc=masonry.getContext('2d');
    mc.fillStyle='#504839';mc.fillRect(0,0,1024,1024);
    for(var rowY=0;rowY<1024;rowY+=128){
      for(var left=-random()*170;left<1024;){
        var block=140+random()*198;
        mc.save();mc.beginPath();mc.moveTo(left+5,rowY+12);mc.lineTo(left+14,rowY+3);
        mc.lineTo(left+block-14,rowY+4+random()*5);mc.lineTo(left+block-3,rowY+16);
        mc.lineTo(left+block-6,rowY+115);mc.lineTo(left+block-18,rowY+124);
        mc.lineTo(left+6,rowY+120);mc.closePath();mc.clip();
        mc.globalAlpha=.45+random()*.5;mc.drawImage(stoneCanvas,random()*150,random()*340,block,128,left,rowY,block,128);
        mc.restore();left+=block;
      }
    }
    var stoneBlocks=texture(masonry);stoneBlocks.wrapS=stoneBlocks.wrapT=T.RepeatWrapping;
    var wall=material({map:stoneBlocks,bumpMap:stoneBlocks,bumpScale:.041,roughness:.99});
    [[-Math.PI,-Math.PI/2,front],[-Math.PI/2,Math.PI/2,rear],[Math.PI/2,Math.PI,front]].forEach(function(r){
      var shell=arcGeometry(4.46,4.51,0,3.55,r[0],r[1]),uv=shell.attributes.uv,pos=shell.attributes.position;
      for(var i=0;i<uv.count;i++){
        var angle=Math.atan2(pos.getX(i),-pos.getZ(i));
        uv.setXY(i,angle*8/tau+.4,pos.getY(i)/3.52);
      }
      mesh(r[2],shell,wall);
    });
    var leaf=mesh(door,new T.ExtrudeBufferGeometry(arch(new T.Shape(),.98,1.75,.035),{depth:.10,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,steps:1}),upright);leaf.position.z=4.13;
    var leafUV=leaf.geometry.attributes.uv,leafPos=leaf.geometry.attributes.position;
    for(n=0;n<leafUV.count;n++)leafUV.setXY(n,leafPos.getX(n)*.81+.51,leafPos.getY(n)*.35+.02);
    for(n=-4;n<=4;n++){var px=n*.20,top=1.75+Math.sqrt(.98*.98-px*px);box(door,dark,.009,top-.06,.008,px,(top+.06)/2,4.115);}
    [.45,1.65].forEach(function(y){box(door,dark,1.84,.07,.035,0,y,4.10);[-.8,-.4,0,.4,.8].forEach(function(x){var rivet=mesh(door,new T.SphereBufferGeometry(.018,6,4),brass);rivet.position.set(x,y,4.079);});});
    box(door,brass,.10,.27,.035,-.68,1.13,4.077);
    var handle=mesh(door,new T.TorusBufferGeometry(.075,.015,6,16),brass);handle.position.set(-.68,1.09,4.035);
    box(door,stone,2.16,.07,.56,0,.035,4.20);
    // Radial joints divide the stone arch into voussoirs.
    for(n=0;n<=10;n++){var angle=n*Math.PI/10,g=new T.BufferGeometry().setFromPoints([
      new T.Vector3(Math.cos(angle)*1.005,1.75+Math.sin(angle)*1.005,3.982),new T.Vector3(Math.cos(angle)*1.20,1.75+Math.sin(angle)*1.20,3.982)]);
      var seam=new T.Line(g,new T.LineBasicMaterial({color:0x100c08,transparent:true,opacity:.82}));door.add(seam);}
    // Floor and overhead surfaces are only present while standing inside.
    var floorCanvas=canvas(1024,1024),fc=floorCanvas.getContext('2d');
    fc.fillStyle='#857866';fc.fillRect(0,0,1024,1024);
    fc.globalAlpha=.48;fc.drawImage(stoneCanvas,0,0,1024,1024);fc.globalAlpha=1;
    patina(fc,1024,1024,18200);
    for(n=0;n<530;n++)stain(fc,random()*1024,random()*1024,8+random()*45,6+random()*60,
      n%3?'rgba(28,23,16,.23)':'rgba(210,192,158,.18)');
    var border=fc.createRadialGradient(512,512,230,512,512,436);
    border.addColorStop(0,'rgba(34,25,16,0)');border.addColorStop(.8,'rgba(20,13,8,.26)');border.addColorStop(1,'rgba(15,10,6,.91)');
    fc.fillStyle=border;fc.fillRect(0,0,1024,1024);
    fc.strokeStyle='rgba(36,28,20,.62)';fc.lineWidth=1.7;
    [140,276,408,500].forEach(function(r,i){fc.beginPath();fc.arc(512,512,r,0,tau);fc.stroke();for(var j=0;j<12+i*4;j++){var a=j*tau/(12+i*4)+i*.17;fc.beginPath();fc.moveTo(512+Math.cos(a)*(i?[140,276,408][i-1]:0),512+Math.sin(a)*(i?[140,276,408][i-1]:0));fc.lineTo(512+Math.cos(a)*r,512+Math.sin(a)*r);fc.stroke();}});
    var floorMap=texture(floorCanvas),floorMat=material({map:floorMap,roughness:.91,bumpMap:floorMap,bumpScale:.009});
    var floor=mesh(inside,new T.CircleBufferGeometry(4.48,96),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=.007;
    var ceilingMat=material({map:stoneMap,color:0x796957,roughness:.98,side:T.DoubleSide}),ceiling=mesh(inside,new T.CircleBufferGeometry(4.49,64),ceilingMat);ceiling.rotation.x=Math.PI/2;ceiling.position.y=3.53;
    mesh(inside,arcGeometry(4.15,4.45,3.36,3.52,-Math.PI,Math.PI),wood);
    for(n=0;n<12;n++){var a=n*tau/12;box(inside,wood,.12,.11,4.14,Math.sin(a)*2.07,3.47,-Math.cos(a)*2.07,-a);}
    var boss=mesh(inside,new T.CylinderBufferGeometry(.31,.33,.13,16),wood);boss.position.y=3.43;
    // Existing plaque remains comfortably below the cornice, facing the room.
    var plaqueCanvas=canvas(768,192),pl=plaqueCanvas.getContext('2d');
    pl.fillStyle='#33291c';pl.fillRect(0,0,768,192);
    for(n=0;n<160;n++)stain(pl,random()*768,random()*192,random()*72+1,random()*34+1,
      n%3?'rgba(30,52,42,.6)':'rgba(173,118,53,.45)');
    pl.strokeStyle='#ad8349';pl.lineWidth=3;pl.strokeRect(10,10,748,172);
    pl.font='104px Georgia, serif';pl.textAlign='center';pl.textBaseline='middle';
    pl.fillStyle='#130e09';pl.fillText('Library',385,103);pl.fillStyle='#e4bf7d';pl.fillText('Library',384,100);
    [44,724].forEach(function(x){
      pl.beginPath();pl.arc(x,96,10,0,tau);pl.fillStyle='#997249';pl.fill();
      pl.strokeStyle='#190f08';pl.beginPath();pl.moveTo(x-7,99);pl.lineTo(x+7,93);pl.stroke();
    });
    patina(pl,768,192,5600);
    box(rear,wood,1.38,.36,.1,0,2.98,-3.57);
    var plaque=mesh(rear,new T.PlaneBufferGeometry(1.34,.33),material({map:texture(plaqueCanvas),roughness:.74}));plaque.position.set(0,2.98,-3.518);
    var paperCanvas=canvas(128,256),pc=paperCanvas.getContext('2d');pc.fillStyle='#d9ccb0';pc.fillRect(0,0,128,256);
    for(n=0;n<256;n+=2){pc.fillStyle=n%7?'rgba(86,66,40,.14)':'rgba(255,248,225,.5)';pc.fillRect(0,n,128,1);}
    var paper=material({map:texture(paperCanvas),roughness:.96});
    var fallback=['#344449','#553e38','#4b5040','#77644c','#385650','#354450','#573e46','#a58c63','#55565b','#66523b','#3b4d41','#794e43','#5b5b49','#6c5140'];
    function bookTexture(c){var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;bookResources.push(t);return t;}
    function bookMaterial(o){var m=new T.MeshStandardMaterial(o);m.userData.baseOpacity=1;bookResources.push(m);return m;}
    function bookMesh(p,g,m){bookResources.push(g);return mesh(p,g,m);}
    function bookBox(p,m,w,h,d,x,y,z){var o=bookMesh(p,new T.BoxBufferGeometry(w,h,d),m);o.position.set(x,y,z);return o;}
    function fallbackArt(book,color){var c=canvas(192,768),ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,192,768);ctx.fillStyle='#efdfb9';ctx.save();ctx.translate(96,384);ctx.rotate(-Math.PI/2);ctx.font='26px Georgia';ctx.textAlign='center';ctx.fillText(book.title||String(book.id),0,8,600);ctx.restore();return c;}
    function describe(book,index){
      var art=window.GalataBindings,style=art&&art.style?art.style(book):{color:fallback[index%14],depth:.43};
      return {book:book,style:style,w:Math.max(.17,Math.min(.29,style.depth*.53))};
    }
    function addBook(e,a,base){
      var p=Math.cos(a)>=0?rear:front,volume=new T.Group();p.add(volume);books.push(volume);
      volume.name=e.book.title||('Book '+e.book.id);volume.userData.library=true;volume.userData.bookId=e.book.id;
      var radius=4.055;volume.position.set(Math.sin(a)*radius,base,-Math.cos(a)*radius);volume.rotation.y=-a;
      var h=1.08,w=e.w,d=.57,art=window.GalataBindings,cloth=bookMaterial({color:e.style.color,roughness:.79});
      var spine=art&&art.spineCanvas?art.spineCanvas(e.book):fallbackArt(e.book,e.style.color);
      var cover=spine.getContext('2d'),crease=cover.createLinearGradient(0,0,spine.width,0);
      crease.addColorStop(0,'rgba(16,9,4,.72)');crease.addColorStop(.055,'rgba(232,195,129,.24)');
      crease.addColorStop(.14,'rgba(28,12,5,.14)');crease.addColorStop(.45,'rgba(0,0,0,0)');
      crease.addColorStop(.83,'rgba(29,19,10,.1)');crease.addColorStop(1,'rgba(18,10,6,.67)');
      cover.fillStyle=crease;cover.fillRect(0,0,spine.width,spine.height);
      for(var i=0;i<130;i++){
        var chip=(i*73+e.book.id*31)%191,off=(i*i*17+e.book.id*13)%43;
        cover.fillStyle=i%3?'rgba(237,204,149,.34)':'rgba(17,9,5,.37)';
        cover.fillRect(chip,i%2?off*.48:767-off*.48,1+i%7,1+i%4);
      }
      var spineMat=bookMaterial({map:bookTexture(spine),roughness:.88});
      bookBox(volume,paper,w-.026,h-.032,d-.032,0,h/2,-.005);
      [-1,1].forEach(function(s){bookBox(volume,cloth,.014,h,d,s*w/2,h/2,0);});
      bookBox(volume,cloth,w+.008,h,.034,0,h/2,d/2-.012);
      var face=bookMesh(volume,new T.PlaneBufferGeometry(w+.006,h-.006),spineMat);face.position.set(0,h/2,d/2+.006);
      // Tight contact patches anchor each volume without extra lights or shadow-map acne.
      var shadeMat=new T.MeshBasicMaterial({color:0x211108,transparent:true,opacity:.16,depthWrite:false});shadeMat.userData.baseOpacity=.16;bookResources.push(shadeMat);
      var shade=bookMesh(volume,new T.PlaneBufferGeometry(w+.025,d+.028),shadeMat);shade.rotation.x=-Math.PI/2;shade.position.y=.001;shade.castShadow=false;shade.userData.castsShadow=false;
    }
    // A curved brass label sits on the lip, clear of the clickable spines.
    var labels=[];
    function labelBay(slot,section){
      var paper=canvas(1024,96),ctx=paper.getContext('2d');
      var width=Math.min(1.30,.26+section.length*.046);
      var brass=ctx.createLinearGradient(0,0,0,96);
      brass.addColorStop(0,'#a9814e');brass.addColorStop(.12,'#453521');
      brass.addColorStop(.8,'#322517');brass.addColorStop(1,'#91734a');
      ctx.fillStyle=brass;ctx.fillRect(0,0,1024,96);
      ctx.strokeStyle='#b59155';ctx.lineWidth=3;ctx.strokeRect(5,4,1014,88);
      ctx.fillStyle='#f4d7a1';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='60px Georgia, serif';
      ctx.save();ctx.translate(512,50);ctx.scale(1.067/width,1);
      ctx.fillText(section,0,0,880*width);ctx.restore();
      [38,986].forEach(function(x){
        ctx.beginPath();ctx.ellipse(x,48,7/width,7,0,0,tau);ctx.fillStyle='#ad8552';ctx.fill();
      });
      var angle=(slot.a+slot.b)/2,half=width/(2*3.65);
      var trim=arcGeometry(3.65,3.677,1.376,1.476,angle-half,angle+half);
      var uv=trim.attributes.uv,pos=trim.attributes.position;
      for(var i=0;i<uv.count;i++){
        var a=Math.atan2(pos.getX(i),-pos.getZ(i));
        uv.setXY(i,(a-angle+half)/(2*half),(pos.getY(i)-1.376)/.10);
      }
      var label=bookMesh(Math.cos(angle)>=0?rear:front,trim,bookMaterial({map:bookTexture(paper),roughness:.73}));
      label.name=section;labels.push(label);
    }
    // Fill the wide central case first, then the adjacent cases left and right.
    var slots=[];
    [1.49,.24].forEach(function(y){slots.push({a:-.405,b:.405,y:y,hero:true});});
    for(var b=1;b<bays.length;b++)[1.49,.24].forEach(function(y){slots.push({a:bays[b].a+.025,b:bays[b].b-.025,y:y});});
    // Leave one lower shelf free in each side display for its own section.
    var capacity=27+slots.slice(6).reduce(function(sum,s){return sum+Math.floor((s.b-s.a)*4.0/.36);},0);
    function setLibraryBooks(catalog){
      labels.forEach(function(label){label.parent.remove(label);});labels.length=0;
      books.forEach(function(b){b.parent.remove(b);});books.length=0;bookResources.forEach(function(r){r.dispose();});bookResources.length=0;
      var entries=(catalog||[]).map(describe),next=0;
      var section;
      slots.forEach(function(slot,index){
        if(next>=entries.length)return;
        var name=entries[next].book.section || 'More Books';
        if(name!==section){
          if(index%2===1)return;
          section=name;
          labelBay(slot,section);
        }
        var group=[],used=0,limit=slot.hero?10:Infinity,available=(slot.b-slot.a)*4.0,gap=.048;
        while(next<entries.length&&group.length<limit){
          var e=entries[next],step=e.w+(group.length?gap:0);
          if((e.book.section || 'More Books')!==section)break;
          if(used+step+.028>available)break;
          used+=step;group.push(e);next++;
        }
        var cursor=(slot.a+slot.b)*2-used/2;
        group.forEach(function(e){addBook(e,(cursor+e.w/2)/4,slot.y);cursor+=e.w+gap;});
      });
      return {placed:books.length,total:entries.length,overflow:entries.slice(next).map(function(e){return e.book;}),capacity:capacity};
    }
    var initial=setLibraryBooks(window.GalataCatalog||[]);
    function setInside(value){front.visible=value;inside.visible=value;}
    setInside(false);
    return {group:root,setInside:setInside,setLibraryBooks:setLibraryBooks,capacity:capacity,initial:initial};
  };
}());
