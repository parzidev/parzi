// Small, scoped glTF renderer for the portfolio raven. No shared animation loop.
(function () {
    'use strict';
    const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function multiply(a, b) {
        const out = new Float32Array(16);
        for (let c = 0; c < 4; c++)
            for (let r = 0; r < 4; r++) {
                for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
            }
        return out;
    }
    function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
        const [x, y, z, w] = q,
            m = identity();
        m[0] = (1 - 2 * y * y - 2 * z * z) * s[0];
        m[1] = (2 * x * y + 2 * w * z) * s[0];
        m[2] = (2 * x * z - 2 * w * y) * s[0];
        m[4] = (2 * x * y - 2 * w * z) * s[1];
        m[5] = (1 - 2 * x * x - 2 * z * z) * s[1];
        m[6] = (2 * y * z + 2 * w * x) * s[1];
        m[8] = (2 * x * z + 2 * w * y) * s[2];
        m[9] = (2 * y * z - 2 * w * x) * s[2];
        m[10] = (1 - 2 * x * x - 2 * y * y) * s[2];
        m[12] = t[0];
        m[13] = t[1];
        m[14] = t[2];
        return m;
    }
    const rotation = (axis, angle) => {
        const q = [0, 0, 0, Math.cos(angle / 2)];
        q[axis] = Math.sin(angle / 2);
        return trs(undefined, q);
    };
    class RavenRenderer {
        // Facing runs from 0 (right) to 1 (left). Store the initial velocity
        // so a second turn can brake the first one without a jump.
        static sampleTurn(turn, time) {
            const age = Math.max(0, (time - turn.startedAt) / 1000);
            if (age >= 0.8) return { facing: turn.goal, velocity: 0 };
            const rate = 10;
            const offset = turn.from - turn.goal;
            const slope = turn.velocity + rate * offset;
            const decay = Math.exp(-rate * age);
            return {
                facing: turn.goal + (offset + slope * age) * decay,
                velocity: (turn.velocity - rate * slope * age) * decay,
            };
        }

        static turnToward(previous, direction, time) {
            const goal = direction === 'left' ? 1 : 0;
            if (previous?.goal === goal) return previous;
            const pose = previous ? RavenRenderer.sampleTurn(previous, time) : { facing: goal, velocity: 0 };
            return { goal, from: pose.facing, velocity: pose.velocity, startedAt: time };
        }

        // Pure choreography; transition ages use the controller's existing timings.
        static samplePose({ motion = 'perched', time = 0, motionAt = 0, flightAt = motionAt,
            vx = 0, vy = 0, distanceToPerch, gesture, facing = 0, danceBeat, reducedMotion = false } = {}) {
            const smooth = value => { const x = Math.max(0, Math.min(1, value)); return x * x * (3 - 2 * x); };
            const age = Math.max(0, (time - motionAt) / 1000);
            const airborne = ['flight', 'approach', 'takeoff'].includes(motion);
            const flight = motion === 'takeoff' ? smooth(age / 0.28)
                : motion === 'landing' ? 1 - smooth(age / 0.34) : airborne ? 1 : 0;
            const speed = Math.hypot(vx, vy);
            const brake = motion === 'landing' ? 1 : motion === 'approach'
                ? Number.isFinite(distanceToPerch) ? 1 - smooth((distanceToPerch - 3) / 85)
                    : 1 - smooth(speed / 120) : 0;
            const gestureAge = gesture ? (time - gesture.at) / 1000 : -1;
            const envelope = (duration, attack, release) => gestureAge < 0 ? 0
                : smooth(gestureAge / attack) * (1 - smooth((gestureAge - duration + release) / release));
            const reach = gesture?.kind === 'reach' ? envelope(0.9, 0.28, 0.4) : 0;
            const look = gesture?.kind === 'look-up' ? envelope(1.6, 0.35, 0.45) : 0;
            const watching = gesture?.kind === 'watch-window' ? envelope(1.6, 0.35, 0.45) : 0;
            const peck = gesture?.kind === 'tap-window' ? envelope(0.6, 0.22, 0.32) : 0;
            const sleep = motion === 'perched' && gesture?.kind === 'sleep' && gestureAge >= 0 ? (reducedMotion ? 1 : smooth(gestureAge / 1.2)) : 0;
            const pick = motion === 'perched' && gesture?.kind === 'pick' ? envelope(0.65, 0.3, 0.35) : 0;
            const elapsed = Math.max(0, (time - flightAt) / 1000);
            // Three deliberate strokes, then a held glide. A faster power stroke
            // and slower recovery avoid a metronomic sine-wave silhouette.
            const cycle = elapsed % 4.8;
            const beat = (elapsed / 0.62) % 1;
            const stroke = beat < 0.38 ? smooth(beat / 0.38) : 1 - smooth((beat - 0.38) / 0.62);
            const beating = 1 - smooth((cycle - 1.8) / 0.45) + smooth((cycle - 4.35) / 0.45);
            const cruiseWing = (0.98 - 1.68 * stroke) * beating + 0.22 * (1 - beating);
            const wing = flight * ((1 - brake) * cruiseWing + brake * 0.72);
            const recovery = (1 - stroke) * beating * (1 - brake);
            const idleAge = Math.max(0, age - (motion === 'landing' ? 0.34 : 0));
            // One slow attention shift, a hold, then return; no constant head twitch.
            const attentionAge = idleAge % 11.7;
            const attention = smooth((attentionAge - 4.2) / 0.65) * (1 - smooth((attentionAge - 6.1) / 0.9));
            const quiet = 1 - flight;
            const explicit = reach || look || watching || peck || sleep || pick;
            // A single grooming phrase fits even the shortest ordinary perch.
            // The landing timestamp selects alternate visits, never individual frames.
            const dancing = Number.isFinite(danceBeat) && !explicit && !reducedMotion;
            const groomEligible = !dancing && motion === 'perched' && Math.floor(motionAt / 1000) % 2 === 0;
            const gesturePriority = gesture && gesture.at >= motionAt && gestureAge >= 0
                ? 1 - smooth(gestureAge / 0.16) : 1;
            const groom = groomEligible ? smooth((age - 0.85) / 0.65)
                * (1 - smooth((age - 2.65) / 0.7)) * gesturePriority : 0;
            const groomWing = groomEligible ? smooth((age - 1.2) / 0.65)
                * (1 - smooth((age - 2.55) / 0.55)) * gesturePriority : 0;
            const brush = smooth((age - 1.85) / 0.25) * (1 - smooth((age - 2.2) / 0.3));
            const nearSide = facing < 0.5 ? 1 : -1;
            const compression = motion === 'landing' ? Math.sin(Math.PI * Math.min(1, age / 0.34)) ** 2 * 0.045 : 0;
            const pose = {
                flight, brake, wing, recovery,
                tuck: flight * (1 - Math.max(brake, reach)),
                pitch: -flight * 0.3 * (1 - brake),
                lift: flight * 0.3 * (1 - brake),
                head: flight * 0.19 * (1 - brake) + quiet * (look * 0.48 - peck * 0.56 + (explicit ? 0 : attention * 0.1) * (1 - groom)) - groom * (0.43 + brush * 0.12) - sleep * 0.55 - pick * 0.85,
                headYaw: quiet * (watching * 0.32 + (explicit ? 0 : attention * 0.18) * (1 - groom)) - nearSide * (groom * (2.12 + brush * 0.12) + sleep * 2.24),
                tail: flight * (0.12 + brake * 0.32 + reach * 0.18),
                breath: quiet * Math.sin(time / 1000 * 2.2) * 0.004,
                compression, groomWing: Math.max(groomWing, sleep), nearSide,
            };
            if (reducedMotion) return { flight: airborne ? 1 : 0, brake: 0,
                wing: airborne ? 0.22 : 0, recovery: 0, tuck: airborne ? 1 : 0,
                pitch: airborne ? -0.3 : 0, lift: airborne ? 0.3 : 0,
                head: sleep ? -0.55 : airborne ? 0.19 : 0, headYaw: sleep ? -nearSide * 2.24 : 0, tail: airborne ? 0.12 : 0, breath: 0, compression: 0, groomWing: sleep ? 1 : 0, nearSide };
            if (dancing && (motion === 'perched' || motion === 'flight')) {
                const phase = Math.PI * danceBeat;
                const down = (0.5 + 0.5 * Math.cos(phase * 2)) ** 2;
                const sway = Math.sin(phase);
                if (motion === 'perched') {
                    // The feet stay planted. Head leads the dip, wings lift on the rebound.
                    pose.head = 0.09 - 0.46 * down;
                    pose.headYaw = 0.32 * sway;
                    pose.compression = 0.045 * down;
                    pose.wing = 0.06 + 0.33 * (1 - down) * (0.65 + 0.35 * Math.cos(phase / 2));
                    pose.tail = 0.19 * Math.sin(phase * 2 - 0.5);
                } else {
                    pose.head -= 0.16 * down;
                    pose.tail += 0.12 * sway;
                }
            }
            return pose;
        }

        constructor(canvas, { onFailure = () => {} } = {}) {
            this.canvas = canvas;
            this.onFailure = onFailure;
            this.disposed = false;
            this.turn = null;
            this.resources = [];
            this.lost = (event) => {
                event.preventDefault();
                this.fail(new Error('Raven WebGL context lost'));
            };
            canvas.addEventListener('webglcontextlost', this.lost);
            this.ready = this.load().catch((error) => {
                this.fail(error);
                return false;
            });
        }
        fail(error) {
            if (this.disposed) return;
            this.dispose();
            this.onFailure(error);
        }
        dispose() {
            this.disposed = true;
            this.canvas.removeEventListener('webglcontextlost', this.lost);
            const gl = this.gl;
            if (gl) {
                for (const buffer of this.resources) gl.deleteBuffer(buffer);
                if (this.program) gl.deleteProgram(this.program);
            }
            this.resources = [];
        }
        async load() {
            const gl = this.canvas.getContext('webgl', {
                alpha: true,
                antialias: true,
                premultipliedAlpha: false,
                preserveDrawingBuffer: true,
            });
            if (!gl) throw new Error('WebGL unavailable');
            this.gl = gl;
            const response = await fetch('images/raven-b.glb?v=827b6d9d71');
            if (!response.ok) throw new Error('Raven model HTTP ' + response.status);
            const data = await response.arrayBuffer();
            if (this.disposed) return false;
            const header = new DataView(data);
            if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2)
                throw new Error('Invalid raven GLB');
            let json, binary;
            for (let offset = 12; offset < data.byteLength;) {
                const length = header.getUint32(offset, true),
                    type = header.getUint32(offset + 4, true);
                if (type === 0x4e4f534a)
                    json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, offset + 8, length)));
                if (type === 0x004e4942) binary = data.slice(offset + 8, offset + 8 + length);
                offset += 8 + length;
            }
            if (!json || !binary) throw new Error('Incomplete raven model');
            this.model = json;
            const shader = (type, source) => {
                const s = gl.createShader(type);
                gl.shaderSource(s, source);
                gl.compileShader(s);
                if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                    const log = gl.getShaderInfoLog(s);
                    gl.deleteShader(s);
                    throw new Error(log);
                }
                return s;
            };
            const vertex = shader(
                gl.VERTEX_SHADER,
                `attribute vec3 position; attribute vec3 normal; attribute vec4 color;
                uniform mat4 model; uniform mat4 projection; varying vec3 n; varying vec4 c;
                void main(){n=normalize(mat3(model)*normal); c=color; gl_Position=projection*model*vec4(position,1.0);}`,
            );
            const fragment = shader(
                gl.FRAGMENT_SHADER,
                `precision mediump float; varying vec3 n; varying vec4 c; uniform vec4 base;
                void main(){vec3 normal=normalize(n); float light=0.65+0.65*max(0.0,dot(normal,normalize(vec3(-0.3,0.8,1.0))));
                float sheen=pow(max(0.0,dot(reflect(-normalize(vec3(-0.3,0.8,1.0)),normal),vec3(0.0,0.0,1.0))),22.0);
                gl_FragColor=vec4(base.rgb*c.rgb*light+vec3(0.035,0.04,0.045)*sheen,base.a*c.a);
                gl_FragColor.rgb=pow(max(gl_FragColor.rgb,vec3(0.0)),vec3(1.0/2.2));}`,
            );
            const program = gl.createProgram();
            this.program = program;
            gl.attachShader(program, vertex);
            gl.attachShader(program, fragment);
            gl.linkProgram(program);
            gl.deleteShader(vertex);
            gl.deleteShader(fragment);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS))
                throw new Error(gl.getProgramInfoLog(program));
            this.locations = {};
            for (const name of ['position', 'normal', 'color'])
                this.locations[name] = gl.getAttribLocation(program, name);
            for (const name of ['model', 'projection', 'base'])
                this.locations[name] = gl.getUniformLocation(program, name);
            const buffer = (target, array) => {
                const b = gl.createBuffer();
                this.resources.push(b);
                gl.bindBuffer(target, b);
                gl.bufferData(target, array, gl.STATIC_DRAW);
                return b;
            };
            const types = {
                5120: Int8Array,
                5121: Uint8Array,
                5122: Int16Array,
                5123: Uint16Array,
                5125: Uint32Array,
                5126: Float32Array,
            };
            const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
            const accessor = (index) => {
                const a = json.accessors[index],
                    view = json.bufferViews[a.bufferView],
                    Type = types[a.componentType],
                    size = sizes[a.type];
                if (!Type || !view || a.sparse) throw new Error('Unsupported raven accessor');
                const stride = view.byteStride || size * Type.BYTES_PER_ELEMENT;
                const values = new Type(a.count * size);
                for (let i = 0; i < a.count; i++)
                    values.set(
                        new Type(binary, (view.byteOffset || 0) + (a.byteOffset || 0) + i * stride, size),
                        i * size,
                    );
                return { values, size, count: a.count, type: a.componentType, normalized: !!a.normalized };
            };
            this.meshes = (json.meshes || []).map((mesh) =>
                mesh.primitives.map((p) => {
                    if (p.mode !== undefined && p.mode !== 4) throw new Error('Raven requires triangles');
                    const attributes = {};
                    for (const [name, semantic] of Object.entries({
                        position: 'POSITION',
                        normal: 'NORMAL',
                        color: 'COLOR_0',
                    })) {
                        if (p.attributes[semantic] !== undefined) {
                            const a = accessor(p.attributes[semantic]);
                            attributes[name] = { ...a, buffer: buffer(gl.ARRAY_BUFFER, a.values) };
                        }
                    }
                    if (!attributes.position || !attributes.normal)
                        throw new Error('Raven requires positions and normals');
                    let indices;
                    if (p.indices !== undefined) {
                        indices = accessor(p.indices);
                        if (indices.type === 5125 && !gl.getExtension('OES_element_index_uint'))
                            throw new Error('Raven index type unsupported');
                        indices.buffer = buffer(gl.ELEMENT_ARRAY_BUFFER, indices.values);
                    }
                    return {
                        attributes,
                        indices,
                        base: json.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor || [
                            0.12, 0.13, 0.15, 1,
                        ],
                    };
                }),
            );
            this.loaded = true;
            return true;
        }
        draw({
            motion = 'perched',
            time = Date.now(),
            motionAt = 0,
            direction = 'right',
            turn,
            bank = 0,
            vx = 0,
            vy = 0,
            gesture,
            danceBeat,
            distanceToPerch,
            reducedMotion = false,
        } = {}) {
            if (!this.loaded || this.disposed) return false;
            const gl = this.gl;
            this.turn = turn || RavenRenderer.turnToward(this.turn, direction, time);
            const facing = reducedMotion ? this.turn.goal : RavenRenderer.sampleTurn(this.turn, time).facing;
            const yaw = 0.38 + facing * (Math.PI - 0.76);
            if (motion === 'takeoff' && this.flightMotionAt !== motionAt) {
                this.flightMotionAt = motionAt;
                this.flightAt = motionAt;
            }
            if (this.flightAt === undefined || ['perched', 'landing'].includes(this.previousMotion))
                this.flightAt = motionAt;
            this.previousMotion = motion;
            const pose = RavenRenderer.samplePose({ motion, time, motionAt, flightAt: this.flightAt,
                vx, vy, gesture, facing, danceBeat, distanceToPerch, reducedMotion });
            const { flight, wing } = pose;
            const roll = reducedMotion || !Number.isFinite(bank) ? 0 : Math.max(-1, Math.min(1, bank / 13));
            const width = this.canvas.clientWidth || 72,
                height = this.canvas.clientHeight || width;
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            if (
                this.canvas.width !== Math.round(width * ratio) ||
                this.canvas.height !== Math.round(height * ratio)
            ) {
                this.canvas.width = Math.round(width * ratio);
                this.canvas.height = Math.round(height * ratio);
            }
            gl.viewport(0, 0, this.canvas.width, this.canvas.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.DEPTH_TEST);
            gl.disable(gl.CULL_FACE);
            gl.useProgram(this.program);
            // Feet keep the glyph anchor while the flight silhouette gains wing clearance.
            const projection = identity(),
                scale = 36 - flight * (4 + 8 * Math.abs(Math.sin(yaw)));
            const footX = 40.5 - 9 * facing;
            projection[0] = (2 * scale) / 72;
            projection[5] = (2 * scale) / 72;
            projection[10] = -0.2;
            projection[12] = (2 * footX) / 72 - 1;
            projection[13] = 1 - (2 * 67.75) / 72;
            gl.uniformMatrix4fv(this.locations.projection, false, projection);
            const orientation = multiply(
                rotation(0, 0.1),
                multiply(rotation(1, yaw), rotation(2, pose.pitch)),
            );
            const root = multiply(multiply(trs([0, pose.lift, 0]), orientation), trs([-0.12, 0, 0]));
            const visit = (index, parent) => {
                const node = this.model.nodes[index];
                const openWing = node.name === 'FlightWingL' || node.name === 'FlightWingR';
                const foldedWing = node.name === 'WingL' || node.name === 'WingR';
                const nodeScale = openWing
                    ? [flight, flight, flight]
                    : foldedWing
                      ? [1 - flight, 1 - flight, 1 - flight]
                      : node.scale;
                let local = node.matrix
                    ? new Float32Array(node.matrix)
                    : trs(node.translation, node.rotation, nodeScale);
                // Body settles over fixed talons; never translate the entire perched bird.
                if (node.name === 'Body' || node.name === 'Head' || foldedWing || node.name === 'Tail')
                    local = multiply(trs([0, pose.breath - pose.compression, 0]), local);
                let axis = 0,
                    angle = 0;
                if (openWing) {
                    const side = node.name === 'FlightWingL' ? -1 : 1;
                    angle = side * (wing + roll * side * flight * 0.22);
                    local = multiply(local, rotation(1, side * pose.recovery * 0.16 + roll * flight * 0.09));
                }
                if (node.name === 'WingL' || node.name === 'WingR') {
                    const side = node.name === 'WingL' ? 1 : -1;
                    if (side === pose.nearSide) {
                        local = multiply(trs([0, pose.groomWing * 0.025, 0]), local);
                        local = multiply(local, multiply(rotation(0, -side * pose.groomWing * 0.42),
                            rotation(2, -pose.groomWing * 0.24)));
                    }
                    local = multiply(
                        local,
                        multiply(
                            rotation(0, -side * wing),
                            multiply(rotation(1, side * flight * 1.12), rotation(2, -flight * 0.4)),
                        ),
                    );
                    angle = 0;
                }
                if (node.name === 'ForewingL') {
                    axis = 1;
                    angle = flight * 0.2;
                }
                if (node.name === 'ForewingR') {
                    axis = 1;
                    angle = -flight * 0.2;
                }
                if (node.name === 'Head') {
                    axis = 2;
                    angle = pose.head;
                    local = multiply(local, rotation(1, pose.headYaw));
                }
                if (node.name === 'LegL' || node.name === 'LegR') {
                    axis = 2;
                    angle = pose.tuck * -2.3;
                }
                if (node.name === 'Tail') {
                    axis = 2;
                    angle = pose.tail;
                    local = multiply(local, rotation(1, roll * flight * 0.16));
                }
                local = multiply(local, rotation(axis, angle));
                const world = multiply(parent, local);
                if (node.name === 'Head') {
                    // The tip is a vertex of the beak primitive in Head local coordinates.
                    const clip = multiply(projection, world), tip = [0.395, 0.015, 0];
                    const x = clip[12] + tip.reduce((v, n, i) => v + clip[i * 4] * n, 0);
                    const y = clip[13] + tip.reduce((v, n, i) => v + clip[i * 4 + 1] * n, 0);
                    this.beakPoint = { x: (x + 1) * width / 2, y: (1 - y) * height / 2 };
                }
                if (node.mesh !== undefined)
                    for (const primitive of this.meshes[node.mesh]) {
                        gl.uniformMatrix4fv(this.locations.model, false, world);
                        gl.uniform4fv(this.locations.base, primitive.base);
                        for (const name of ['position', 'normal', 'color']) {
                            const a = primitive.attributes[name],
                                location = this.locations[name];
                            if (location < 0) continue;
                            if (a) {
                                gl.bindBuffer(gl.ARRAY_BUFFER, a.buffer);
                                gl.enableVertexAttribArray(location);
                                gl.vertexAttribPointer(location, a.size, a.type, a.normalized, 0, 0);
                            } else {
                                gl.disableVertexAttribArray(location);
                                gl.vertexAttrib4f(location, 1, 1, 1, 1);
                            }
                        }
                        if (primitive.indices) {
                            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, primitive.indices.buffer);
                            gl.drawElements(gl.TRIANGLES, primitive.indices.count, primitive.indices.type, 0);
                        } else gl.drawArrays(gl.TRIANGLES, 0, primitive.attributes.position.count);
                    }
                for (const child of node.children || []) visit(child, world);
            };
            const scene = this.model.scenes[this.model.scene || 0];
            for (const node of scene.nodes) visit(node, root);
            return true;
        }
    }
    window.RavenRenderer = RavenRenderer;
})();
