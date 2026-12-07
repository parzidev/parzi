/* Galata Tower's post-2020 museum fittings, drawn with original geometry.
 * Visual references: Commons May 2023 chain/model photographs; museum collection
 * photographs 7 Jan 2021; Best of Istanbul visit 4 July 2024. Room orientation,
 * dimensions and miniature geography are interpretive, not a measured survey.
 * No photographic assets, invented labels or temporary exhibition content.
 */
(function () {
  'use strict';
  window.addGalataInteriorExhibits = function (api) {
    var T = api.THREE, floors = api.floors, put = api.put, box = api.box;
    var cyl = api.cyl, bar = api.bar, ring = api.ring, m = api.materials;
    var pi = Math.PI, tau = 2 * pi;
    function material(key, color, roughness, metalness) {
      m[key] = new T.MeshStandardMaterial({color:color, roughness:roughness === undefined ? .8 : roughness,
        metalness:metalness || 0, side:T.DoubleSide});
    }
    material('exhibitIvory',0xd8d1bd); material('exhibitBlack',0x242523,.55,.2);
    material('exhibitOak',0xb08b55); material('exhibitRust',0x3b3026,.98);
    material('exhibitTerracotta',0xb56e43); material('exhibitClay',0xc29460);
    material('exhibitCity',0xd0cdc0); material('exhibitTerrain',0x777b5a);
    material('exhibitWater',0x38616b,.4); material('exhibitGreen',0x6d8170);
    material('exhibitTile',0xd8cbb0); material('exhibitGlaze',0x4c807c,.35);
    material('exhibitIronScale',0x24241f,.94,.15); material('exhibitOxide',0x44392d,.98);
    material('exhibitGlazeLight',0x9bada0,.28); material('exhibitRope',0xaaa083,.95);
    material('exhibitProjection',0x8eaa9a,.9);
    m.exhibitProjection.emissive = new T.Color(0x728c7c);
    m.exhibitProjection.emissiveIntensity = .22;
    m.exhibitClear = new T.MeshStandardMaterial({color:0xe5e9e4,transparent:true,opacity:.105,
      depthWrite:false,roughness:.08,metalness:0,side:T.DoubleSide});
    function group(parent,name,x,y,z,ry) {
      var g = new T.Group(); g.name=name; g.position.set(x||0,y||0,z||0); g.rotation.y=ry||0;
      parent.add(g); return g;
    }
    function describe(exhibit, id, floorId, title, description) {
      exhibit.userData.exhibit = { id, floorId, title, description };
    }
    function panel(p,w,h,x,y,z) {
      box(p,'exhibitBlack',w,h,.055,x,y,z);
      // The physical label is modeled; text is deliberately not fabricated.
    }
    function glassCase(p,x,z,w,d,h,angle) {
      var g=group(p,'Glass museum case',x,0,z,angle);
      box(g,'exhibitBlack',w,.32,d,0,.16,0);
      box(g,'exhibitIvory',w-.1,.07,d-.1,0,.355,0);
      for(var sx=-1;sx<=1;sx+=2) {
        box(g,'exhibitClear',.014,h,d,sx*w/2,.39+h/2,0);
        box(g,'exhibitClear',w,h,.014,0,.39+h/2,sx*d/2);
        for(var sz=-1;sz<=1;sz+=2) box(g,'exhibitBlack',.018,h,.018,sx*w/2,.39+h/2,sz*d/2);
      }
      box(g,'exhibitClear',w,.015,d,0,.39+h,0);
      panel(g,w-.1,.18,0,.18,d/2+.025);
      return g;
    }
    function lathe(p,key,points,x,y,z,segments) {
      put(p,key,new T.LatheBufferGeometry(points.map(function(v){return new T.Vector2(v[0],v[1]);}),segments||24),x,y,z);
    }
    function tube(p,key,points,r,closed,segments) {
      var curve=new T.CatmullRomCurve3(points.map(function(v){return new T.Vector3(v[0],v[1],v[2]);}),!!closed);
      put(p,key,new T.TubeBufferGeometry(curve,segments||24,r,6,!!closed));
    }
    // Vessels are different observed forms: globular handled storage jars,
    // long pointed amphora, open bowl and broken handles, not repeated vases.
    function pot(p,x,y,z,s,type) {
      var profiles={
        round:[[.06,0],[.21,.03],[.34,.17],[.39,.39],[.3,.59],[.16,.66],[.17,.69],[.16,.72],[.12,.72],[.12,.65],[.26,.58],[.34,.39],[.29,.18],[.16,.07],[0,.065]],
        amphora:[[.025,0],[.12,.12],[.24,.45],[.23,.72],[.14,.87],[.1,.95],[.115,1.04],[.105,1.075],[.075,1.075],[.068,.96],[.11,.87],[.19,.71],[.20,.45],[.08,.14],[0,.10]],
        bowl:[[.08,0],[.18,.015],[.32,.11],[.42,.28],[.42,.31],[.39,.31],[.29,.12],[.1,.035]],
        cup:[[.12,0],[.17,.03],[.19,.27],[.17,.31],[.145,.31],[.15,.07],[.11,.035]]
      };
      var radial=s<.4?12:24;
      lathe(p,'exhibitClay',profiles[type].map(function(v){return [v[0]*s,v[1]*s];}),x,y,z,radial);
      if(type==='round'||type==='amphora') {
        for(var side=-1;side<=1;side+=2) {
          var neck=type==='round'?.66:.99,shoulder=type==='round'?.53:.76;
          tube(p,'exhibitClay',[[x+side*.14*s,y+neck*s,z],
            [x+side*.27*s,y+(neck+.055)*s,z],[x+side*.32*s,y+(shoulder+.07)*s,z],
            [x+side*(type==='round'?.33:.21)*s,y+shoulder*s,z]],.026*s,false,s<.4?8:14);
        }
        // Fine potter's horizontal ribs visible on the storage jars.
        var ribCount=s<.4?6:12;
        for(var j=0;j<ribCount;j++) {
          var ribY=.19+j*.396/ribCount,profile=profiles[type],r=0;
          for(var k=1;k<profile.length;k++)if(profile[k][1]>=ribY) {
            var blend=(ribY-profile[k-1][1])/(profile[k][1]-profile[k-1][1]);
            r=profile[k-1][0]+(profile[k][0]-profile[k-1][0])*blend;break;
          }
          put(p,j%4?'exhibitClay':'exhibitTerracotta',new T.TorusBufferGeometry(r*s,.0035*s,3,radial),x,y+ribY*s,z,0,pi/2);
        }
      }
      var rim=type==='round'?[.147,.712]:type==='amphora'?[.092,1.066]:type==='bowl'?[.405,.30]:[.16,.302];
      put(p,'exhibitClay',new T.TorusBufferGeometry(rim[0]*s,.012*s,5,radial),x,y+rim[1]*s,z,0,pi/2);
      if(type==='bowl'||type==='cup') {
        put(p,'exhibitTerracotta',new T.TorusBufferGeometry((type==='bowl'?.115:.125)*s,.014*s,5,24),x,y+.015*s,z,0,pi/2);
      }
    }
    function plate(p,x,y,z,r,key) {
      put(p,key||'exhibitClay',new T.CylinderBufferGeometry(r,r*.94,.035,32),x,y,z,0,pi/2);
      put(p,'exhibitTerracotta',new T.TorusBufferGeometry(r*.94,.025,5,32),x,y,z+.025);
    }
    function tablet(p,x,z,angle) {
      var g=group(p,'Map interactive tablet',x,0,z,angle);
      box(g,'exhibitBlack',.44,.055,.48,0,.03,0);
      box(g,'exhibitBlack',.12,1.05,.13,0,.55,0);
      put(g,'exhibitBlack',new T.BoxBufferGeometry(.52,.36,.045),0,1.13,0,0,-.43);
      put(g,'screen',new T.BoxBufferGeometry(.45,.29,.008),0,1.14,.03,0,-.43);
    }
    // Ground: the historic-image projection sits above the paired lift doors.
    // Structure owns the lift enclosure and its door/control geometry.
    var p=floors.ground;
    if(p) {
      var lobby=group(p,'Lobby projection',0,0,-2.61);
      describe(lobby, 'giris-projeksiyonu', 'ground', 'Girişteki İstanbul projeksiyonu',
        'Asansörlerin üzerindeki video duvarı eski İstanbul’u gösterir. Asansör kabinlerindeki animasyon ise kenti 16. yüzyıldaki görünümüyle canlandırır.');
      box(lobby,'exhibitProjection',3.7,1.18,.025,0,3.04,0);
      // A restrained relief of the harbor image: sea, shore and tower silhouette.
      box(lobby,'exhibitWater',3.7,.34,.009,0,2.62,.025);
      for(var n=0;n<17;n++) {
        var h=.12+((n*7)%5)*.055;
        box(lobby,'exhibitIvory',.17,h,.012,-1.7+n*.21,2.83+h/2,.028);
      }
      cyl(lobby,'exhibitBlack',.10,.53,.48,3.02,.05);
      put(lobby,'exhibitBlack',new T.ConeBufferGeometry(.15,.22,16),.48,3.39,.05);
    }
    // Museum shop: warm timber counters, pale shelving, books and small objects.
    p=floors['1'];
    if(p) {
      var shop=group(p,'Museum shop fittings',-3.1,0,-.6,pi/2);
      for(var i=0;i<3;i++) {
        var x=(i-1)*1.48;
        box(shop,'exhibitIvory',1.35,2.42,.16,x,1.22,-.35);
        for(var j=0;j<4;j++) {
          var y=.48+j*.53;
          box(shop,'exhibitOak',1.35,.065,.48,x,y,-.1);
          for(n=0;n<5;n++) {
            var key=n%2?'paper':'exhibitOak';
            box(shop,key,.12,.29+(n%3)*.04,.20,x-.45+n*.22,y+.20,0);
          }
        }
      }
      box(p,'exhibitIvory',2.6,.86,.8,-.3,.43,1.5);
      box(p,'exhibitOak',2.68,.065,.86,-.3,.89,1.5);
      for(i=0;i<5;i++)box(p,'paper',.36,.045,.43,-1.1+i*.4,.95,1.5,.1);
      box(p,'exhibitIvory',1.25,.95,.7,2.25,.475,.2);
      box(p,'exhibitOak',1.35,.06,.77,2.25,.98,.2);
      box(p,'exhibitBlack',.36,.28,.04,2.25,1.2,.2);
    }
    // Second floor: large curved Hezarfen presentation, seen after 2024 reopening.
    p=floors['2'];
    if(p) {
      var screen=group(p,'Curved Hezarfen projection',1.45,0,.65);
      describe(screen, 'hezarfen', '2', 'Hezârfen uçuşu',
        'Kavisli ekrandaki animasyon, Hezârfen Ahmed Çelebi’nin Galata Kulesi’nden Üsküdar’a uçtuğunu anlatan rivayeti canlandırır.');
      var radius=2.8, start=-.65, arc=1.3;
      for(i=0;i<40;i++) {
        var a=start+arc*(i+.5)/40, x=Math.sin(a)*radius,z=-Math.cos(a)*radius;
        box(screen,'exhibitProjection',radius*arc/40+.009,2.25,.04,x,1.75,z,-a);
        // Continuous low green shoreline, rather than a fictitious caption.
        box(screen,'exhibitGreen',radius*arc/40+.01,.32+Math.sin(i*.6)*.08,.045,x,.78,z+.025,-a);
      }
      // The projected pale wing silhouette is a flat original drawing.
      var wings=new T.Shape(); wings.moveTo(-1.25,.04);wings.lineTo(-.20,.26);
      wings.lineTo(0,.17);wings.lineTo(.22,.26);wings.lineTo(1.25,.04);
      wings.lineTo(.42,-.03);wings.lineTo(.12,.02);wings.lineTo(0,-.23);
      wings.lineTo(-.13,.02);wings.lineTo(-.42,-.03);wings.closePath();
      put(screen,'paper',new T.ShapeBufferGeometry(wings),0,1.9,-2.77);
      for(i=0;i<14;i++)box(p,i%2?'exhibitBlack':'light',.18,.012,.1,.27+i*.18,.022,.3);
      put(p,'exhibitBlack',new T.TorusBufferGeometry(.28,.015,5,32),1.45,.025,.1,0,-pi/2);
    }
    // Third floor changes with temporary exhibitions: retain only neutral fittings.
    p=floors['3'];
    if(p) {
      for(i=-1;i<=1;i++)box(p,'exhibitIvory',1.5,2.1,.10,i*1.65,1.1,-3.05);
    }
    // Fourth floor: chain is on the floor, folded into a brick niche, not in glass.
    p=floors['4'];
    if(p) {
      var alcove=group(p,'Golden Horn chain display',3.1,0,.1,-pi/3);
      describe(alcove, 'halic-zinciri', '4', 'Haliç zinciri',
        'Haliç’in girişine gerilen zincir, 1453 kuşatmasında gemilerin geçişini engellemek için kullanıldı. Sergideki iri demir halkalar tuğla bir nişin içinde durur.');
      alcove.scale.setScalar(.85);
      box(alcove,'exhibitTerracotta',2.28,.045,1.8,0,.035,-.48);
      // The chain sits in a deep masonry recess, with a dark image at its back.
      box(alcove,'stone',.18,1.55,1.45,-1.15,.78,-.63);
      box(alcove,'stone',.18,1.55,1.45,1.15,.78,-.63);
      box(alcove,'stone',2.3,1.55,.12,0,.78,-1.35);
      box(alcove,'exhibitBlack',1.76,.83,.025,0,1.02,-1.27);
      box(alcove,'exhibitTerracotta',1.76,.36,.025,0,.43,-1.26);
      for(i=0;i<21;i++) {
        var a=pi*(i+.5)/21;
        put(alcove,'brick',new T.BoxBufferGeometry(.13,.29,1.45),
          Math.cos(a)*1.13,1.46+Math.sin(a)*.51,-.63,0,0,a-pi/2);
      }
      var chainPath=[[-1.8,1,-.3],[-1.85,.6,.05],[-1.75,.13,.55],[-1.3,.12,.96],[-.7,.12,1.1],[-.2,.12,.7],
        [-.55,.12,.25],[-.63,.11,-.36],[-.55,.1,-.94],[0,.1,-1.05],[.55,.1,-.85],[.58,.1,-.22],
        [.73,.12,.4],[1.22,.12,.67],[1.8,.13,.40],[1.9,.6,-.03],[1.85,1,-.35]];
      var chainCurve=new T.CatmullRomCurve3(chainPath.map(function(v){return new T.Vector3(v[0],v[1],v[2]);}));
      var linkCount=Math.ceil(chainCurve.getLength()/.43);
      for(var linkIndex=0;linkIndex<=linkCount;linkIndex++) {
        // Shared long axis and overlapping ends keep alternating links threaded.
        // A hand-forged section varies in width and thickness around its perimeter.
        var center=chainCurve.getPointAt(linkIndex/linkCount),tangent=chainCurve.getTangentAt(linkIndex/linkCount);
        center.y+=linkIndex%2?.15:.035;
        var orientation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),tangent);
        var outline=[];
        for(var segment=0;segment<24;segment++) {
          var a=segment/24*tau,wobble=1+.055*Math.sin(a*3+linkIndex*1.7)+.035*Math.cos(a*5-linkIndex);
          var v=new T.Vector3(.145*Math.cos(a)*wobble,0,.365*Math.sin(a)*wobble);
          v.applyAxisAngle(new T.Vector3(0,0,1),linkIndex%2?pi/2+.12:.06*Math.sin(linkIndex));
          v.applyQuaternion(orientation).add(center);outline.push(v.toArray());
        }
        tube(alcove,linkIndex%4?'exhibitIronScale':'exhibitRust',outline,.039+(linkIndex%3)*.004,true,48);
        // Raised corrosion scale follows the forging instead of a uniform tint.
        for(var patch=0;patch<3;patch++) {
          var start=(linkIndex*7+patch*8)%24,patchPoints=[];
          for(var step=0;step<4;step++)patchPoints.push(outline[(start+step)%24]);
          tube(alcove,patch===1?'exhibitOxide':'exhibitRust',patchPoints,.044+(linkIndex%3)*.004,false,6);
        }
      }
      // Nearby epigraphic stone slabs, mounted independently without invented text.
      var slabs=group(p,'Carved stone inscriptions',-3.15,0,-2.65,.55);
      describe(slabs, 'tas-kitabeler', '4', 'Taş kitabeler',
        'Zincirin yakınında sergilenen bu taş levhalarda oyma yazılar ve kabartmalar yer alır.');
      [0,1].forEach(function(k) {
        var xx=k*1.1;
        box(slabs,'stone',.88,1.02,.18,xx,1.15,0);
        box(slabs,'exhibitBlack',.055,1.1,.08,xx,.56,-.04);
        for(var q=0;q<3;q++)box(slabs,'edge',.6,.018,.012,xx,1.38-q*.16,.098);
      });
      // Five handled amphorae on the black cross-frame seen in a deep window niche.
      var amphorae=group(p,'Suspended amphora niche',3.7,0,-2.8,-.6);
      describe(amphorae, 'amforalar', '4', 'Amforalar',
        'Amforalar zeytinyağı ve şarap gibi ürünleri saklamak ve taşımak için kullanılan kulplu pişmiş toprak kaplardır.');
      amphorae.scale.setScalar(.61);
      box(amphorae,'exhibitBlack',1.75,.055,.65,0,.08,0);
      bar(amphorae,'exhibitBlack',[0,.08,0],[0,2.7,0],.025);
      bar(amphorae,'exhibitBlack',[-.67,.7,0],[.67,.7,0],.023);
      bar(amphorae,'exhibitBlack',[-.67,1.9,0],[.67,1.9,0],.023);
      pot(amphorae,-.64,1.7,0,.9,'round');pot(amphorae,.64,1.7,0,.9,'round');
      pot(amphorae,0,1.23,.03,1.05,'amphora');
      pot(amphorae,-.65,.58,0,.9,'round');pot(amphorae,.65,.58,0,.9,'round');
    }
    // Fifth floor: five distinct glazed vitrines, including actual tile/ceramic forms.
    p=floors['5'];
    if(p) {
      var positions=[[-3.7,-2.25,.65],[-2,-3.65,.35],[1.5,-.5,-.22],[2,-3.65,-.35],[3.7,-2.25,-.65]];
      positions.forEach(function(v,index) {
        var c=glassCase(p,v[0],v[1],1.5,.78,1.95,v[2]);
        box(c,'exhibitBlack',1.39,1.75,.05,0,1.34,-.31);
        if(index===0) {
          describe(c, 'seramik-kaplar', '5', 'Seramik kaplar',
            'Bu vitrinde farklı biçimlerde sürahiler, kaseler ve küçük kaplar yer alır. Beşinci katın vitrinleri İstanbul’un farklı dönemlerinden gündelik eşyaları gösterir.');
          pot(c,-.34,.4,.02,.85,'round');pot(c,.34,.4,.02,.9,'amphora');
          box(c,'exhibitClear',1.35,.012,.62,0,1.42,0);
          pot(c,-.3,1.43,0,.72,'cup');pot(c,.31,1.43,0,.72,'bowl');
        } else if(index===1) {
          plate(c,.22,1.6,-.17,.49);
          plate(c,-.43,1.38,-.13,.23);
          // Broken semicircular amphora handle and open curved sherd.
          put(c,'exhibitTerracotta',new T.TorusBufferGeometry(.21,.065,6,16,pi*1.3),-.35,.57,.1,0,.25,.25);
          put(c,'exhibitTerracotta',new T.CylinderBufferGeometry(.16,.10,.43,12,1,true,0,pi*1.45),.2,.63,.05,0,.8);
        } else if(index===2) {
          describe(c, 'ciniler', '5', 'Sırlı çiniler',
            'Bu vitrindeki çini parçaları pişmiş topraktan yapılır. Yüzeydeki renkli sır, desenleri belirginleştirir ve seramiğe parlaklık verir.');
          for(var tx=-1;tx<=1;tx+=2)for(var ty=0;ty<2;ty++) {
            var xx=tx*.285, yy=1.32+ty*.56;
            box(c,'exhibitTile',.54,.54,.045,xx,yy,-.22);
            put(c,'exhibitGlaze',new T.TorusBufferGeometry(.19,.028,5,20,pi*1.35),xx,yy,-.19,0,0,(tx+ty)*.8);
            put(c,'light',new T.TorusBufferGeometry(.13,.018,4,20,pi*1.25),xx,yy,-.18,0,0,ty*pi);
            // Small raised leaves and incised-looking borders retain the observed
            // glazed fragments' relief without assigning an invented exact motif.
            for(var petal=0;petal<6;petal++) {
              var pa=petal*tau/6+(tx+ty)*.3;
              var leaf=new T.SphereBufferGeometry(.035,8,4);leaf.scale(.65,1.7,.28);
              put(c,petal%2?'exhibitGlazeLight':'exhibitGlaze',leaf,
                xx+Math.sin(pa)*.10,yy+Math.cos(pa)*.10,-.176,0,0,-pa);
            }
            for(var edgeSide=-1;edgeSide<=1;edgeSide+=2) {
              box(c,'exhibitGlaze',.46,.008,.008,xx,yy+edgeSide*.235,-.192);
              box(c,'exhibitGlaze',.008,.46,.008,xx+edgeSide*.235,yy,-.192);
            }
          }
        } else if(index===3) {
          for(var q=0;q<3;q++)plate(c,-.44+q*.44,1.65,-.17,.2,q%2?'exhibitGlaze':'exhibitTile');
          box(c,'exhibitClear',1.35,.012,.6,0,1.12,0);
          for(q=0;q<4;q++)pot(c,-.48+q*.32,1.13,0,.5,'cup');
          pot(c,0,.4,.08,.9,'bowl');
        } else {
          box(c,'exhibitIvory',.9,.12,.4,0,.47,0);
          // Corroded iron and small coins, laid flat on low museum mounts.
          bar(c,'exhibitRust',[-.44,.60,0],[.4,.60,0],.025);
          put(c,'exhibitRust',new T.TorusBufferGeometry(.13,.035,6,20),-.4,.61,0,0,pi/2);
          for(q=0;q<9;q++)cyl(c,'bronze',.045,.012,-.48+(q%3)*.43,.63,Math.floor(q/3)*.16-.13);
        }
      });
    }
    // Sixth floor: wooden single-masted cargo vessel, with no invented crew/flags.
    p=floors['6'];
    if(p) {
      var ship=group(p,'Sailing cargo vessel model',-.7,0,-.25,-.17);
      describe(ship, 'yelkenli-tekne', '6', 'Yelkenli yük teknesi',
        'Maket, 9. yüzyılda kıyı taşımacılığında kullanılan küçük bir yük teknesini gösterir. Üçgen yelkeni ve gövdesindeki pişmiş toprak yük kapları görülebilir.');
      // As-built lateen-rig model visible in IHA's 25 May 2024 photographs:
      // open rounded hull, terracotta cargo, diagonal yard and triangular sail.
      cyl(ship,'exhibitBlack',2.47,.17,0,.12,0);
      cyl(ship,'exhibitIvory',2.40,.035,0,.225,0);
      var hullVertices=[], hullIndices=[], along=30, across=14;
      function hullPoint(u,v,offset) {
        var beam=.56*Math.sqrt(Math.max(0,1-u*u));
        return [u*2.12,.49+.26*u*u+.47*(1-Math.sin(v)),(beam+offset)*Math.cos(v)];
      }
      for(i=0;i<=along;i++)for(j=0;j<=across;j++) {
        var hp=hullPoint(i/along*2-1,j/across*pi,0);
        hullVertices.push(hp[0],hp[1],hp[2]);
      }
      for(i=0;i<along;i++)for(j=0;j<across;j++) {
        var v0=i*(across+1)+j,v1=v0+across+1;
        hullIndices.push(v0,v1,v0+1,v1,v1+1,v0+1);
      }
      var hullGeometry=new T.BufferGeometry();
      hullGeometry.setAttribute('position',new T.Float32BufferAttribute(hullVertices,3));
      hullGeometry.setIndex(hullIndices);hullGeometry.computeVertexNormals();
      put(ship,'exhibitOak',hullGeometry);
      // Dark transverse frames and thin horizontal strakes follow the hull.
      for(i=1;i<15;i++) {
        var u=i/15*2-1;
        for(j=0;j<10;j++)bar(ship,'wood',hullPoint(u,j*pi/10,.009),hullPoint(u,(j+1)*pi/10,.009),.018);
      }
      for(j=0;j<=5;j++)for(i=0;i<along;i++) {
        bar(ship,'wood',hullPoint(i/along*2-1,j*pi/5,.005),hullPoint((i+1)/along*2-1,j*pi/5,.005),.009);
      }
      for(var gunwaleSide=0;gunwaleSide<=1;gunwaleSide++)for(i=0;i<along;i++) {
        bar(ship,'wood',hullPoint(i/along*2-1,gunwaleSide*pi,.002),hullPoint((i+1)/along*2-1,gunwaleSide*pi,.002),.026);
      }
      for(i=1;i<15;i++) {
        var frameU=i/15*2-1;
        for(j=0;j<10;j++)bar(ship,'wood',hullPoint(frameU,j*pi/10,-.026),hullPoint(frameU,(j+1)*pi/10,-.026),.013);
        for(var sideIndex=0;sideIndex<2;sideIndex++) {
          var nail=hullPoint(frameU,sideIndex*pi,.024);
          put(ship,'exhibitIronScale',new T.SphereBufferGeometry(.014,6,4),nail[0],nail[1]-.035,nail[2]);
        }
      }
      // Open cargo well: narrow ceiling boards, mast step and end thwarts.
      for(j=-2;j<=2;j++)box(ship,'exhibitOak',2.7,.027,.07,0,.58,j*.08);
      box(ship,'wood',.33,.13,.29,.5,.62,0);
      for(i=-1;i<=1;i+=2)box(ship,'exhibitOak',.22,.055,.66,i*1.35,.86,0);
      for(i=0;i<18;i++) {
        var xx=-1.35+(i%6)*.48,zz=(Math.floor(i/6)-1)*.22;
        // Terracotta cargo remains below the open rail, as in the model photo.
        pot(ship,xx,.63,zz,.27,'amphora');
        if(i%3===0)bar(ship,'exhibitRope',[xx-.06,.89,zz],[xx+.06,.89,zz],.006);
      }
      bar(ship,'wood',[.50,.60,0],[.82,3.25,0],.039);
      bar(ship,'wood',[-1.2,3.92,0],[1.78,1.51,0],.025);
      var sail=new T.Shape();sail.moveTo(-1.17,3.85);sail.lineTo(-1.64,1.85);
      sail.quadraticCurveTo(0,1.58,1.71,1.55);sail.closePath();
      put(ship,'paper',new T.ShapeBufferGeometry(sail),0,0,.028);
      for(i=0;i<8;i++) {
        var t=(i+1)/9;
        bar(ship,'edge',[-1.17+2.88*t,3.85-2.30*t,.04],[-1.64+3.35*t,1.85-.30*t,.04],.004);
      }
      [[-1.90,1.13,.35],[1.94,1.13,.30],[-1.9,1.13,-.35]].forEach(function(v){
        bar(ship,'edge',[.82,3.25,0],v,.008);
      });
      bar(ship,'edge',[-1.2,3.92,0],[-1.9,1.15,.1],.008);
      // Lashings, pierced wooden blocks and sheets are visible on the museum model.
      for(i=0;i<5;i++) {
        put(ship,'exhibitRope',new T.TorusBufferGeometry(.048,.006,4,12),.52+i*.004,.78+i*.022,0,0,pi/2);
        put(ship,'exhibitRope',new T.TorusBufferGeometry(.043,.005,4,12),.80,3.08+i*.017,0,0,pi/2);
      }
      [[-1.32,1.55,.21],[-1.05,1.83,.17],[1.32,1.58,-.13]].forEach(function(block) {
        put(ship,'wood',new T.TorusBufferGeometry(.036,.014,5,12),block[0],block[1],block[2]);
        bar(ship,'exhibitRope',[block[0],block[1],block[2]],[-1.88,1.06,block[2]],.005);
      });
      tube(ship,'exhibitRope',[[1.71,1.55,.045],[1.40,1.25,.16],[.83,.98,.36],[.62,.93,.41]],.007,false,20);
      for(i=0;i<3;i++) {
        var coil=new T.TorusBufferGeometry(.07+i*.013,.005,4,18);coil.scale(1.3,1,1);
        put(ship,'exhibitRope',coil,-1.35,.903+i*.006,.08,0,pi/2);
      }
      // Steering oar alongside the stern, with a broad wooden blade and tiller.
      bar(ship,'wood',[1.93,.55,.19],[1.82,1.19,.25],.022);
      put(ship,'exhibitOak',new T.BoxBufferGeometry(.18,.39,.035),2.0,.50,.19,0,0,-.18);
      bar(ship,'wood',[1.82,1.19,.25],[1.35,1.17,.25],.018);
      panel(ship,1.45,.25,0,.43,.98);
      // Museum wall cases and interactive stations share the room with the vessel.
      var case6=glassCase(p,-3.65,-3.0,1.8,.7,1.7,.55);
      pot(case6,-.4,.4,0,.8,'amphora');pot(case6,.38,.4,0,.8,'round');
      var game=group(p,'Find Istanbul station',3.25,0,-2.7,-.45);
      describe(game, 'bul-istanbul', '6', 'Bul İstanbul',
        'Müzenin altıncı katındaki bu oyun, çocukların İstanbul’u keşfetmesi için hazırlanmış bir sergi istasyonudur.');
      box(game,'exhibitBlack',1.6,.75,.65,0,.38,0);
      put(game,'exhibitBlack',new T.BoxBufferGeometry(1.55,.85,.07),0,1.0,-.05,0,-.36);
      put(game,'screen',new T.BoxBufferGeometry(1.43,.73,.012),0,1.02,0,0,-.36);
    }
    // Seventh floor: a round city model, high glass drum, six tablet stations.
    p=floors['7'];
    if(p) {
      var model=group(p,'Circular Istanbul relief model',0,0,0);
      describe(model, 'istanbul-maketi', '7', 'İstanbul maketi',
        '1:2500 ölçekli makette Haliç, Boğaz ve kentin önemli tarihî yapıları yer alır. Müzedeki altı tablet bu yapılar hakkında bilgi verir.');
      var radius=2.65;
      cyl(model,'exhibitBlack',radius,.63,0,.34,0);
      cyl(model,'exhibitTerrain',radius-.045,.08,0,.695,0);
      // Split waterways: main Bosphorus and the narrower Golden Horn branch.
      function river(polygon) {
        var s=new T.Shape();polygon.forEach(function(v,index){if(index)s.lineTo(v[0],v[1]);else s.moveTo(v[0],v[1]);});s.closePath();
        put(model,'exhibitWater',new T.ShapeBufferGeometry(s),0,.744,0,0,-pi/2);
      }
      river([[-2.49,.75],[-1.85,.72],[-1.05,.65],[-.25,.58],[.30,.36],[.52,-.15],[.65,-.95],[.82,-1.65],[1,-2.39],[1.3,-2.23],[1.08,-1.55],[.96,-.75],[.83,-.08],[.63,.57],[.12,.95],[-.8,1.05],[-1.85,1.13],[-2.35,1.10]]);
      river([[.7,.47],[1.12,.86],[1.55,1.18],[1.92,1.50],[2.16,1.42],[1.7,.98],[1.35,.61],[.85,.20]]);
      function isWater(x,z) {
        // Same simplified shorelines used to suppress buildings in the waterways.
        var zz=-z;
        if(x<.45&&zz>.62&&zz<1.08)return true;
        if(zz<.7&&Math.abs(x-(.72-.13*zz))<.22)return true;
        return x>.65&&zz>.35&&Math.abs(zz-(.75*x-.02))<.14;
      }
      // Small irregular blocks follow differently oriented districts and open spaces.
      function variation(a,b) {
        var n=Math.sin(a*127.1+b*311.7)*43758.5453; return n-Math.floor(n);
      }
      for(i=-29;i<=29;i++)for(j=-29;j<=29;j++) {
        var districtAngle=(i<0 ? -.32 : .27)+.14*Math.sin(j*.18);
        var localX=i*.086+(variation(i,j)-.5)*.035;
        var localZ=j*.086+(variation(j,i+17)-.5)*.035;
        x=localX*Math.cos(districtAngle)-localZ*Math.sin(districtAngle);
        var z=localX*Math.sin(districtAngle)+localZ*Math.cos(districtAngle);
        if(x*x+z*z>6.65||isWater(x,z)||variation(i+31,j-13)<.12)continue;
        var height=.025+variation(j+7,i)*.052;
        box(model,'exhibitCity',.035+variation(i,j+9)*.035,height,
          .035+variation(j,i-5)*.032,x,.75+height/2,z,districtAngle+(variation(i+3,j)-.5)*.22);
      }
      // Elevated landmark miniatures on pale rectangular pads, visible in photos.
      var landmarks=[[-1.25,-.65],[-.65,-1.5],[-1.7,.1],[1.5,-.3],[1.6,1.55],[-.15,1.7]];
      landmarks.forEach(function(v,index) {
        var xx=v[0],zz=v[1];
        box(model,'paper',.48,.055,.34,xx,.81,zz,.12);
        box(model,'exhibitCity',.3,.12,.2,xx,.89,zz,.12);
        if(index%2===0) {
          put(model,'exhibitCity',new T.SphereBufferGeometry(.095,12,6,0,tau,0,pi/2),xx,.97,zz);
          for(var s=-1;s<=1;s+=2)cyl(model,'exhibitCity',.019,.26,xx+s*.16,.98,zz);
        } else {
          cyl(model,'exhibitCity',.07,.24,xx,.98,zz);
          put(model,'exhibitRust',new T.ConeBufferGeometry(.085,.12,12),xx,1.15,zz);
        }
      });
      // Two small bridges cross the water, with no invented orientation labels.
      [[-.7,.86],[.82,-.8]].forEach(function(v,index){
        box(model,'paper',index?.48:.055,.023,index?.055:.49,v[0],.81,-v[1]);
      });
      put(model,'exhibitClear',new T.CylinderBufferGeometry(radius,radius,.67,96,1,true),0,1.08,0);
      cyl(model,'exhibitClear',radius,.012,0,1.42,0);
      ring(model,'iron',radius,1.42,.012);
      for(i=0;i<6;i++) {
        var angle=i*tau/6+.2;
        tablet(p,Math.sin(angle)*3.02,Math.cos(angle)*3.02,angle);
      }
      // Five window-mounted binoculars, not generic freestanding telescopes.
      for(i=0;i<5;i++) {
        var windowIndex=[0,1,3,5,6][i];
        var angle=pi-(pi/2+(windowIndex+.5)*pi/7);
        var optic=group(p,'Window binoculars',Math.sin(angle)*5.9,0,-Math.cos(angle)*5.9,-angle);
        if(i===3) describe(optic, 'seyir-durbunu', '7', 'Seyir dürbünü',
          'Yedinci kattaki beş sabit dürbün, kemerli pencerelerden İstanbul’un farklı yönlerini yakından görmeyi sağlar.');
        box(optic,'exhibitBlack',.48,.045,.31,0,.95,.10);
        cyl(optic,'exhibitBlack',.055,.41,0,1.16,.1);
        bar(optic,'exhibitIvory',[-.18,1.42,.22],[-.18,1.50,-.24],.09);
        bar(optic,'exhibitIvory',[.18,1.42,.22],[.18,1.50,-.24],.09);
        box(optic,'exhibitIvory',.34,.11,.14,0,1.45,.05);
        for(var ss=-1;ss<=1;ss+=2) {
          put(optic,'exhibitBlack',new T.CylinderBufferGeometry(.07,.07,.04,16),ss*.18,1.42,.24,0,pi/2);
        }
      }
      // Plain curved oak benches around the model, as in the 2023 photographs.
      [-1.5,0,1.5].forEach(function(a) {
        var bench=group(p,'Curved timber bench',Math.sin(a)*4.35,0,-Math.cos(a)*4.35,a);
        for(var q=0;q<8;q++) {
          var xx=(q-3.5)*.22;
          box(bench,'exhibitOak',.23,.075,.43,xx,.47,.08+xx*xx*.15,-xx*.28);
        }
        for(var side=-1;side<=1;side+=2)box(bench,'exhibitOak',.07,.46,.4,side*.64,.23,.14);
      });
    }
  };
}());
