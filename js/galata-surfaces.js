(() => {
  'use strict';

  window.createGalataSurfaces = (THREE, compact, shaftRows) => {
    let seed = 78123;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const canvas = (w, h, color) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
      return [c, ctx];
    };
    const texture = (c, color, verticalClamp) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = verticalClamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true; t.anisotropy = compact ? 2 : 4;
      if (color) t.encoding = THREE.sRGBEncoding;
      return t;
    };
    const rgb = (r, g, b) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    const W = compact ? 1024 : 2048, H = compact ? 512 : 1024;
    const circumference = 2 * Math.PI * 8.25, shaftHeight = 32.6;
    const [stoneColor, sc] = canvas(W, H, '#b8a995');
    const [stoneRough, sr] = canvas(W, H, '#eeeeee');
    const color = sc.createImageData(W, H), rough = sr.createImageData(W, H);
    const heights = new Float32Array(W * H);
    const pxMetres = circumference / W, pyMetres = shaftHeight / H;
    // A stretched power diagram packs rubble without a rectangular block grid.
    // Bed spacing and stone size change gradually up the shaft.
    const stretch = 1.65, sites = [], bins = new Map(), binSize = .85;
    const binStride = Math.ceil(circumference / binSize) + 16;
    const binKey = (x, y) => x + y * binStride;
    const materialCoverage = Math.max(pxMetres, pyMetres) * (compact ? 1 : .8);
    let bed = -.4;
    while (bed < shaftHeight + .7) {
      const upper = Math.max(0, Math.min(1, 1 - bed / shaftHeight));
      const scale = (.85 - upper * .13) * (.70 + upper * .02);
      const spacing = (.30 + .12 * (1 - upper)) * scale, phase = random() * .9;
      let x = -phase;
      while (x < circumference) {
        const width = (.12 + Math.pow(random(), 1.35) * 1.22) * (.83 + .26 * (1 - upper)) * scale;
        x += width;
        if (x >= circumference) break;
        const y = bed + (random() - .5) * spacing * .5 + Math.sin(x * .72 + bed * 1.9) * .045;
        sites.push({x, y:y * stretch, upper:Math.max(0,Math.min(1,upper + Math.sin(x*.34+bed*.22)*.1 + (random()-.5)*.08)), r:random(), scale, joint:(.013+random()*.025)*scale*.83, wear:random(), tone:(random() - .5) * 34,
          relief:-.007 + random() * .019, slope:(random() - .5) * .033,
          weight:random() * .058 * scale * scale});
      }
      bed += spacing * (.72 + random() * .55);
    }
    // Copies make the cylinder seam part of the same packing.
    sites.forEach(s => {
      for (let turn = -1; turn <= 1; turn++) {
        if (turn && (turn < 0 ? s.x < circumference - 2 : s.x > 2)) continue;
        const p = {...s, x:s.x + turn * circumference};
        const key = binKey(Math.floor(p.x / binSize), Math.floor(p.y / binSize));
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(p);
      }
    });
    // Periodic, interpolated mineral fields and an avalanche hash avoid the
    // diagonal stripes produced by a linear index hash. Reuse them per face.
    const grainField = new Float32Array(W*H), mottleField = new Float32Array(W*H), edgeField = new Float32Array(W*H), reliefField = new Float32Array(W*H);
    const grids = [4,16,64].map(step => {
      const w = W/step, h = H/step, values = new Float32Array(w*h), relief = new Float32Array(w*h);
      for(let i=0;i<values.length;i++) { values[i]=random()-.5; relief[i]=random()-.5; }
      return {step,w,h,values,relief};
    });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i=y*W+x, j=i*4;
      let hash=i^91723;
      hash=Math.imul(hash^(hash>>>16),0x7feb352d); hash=Math.imul(hash^(hash>>>15),0x846ca68b); hash^=hash>>>16;
      const grain=(hash>>>0)/4294967296-.5;
      grainField[i]=grain;
      let mottle=0, erosion=0, relief=0;
      for(let k=0;k<grids.length;k++) {
        const g=grids[k], gx=x/g.step, gy=y/g.step, ix=Math.floor(gx), iy=Math.floor(gy);
        const tx=gx-ix, ty=gy-iy, fx=tx*tx*(3-2*tx), fy=ty*ty*(3-2*ty);
        const a=g.values[iy*g.w+ix], b=g.values[iy*g.w+(ix+1)%g.w];
        const c=g.values[((iy+1)%g.h)*g.w+ix], d=g.values[((iy+1)%g.h)*g.w+(ix+1)%g.w];
        const n=(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
        mottle+=n*(k===0?30:k===1?38:24);
        if(k===0) erosion=n;
        const ra=g.relief[iy*g.w+ix], rb=g.relief[iy*g.w+(ix+1)%g.w];
        const rc=g.relief[((iy+1)%g.h)*g.w+ix], rd=g.relief[((iy+1)%g.h)*g.w+(ix+1)%g.w];
        const rn=(ra+(rb-ra)*fx)*(1-fy)+(rc+(rd-rc)*fx)*fy;
        relief+=rn*(k===0?.016:k===1?.011:.005);
      }
      mottleField[i]=mottle; edgeField[i]=erosion; reliefField[i]=relief;
      const grit=grain*21+mottle*.65+erosion*9;
      color.data[j]=171+grit+erosion*9; color.data[j+1]=158+grit; color.data[j+2]=149+grit-erosion*6;
      color.data[j+3]=255;
      rough.data[j]=rough.data[j+1]=rough.data[j+2]=240+grain*15; rough.data[j+3]=255;
      heights[i]=-.012+grain*.002+relief*.9;
    }
    // The modeled double brick courses bed into the existing sandy mortar.
    const brickBeds = [13.21,17.17].map(y => {
      const boundary = (shaftRows || []).find(row => Math.abs(row.bottom - y) < .03);
      return boundary ? boundary.bottom : y;
    });
    const bedDistance = new Float32Array(H);
    for (let y=0;y<H;y++) {
      const elevation=(1-(y+.5)/H)*shaftHeight;
      bedDistance[y]=Math.min(...brickBeds.map(bottom=>Math.abs(elevation-bottom-.0485)-.0825));
    }
    // Filter the same staggered, chipped outlines as the modeled bricks.
    // Only these narrow course rows are visited; all variation is per brick.
    const brickTone = [115,82,66], brickCount=208, brickPixel=brickCount/W;
    for (const bottom of brickBeds) for (let row=0;row<2;row++) {
      const variation=(brick,salt)=> {
        const n=Math.sin(brick*127.1+salt*311.7+row*57.3+bottom*3.1)*43758.5453;
        return n-Math.floor(n);
      };
      for(let brick=0;brick<brickCount;brick++) {
        const gap=.075+.055*variation(brick,1), chipped=variation(brick,3)>.88;
        const left=brick+gap+(chipped?.14:0)+row*.5, right=brick+1-gap+row*.5, mid=(left+right)*.5;
        const edgeHeight=(u,edge,part)=>bottom-.034+row*.095+.007*Math.sin(u/brickCount*Math.PI*26+row)+
          .003*Math.sin(u/brickCount*Math.PI*74)+edge*(.066+.008*variation(brick,5))+
          (variation(brick,part+9)-.5)*.008-(chipped&&edge?.009:0);
        const b0=edgeHeight(left,0,0),b1=edgeHeight(mid,0,1),b2=edgeHeight(right,0,2);
        const t0=edgeHeight(left,1,0),t1=edgeHeight(mid,1,1),t2=edgeHeight(right,1,2);
        const minY=Math.max(0,Math.floor((1-Math.max(t0,t1,t2)/shaftHeight)*H-.5));
        const maxY=Math.min(H-1,Math.ceil((1-Math.min(b0,b1,b2)/shaftHeight)*H+.5));
        for(let x=Math.floor(left/brickPixel-.5);x<=Math.ceil(right/brickPixel+.5);x++) {
          const u=(x+.5)*brickPixel, horizontal=Math.max(0,Math.min(u+brickPixel*.5,right)-Math.max(u-brickPixel*.5,left))/brickPixel;
          if(!horizontal)continue;
          const f=Math.max(0,Math.min(1,(u-left)/(right-left)))*2;
          const low=f<1?b0+(b1-b0)*f:b1+(b2-b1)*(f-1), high=f<1?t0+(t1-t0)*f:t1+(t2-t1)*(f-1);
          for(let y=minY;y<=maxY;y++) {
            const elevation=(1-(y+.5)/H)*shaftHeight;
            const vertical=Math.max(0,Math.min(elevation+pyMetres*.5,high)-Math.max(elevation-pyMetres*.5,low))/pyMetres;
            if(!vertical)continue;
            const i=y*W+(x%W+W)%W,j=i*4;
            const coverage=horizontal*vertical*(.87+edgeField[i]*.14);
            const dust=grainField[i]*13+mottleField[i]*.35;
            for(let c=0;c<3;c++)color.data[j+c]+=(brickTone[c]+dust-color.data[j+c])*coverage;
          }
        }
      }
    }
    const rasterStone = (outline, s, chip) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const edges = [];
      outline.forEach((a, k) => {
        const b = outline[(k + 1) % outline.length], dx = b[0] - a[0], dy = b[1] - a[1];
        edges.push([a[0], a[1], dx, dy, 1 / Math.max(.000001, dx * dx + dy * dy)]);
        minX = Math.min(minX, a[0]); maxX = Math.max(maxX, a[0]);
        minY = Math.min(minY, a[1]); maxY = Math.max(maxY, a[1]);
      });
      const u = s.upper * s.upper * (3 - 2 * s.upper), warm = s.r < .035, dark = s.r > .978 + u * .017;
      const base = chip ? [123, 87, 66] : warm ? [133 + u * 20, 131 + u * 16, 121 + u * 16] :
        dark ? [99 + u * 24, 108 + u * 20, 114 + u * 14] :
        s.r < .22 ? [132 + u * 16, 135 + u * 13, 135 + u * 10] : [110 + u * 31, 121 + u * 22, 131 + u * 13];
      const centreX = s.x, centreY = s.y / stretch;
      const radius = Math.max(.08, Math.min(maxX - minX, (maxY - minY) * 1.4) * .5);
      const joint = chip ? .006 : s.joint;
      for (let y = Math.max(0, Math.floor(minY / pyMetres)); y <= Math.min(H - 1, Math.ceil(maxY / pyMetres)); y++) {
        const cy = (y + .5) * pyMetres, intersections = [];
        for (const e of edges) if ((e[1] > cy) !== (e[1] + e[3] > cy)) intersections.push(e[0] + (cy - e[1]) * e[2] / e[3]);
        intersections.sort((a,b) => a-b);
        for (let k = 0; k + 1 < intersections.length; k += 2) {
          for (let x = Math.ceil(intersections[k] / pxMetres - .5); x <= Math.floor(intersections[k + 1] / pxMetres - .5); x++) {
            const cx = (x + .5) * pxMetres;
            let distance2 = Infinity;
            for (const e of edges) {
              const ax = cx - e[0], ay = cy - e[1], t = Math.max(0, Math.min(1, (ax * e[2] + ay * e[3]) * e[4]));
              const dx = ax - t * e[2], dy = ay - t * e[3];
              distance2 = Math.min(distance2, dx * dx + dy * dy);
            }
            const i = y * W + (x % W + W) % W, j = i * 4;
            const grain = grainField[i], d = Math.sqrt(distance2);
            const erosion = edgeField[i] * .035 * s.scale + grain * .011;
            let coverage = Math.max(0, Math.min(1, .5 + (d - joint - erosion) / materialCoverage));
            if (bedDistance[y] < .03) {
              const bedding = bedDistance[y] + edgeField[i]*.021 + grain*.009;
              coverage *= Math.max(0,Math.min(1,.5+bedding/pyMetres));
            }
            if (!coverage) continue;
            const broad = mottleField[i];
            // The face is gently convex and fractured, with a different relief
            // for each stone; there is no albedo bevel or directional shadow.
            const bevel = Math.max(0, Math.min(1, (d - joint - reliefField[i] * .3) / ((.007 + s.wear * s.wear * .045) * s.scale)));
            const crown = Math.max(0, 1 - ((cx-centreX) ** 2 + ((cy-centreY) * 1.4) ** 2) / (radius * radius * 2));
            const face = s.relief + crown * .003 + reliefField[i] * (1.1+s.wear) + (cx-centreX) * s.slope + grain * .002;
            const mortarHeight = heights[i];
            heights[i] = mortarHeight + (face - mortarHeight) * coverage * ((.93-s.wear*.30) + (.07+s.wear*.30) * bevel);
            for (let c = 0; c < 3; c++) {
              const mineralHue=edgeField[i]*(c===0?10:c===1?3:-7);
              color.data[j+c] += (base[c] + s.tone + broad + mineralHue + grain * 17 + (grain > .484 ? 12 : 0) - color.data[j+c]) * coverage;
            }
            rough.data[j] = rough.data[j+1] = rough.data[j+2] = 226 + s.r * 17 + grain * 8;
          }
        }
      }
    };
    sites.forEach(s => {
      let polygon = [[s.x-.9,s.y-.9],[s.x+.9,s.y-.9],[s.x+.9,s.y+.9],[s.x-.9,s.y+.9]];
      const bx = Math.floor(s.x / binSize), by = Math.floor(s.y / binSize);
      for (let yy = by-1; yy <= by+1 && polygon.length; yy++) for (let xx = bx-1; xx <= bx+1 && polygon.length; xx++) {
        const list = bins.get(binKey(xx,yy));
        if (!list) continue;
        for (const p of list) {
          let dx = p.x-s.x, dy = p.y-s.y;
          if (dx*dx+dy*dy < .000001 || dx*dx+dy*dy > 2.25) continue;
          // A symmetric relaxation gives shared, more level bedding faces.
          // Only nearly axial bisectors move; oblique junctions stay irregular.
          if (Math.abs(dx) < Math.abs(dy)*.85) dx*=.20;
          else if (Math.abs(dy) < Math.abs(dx)*.85) dy*=.23;
          const limit = ((p.x+s.x)*dx + (p.y+s.y)*dy + s.weight-p.weight) * .5;
          let nearest=Infinity,farthest=-Infinity;
          for (const vertex of polygon) {
            const distance=vertex[0]*dx+vertex[1]*dy-limit;
            nearest=Math.min(nearest,distance); farthest=Math.max(farthest,distance);
          }
          if (farthest<=0) continue;
          if (nearest>0) {polygon=[];break;}
          const clipped = [];
          for (let k = 0; k < polygon.length; k++) {
            const a = polygon[k], b = polygon[(k+1)%polygon.length];
            const da = a[0]*dx+a[1]*dy-limit, db = b[0]*dx+b[1]*dy-limit;
            if (da <= 0) clipped.push(a);
            if ((da <= 0) !== (db <= 0)) { const t = da/(da-db); clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); }
          }
          polygon = clipped;
          if (!polygon.length) break;
        }
      }
      if (polygon.length < 3) return;
      const rounded = [];
      polygon.forEach((p,k) => {
        const a = polygon[(k+polygon.length-1)%polygon.length], b = polygon[(k+1)%polygon.length];
        const cut = .15 + random() * .17;
        rounded.push([p[0]+(a[0]-p[0])*cut,(p[1]+(a[1]-p[1])*cut)/stretch],
          [p[0]+(a[0]+b[0]-2*p[0])*cut*.46,(p[1]+(a[1]+b[1]-2*p[1])*cut*.46)/stretch],
          [p[0]+(b[0]-p[0])*cut,(p[1]+(b[1]-p[1])*cut)/stretch]);
      });
      const broken=[];
      rounded.forEach((p,k)=> {
        broken.push(p);
        const b=rounded[(k+1)%rounded.length], dx=b[0]-p[0], dy=b[1]-p[1];
        if(dx*dx+dy*dy > .045) {
          const mx=(p[0]+b[0])*.5, my=(p[1]+b[1])*.5, inset=.025+random()*.065;
          broken.push([mx+(s.x-mx)*inset,my+(s.y/stretch-my)*inset]);
        }
      });
      rasterStone(broken,s,false);
      // Small wedges and brick fragments are independent of the host mineral.
      if (random() < .29) {
        const p=polygon[Math.floor(random()*polygon.length)], x=p[0], y=p[1]/stretch;
        const brick=random()<.3, width=(.045+random()*.09)*s.scale, depth=(.026+random()*.028)*s.scale;
        const angle=random()*Math.PI, co=Math.cos(angle), si=Math.sin(angle);
        const shape=brick ? [[-width,-depth],[width*.8,-depth*.7],[width,depth*.6],[-width*.75,depth]] :
          [[-width,-depth],[width,depth*.2],[-width*.2,depth]];
        const outline=shape.map(p=>[x+p[0]*co-p[1]*si,y+p[0]*si+p[1]*co]);
        rasterStone(outline,{...s,x,y:y*stretch,tone:s.tone*.4,relief:-.004+random()*.008},brick);
      }
    });
    const runoffs = [];
    const runoff = (angle, sill, width) => runoffs.push([
      ((angle / (Math.PI * 2)) % 1 + 1) % 1, sill, width / circumference, .45 + random() * .8
    ]);
    (shaftRows || []).forEach(row => {
      if (row.apertures) row.apertures.forEach(a => runoff(a.angle, a.y, a.w));
      else for (let i = 0; i < (row.n || 0); i++) runoff((row.off || 0) + i * Math.PI * 2 / row.n, row.y, row.w);
    });
    // Only material weathering is in albedo; no directional shading or AO.
    const weather = new Float32Array(W);
    for (let x = 0; x < W; x++) weather[x] = .7 + .2 * Math.sin(x / W * Math.PI * 26) + .1 * Math.cos(x / W * Math.PI * 62);
    for (let y = 0; y < H; y++) {
      const elevation = (1 - (y + .5) / H) * shaftHeight;
      if (elevation > 1 && (elevation > 31.57 || elevation < 30.92)) continue;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, modulation = weather[x];
        let stain = Math.max(0, 1 - elevation / (.7 + modulation * .3)) * .19;
        const corniceDistance = 31.57 - elevation;
        if (corniceDistance >= 0 && corniceDistance < .65)
          stain += .14 * Math.pow(1 - corniceDistance / .65, 1.5) * modulation;
        color.data[i] -= stain * 51; color.data[i + 1] -= stain * 48; color.data[i + 2] -= stain * 51;
      }
    }
    for (const [u, sill, width, length] of runoffs) {
      const radius = Math.max(1, width * W * .55), center = u * W;
      const top = Math.max(0, Math.floor((1 - sill / shaftHeight) * H));
      const bottom = Math.min(H, Math.ceil(top + length / shaftHeight * H));
      for (let y = top; y < bottom; y++) for (let x = Math.floor(center - radius); x <= center + radius; x++) {
        const horizontal = Math.abs(x - center) / radius;
        const channels = .5 + .5 * Math.pow(Math.sin((x - center) * 1.9), 2);
        const stain = .17 * Math.max(0, 1 - horizontal) * (1 - (y - top) / (bottom - top)) * channels;
        const i = (y * W + (x % W + W) % W) * 4;
        color.data[i] -= 48 * stain; color.data[i + 1] -= 46 * stain; color.data[i + 2] -= 48 * stain;
      }
    }
    sc.putImageData(color, 0, 0); sr.putImageData(rough, 0, 0);
    const [stoneNormal, sn] = canvas(W, H, '#8080ff'), normal = sn.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = (heights[y * W + (x + 1) % W] - heights[y * W + (x + W - 1) % W]) / (2 * pxMetres);
      const dy = (heights[Math.min(H - 1, y + 1) * W + x] - heights[Math.max(0, y - 1) * W + x]) / (2 * pyMetres);
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1), j = i * 4;
      normal.data[j] = 127.5 * (1 - dx * inv); normal.data[j + 1] = 127.5 * (1 + dy * inv);
      normal.data[j + 2] = 127.5 * (1 + inv); normal.data[j + 3] = 255;
    }
    sn.putImageData(normal, 0, 0);
    const stoneOffset = (u, v) => {
      const x = ((u % 1 + 1) % 1) * W - .5, y = Math.max(0, Math.min(H - 1, (1 - v) * H - .5));
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      const a = (ix + W) % W, b = (a + 1) % W, next = Math.min(H - 1, iy + 1) * W;
      const top = heights[iy * W + a] * (1 - fx) + heights[iy * W + b] * fx;
      return top * (1 - fy) + (heights[next + a] * (1 - fx) + heights[next + b] * fx) * fy;
    };
    const stone = new THREE.MeshStandardMaterial({map:texture(stoneColor, true, true), normalMap:texture(stoneNormal, false, true), roughnessMap:texture(stoneRough, false, true), roughness:1, metalness:0});
    // One small linear RGBA texture packs mineral colour, tangent normal XY,
    // and roughness. It tiles every 0.38 m; the large masonry atlas stays fixed.
    const detailSize = compact ? 128 : 256;
    const [detailCanvas, dc] = canvas(detailSize, detailSize, '#808080');
    const detail = dc.createImageData(detailSize, detailSize), microHeight = new Float32Array(detailSize * detailSize);
    const mineralGrid = new Float32Array(16 * 16);
    for (let i = 0; i < mineralGrid.length; i++) mineralGrid[i] = random();
    const mineralAt = (x,y) => mineralGrid[((y + 16) % 16) * 16 + (x + 16) % 16];
    for (let y = 0; y < detailSize; y++) for (let x = 0; x < detailSize; x++) {
      const i = y * detailSize + x, gx = x / detailSize * 16, gy = y / detailSize * 16;
      const ix = Math.floor(gx), iy = Math.floor(gy), tx = gx - ix, ty = gy - iy;
      const fx = tx * tx * (3 - 2 * tx), fy = ty * ty * (3 - 2 * ty);
      const a = mineralAt(ix,iy) * (1 - fx) + mineralAt(ix + 1,iy) * fx;
      const b = mineralAt(ix,iy + 1) * (1 - fx) + mineralAt(ix + 1,iy + 1) * fx;
      const mineral = a * (1 - fy) + b * fy, n = random(), pore = n < .035;
      microHeight[i] = (mineral - .5) * .005 + (pore ? -.0011 : (n - .5) * .00035);
      detail.data[i * 4] = 128 + (mineral - .5) * 95 + (n - .5) * 18 - (pore ? 13 : 0);
      detail.data[i * 4 + 3] = 213 + mineral * 28 + n * 10;
    }
    // Short, irregular tool cuts at 1–5 cm scale survive the close-view mip.
    for (let cut = 0; cut < 64; cut++) {
      const cx = random() * detailSize, cy = random() * detailSize;
      const length = (.012 + random() * .033) / .38 * detailSize;
      const angle = random() * Math.PI, dx = Math.cos(angle), dy = Math.sin(angle);
      const radius = Math.max(.6, .0027 / .38 * detailSize);
      for (let y = Math.floor(cy - length - radius); y <= cy + length + radius; y++)
        for (let x = Math.floor(cx - length - radius); x <= cx + length + radius; x++) {
          const ax = x - cx, ay = y - cy, t = Math.max(-length * .5, Math.min(length * .5, ax * dx + ay * dy));
          const distance = Math.hypot(ax - t * dx, ay - t * dy);
          if (distance >= radius) continue;
          const i = ((y % detailSize + detailSize) % detailSize) * detailSize + (x % detailSize + detailSize) % detailSize;
          microHeight[i] -= .0008 * (1 - distance / radius);
        }
    }
    for (let y = 0; y < detailSize; y++) for (let x = 0; x < detailSize; x++) {
      const i = y * detailSize + x, j = i * 4;
      const dx = (microHeight[y * detailSize + (x + 1) % detailSize] - microHeight[y * detailSize + (x + detailSize - 1) % detailSize]) * detailSize / .76;
      const dy = (microHeight[((y + 1) % detailSize) * detailSize + x] - microHeight[((y + detailSize - 1) % detailSize) * detailSize + x]) * detailSize / .76;
      const inv = 1 / Math.sqrt(1 + dx * dx + dy * dy);
      detail.data[j + 1] = 127.5 * (1 - dx * inv); detail.data[j + 2] = 127.5 * (1 + dy * inv);
    }
    dc.putImageData(detail, 0, 0);
    const detailMap = texture(detailCanvas, false);
    stone.onBeforeCompile = shader => {
      shader.uniforms.galataStoneDetail = { value: detailMap };
      shader.fragmentShader = 'uniform sampler2D galataStoneDetail;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec4 galataMicro = texture2D(galataStoneDetail, vUv * vec2(${Math.round(circumference / .38).toFixed(1)}, ${Math.round(shaftHeight / .38).toFixed(1)}));
        float galataDetailFade = 1.0 - smoothstep(25.0, 65.0, length(vViewPosition));
        diffuseColor.rgb *= 1.0 + (galataMicro.r - 0.5) * 0.40 * galataDetailFade;
      `);
      const normalChunk = THREE.ShaderChunk.normal_fragment_maps.replace(
        'mapN.xy *= normalScale;',
        'mapN.xy *= normalScale; mapN.xy += (galataMicro.gb * 2.0 - 1.0) * galataDetailFade; mapN = normalize(mapN);'
      );
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', normalChunk);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, 0.93 + galataMicro.a * 0.07, galataDetailFade);
      `);
    };
    stone.customProgramCacheKey = () => 'galata-stone-packed-detail-v1';

    // Keep every subsequent surface byte-identical when the wall generator changes.
    seed = compact ? 1055806885 : 222075533;
    const size = compact ? 256 : 512;
    const [pore, pc] = canvas(size, size, '#bcbcbc');
    for (let i = 0; i < size * size / 14; i++) {
      const tone = 151 + random() * 75; pc.fillStyle = rgb(tone, tone, tone);
      pc.fillRect(random() * size, random() * size, 1, 1);
    }
    const [ashlar, ac] = canvas(size, size, '#b4ad9e');
    const [ashlarHeight, ah] = canvas(size, size, '#777777');
    const beds = [0, .155, .32, .485, .66, .825, 1];
    for (let row = 0; row < beds.length - 1; row++) {
      const lengths = Array.from({length:4 + row % 3}, () => .7 + random() * .8);
      const total = lengths.reduce((sum, length) => sum + length, 0);
      const phase = (row * .193 + .13) % 1;
      let cursor = phase * size;
      lengths.forEach(length => {
        const width = length / total * size, x = cursor, y = beds[row] * size;
        const height = (beds[row + 1] - beds[row]) * size, tone = (random() - .5) * 12;
        ac.fillStyle = rgb(183 + tone, 169 + tone, 151 + tone);
        ah.fillStyle = rgb(177 + tone, 177 + tone, 177 + tone);
        const shifts = [];
        if (x < size) shifts.push(0);
        if (x + width > size) shifts.push(-size);
        for (const shift of shifts) {
          ac.fillRect(x+shift+1,y+1,width-2,height-2);
          ah.fillRect(x+shift+1,y+1,width-2,height-2);
        }
        cursor += width;
      });
    }
    // Wrapped multiscale mineral variation keeps the texture seamless.
    function stoneHash(x,y,z) {
      let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041);
      h=Math.imul(h^(h>>>13),1274126177);
      return ((h^(h>>>16))>>>0)/4294967295;
    }
    function wrappedNoise(x,y,n) {
      const px=x*n/size,py=y*n/size,ix=Math.floor(px),iy=Math.floor(py);
      let fx=px-ix,fy=py-iy; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
      const a=stoneHash(ix%n,iy%n,n),b=stoneHash((ix+1)%n,iy%n,n);
      const c=stoneHash(ix%n,(iy+1)%n,n),d=stoneHash((ix+1)%n,(iy+1)%n,n);
      return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
    }
    const stonePixels = ac.getImageData(0,0,size,size);
    const wearPixels = ah.getImageData(0,0,size,size);
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const coarse=wrappedNoise(x,y,5),medium=wrappedNoise(x,y,13),fine=wrappedNoise(x,y,37);
      const field=.48*coarse+.34*medium+.18*fine;
      const stain=Math.max(0,field-.43)*65;
      const erosion=Math.max(0,.48-field)*31;
      const grain=(stoneHash(x,y,71)-.5)*5;
      const i=(y*size+x)*4;
      stonePixels.data[i]+=-stain-erosion*.35+grain;
      stonePixels.data[i+1]+=-stain*.96-erosion*.4+grain;
      stonePixels.data[i+2]+=-stain*.82-erosion*.43+grain;
      for(let c=0;c<3;c++) wearPixels.data[i+c]+=-erosion+grain*.6;
    }
    ac.putImageData(stonePixels,0,0); ah.putImageData(wearPixels,0,0);
    ac.globalAlpha = .07; ac.drawImage(pore, 0, 0); ac.globalAlpha = 1;
    ah.globalAlpha = .2; ah.drawImage(pore, 0, 0); ah.globalAlpha = 1;
    const ashlarMap = texture(ashlar,true), ashlarBump = texture(ashlarHeight,false);
    const limestone = tint => {
      const m = new THREE.MeshStandardMaterial({color:tint,map:ashlarMap,bumpMap:ashlarBump,bumpScale:.018,roughness:.95,metalness:0,vertexColors:true});
      m.color.convertSRGBToLinear();
      return m;
    };
    // Input positions must already be in model/world metres. A triangle-local
    // unwrap avoids interpolation across the atan branch cut. Return the geometry
    // because indexed input needs independent vertices at UV and cap boundaries.
    const ashlarUV = geometry => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      const p = g.attributes.position, uv = new Float32Array(p.count * 2), colors = new Float32Array(p.count * 3);
      const turn = Math.PI * 2;
      for (let i = 0; i < p.count; i += 3) {
        const ax=p.getX(i), ay=p.getY(i), az=p.getZ(i);
        const bx=p.getX(i+1)-ax, by=p.getY(i+1)-ay, bz=p.getZ(i+1)-az;
        const cx=p.getX(i+2)-ax, cy=p.getY(i+2)-ay, cz=p.getZ(i+2)-az;
        const nx=by*cz-bz*cy, ny=bz*cx-bx*cz, nz=bx*cy-by*cx;
        const cap = ny * ny > (nx * nx + nz * nz) * .75;
        const angles = [0,1,2].map(j => Math.atan2(p.getX(i+j),p.getZ(i+j)) / turn);
        const min = Math.min(angles[0],angles[1],angles[2]), max = Math.max(angles[0],angles[1],angles[2]);
        // Radial reveal faces have constant angle; use distance along the face
        // rather than collapsing their U coordinate to a single value.
        const midX=ax+(bx+cx)/3, midZ=az+(bz+cz)/3;
        const radial = !cap && (max-min < .00001 ||
          Math.abs(nx*midX+nz*midZ) < .08*Math.sqrt((nx*nx+nz*nz)*(midX*midX+midZ*midZ)));
        for (let j=0;j<3;j++) {
          const k=i+j, x=p.getX(k), y=p.getY(k), z=p.getZ(k);
          let u=angles[j]; if (max-min > .5 && u < 0) u += 1;
          uv[k*2] = cap ? x/3.2 : radial ? Math.sqrt(x*x+z*z)/3.2 : u*12;
          uv[k*2+1] = cap ? z/3.2 : y/3.2;
          let shade=1;
          if(y>=31) {
            // Smooth world-space variation crosses texture repeats without
            // encoding a light direction or darkening block edges.
            const sx=x/3.8,sy=y/3.8,sz=z/3.8;
            const ix=Math.floor(sx),iy=Math.floor(sy),iz=Math.floor(sz);
            const smooth=t=>t*t*(3-2*t);
            const fx=smooth(sx-ix),fy=smooth(sy-iy),fz=smooth(sz-iz);
            let value=0;
            for(let dx=0;dx<2;dx++) for(let dy=0;dy<2;dy++) for(let dz=0;dz<2;dz++)
              value+=stoneHash(ix+dx,iy+dy,iz+dz)*(dx?fx:1-fx)*(dy?fy:1-fy)*(dz?fz:1-fz);
            shade=.82+.18*value;
          }
          colors[k*3]=shade; colors[k*3+1]=shade; colors[k*3+2]=shade;
        }
      }
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      return g;
    };
    // Gallery-only aged joints and chipped, stained stone reuse the original
    // block layout; the portal and upper room keep their existing maps.
    const [galleryStone, gc] = canvas(size,size,'#000000');
    const [galleryHeight, gh] = canvas(size,size,'#000000');
    gc.drawImage(ashlar,0,0); gh.drawImage(ashlarHeight,0,0);
    const galleryColorData=gc.getImageData(0,0,size,size);
    const galleryBumpData=gh.getImageData(0,0,size,size);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=(y*size+x)*4;
      const near=Math.min(wearPixels.data[i],wearPixels.data[(y*size+(x+size-2)%size)*4],
        wearPixels.data[(y*size+(x+2)%size)*4],wearPixels.data[(((y+size-2)%size)*size+x)*4],
        wearPixels.data[(((y+2)%size)*size+x)*4]);
      const joint=wearPixels.data[i]<140, edge=!joint && near<140;
      const patch=wrappedNoise(x,y,11), grit=stoneHash(x,y,97);
      const deposit=Math.max(0,patch-.43)*32;
      const loss=edge && grit>.34 ? 8+grit*9 : 0;
      const dark=(joint ? 19+grit*7 : 0)+deposit+loss*.4;
      galleryColorData.data[i]-=dark;
      galleryColorData.data[i+1]-=dark*.96;
      galleryColorData.data[i+2]-=dark*.9;
      for(let c=0;c<3;c++)galleryBumpData.data[i+c]-=(joint?12:0)+loss;
    }
    gc.putImageData(galleryColorData,0,0); gh.putImageData(galleryBumpData,0,0);
    const galleryMap=texture(galleryStone,true), galleryBump=texture(galleryHeight,false);
    function galleryLimestone(base) {
      const material=base.clone(); material.map=galleryMap; material.bumpMap=galleryBump;
      material.bumpScale=.027; return material;
    }
    const pale = limestone(0xffffff), trim = limestone(0xf5f2eb);
    const galleryPale=galleryLimestone(pale), galleryTrim=galleryLimestone(trim);
    const poreBump = texture(pore,false);
    const clay = new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,bumpMap:poreBump,bumpScale:.005,roughness:.98,metalness:0});
    const [brickColor, bc] = canvas(size,size,'#b8ae9b');
    const [brickHeight, bh] = canvas(size,size,'#777777');
    for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
      const x = (col + (row % 2) * .5) * size / 4, y = row * size / 8, tone = random() * 18 - 9;
      bc.fillStyle = rgb(161 + tone, 136 + tone, 119 + tone); bc.fillRect(x+1,y+1,size/4-2,size/8-2);
      bh.fillStyle = '#bababa'; bh.fillRect(x+1,y+1,size/4-2,size/8-2);
    }
    const brick = new THREE.MeshStandardMaterial({map:texture(brickColor,true),bumpMap:texture(brickHeight,false),bumpScale:.016,roughness:.98});
    const marble = new THREE.MeshStandardMaterial({color:0xdad5c8,bumpMap:poreBump,bumpScale:.002,roughness:.86});
    marble.color.convertSRGBToLinear();
    const [leadColor, lc] = canvas(compact ? 512 : 1024, size, '#858f96');
    const [leadHeight, lh] = canvas(compact ? 512 : 1024, size, '#808080');
    // Exactly one revolution of eighty panels. Seams are separate model geometry;
    // no dark grooves, bright highlights, or cross-course shadow lines are painted.
    const lw = leadColor.width;
    for (let i = 0; i < 80; i++) {
      const tone = random() * 7 - 3.5, x0 = Math.round(i * lw / 80), x1 = Math.round((i + 1) * lw / 80);
      lc.fillStyle = rgb(130 + tone,140 + tone,147 + tone); lc.fillRect(x0,0,x1-x0,size);
      const tilt = (random() - .5) * 6;
      const g = lh.createLinearGradient(x0,0,x1,0);
      g.addColorStop(0,rgb(128-tilt,128-tilt,128-tilt)); g.addColorStop(1,rgb(128+tilt,128+tilt,128+tilt));
      lh.fillStyle = g; lh.fillRect(x0,0,x1-x0,size);
    }
    lc.globalAlpha = .055; lc.drawImage(pore,0,0,lw,size); lc.globalAlpha = 1;
    const lead = new THREE.MeshStandardMaterial({map:texture(leadColor,true),bumpMap:texture(leadHeight,false),bumpScale:.009,roughness:.88,metalness:.32});
    return { stone, lead, brick, marble, pale, trim, clay, galleryPale, galleryTrim, stoneOffset, ashlarUV };
  };

  window.createGalataInteriorFinishes = THREE => {
    const size = 1024;
    let seed = 2024;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    function finish(draw, side = THREE.FrontSide) {
      const source = document.createElement('canvas');
      source.width = source.height = size;
      draw(source.getContext('2d'));
      const map = new THREE.CanvasTexture(source);
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = 4;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      return new THREE.MeshStandardMaterial({ map, roughness: .86, side });
    }

    // The entrance lobby has three-tone cube tiles (ground-floor lift photograph, 2021).
    const tile = finish(ctx => {
      const halfWidth = 24, height = 28;
      const faceColors = ['#d3c9af', '#454542', '#a58b5f'];
      const faces = [
        [[0, 0], [-1, -.5], [0, -1], [1, -.5]],
        [[0, 0], [1, -.5], [1, .5], [0, 1]],
        [[0, 0], [0, 1], [-1, .5], [-1, -.5]]
      ];
      ctx.fillStyle = '#887f6d';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(197,184,161,.46)';
      for (let row = -1; row * height * 1.5 < size + height; row++) {
        const cy = row * height * 1.5;
        for (let x = row % 2 * halfWidth; x < size + halfWidth; x += 2 * halfWidth) {
          faces.forEach((points, index) => {
            ctx.beginPath();
            ctx.moveTo(x, cy);
            points.slice(1).forEach(([u, v]) => ctx.lineTo(x + u * halfWidth, cy + v * height));
            ctx.closePath();
            ctx.fillStyle = faceColors[index];
            ctx.fill();
            ctx.stroke();
          });
        }
      }
    });

    function board(ctx, x, y, length, width, vertical, base) {
      ctx.save();
      ctx.translate(x, y);
      if (vertical) { ctx.translate(width, 0); ctx.rotate(Math.PI / 2); }
      const shade = Math.round((random() - .5) * 23);
      ctx.fillStyle = `rgb(${base[0] + shade},${base[1] + shade},${base[2] + shade})`;
      ctx.fillRect(.35, .35, length - .7, width - .7);
      for (let fiber = 0; fiber < 7; fiber++) {
        const start = random() * length * .62;
        const across = 1 + random() * (width - 2);
        ctx.fillStyle = random() < .6 ? 'rgba(76,53,35,.09)' : 'rgba(247,227,198,.17)';
        ctx.fillRect(start, across, (length - start) * random(), .35 + random() * .7);
      }
      ctx.restore();
    }

    // Straight pale boards in the exhibit rooms; warm herringbone at the city model.
    const plank = finish(ctx => {
      ctx.fillStyle = '#a89176';
      ctx.fillRect(0, 0, size, size);
      const width = 20, length = 138;
      for (let row = 0; row * width < size; row++) {
        const offset = random() * length;
        for (let x = -offset; x < size; x += length) {
          board(ctx, x, row * width, length, width, false, [183, 161, 135]);
        }
      }
    });
    const parquet = finish(ctx => {
      ctx.fillStyle = '#80674d';
      ctx.fillRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI / 4);
      ctx.translate(-size / 2, -size / 2);
      const width = 13, unitsPerBoard = 4, period = unitsPerBoard * 2;
      const units = Math.ceil(size / width);
      const start = -Math.ceil(units / 3);
      const end = units - start;
      for (let row = start; row < end; row++) {
        for (let column = start; column < end; column++) {
          const diagonal = ((column - row) % period + period) % period;
          if (diagonal === 0 || diagonal === period - 1) {
            board(ctx, column * width, row * width, width * unitsPerBoard, width,
              diagonal === period - 1, [166, 133, 99]);
          }
        }
      }
    });

    // Exposed cool rubble and warm brick vault, as photographed in the stair in 2020 and 2024.
    function masonry(isBrick) {
      return finish(ctx => {
        ctx.fillStyle = isBrick ? '#a19278' : '#aaa18e';
        ctx.fillRect(0, 0, size, size);
        const palettes = isBrick ? [[120, 79, 58], [143, 92, 64], [106, 72, 57]] :
          [[108, 105, 92], [132, 126, 109], [95, 98, 91], [149, 136, 111]];
        let y = 0;
        for (let row = 0; y < size; row++) {
          const course = isBrick ? 28 : 54 + random() * 47;
          let x = isBrick ? -(row % 2) * 49 : -random() * 75;
          while (x < size) {
            const width = isBrick ? 98 : 55 + random() * 85;
            const inset = isBrick ? 3 : 5;
            const jitter = isBrick ? 2 : 17;
            const chip = () => random() * jitter;
            const edges = [
              [x + inset, y + inset + chip()], [x + inset + chip(), y + inset],
              [x + width - inset - chip(), y + inset + chip()], [x + width - inset, y + inset + chip() * 2],
              [x + width - inset - chip(), y + course - inset], [x + inset + chip(), y + course - inset - chip()]
            ];
            const base = palettes[Math.floor(random() * palettes.length)];
            const shade = Math.round(random() * 24 - 12);
            ctx.fillStyle = `rgb(${base[0] + shade},${base[1] + shade},${base[2] + shade})`;
            ctx.beginPath();
            ctx.moveTo(...edges[0]);
            for (const edge of edges.slice(1)) ctx.lineTo(...edge);
            ctx.closePath();
            ctx.fill();
            x += width;
          }
          y += course;
        }
        for (let fleck = 0; fleck < 15000; fleck++) {
          ctx.fillStyle = random() < .58 ? 'rgba(51,45,38,.13)' : 'rgba(232,216,182,.15)';
          ctx.fillRect(random() * size, random() * size, 1 + random() * 5, 1 + random() * 2);
        }
      }, THREE.DoubleSide);
    }

    return { tile, plank, parquet, stone: masonry(false), brick: masonry(true) };
  };
})();
