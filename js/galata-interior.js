/* Museum cutaway, not a measured conservation model.
 * Lower shell/levels: H. S. Saglam, YILLIK 2, fig.10, p.72 (PDF p.20):
 * https://dergipark.org.tr/tr/download/article-file/1461392
 * Modern reinforced structure: https://galatakulesi.gov.tr/restorasyon
 * Scholarly ground datum is y=0; the historic raised south doorway is +1.68.
 * Internal compass is rotated for the section: south is theta=2.22, +Y is up.
 * Upper 7/8 datums: 1964 measured plans, +32.35/+40.04; fifth/sixth remain approximate.
 * Eaves/apex retain exterior alignment; the lower section is historical, not a current survey.
 */
(function () {
  'use strict';
  window.createGalataInterior = function () {
    var T = window.THREE;
    if (!T) throw new Error('Three.js is required');
    var group = new T.Group();
    group.name = 'Galata museum cutaway';
    var tau = Math.PI * 2, batches = [], floorGroups = [];
    var definitions = [
      ['basement', 'Bodrum', 'Kütüphane', -3.8],
      ['ground', 'Zemin', 'Giriş · güvenlik · asansörler', 0],
      ['mezzanine', 'Asma', 'Asma kat · geçiş', 4.45],
      ['1', '1', 'Müze mağazası', 8.97],
      ['2', '2', 'Hezârfen · rasathane', 13.21],
      ['3', '3', 'Geçici sergi', 17.17],
      ['4', '4', 'Haliç zinciri', 21.09],
      // Retain the recorded rebuilt floors from Anadol's 1967 project
      // (Demirhan, Galata Tower case study, +24.75 / +28.10 / +32.85 / +40.04).
      ['5', '5', 'Arkeolojik eserler · beş vitrin', 24.75],
      ['6', '6', 'Yelkenli yük teknesi · Bul İstanbul', 28.10],
      ['7', '7', 'İstanbul maketi · seyir dürbünleri', 32.85],
      ['8', '8', 'Panoramik seyir balkonu', 40.04]
    ];
    var levels = definitions.map(function (d) { return {id:d[0], label:d[1], title:d[2], height:d[3] + 1.2}; });
    var colors = {stone:0xb1a58e, floor:0xc8bda8, edge:0x8c806c,
      iron:0x474a43, bronze:0x927749, wood:0x74533b, paper:0xe7ddc6,
      dark:0x333c36, land:0xb9b39b, water:0x748c86, artifact:0xba9570,
      brick:0x95634c, mortar:0xc2b5a0, plaster:0xe1ddd1, concrete:0xbab7ab, light:0xe6c890, lead:0x777b72};
    var materials = {};
    Object.keys(colors).forEach(function (key) {
      materials[key] = new T.MeshStandardMaterial({color:colors[key], roughness:key === 'iron' ? .5 : .85,
        metalness:key === 'iron' || key === 'bronze' ? .45 : 0, side:T.DoubleSide});
    });
    materials.light.emissive.setHex(0xdca64e); materials.light.emissiveIntensity=.65;
    materials.glass = new T.MeshStandardMaterial({color:0xcbd1bf, transparent:true, opacity:.17,
      depthWrite:false, roughness:.15, metalness:.1, side:T.DoubleSide});
    materials.screen = new T.MeshStandardMaterial({color:0x8d9b83, emissive:0x58614c, emissiveIntensity:.32, roughness:.8});
    if(typeof window.createGalataInteriorFinishes==='function') Object.assign(materials,window.createGalataInteriorFinishes(T));
    function put(parent, key, geometry, x, y, z, ry, rx, rz) {
      var bucket = batches.find(function (b) { return b.parent === parent && b.key === key; });
      if (!bucket) { bucket = {parent:parent,key:key,parts:[]}; batches.push(bucket); }
      var part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      part.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x||0,y||0,z||0),
        new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry||0,rz||0)), new T.Vector3(1,1,1)));
      bucket.parts.push(part); geometry.dispose();
    }
    function box(p,k,w,h,d,x,y,z,ry) { put(p,k,new T.BoxBufferGeometry(w,h,d),x,y,z,ry); }
    function cyl(p,k,r,h,x,y,z,rt) { put(p,k,new T.CylinderBufferGeometry(rt === undefined ? r : rt,r,h,16),x,y,z); }
    function bar(p,k,a,b,r) {
      var start = new T.Vector3(a[0],a[1],a[2]), end = new T.Vector3(b[0],b[1],b[2]);
      var geometry = new T.CylinderBufferGeometry(r,r,start.distanceTo(end),6);
      var rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), end.clone().sub(start).normalize());
      geometry.applyMatrix4(new T.Matrix4().compose(start.add(end).multiplyScalar(.5),rotation,new T.Vector3(1,1,1)));
      put(p,k,geometry);
    }
    function ring(p,k,r,y,tube,start,length) {
      put(p,k,new T.TorusBufferGeometry(r,tube,5,64,length === undefined ? tau : length),0,y,0,0,-Math.PI/2,start||0);
    }
    // Each surface is batched per floor/material; no per-block meshes or lights.
    function surface(p,k,vertices) {
      var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.computeVertexNormals();
      var normals=g.attributes.normal.array,uv=[];
      for(var i=0;i<vertices.length;i+=3) {
        var nx=Math.abs(normals[i]),ny=Math.abs(normals[i+1]),nz=Math.abs(normals[i+2]);
        uv.push((nx>nz?vertices[i+2]:vertices[i])*.25,(ny>Math.max(nx,nz)?vertices[i+2]:vertices[i+1])*.25);
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));put(p,k,g);
    }
    function quad(p,k,a,b,c,d) { surface(p,k,a.concat(b,c,a,c,d)); }
    var south=2.22;
    function point(r,a,y,lower) {
      var x=Math.sin(a)*r,z=Math.cos(a)*r;
      // The published lower plans have a slightly flattened southern face.
      var projection=x*Math.sin(south)+z*Math.cos(south);
      if(lower && projection>7.98) { x-=(projection-7.98)*Math.sin(south);z-=(projection-7.98)*Math.cos(south); }
      return [x,y,z];
    }
    function wallPiece(p,k,ri,ro,a,b,y0,y1,lower,oa,ob) {
      oa=oa===undefined?a:oa;ob=ob===undefined?b:ob;
      var ai=point(ri,a,y0),bi=point(ri,b,y0),ao=point(ro,oa,y0,lower),bo=point(ro,ob,y0,lower);
      var ait=point(ri,a,y1),bit=point(ri,b,y1),aot=point(ro,oa,y1,lower),bot=point(ro,ob,y1,lower);
      quad(p,k,ai,ait,bit,bi);quad(p,'stone',ao,bo,bot,aot);
      quad(p,'stone',ai,ao,aot,ait);quad(p,'stone',bi,bit,bot,bo);
      quad(p,'stone',ait,aot,bot,bit);quad(p,'stone',ai,bi,bo,ao);
    }
    function archTop(offset,width,r,sill,h,pointed) {
      var half=width*r/2,rise=Math.min(half*(pointed?1.45:1),h*.4);
      var x=Math.min(half,Math.abs(offset)*r),curve;
      if(pointed) {
        var radius=(rise*rise+half*half)/(2*half),center=radius-half;
        curve=Math.sqrt(Math.max(0,radius*radius-(x+center)*(x+center)));
      } else curve=rise*Math.sqrt(Math.max(0,1-x*x/(half*half)));
      return sill+h-rise+curve;
    }
    // Bearings traced from Saglam fig.10, not a modern measured survey. The
    // 1st/3rd plans include broad altered bays; they are not repeated arrow slits.
    // [clockwise bearing from north, inner angular width, outer angular width].
    var lowerBays=[[],
      [[0,.24,.045],[90,.26,.045],[130,.24,.045],[270,.25,.045]],
      [[0,.24,.045],[90,.24,.045],[180,.24,.045],[270,.25,.045]],
      [[45,.26,.055],[135,.40,.21],[240,.43,.23],[300,.28,.055]],
      [[75,.25,.045],[145,.25,.045],[180,.23,.045],[230,.27,.045],[330,.26,.045]],
      [[50,.41,.23],[110,.24,.045],[195,.24,.045],[240,.43,.23],[325,.40,.22]]];
    function shell(p,index,h,ri) {
      var lower=index<6,ro=8.25,wallMaterial=lower||index===8?'stone':'plaster';
      // Match the exterior's seven/fourteen-window rows, rotating its south=0
      // bearing into the retained section's south=2.22 compass.
      var upperRow=index===7?{n:7,iw:.27,ow:1.05/ro,sill:25.15-definitions[index][3],height:2.05}:index===8?{n:14,iw:.18,ow:.66/ro,sill:28.88-definitions[index][3],height:1.25}:null;
      var bays=upperRow?Array.from({length:upperRow.n},function(_,j){return [(south+.07+j*tau/upperRow.n)%tau,upperRow.iw,upperRow.ow];}):lower?lowerBays[index]:index===9?Array.from({length:7},function(_,j){return [Math.PI/2+(j+.5)*Math.PI/7,.36,.29];}):[1.82,2.55,3.28,4.02,4.55].map(function(a){return [a,index===8?.18:.27,index===8?.12:.20];});
      var apertures=bays.map(function(b,j) {
        var a=lower?(south+(b[0]-180)*Math.PI/180+tau)%tau:b[0];
        return {a:a,iw:b[1],ow:b[2],sill:upperRow?upperRow.sill:lower?1.15:index===9?.35:.72,
          height:Math.min(upperRow?upperRow.height:lower?1.6:index===9?5.5:2.3,h-(upperRow?upperRow.sill:lower?1.15:index===9?.35:.72)-.35)};
      }).filter(function(b){return b.height>.3 && b.a-b.iw/2>Math.PI/2 && b.a+b.iw/2<Math.PI*1.5 && !(lower && index>0 && Math.abs(b.a-south)<.62+b.iw/2);}).sort(function(a,b){return a.a-b.a;});
      p.userData.apertures=apertures.map(function(b){return {bearing:b.a,innerWidth:b.iw*ri,outerWidth:b.ow*ro,sill:b.sill,height:b.height};});
      // Both faces terminate at their own reveal edges. A single angular cut
      // through the whole wall incorrectly makes the outside slit too wide.
      function solid(a,b,oa,ob) {
        var count=Math.max(1,Math.ceil((b-a)*48/Math.PI));
        for(var j=0;j<count;j++) {
          var t=j/count,u=(j+1)/count,aa=a+(b-a)*t,bb=a+(b-a)*u;
          if(lower && index>0 && (aa+bb)/2>south-.62 && (aa+bb)/2<south+.62) continue;
          wallPiece(p,wallMaterial,ri,ro,aa,bb,0,h,lower,oa+(ob-oa)*t,oa+(ob-oa)*u);
        }
      }
      var last=Math.PI/2,outerLast=last;
      apertures.forEach(function(b) {
        var ai=b.a-b.iw/2,bi=b.a+b.iw/2,ao=b.a-b.ow/2,bo=b.a+b.ow/2;
        solid(last,ai,outerLast,ao);
        var pointed=index===8,spring=archTop(b.iw/2,b.iw,ri,b.sill,b.height,pointed);
        var reveal=lower?'stone':index===8?'brick':'plaster';
        quad(p,reveal,point(ri,ai,b.sill),point(ro,ao,b.sill,lower),point(ro,ao,spring,lower),point(ri,ai,spring));
        quad(p,reveal,point(ri,bi,b.sill),point(ri,bi,spring),point(ro,bo,spring,lower),point(ro,bo,b.sill,lower));
        quad(p,'stone',point(ri,ai,b.sill),point(ri,bi,b.sill),point(ro,bo,b.sill,lower),point(ro,ao,b.sill,lower));
        for(var n=0;n<14;n++) {
          var t=n/14,u=(n+1)/14,a0=ai+b.iw*t,a1=ai+b.iw*u,o0=ao+b.ow*t,o1=ao+b.ow*u;
          var y0=archTop(a0-b.a,b.iw,ri,b.sill,b.height,pointed),y1=archTop(a1-b.a,b.iw,ri,b.sill,b.height,pointed);
          wallPiece(p,wallMaterial,ri,ro,a0,a1,0,b.sill,lower,o0,o1);
          // Sloping arch soffit and the matching inner/outer wall above it.
          quad(p,reveal,point(ri,a0,y0),point(ro,o0,y0,lower),point(ro,o1,y1,lower),point(ri,a1,y1));
          quad(p,wallMaterial,point(ri,a0,y0),point(ri,a0,h),point(ri,a1,h),point(ri,a1,y1));
          quad(p,'stone',point(ro,o0,y0,lower),point(ro,o1,y1,lower),point(ro,o1,h,lower),point(ro,o0,h,lower));
          quad(p,'stone',point(ri,a0,h),point(ro,o0,h,lower),point(ro,o1,h,lower),point(ri,a1,h));
          if(!lower) {
            // Windows sit toward the outside of the deep reveal, as in the
            // sixth-floor boat photographs, rather than flush with the room.
            var rr=ro-.22,ga0=o0+(a0-o0)*.08,ga1=o1+(a1-o1)*.08;
            quad(p,'glass',point(rr,ga0,b.sill),point(rr,ga1,b.sill),point(rr,ga1,y1),point(rr,ga0,y0));
            bar(p,'iron',point(rr,ga0,y0),point(rr,ga1,y1),.028);
            if(index===8) bar(p,'brick',point(ri-.025,a0,y0+.06),point(ri-.025,a1,y1+.06),.09);
          }
        }
        if(!lower) {
          var rr=ro-.22,ga=ao+(ai-ao)*.08,gb=bo+(bi-bo)*.08;
          bar(p,'iron',point(rr,ga,b.sill),point(rr,ga,spring),.028);
          bar(p,'iron',point(rr,gb,b.sill),point(rr,gb,spring),.028);
          bar(p,'iron',point(rr,ga,b.sill),point(rr,gb,b.sill),.028);
          if(index===9) {
            bar(p,'iron',point(rr,ga,spring),point(rr,gb,spring),.035);
            bar(p,'iron',point(rr,b.a,b.sill),point(rr,b.a,b.sill+b.height),.025);
          }
        }
        last=bi;outerLast=bo;
      });
      solid(last,Math.PI*1.5,outerLast,Math.PI*1.5);
      if(lower && index>0) for(var y=.5;y<h;y+=.58) for(var j=0;j<22;j++) {
        var angle=Math.PI/2+(j+(Math.floor(y/.58)%2)*.5)*Math.PI/22;
        if(index>0 && Math.abs(angle-south)<.68) continue;
        var blocked=apertures.some(function(b){return Math.abs(angle-b.a)<b.iw/2+.03 && y>b.sill && y<b.sill+b.height;});
        if(!blocked) box(p,'edge',.025,.035,.045,Math.sin(angle)*(ri-.018),y,Math.cos(angle)*(ri-.018),angle);
      }
    }
    function tunnelStair(p,h,index) {
      var count=Math.ceil(h/.19),r=5.53,width=1.15,arc=1.04;
      var start=south+(index%2 ? -.52 : .52),direction=index%2?1:-1;
      for(var n=0;n<count;n++) {
        var t=n/count,a=start+direction*arc*t,b=start+direction*arc*(n+1)/count;
        var y=h*(n+1)/count,mid=(a+b)/2,run=r*arc/count;
        // Modern protective treads over the historical stone stairs.
        box(p,'stone',width,.19,run+.025,Math.sin(mid)*r,y-.12,Math.cos(mid)*r,mid+Math.PI/2);
        box(p,'light',width-.05,.025,.035,Math.sin(a)*r,y+.004,Math.cos(a)*r,a+Math.PI/2);
        var outer=6.22,inner=4.87;
        quad(p,'stone',point(outer,a,y-.25),point(outer,b,y-.25),point(outer,b,y+1.62),point(outer,a,y+1.62));
        // Inner parapet is sectioned low enough to see the actual passage.
        quad(p,'stone',point(inner,a,y-.25),point(inner,a,y+.4),point(inner,b,y+.4),point(inner,b,y-.25));
        // Retain the outer half of each reddish brick barrel-vault bay.
        for(var v=0;v<5;v++) {
          var u=v*Math.PI/10,un=(v+1)*Math.PI/10,rr=.69;
          var va=point(r+Math.cos(u)*rr,a,y+1.6+Math.sin(u)*rr);
          var vb=point(r+Math.cos(u)*rr,b,y+h/count+1.6+Math.sin(u)*rr);
          var vc=point(r+Math.cos(un)*rr,b,y+h/count+1.6+Math.sin(un)*rr);
          var vd=point(r+Math.cos(un)*rr,a,y+1.6+Math.sin(un)*rr);
          quad(p,n%4===0?'mortar':'brick',va,vb,vc,vd);
        }
        if(n%4===0) {
          bar(p,'iron',point(inner+.10,a,y+.1),point(inner+.10,a,y+.9),.018);
        }
        bar(p,'iron',point(inner+.10,a,y+.9),point(inner+.10,b,y+h/count+.9),.024);
      }
      // Short radial landing connects the wall passage to the circular room.
      var end=start+direction*arc;
      box(p,'floor',1.52,.18,1.0,Math.sin(end)*4.85,h-.10,Math.cos(end)*4.85,end+Math.PI/2);
    }
    function steelStair(p,h,index,r) {
      var count=Math.ceil(h/.19),start=index<8?(index%2?2.75:1.60):(index%2?3.92:2.10),arc=index<8?(index%2?-1.15:1.15):(index%2?-1.82:1.82);
      for(var n=0;n<count;n++) {
        var a=start+arc*n/count,b=start+arc*(n+1)/count,y=h*(n+1)/count,mid=(a+b)/2;
        box(p,'iron',1.02,.075,r*Math.abs(arc)/count+.025,Math.sin(mid)*r,y,Math.cos(mid)*r,mid+Math.PI/2);
        for(var side=-1;side<=1;side+=2) {
          var rr=r+side*.51;
          // Broad solid curved steel stringer below each line of treads.
          quad(p,'iron',point(rr,a,y-.40),point(rr,b,y+h/count-.40),point(rr,b,y+h/count+.025),point(rr,a,y+.025));
          bar(p,'iron',point(rr,a,y+.025),point(rr,b,y+h/count+.025),.027);
          if(n%3===0) bar(p,'iron',point(rr,a,y),point(rr,a,y+1.02),.023);
          bar(p,'iron',point(rr,a,y+1.02),point(rr,b,y+h/count+1.02),.027);
        }
      }
    }
    function floorSlab(p,finish,ri,index) {
      if(index<7) {cyl(p,finish,ri,.22,0,-.11,0);return;}
      // The arriving stair opens through the deck for the last 1.9 m of rise.
      var prior=index-1,h=definitions[index][3]-definitions[prior][3],r=prior<9?5.12:5.82;
      var start=prior<8?(prior%2?2.75:1.60):(prior%2?3.92:2.10);
      var arc=prior<8?(prior%2?-1.15:1.15):(prior%2?-1.82:1.82);
      var end=start+arc,from=start+arc*Math.max(0,1-1.9/h),sign=arc>0?1:-1;
      from-=sign*.05;end+=sign*.10;
      var shape=new T.Shape();shape.absarc(0,0,ri,0,tau,false);
      var hole=new T.Path();
      for(var j=0;j<=12;j++) {var a=from+(end-from)*j/12;var v=point(r-.67,a,0);if(!j)hole.moveTo(v[0],v[2]);else hole.lineTo(v[0],v[2]);}
      for(j=12;j>=0;j--) {a=from+(end-from)*j/12;v=point(r+.67,a,0);hole.lineTo(v[0],v[2]);}
      hole.closePath();shape.holes.push(hole);
      var slab=new T.ExtrudeBufferGeometry(shape,{depth:.22,bevelEnabled:false,curveSegments:48});
      var pos=slab.attributes.position,uv=[];
      for(j=0;j<pos.count;j++)uv.push(pos.getX(j)/(2*ri)+.5,pos.getY(j)/(2*ri)+.5);
      slab.setAttribute('uv',new T.Float32BufferAttribute(uv,2));put(p,finish,slab,0,0,0,0,Math.PI/2);
    }
    definitions.forEach(function(d,index) {
      var p=new T.Group();p.name=d[2];p.position.y=d[3];p.userData.levelId=d[0];group.add(p);floorGroups.push(p);
      var next=index<definitions.length-1?definitions[index+1][3]-d[3]:5.3;
      var ri=index<6?4.50:(index<9?6.20:6.90);
      p.userData.roomRadius=ri;p.userData.structuralDatum=d[3];
      var finish=index===1?'tile':index===9?'parquet':index>1?'plank':'floor';
      floorSlab(p,materials[finish]?finish:'floor',ri,index);
      if(index<10) shell(p,index,next-.22,ri);
      if(index>=1 && index<6) tunnelStair(p,next,index);
      // Above fourth floor, modern circulation replaces the medieval wall gallery.
      if(index>=6 && index<10) steelStair(p,next,index,index<9?5.12:5.82);
      if(index>=1 && index<=8) {
        // Two lift shafts and the surrounding reinforced structure, ending at six.
        for(var side=-1;side<=1;side+=2) {
          var x=side*.77;
          box(p,'plaster',1.48,next-.22,1.35,x,(next-.22)/2,-3.38);
          // Ground/sixth are documented terminals; the second-floor photo
          // also shows doors. Do not invent a public landing on every storey.
          if(index===1 || index===4 || index===8) {
            box(p,index===4?'bronze':'iron',1.25,2.15,.06,x,1.075,-2.68);
            box(p,'edge',.025,2.06,.025,x,1.05,-2.64);
          }
        }
        box(p,'concrete',3.14,.24,1.45,0,next-.34,-3.38);
      }
      if(index>=6 && index<10 && index!==8) {
        // Refurbished pale finishes cover the reinforced concrete frame.
        [1.62,2.60,3.57,4.55].forEach(function(a){
          box(p,'plaster',.36,next-.22,.42,Math.sin(a)*(ri-.23),(next-.22)/2,Math.cos(a)*(ri-.23),a);
        });
        ring(p,'plaster',ri-.12,next-.37,.17,0,Math.PI);
      }
    });
    // Historical non-public basement and the separate water conduit below it.
    var p=floorGroups[0];
    box(p,'stone',1.1,.2,9.5,0,-.65,-.4);
    box(p,'dark',.68,.48,9.4,0,-.92,-.4);
    box(p,'stone',.22,.65,9.4,-.52,-.82,-.4);box(p,'stone',.22,.65,9.4,.52,-.82,-.4);
    var libraryStacks=typeof window.createGalataStacks==='function'?window.createGalataStacks(T,p):null;
    // Raised historic south entry belongs to the wall, not a shifted ground datum.
    p=floorGroups[1];
    for(var step=0;step<9;step++) box(p,'stone',1.25,.18,.27,Math.sin(south)*(4.0+step*.22),.18*step,Math.cos(south)*(4.0+step*.22),south);
    // Balcony, gallery piers and retained rear half of the lead cone.
    p=floorGroups[10];
    put(p,'floor',new T.RingBufferGeometry(6.90,9.15,64),0,.03,0,0,-Math.PI/2);
    for(var i=0;i<48;i++) {
      var a=Math.PI/2+i*Math.PI/47;
      bar(p,'iron',point(8.95,a,.06),point(8.95,a,1.1),.035);
    }
    ring(p,'iron',8.95,1.13,.055,0,Math.PI);
    var eaves=45.60-definitions[10][3],apex=60.15-definitions[10][3];
    for(i=0;i<8;i++) {
      var a=Math.PI/2+i*Math.PI/7;
      box(p,'plaster',.34,eaves,.63,Math.sin(a)*7.4,eaves/2,Math.cos(a)*7.4,a);
      if(i%2===0) bar(p,'iron',point(7.35,a,eaves),[0,apex-.18,0],.075);
    }
    // Seven of the documented fourteen cihannuma arches remain in this half-section.
    for(i=0;i<7;i++) for(var j=0;j<12;j++) {
      var center=Math.PI/2+(i+.5)*Math.PI/7;
      var q0=-1+j/6,q1=-1+(j+1)/6;
      bar(p,'plaster',point(7.4,center+q0*Math.PI/14,eaves-1.55+1.4*Math.sqrt(1-q0*q0)),
        point(7.4,center+q1*Math.PI/14,eaves-1.55+1.4*Math.sqrt(1-q1*q1)),.17);
    }
    ring(p,'plaster',7.4,eaves-.12,.2,0,Math.PI);ring(p,'edge',8.02,eaves,.08,0,Math.PI);
    put(p,'lead',new T.CylinderBufferGeometry(.05,8.03,apex-eaves,48,1,true,Math.PI/2,Math.PI),0,(eaves+apex)/2,0);
    for(i=0;i<=24;i++) {
      var a=Math.PI/2+i*Math.PI/24;
      bar(p,'edge',point(8.05,a,eaves),point(.05,a,apex),.014);
    }
    for(i=1;i<14;i++) {
      var y=eaves+i*1.02,r=8.03-(y-eaves)*7.98/(apex-eaves);
      ring(p,'edge',r+.018,y,.014,0,Math.PI);
    }
    if(typeof window.addGalataInteriorExhibits==='function') window.addGalataInteriorExhibits({
      THREE:T,floors:Object.fromEntries(definitions.map(function(d,i){return [d[0],floorGroups[i]];})),
      put:put,box:box,cyl:cyl,bar:bar,ring:ring,materials:materials
    });
    // Merge each floor/material: detailed contents remain inexpensive to render.
    batches.forEach(function(b) {
      var total=0; b.parts.forEach(function(g){total+=g.attributes.position.count;});
      var positions=new Float32Array(total*3),normals=new Float32Array(total*3),uvs=new Float32Array(total*2),offset=0,uvOffset=0;
      b.parts.forEach(function(g){positions.set(g.attributes.position.array,offset);normals.set(g.attributes.normal.array,offset);if(g.attributes.uv) uvs.set(g.attributes.uv.array,uvOffset);uvOffset+=g.attributes.position.count*2;offset+=g.attributes.position.array.length;g.dispose();});
      var geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,3));geometry.setAttribute('uv',new T.BufferAttribute(uvs,2));geometry.computeBoundingSphere();
      var material=materials[b.key].clone(),mesh=new T.Mesh(geometry,material);mesh.name=b.parent.name+' · '+b.key;
      mesh.userData.castsShadow=b.key!=='glass';mesh.castShadow=mesh.userData.castsShadow;mesh.receiveShadow=true;material.userData.baseOpacity=material.opacity;b.parent.add(mesh);
    });
    // Source materials are templates only, cloned per floor for independent selection.
    Object.keys(materials).forEach(function(k){materials[k].dispose();});
    var selectedLibraryLevel=null;
    function selectLevel(id) {
      selectedLibraryLevel=id;
      var selected=levels.findIndex(function(level){return level.id===id;});
      if(libraryStacks)libraryStacks.setInside(id==='basement');
      floorGroups.forEach(function(floor,index) {
        floor.visible=selected<0 || index<=selected;
        floor.traverse(function(mesh) {
          if(!mesh.isMesh) return;
          var dim=selected>=0 && index<selected;
          mesh.castShadow=!dim && mesh.userData.castsShadow;
          mesh.material.transparent=dim || mesh.material.userData.baseOpacity<1;
          mesh.material.opacity=mesh.material.userData.baseOpacity*(dim?.09:1);
          mesh.material.depthWrite=!dim && mesh.material.userData.baseOpacity===1;
        });
      });
    }
    return {group:group,levels:levels,selectLevel:selectLevel,
      setLibraryBooks:function(books){
        var result=libraryStacks?libraryStacks.setLibraryBooks(books):{placed:0,total:books.length,overflow:books,capacity:0};
        selectLevel(selectedLibraryLevel);return result;
      },
      libraryCapacity:libraryStacks?libraryStacks.capacity:0};
  };
}());
