/* Motor de sonido por síntesis física. No usa grabaciones.
 *
 *   cilindro (presión en función del ángulo de cigüeñal)
 *     -> colector primario (guía de onda) -> colector común -> silencioso -> cola -> aire
 *   más admisión, bloque, distribución, turbo o compresor, engranajes y petardeos.
 *
 * DriveModel decide marcha, rpm y gas a partir de la velocidad.
 * EngineSynth convierte rpm y gas en sonido.
 */
'use strict';

const TAU = Math.PI * 2;
const SOUND_HOT = 510;   // velocidad del sonido en gas de escape caliente, m/s
const SOUND_AIR = 343;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- bloques de señal ---------- */

class Noise {
  constructor(seed = 0x1f123bb5) { this.s = seed >>> 0; }
  next() { // -1..1
    let x = this.s;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 2147483648 - 1;
  }
  uni() { return (this.next() + 1) * 0.5; }
}

/** Tubo con reflexión en el extremo: retardo de ida y vuelta, pérdidas y signo. */
class Pipe {
  constructor(size = 4096) {
    this.buf = new Float32Array(size); this.mask = size - 1;
    this.w = 0; this.d = 100; this.r = -0.5; this.k = 0.5; this.lp = 0;
  }
  tune(samples, reflection, lossCoef) {
    this.d = clamp(samples, 2, this.mask - 2); this.r = reflection; this.k = lossCoef;
  }
  run(x) {
    const pos = this.w - this.d;
    const i = Math.floor(pos), f = pos - i;
    const a = this.buf[i & this.mask], b = this.buf[(i + 1) & this.mask];
    const y = a + (b - a) * f;
    this.lp += this.k * (y - this.lp);
    this.buf[this.w & this.mask] = x + this.r * this.lp;
    this.w = (this.w + 1) & this.mask;
    return y;
  }
}

class Biquad {
  constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = this.z1 = this.z2 = 0; }
  _set(b0, b1, b2, a0, a1, a2) {
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  bandpass(fs, f, q) {
    const w = TAU * clamp(f, 10, fs * 0.45) / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this._set(al, 0, -al, 1 + al, -2 * c, 1 - al);
  }
  lowpass(fs, f, q) {
    const w = TAU * clamp(f, 10, fs * 0.45) / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this._set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  }
  peak(fs, f, q, db) {
    const A = Math.pow(10, db / 40), w = TAU * f / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this._set(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
  }
  run(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Una línea de escape: colector común, silencioso y cola. */
class Exhaust {
  constructor() {
    this.coll = new Pipe(); this.box = new Pipe(); this.tail = new Pipe();
    this.mlp = 0; this.prev = 0; this.air = 0; this.hp = 0;
  }
  tune(fs, e, skew) {
    const rt = (m) => (2 * m * skew * fs) / SOUND_HOT;
    const lp = (f) => 1 - Math.exp(-TAU * f / fs);
    this.coll.tune(rt(e.collector), -0.46, lp(4800));
    this.box.tune(rt(e.chamber), 0.55, lp(2300));
    this.tail.tune(rt(e.tail), -0.4, lp(5200 - 2600 * e.muffler));
    this.kM = lp(9500 - 7300 * e.muffler);
    this.kAir = lp(6500);
    this.kHp = lp(38);
    this.m = e.muffler;
  }
  run(x) {
    const c = this.coll.run(x);
    this.mlp += this.kM * (c - this.mlp);
    const chamber = this.box.run(this.mlp);
    const mid = lerp(c, this.mlp * 0.62, this.m) + chamber * (0.3 + 0.3 * this.m);
    const t = this.tail.run(mid);
    // la boca del tubo radia sobre todo la variación de caudal
    let y = t * 1.15 + (t - this.prev) * (0.85 + 1.7 * (1 - this.m));
    this.prev = t;
    // onda de presión finita: comprime más de un lado que del otro
    y = y > 0 ? 2 * Math.tanh(y * 0.5) : 2.6 * Math.tanh(y * 0.385);
    this.air += this.kAir * (y - this.air);
    this.hp += this.kHp * (this.air - this.hp);
    return this.air - this.hp;
  }
}

/** Reflexiones cortas del entorno: red de cuatro retardos realimentados. */
class Room {
  constructor(fs) {
    this.n = [0.0297, 0.0371, 0.0411, 0.0537].map((s) => Math.round(s * fs));
    this.b = this.n.map(() => new Float32Array(4096));
    this.lp = new Float64Array(4); this.w = 0; this.g = 0.55;
    this.k = 1 - Math.exp(-TAU * 2600 / fs); this.L = 0; this.R = 0;
  }
  run(x) {
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const y = this.b[i][(this.w - this.n[i]) & 4095];
      this.lp[i] += this.k * (y - this.lp[i]); s += this.lp[i];
    }
    for (let i = 0; i < 4; i++) this.b[i][this.w] = x + this.g * (this.lp[i] - s * 0.5);
    this.w = (this.w + 1) & 4095;
    this.L = this.lp[0] - this.lp[2]; this.R = this.lp[1] - this.lp[3];
  }
}

/* ---------- sintetizador ---------- */

class EngineSynth {
  constructor(fs, engine, opts = {}) {
    this.fs = fs; this.rng = new Noise();
    this.theta = 0;
    this.pops = Array.from({ length: 10 }, () => ({ on: false, t: 0, a: 0, kr: 0, kf: 0, r: 0, f: 0, h: 0, bank: 0 }));
    this.room = new Room(fs);
    this.L = 0; this.R = 0; this.fired = 0; this.popFlag = 0;
    this.mix = { pops: 1, cabin: 0.4 };
    this.setEngine(engine, opts.calibrate !== false);
  }

  setEngine(e, calibrate = true) {
    const fs = this.fs, lp = (f) => 1 - Math.exp(-TAU * f / fs);
    this.e = e;
    const n = this.n = e.fire.length;
    this.prev = new Float64Array(n).fill(0);
    this.A = new Float64Array(n);      // fuerza de cada combustión
    this.P = new Float64Array(n);      // presión que queda en el cilindro
    this.crack = new Float64Array(n);
    this.jit = new Float64Array(n);
    // ningún cilindro es idéntico a otro
    const own = new Noise(0x5bd1e995 + n * 7919);
    this.trimCyl = Float64Array.from({ length: n }, () => 1 + 0.06 * own.next());
    this.headers = e.fire.map((_, i) => {
      const p = new Pipe();
      const mult = e.hdr ? e.hdr[i] : 1 + 0.07 * own.next();
      p.tune((2 * e.header * mult * fs) / SOUND_HOT, -0.56, lp(5800));
      return p;
    });
    // tramo que cruza por debajo del motor para llevar un lado del bóxer hasta el turbo
    this.cross = null; this.crossLp = 0;
    if (e.cross) { this.cross = new Pipe(); this.cross.tune(e.cross.len * fs / SOUND_HOT, -0.3, lp(2600)); this.kCross = lp(e.cross.damp || 2200); }
    this.twoBanks = e.bank.some((b) => b === 1);
    this.ex = [new Exhaust(), new Exhaust()];
    this.ex[0].tune(fs, e, 1); this.ex[1].tune(fs, e, 1.04);
    this.intake = new Pipe(); this.intake.tune((2 * e.intake * fs) / SOUND_AIR, -0.55, lp(2600));
    this.kIn = lp(1300); this.inLp = 0;
    this.kBlk = lp(120); this.blk = 0; this.blk2 = 0;
    this.tickBp = new Biquad().bandpass(fs, 3600, 1.2); this.tick = 0; this.kTick = Math.exp(-1 / (0.0006 * fs));
    this.clat1 = new Biquad().bandpass(fs, 1450, 3); this.clat2 = new Biquad().bandpass(fs, 2700, 4);
    this.clat = 0; this.kClat = Math.exp(-1 / (0.0011 * fs));
    this.kDump = 1 / (0.0016 * fs);
    this.kCrack = Math.exp(-1 / (0.0005 * fs));
    // sobrealimentación
    this.spool = 0; this.phW = 0; this.phW2 = 0; this.whoosh = new Biquad().bandpass(fs, 3200, 0.8);
    this.bov = 0; this.bovT = 0; this.bovBp = new Biquad().bandpass(fs, 2400, 1.1); this.loadPrev = 0;
    this.kTurbo = lp(2600); this.tl = [0, 0];
    this.phG = 0; this.phG2 = 0; this.phS = 0;
    this.cab = [0, 1].map(() => [new Biquad().peak(fs, 85, 0.9, 6), new Biquad().lowpass(fs, 1500, 0.6)]);
    this.dc = [0, 0, 0, 0];
    this.drift = 0; this.rip = 0; this.popWait = 0; this.gain = 1; this.cnt = 0;
    if (calibrate) this.gain = EngineSynth.calibrate(fs, e);
  }

  /** Mide el volumen propio de cada motor para que todos suenen parecido de fuertes. */
  static calibrate(fs, e) {
    const s = new EngineSynth(fs, e, { calibrate: false });
    s.mix = { pops: 0, cabin: 0.4 };
    let sum = 0; const N = Math.round(fs * 0.35), skip = Math.round(fs * 0.12);
    for (let i = 0; i < N; i++) {
      s.sample(e.redline * 0.62, 0.85, false, 0, 0);
      if (i > skip) sum += s.L * s.L + s.R * s.R;
    }
    const rms = Math.sqrt(sum / (2 * (N - skip)));
    return clamp(0.2 / Math.max(rms, 1e-4), 0.02, 40);
  }

  pop(size, bank) {
    const p = this.pops.find((q) => !q.on); if (!p) return;
    const fs = this.fs, r = this.rng;
    const len = 0.0018 + 0.006 * size * (0.6 + 0.8 * r.uni());
    p.on = true; p.t = Math.round(0.1 * fs); p.a = size;
    p.kr = 1 - Math.exp(-1 / (0.00016 * fs)); p.kf = 1 - Math.exp(-1 / (len * fs));
    p.r = p.f = size * 3.4; p.h = size * (0.5 + 1.6 * r.uni()); p.bank = bank;
    this.popFlag = Math.max(this.popFlag, size);
  }

  /** Avanza una muestra. shaft = rpm del secundario, para el silbido de engranajes. */
  sample(rpm, load, cut, shaft, overrun) {
    const e = this.e, fs = this.fs, rng = this.rng, n = this.n;
    const x = clamp(rpm / e.redline, 0, 1.1);
    const alive = rpm > 60;

    // el giro no es perfectamente regular: cada explosión empuja
    if ((this.cnt++ & 63) === 0) this.drift += (rng.next() - this.drift) * 64 / fs / 0.35;
    const slow = Math.min(1, (e.idle / Math.max(rpm, 200)) ** 2);
    const rpmI = rpm * (1 + slow * (0.02 * this.drift + 0.05 * this.rip));
    this.theta += rpmI * 6 / fs; if (this.theta >= 720) this.theta -= 720;

    let h0 = 0, h1 = 0, hx = 0, suck = 0, press = 0, torque = 0;
    const rotary = !!e.rotary;
    const evo = rotary ? 118 : 138;
    const ramp = Math.min(e.diesel ? 24 : 20 - 11 * load, 0.006 * Math.max(rpm, 300));
    const cam = e.vtec && rpm > e.vtec && load > 0.3 ? 1 : 0;
    const close = 372 + cam * 12;
    const flowN = Math.min(1, rpm / 2600);

    if (this.popWait > 0) this.popWait--;

    for (let i = 0; i < n; i++) {
      let p = this.theta - e.fire[i]; if (p < 0) p += 720;
      const was = this.prev[i]; this.prev[i] = p;

      if (p < was - 360) { // encendido
        this.fired |= 1 << i;
        this.jit[i] = 2.5 * rng.next();
        if (cut || !alive) {
          this.A[i] = 0;
          if (cut && e.pops * this.mix.pops > 0 && this.popWait <= 0 && rng.uni() < 0.3) {
            this.pop((0.25 + 0.5 * rng.uni()) * Math.min(1.3, 0.5 + e.pops) * this.mix.pops, e.bank[i]);
            this.popWait = 0.03 * fs;
          }
        } else {
          const rough = 0.05 + 0.2 * (e.rough || 1) * (1 - load) * (1 - load) * (0.4 + 0.6 * slow);
          let a = (0.2 + 0.8 * load) * this.trimCyl[i] * (1 + rough * rng.next());
          if (rotary && load < 0.12 && rng.uni() < 0.22) a *= 0.15;           // fallo de ralentí del rotativo
          if (overrun > 0.5) a *= rng.uni() < 0.35 ? 0.35 : 1.1;              // corte de inyección en retención
          this.A[i] = a;
          if (overrun > 0.5 && x > 0.33 && this.popWait <= 0) {
            const pr = e.pops * this.mix.pops * 0.16 * Math.min(1, x * 1.4) * overrun;
            if (rng.uni() < pr) {
              this.pop((0.15 + 0.75 * rng.uni() ** 2) * Math.min(1.2, 0.5 + e.pops), e.bank[i]);
              this.popWait = (0.012 + 0.07 * rng.uni()) * fs;
            }
          }
        }
        this.rip += this.A[i] * 0.5;
        if (e.diesel) this.clat += (0.5 + 0.5 * load) * (0.7 + 0.3 * rng.next());
      }

      const q = p - this.jit[i], qw = was - this.jit[i];
      if (qw < evo && q >= evo) { // abre la válvula de escape
        this.P[i] = this.A[i];
        this.crack[i] = this.A[i] * (0.1 + 1.5 * load) * (rotary ? 1.5 : 1);
        this.tick += 0.6;
      }
      let src = 0;
      if (q > evo && q < close) {
        const open = q < evo + ramp ? smooth((q - evo) / ramp) : smooth((close - q) / 60);
        const flow = this.P[i] * open;
        this.P[i] -= flow * this.kDump;
        const push = q > 180 && q < 360 ? Math.sin((q - 180) * Math.PI / 180) * 0.05 * (0.3 + load) * flowN : 0;
        src = flow + this.crack[i] * open * 0.55 + push * open;
        this.crack[i] *= this.kCrack;
        src += rng.next() * open * ((0.07 + 0.1 * load) * flow + 0.006 * (0.1 + load) * flowN);
      }
      const y = this.headers[i].run(src * 1.7);
      if (this.cross && e.cross.side[i]) hx += y; else if (e.bank[i]) h1 += y; else h0 += y;

      if (q > 352 && q < 585 + cam * 20) {
        const s = Math.sin(Math.PI * (q - 352) / (233 + cam * 20));
        suck += s * s * (0.22 + 0.78 * load) * flowN * (1 + 0.8 * cam);
        if (qw <= 352) this.tick += 0.4;
      }
      if (p < 140) { const g = this.A[i] * Math.exp(-p / 38); press += g; torque += g * Math.sin(p * Math.PI / 180); }
    }
    if (this.cross) { this.crossLp += this.kCross * (this.cross.run(hx) - this.crossLp); h0 += this.crossLp * (e.cross.gain ?? 1); }
    this.rip *= 1 - 14 / fs * Math.max(1, rpm / 900);

    // turbina: absorbe parte de los pulsos
    const ind = e.induction || { type: 'na' };
    let back0 = h0, back1 = h1;
    if (ind.type === 'turbo') {
      this.tl[0] += this.kTurbo * (h0 - this.tl[0]); this.tl[1] += this.kTurbo * (h1 - this.tl[1]);
      back0 = lerp(h0, this.tl[0], 0.72) * 0.8; back1 = lerp(h1, this.tl[1], 0.72) * 0.8;
    }

    // petardeos dentro del escape
    for (const p of this.pops) {
      if (!p.on) continue;
      p.f -= p.kf * p.f; p.r -= p.kr * p.r; p.h *= 0.9965;
      const y = p.f - p.r + p.h * rng.next() * 0.8;
      if (p.bank) back1 += y; else back0 += y;
      if (--p.t <= 0) p.on = false;
    }

    let L, R;
    if (this.twoBanks) {
      const a = this.ex[0].run(back0), b = this.ex[1].run(back1);
      L = a * 0.86 + b * 0.5; R = b * 0.86 + a * 0.5;
    } else { const a = this.ex[0].run(back0); L = R = a * 0.92; }

    // admisión, bloque y mecánica
    const it = this.intake.run(-suck * 0.55 + suck * rng.next() * 0.1);
    this.inLp += this.kIn * (it - this.inLp);
    const inl = this.inLp * (e.intakeGain ?? 0.5) * (0.35 + 0.65 * load);
    this.blk += this.kBlk * (press - this.blk); this.blk2 += this.kBlk * 0.12 * (this.blk - this.blk2);
    const body = (this.blk - this.blk2) * (0.75 + 0.9 * slow) * (e.body ?? 1);
    this.tick *= this.kTick;
    let mech = this.tickBp.run(this.tick * rng.next()) * 0.05 * (0.4 + x);
    if (e.diesel) {
      this.clat *= this.kClat; const c = this.clat * rng.next();
      mech += (this.clat1.run(c) * 0.9 + this.clat2.run(c) * 0.5) * e.diesel * (1 - 0.55 * x);
    }
    let mono = inl + body + mech;

    // turbo, compresor y válvula de descarga
    if (ind.type === 'turbo') {
      const want = clamp(load * Math.pow(x * 1.9, 1.15), 0, 1);
      this.spool += (want - this.spool) / fs / (want > this.spool ? ind.lag : ind.lag * 1.8);
      const f = (2600 + 8800 * this.spool) * (ind.pitch || 1);
      this.phW = (this.phW + f / fs) % 1; this.phW2 = (this.phW2 + f * 1.51 / fs) % 1;
      const s2 = this.spool * this.spool;
      if ((this.cnt & 255) === 0) this.whoosh.bandpass(fs, 1400 + 3600 * this.spool, 0.8);
      mono += (Math.sin(this.phW * TAU) + 0.3 * Math.sin(this.phW2 * TAU)) * 0.055 * s2 * ind.whine
        + this.whoosh.run(rng.next()) * 0.16 * s2 * ind.whine;
      if (this.loadPrev - load > 0.25 && this.spool > 0.35 && this.bov < 0.05 && ind.bov !== 'none') {
        this.bov = this.spool; this.bovT = 0; this.loadPrev = load;
      }
      this.loadPrev += (load - this.loadPrev) / fs / 0.12;
      if (this.bov > 0.003) {
        this.bovT += 1 / fs;
        const flutter = ind.bov === 'flutter';
        const am = flutter ? Math.pow(0.5 + 0.5 * Math.cos(TAU * (27 * this.bovT - 16 * this.bovT * this.bovT)), 3) : 1;
        if ((this.cnt & 127) === 0) this.bovBp.bandpass(fs, flutter ? 1100 + 900 * this.bov : 1500 + 3200 * this.bov, flutter ? 1.6 : 0.9);
        mono += this.bovBp.run(rng.next()) * this.bov * am * (flutter ? 0.6 : 0.45) * (ind.boost || 1);
        this.bov *= 1 - 1 / fs / (flutter ? 0.22 : 0.14);
      }
    } else if (ind.type === 'super') {
      const f = rpmI / 60 * 11 * (ind.pitch || 1);
      this.phW = (this.phW + f / fs) % 1;
      const s = Math.sin(this.phW * TAU);
      mono += (s + 0.35 * Math.sin(2 * this.phW * TAU) + 0.12 * s * s * s) * 0.085 * ind.whine * Math.min(1, x * 1.5) * (0.25 + 0.75 * load);
    }

    // dientes rectos de competición
    if (e.gearWhine && shaft > 20) {
      this.phG = (this.phG + shaft / 60 * 23 / fs) % 1; this.phG2 = (this.phG2 + rpmI / 60 * 17 / fs) % 1;
      mono += (Math.sin(this.phG * TAU) + 0.5 * Math.sin(this.phG2 * TAU)) * 0.045 * e.gearWhine * Math.min(1, shaft / 1500) * (0.35 + 0.65 * load);
    }

    this.room.run((L + R) * 0.5);
    L += mono + this.room.L * 0.2; R += mono + this.room.R * 0.2;

    // desde dentro del coche: menos agudos, más grave
    const c = this.mix.cabin;
    if (c > 0.001) {
      L = lerp(L, this.cab[0][1].run(this.cab[0][0].run(L)), c);
      R = lerp(R, this.cab[1][1].run(this.cab[1][0].run(R)), c);
    }
    const d = this.dc;
    d[1] = L - d[0] + 0.9985 * d[1]; d[0] = L; d[3] = R - d[2] + 0.9985 * d[3]; d[2] = R;
    // iguala en parte el volumen entre ralentí y plena carga: en el coche hay ruido de fondo
    const lift = this.gain * (1 + 0.9 * (1 - load) * (1 - load) + 0.8 * slow);
    this.L = d[1] * lift; this.R = d[3] * lift;
  }
}

/* ---------- conducción: velocidad -> marcha, rpm y gas ---------- */

// Carácter de cada tipo de caja. Cada coche corrige lo suyo con su campo tr (ver js/engines.js).
// shift: tiempo sin tracción; engage: lo que tarda en acoplar; soft: cuánto se alargan los dos con poco gas
// keep: gas que conserva al subir de marcha; blip: golpe de gas al reducir; pop: petardeo al subir a fondo
// think: lo que tarda en decidirse a reducir; skip: marchas que puede bajar de una vez; brk: cuánto reduce al frenar
// lo: a qué giro sube con poco gas (rpm, o fracción si es menor que 1); hi: fracción del corte a fondo
// stall y lock: giro al que patina el convertidor de par y marcha desde la que va bloqueado
// low: cuánto deja caer las vueltas antes de reducir sin gas (0 ralentí, 1 el giro de lo); block: con el pie levantado va directa a la marcha que toca
// guard: reduce sola antes de calarse aunque mandes tú; self: también sube sola en el corte
const BOXES = {
  manual: { low: 0.3, block: true, shift: 0.22, engage: 0.26, soft: 1.25, stiff: 26, damp: 0.38, dwell: 0.9, keep: 0, blip: 0.55, pop: 0, think: 0.35, skip: 2, brk: 0.35, lo: 0.36, hi: 0.9 },
  auto: { low: 0.42, shift: 0.1, engage: 0.14, soft: 1.9, stiff: 20, damp: 0.85, dwell: 0.7, keep: 0.65, blip: 0.4, pop: 0, think: 0.25, skip: 4, brk: 0.15, lo: 0.24, hi: 0.94, stall: 2200, lock: 2, guard: true },
  dct: { low: 0.4, shift: 0.05, engage: 0.08, soft: 2, stiff: 34, damp: 0.6, dwell: 0.45, keep: 0.3, blip: 0.6, pop: 0.8, think: 0.12, skip: 2, brk: 0.4, lo: 0.26, hi: 0.96, guard: true },
  seq: { low: 0.5, shift: 0.045, engage: 0.06, soft: 1.3, stiff: 42, damp: 0.42, dwell: 0.3, keep: 0, blip: 0.7, pop: 1, think: 0.08, skip: 1, brk: 0.8, lo: 0.5, hi: 0.975, guard: true },
  moto: { low: 0.4, shift: 0.1, engage: 0.1, soft: 1.4, stiff: 38, damp: 0.45, dwell: 0.5, keep: 0, blip: 0.6, pop: 0, think: 0.2, skip: 1, brk: 0.45, lo: 0.34, hi: 0.95 },
};
// normal son los puntos de cambio propios del coche; los demás los adelantan o los retrasan
const STYLES = {
  calm: (lo, hi) => [lo * 0.8, hi - 0.18], normal: (lo, hi) => [lo, hi],
  sport: (lo, hi) => [lerp(lo, 1, 0.3), Math.max(hi, 0.965)], track: (lo, hi) => [Math.max(lo, lerp(lo, 1, 0.68)), Math.max(hi, 0.985)],
};

class DriveModel {
  constructor(engine) {
    this.mode = 'gps'; this.style = 'normal'; this.manual = false; this.gearbox = 'real'; this.thinking = 0;
    this.want = 0; this.ask = 0; this.alert = 0; this.mood = 0; this.steady = 0; this.lift = 0; this.pushed = 0; // lo que sabe la centralita del cambio
    this.scale = 1; this.sens = 1; this.real = null; this.off = 9; // pedal de verdad, si se conoce
    this.vT = 0; this.aT = null; this.v = 0; this.acc = 0; this.pedal = 0; this.brake = 0; this.rev = 0;
    this.gear = 0; this.rpm = 0; this.rpmV = 0; this.load = 0; this.demand = 0; this.hold = 0;
    this.ign = false; this.running = false; this.crank = 0; this.cut = false; this.cutT = 0;
    this.sh = null; this.since = 9; this.still = 0; this.overrun = 0; this.shiftPop = 0; this.flare = 0; this.lastDir = 1;
    this.setEngine(engine);
  }
  setEngine(e) {
    const old = this.e; this.e = e; this.setBox(); this.sh = null;
    if (this.gear > e.gears.length) this.gear = e.gears.length;
    if (old && this.running) {
      this.rpm = clamp(this.rpm / old.redline * e.redline, e.idle, e.redline); this.rpmV = 0;
      if (this.gear > 0 && !this.manual) this.gear = this.bestGear();
    }
  }
  /** Caja del propio coche o la que se elija en ajustes, siempre con las relaciones del coche. */
  setBox(kind = this.gearbox) {
    const e = this.e; this.gearbox = BOXES[kind] ? kind : 'real';
    this.box = this.gearbox === 'real' ? { ...(BOXES[e.box] || BOXES.manual), ...e.tr } : BOXES[kind];
    const lo = this.box.lo; this.lo = lo > 1 ? lo / e.redline : lerp(e.idle / e.redline, 1, lo);
  }
  start() { if (!this.ign) { this.ign = true; this.crank = 0; } }
  stop() { this.ign = false; this.running = false; }

  shaft(g = this.gear) { // rpm del motor si el embrague estuviera cerrado en esa marcha
    if (g < 1) return 0;
    return this.v * this.scale / this.e.wheel * this.e.gears[g - 1] * this.e.final * 60 / TAU;
  }
  curve(x) { return x < 0.03 ? 0.4 : 0.5 + 0.5 * Math.sin(Math.PI * clamp((x + 0.12) / 1.3, 0, 1)); }
  /** Giro entre el de conducir suave (0) y el de ir a fondo (1). */
  point(x) {
    const e = this.e, [lo, hi] = (STYLES[this.style] || STYLES.normal)(this.lo, this.box.hi);
    return e.redline * lerp(Math.max(lo, 1.8 * e.idle / e.redline), hi, clamp(x, 0, 1));
  }
  // un acelerón normal de ciudad apenas mueve el punto de cambio; exigirle de verdad, sí
  upPoint(hold = this.ask) { return this.point(Math.max(smooth((hold - 0.28) / 0.62), this.alert)); }
  /** Programa del cambio, como el de una centralita: prioriza el consumo, estira si le exiges y se acuerda de cómo conduces. */
  program(dt) {
    const w = this.want, cruise = this.steady > 0 ? smooth((this.steady - 1.2) / 2) : 0;
    this.hold = w > this.hold ? this.hold + (w - this.hold) * (1 - Math.exp(-dt / 0.15)) : this.hold + (w - this.hold) * (1 - Math.exp(-dt / 1.2));
    // velocidad estable: marcha larga
    this.steady = Math.abs(this.acc) < 0.4 && w < 0.45 && this.v > 4 ? this.steady + dt : Math.max(0, this.steady - dt * 4);
    // ánimo del conductor: sube en unos segundos de pisar o frenar fuerte y se olvida en medio minuto
    const push = Math.max(smooth((w - 0.4) / 0.4), smooth((-this.acc - 2.2) / 2.5));
    this.mood += (push - this.mood) * (1 - Math.exp(-dt / (push > this.mood ? 5 : this.steady > 3 ? 12 : 28)));
    // al levantar el pie de golpe tras exigirle, aguanta la marcha un momento
    this.pushed = Math.max(w, this.pushed - dt / 1.5);
    if (w > 0.35) this.lift = 0; else if (this.pushed > 0.5 && w < 0.2) this.lift = 0.8 + 3 * this.mood;
    this.lift = Math.max(0, this.lift - dt);
    const mood = this.mood * (this.style === 'calm' ? 0.4 : 1);
    this.ask = this.hold * (1 - 0.6 * cruise);
    this.alert = 0.45 * smooth(mood / 0.6) * (1 - 0.8 * cruise); // conduciendo alegre no corre a meter la larga
  }
  /** Marcha de salida: algunas automáticas arrancan en segunda si no se les exige. */
  firstGear() { return this.box.first && this.want < 0.65 && this.mood < 0.5 && (this.style === 'normal' || this.style === 'calm') ? this.box.first : 1; }
  bestGear() {
    const up = this.upPoint();
    for (let g = 1; g <= this.e.gears.length; g++) if (this.shaft(g) < up) return g;
    return this.e.gears.length;
  }
  /** Marcha que toca ahora. Devuelve la actual si no hay que cambiar. */
  pick(dt) {
    const box = this.box, e = this.e, red = e.redline, idle = e.idle, n = e.gears.length, g = this.gear, now = this.shaft(), first = this.firstGear();
    const lo = this.point(0), up = this.upPoint(), coast = idle + box.low * (lo - idle), lug = Math.max(coast, lo * 0.62);
    const braking = this.acc < -0.8, racing = this.style === 'track';
    // la primera es para salir: rodando no se mete, salvo que se le exija de verdad
    const least = this.v < (box.block ? 1.6 : 2.2) || racing || (this.want > 0.6 && !braking && this.shaft(1) < red * 0.55) ? first : Math.max(first, Math.min(2, n));
    // --- subir ---
    const top = now > red * box.hi * 0.97;
    if (g < n && now > up && this.since > box.dwell && (this.lastDir === 1 || this.since > 2.5 || top) && ((this.acc > -0.3 && !this.lift) || now > red * 0.97)) {
      let k = g + 1;
      if (this.want < (box.upskip ? 0.58 : 0.3) && this.ask < (box.upskip ? 0.6 : 0.45) && this.style !== 'sport' && this.style !== 'track') // al dejar de acelerar, directa a la larga
        for (const far = g + (box.block ? 3 : box.upskip ? 2 : 1); k < far && k < n && this.shaft(k + 1) > lug * 1.2;) k++;
      if (this.shaft(k) > lug * 1.12 || top) return k; // que no tenga que volver a bajar enseguida
    }
    // --- bajar ---
    if (g <= least || this.since < box.dwell * (braking ? 0.6 : 1.2)) return g;
    let to = g;
    if (this.acc < -0.3) {
      // sin gas deja caer las vueltas; frenando fuerte o conduciendo alegre reduce antes
      const sporty = this.style === 'track' ? 0.5 : this.style === 'sport' ? 0.25 : 0;
      const brk = clamp((-this.acc - 1.8 + 3 * sporty) / 4, 0, 1) * Math.min(1, box.brk + sporty + 0.5 * this.mood);
      const goal = this.point(brk) * 0.88, fits = (k) => brk > 0.08 && this.shaft(k) < goal;
      if (fits(g - 1)) { to = g - 1; while (to > least && g - to < box.skip && fits(to - 1)) to--; }
      else if (now < coast) { to = g - 1; if (box.block) while (to > least && this.shaft(to) < lo * 0.6) to--; }
      this.thinking = 0; return Math.max(to, least);
    }
    if (this.lastDir === 1 && this.since < 2.5 && this.want < 0.7) return g;
    const goal = this.upPoint(Math.max(this.ask, this.want)) * 0.8, fits = (k) => this.shaft(k) < goal;
    if (this.want > 0.55 && fits(g - 1)) { to = g - 1; while (to > least && g - to < box.skip && fits(to - 1)) to--; } // pide fuerza
    else if (now < (this.want > 0.15 ? lug : coast)) { to = g - 1; while (to > least && this.shaft(to) < lug && this.shaft(to - 1) < lo) to--; } // va ahogado
    if (to === g) { this.thinking = 0; return g; }
    this.thinking += dt; return this.thinking > box.think ? to : g;
  }
  shiftTo(g) {
    if (g === this.gear || g < 0 || g > this.e.gears.length) return false;
    if (g > 0 && g < this.gear && this.shaft(g) > this.e.redline * 1.02) return false;
    const up = g > this.gear;
    const direct = g === 0 || this.gear === 0;
    const slow = lerp(this.box.soft, 1, smooth(clamp(this.hold * 1.3 + (this.style === 'track' ? 0.5 : this.style === 'sport' ? 0.25 : 0), 0, 1)));
    const cut = this.box.shift * slow;
    this.sh = direct ? null : { t: 0, up, from: this.rpm, cut, dur: cut + this.box.engage * slow };
    this.thinking = 0; this.gear = g; this.since = 0; this.rpmV = 0; this.lastDir = up ? 1 : -1;
    return true;
  }
  request(dir) { // levas
    if (!this.running) return;
    const g = this.gear + dir;
    if (g < 0 || (g === 0 && this.v > 1.5)) return;
    this.shiftTo(g);
  }

  step(dt) {
    const e = this.e, idle = e.idle, red = e.redline;
    // --- velocidad ---
    if (this.mode === 'gps') {
      const old = this.v;
      if (this.aT == null) {
        this.v += (this.vT - this.v) * (1 - Math.exp(-dt / 0.16));
        this.acc += ((this.v - old) / dt - this.acc) * (1 - Math.exp(-dt / 0.2));
      } else {
        // con un dato de GPS por segundo la velocidad llega a escalones: derivarla parecería pisar y soltar a cada dato
        this.acc += (this.aT - this.acc) * (1 - Math.exp(-dt / 0.2));
        this.v = Math.max(0, this.v + (this.vT > 0.15 ? this.aT * dt : 0) + (this.vT - this.v) * (1 - Math.exp(-dt / (this.vT < 0.15 ? 0.16 : 0.45))));
      }
      if (this.vT < 0.15 && this.v < 0.15) this.v = 0;
      // cuánto pedal haría falta para acelerar así
      const full = Math.min(3.1, 62 / Math.max(this.v, 1)) / this.sens;
      const resist = this.v > 0.5 ? 0.1 + 0.00042 * this.v * this.v : 0;
      const d = clamp((this.acc + resist) / full, 0, 1);
      // al cambio le importa el esfuerzo de acelerar; mantener la velocidad pide poco motor
      const want = clamp((this.acc + resist * 0.35) / full, 0, 1);
      this.want += ((this.real != null && this.off <= 0.8 ? this.real : want) - this.want) * (1 - Math.exp(-dt / 0.15));
      if (this.real == null) this.demand += (d - this.demand) * (1 - Math.exp(-dt / (d > this.demand ? 0.12 : 0.16)));
      else {
        this.off = this.real < 0.02 ? this.off + dt : 0;
        // con poco pedal un eléctrico retiene: eso suena a soltar gas. Sin pedal y sin frenar, lleva el control de crucero
        const p = this.off > 0.8 && this.acc > -0.3 ? d : this.real < 0.35 ? this.real * clamp(1 + (this.acc + 0.3) / 0.7, 0, 1) : this.real;
        this.demand += (p - this.demand) * (1 - Math.exp(-dt / 0.05));
      }
    } else {
      this.demand += (this.pedal - this.demand) * (1 - Math.exp(-dt / 0.05));
      const r = this.gear > 0 ? e.gears[this.gear - 1] * e.final / e.wheel : 0;
      let F = 0;
      if (this.gear > 0 && this.running && (!this.sh || this.box.keep)) {
        F = this.demand * this.curve(this.rpm / red) * e.torque * r * 0.88;
        if (this.sh) F *= this.box.keep;
        if (this.cut || this.shaft() > red) F = 0;
        F -= (1 - this.demand) * e.torque * 0.1 * r * clamp(this.shaft() / red, 0, 1);
        F = Math.min(F, e.mass * 11);
      }
      this.want = this.demand;
      const v0 = this.v;
      F -= this.v > 0.05 ? 0.38 * this.v * this.v + e.mass * 0.12 + this.brake * e.mass * 9 : 0;
      this.v = Math.max(0, this.v + F / e.mass * dt);
      this.acc = (this.v - v0) / dt;
    }
    this.program(dt);
    this.since += dt; this.still = this.v < 0.4 ? this.still + dt : 0;

    // --- contacto y arranque ---
    if (!this.ign) {
      this.running = false; this.load = 0; this.cut = false; this.overrun = 0; this.sh = null; this.gear = 0;
      this.rpm = Math.max(0, this.rpm - dt * (350 + this.rpm * 1.6)); return;
    }
    if (!this.running) {
      this.crank += dt; this.load = 0.25; this.gear = 0;
      this.rpm += ((210 + 45 * Math.sin(this.crank * 34)) - this.rpm) * (1 - Math.exp(-dt / 0.05));
      if (this.crank > 0.75) { this.running = true; this.flare = 1; this.rpm = 420; }
      return;
    }
    this.flare = Math.max(0, this.flare - dt / 0.9);

    // --- selección de marcha ---
    const n = e.gears.length;
    if (!this.manual) {
      const wants = this.mode === 'gps' ? this.v > 0.5 : (this.pedal > 0.04 || this.v > 0.5);
      if (this.gear === 0 && wants && this.rev < 0.05) this.gear = this.v > 3 ? this.bestGear() : this.firstGear();
      else if (this.gear > 0 && this.still > 1.2 && !wants) this.gear = 0;
      else if (this.gear > 0 && !this.sh) {
        const g = this.pick(dt); if (g !== this.gear) this.shiftTo(g);
      }
    }

    else if (this.gear > 0 && !this.sh && this.since > this.box.dwell) { // mandas tú, pero la caja se protege como la real
      if (this.box.self && this.gear < n && this.shaft() > red * 0.985 && this.demand > 0.1) this.shiftTo(this.gear + 1);
      else if (this.box.guard && this.gear > 1 && this.shaft() < idle * 1.08) this.shiftTo(this.gear - 1);
    }

    // --- rpm y gas ---
    let gas = this.demand;
    const free = this.gear === 0;
    if (free) {
      gas = this.mode === 'gps' ? Math.max(this.rev, this.real || 0) : Math.max(this.rev, this.pedal);
      const J = e.inertia, x = this.rpm / red;
      const idleTarget = idle * (1 + 0.55 * this.flare);
      const hold = clamp((idleTarget - this.rpm) / idle * 2.2 + 0.12, 0, 0.5);
      this.load += (Math.max(gas, hold * 0.6) - this.load) * (1 - Math.exp(-dt / 0.03));
      const drive = this.cut ? 0 : Math.max(gas, hold) * this.curve(x) * e.torque * 0.75;
      const fric = e.torque * (0.05 + 0.16 * x);
      this.rpm += (drive - fric) / J * dt * 60 / TAU;
      if (gas < 0.03 && this.rpm < idleTarget) this.rpm += (idleTarget - this.rpm) * (1 - Math.exp(-dt / 0.12));
      this.rpmV = 0;
    } else {
      const sh = this.shaft();
      if (this.sh) {
        const s = this.sh; s.t += dt;
        const target = Math.max(sh, idle);
        this.rpm = lerp(s.from, target, smooth(s.t / s.dur));
        if (s.up) gas *= s.t < s.cut ? this.box.keep : lerp(this.box.keep, 1, smooth((s.t - s.cut) / (s.dur - s.cut)));
        else gas = Math.max(gas, s.t < s.dur * 0.75 ? this.box.blip * clamp((sh / idle - 1.4) / 0.8, 0, 1) : 0);          // golpe de gas al reducir
        if (s.t >= s.dur) {
          if (s.up && this.hold > 0.55 && this.box.pop) this.shiftPop = this.box.pop;
          this.rpmV = s.up ? -900 * this.hold : 0; this.sh = null;
        }
      } else if (this.box.stall) {
        // convertidor de par: el motor se adelanta a las ruedas hasta que se bloquea
        const launch = lerp(idle, Math.max(this.box.stall, idle * 1.6), Math.min(1, this.demand * 1.2)), u = sh / launch / 1.3;
        let target = u < 1 ? launch * (1 + 0.3 * u * u) : sh;
        if (this.gear < this.box.lock) target += 350 * this.demand * clamp(1 - sh / red, 0, 1);
        const w = u < 1 ? 8 : this.box.stiff, z = this.box.damp;
        this.rpmV += ((target - this.rpm) * w * w - 2 * z * w * this.rpmV) * dt;
        this.rpm += this.rpmV * dt;
      } else {
        // por debajo de cierto giro el embrague patina
        const launch = idle * 1.08 + this.demand * 0.3 * (red - idle);
        const slip = sh < launch;
        const target = slip ? Math.max(sh, this.v > 0.3 || this.demand > 0.05 ? lerp(launch, sh, smooth(sh / launch) * 0.6) : idle, idle) : sh;
        const w = slip ? 9 : this.box.stiff, z = slip ? 1 : this.box.damp;
        this.rpmV += ((target - this.rpm) * w * w - 2 * z * w * this.rpmV) * dt;
        this.rpm += this.rpmV * dt;
      }
      this.load += (gas - this.load) * (1 - Math.exp(-dt / 0.025));
    }

    // --- limitador ---
    if (this.rpm > red) { this.cut = true; this.cutT = 0; if (this.rpm > red * 1.012) { this.rpm = red * 1.012; this.rpmV = 0; } }
    else if (this.cut) { this.cutT += dt; if (this.cutT > 0.05 || this.rpm < red * 0.97) this.cut = false; }
    if (this.cut && !free) this.rpm = Math.min(this.rpm, red * (1 - 0.012 * Math.random()));
    if (this.rpm < 0) this.rpm = 0;

    const lifting = gas < 0.04 && this.rpm > idle * 1.7 && !this.sh;
    this.overrun += ((lifting ? 1 : 0) - this.overrun) * (1 - Math.exp(-dt / (lifting ? 0.06 : 0.02)));
  }
}

/* ---------- procesador ---------- */

const Base = typeof AudioWorkletProcessor === 'undefined' ? class { constructor() { this.port = { postMessage() {} }; } } : AudioWorkletProcessor;

class EngineProcessor extends Base {
  constructor(o) {
    super();
    this.fs = typeof sampleRate === 'undefined' ? 48000 : sampleRate;
    const { engine, settings } = o.processorOptions;
    this.synth = new EngineSynth(this.fs, engine); this.drive = new DriveModel(engine);
    this.vol = 0.8; this.volS = 0; this.mute = false; this.road = 0; this.fade = 1; this.next = null;
    this.rpmA = 0; this.loadA = 0; this.tick = 0; this.peak = 0; this.coast = 1; this.env = 0.02; this.lowL = 0; this.lowR = 0;
    this.apply(settings || {});
    this.port.onmessage = (ev) => this.message(ev.data);
  }
  apply(s) {
    const d = this.drive;
    for (const k of ['mode', 'style', 'manual', 'scale', 'sens']) if (s[k] !== undefined) d[k] = s[k];
    if (s.gearbox !== undefined && s.gearbox !== d.gearbox) d.setBox(s.gearbox);
    if (s.pops !== undefined) this.synth.mix.pops = s.pops;
    if (s.cabin !== undefined) this.synth.mix.cabin = s.cabin;
    if (s.volume !== undefined) this.vol = s.volume;
    if (s.road !== undefined) this.road = s.road;
    if (s.coast !== undefined) this.coast = s.coast;
  }
  message(m) {
    const d = this.drive;
    if (m.type === 'speed') { d.vT = Math.max(0, m.v); d.aT = m.a ?? null; d.real = m.pedal ?? null; }
    else if (m.type === 'pedals') { if (m.pedal !== undefined) d.pedal = m.pedal; if (m.brake !== undefined) d.brake = m.brake; if (m.rev !== undefined) d.rev = m.rev; }
    else if (m.type === 'settings') { if (m.settings.mode && m.settings.mode !== d.mode) { d.v = d.vT = 0; d.pedal = d.brake = 0; } this.apply(m.settings); }
    else if (m.type === 'engine') this.next = m.engine;
    else if (m.type === 'start') d.start();
    else if (m.type === 'stop') d.stop();
    else if (m.type === 'shift') d.request(m.dir);
    else if (m.type === 'mute') this.mute = m.on;
  }
  process(_in, outs) {
    const out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, fs = this.fs, d = this.drive, s = this.synth;
    if (this.next && this.fade < 0.01) { const e = this.next; this.next = null; s.setEngine(e); d.setEngine(e); }
    d.step(N / fs);
    if (d.shiftPop) { const k = d.shiftPop; d.shiftPop = 0; if (s.e.pops * s.mix.pops > 0) s.pop(0.55 * k * Math.min(1.2, 0.4 + s.e.pops), 0); }
    const r0 = this.rpmA, l0 = this.loadA, r1 = d.rpm, l1 = d.load, shaft = d.gear > 0 ? d.shaft() / s.e.gears[d.gear - 1] : 0;
    // sube con la velocidad para tapar el ruido de rodadura
    const target = this.mute ? 0 : this.vol * this.vol * (1 + this.road * clamp(d.v / 33, 0, 1.3)) * (1 + (this.coast - 1) * d.overrun);
    const kV = 1 - Math.exp(-1 / (0.06 * fs)), kF = 1 / (0.05 * fs);
    // nivelador: acerca los momentos flojos (crucero, retención) a los fuertes. Mide sin los graves, que el oído nota menos
    const kLow = 1 - Math.exp(-TAU * 160 / fs), kEnv = 1 / (0.09 * fs);
    const lift = Math.min(4.5, Math.pow(0.17 / Math.sqrt(this.env + 1e-6), 0.62)), lift0 = this.lift ?? lift; this.lift = lift;
    const silent = d.rpm < 1 && !d.ign;
    for (let i = 0; i < N; i++) {
      const t = i / N;
      s.sample(r0 + (r1 - r0) * t, l0 + (l1 - l0) * t, d.cut, shaft, d.overrun);
      this.volS += kV * (target - this.volS);
      this.fade = clamp(this.fade + (this.next ? -kF : kF), 0, 1);
      this.lowL += kLow * (s.L - this.lowL); this.lowR += kLow * (s.R - this.lowR);
      const hL = s.L - this.lowL, hR = s.R - this.lowR;
      this.env += kEnv * ((hL * hL + hR * hR) * 0.5 - this.env);
      const g = this.volS * this.fade * (lift0 + (lift - lift0) * t) * 1.9;
      const a = Math.tanh(s.L * g), b = Math.tanh(s.R * g);
      L[i] = silent ? a * (1 - t) : a; if (R !== L) R[i] = silent ? b * (1 - t) : b;
      const p = Math.abs(a); if (p > this.peak) this.peak = p;
    }
    this.rpmA = r1; this.loadA = l1;
    this.tick += N;
    if (this.tick >= fs / 40) {
      this.tick = 0;
      this.port.postMessage({
        rpm: d.rpm, gear: d.gear, load: d.load, v: d.v, acc: d.acc, cut: d.cut, running: d.running, ign: d.ign,
        shifting: !!d.sh, fired: s.fired, pop: s.popFlag, spool: s.spool, peak: this.peak,
      });
      s.fired = 0; s.popFlag = 0; this.peak = 0;
    }
    return true;
  }
}

if (typeof registerProcessor !== 'undefined') registerProcessor('engine', EngineProcessor);
if (typeof globalThis.__ENGINE_TEST__ !== 'undefined') Object.assign(globalThis.__ENGINE_TEST__, { EngineSynth, DriveModel, EngineProcessor, STYLES });
