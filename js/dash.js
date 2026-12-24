// Cuadro de instrumentos: cuentavueltas, motor en movimiento, encendidos y marchas.

const INK = '#e4e1d8', MID = '#8b8a84', LINE = '#2b2d2f', HOT = '#ff5c22';
const STEEL = ['#17191b', '#212427', '#2e3235', '#43484c'];
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const FONT = 'ui-monospace, "SF Mono", Menlo, "Roboto Mono", Consolas, monospace';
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
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.trail = []; this.last = 0; new ResizeObserver(() => this.resize()).observe(canvas); }
  setEngine(e) { this.e = e; this.view = new EngineView(e); this.trail = []; this.resize(); }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); if (!r.width || !this.e) return;
    this.c.width = r.width * d; this.c.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.W = r.width; this.H = r.height;
    const land = r.width > r.height * 1.15; this.land = land;
    if (land) { this.R = Math.min(r.height * 0.46, r.width * 0.2); this.X = r.width / 2; this.Y = r.height * 0.56; } else { this.R = Math.min(r.width * 0.4, r.height * 0.26); this.X = r.width / 2; this.Y = r.height * 0.23 + this.R; }
    this.view.fit(this.X, this.Y - this.R * 0.02, this.R * 1.36, this.R * 1.12);
    const max = this.e.redline * 1.08; this.step = max > 12000 ? 2000 : max > 3500 ? 1000 : 500; this.max = Math.ceil(max / this.step) * this.step;
  }
  ang(rpm) { return (135 + 270 * Math.min(1, rpm / this.max)) * RAD; }
  arc(r, a, b, color, w, alpha = 1) { const g = this.g; g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.arc(this.X, this.Y, r, a, b); g.stroke(); g.globalAlpha = 1; }
  text(t, x, y, size, color, align = 'left', weight = 500) { const g = this.g; g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }

  draw(s, rpm, scale) {
    if (!this.W) return;
    const g = this.g, { X, Y, R, e } = this, t = performance.now(), dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    g.clearRect(0, 0, this.W, this.H);
    // el cigüeñal real va demasiado rápido para verlo: se muestra ralentizado
    const v = this.view; v.angle += dt * (rpm > 30 ? 160 + 900 * Math.min(1, rpm / e.redline) : 0) * Math.min(1, rpm / 500);
    v.draw(g, v.angle % 720, s.load || 0, s.spool || 0, s.running && !s.cut ? 1 : 0);

    // cuentavueltas
    this.arc(R, this.ang(0), this.ang(this.max), LINE, 2); this.arc(R, this.ang(0), this.ang(rpm), s.cut ? HOT : INK, 3);
    this.arc(R, this.ang(e.redline), this.ang(this.max), HOT, 3);
    const small = this.step / (this.max / this.step > 9 ? 2 : 5), fs = Math.max(13, R * 0.115);
    for (let q = 0; q <= this.max + 1; q += small) {
      const big = Math.abs(q / this.step - Math.round(q / this.step)) < 1e-6, a = this.ang(q), c = Math.cos(a), k = Math.sin(a), red = q >= e.redline;
      g.strokeStyle = red ? HOT : big ? INK : MID; g.globalAlpha = big ? 1 : 0.5; g.lineWidth = big ? 2 : 1; g.beginPath();
      g.moveTo(X + c * R * (big ? 0.93 : 0.965), Y + k * R * (big ? 0.93 : 0.965)); g.lineTo(X + c * R, Y + k * R); g.stroke(); g.globalAlpha = 1;
      if (big) this.text(String(this.step === 500 ? q / 100 : q / 1000), X + c * R * (this.land ? 1.12 : 1.1), Y + k * R * (this.land ? 1.12 : 1.1), fs, red ? HOT : MID, 'center', 700);
    }
    const a = this.ang(rpm); g.strokeStyle = HOT; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(X + Math.cos(a) * R * 0.76, Y + Math.sin(a) * R * 0.76); g.lineTo(X + Math.cos(a) * R * 0.98, Y + Math.sin(a) * R * 0.98); g.stroke();

    if (this.land && this.W >= 640) { this.firing(v.angle % 720, s); this.gears(s, scale); }
  }
  /** Encendidos: una fila por explosión a lo largo de un ciclo. */
  firing(angle, s) {
    const g = this.g, x = this.W * 0.035, w = this.X - this.R * 1.32 - x, y = this.H * 0.35, n = this.e.fire.length, h = this.H * 0.18 / n; if (w < 80) return;
    const on = s.running ? 1 : 0;
    this.e.fire.forEach((f, i) => {
      const yy = y + h * (i + 0.5); g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
      const ph = ((angle - f) % 720 + 720) % 720, px = x + f / 720 * w;
      g.fillStyle = on && ph < 90 && !s.cut ? HOT : MID; g.globalAlpha = on ? lerp(0.45, 1, Math.exp(-ph / 90)) : 0.45; g.fillRect(px, yy - Math.max(1, h * 0.32), w * 0.055, Math.max(2, h * 0.64)); g.globalAlpha = 1;
    });
    if (on) { g.strokeStyle = INK; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x + angle / 720 * w, y); g.lineTo(x + angle / 720 * w, y + h * n); g.stroke(); g.globalAlpha = 1; }
  }
  /** Rpm frente a velocidad: una recta por marcha y el punto actual. */
  gears(s, scale) {
    const g = this.g, e = this.e, x1 = this.W * 0.965, x0 = this.X + this.R * 1.32, w = x1 - x0, y0 = this.H * 0.35, h = this.H * 0.18; if (w < 80) return;
    const kmh = (r, i) => r / 60 * TAU / (e.gears[i] * e.final) * e.wheel * 3.6, top = kmh(e.redline, e.gears.length - 1), yy = (r) => y0 + h * (1 - r / this.max);
    g.lineWidth = 1; g.strokeStyle = LINE; g.strokeRect(x0, y0, w, h); g.strokeStyle = HOT; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x0, yy(e.redline)); g.lineTo(x1, yy(e.redline)); g.stroke(); g.globalAlpha = 1;
    e.gears.forEach((_, i) => { const now = s.gear === i + 1; g.strokeStyle = now ? INK : MID; g.globalAlpha = now ? 1 : 0.45; g.lineWidth = now ? 2 : 1; g.beginPath(); g.moveTo(x0, y0 + h); g.lineTo(x0 + kmh(e.redline, i) / top * w, yy(e.redline)); g.stroke(); g.globalAlpha = 1; });
    g.fillStyle = HOT; g.beginPath(); g.arc(x0 + Math.min(1, s.v * scale * 3.6 / top) * w, yy(Math.min(this.max, s.rpm)), 4, 0, TAU); g.fill();
  }
}
