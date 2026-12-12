/* Galata Tower architectural study. Three.js r124; no external assets. */
(function () {
  'use strict';
  window.createGalataModel = function (onTextureLoad) {
    var T = window.THREE;
    if (!T) throw new Error('Three.js is required');
    var group = new T.Group();
    group.name = 'Galata Tower';
    var common = new T.Group(), roof = new T.Group(), terrace = new T.Group();
    common.name = 'Stone tower and Ottoman galleries';
    roof.name = 'Conical roof'; terrace.name = '1875–1964 observation stages';
    group.add(common, roof, terrace);
    // Contacts share their construction coordinates with the visible architecture.
    var perches = [], occluders = [], readingWindows = [];
    function perch(parent, kind, x, y, z) {
      perches.push({id: kind + '-' + perches.length, kind: kind,
        position: new T.Vector3(x, y, z), parent: parent});
    }
    function radialPerch(parent, kind, r, y, a) {
      perch(parent, kind, Math.sin(a) * r, y, Math.cos(a) * r);
    }
    function perchRing(parent, kind, r, y, count) {
      for (var i = 0; i < count; i++) radialPerch(parent, kind, r, y, i * Math.PI * 2 / count);
    }
    // Separate low-poly solids are used only for contact visibility, never rendered.
    function occlude(parent, geometry, y) {
      var mesh = new T.Mesh(geometry, new T.MeshBasicMaterial());
      mesh.position.y = y || 0;
      occluders.push({parent: parent, mesh: mesh});
    }
    var seed = 1348;
    function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var surfaces = window.createGalataSurfaces(T);
    var mats = {
      stone: surfaces.stone,
      brick: surfaces.brick || new T.MeshStandardMaterial({color:0x916752,roughness:.97}),
      marble: surfaces.marble || new T.MeshStandardMaterial({color:0xd8d5c8,roughness:.82}),
      trim: surfaces.trim || new T.MeshStandardMaterial({color: 0xc2b49b, roughness: .92}),
      pale: surfaces.pale || new T.MeshStandardMaterial({color: 0xd7c9ac, roughness: .93}),
      shadow: new T.MeshStandardMaterial({color: 0x282c2a, roughness: .95}),
      glass: new T.MeshStandardMaterial({color: 0x343d3b, metalness: .12, roughness: .36}),
      wood: new T.MeshStandardMaterial({color: 0x504a3e, roughness: .92}),
      metal: new T.MeshStandardMaterial({color: 0x484d46, roughness: .68, metalness: .5}),
      lead: surfaces.lead,
      patina: new T.MeshStandardMaterial({color: 0xc4a457, metalness: .76, roughness: .35})
    };
    // Independent glazing lets the south gallery reveal its interior without changing other rooms.
    mats.galleryGlass = mats.shadow.clone();
    mats.galleryGlass.emissiveIntensity = 0;
    mats.galleryPane = mats.shadow.clone();
    mats.wornStone = mats.trim.clone();
    mats.wornStone.color.multiplyScalar(1.07);
    mats.wornStone.roughness = .73;
    // Hours beyond 24 belong to the following morning.
    const roomLights = [
      { on: 17, off: 22.5, color: 0xffbc78, strength: 1.12 },
      { on: 17.75, off: 24, color: 0xffa95e, strength: 1.30 },
      { on: 18.5, off: 25.75, color: 0xffc990, strength: .96 },
      { on: 19, off: 23.25, color: 0xf5aa69, strength: 1.05 },
      { on: 17.25, off: 31.25, color: 0xffad68, strength: 1.25 }
    ];
    const lamps = [];
    const lampCanvas = document.createElement('canvas');
    lampCanvas.width = 64;
    lampCanvas.height = 128;
    const lampContext = lampCanvas.getContext('2d');
    const glow = lampContext.createRadialGradient(24, 87, 3, 24, 87, 94);
    glow.addColorStop(0, '#f6f6f6');
    glow.addColorStop(.48, '#bababa');
    glow.addColorStop(1, '#777777');
    lampContext.fillStyle = glow;
    lampContext.fillRect(0, 0, lampCanvas.width, lampCanvas.height);
    const lampTexture = new T.CanvasTexture(lampCanvas);

    function paneMaterial(base, overnight, room) {
      const index = overnight ? roomLights.length - 1 : Math.floor(random() * (roomLights.length + 3));
      const schedule = roomLights[index];
      if (!schedule) return base;
      const key = base + '-room-' + index + (room === undefined ? '' : '-' + room);
      if (!mats[key]) {
        const material = mats[base].clone();
        material.emissive.setHex(schedule.color).convertSRGBToLinear();
        material.emissiveMap = lampTexture;
        material.emissiveIntensity = 0;
        mats[key] = material;
        lamps.push({ material, schedule, room, intensity: 0, faded: false, fadeStart: null });
      }
      return key;
    }

    function setWindowLights(hour) {
      const eveningHour = hour < 12 ? hour + 24 : hour;
      for (const lamp of lamps) {
        const { material, schedule } = lamp;
        const fadeIn = T.MathUtils.smoothstep(eveningHour, schedule.on, schedule.on + .75);
        const fadeOut = T.MathUtils.smoothstep(eveningHour, schedule.off - .75, schedule.off);
        lamp.intensity = schedule.strength * fadeIn * (1 - fadeOut);
        // A room stays dark for this lighting cycle, independently of other panes.
        if (!lamp.intensity) { lamp.faded = false; lamp.fadeStart = null; material.userData.crowFading = false; }
        material.emissiveIntensity = lamp.faded ? 0 : lamp.intensity;
      }
    }
    function fadeWindow(id, now) {
      const lamp = lamps.find(room => room.contact && room.contact.id === id);
      if (!lamp || lamp.faded || lamp.fadeStart !== null || lamp.material.emissiveIntensity <= .01) return false;
      lamp.fadeStart = now;
      lamp.material.userData.crowFading = true;
      return true;
    }
    function updateWindowFades(now) {
      let active = false;
      for (const lamp of lamps) {
        if (lamp.fadeStart === null) continue;
        const progress = T.MathUtils.clamp((now - lamp.fadeStart) / 1000, 0, 1);
        lamp.material.emissiveIntensity = lamp.intensity * (1 - T.MathUtils.smoothstep(progress, 0, 1));
        if (progress === 1) { lamp.faded = true; lamp.fadeStart = null; }
        else active = true;
      }
      return active;
    }
    // Merge by material and period: ornaments cost no individual draw calls.
    var batches = [];
    function put(parent, key, geometry, x, y, z, ry, rx) {
      var bucket;
      for (var i = 0; i < batches.length; i++) if (batches[i].parent === parent && batches[i].key === key) bucket = batches[i];
      if (!bucket) { bucket = {parent: parent, key: key, geometries: []}; batches.push(bucket); }
      var g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      var matrix = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, 0)), new T.Vector3(1, 1, 1));
      g.applyMatrix4(matrix); bucket.geometries.push(g); geometry.dispose();
    }
    function cylinder(parent, key, rTop, rBottom, y, h, segments) {
      var geometry = new T.CylinderBufferGeometry(rTop, rBottom, h, segments || 96);
      if (segments === 8) geometry.rotateY(Math.PI / 8);
      if (key === 'stone') {
        for (var vi = 0; vi < geometry.attributes.uv.count; vi++) geometry.attributes.uv.setY(vi, (y + h / 2 + geometry.attributes.position.getY(vi)) / 32.6);
      }
      put(parent, key, geometry, 0, y + h / 2, 0);
      var solid = new T.CylinderBufferGeometry(rTop, rBottom, h, segments === 8 ? 8 : 48);
      if (segments === 8) solid.rotateY(Math.PI / 8);
      occlude(parent, solid, y + h / 2);
    }
    function band(parent, key, r, y, h, rTop, segments) { cylinder(parent, key, rTop || r, r, y, h, segments); }
    function box(parent, key, w, h, d, r, y, a) {
      put(parent, key, new T.BoxBufferGeometry(w, h, d), Math.sin(a) * r, y, Math.cos(a) * r, a);
    }
    function localBox(parent, key, w, h, d, x, y, r, a) {
      put(parent, key, new T.BoxBufferGeometry(w, h, d), Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x, a);
    }
    function curve(parent, key, points, radius, r, y, a, closed) {
      var path = new T.CatmullRomCurve3(points.map(function (p) { return new T.Vector3(p[0], p[1], p[2] || 0); }), !!closed);
      put(parent, key, new T.TubeBufferGeometry(path, Math.max(8, points.length * 3), radius, 4, !!closed), Math.sin(a) * r, y, Math.cos(a) * r, a);
    }
    function archRise(width, pointed) { return width * (pointed ? Math.sqrt(3) / 2 : .5); }
    function archTop(x, width, height, pointed) {
      const radius = pointed ? width : width / 2;
      const distance = pointed ? Math.abs(x) + width / 2 : x;
      return height - archRise(width, pointed) + Math.sqrt(Math.max(0, radius * radius - distance * distance));
    }
    // Sample concentric wall faces around every real opening; include the deep reveals.
    function wallBelt(parent, key, radius, bottom, top, row) {
      occlude(parent, new T.CylinderBufferGeometry(radius, radius, top - bottom, 64), (bottom + top) / 2);
      var positions = [], uvs = [], inner = radius - (row.depth || .72);
      const soffitPositions = [], soffitUvs = [];
      var openings = row.apertures && row.apertures.slice().sort(function(a,b){return a.angle-b.angle;});
      var n = openings ? openings.length : row.n;
      function point(x, y, rr, angle) { var theta = angle + x / radius; return [Math.sin(theta) * rr, y, Math.cos(theta) * rr]; }
      function quad(a, b, c, d, coords, reverse, brickSoffit) {
        const vertices = brickSoffit ? soffitPositions : positions;
        const texture = brickSoffit ? soffitUvs : uvs;
        var verts = reverse ? [a,c,b,a,d,c] : [a,b,c,a,c,d];
        var tex = reverse ? [0,2,1,0,3,2] : [0,1,2,0,2,3];
        verts.forEach(function(v,j){vertices.push(v[0],v[1],v[2]);var q=coords[tex[j]];texture.push(q[0],q[1]);});
      }
      for (var cell = 0; cell < n; cell++) {
        var opening = openings ? openings[cell] : row;
        var angle = openings ? opening.angle : (row.off || 0) + cell * Math.PI * 2 / n;
        var left = openings ? ((cell ? openings[cell-1].angle : openings[n-1].angle-Math.PI*2)-angle)*radius/2 : -Math.PI*radius/n;
        var right = openings ? ((cell<n-1 ? openings[cell+1].angle : openings[0].angle+Math.PI*2)-angle)*radius/2 : Math.PI*radius/n;
        var grid = [left, -opening.w/2, opening.w/2, right];
        if (opening.pointed) for (var sample = 1; sample < 12; sample++) grid.push(opening.w * (sample / 12 - .5));
        var steps = Math.ceil((right-left) / .22);
        for(var si=1;si<steps;si++) grid.push(left + si * (right-left) / steps);
        grid.sort(function(a,b){return a-b;});
        function face(x0,x1,y0,y1,y2,y3, rr, reverse) {
          quad(point(x0,y0,rr,angle),point(x1,y1,rr,angle),point(x1,y2,rr,angle),point(x0,y3,rr,angle),
            [[angle/(Math.PI*2)+x0/(Math.PI*2*radius),y0/32.6],[angle/(Math.PI*2)+x1/(Math.PI*2*radius),y1/32.6],[angle/(Math.PI*2)+x1/(Math.PI*2*radius),y2/32.6],[angle/(Math.PI*2)+x0/(Math.PI*2*radius),y3/32.6]],reverse);
        }
        function openingTop(x) { return opening.y + (opening.rect ? opening.h : archTop(x, opening.w, opening.h, opening.pointed)); }
        for(var gi=0;gi<grid.length-1;gi++) {
          var x0=grid[gi],x1=grid[gi+1];if(x1-x0<.00001)continue;
          var cut=Math.abs((x0+x1)/2)<opening.w/2, t0=openingTop(x0),t1=openingTop(x1);
          [radius,inner].forEach(function(rr){
            if(cut){face(x0,x1,bottom,bottom,opening.y,opening.y,rr,rr===inner);face(x0,x1,t0,t1,top,top,rr,rr===inner);}
            else face(x0,x1,bottom,bottom,top,top,rr,rr===inner);
          });
          if(cut){
            var uv=[[0,0],[1,0],[1,1],[0,1]];
            const soffitUv = row.brickSoffit ? [[x0*.35,0],[x1*.35,0],[x1*.35,1],[x0*.35,1]] : uv;
            quad(point(x0,t0,radius,angle),point(x1,t1,radius,angle),point(x1,t1,inner,angle),point(x0,t0,inner,angle),soffitUv,true,row.brickSoffit);
            quad(point(x0,opening.y,inner,angle),point(x1,opening.y,inner,angle),point(x1,opening.y,radius,angle),point(x0,opening.y,radius,angle),uv,true);
          }
        }
        [-opening.w/2,opening.w/2].forEach(function(xx){
          quad(point(xx,opening.y,radius,angle),point(xx,opening.y,inner,angle),point(xx,openingTop(xx),inner,angle),point(xx,openingTop(xx),radius,angle),[[0,0],[1,0],[1,1],[0,1]],xx>0);
        });
      }
      function finishWall(vertices, texture, material) {
        var geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('uv', new T.Float32BufferAttribute(texture, 2));
        geometry.computeVertexNormals();
        put(parent, material, geometry);
      }
      finishWall(positions, uvs, key);
      if (soffitPositions.length) finishWall(soffitPositions, soffitUvs, 'brick');
    }
    function archShape(w, h, pointed) {
      var s = new T.Shape(), r = w / 2;
      s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - archRise(w, pointed));
      if (pointed) {
        for (let i = 1; i <= 20; i++) {
          const x = r - w * i / 20;
          s.lineTo(x, archTop(x, w, h, true));
        }
      } else s.absarc(0, h - r, r, 0, Math.PI, false);
      s.closePath(); return s;
    }
    function archedWindow(parent, r, y, a, w, h, surround, pane, depth, rim, pointed, kind) {
      depth = depth || 0; rim = rim || 'trim';
      if (kind) readingWindows.push({parent:parent,pane:mats[pane],angle:a,radius:r-depth,bottom:y,width:w,height:h,kind:kind});
      var shape = archShape(w, h, pointed);
      const opening = new T.ShapeBufferGeometry(shape, 12);
      const { position, uv } = opening.attributes;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, position.getX(i) / w + .5, position.getY(i) / h);
      }
      put(parent, pane, opening, Math.sin(a) * (r-depth), y, Math.cos(a) * (r-depth), a);
      // Thin stone voussoirs and side jambs frame the deeply dark embrasure.
      var t = surround || .18, jamb = h - archRise(w, pointed), arcY = y + jamb;
      // Tangential placement preserves the actual opening rather than a raised plaque.
      function localBox(key, width, height, depth, xx, yy, zz) {
        put(parent, key, new T.BoxBufferGeometry(width, height, depth), Math.sin(a) * (r + zz) + Math.cos(a) * xx, yy, Math.cos(a) * (r + zz) - Math.sin(a) * xx, a);
      }
      localBox(rim, t, jamb, .25, -w / 2 - t / 2, y + jamb / 2, .04);
      localBox(rim, t, jamb, .25, w / 2 + t / 2, y + jamb / 2, .04);
      if (pointed) {
        const outerWidth = w + 2 * t;
        const outerHeight = jamb + archRise(outerWidth, true);
        for (let segment = 0; segment < 12; segment++) {
          const a0 = (segment + .035) / 12 - .5, a1 = (segment + .965) / 12 - .5;
          const ring = new T.Shape();
          ring.moveTo(a0 * w, archTop(a0 * w, w, h, true));
          ring.lineTo(a1 * w, archTop(a1 * w, w, h, true));
          ring.lineTo(a1 * outerWidth, archTop(a1 * outerWidth, outerWidth, outerHeight, true));
          ring.lineTo(a0 * outerWidth, archTop(a0 * outerWidth, outerWidth, outerHeight, true));
          ring.closePath();
          put(parent, rim, new T.ExtrudeBufferGeometry(ring, { depth: .16, bevelEnabled: false }),
            Math.sin(a) * (r + .02), y, Math.cos(a) * (r + .02), a);
        }
      } else
      for (var k = 0; k < 9; k++) {
        var a0 = k * Math.PI / 9 + .012, a1 = (k + 1) * Math.PI / 9 - .012;
        var ring = new T.Shape();
        ring.moveTo(Math.cos(a0) * w / 2, Math.sin(a0) * w / 2);
        ring.absarc(0, 0, w / 2, a0, a1, false);
        ring.lineTo(Math.cos(a1) * (w / 2 + t), Math.sin(a1) * (w / 2 + t));
        ring.absarc(0, 0, w / 2 + t, a1, a0, true); ring.closePath();
        put(parent, rim, new T.ExtrudeBufferGeometry(ring, {depth: .16, bevelEnabled: false, curveSegments: 3}), Math.sin(a) * (r + .02), arcY, Math.cos(a) * (r + .02), a);
      }
      localBox(rim, w + t * 3, .13, .42, 0, y - .04, .06);
      radialPerch(parent, 'sill', r + .15, y + .025, a);
      localBox('wood', .065, h - .12, .07, 0, y + h / 2, .025-depth);
      localBox('wood', w, .06, .07, 0, y + h * .53, .03-depth);
    }
    function railing(parent, r, y, count, h, octagonal) {
      var sides = octagonal ? 8 : 96;
      if (octagonal) {
        for (var face = 0; face < 8; face++) radialPerch(parent, 'railing', r * Math.cos(Math.PI / 8), y + h + .0325, face * Math.PI / 4);
      } else perchRing(parent, 'railing', r, y + h + .043, 28);
      // Thin horizontal rails are open toroidal / polygonal loops.
      [0, h * .48, h].forEach(function (dy) {
        if (octagonal) {
          for (var j = 0; j < 8; j++) box(parent, 'metal', 2 * r * Math.sin(Math.PI / 8), .065, .065, r * Math.cos(Math.PI / 8), y + dy, j * Math.PI / 4);
        } else put(parent, 'metal', new T.TorusBufferGeometry(r, .043, 5, sides), 0, y + dy, 0, 0, Math.PI / 2);
      });
      for (var i = 0; i < count; i++) {
        var a = i * Math.PI * 2 / count;
        var postRadius = octagonal ? r * Math.cos(Math.PI / 8) / Math.cos(((a + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8) : r;
        box(parent, 'metal', .055, h, .055, postRadius, y + h / 2, a);
      }
    }
    // Exterior reference: H. S. Sağlam, YILLIK 2 (2020), p.72, fig.10:
    // https://dergipark.org.tr/tr/download/article-file/1461392#page=20
    // Individual lower apertures are read from the unrolled KB/B/GB/G/GD/D/KD/K
    // elevation, not generated as a repeated ring. Raster readings are approximate:
    // x=844 is south (+Z), x=1181 north; increasing x turns towards east (-X).
    // Slit sizes/heights below are visual transcriptions, not measured survey data.
    function surveyedSlit(x, y, w, h) {
      return {angle:(844-x)*Math.PI/337, y:y, w:w || .20, h:h || .72, rect:true};
    }
    var shaftRows = [
      {bottom:0,top:4.8,depth:3.75,apertures:[
        {angle:0,y:1.68,w:2.32,h:3,rect:true},
        surveyedSlit(661,2.0),surveyedSlit(1006,2.0),surveyedSlit(1184,2.0),surveyedSlit(920,3.52,.18,.68)]},
      {bottom:4.8,top:8.5,depth:3.75,apertures:[
        surveyedSlit(661,5.65),surveyedSlit(1001,5.65),surveyedSlit(1180,5.65),surveyedSlit(835,6.85,.18,.55)]},
      {bottom:8.5,top:13.21,depth:3.75,apertures:[
        surveyedSlit(619,9.6),surveyedSlit(774,9.45),surveyedSlit(1097,9.45),
        {angle:(844-724)*Math.PI/337,y:9.4,w:.72,h:1.08},
        {angle:(844-839)*Math.PI/337,y:9.35,w:.78,h:1.12}]},
      {bottom:13.21,top:17.17,depth:3.75,apertures:[
        surveyedSlit(545,14.45),surveyedSlit(748,14.45),surveyedSlit(828,14.45),surveyedSlit(1050,14.45),surveyedSlit(909,16.55,.18,.58)]},
      {bottom:17.17,top:20.5,depth:3.75,apertures:[
        surveyedSlit(546,18.4),surveyedSlit(597,19.1,.28,.6),surveyedSlit(731,18.4),
        surveyedSlit(877,18.4),surveyedSlit(933,19.1,.28,.6),surveyedSlit(964,18.4),surveyedSlit(1074,18.4)]},
      {bottom:20.5,top:24,depth:1.85,apertures:[
        surveyedSlit(545,21.65,.30,1.05),surveyedSlit(653,21.65,.30,1.05),surveyedSlit(745,21.65,.30,1.05),
        surveyedSlit(850,21.65,.30,1.05),surveyedSlit(938,21.65,.30,1.05),surveyedSlit(1051,21.65,.30,1.05),surveyedSlit(1145,21.65,.30,1.05),surveyedSlit(791,20.7,.18,.6)]},
      // Two arched levels visible in Commons DD97 (2024-09-28): seven larger
      // openings, then fourteen smaller ones. Eyice (1969), cited in Demirhan's
      // restoration case study, describes fourteen windows on the sixth floor:
      // https://www.politesi.polimi.it/retrieve/a81cb05d-3aeb-616b-e053-1605fe0a889a/2019_4_DEMIRHAN_03.pdf
      // Heights and compass registration here are photograph-based approximations.
      {bottom:24,top:27.6,y:25.15,n:7,w:1.05,h:2.05,off:.07,depth:1.2},
      {bottom:27.6,top:32.6,y:28.88,n:14,w:.66,h:1.25,off:.07,depth:1.2,pointed:true}
    ];
    shaftRows.forEach(function(row,index){
      wallBelt(common,'stone',8.25,row.bottom,row.top,row);
      if(row.apertures) row.apertures.forEach(function(opening){
        if(index===0 && opening.angle===0)return; // Separate marble entrance below.
        if(opening.rect){
          box(common,'shadow',opening.w,opening.h,.025,8.25-row.depth,opening.y+opening.h/2,opening.angle);
        }else archedWindow(common,8.27,opening.y,opening.angle,opening.w,opening.h,.10,'shadow',row.depth,'brick');
      });
      else for(var i=0;i<row.n;i++)archedWindow(common,8.27,row.y,row.off+i*Math.PI*2/row.n,row.w,row.h,.12,paneMaterial('shadow',i===1),1.15,'brick',row.pointed);
    });
    // The restoration ministry records conserved swift nests, not their positions.
    // Do not scatter invented black recesses over the surveyed lower masonry.
    // Both brick chain-courses predate the simplistic Genoese/Ottoman division:
    // Sağlam pp.72–74. DD97 (2024) shows narrow courses separated by mortar.
    mats.brickCourse = mats.brick.clone();
    mats.brickCourse.color.setHex(0xc1b5aa);
    [13.21,17.17,31.48].forEach(function(y){
      for (let course = 0; course < 3; course++) band(common,'brickCourse',8.264,y+.058*course,.039);
    });
    band(common,'stone',8.4,0,.18,8.28);
    // Elevated marble Empire portal, with modeled relief around the photographed text.
    put(common,'trim',new T.BoxBufferGeometry(3.8,1.52,1.72),0,.76,9.03);
    put(common,'marble',new T.BoxBufferGeometry(4.02,.16,1.88),0,1.60,9.05);
    [-1,1].forEach(function(side){
      for(var step=0;step<10;step++){
        var height=1.68-step*.168;
        put(common,'trim',new T.BoxBufferGeometry(.32,height,1.72),side*(2.06+step*.30),height/2,9.03);
        put(common,'marble',new T.BoxBufferGeometry(.34,.06,1.80),side*(2.06+step*.30),height-.03,9.05);
        perch(common, 'step', side*(2.06+step*.30), height, 9.45);
      }
    });
    perch(common, 'step', 0, 1.68, 9.45);
    radialPerch(common, 'ledge', 8.65, 5.26, 0);
    perchRing(common, 'ledge', 8.34, .18, 28);
    box(common,'shadow',2.32,3.0,.06,7.59,3.18,0);
    box(common,'wood',2.16,2.92,.09,7.65,3.14,0);
    for(var side=-1;side<=1;side+=2){
      localBox(common,'marble',.46,3.06,.56,side*1.39,3.18,8.35,0);
      localBox(common,'marble',.67,.25,.68,side*1.39,1.8,8.38,0);
      localBox(common,'marble',.68,.22,.68,side*1.39,4.58,8.38,0);
      for(var flute=0;flute<5;flute++)localBox(common,'trim',.024,2.48,.025,side*1.39-.14+flute*.07,3.19,8.638,0);
      for(var panel=0;panel<3;panel++)localBox(common,'wood',.87,.72,.06,side*.54,2.18+panel*.89,7.72,0);
      localBox(common,'metal',.05,.28,.10,side*.11,3.10,7.78,0);
    }
    box(common,'marble',3.55,.43,.62,8.38,4.89,0);
    box(common,'marble',3.8,.16,.83,8.4,5.18,0);
    box(common,'marble',3.54,1.33,.30,8.39,5.99,0);
    // Four by four raised inscription cartouche borders and an uncarved oval crest.
    for(var col=0;col<4;col++)for(var row=0;row<4;row++){
      var cart=new T.Shape();var cx=-1.29+col*.86,cy=5.56+row*.26;
      cart.moveTo(-.34,-.095);cart.lineTo(.34,-.095);cart.quadraticCurveTo(.42,0,.34,.095);cart.lineTo(-.34,.095);cart.quadraticCurveTo(-.42,0,-.34,-.095);
      put(common,'trim',new T.ExtrudeBufferGeometry(cart,{depth:.018,bevelEnabled:false,curveSegments:3}),cx,cy,8.552);
      var inset=new T.Shape();inset.moveTo(-.32,-.071);inset.lineTo(.32,-.071);inset.quadraticCurveTo(.38,0,.32,.071);inset.lineTo(-.32,.071);inset.quadraticCurveTo(-.38,0,-.32,-.071);
      put(common,'marble',new T.ShapeBufferGeometry(inset,3),cx,cy,8.576);
    }
    if (typeof onTextureLoad === 'function') {
      // Elmacenderesi, 2021, CC BY-SA 4.0. See images/galata-portal-inscription.license.txt.
      const inscription = new T.MeshStandardMaterial({ roughness: .91, visible: false });
      mats.inscription = inscription;
      put(common, 'inscription', new T.PlaneBufferGeometry(3.23, 1.12), 0, 5.955, 8.598);
      new T.TextureLoader().load('images/galata-portal-inscription.webp', texture => {
        texture.encoding = T.sRGBEncoding;
        texture.anisotropy = 4;
        inscription.map = texture;
        inscription.visible = true;
        inscription.needsUpdate = true;
        onTextureLoad();
      });
    }
    var crest=new T.Shape();crest.moveTo(-1.85,0);crest.bezierCurveTo(-1.4,.12,-1.15,.4,-.94,.54);crest.bezierCurveTo(-.55,.84,-.55,.97,0,1.05);crest.bezierCurveTo(.55,.97,.55,.84,.94,.54);crest.bezierCurveTo(1.15,.4,1.4,.12,1.85,0);crest.closePath();
    put(common,'marble',new T.ExtrudeBufferGeometry(crest,{depth:.14,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.035,bevelThickness:.035}),0,6.66,8.42);
    var oval=new T.SphereBufferGeometry(1,24,12);oval.scale(.40,.29,.055);put(common,'marble',oval,0,7.02,8.65);
    for(var fan=0;fan<9;fan++){
      var fa=-1.1+fan*.275;
      curve(common,'marble',[[0,0],[Math.sin(fa)*.19,.17],[Math.sin(fa)*.30,.29]],.025,8.65,7.39,0,false);
    }
    for(var rosette=0;rosette<3;rosette++){
      var xx=-1.39+rosette*1.39;
      for(var petal=0;petal<8;petal++){
        var pa=petal*Math.PI/4,pg=new T.SphereBufferGeometry(1,6,4);pg.scale(.045,.10,.027);pg.rotateZ(-pa);
        put(common,'marble',pg,xx+Math.sin(pa)*.10,4.89+Math.cos(pa)*.10,8.708);
      }
    }
    // Draped lintel swags, paired star flowers, and curled outer edges of the relief.
    [-1,1].forEach(function(side){
      for(var fold=0;fold<3;fold++)curve(common,'trim',[[side*.27,.13],[side*.42,-.05-fold*.025],[side*.69,-.14-fold*.025],[side*.95,-.03],[side*1.12,.13]],.020,8.72,4.91,0,false);
      for(var petal=0;petal<6;petal++){
        var pa=petal*Math.PI/3,pg=new T.SphereBufferGeometry(1,6,4);pg.scale(.035,.075,.018);pg.rotateZ(-pa);
        put(common,'trim',pg,side*.66+Math.sin(pa)*.07,6.94+Math.cos(pa)*.07,8.63);
      }
      curve(common,'marble',[[side*1.78,0],[side*1.91,.05],[side*1.96,.18],[side*1.87,.23],[side*1.80,.16]],.035,8.61,6.68,0,false);
      // Compact glazed entrance lanterns suspended from dark brackets.
      localBox(common,'metal',.26,.055,.24,side*1.95,4.05,8.48,0);
      localBox(common,'glass',.20,.34,.20,side*1.95,3.82,8.55,0);
      localBox(common,'metal',.28,.06,.28,side*1.95,3.63,8.55,0);
      for(var bar=-1;bar<=1;bar+=2)localBox(common,'metal',.025,.37,.025,side*1.95+bar*.105,3.83,8.665,0);
      var cap=new T.ConeBufferGeometry(.22,.16,8);put(common,'metal',cap,side*1.95,4.08,8.55);
    });
    [-1,1].forEach(function(side){
      curve(common,'marble',[[side*1.73,0],[side*1.58,.1],[side*1.1,.32],[side*.73,.77],[side*.39,.88]],.043,8.61,6.68,0,false);
      // Slender stair handrails follow the raised approach without hiding the marble.
      curve(common,'metal',[[side*.15,2.66,9.85],[side*1.88,2.66,9.85],[side*4.89,1.0,9.85]],.036,0,0,0,false);
      for(var post=0;post<5;post++){
        var px=side*(1.88+post*.75),py=1.68-post*.375;
        put(common,'metal',new T.BoxBufferGeometry(.045,.98,.045),px,py+.49,9.85);
      }
    });
    // 1953 commemoration plaque on the documented south, ground-floor zone.
    // The exact lettering and surveyed offset are unavailable; keep its face unlettered.
    var plaqueAngle=.64;
    box(common,'trim',1.14,.86,.13,8.29,2.65,plaqueAngle);
    box(common,'marble',.99,.72,.08,8.38,2.65,plaqueAngle);
    [-1,1].forEach(function(side){[-1,1].forEach(function(level){
      localBox(common,'metal',.028,.028,.025,side*.43,2.65+level*.28,8.43,plaqueAngle);
    });});
    // Fourteen real cihannüma openings, deep brick arch soffits and stone piers.
    band(common,'trim',8.37,31.60,.22,8.60);
    band(common,'pale',8.60,31.82,.25,8.83);
    band(common,'trim',8.64,32.07,.20);
    band(common,'pale',8.64,32.27,.33,8.22);
    perchRing(common, 'ledge', 8.79, 32.07, 28);
    // A shallow, irregular polished patch follows the favorite south-facing ledge.
    perches[perches.length - 28].favorite = true;
    var wear = new T.Shape();
    wear.moveTo(-.19,8.69);wear.lineTo(-.13,8.80);wear.lineTo(.06,8.82);
    wear.lineTo(.18,8.78);wear.lineTo(.16,8.69);wear.lineTo(.04,8.65);wear.lineTo(-.11,8.66);wear.closePath();
    var wearGeometry = new T.ShapeBufferGeometry(wear);
    wearGeometry.rotateX(-Math.PI/2);
    // Shape coordinates become +Z after the half turn below; its normal faces upwards.
    wearGeometry.rotateY(Math.PI);
    put(common,'wornStone',wearGeometry,0,32.073,0);
    var galleryRow={n:14,w:2.35,h:5.3,y:33.45,depth:.82,brickSoffit:true};
    wallBelt(common,'pale',8.22,32.6,39.45,galleryRow);
    for(var p=0;p<14;p++){
      var angle=p*Math.PI*2/14,between=angle+Math.PI/14;
      // Keep a few tall gallery windows illuminated on every side until morning.
      var galleryPane = paneMaterial('galleryGlass', p % 3 === 0, p % 3 === 0 ? p : undefined);
      archedWindow(common,8.235,33.45,angle,2.35,5.3,.18,galleryPane,.74,'trim',false,'gallery');
      if (p % 3 === 0) {
        const lamp = lamps.find(room => room.material === mats[galleryPane]);
        lamp.contact = perches[perches.length - 1];
        lamp.contact.windowMaterial = lamp.material;
      }
      // Recessed timber glazing below the circular opening in the brick vault.
      [-1,1].forEach(function(side){
        var reveal=new T.BufferGeometry();
        var outerX=side*1.17,innerX=side*.88;
        var points=[outerX,33.48,8.20,innerX,33.48,7.51,innerX,37.50,7.51,
          outerX,33.48,8.20,innerX,37.50,7.51,outerX,37.50,8.20];
        if(side>0){for(var tri=0;tri<points.length;tri+=9){
          for(var component=0;component<3;component++){var swap=points[tri+3+component];points[tri+3+component]=points[tri+6+component];points[tri+6+component]=swap;}
        }}
        reveal.setAttribute('position',new T.Float32BufferAttribute(points,3));
        reveal.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,3,0,0,1,3,0,3],2));
        reveal.computeVertexNormals();put(common,'brick',reveal,0,0,0,angle);
        localBox(common,'wood',.09,3.52,.14,side*.88,35.24,7.56,angle);
      });
      var oculusY=37.72;
      put(common,'shadow',new T.CircleBufferGeometry(.43,24),Math.sin(angle)*7.53,oculusY,Math.cos(angle)*7.53,angle);
      put(common,'trim',new T.TorusBufferGeometry(.46,.055,6,24),Math.sin(angle)*7.55,oculusY,Math.cos(angle)*7.55,angle);
      localBox(common,'wood',2.18,.10,.12,0,36.89,7.55,angle);
      localBox(common,'wood',.075,3.40,.12,0,35.17,7.55,angle);
      // Brick soffit ribs show the depth of each broad arch.
      for(var rib=0;rib<3;rib++){
        var vault=new T.TorusBufferGeometry(1.10,.045,4,20,Math.PI);
        put(common,'brick',vault,Math.sin(angle)*(7.62+rib*.19),37.55,Math.cos(angle)*(7.62+rib*.19),angle);
      }
      box(common,'pale',.62,4.01,.20,8.24,35.46,between);
      box(common,'trim',.87,.16,.32,8.26,37.46,between);
      box(common,'pale',.81,.20,.28,8.26,33.52,between);
      // Moulded spring lines and a pale keystone separate masonry from brick arches.
      box(common,'trim',.21,.39,.23,8.27,38.77,angle);
      for(var mull=-1;mull<=1;mull+=2)localBox(common,'wood',.055,4.05,.09,mull*.64,35.53,7.55,angle);
      localBox(common,'wood',2.27,.10,.11,0,37.13,7.55,angle);
    }
    // Shaped balcony cornice and individual carved stone brackets beneath it.
    band(common,'pale',8.24,39.45,.18,8.48);
    band(common,'trim',8.48,39.63,.16,8.77);
    band(common,'pale',8.77,39.79,.15,8.96);
    band(common,'trim',8.96,39.94,.18);
    for(var bracket=0;bracket<84;bracket++){
      var ba=bracket*Math.PI*2/84;
      var corbel=new T.Shape();corbel.moveTo(-.15,-.20);corbel.lineTo(.08,-.20);corbel.bezierCurveTo(.12,-.04,.33,-.04,.43,.13);corbel.lineTo(.43,.22);corbel.lineTo(-.15,.22);corbel.closePath();
      var cg=new T.ExtrudeBufferGeometry(corbel,{depth:.43,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.018,bevelThickness:.018,curveSegments:7});
      // Positive profile X must project outwards (+local Z), with the wide head supporting the cornice.
      cg.translate(0,0,-.215);cg.rotateY(-Math.PI/2);
      put(common,'trim',cg,Math.sin(ba)*8.37,39.40,Math.cos(ba)*8.37,ba);
      box(common,'pale',.48,.10,.65,8.55,39.65,ba);
      box(common,'trim',.40,.07,.28,8.30,39.17,ba);
    }
    perchRing(common, 'ledge', 8.93, 40.12, 28);
    // Shared circular, pale upper room and open dark iron balcony.
    var upper={n:14,w:1.07,h:2,y:41.38,off:Math.PI/14,depth:.55};
    wallBelt(common,'pale',7.18,40.12,45.04,upper);
    railing(common,8.67,40.20,35,1.13,false);
    for(var u=0;u<14;u++)archedWindow(common,7.195,41.38,(u+.5)*Math.PI*2/14,1.07,2,.16,paneMaterial('galleryPane'),.46);
    for(var ornament=0;ornament<35;ornament++){
      var oa=ornament*Math.PI*2/35;
      // Paired forged S scrolls sit between the uprights, with small collars at their joints.
      [-1,1].forEach(function(side){
        curve(common,'metal',[[side*.04,.01],[side*.19,.04],[side*.30,.15],[side*.28,.23],
          [side*.15,.25],[side*.11,.20],[side*.19,.16],[side*.31,.20],[side*.37,.32],
          [side*.30,.43],[side*.13,.46],[side*.07,.41]],.019,8.67,40.29,oa,false);
        localBox(common,'metal',.095,.075,.085,side*.385,40.74,8.67,oa);
      });
      box(common,'metal',.035,.44,.045,8.67,40.50,oa);
      box(common,'metal',.095,.07,.095,8.67,40.30,oa);
      box(common,'metal',.095,.07,.095,8.67,41.31,oa);
    }
    for(var pilaster=0;pilaster<14;pilaster++){
      var pa=pilaster*Math.PI*2/14;
      box(common,'pale',.34,3.00,.18,7.22,43.10,pa);
      box(common,'trim',.57,.13,.30,7.25,44.56,pa);
      box(common,'pale',.70,.12,.36,7.25,44.69,pa);
      box(common,'trim',.47,.14,.25,7.23,41.61,pa);
    }
    band(common,'trim',7.20,44.72,.15,7.45);
    band(common,'wood',7.45,44.87,.19,7.87);
    band(common,'lead',8.11,45.06,.17,8.25);
    band(common,'lead',8.25,45.23,.37,7.95);
    for(var dentil=0;dentil<84;dentil++)box(common,'wood',.12,.18,.22,7.66,44.91,dentil*Math.PI*2/84);
    perchRing(common, 'eave', 8.25, 45.23, 32);
    // Modern lead-clad cone: standing seams, slight projecting eave, metal finial.
    cylinder(roof, 'lead', .10, 8.03, 45.6, 14.55, 128);
    // Very fine raised radial seams catch grazing light without thick cartoon ribs.
    for (var seam = 0; seam < 80; seam++) {
      var sa = seam * Math.PI * 2 / 80;
      var start = new T.Vector3(Math.sin(sa) * 8.04, 45.63, Math.cos(sa) * 8.04);
      var end = new T.Vector3(Math.sin(sa) * .12, 60.12, Math.cos(sa) * .12);
      var v = end.clone().sub(start), mid = start.clone().add(end).multiplyScalar(.5);
      var geo = new T.CylinderBufferGeometry(.014, .025, v.length(), 4);
      geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())));
      put(roof, 'lead', geo, mid.x, mid.y, mid.z);
    }
    // Four small gabled dormers, matching the narrow rectangular fronts in the 2026 photo.
    // Their exact compass registration is not established by that single photograph.
    for(var dormer=0;dormer<4;dormer++){
      var da=dormer*Math.PI/2,front=5.12,dy=51.65;
      var shell=new T.Shape();shell.moveTo(-.57,0);shell.lineTo(.57,0);shell.lineTo(.57,1.62);shell.lineTo(0,1.95);shell.lineTo(-.57,1.62);shell.closePath();
      var hole=new T.Path();hole.moveTo(-.36,.14);hole.lineTo(-.36,1.54);hole.lineTo(.36,1.54);hole.lineTo(.36,.14);hole.closePath();shell.holes.push(hole);
      put(roof,'lead',new T.ExtrudeBufferGeometry(shell,{depth:.18,bevelEnabled:false}),Math.sin(da)*front,dy,Math.cos(da)*front,da);
      box(roof,paneMaterial('glass'),.72,1.40,.025,front+.025,dy+.84,da);
      [-1,1].forEach(function(side){
        localBox(roof,'metal',.055,1.48,.07,side*.39,dy+.84,front+.05,da);
        localBox(roof,'lead',.08,1.62,1.65,side*.53,dy+.81,front-.74,da);
        var slope=new T.BoxBufferGeometry(.70,.08,1.90);slope.rotateZ(-side*.52);
        put(roof,'lead',slope,Math.sin(da)*(front-.86)+Math.cos(da)*side*.29,dy+1.82,Math.cos(da)*(front-.86)-Math.sin(da)*side*.29,da);
      });
      localBox(roof,'metal',.84,.07,.09,0,dy+.12,front+.06,da);
      localBox(roof,'metal',.84,.055,.07,0,dy+1.57,front+.06,da);
      // Folded lead apron, projecting sill drip and narrow ridge cap above each dormer.
      localBox(roof,'lead',1.36,.055,.42,0,dy+.035,front+.05,da);
      localBox(roof,'metal',1.23,.055,.08,0,dy+.09,front+.25,da);
      localBox(roof,'lead',.095,.10,1.94,0,dy+2.01,front-.85,da);
      localBox(roof,'metal',.045,1.35,.055,0,dy+.84,front+.058,da);
      [-1,1].forEach(function(side){
        var verge=new T.BoxBufferGeometry(.68,.055,.075);verge.rotateZ(-side*.52);
        put(roof,'metal',verge,Math.sin(da)*(front+.20)+Math.cos(da)*side*.29,dy+1.82,Math.cos(da)*(front+.20)-Math.sin(da)*side*.29,da);
      });
      radialPerch(roof,'eave',front-.86,dy+2.03,da);
    }
    for(var roofCourse=1;roofCourse<14;roofCourse++){
      var ry=45.6+roofCourse*1.02,rr=8.03-(ry-45.6)*7.93/14.55;
      put(roof,'lead',new T.TorusBufferGeometry(rr+.012,.009,4,96),0,ry,0,0,Math.PI/2);
    }
    // Modern alem silhouette from the 2026 Commons close photograph:
    // File:Galata_Tower_01.jpg (photo proportions, not a measured restoration drawing).
    // Round lower bulb, elongated inverted pear, then a thin turned stem.
    // Profile height is scaled to the published overall height of 62.59 m.
    var finialProfile=[[.08,0],[.09,.10],[.18,.16],[.25,.29],[.27,.40],[.24,.52],[.13,.64],[.075,.72],
      [.075,.81],[.20,.98],[.17,1.25],[.13,1.59],[.075,1.68],[.07,1.82],[.12,1.89],[.11,1.98],
      [.065,2.05],[.055,2.32],[.08,2.37],[.055,2.41],[.045,2.83],[.085,2.91],[.04,3.01],[0,3.11]];
    put(roof,'patina',new T.LatheBufferGeometry(finialProfile.map(function(p){return new T.Vector2(p[0],p[1]*.8);}),24),0,60.10,0);
    // Slender lightning conductors flank the gold stem and remain below its tip.
    [-1,1].forEach(function(side){
      put(roof,'metal',new T.CylinderBufferGeometry(.012,.014,1.07,6),side*.14,62.04,0);
      put(roof,'metal',new T.BoxBufferGeometry(.30,.025,.025),0,61.75,0);
    });
    // The claws grip the rounded crown with the thin stem between them.
    perch(roof, 'finial', 0, 60.10 + 2.05 * .8, 0);
    var roofFinial = perches[perches.length - 1];
    // 1875 storm replacement: two narrower octagonal glazed observation stages.
    function observationStage(r, y, height) {
      var faceRadius = r * Math.cos(Math.PI / 8), faceWidth = 2 * r * Math.sin(Math.PI / 8);
      cylinder(terrace, 'wood', r, r, y, .22, 8);
      const glassRadius = (r - .12) * Math.cos(Math.PI / 8);
      const glassWidth = 2 * (r - .12) * Math.sin(Math.PI / 8);
      for (var face = 0; face < 8; face++) {
        var fa = face * Math.PI / 4;
        put(terrace, paneMaterial('glass', face % 3 === 1), new T.PlaneBufferGeometry(glassWidth, height - .4),
          Math.sin(fa) * glassRadius, y + height / 2 + .02, Math.cos(fa) * glassRadius, fa);
        box(terrace, 'wood', faceWidth, .43, .16, faceRadius, y + .38, fa);
        box(terrace, 'trim', faceWidth-.18, .025, .025, faceRadius+.087, y+.53, fa);
        for(var lowerPanel=-1;lowerPanel<=1;lowerPanel+=2){
          localBox(terrace,'wood',faceWidth*.40,.26,.035,lowerPanel*faceWidth*.24,y+.38,faceRadius+.10,fa);
          curve(terrace,'wood',[[lowerPanel*faceWidth*.43,-.33],[lowerPanel*faceWidth*.30,-.12],[lowerPanel*faceWidth*.22,0]],.035,faceRadius,y+height-.22,fa,false);
        }
        box(terrace,'wood',faceWidth+.14,.085,.44,faceRadius,y+height-.07,fa);
        box(terrace, 'wood', faceWidth, .19, .19, faceRadius, y + height - .22, fa);
        for (var mullion = -1; mullion <= 1; mullion++) {
          var xx = mullion * faceWidth * .43;
          put(terrace, 'wood', new T.BoxBufferGeometry(.115, height - .38, .19), Math.sin(fa) * faceRadius + Math.cos(fa) * xx, y + height / 2, Math.cos(fa) * faceRadius - Math.sin(fa) * xx, fa);
        }
        box(terrace, 'wood', faceWidth, .07, .2, faceRadius, y + height * .65, fa);
      }
      cylinder(terrace, 'wood', r + .42, r + .29, y + height - .12, .22, 8);
      cylinder(terrace, 'lead', r + .36, r + .45, y + height + .1, .15, 8);
      for (var edge = 0; edge < 8; edge++) radialPerch(terrace, 'terrace', (r + .32) * Math.cos(Math.PI / 8), y + height + .25, edge * Math.PI / 4);
    }
    observationStage(3.85, 45.6, 3.02);
    observationStage(2.48, 48.87, 2.53);
    cylinder(terrace, 'lead', 2.9, 2.9, 51.4, .25, 8);
    for (var deck = 0; deck < 8; deck++) radialPerch(terrace, 'terrace', 2.8 * Math.cos(Math.PI / 8), 51.65, deck * Math.PI / 4);
    railing(terrace, 2.65, 51.65, 16, .75, true);
    cylinder(terrace, 'wood', .085, .12, 51.65, 5.7, 10);
    cylinder(terrace, 'metal', .023, .045, 57.35, .6, 8);
    perch(terrace, 'finial', 0, 57.40, 0);
    [51.67,52.1,54.7].forEach(function(y){cylinder(terrace,'metal',.125,.125,y,.09,10);});
    for(var brace=0;brace<4;brace++)curve(terrace,'metal',[[0,0],[Math.sin(brace*Math.PI/2)*1.1,-1.6,Math.cos(brace*Math.PI/2)*1.1]],.018,0,53.35,0,false);
    // Consolidate non-indexed attributes. No BufferGeometryUtils or runtime extension required.
    batches.forEach(function (batch) {
      var count = 0;
      batch.geometries.forEach(function (g) { count += g.attributes.position.count; });
      var pos = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), offset = 0;
      batch.geometries.forEach(function (g) {
        pos.set(g.attributes.position.array, offset * 3);
        normal.set(g.attributes.normal.array, offset * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, offset * 2);
        offset += g.attributes.position.count; g.dispose();
      });
      var merged = new T.BufferGeometry();
      merged.setAttribute('position', new T.BufferAttribute(pos, 3));
      merged.setAttribute('normal', new T.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      mats[batch.key].name = batch.key;
      var mesh = new T.Mesh(merged, mats[batch.key]); mesh.name = batch.key;
      mesh.castShadow = true; mesh.receiveShadow = true; batch.parent.add(mesh);
    });
    function setRoof(mode) {
      if (mode !== 'roof' && mode !== 'terrace') return;
      roof.visible = mode === 'roof'; terrace.visible = mode === 'terrace';
      group.userData.roofMode = mode;
    }
    setRoof('roof');
    group.userData.dimensions = {bodyDiameter: 16.5, modernHeight: 62.59, terraceDeckHeight: 51.65};
    return {group: group, setRoof: setRoof, setWindowLights: setWindowLights, fadeWindow: fadeWindow, updateWindowFades: updateWindowFades, roofFinial: roofFinial, readingWindows: readingWindows, perches: perches, perchOccluders: occluders};
  };
}());
