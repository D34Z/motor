// Cuadro de instrumentos: cuentavueltas, motor en movimiento, encendidos y marchas.

import { FACES } from './faces.js';
import { cluster } from './clusters.js';

const INK = '#e4e1d8', MID = '#8b8a84', LINE = '#2b2d2f', HOT = '#ff5c22', AMBER = '#ffb02e';
const STEEL = ['#17191b', '#212427', '#2e3235', '#43484c'];
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const FONT = 'Motor, "DIN Alternate", Bahnschrift, sans-serif';
const stored = () => { try { return JSON.parse(localStorage.getItem('motor.km')) || {}; } catch { return {}; } };
const lerp = (a, b, t) => a + (b - a) * t;

/** Disposición física del bloque, deducida de la descripción. */
function shapeOf(e) {
  if (e.rotary) return 'rotary';
  if (/\bV\d|W16|en V/.test(e.spec)) return 'v';
  return /bóxer/i.test(e.spec) ? 'flat' : 'inline';
}
// En qué hueco de la fila va cada cilindro según su orden de encendido
const SLOTS = { 3: [0, 2, 1], 4: [0, 2, 3, 1], 5: [0, 1, 3, 4, 2], 6: [0, 4, 2, 5, 1, 3], 8: [0, 4, 2, 6, 1, 5, 3, 7] };

/** Contorno convexo de una nube de puntos 2D. */
function hull(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q) => {
    const h = [];
    for (const c of q) {
      while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop();
      h.push(c);
    }
    h.pop(); return h;
  };
  return half(p).concat(half(p.reverse()));
}

class EngineView {
  constructor(e) {
    this.e = e; this.shape = shapeOf(e); this.angle = 0;
    const n = e.fire.length, two = this.shape === 'v' || this.shape === 'flat';
    const seen = [0, 0];
    this.cyl = e.fire.map((f, i) => {
      const row = two ? (e.bank.some(Boolean) ? e.bank[i] : n === 4 ? i >> 1 : i % 2) : 0;
      return { fire: f, row, k: seen[row]++, i };
    });
    this.per = Math.max(...seen);
    for (const c of this.cyl) {
      const s = SLOTS[this.per]; c.x = (s ? s[c.k] : c.k) + (c.row ? 0.42 : 0);
      c.tilt = this.shape === 'v' ? (c.row ? 1 : -1) * (n === 2 ? 40 : 42) * RAD : this.shape === 'flat' ? (c.row ? 1 : -1) * 84 * RAD : 0;
    }
    this.len = this.per + (two ? 0.42 : 0);
    // primera pasada invisible para saber cuánto ocupa y centrarlo
    this.cx = this.cy = 0; this.s = 1; this.box = [1e9, 1e9, -1e9, -1e9];
    const g = document.createElement('canvas').getContext('2d'); this.draw(g, 0, 0, 0, 0);
    this.bounds = this.box; this.box = null;
  }
  fit(cx, cy, w, h) {
    const [a, b, c, d] = this.bounds; this.s = Math.min(w / (c - a), h / (d - b));
    this.cx = cx - (a + c) / 2 * this.s; this.cy = cy - (b + d) / 2 * this.s;
  }
  p(x, y, z) { // x: a lo largo del cigüeñal, y: hacia el observador, z: arriba
    x -= this.len / 2;
    const u = x * 0.87 - y * 0.6, v = x * 0.3 + y * 0.32 - z * 0.92;
    if (this.box) { const b = this.box; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); }
    return [this.cx + u * this.s, this.cy + v * this.s];
  }
  poly(g, pts, fill, stroke = INK, a = 1) {
    g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.globalAlpha = a; g.strokeStyle = stroke; g.stroke(); g.globalAlpha = 1; }
  }
  /** Cilindro macizo entre dos puntos, con la tapa del extremo b visible. */
  tube(g, a, b, r, fill, cap, stroke = INK, alpha = 1) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; d.forEach((_, i) => { d[i] /= L; });
    const u = Math.abs(d[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const ring = (c) => Array.from({ length: 20 }, (_, i) => { const t = i / 20 * TAU, s = Math.sin(t) * r, k = Math.cos(t) * r; return this.p(c[0] + u[0] * k + v[0] * s, c[1] + u[1] * k + v[1] * s, c[2] + u[2] * k + v[2] * s); });
    const ra = ring(a), rb = ring(b);
    this.poly(g, hull(ra.concat(rb)), fill, stroke, alpha); if (cap) this.poly(g, rb, cap, stroke, alpha);
  }
  slab(g, x0, x1, y0, y1, z0, z1, fill, alpha = 0.7) {
    const q = (x, y, z) => this.p(x, y, z);
    this.poly(g, [q(x0, y0, z1), q(x1, y0, z1), q(x1, y1, z1), q(x0, y1, z1)], STEEL[2], INK, alpha);
    this.poly(g, [q(x0, y1, z1), q(x1, y1, z1), q(x1, y1, z0), q(x0, y1, z0)], fill, INK, alpha);
    this.poly(g, [q(x1, y0, z1), q(x1, y1, z1), q(x1, y1, z0), q(x1, y0, z0)], STEEL[0], INK, alpha);
  }
  hose(g, pts, w, hot) { // tubo doblado
    const q = pts.map((a) => this.p(...a)); g.lineCap = 'butt'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(...q[0]); g.bezierCurveTo(...q[1], ...q[2], ...q[3]); };
    path(); g.strokeStyle = MID; g.lineWidth = w * this.s + 2.4; g.stroke();
    path(); g.strokeStyle = STEEL[1]; g.lineWidth = w * this.s; g.stroke();
    if (hot > 0.03) { path(); g.globalAlpha = hot; g.strokeStyle = HOT; g.stroke(); g.globalAlpha = 1; }
  }

  draw(g, angle, load, spool, running) {
    const e = this.e, L = this.len, R = 0.26, lw = 1.1; g.lineWidth = lw; g.lineJoin = 'round';
    const phase = (c) => ((angle - c.fire) % 720 + 720) % 720;
    const flat = this.shape === 'flat', rotary = this.shape === 'rotary';
    const jobs = []; const add = (depth, f) => jobs.push([depth, f]);
    const cy = this.box ? 0.4 : 0;
    // cárter
    add(-9, () => this.slab(g, -0.55, L - 0.4, -0.42, 0.42, -0.72, flat || rotary ? -0.42 : -0.34, STEEL[1], 0.5));
    // volante y cigüeñal
    add(-8, () => this.tube(g, [-0.95, 0, 0], [-0.75, 0, 0], rotary ? 0.45 : 0.62, STEEL[1], STEEL[2], INK, 0.8));
    add(-7, () => this.tube(g, [-0.75, 0, 0], [L - 0.3, 0, 0], 0.09, STEEL[3], STEEL[3], INK, 0.8));

    const exits = [];
    if (rotary) {
      const m = Math.max(1, this.per / 2);
      for (let j = 0; j < m; j++) {
        const x = (j + 0.2) * (L / m), th = angle * RAD + j * Math.PI, w = 0.42 * Math.min(1.6, L / m);
        const ox = (t) => { const k = 0.78 + 0.13 * Math.cos(2 * t); return [Math.sin(t) * k, Math.cos(t) * k]; };
        const ring = (f, xx) => Array.from({ length: 36 }, (_, i) => { const [y, z] = f(i / 36 * TAU); return this.p(xx, y, z); });
        const rotor = (t) => { const k = 0.6 + 0.07 * Math.cos(3 * t), a = t + th / 3; return [Math.sin(a) * k + 0.1 * Math.sin(th), Math.cos(a) * k + 0.1 * Math.cos(th)]; };
        add(x, () => {
          const hit = this.cyl.filter((c) => Math.round(c.fire / 180) % m === j % m).reduce((q, c) => Math.max(q, Math.exp(-phase(c) / 60)), 0) * running;
          this.poly(g, hull(ring(ox, x).concat(ring(ox, x + w))), STEEL[1], INK, 0.7); this.poly(g, ring(ox, x + w), STEEL[0], INK, 0.9);
          if (hit > 0.05) { g.globalAlpha = hit * 0.55; this.poly(g, ring(ox, x + w), HOT, null); g.globalAlpha = 1; }
          this.poly(g, ring(rotor, x + w), STEEL[3], INK, 1); this.poly(g, ring((t) => [0.15 * Math.sin(t) + 0.1 * Math.sin(th), 0.15 * Math.cos(t) + 0.1 * Math.cos(th)], x + w), STEEL[0], INK, 1);
        });
        exits.push({ a: [x + w / 2, 0.75, -0.2], row: 0, c: this.cyl[j] });
      }
    } else {
      for (const c of this.cyl) {
        const s = Math.sin(c.tilt), k = Math.cos(c.tilt), at = (d, o = 0) => [c.x, s * d + k * o, k * d - s * o];
        const ph = phase(c), a = ph * RAD, pin = [R * Math.cos(a), R * Math.sin(a)];
        const top = pin[0] + Math.sqrt(0.78 * 0.78 - pin[1] * pin[1]);
        const hit = running * (ph < 180 ? Math.exp(-ph / 55) : 0);
        const front = c.x + (flat || c.tilt ? s * 1.2 : 0);
        add(front, () => {
          this.tube(g, at(0.62), at(1.36), 0.37, 'rgba(23,25,27,.72)', null, INK, 0.4);           // camisa
          g.lineWidth = Math.max(2, 0.1 * this.s); g.strokeStyle = MID; g.beginPath(); g.moveTo(...this.p(...at(pin[0], pin[1]))); g.lineTo(...this.p(...at(top))); g.stroke(); g.lineWidth = lw;
          this.tube(g, at(top - 0.12), at(top + 0.17), 0.32, STEEL[2], STEEL[3], INK, 0.95);        // pistón
          if (hit > 0.05) { g.globalAlpha = hit * (0.35 + 0.6 * load); this.tube(g, at(top + 0.17), at(1.36), 0.32, HOT, null, null); g.globalAlpha = 1; }
        });
        exits.push({ a: at(1.45, c.tilt < 0 ? -0.42 : 0.42), row: c.row, c });
      }
      // culatas: solo el contorno, para dejar ver los pistones
      for (const row of new Set(this.cyl.map((c) => c.row))) {
        const t = this.cyl.find((c) => c.row === row).tilt, s = Math.sin(t), k = Math.cos(t), at = (x, d, o) => this.p(x, s * d + k * o, k * d - s * o);
        const x0 = -0.5 + (row ? 0.42 : 0), x1 = x0 + this.per;
        add(L + s, () => {
          const f = 1.38, h = 1.68;
          this.poly(g, hull([x0, x1].flatMap((x) => [[f, -0.4], [f, 0.4], [h, -0.3], [h, 0.3]].map(([d, o]) => at(x, d, o)))), 'rgba(33,36,39,.9)', INK, 0.85);
          this.poly(g, [at(x1, f, -0.4), at(x1, f, 0.4), at(x1, h, 0.3), at(x1, h, -0.3)], STEEL[2], INK, 0.85);
          this.poly(g, [at(x0, h, -0.3), at(x1, h, -0.3), at(x1, h, 0.3), at(x0, h, 0.3)], STEEL[3], INK, 0.6);
        });
      }
    }
    // escape: un tubo por cilindro hasta el colector y salida
    const turbo = e.induction.type === 'turbo';
    for (const row of new Set(exits.map((q) => q.row))) {
      const back = !rotary && this.cyl.some((c) => c.tilt < 0) && row === 0;
      const end = back ? [L + 0.45, -1.45, -0.05] : [L + 0.45, 1.35, -0.35];
      const list = exits.filter((q) => q.row === row).sort((a, b) => a.a[0] - b.a[0]), w = Math.min(0.2, 0.34 - 0.02 * list.length);
      add(back ? -9.5 : 40, () => {
        for (const { a, c } of list) {
          const ph = phase(c), hot = running * (ph > 138 && ph < 420 ? Math.exp(-(ph - 138) / 110) : 0) * (0.3 + 0.6 * load);
          const out = back ? -0.55 : 0.75;
          this.hose(g, [a, [a[0] + 0.1, a[1] + out, a[2] + 0.12], [end[0] - 0.9, end[1], end[2] + 0.25], end], w, hot);
        }
        g.lineWidth = lw;
        this.tube(g, end, [end[0] + 0.5, end[1], end[2] - 0.08], 0.17, STEEL[2], STEEL[1], INK, 0.9);
        if (turbo) {
          const c = [end[0] + 0.5, end[1], end[2] - 0.08], f = [c[0] + 0.3, c[1], c[2]]; this.tube(g, c, f, 0.36, STEEL[1], STEEL[0], INK, 1);
          for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + this.angle * 0.02 * (0.3 + spool * 3); g.strokeStyle = INK; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(...this.p(f[0], f[1] + 0.07 * Math.sin(t), f[2] + 0.07 * Math.cos(t))); g.lineTo(...this.p(f[0], f[1] + 0.3 * Math.sin(t + 0.5), f[2] + 0.3 * Math.cos(t + 0.5))); g.stroke(); g.globalAlpha = 1; }
        } else this.tube(g, [end[0] + 0.5, end[1], end[2] - 0.08], [end[0] + 1.15, end[1], end[2] - 0.12], 0.24, STEEL[1], STEEL[0], INK, 0.9);
      });
    }
    if (e.induction.type === 'super') { const v = this.shape === 'v'; add(30, () => this.slab(g, 0, L - 0.8, v ? -0.3 : -1.0, v ? 0.3 : -0.55, v ? 1.35 : 0.7, v ? 1.75 : 1.2, STEEL[1], 0.9)); }
    void cy;
    jobs.sort((a, b) => a[0] - b[0]); for (const j of jobs) j[1]();
  }
}

export class Dash {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.last = 0; this.heat = 0; this.sweep = 0; this.real = true; this.warm = 0; this.power = this.acc = this.vs = this.trip = this.top = this.boost = this.onFor = 0; this.km = stored(); this.saved = 0; addEventListener('pagehide', () => this.keep()); document.fonts?.load('20px Motor').catch(() => {}); new ResizeObserver(() => this.resize()).observe(canvas); }
  setEngine(e, real = true) { if (this.e !== e) { this.warm = this.trip = this.top = 0; } this.e = e; this.real = real; this.view = new EngineView(e); this.resize(); }
  /** Guarda los kilómetros que marca cada coche. */
  keep() { if (!this.dirty) return; this.dirty = false; try { localStorage.setItem('motor.km', JSON.stringify(this.km)); } catch { /* modo privado */ } }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); if (!r.width || !this.e) return;
    this.c.width = r.width * d; this.c.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.W = r.width; this.H = r.height;
    const land = r.width > r.height * 1.15; this.land = land;
    if (land) { this.R = Math.min(r.height * 0.45, r.width * 0.195); this.X = r.width / 2; this.Y = r.height * 0.56; } else { this.R = Math.min(r.width * 0.4, r.height * 0.26); this.X = r.width / 2; this.Y = r.height * 0.23 + this.R; }
    this.view.fit(this.X, this.Y - this.R * 0.02, this.R * 1.3, this.R * 1.06);
    // cuadro completo; en vertical, las pantallas anchas van arriba con el motor debajo
    const face = this.face = this.real ? cluster(this.e.id, r.width, r.height) || this.above(FACES[this.e.id]) : null; this.base = null;
    if (face) { // lo que no cambia se dibuja una sola vez
      const b = document.createElement('canvas'); b.width = this.c.width; b.height = this.c.height; const q = b.getContext('2d'); q.scale(d, d); face.place(q); face.base(q); this.base = b;
    }
    const max = this.e.redline * 1.08; this.step = max > 12000 ? 2000 : max > 3500 ? 1000 : 500; this.max = Math.ceil(max / this.step) * this.step;
  }
  above(f) {
    if (!f) return null; const [x, y, w, h] = f.wide, { W, H } = this, gw = Math.min(W * 0.96, H * 0.4 * w / h), k = gw / w, gx = (W - gw) / 2, gy = H * 0.17, top = gy + h * k, room = H * 0.68 - top;
    this.X = W / 2; this.Y = top + room / 2; this.R = Math.min(room * 0.8, W * 0.3); this.view.fit(this.X, this.Y, this.R * 1.5, room * 0.84);
    return { max: f.max, sweep: f.sweep, engine: true, place(g) { g.translate(gx, gy); g.scale(k, k); g.translate(-x, -y); }, base: (g) => f.base(g, 100), live: (g, s) => f.live(g, 100, s) };
  }
  ang(rpm) { return (135 + 270 * Math.min(1, rpm / this.max)) * RAD; }
  arc(r, a, b, color, w, alpha = 1) { const g = this.g; g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.arc(this.X, this.Y, r, a, b); g.stroke(); g.globalAlpha = 1; }
  text(t, x, y, size, color, align = 'left', weight = 500) { const g = this.g; g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }

  /** Barrido de aguja al dar el contacto. */
  greet() { this.sweep = 1; }
  color(q) { // de hueso a ámbar y naranja según se acerca al corte
    const x = q / this.e.redline; return x >= 0.985 ? HOT : x > 0.8 ? AMBER : INK;
  }
  /** Anillo de segmentos inclinados. */
  ring(rpm) {
    const g = this.g, { X, Y, R } = this, N = 72, a0 = 135 * RAD, st = 270 * RAD / N, r0 = R * 0.885, lean = st * 0.55;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const q = (i + 0.5) / N * this.max, lit = q <= rpm, red = q >= this.e.redline; if (!pass === lit) continue;
      const a = a0 + i * st, b = a + st * 0.7, tall = R * (lit ? 1 : 0.985);
      g.fillStyle = lit ? this.color(q) : red ? '#5a2412' : '#222527'; g.beginPath();
      g.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); g.lineTo(X + Math.cos(a + lean) * tall, Y + Math.sin(a + lean) * tall);
      g.lineTo(X + Math.cos(b + lean) * tall, Y + Math.sin(b + lean) * tall); g.lineTo(X + Math.cos(b) * r0, Y + Math.sin(b) * r0); g.closePath(); g.fill();
    }
    if (rpm > 60) { // resplandor suave de lo encendido
      const c = this.color(rpm); this.arc(R * 0.94, a0, this.ang(rpm), c, R * 0.26, 0.05); this.arc(R * 0.94, a0, this.ang(rpm), c, R * 0.17, 0.07);
    }
  }
  /** Barra inclinada de segmentos con su nombre. */
  bar(name, v, x, y, w, h, color) {
    const g = this.g, n = 12, s = w / n, k = h * 0.35; this.text(name, x, y - h * 0.95, Math.max(10, h * 0.85), MID);
    for (let i = 0; i < n; i++) {
      g.fillStyle = v * n > i + 0.3 ? color : '#222527'; const a = x + i * s, b = a + s * 0.72;
      g.beginPath(); g.moveTo(a, y + h); g.lineTo(a + k, y); g.lineTo(b + k, y); g.lineTo(b, y + h); g.closePath(); g.fill();
    }
  }

  draw(s, rpm, scale) {
    if (!this.W) return;
    const g = this.g, { X, Y, R, e } = this, t = performance.now(), dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    g.clearRect(0, 0, this.W, this.H);
    const face = this.face; if (face && !face.sweep) this.sweep = 0;
    this.warm = Math.max(0, Math.min(1, this.warm + (s.running ? dt / 150 : -dt / 600))); // el motor se calienta en dos minutos y medio
    if (this.sweep > 0) { this.sweep = Math.max(0, this.sweep - dt / 0.9); rpm = Math.max(rpm, (face ? face.max : this.max) * Math.sin(this.sweep * Math.PI) ** 1.5); }
    if (this.land && this.W >= 640 && !face) { // planos laterales en ángulo, con la inclinación de la letra
      const { W, H } = this, k = H * 0.194, l = W * 0.315, r = W * 0.758;
      for (const p of [[0, 0, l, 0, l - k, H, 0, H], [r, 0, W, 0, W, H, r - k, H]]) { g.fillStyle = '#131617'; g.beginPath(); for (let i = 0; i < 8; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); }
      g.lineWidth = 1.5; g.strokeStyle = LINE; g.beginPath(); g.moveTo(l, 0); g.lineTo(l - k, H); g.moveTo(r, 0); g.lineTo(r - k, H); g.stroke();
    }
    if (face) {
      this.measure(s, rpm, dt);
      if (face.engine) this.engine(s, rpm, dt);
      g.drawImage(this.base, 0, 0, this.W, this.H); g.save(); face.place(g);
      face.live(g, { rpm, on: s.running, warm: this.warm, kmh: Math.max(0, this.vs) * 3.6, gear: s.gear > 0 ? String(s.gear) : 'N', time: t, red: e.redline, load: s.load || 0, boost: this.boost, power: this.power, boot: s.running && this.onFor < 1.8, sweep: Math.sin(this.sweep * Math.PI) ** 1.5, acc: this.acc, km: this.km[e.id] || 0, trip: this.trip, top: this.top });
      g.restore(); return;
    }
    this.engine(s, rpm, dt);

    // cuentavueltas
    this.ring(rpm);
    this.arc(R * 1.045, this.ang(0), this.ang(e.redline), LINE, 1.5); this.arc(R * 1.045, this.ang(e.redline), this.ang(this.max), HOT, 2.5);
    const fs = Math.max(13, R * 0.12), far = this.land ? 1.16 : 1.15;
    for (let q = 0; q <= this.max + 1; q += this.step) {
      const a = this.ang(q), c = Math.cos(a), k = Math.sin(a), red = q >= e.redline, on = q <= rpm;
      g.strokeStyle = red ? HOT : on ? INK : MID; g.lineWidth = 2; g.lineCap = 'butt'; g.beginPath(); g.moveTo(X + c * R * 1.02, Y + k * R * 1.02); g.lineTo(X + c * R * 1.07, Y + k * R * 1.07); g.stroke();
      this.text(String(this.step === 500 ? q / 100 : q / 1000), X + c * R * far, Y + k * R * far, fs, red ? HOT : on ? INK : MID, 'center');
    }
    // aguja en cuña
    const a = this.ang(rpm), n = [Math.cos(a), Math.sin(a)], p = [-n[1], n[0]], w = R * 0.022; g.fillStyle = HOT; g.beginPath();
    g.moveTo(X + n[0] * R * 1.02, Y + n[1] * R * 1.02); g.lineTo(X + n[0] * R * 0.74 + p[0] * w, Y + n[1] * R * 0.74 + p[1] * w); g.lineTo(X + n[0] * R * 0.74 - p[0] * w, Y + n[1] * R * 0.74 - p[1] * w); g.closePath(); g.fill();

    this.sides(s, scale);
  }
  /** Lo que marcan los relojes: agujas con inercia, kilómetros, fuerza y soplado. */
  measure(s, rpm, dt) {
    const { e } = this, id = e.id, was = this.vs, ease = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
    this.vs = ease(this.vs, s.v, 9); if (dt > 0) this.acc = ease(this.acc, (this.vs - was) / dt, 3);
    this.power = ease(this.power, s.running ? 1 : 0, 3); this.onFor = s.running ? this.onFor + dt : 0; this.top = Math.max(this.top, s.v * 3.6);
    const q = e.induction.type; this.boost = ease(this.boost, !s.running || q === 'na' ? 0 : q === 'turbo' ? (s.spool || 0) * (0.3 + 0.7 * (s.load || 0)) : (s.load || 0) * Math.min(1, rpm / e.redline), 7);
    if (s.running && s.v > 0.3) { const k = s.v * dt / 1000; this.trip += k; this.km[id] = (this.km[id] || 0) + k; this.dirty = true; if ((this.saved += dt) > 10) { this.saved = 0; this.keep(); } }
  }
  engine(s, rpm, dt) {
    const g = this.g, { X, Y, R, e } = this;
    // calor detrás del motor: crece con el gas y las vueltas
    this.heat += ((s.running ? 0.12 + 0.5 * (s.load || 0) * Math.min(1, rpm / e.redline) : 0.04) - this.heat) * Math.min(1, dt * 6);
    const glow = g.createRadialGradient(X, Y, 0, X, Y, R * 0.86); glow.addColorStop(0, `rgba(255,92,34,${(this.heat * 0.55).toFixed(3)})`); glow.addColorStop(0.55, `rgba(255,92,34,${(this.heat * 0.16).toFixed(3)})`); glow.addColorStop(1, 'rgba(255,92,34,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(X, Y, R * 0.86, 0, TAU); g.fill();
    // el cigüeñal real va demasiado rápido para verlo: se muestra ralentizado
    const v = this.view; v.angle += dt * (rpm > 30 ? 160 + 900 * Math.min(1, rpm / e.redline) : 0) * Math.min(1, rpm / 500);
    v.draw(g, v.angle % 720, s.load || 0, s.spool || 0, s.running && !s.cut ? 1 : 0);
  }
  /** Gas, turbo, encendidos y marchas a los lados. */
  sides(s, scale) {
    const { e } = this, v = this.view;
    if (this.land && this.W >= 640) {
      const x = this.W * 0.035 + Math.min(this.H * 0.35, this.W * 0.18) * 0.78 + 14, w = this.W * 0.315 - this.H * 0.18 - 16 - x, h = Math.max(9, this.H * 0.034), turbo = e.induction.type !== 'na';
      if (w > 40) { this.bar('gas', s.load || 0, x, this.H * (turbo ? 0.7 : 0.8), w, h, INK); if (turbo) this.bar(e.induction.type === 'turbo' ? 'turbo' : 'soplado', e.induction.type === 'turbo' ? s.spool || 0 : (s.load || 0) * Math.min(1, s.rpm / e.redline), x, this.H * 0.86, w, h, AMBER); }
    }
    if (this.land && this.W >= 640) { this.firing(v.angle % 720, s); this.gears(s, scale); }
  }
  /** Encendidos: una fila por explosión a lo largo de un ciclo. */
  firing(angle, s) {
    const g = this.g, x = this.W * 0.035, w = this.X - this.R * 1.32 - x, y = this.H * 0.375, n = this.e.fire.length, h = this.H * 0.16 / n; if (w < 80) return;
    const on = s.running ? 1 : 0;
    this.e.fire.forEach((f, i) => {
      const yy = y + h * (i + 0.5); g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
      const ph = ((angle - f) % 720 + 720) % 720, px = x + f / 720 * w;
      g.fillStyle = on && ph < 90 && !s.cut ? HOT : MID; g.globalAlpha = on ? lerp(0.45, 1, Math.exp(-ph / 90)) : 0.45; const t = Math.max(2, h * 0.7), sl = t * 0.6; g.beginPath(); g.moveTo(px, yy + t / 2); g.lineTo(px + sl, yy - t / 2); g.lineTo(px + sl + w * 0.06, yy - t / 2); g.lineTo(px + w * 0.06, yy + t / 2); g.closePath(); g.fill(); g.globalAlpha = 1;
    });
    if (on) { g.strokeStyle = INK; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x + angle / 720 * w, y); g.lineTo(x + angle / 720 * w, y + h * n); g.stroke(); g.globalAlpha = 1; }
  }
  /** Rpm frente a velocidad: una recta por marcha y el punto actual. */
  gears(s, scale) {
    const g = this.g, e = this.e, x1 = this.W * 0.965, x0 = this.X + this.R * 1.32, w = x1 - x0, y0 = this.H * 0.375, h = this.H * 0.16; if (w < 80) return;
    const kmh = (r, i) => r / 60 * TAU / (e.gears[i] * e.final) * e.wheel * 3.6, top = kmh(e.redline, e.gears.length - 1), yy = (r) => y0 + h * (1 - r / this.max);
    g.lineWidth = 1; g.strokeStyle = LINE; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + h); g.lineTo(x1, y0 + h); g.stroke(); g.strokeStyle = HOT; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x0, yy(e.redline)); g.lineTo(x1, yy(e.redline)); g.stroke(); g.globalAlpha = 1;
    e.gears.forEach((_, i) => { const now = s.gear === i + 1; g.strokeStyle = now ? INK : MID; g.globalAlpha = now ? 1 : 0.45; g.lineWidth = now ? 2 : 1; g.beginPath(); g.moveTo(x0, y0 + h); g.lineTo(x0 + kmh(e.redline, i) / top * w, yy(e.redline)); g.stroke(); g.globalAlpha = 1; });
    g.fillStyle = HOT; g.beginPath(); g.arc(x0 + Math.min(1, s.v * scale * 3.6 / top) * w, yy(Math.min(this.max, s.rpm)), 4, 0, TAU); g.fill();
  }
}
