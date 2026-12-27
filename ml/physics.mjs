import RAPIER from "./vendor/rapier.mjs";
export const OBS = 26;
let ready;
export function initPhysics() {
  return (ready ??= RAPIER.init());
}

// Single-line grotesque glyphs. Every visible stroke is also a convex collider;
// holes remain holes, and narrower letters have correspondingly lower mass.
const paths = {
  a: [".6,0 .6,.67 .15,.67 0,.5 0,.15 .15,0 .6,0"],
  b: ["0,1 0,0 .42,0 .62,.17 .62,.5 .42,.68 0,.68"],
  c: [".6,.6 .43,.72 .16,.72 0,.53 0,.18 .16,0 .43,0 .6,.12"],
  d: [".62,1 .62,0 .18,0 0,.18 0,.5 .18,.68 .62,.68"],
  e: ["0,.37 .6,.37 .6,.55 .44,.72 .18,.72 0,.53 0,.18 .18,0 .46,0 .6,.1"],
  f: [".15,0 .15,.83 .3,1 .5,1", ".0,.64 .46,.64"],
  g: [
    ".62,.7 .62,-.18 .45,-.3 .12,-.3",
    " .62,.67 .18,.67 0,.5 0,.17 .18,0 .62,0",
  ],
  h: ["0,1 0,0", "0,.5 .18,.7 .42,.7 .6,.5 .6,0"],
  i: [".12,0 .12,.68", ".12,.94 .12,.96"],
  j: [".28,.68 .28,-.16 .12,-.3 -.06,-.25", ".28,.94 .28,.96"],
  k: ["0,1 0,0", ".6,.72 0,.28", ".2,.42 .62,0"],
  l: [".08,1 .08,.12 .18,0 .28,0"],
  m: [
    "0,0 0,.7",
    "0,.53 .17,.7 .34,.7 .45,.5 .45,0",
    ".45,.5 .62,.7 .8,.7 .9,.5 .9,0",
  ],
  n: ["0,0 0,.7", "0,.5 .18,.7 .42,.7 .6,.5 .6,0"],
  o: [".18,0 0,.18 0,.53 .18,.72 .43,.72 .62,.53 .62,.18 .43,0 .18,0"],
  p: ["0,-.3 0,.7", "0,.65 .43,.65 .62,.48 .62,.18 .43,0 0,0"],
  q: [".62,-.3 .62,.7", ".62,.65 .18,.65 0,.48 0,.18 .18,0 .62,0"],
  r: ["0,0 0,.7", "0,.48 .2,.7 .43,.7"],
  s: [".58,.62 .43,.72 .16,.72 0,.55 .12,.39 .46,.3 .6,.16 .45,0 .15,0 0,.1"],
  t: [".2,.94 .2,.14 .34,0 .51,0", "0,.65 .48,.65"],
  u: ["0,.7 0,.18 .16,0 .42,0 .6,.2 .6,.7", ".6,.2 .6,0"],
  v: ["0,.7 .3,0 .6,.7"],
  w: ["0,.7 .2,0 .45,.55 .7,0 .9,.7"],
  x: ["0,.7 .6,0", "0,0 .6,.7"],
  y: ["0,.7 .3,.1 .6,.7", ".3,.1 .12,-.3"],
  z: ["0,.7 .6,.7 0,0 .6,0"],
  A: ["0,0 .34,1 .68,0", ".13,.38 .55,.38"],
  B: [
    "0,0 0,1 .43,1 .62,.83 .62,.67 .43,.52 0,.52",
    ".43,.52 .65,.36 .65,.17 .43,0 0,0",
  ],
  C: [".65,.87 .47,1 .2,1 0,.78 0,.22 .2,0 .47,0 .65,.13"],
  D: ["0,0 0,1 .4,1 .67,.75 .67,.25 .4,0 0,0"],
  E: [".62,1 0,1 0,0 .62,0", "0,.51 .5,.51"],
  F: ["0,0 0,1 .62,1", "0,.54 .5,.54"],
  G: [".65,.85 .46,1 .2,1 0,.78 0,.22 .2,0 .65,0 .65,.46 .37,.46"],
  H: ["0,0 0,1", ".67,0 .67,1", "0,.5 .67,.5"],
  I: ["0,1 .42,1", ".21,1 .21,0", "0,0 .42,0"],
  J: [".6,1 .6,.2 .4,0 .18,0 0,.2"],
  K: ["0,0 0,1", ".65,1 0,.4", ".22,.55 .68,0"],
  L: ["0,1 0,0 .6,0"],
  M: ["0,0 0,1 .42,.42 .84,1 .84,0"],
  N: ["0,0 0,1 .7,0 .7,1"],
  O: [".2,0 0,.22 0,.78 .2,1 .48,1 .7,.78 .7,.22 .48,0 .2,0"],
  P: ["0,0 0,1 .45,1 .65,.82 .65,.63 .45,.48 0,.48"],
  Q: [".2,0 0,.22 0,.78 .2,1 .48,1 .7,.78 .7,.22 .48,0 .2,0", ".4,.27 .8,-.12"],
  R: ["0,0 0,1 .45,1 .65,.82 .65,.63 .45,.48 0,.48", ".34,.48 .7,0"],
  S: [".65,.85 .47,1 .2,1 0,.8 .12,.58 .52,.42 .67,.2 .47,0 .18,0 0,.15"],
  T: ["0,1 .75,1", ".375,1 .375,0"],
  U: ["0,1 0,.2 .2,0 .47,0 .67,.2 .67,1"],
  V: ["0,1 .36,0 .72,1"],
  W: ["0,1 .2,0 .5,.7 .8,0 1,1"],
  X: ["0,1 .7,0", "0,0 .7,1"],
  Y: ["0,1 .35,.5 .7,1", ".35,.5 .35,0"],
  Z: ["0,1 .7,1 0,0 .7,0"],
};
function glyph(char) {
  let base = char,
    marks = [];
  const decomposed = char.normalize("NFD");
  if (char === "ı") base = "i";
  else base = decomposed[0];
  let lines = (paths[base] || paths.o).slice();
  if (char === "ı") lines = lines.slice(0, 1);
  if (char === "İ") marks.push(".16,1.22 .18,1.22");
  if (/[öüÖÜ]/.test(char)) marks.push(".12,1.15 .13,1.15", ".48,1.15 .49,1.15");
  if (/[ğĞ]/.test(char)) marks.push(".12,1.16 .3,1.08 .49,1.16");
  if (/[çşÇŞ]/.test(char)) marks.push(".3,0 .37,-.16 .22,-.23");
  lines.push(...marks);
  const chains = lines.map((s) =>
    s
      .trim()
      .split(/\s+/)
      .map((p) => p.split(",").map(Number)),
  );
  const points = chains.flat();
  const minX = Math.min(...points.map((p) => p[0])) - 0.055,
    maxX = Math.max(...points.map((p) => p[0])) + 0.055;
  const minY = Math.min(...points.map((p) => p[1])) - 0.055,
    maxY = Math.max(...points.map((p) => p[1])) + 0.055;
  const scale = 1 / (maxY - minY),
    width = (maxX - minX) * scale,
    polys = [];
  for (const chain of chains)
    for (let k = 1; k < chain.length; k++) {
      let [ax, ay] = chain[k - 1],
        [bx, by] = chain[k];
      const dx = bx - ax,
        dy = by - ay,
        len = Math.hypot(dx, dy),
        nx = (-dy / len) * 0.055,
        ny = (dx / len) * 0.055;
      // Extended ends produce joined strokes and a flat, balanceable i dot.
      const ex = (dx / len) * 0.035,
        ey = (dy / len) * 0.035;
      polys.push(
        [
          [ax - ex + nx, ay - ey + ny],
          [bx + ex + nx, by + ey + ny],
          [bx + ex - nx, by + ey - ny],
          [ax - ex - nx, ay - ey - ny],
        ].map(([x, y]) => [
          (x - (minX + maxX) / 2) * scale,
          (y - (minY + maxY) / 2) * scale,
        ]),
      );
    }
  return { width, height: 1, polygons: polys };
}
const clamp = (n, lo = -1, hi = 1) =>
  Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : 0));
export class Simulation {
  constructor(word = "parzi", { challenge = false } = {}) {
    this.word =
      Array.from(String(word).trim()).slice(0, 12).join("") || "parzi";
    this.challenge = challenge;
    this.shapes = Array.from(this.word, glyph);
    this.motors = 2 * this.shapes.length - 1;
    this.reset();
  }
  reset() {
    if (this.world) this.world.free();
    this.world = new RAPIER.World({ x: 0, y: -9.81 });
    this.world.timestep = 1 / 60;
    this.world.numSolverIterations = 4;
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(1000, 0.1)
        .setTranslation(0, -0.1)
        .setFriction(1.1)
        .setCollisionGroups(0x00010006),
    );
    this.letters = [];
    this.feet = [];
    this.joints = [];
    this.time = 0;
    this.dropped = false;
    let x = 0;
    for (let i = 0; i < this.shapes.length; i++) {
      const shape = this.shapes[i];
      x += shape.width / 2;
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, 0.67)
          .setLinearDamping(0.12)
          .setAngularDamping(0.18),
      );
      for (const poly of shape.polygons) {
        const hull = RAPIER.ColliderDesc.convexHull(
          new Float32Array(poly.flat()),
        );
        if (hull)
          this.world.createCollider(
            hull
              .setDensity(1.8)
              .setFriction(0.75)
              .setCollisionGroups(0x00020005),
            body,
          );
      }
      this.letters.push(body);
      const fw = Math.min(0.48, shape.width * 0.65 + 0.15);
      const foot = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x + 0.035, 0.09)
          .setAngularDamping(0.12),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(fw / 2, 0.065)
          .setDensity(2)
          .setFriction(1.35)
          .setCollisionGroups(0x00020005),
        foot,
      );
      this.feet.push({ body: foot, width: fw, height: 0.13 });
      const joint = this.world.createImpulseJoint(
        RAPIER.JointData.revolute({ x: 0, y: -0.5 }, { x: -0.035, y: 0.08 }),
        body,
        foot,
        true,
      );
      joint.setLimits(-0.85, 0.85);
      joint.setContactsEnabled(false);
      this.joints.push({
        joint,
        a: body,
        b: foot,
        index: i,
        kind: 0,
        action: 0,
      });
      x += shape.width / 2 + 0.1;
    }
    for (let i = 1; i < this.letters.length; i++) {
      const a = this.letters[i - 1],
        b = this.letters[i];
      const span = (b.translation().x - a.translation().x) / 2;
      const joint = this.world.createImpulseJoint(
        RAPIER.JointData.revolute(
          { x: span, y: -0.04 },
          { x: -span, y: -0.04 },
        ),
        a,
        b,
        true,
      );
      joint.setLimits(-0.65, 0.65);
      joint.setContactsEnabled(false);
      this.joints.push({ joint, a, b, index: i, kind: 1, action: 0 });
    }
    this.bead = null;
    this.beadIndex = Array.from(this.word).findIndex(
      (c) => c === "i" || c === "İ",
    );
    if (this.challenge && this.beadIndex >= 0) {
      const carrier = this.letters[this.beadIndex];
      for (const side of [-1, 1]) {
        this.world.createCollider(
          RAPIER.ColliderDesc.ball(0.035)
            .setTranslation(side * 0.105, 0.51)
            .setFriction(0.65)
            .setCollisionGroups(0x00020005),
          carrier,
        );
      }
      const p = carrier.translation();
      this.bead = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p.x, p.y + 0.61)
          .setCcdEnabled(true),
      );
      this.world.createCollider(
        RAPIER.ColliderDesc.ball(0.09)
          .setDensity(0.8)
          .setFriction(0.65)
          .setRestitution(0.04)
          .setCollisionGroups(0x00040003),
        this.bead,
      );
    }
    this.startX = this.centerX();
    this.distance = 0;
    return this.observe();
  }
  centerX() {
    return (
      this.letters.reduce((sum, b) => sum + b.translation().x, 0) /
      this.letters.length
    );
  }
  observe() {
    const out = new Float32Array(this.motors * OBS),
      n = this.letters.length;
    for (let m = 0; m < this.motors; m++) {
      const j = this.joints[m],
        a = j.a,
        b = j.b,
        p = a.translation(),
        v = a.linvel(),
        q = b.translation(),
        w = b.linvel(),
        phase = (2 * Math.PI * j.index) / n;
      const bead = this.bead?.translation();
      out.set(
        [
          Math.sin(this.time * 6),
          Math.cos(this.time * 6),
          Math.sin(phase),
          Math.cos(phase),
          j.kind,
          Math.sin(a.rotation()),
          Math.cos(a.rotation()),
          clamp(p.y / 2),
          clamp(v.x / 3),
          clamp(v.y / 3),
          clamp(a.angvel() / 8),
          Math.sin(b.rotation() - a.rotation()),
          Math.cos(b.rotation() - a.rotation()),
          clamp((b.angvel() - a.angvel()) / 8),
          clamp(q.x - p.x),
          clamp(q.y - p.y),
          clamp(w.x / 3),
          clamp(w.y / 3),
          j.action,
          this.shapes[j.index].width,
          clamp(n / 12, 0, 1),
          this.feet[j.index].body.translation().y < 0.15 ? 1 : 0,
          bead ? clamp(bead.x - p.x) : 0,
          bead ? clamp(bead.y - p.y) : 0,
          this.bead ? 1 : 0,
          clamp(this.distance / 10),
        ],
        m * OBS,
      );
    }
    return out;
  }
  step(actions, onSubstep = null) {
    const before = this.distance;
    let effort = 0;
    for (let m = 0; m < this.motors; m++) {
      const j = this.joints[m],
        action = clamp(actions?.[m]);
      j.action = action;
      effort += action * action;
      j.joint.configureMotorPosition(
        action * (j.kind ? 0.6 : 0.8),
        j.kind ? 160 : 100,
        4.1,
      );
      j.joint.setMotorMaxForce(j.kind ? 12 : 8);
    }
    for (let k = 0; k < 6; k++) {
      this.world.step();
      if (k < 5 && onSubstep) onSubstep();
    }
    this.time += 0.1;
    this.distance = this.centerX() - this.startX;
    if (this.bead) {
      const p = this.bead.translation(),
        a = this.letters[this.beadIndex].translation();
      if (p.y < a.y + 0.22 || Math.abs(p.x - a.x) > 0.65) this.dropped = true;
    }
    const invalid =
      !Number.isFinite(this.distance) ||
      this.letters.some((b) => b.translation().y < -0.8);
    const done = this.dropped || invalid;
    return {
      obs: this.observe(),
      reward:
        (this.distance - before) * 10 -
        (0.0003 * effort) / this.motors +
        (this.bead && !this.dropped ? 0.02 : 0) -
        (done ? 3 : 0),
      done,
    };
  }
  frame() {
    return {
      letters: this.letters.map((b, i) => ({
        char: Array.from(this.word)[i],
        ...b.translation(),
        angle: b.rotation(),
        ...this.shapes[i],
      })),
      feet: this.feet.map((f) => ({
        ...f.body.translation(),
        angle: f.body.rotation(),
        width: f.width,
        height: f.height,
      })),
      bead: this.bead ? { ...this.bead.translation(), r: 0.09 } : null,
      distance: this.distance,
      time: this.time,
      dropped: this.dropped,
    };
  }
  dispose() {
    this.world?.free();
    this.world = null;
  }
}
