/* An ink study of a Bosphorus passenger ferry. No assets or animation dependencies. */
(() => {
    'use strict';

    function init() {
        const host = document.getElementById('bosphorus');
        if (!host || host.querySelector('canvas')) return;
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'bosphorus-boat';
        button.setAttribute('aria-label', 'Send the ferry gulls into flight');
        const perch = document.createElement('span');
        perch.className = 'ferry-perch';
        perch.setAttribute('aria-hidden', 'true');
        host.append(canvas, button, perch);

        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const card = host.closest('.time-card');
        let width = 0, height = 0, scale = 1, frame = 0, lastFrame = 0;
        let elapsed = 0, flight = -100, visible = true, ink, paper, lightMode;
        let lastVoyage = null, voyageTimer = 0;
        let snowbank = null, snowLoading = false, crosswind = 0;
        let shore = null;
        let rain = false, snow = false, fog = false, storm = false, wind = 0, night = false, lastMinute = -1, hour = 12, sky = 'clear';
        let lettering = [], textRight = 0, textBottom = 0, daylightStart = 7, daylightEnd = 19;
        const clock = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', month: 'numeric', hourCycle: 'h23'
        });
        const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

        function environment() {
            const style = getComputedStyle(host);
            lightMode = document.documentElement.hasAttribute('data-retro') || document.documentElement.dataset.theme !== 'dark';
            ink = style.getPropertyValue('--text-color').trim() || '#242424';
            paper = style.getPropertyValue('--page-bg').trim() || '#f2f3f4';
            const conditions = card?.classList;
            sky = card?.dataset.sky || (conditions?.contains('weather-clouds') ? 'clouds' : 'clear');
            storm = sky === 'storm' || conditions?.contains('weather-thunderstorm');
            rain = storm || sky === 'rain' || sky === 'drizzle' || conditions?.contains('weather-rain');
            snow = sky === 'snow' || conditions?.contains('weather-snow');
            fog = sky === 'fog' || conditions?.contains('weather-fog');
            const speed = Number(card?.dataset.windSpeed);
            wind = card?.dataset.windSpeed && Number.isFinite(speed) ? Math.min(25, Math.max(0, speed))
                : sky === 'wind' || conditions?.contains('weather-wind') ? 7 : 2;
            // Weather bearings indicate where the wind comes from.
            const bearing = Number(card?.dataset.windDegrees ?? 90);
            crosswind = -wind * Math.sin(bearing * Math.PI / 180);
            const parts = Object.fromEntries(clock.formatToParts(new Date()).map(p => [p.type, p.value]));
            const preview = card?.dataset.previewTime;
            const sample = /^([01]\d|2[0-3]):[0-5]\d$/.test(preview || '') ? preview.split(':').map(Number) : null;
            hour = sample ? sample[0] + sample[1] / 60 : Number(parts.hour) + Number(parts.minute) / 60;
            const season = Math.cos((Number(parts.month) - 6) * Math.PI / 6);
            daylightStart = sample ? 7 : 6.9 - 1.3 * season;
            daylightEnd = sample ? 19 : 19 + 1.5 * season;
            night = card?.dataset.weatherPeriod ? card.dataset.weatherPeriod === 'night'
                : hour < daylightStart || hour >= daylightEnd;
            if (lastVoyage !== null) {
                lightMode = false;
                ink = '#d5d2c9';
                paper = '#101113';
                night = true;
                hour = 23;
                sky = 'clear';
                rain = snow = fog = storm = false;
                wind = 2;
            }
            lastMinute = Math.floor(Date.now() / 60000);
            if (!snow && snowbank) {
                visibility.unobserve(snowbank.layer);
                inView.delete(snowbank.layer);
                visible = inView.size > 0;
                snowbank.remove();
                snowbank = null;
            } else if (snow && !snowbank && !snowLoading) {
                snowLoading = true;
                import('./snow.js?v=20261227-press3').then(({attachSnow}) => {
                    if (!snow) return;
                    snowbank = attachSnow(host, motion, draw);
                    visibility.observe(snowbank.layer);
                    draw();
                }).catch(() => { /* Keep the ferry and snowfall usable offline. */ })
                    .finally(() => { snowLoading = false; });
            }
        }

        function line(points, alpha = 1, weight = .7, color = ink) {
            ctx.beginPath();
            points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
            ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = weight; ctx.stroke();
        }
        function path(d, fill, alpha = 1, weight = .7, color = ink) {
            const p = new Path2D(d);
            ctx.globalAlpha = alpha;
            if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
            if (weight) { ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.stroke(p); }
        }
        function ellipse(x, y, rx, ry, alpha, fill, weight = .7) {
            ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.globalAlpha = alpha;
            if (fill) { ctx.fillStyle = fill; ctx.fill(); }
            ctx.strokeStyle = ink; ctx.lineWidth = weight; if (weight) ctx.stroke();
        }
        function boat(t) {
            const outline = lightMode ? 1.2 : 1;
            // Bow to the right: long sheer, two promenade decks, a raised wheelhouse and single funnel.
            path('M9 72 Q114 78 257 69 L277 63 L266 82 Q254 92 229 94 L37 94 Q18 91 9 72Z', paper, 1, 1.1*outline);
            path('M14 78 Q138 84 270 73 L266 81 Q139 88 22 85Z', ink, .09, 0);
            line([[21,85],[79,89],[228,89],[260,83]], .7, .6);
            for (let i = 0; i < 28; i++) {
                const x = 30 + i * 8;
                line([[x,88],[x+3,92]], .21, .45);
            }
            path('M27 71 L27 53 L242 53 L250 70Z', paper, 1, .8*outline);
            path('M37 51 L39 35 L222 35 L233 51Z', paper, 1, .85*outline);
            // Promenade roofs, scalloped overhang and structural uprights.
            path('M22 52 Q132 54 246 51 L246 54 L22 55Z', paper, 1, .8*outline);
            path('M34 34 L224 34 L230 37 L33 37Z', paper, 1, .8*outline);
            for (let x = 40; x < 236; x += 13) line([[x,55],[x,71]], .64, .65);
            for (let x = 46; x < 220; x += 13) line([[x,38],[x,50]], .55, .55);
            for (let i = 0; i < 16; i++) {
                const x = 38 + i * 12.5;
                const light = night && i % 4 !== 1;
                path(`M${x} 58h7v9h-7Z`, light ? '#bf9b64' : ink, light ? .68 : .18, .5);
                line([[x+3.5,58],[x+3.5,67]], .55, .45);
            }
            for (let x = 49; x < 215; x += 13) path(`M${x} 40h8v8h-8Z`, night ? '#bd9c69' : ink, night ? .58 : .13, .5);
            // Railings remain open fine lines rather than a heavy stripe.
            [49,69].forEach(y => {
                line([[29,y],[239,y]], .85, .65);
                line([[29,y-4],[238,y-4]], .55, .45);
                for (let x = 30; x < 240; x += 5) line([[x,y-4],[x,y]], .45, .45);
            });
            path('M180 33 L180 23 L211 23 L221 33Z', paper, 1, .8*outline);
            path('M176 23 L213 23 L216 25 L176 25Z', paper, 1, .7*outline);
            [184,193,202].forEach(x => path(`M${x} 26h6v5h-6Z`, night ? '#c7a471' : ink, night ? .7 : .4, .5));
            path('M115 34 L113 15 L130 15 L134 34Z', paper, 1, .85*outline);
            path('M112 14 L131 14 L132 19 L113 19Z', ink, .82, .5);
            path('M114 22 L132 22 L133 27 L115 27Z', ink, .55, 0);
            line([[122,19],[124,33]], .24, .6);
            // Masts, rigging and signal flag, with a small cut-paper crescent and star.
            line([[69,34],[69,3]], .85, .8);
            line([[65,8],[75,8]], .65, .6);
            line([[69,9],[37,34]], .4, .45);
            line([[69,9],[109,34]], .4, .45);
            line([[202,23],[202,5]], .8, .7);
            line([[202,8],[235,51]], .4, .45);
            const flagWave = Math.sin(t*(1.4+wind*.14))*(.4+wind*.055);
            path(`M70 4 Q75 ${2+flagWave} 81 5 L81 11 Q75 ${8+flagWave} 70 10Z`, '#994b49', .9, .35, '#994b49');
            ellipse(75,7,1.8,1.8,1,'#e9dfd2',0);
            ellipse(75.7,6.6,1.5,1.6,1,'#994b49',0);
            path('M78 6l.3.7.8.1-.6.5.2.8-.7-.4-.7.4.2-.8-.5-.5.7-.1Z','#e9dfd2',1,0);
            // Lifebuoys, boarding gates, vents and deck fittings.
            [57,97,159,217].forEach(x => {
                ellipse(x,52,3.1,3.1,1,paper,.75);
                ellipse(x,52,1.5,1.5,.8,null,.6);
                line([[x-2,50],[x-1,51]],.7,.8);
                line([[x+1,53],[x+2,54]],.7,.8);
            });
            [82,172].forEach(x => { path(`M${x} 57h8v14h-8Z`,paper,1,.7); line([[x+4,58],[x+4,70]],.6,.5); });
            [45,76,107,138,169,200,231].forEach(x => ellipse(x,80,1.9,1.5,.7,ink,.5));
            line([[20,69],[20,64],[26,64]],.8,.8);
            line([[251,68],[251,61],[258,61]],.8,.8);
            [45,90,151].forEach(x => { line([[x,33],[x,29],[x+6,29]],.6,.6); });
            path('M139 31q8-7 17 0Z',paper,1,.6);
            line([[138,32],[158,32]],.7,.6);
            if (snow) {
                // Thin broken caps of snow on the exposed decks.
                path('M34 33Q56 30 77 33T127 33T171 33T223 33L224 35H34Z', ink, .7, 0);
                line([[177,22],[192,21],[211,22]], .8, 1.8);
                line([[23,51],[69,51],[94,50]], .65, 1.5);
            }
            // Fine wisps disperse behind the funnel.
            for (let i = 0; i < 5; i++) {
                const p = (t*.09 + i/5)%1;
                const x = 120 - p*(48+wind*2), y = 13-p*15;
                path(`M${x+6} ${y+2}q-9 -6 -18 0t-13 -2`,null,(1-p)*.16,.65);
            }
        }

        // The far bank loads after the ferry, which stays usable without it.
        function loadShore() {
            import('./shore.js?v=20261225-lamps').then(({attachShore}) => {
                shore = attachShore(host, motion, draw);
                draw();
            }).catch(() => { /* Keep the ferry usable offline. */ });
        }

        function measureLettering() {
            const origin = host.getBoundingClientRect();
            lettering = [];
            // The handwritten scene places the live readout below the illustration.
            const container = !card?.closest('.inertia-scene') && card?.querySelector('.time-weather-container');
            if (container) {
                const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
                let node;
                while ((node = walker.nextNode())) {
                    if (!node.textContent.trim()) continue;
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    for (const rect of range.getClientRects()) if (rect.width && rect.height) {
                        lettering.push({x:rect.left-origin.left, y:rect.top-origin.top, w:rect.width, h:rect.height});
                    }
                }
            }
            textRight = Math.max(0, ...lettering.map(r => r.x+r.w));
            textBottom = Math.max(0, ...lettering.map(r => r.y+r.h));
        }

        function softenLettering() {
            // Leave the ink visible around the actual characters without creating a panel.
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            lettering.forEach(r => {
                ctx.save();
                ctx.translate(r.x+r.w/2, r.y+r.h/2);
                ctx.scale(r.w/2+14, r.h/2+12);
                const fade = ctx.createRadialGradient(0,0,.25,0,0,1);
                fade.addColorStop(0,'rgba(0,0,0,.87)');
                fade.addColorStop(.65,'rgba(0,0,0,.72)');
                fade.addColorStop(1,'rgba(0,0,0,0)');
                ctx.globalAlpha = 1; ctx.fillStyle = fade; ctx.fillRect(-1,-1,2,2);
                ctx.restore();
            });
            ctx.restore();
        }

        function drawSky(t, water, mobile) {
            // Unwrap the night around midnight; clamp API twilight differences at either end.
            const midpoint = (daylightStart+daylightEnd)/2;
            const nightHour = hour < midpoint ? hour+24 : hour;
            const phase = Math.max(0,Math.min(1,night
                ? (nightHour-daylightEnd)/(24-daylightEnd+daylightStart)
                : (hour-daylightStart)/(daylightEnd-daylightStart)));
            const cx = width*(mobile ? .78+.14*phase : .53+.38*phase);
            const cy = lastVoyage !== null ? height*.20 : 18+(1-Math.sin(Math.PI*Math.min(1,phase)))*25;
            const obscured = sky === 'overcast' || rain || snow || fog;
            const glow = ctx.createRadialGradient(cx,cy,2,cx,cy,44);
            glow.addColorStop(0, night ? 'rgba(184,161,119,.11)' : 'rgba(203,158,91,.15)');
            glow.addColorStop(1,'rgba(203,158,91,0)');
            ctx.globalAlpha = obscured ? .3 : 1; ctx.fillStyle = glow;
            ctx.fillRect(cx-44,cy-44,88,88);
            ctx.save(); ctx.translate(cx,cy);
            if (night) {
                path('M4 -9C-10 -7 -10 9 3 10C-3 5 -2 -3 4 -9Z','#bda47a',obscured?.23:.7,.65,'#aa916a');
            } else {
                ellipse(0,0,8,8,obscured?.2:.55,'#c8a16b',.6);
                ellipse(0,0,11,10,obscured?.07:.12,null,.45);
            }
            ctx.restore();
            // Broken, warm horizontal strokes follow the light down to the water.
            for (let i=0;i<14;i++) {
                const py = water+2+i*(height-water-3)/15;
                const px = cx+Math.sin(t*.6+i*2)*3;
                const span = (3+i*.65)*(1+.2*Math.sin(t*.7+i));
                line([[px-span,py],[px+span,py]],(obscured?.07:.28)*(1-i/18),.7,night?'#b49a71':'#c49b61');
            }
            const cloudy = sky === 'clouds' || sky === 'overcast' || rain || snow;
            if (cloudy) {
                const heavy = sky === 'overcast' || rain || snow;
                const count = heavy ? 8 : 4;
                const contrast = lightMode ? 1.55 : 1;
                for (let i=0;i<count;i++) {
                    const travel = t*(1+wind*.17);
                    const x = ((seeded(i+920)*width+travel)%(width+160))-80;
                    const y = 17+seeded(i+930)*(water*.43);
                    const size = 32+seeded(i+940)*55;
                    ctx.save(); ctx.translate(x,y); ctx.scale(size/65,.65+seeded(i+950)*.3);
                    path('M-58 7Q-49 -2 -36 0Q-34 -11 -22 -10Q-14 -25 1 -17Q13 -21 21 -9Q40 -11 44 0Q57 -1 64 7', null, (heavy ? .22 : .32)*contrast, .7);
                    path('M-50 11Q-19 14 -4 11T53 12M-26 17Q-7 19 22 17',null, (heavy ? .12 : .18)*contrast, .55);
                    ctx.restore();
                }
            }
            if (sky === 'wind' || wind > 8) for (let i=0;i<5;i++) {
                const x = ((t*(12+wind)+i*width/4)%(width+130))-100;
                const y = 28+seeded(i+1700)*water*.55;
                path(`M${x} ${y}q24 -3 45 0t23 -2`,null,.15,.55);
            }
        }

        function drawWeather(t, water) {
            const count = Math.round(width * (snow ? .11 : storm ? .15 : sky === 'drizzle' ? .025 : .055));
            if (rain || snow) for (let i = 0; i < count; i++) {
                const depth = seeded(i + 700);
                const fall = t * (snow ? 9 + depth*14 : (storm ? 95 : 55) + depth*45);
                const bottom = snow ? height : water;
                const y = (seeded(i+800)*bottom + fall) % bottom;
                const drift = snow ? -crosswind*.65*t + (4+depth*5)*Math.sin(t*(.56+depth*.37)+i) : fall*(.12+wind*.046);
                const x = ((seeded(i+600)*width - drift) % width + width) % width;
                const fade = Math.min(1, y/9, (bottom-y)/9, x/20, (width-x)/20);
                if (snow) {
                    const r = .52 + depth*depth*1.38;
                    const alpha = fade * (.25 + depth*.56);
                    if (depth > .63) ellipse(x, y, r*1.52, r*1.61, alpha*.18, ink, 0);
                    ellipse(x, y, r, r*1.09, alpha * (lightMode ? .68 : .86), ink, 0);
                } else {
                    const length = (storm ? 7 : 4) + depth*3;
                    line([[x,y],[x-length*(.12+wind*.046), y+length]],
                        fade*(.18+depth*.23), storm ? .82 : .65);
                }
            }
            if (!fog) return;
            // Diffuse banks fade into the page, with the closer mist obscuring the hull.
            for (let i = 0; i < 7; i++) {
                const cx = width*(.04 + i*.15 + .045*Math.sin(t*.15+i));
                const cy = water*(.46 + .44*seeded(i+12)) + Math.sin(t*.28+i)*4;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.scale(width*.245, 12+seeded(i+45)*18);
                const bank = ctx.createRadialGradient(0,0,0,0,0,1);
                bank.addColorStop(0, ink);
                bank.addColorStop(1, ink+'00');
                ctx.globalAlpha = .085;
                ctx.fillStyle = bank;
                ctx.fillRect(-1,-1,2,2);
                ctx.restore();
            }
            const veil = ctx.createLinearGradient(0, water*.22, 0, water+12);
            veil.addColorStop(0, paper+'00');
            veil.addColorStop(1, paper);
            ctx.fillStyle = veil;
            ctx.globalAlpha = .48;
            ctx.fillRect(0,0,width,height);
            // Dissolve the outer edges of the mist into both page themes.
            const edge = ctx.createLinearGradient(0, 0, width, 0);
            edge.addColorStop(0, paper);
            edge.addColorStop(.16, paper+'00');
            edge.addColorStop(.84, paper+'00');
            edge.addColorStop(1, paper);
            ctx.globalAlpha = 1;
            ctx.fillStyle = edge;
            ctx.fillRect(0,0,width,height);
        }

        function draw() {
            if (!width) return;
            if (lastMinute !== Math.floor(Date.now()/60000)) environment();
            const t = motion.matches ? 0 : elapsed;
            ctx.clearRect(0,0,width,height);
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const mobile = matchMedia('(max-width: 680px)').matches;
            const halfBoat = 137*scale;
            const anchor = card?.closest('.inertia-scene') ? width * .74
                : mobile ? width*.52 : Math.max(width*.70,textRight+halfBoat+20);
            let x = Math.min(width-halfBoat-12,anchor) + Math.sin(t*.075)*Math.min(8,width*.008);
            if (lastVoyage !== null) {
                const passed = performance.now() - lastVoyage;
                const progress = motion.matches ? (passed >= 10000 ? 1 : 0) : Math.max(0, Math.min(1, passed / 10000));
                const start = mobile ? width*.70 : width*.48;
                x = start + (width - start + 320*scale)*progress;
            }
            const water = lastVoyage !== null ? height*.80 : mobile ? Math.min(height-18,Math.max(height*.87,textBottom+100*scale+9)) : height*.80;
            drawSky(t, water, mobile);
            if (lastVoyage !== null || card?.closest('.inertia-scene')) shore?.hide();
            else shore?.paint(ctx, {width, height, water, t, night, fog, snow, ink, paper, light: lightMode,
                mobile, textRight, boatX: Math.min(width-halfBoat-12,anchor), halfBoat});
            const sea = Math.min(1, wind/16 + (storm ? .65 : 0));
            const amplitude = (.7 + 5.2*sea)*scale;
            // Sample the same travelling swell under both ends of the hull and the wake.
            const swell = dx => amplitude * (
                .74*Math.sin(dx/(116*scale) + t*1.18) +
                .26*Math.sin(dx/(49*scale) + t*1.92));
            const span = 99*scale;
            const bow = swell(span), stern = swell(-span);
            const bob = motion.matches ? 0 : (bow+stern+2*swell(0))/4;
            const angle = motion.matches ? 0 : Math.atan2(bow-stern, 2*span);
            const waterline = dx => water + bob + dx*Math.sin(angle);
            for (let i=0;i<69;i++) {
                const px = seeded(i+1)*width;
                const py = water-3+seeded(i+90)*(height-water-2);
                const fade = Math.sin(Math.PI*px/width);
                const len = 3+seeded(i+180)*22;
                const drift = Math.sin(t*.36+i)*2;
                const lift = swell(px-x) + sea*2*Math.sin(t*2+i);
                line([[px+drift,py+lift],[px+len+drift,py+lift-.3]],fade*(.14+seeded(i+15)*.28),.65);
            }
            // Short breaking crests outside the hull, higher in rough weather.
            for (let i=0; i<Math.ceil(width/32); i++) {
                const px = i*32 + 8*Math.sin(i*7+t);
                const y = water + swell(px-x) + seeded(i+31)*9;
                const rise = (2+seeded(i+25)*4)*sea;
                path(`M${px} ${y}q7 0 12 ${-rise}q4 ${rise} 15 ${rise}`, null,
                    .66*sea*Math.sin(Math.PI*i*32/width), .85);
            }
            for(let i=0;i<9;i++) {
                const sx = x-120*scale-i*11;
                const sy = waterline(-112*scale)+(swell(sx-x)-stern)*i/9+2+i*.7;
                path(`M${sx} ${sy}q-18 ${-2-sea*3} -32 1`,null,.52*(1-i/10),.75);
            }
            if (night) {
                for(let column=0;column<8;column++) for(let row=0;row<5;row++) {
                    const i=column*5+row;
                    const px=x+(-101+column*28)*scale+Math.sin(t*.8+i)*(2+row*sea);
                    const py=waterline(px-x)+4+row*(height-water-8)/4+seeded(i+300)*1.6;
                    const length=(9+seeded(i+400)*9)*(1-row*.12)*scale;
                    line([[px-length/2,py],[px+length/2,py]],.63*(1-row*.16),1,'#b49463');
                }
            }
            ctx.save();
            ctx.translate(x,water+bob); ctx.rotate(angle); ctx.scale(scale,scale); ctx.translate(-143,-94);
            boat(t); ctx.restore();
            drawWeather(t, water);
            softenLettering();
            // The flock traverses the complete sky, including the clock on the left.
            const progress = Math.min(1,Math.max(0,(elapsed-flight)/8));
            const burst = Math.sin(progress*Math.PI);
            for(let i=0;lastVoyage === null && i<6;i++) {
                if(i>2 && burst<.04) continue;
                const travel = (t*(13+wind*.4)+i*width*.31)%(width+70);
                const gx = travel-35;
                const gy = 20+(i%3)*17+Math.sin(t*.45+i)*9-burst*(12+i*2);
                const wing = Math.sin(t*(burst>.1?8:3.2)+i*2)*2;
                const size = i>2?2.8:3.7;
                path(`M${gx-size*2} ${gy+wing}q${size} -3 ${size*2} 0q${size} -3 ${size*2} ${wing}`,null,i>2?burst*.62:.62,.8);
            }
            snowbank?.paint(ctx, width, height, t, !lightMode, crosswind);
            if (document.documentElement.dataset.anatomy === 'on') {
                const styles = getComputedStyle(document.documentElement);
                const accent = styles.getPropertyValue('--anatomy-accent').trim() || '#8a5141';
                const draftingInk = styles.getPropertyValue('--anatomy-ink').trim() || ink;
                ctx.save();
                ctx.globalAlpha = 1;
                ctx.setLineDash([3, 4]);
                line([[Math.max(mobile ? 8 : textRight + 12, x - 150 * scale), water],
                    [Math.min(width - 8, x + 150 * scale), water]], .6, .7, draftingInk);
                ctx.setLineDash([]);
                const points = [];
                const start = Math.max(mobile ? 8 : textRight + 12, x - 240 * scale);
                const end = Math.min(width - 8, x + 240 * scale);
                for (let px = start; px <= end; px += 2) points.push([px, water + swell(px - x)]);
                if (points.length) line(points, .9, 1, accent);
                line([[x-span,water+stern],[x+span,water+bow]], .8, .7, accent);
                for (const dx of [-span, 0, span]) {
                    const y = water + swell(dx);
                    line([[x+dx-3,y],[x+dx+3,y]], 1, .8, accent);
                    line([[x+dx,y-3],[x+dx,y+3]], 1, .8, accent);
                }
                // Exaggerate vertical displacement only. Both component frequencies and phase are live.
                const magnification = Math.max(1, Math.min(18, 11 / Math.max(.1, amplitude)));
                const primary = [], secondary = [];
                for (let px = start; px <= end; px += 2) {
                    const dx = px - x;
                    primary.push([px, water + amplitude * .74 * Math.sin(dx/(116*scale) + t*1.18) * magnification]);
                    secondary.push([px, water + amplitude * .26 * Math.sin(dx/(49*scale) + t*1.92) * magnification]);
                }
                if (primary.length) line(primary, .8, .75, accent);
                ctx.setLineDash([2, 3]);
                if (secondary.length) line(secondary, .5, .65, draftingInk);
                ctx.setLineDash([]);
                ctx.font = '9px monospace';
                ctx.fillStyle = draftingInk;
                ctx.globalAlpha = 1;
                ctx.textAlign = 'right';
                ctx.fillText('A ' + amplitude.toFixed(2) + 'px  φ ' + (t*1.18 % (Math.PI*2)).toFixed(2)
                    + 'rad  y×' + magnification.toFixed(1) + '  θ ' + (angle*180/Math.PI).toFixed(2) + '°', width-8, height-3);
                ctx.restore();
            }
            const pitchMargin = Math.abs(Math.sin(angle))*137*scale;
            button.style.left=`${x-137*scale}px`;
            button.style.top=`${water+bob-94*scale-pitchMargin}px`;
            button.style.width=`${274*scale}px`;
            button.style.height=`${96*scale+2*pitchMargin}px`;
            const funnelX=-22*scale, funnelY=-80*scale;
            perch.style.left=`${x+funnelX*Math.cos(angle)-funnelY*Math.sin(angle)-7}px`;
            perch.style.top=`${water+bob+funnelX*Math.sin(angle)+funnelY*Math.cos(angle)}px`;
            ctx.globalAlpha=1;
        }
        function tick(now) {
            frame=0;
            if(document.hidden || !visible || motion.matches) { lastFrame=0; return; }
            if(lastFrame && now-lastFrame<1000/30) { frame=requestAnimationFrame(tick); return; }
            if(lastFrame) elapsed+=Math.min((now-lastFrame)/1000,.1);
            lastFrame=now;
            draw(); frame=requestAnimationFrame(tick);
        }
        function resume() {
            cancelAnimationFrame(frame); frame=0; lastFrame=0;
            draw();
            if(!document.hidden && visible && !motion.matches) frame=requestAnimationFrame(tick);
        }
        function resize() {
            width=host.clientWidth; height=host.clientHeight;
            const ratio=Math.min(devicePixelRatio||1,2);
            canvas.width=Math.round(width*ratio); canvas.height=Math.round(height*ratio);
            ctx.setTransform(ratio,0,0,ratio,0,0);
            measureLettering();
            const availableWidth = Math.max(0,width-textRight-75);
            scale=Math.min(.94, .61+Math.max(0,width-330)*.00075, Math.max(.61,availableWidth/274));
            draw();
        }
        button.addEventListener('click',()=>{
            window.dispatchEvent(new CustomEvent('parzi:ferry'));
            flight=elapsed;
            if(motion.matches) {
                // A fixed airborne pose acknowledges activation without motion.
                flight=elapsed-4; draw();
                setTimeout(()=>{flight=-100;draw();},1200);
            }
        });
        window.addEventListener('parzi:nastenka-scene', event => {
            clearTimeout(voyageTimer);
            lastVoyage = event.detail?.active ? performance.now() : null;
            if (lastVoyage !== null) {
                const voyage = lastVoyage;
                voyageTimer = setTimeout(() => {
                    if (lastVoyage === voyage && motion.matches) draw();
                }, 10000);
            }
            lastMinute = -1;
            environment();
            resize();
            resume();
        });
        window.addEventListener('parzi:anatomy', () => draw());
        const sizing = new ResizeObserver(resize);
        sizing.observe(host);
        const readout = card?.querySelector('.time-weather-container');
        if (readout) {
            sizing.observe(readout);
            new MutationObserver(()=>{measureLettering();draw();}).observe(readout,{childList:true,characterData:true,subtree:true});
        }
        document.fonts?.ready.then(()=>{measureLettering();draw();});
        new MutationObserver(()=>{environment();draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','data-retro','style']});
        if(card) new MutationObserver(()=>{environment();draw();}).observe(card,{attributes:true,attributeFilter:['class','data-wind-speed','data-wind-degrees','data-weather-period','data-sky','data-preview-time']});
        // A tall snowman can still be in view after the ferry scrolls offscreen.
        const inView = new Set([host]);
        const visibility = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (entry.target !== host && entry.target !== snowbank?.layer) continue;
                if (entry.isIntersecting) inView.add(entry.target);
                else inView.delete(entry.target);
            }
            visible = inView.size > 0;
            resume();
        });
        visibility.observe(host);
        document.addEventListener('visibilitychange',resume);
        motion.addEventListener('change',resume);
        // Static reduced-motion scenes still follow Istanbul daylight and updated weather.
        setInterval(()=>{if(!document.hidden && visible && motion.matches) {environment();draw();}},60000);
        environment(); resize(); resume();
        loadShore();
    }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
    else init();
})();
