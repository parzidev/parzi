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
    var grain=canvas(512,512),gc=grain.getContext('2d');gc.fillStyle='#755035';gc.fillRect(0,0,512,512);
    for(var n=0;n<470;n++){
      gc.strokeStyle=n%4?'rgba(239,190,127,.10)':'rgba(31,15,7,.28)';gc.lineWidth=n%11? .6:2;
      gc.beginPath();for(var x=0;x<=512;x+=8){var y=(n*73.37)%512+Math.sin(x*.012+n*.7)*(2+n%7);if(x)gc.lineTo(x,y);else gc.moveTo(x,y);}gc.stroke();
    }
    for(n=0;n<1400;n++){gc.fillStyle='rgba(30,14,7,.15)';gc.fillRect((n*97.31)%512,(n*43.73)%512,1+n%6,.6);}
    var woodMap=texture(grain);woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;var wood=material({map:woodMap,bumpMap:woodMap,bumpScale:.008,roughness:.65});
    var endMap=woodMap.clone();endMap.center.set(.5,.5);endMap.rotation=Math.PI/2;endMap.needsUpdate=true;shared.push(endMap);
    var upright=material({map:endMap,bumpMap:endMap,bumpScale:.007,roughness:.72});
    var backWood=material({map:endMap,color:0x78675b,roughness:.87});
    var dark=material({color:0x392416,roughness:.85}),brass=material({color:0xb59155,metalness:.62,roughness:.43});
    var cove=material({color:0xe5c69b,emissive:0xe9b570,emissiveIntensity:.7,roughness:.9});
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
      mesh(p,arcGeometry(4.40,4.47,.10,3.25,a,b),backWood);
      [[.24,1.37],[1.49,2.73],[2.85,3.10]].forEach(function(ys){
        var geometry=arcGeometry(4.394,4.395,ys[0],ys[1],a,b),uv=geometry.attributes.uv,pos=geometry.attributes.position;
        for(var q=0;q<uv.count;q++)uv.setXY(q,.5,(pos.getY(q)-ys[0])/(ys[1]-ys[0]));
        var occlusion=mesh(p,geometry,shadeMat);occlusion.castShadow=false;occlusion.receiveShadow=false;occlusion.userData.castsShadow=false;
      });
      // Continuous plinth, two usable shelves, upper ledge and built-up cornice.
      [[3.67,4.47,0,.13],[3.69,4.44,.13,.24],[3.69,4.44,1.37,1.49],
       [3.69,4.44,2.73,2.85],[3.62,4.49,3.17,3.29],[3.66,4.46,3.10,3.17]].forEach(function(d){mesh(p,arcGeometry(d[0],d[1],d[2],d[3],a,b),wood);});
      [.22,1.47,2.83].forEach(function(y){
        // Eased nosing: round section on the inner edge catches a narrow highlight.
        var curve=new T.EllipseCurve(0,0,3.69,3.69,a-Math.PI/2,b-Math.PI/2,false,0);
        var points=curve.getPoints(Math.ceil((b-a)*30)).map(function(p){return new T.Vector3(p.x,y,p.y);});
        // Ellipse parameter is rotated to the same x=sin(theta), z=-cos(theta) convention.
        mesh(p,new T.TubeBufferGeometry(new T.CatmullRomCurve3(points),points.length-1,.018,5,false),wood);
      });
      mesh(p,arcGeometry(4.05,4.13,3.095,3.108,a,b),cove);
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
    // The entry has an actual curved leaf and a substantial stone arch, not a label.
    var door=new T.Group();door.name='Kemerli ahşap kapı';door.userData.libraryDoor=true;front.add(door);
    function arch(shape,w,spring,base,reverse){
      var pts=[[-w,base],[w,base],[w,spring]];
      for(var k=1;k<=32;k++){var a=k*Math.PI/32;pts.push([Math.cos(a)*w,spring+Math.sin(a)*w]);}
      if(reverse)pts.reverse();pts.forEach(function(p,i){if(i)shape.lineTo(p[0],p[1]);else shape.moveTo(p[0],p[1]);});shape.closePath();return shape;
    }
    var stoneCanvas=canvas(256,256),sc=stoneCanvas.getContext('2d');sc.fillStyle='#ac9c80';sc.fillRect(0,0,256,256);
    for(n=0;n<2400;n++){sc.fillStyle=n%2?'rgba(255,243,210,.12)':'rgba(60,43,27,.10)';sc.fillRect((n*53.1)%256,(n*83.7)%256,1+n%3,1+n%2);}
    var stoneMap=texture(stoneCanvas),stone=material({map:stoneMap,bumpMap:stoneMap,bumpScale:.025,roughness:.98});
    var frameShape=arch(new T.Shape(),1.20,1.75,0),hole=arch(new T.Path(),1.00,1.75,.02,true);frameShape.holes.push(hole);
    var frame=mesh(door,new T.ExtrudeBufferGeometry(frameShape,{depth:.25,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,steps:1}),stone);frame.position.z=4.01;
    // Enclose the complete wall up to the ceiling; the closed door sits in front of this stone backing.
    [[-Math.PI,-Math.PI/2,front],[-Math.PI/2,Math.PI/2,rear],[Math.PI/2,Math.PI,front]].forEach(function(r){mesh(r[2],arcGeometry(4.46,4.51,0,3.55,r[0],r[1]),stone);});
    var leaf=mesh(door,new T.ExtrudeBufferGeometry(arch(new T.Shape(),.98,1.75,.035),{depth:.10,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,steps:1}),upright);leaf.position.z=4.13;
    for(n=-4;n<=4;n++){var px=n*.20,top=1.75+Math.sqrt(.98*.98-px*px);box(door,dark,.009,top-.06,.008,px,(top+.06)/2,4.115);}
    [.45,1.65].forEach(function(y){box(door,dark,1.84,.07,.035,0,y,4.10);[-.8,.8].forEach(function(x){var rivet=mesh(door,new T.SphereBufferGeometry(.023,6,4),brass);rivet.position.set(x,y,4.073);});});
    box(door,brass,.10,.27,.035,-.68,1.13,4.077);
    var handle=mesh(door,new T.TorusBufferGeometry(.075,.015,6,16),brass);handle.position.set(-.68,1.09,4.035);
    box(door,stone,2.16,.07,.56,0,.035,4.20);
    // Radial joints divide the stone arch into voussoirs.
    for(n=0;n<=10;n++){var angle=n*Math.PI/10,g=new T.BufferGeometry().setFromPoints([
      new T.Vector3(Math.cos(angle)*1.005,1.75+Math.sin(angle)*1.005,3.982),new T.Vector3(Math.cos(angle)*1.20,1.75+Math.sin(angle)*1.20,3.982)]);
      var seam=new T.Line(g,new T.LineBasicMaterial({color:0x796c56}));door.add(seam);}
    // Floor and overhead surfaces are only present while standing inside.
    var floorCanvas=canvas(1024,1024),fc=floorCanvas.getContext('2d');fc.fillStyle='#a4967e';fc.fillRect(0,0,1024,1024);
    for(n=0;n<2800;n++){fc.fillStyle=n%2?'rgba(245,228,195,.06)':'rgba(64,49,31,.06)';fc.fillRect((n*113.7)%1024,(n*83.1)%1024,8+n%21,3+n%8);}
    fc.strokeStyle='rgba(70,59,43,.38)';fc.lineWidth=2.5;
    [140,276,408,500].forEach(function(r,i){fc.beginPath();fc.arc(512,512,r,0,tau);fc.stroke();for(var j=0;j<12+i*4;j++){var a=j*tau/(12+i*4)+i*.17;fc.beginPath();fc.moveTo(512+Math.cos(a)*(i?[140,276,408][i-1]:0),512+Math.sin(a)*(i?[140,276,408][i-1]:0));fc.lineTo(512+Math.cos(a)*r,512+Math.sin(a)*r);fc.stroke();}});
    var floorMap=texture(floorCanvas),floorMat=material({map:floorMap,roughness:.91,bumpMap:floorMap,bumpScale:.009});
    var floor=mesh(inside,new T.CircleBufferGeometry(4.48,96),floorMat);floor.rotation.x=-Math.PI/2;floor.position.y=.007;
    var ceilingMat=material({color:0xbdb198,roughness:.98,side:T.DoubleSide}),ceiling=mesh(inside,new T.CircleBufferGeometry(4.49,64),ceilingMat);ceiling.rotation.x=Math.PI/2;ceiling.position.y=3.53;
    mesh(inside,arcGeometry(4.15,4.45,3.36,3.52,-Math.PI,Math.PI),wood);
    for(n=0;n<12;n++){var a=n*tau/12;box(inside,wood,.12,.11,4.14,Math.sin(a)*2.07,3.47,-Math.cos(a)*2.07,-a);}
    var boss=mesh(inside,new T.CylinderBufferGeometry(.31,.33,.13,16),wood);boss.position.y=3.43;
    // Existing plaque remains comfortably below the cornice, facing the room.
    var plaqueCanvas=canvas(640,116),pl=plaqueCanvas.getContext('2d');pl.fillStyle='#473222';pl.fillRect(0,0,640,116);pl.strokeStyle='#bc9a66';pl.lineWidth=3;pl.strokeRect(8,8,624,100);pl.fillStyle='#fff1cc';pl.font='bold 73px Georgia, serif';pl.textAlign='center';pl.textBaseline='middle';pl.fillText('Library',320,60);
    box(rear,wood,2.24,.35,.10,0,2.98,-3.43);
    var plaque=mesh(rear,new T.PlaneBufferGeometry(2.20,.33),material({map:texture(plaqueCanvas),roughness:.8}));plaque.position.set(0,2.98,-3.374);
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
      var spine=art&&art.spineCanvas?art.spineCanvas(e.book):fallbackArt(e.book,e.style.color),spineMat=bookMaterial({map:bookTexture(spine),roughness:.76});
      bookBox(volume,paper,w-.026,h-.032,d-.032,0,h/2,-.005);
      [-1,1].forEach(function(s){bookBox(volume,cloth,.014,h,d,s*w/2,h/2,0);});
      bookBox(volume,cloth,w+.008,h,.034,0,h/2,d/2-.012);
      var face=bookMesh(volume,new T.PlaneBufferGeometry(w+.006,h-.006),spineMat);face.position.set(0,h/2,d/2+.006);
      // Tight contact patches anchor each volume without extra lights or shadow-map acne.
      var shadeMat=new T.MeshBasicMaterial({color:0x211108,transparent:true,opacity:.16,depthWrite:false});shadeMat.userData.baseOpacity=.16;bookResources.push(shadeMat);
      var shade=bookMesh(volume,new T.PlaneBufferGeometry(w+.025,d+.028),shadeMat);shade.rotation.x=-Math.PI/2;shade.position.y=.001;shade.castShadow=false;shade.userData.castsShadow=false;
    }
    // Hero shelves first, then adjacent bays alternating right and left around the room.
    var slots=[];
    [1.49,.24].forEach(function(y){slots.push({a:-.405,b:.405,y:y,hero:true});});
    for(var b=1;b<bays.length;b++)[1.49,.24].forEach(function(y){slots.push({a:bays[b].a+.025,b:bays[b].b-.025,y:y});});
    // Report a conservative capacity using the widest supported upright binding.
    var capacity=14+slots.slice(2).reduce(function(sum,s){return sum+Math.floor((s.b-s.a)*4.0/.36);},0);
    function setLibraryBooks(catalog){
      books.forEach(function(b){b.parent.remove(b);});books.length=0;bookResources.forEach(function(r){r.dispose();});bookResources.length=0;
      var entries=(catalog||[]).map(describe),next=0;
      slots.forEach(function(slot){
        var group=[],used=0,limit=slot.hero?7:Infinity,available=(slot.b-slot.a)*4.0,gap=.048;
        while(next<entries.length&&group.length<limit){
          var e=entries[next],step=e.w+(group.length?gap:0);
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
