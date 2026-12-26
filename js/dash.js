// Cuadro de instrumentos: cuentavueltas, motor en movimiento, encendidos y marchas.

import { FACES } from './faces.js';
import { cluster } from './clusters.js';
import { EngineView } from './engine-view.js';

const INK = '#e4e1d8', MID = '#8b8a84', LINE = '#2b2d2f', HOT = '#ff5c22', AMBER = '#ffb02e';
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const FONT = 'Motor, "DIN Alternate", Bahnschrift, sans-serif';
const stored = () => { try { return JSON.parse(localStorage.getItem('motor.km')) || {}; } catch { return {}; } };
const lerp = (a, b, t) => a + (b - a) * t;

export class Dash {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.last = 0; this.heat = 0; this.sweep = 0; this.real = true; this.warm = 0; this.power = this.acc = this.vs = this.trip = this.top = this.boost = this.onFor = 0; this.km = stored(); this.saved = 0; addEventListener('pagehide', () => this.keep()); document.fonts?.load('20px Motor').catch(() => {}); new ResizeObserver(() => this.resize()).observe(canvas); }
  setEngine(e, real = true) { if (this.e !== e) { this.warm = this.trip = this.top = 0; } this.e = e; this.real = real; this.view = new EngineView(e); this.resize(); }
  /** Guarda los kilómetros que marca cada coche. */
  keep() { if (!this.dirty) return; this.dirty = false; try { localStorage.setItem('motor.km', JSON.stringify(this.km)); } catch { /* modo privado */ } }
  resize() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); if (!r.width || !r.height || !this.e) return;
    this.c.width = r.width * d; this.c.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.W = r.width; this.H = r.height;
    const land = r.width > r.height * 1.15; this.land = land;
    if (land) { this.R = Math.min(r.height * 0.45, r.width * 0.195); this.X = r.width / 2; this.Y = r.height * 0.56; } else { this.R = Math.min(r.width * 0.4, r.height * 0.26); this.X = r.width / 2; this.Y = r.height * 0.23 + this.R; }
    this.d = d; this.view.fitCircle(this.X, this.Y, this.R * 0.83);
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
    v.draw(g, v.angle % 720, s.load || 0, s.spool || 0, s.running && !s.cut ? 1 : 0, this.d, s.running && (s.cut || ((s.load || 0) < 0.05 && rpm > e.redline * 0.55 && e.pops > 0.15)));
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
