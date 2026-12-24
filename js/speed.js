// Estimación continua de la velocidad.
// El GPS del móvil da un dato por segundo y con retraso. Aquí se rellena el hueco entre
// datos y, si hay acelerómetro, se aprende solo en qué dirección apunta el móvil.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function distance(a, b) { // metros entre dos posiciones {lat, lon}
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) * r / 2);
  return Math.hypot(dx, dy) * 6371000;
}

/** Aprende por mínimos cuadrados el vector que convierte los 3 ejes del móvil en aceleración del coche. */
export class ForwardAxis {
  constructor() { this.reset(); }
  reset() {
    this.w = [0, 0, 0]; this.P = [[4, 0, 0], [0, 4, 0], [0, 0, 4]];
    this.errE = 0; this.varE = 0; this.n = 0; this.conf = 0;
  }
  dot(a) { return this.w[0] * a[0] + this.w[1] * a[1] + this.w[2] * a[2]; }
  learn(a, dv) { // a = media del acelerómetro entre dos datos GPS; dv = aceleración según GPS
    if (Math.abs(dv) < 0.25 && Math.hypot(...a) < 0.35) return;
    const err = dv - this.dot(a), k = 0.12;
    this.errE += k * (err * err - this.errE); this.varE += k * (dv * dv - this.varE); this.n++;
    this.conf = this.n >= 10 && this.varE > 0.02 ? clamp(1 - this.errE / this.varE, 0, 1) : 0;
    if (this.n > 30 && this.conf === 0) { this.reset(); return; } // han movido el móvil
    const L = 0.985, Pa = this.P.map((r) => r[0] * a[0] + r[1] * a[1] + r[2] * a[2]);
    const den = L + 0.3 + a[0] * Pa[0] + a[1] * Pa[1] + a[2] * Pa[2];
    for (let i = 0; i < 3; i++) this.w[i] += Pa[i] / den * err;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.P[i][j] = Math.min(20, (this.P[i][j] - Pa[i] * Pa[j] / den) / L);
  }
}

/** Averigua cuánto tarda en llegar el GPS: prueba varios retrasos y se queda con el que mejor cuadra con el acelerómetro. */
export class LagFinder {
  constructor() { this.bank = []; for (let i = 0; i <= 20; i++) this.bank.push({ lag: i / 10, axis: new ForwardAxis(), err: 0, n: 0 }); this.best = this.bank[4]; this.n = 0; }
  get ready() { return this.n >= 12 && this.best.axis.conf > 0.55; }
  learn(mean, t0, t1, dv) {
    const ms = this.bank.map((b) => mean(t0 - b.lag, t1 - b.lag)); if (ms.some((m) => !m)) return;
    if (Math.abs(dv) < 0.25 && ms.every((m) => Math.hypot(...m) < 0.35)) return;
    this.n++;
    this.bank.forEach((b, i) => { const e = dv - b.axis.dot(ms[i]); b.n++; b.err += Math.max(0.03, 1 / b.n) * (Math.min(e * e, 9) - b.err); b.axis.learn(ms[i], dv); });
    const top = this.bank.reduce((a, b) => (b.err < a.err ? b : a));
    if (this.n < 12 || top.err < this.best.err * 0.9) this.best = top; // sin saltar entre dos casi iguales
  }
}

export class SpeedTracker {
  constructor() {
    this.v = 0; this.a = 0; this.t = null; this.fix = null; this.axis = new ForwardAxis();
    this.imu = []; this.imuA = 0; this.useImu = true; this.lag = 0.35;
    this.fixLag = false; this.finder = new LagFinder(); this.past = [];
  }
  /** Retraso medido del GPS en segundos, o null si no se corrige o aún no se conoce. */
  get delay() { return this.fixLag && this.useImu && this.imu.length > 0 && this.finder.ready ? this.finder.best.lag : null; }
  get fused() { return this.delay != null || (this.useImu && this.axis.conf > 0.55 && this.imu.length > 0); }

  /** Muestra del acelerómetro sin gravedad, en m/s2. t en segundos. */
  motion(ax, ay, az, t) {
    if (!Number.isFinite(ax + ay + az)) return;
    this.imu.push([t, ax, ay, az]);
    while (this.imu.length && this.imu[0][0] < t - 6) this.imu.shift();
    const known = this.delay != null, axis = known ? this.finder.best.axis : this.axis;
    this.imuA += (axis.dot([ax, ay, az]) - this.imuA) * (known ? 0.25 : 0.12);
  }
  _mean(t0, t1) {
    const s = [0, 0, 0]; let n = 0;
    for (const m of this.imu) if (m[0] >= t0 && m[0] < t1) { s[0] += m[1]; s[1] += m[2]; s[2] += m[3]; n++; }
    return n > 5 ? s.map((x) => x / n) : null;
  }

  /** Dato del GPS. speed puede ser null: entonces se calcula con la distancia recorrida. */
  gps({ speed, lat, lon, accuracy = 10, t }) {
    let z = speed;
    const f = this.fix;
    if (z == null || !Number.isFinite(z) || z < 0) {
      if (!f || t <= f.t) { this.fix = { lat, lon, t, z: 0 }; return; }
      // con dos segundos de base el ruido de posición pesa la mitad
      const p = this.older && t - this.older.t < 3.5 ? this.older : f;
      const d = distance(p, { lat, lon });
      z = d < Math.min(accuracy, 12) * 0.4 ? 0 : d / (t - p.t);
      if (z > 95) return;
    }
    if (accuracy > 120) return;
    if (z < 0.5) z = 0;
    const dt = f ? t - f.t : 0;
    if (f && dt <= 0) return;
    if (f && dt < 3) {
      const dv = (z - f.z) / dt, m = this._mean(f.t, t);
      if (m) this.axis.learn(m, dv);
      if (this.fixLag) this.finder.learn((a, b) => this._mean(a, b), f.t, t, dv);
      if (this.delay != null) { this._correct(z, t - this.delay); this.older = f; this.fix = { lat, lon, t, z }; return; }
      if (this.fused) { this.v += (z + this.a * this.lag - this.v) * 0.4; } else {
        this.a = clamp(0.35 * this.a + 0.65 * dv, -11, 9);
        const now = z + this.a * this.lag;
        this.v += (now - this.v) * 0.6;
      }
    } else { this.v = z; this.a = 0; }
    if (z === 0) { this.a = 0; this.v *= 0.2; }
    this.older = f; this.fix = { lat, lon, t, z };
  }

  /** El dato es de hace un rato: se compara con lo que se estimaba entonces y se corrige desde ahí. */
  _correct(z, at) {
    let old = null; for (const p of this.past) if (p[0] <= at) old = p; else break;
    const d = (z - (old ? old[1] : this.v)) * 0.45;
    this.v = Math.max(0, this.v + d); for (const p of this.past) if (p[0] >= at) p[1] += d;
  }

  /** Avanza hasta el instante t y devuelve la velocidad estimada en m/s. */
  step(t) {
    const dt = this.t == null ? 0 : clamp(t - this.t, 0, 0.25); this.t = t;
    const age = this.fix ? t - this.fix.t : 1e9;
    if (this.fused) {
      this.a += (this.imuA - this.a) * (this.delay != null ? 1 : 1 - Math.exp(-dt / 0.08));
      if (this.fix.z === 0 && Math.abs(this.imuA) < 0.35) { this.v *= Math.exp(-dt / 0.2); this.a = 0; }
    } else this.a *= Math.exp(-dt / (age > 1.6 ? 0.5 : 2.5));
    if (age < 8 || !this.fused) this.v += this.a * dt;
    if (this.v < 0) { this.v = 0; if (this.a < 0) this.a = 0; }
    if (this.fix && this.fix.z === 0 && this.a <= 0 && this.v < 0.8) this.v = 0;
    this.past.push([t, this.v]); while (this.past[0][0] < t - 4) this.past.shift();
    return this.v;
  }
  age(t) { return this.fix ? t - this.fix.t : Infinity; }
}
