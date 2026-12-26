// Motor en movimiento. Lo fijo (bloque, culatas, colectores, turbo, silencioso) se dibuja una sola vez, con sombreado,
// en dos capas: una detrás y otra delante de las piezas móviles. En cada fotograma solo se pinta lo que gira o se enciende.

const INK = '#e4e1d8', HOT = '#ff5c22', TAU = Math.PI * 2, RAD = Math.PI / 180;
const VIEW = [0.576, 0.835, 0.479], LIGHT = [-0.15, 0.42, 0.895]; // hacia el observador y hacia la luz
const STEEL = '#59616a', DARK = '#34393e', ALU = '#7c858c', PIPE = '#5d5753';

/** Disposición física del bloque, deducida de la descripción. */
export function shapeOf(e) {
  if (e.rotary) return 'rotary';
  if (/\bV\d|W16|en V/.test(e.spec)) return 'v';
  return /bóxer/i.test(e.spec) ? 'flat' : 'inline';
}
// En qué hueco de la fila va cada cilindro según su orden de encendido
const SLOTS = { 3: [0, 2, 1], 4: [0, 2, 3, 1], 5: [0, 1, 3, 4, 2], 6: [0, 4, 2, 5, 1, 3], 8: [0, 4, 2, 6, 1, 5, 3, 7] };
// Lo propio de cada motor: tapa de balancines, medio ángulo de la V, admisión y refrigeración por aire
const RED = '#a8281f', BLACK = '#2a2d30';
const LOOK = {
  supra: { cover: '#6b7076' }, r34: { cover: RED }, lfa: { cover: '#8d959b', half: 36, itb: true }, s2000: { cover: RED }, sti: { cover: BLACK }, ek9: { cover: RED },
  ae86: { cover: '#8e979d', itb: true }, mx5: { cover: '#9aa2a7' }, r35: { cover: RED, half: 30 }, gt3: { cover: BLACK }, gt3992: { cover: BLACK, itb: true }, f458: { cover: RED }, aventador: { cover: BLACK, half: 30 },
  e46: { cover: BLACK, itb: true }, e60: { cover: BLACK, itb: true }, c63: { cover: '#83898e' }, quattro: { cover: '#8b9298' }, gti: { cover: BLACK }, gtidecat: { cover: BLACK }, r32: { cover: BLACK, vr: 11 }, beetle: { cover: '#202325', air: true, pushrod: true },
  rs3: { cover: RED }, rs5: { cover: BLACK }, n54: { cover: BLACK }, b58: { cover: BLACK }, r53: { cover: '#7d858b', pushrod: true }, busso: { cover: '#7d2420', half: 30, chrome: true }, ftype: { cover: BLACK, half: 30 }, p993: { cover: BLACK, air: true },
  missions: { cover: '#8d959b' }, f40: { cover: RED }, mclf1: { cover: BLACK, half: 30, itb: true }, chiron: { cover: '#707a86' }, mustang: { cover: BLACK }, c7: { cover: RED, pushrod: true }, hellcat: { cover: '#b5471f', pushrod: true },
  must69: { cover: '#8f979c', pushrod: true, carb: true }, cobra: { cover: '#8f979c', pushrod: true, carb: true }, gt40: { cover: '#30507c', pushrod: true, itb: true }, nascar: { cover: '#7c858c', pushrod: true, carb: true },
  f1v10: { cover: BLACK, itb: true }, f1v12: { cover: RED, half: 37, itb: true }, f1v8: { cover: BLACK, itb: true }, f1v6: { cover: BLACK }, gt3cup: { cover: BLACK, itb: true }, s1: { cover: BLACK }, delta: { cover: RED }, wrc: { cover: BLACK },
  escort: { cover: '#8e979d', itb: true }, r1: { cover: BLACK, itb: true }, ducati: { cover: RED, twist: [-6, 84] }, harley: { cover: '#83898e', half: 22.5, air: true, pushrod: true },
};

/* ---------- geometría ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1)), mean = (p) => mul(p.reduce(add, [0, 0, 0]), 1 / p.length);
const flat2 = (x, y, z) => [x * 0.87 - y * 0.6, x * 0.3 + y * 0.32 - z * 0.92];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function shade(hex, n) { const d = Math.max(0, dot(n, LIGHT)), k = 0.2 + 0.8 * d, s = d ** 14 * 70; return `rgb(${rgb(hex).map((v) => Math.min(255, Math.round(v * k + s))).join()})`; }
/** Contorno convexo de una nube de puntos 2D. */
function hull(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q) => { const h = []; for (const c of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(c); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}
/** Círculo (plano) proyectado: semiejes, giro y punto de tangencia para una dirección de extrusión. */
function ellipse(u, v, axis) {
  const [a, c] = flat2(...u), [b, d] = flat2(...v), E = (a + d) / 2, F = (a - d) / 2, G = (c + b) / 2, H = (c - b) / 2, Q = Math.hypot(E, H), R = Math.hypot(F, G);
  const D = flat2(...axis), t = Math.atan2(b * D[1] - d * D[0], a * D[1] - c * D[0]);
  return { rx: Q + R, ry: Math.abs(Q - R), rot: (Math.atan2(H, E) + Math.atan2(G, F)) / 2, t: [a * Math.cos(t) + b * Math.sin(t), c * Math.cos(t) + d * Math.sin(t)] };
}

export class EngineView {
  constructor(e) {
    this.e = e; this.shape = shapeOf(e); this.angle = 0; const L = this.look = LOOK[e.id] || { cover: STEEL };
    const n = e.fire.length, two = this.shape === 'v' || this.shape === 'flat', seen = [0, 0];
    this.cyl = e.fire.map((f, i) => { const row = two ? (e.bank.some(Boolean) ? e.bank[i] : n === 4 ? i >> 1 : i % 2) : 0; return { fire: f, row, k: seen[row]++ }; });
    this.per = Math.max(...seen); const P = this.pitch = L.vr ? 0.64 : this.per > 6 ? 0.8 : this.per > 4 ? 0.88 : 1;
    const half = L.half || (this.shape === 'flat' ? 86 : 44);
    for (const c of this.cyl) {
      const s = SLOTS[this.per]; c.x = (s ? s[c.k] : c.k) * P + (c.row ? 0.4 * P : 0); c.tilt = (two ? L.twist ? L.twist[c.row] : c.row ? half : -half : L.vr ? s[c.k] % 2 ? L.vr : -L.vr : 0) * RAD;
      c.s = Math.sin(c.tilt); c.c = Math.cos(c.tilt); c.out = c.tilt < 0 && !L.vr ? -1 : 1;
      c.at = (d, o = 0, x = c.x) => [x, c.s * d + c.c * o, c.c * d - c.s * o];
    }
    // VR: dos filas al tresbolillo bajo una sola culata, más ancha. El ángulo se exagera un poco para que se distinga.
    const mid = { s: 0, c: 1, out: 1, at: (d, o = 0, x = 0) => [x, o, d] }; this.hw = L.vr ? 1.4 : 1;
    this.rows = [...new Set(this.cyl.map((c) => c.row))].map((r) => { const list = this.cyl.filter((c) => c.row === r).sort((a, b) => a.x - b.x); return { r, list, c: L.vr ? mid : list[0], x0: list[0].x - P * 0.52, x1: list.at(-1).x + P * 0.52 }; });
    this.x0 = Math.min(...this.rows.map((r) => r.x0)); this.x1 = Math.max(...this.rows.map((r) => r.x1));
    if (this.shape === 'rotary') { const q = this.rotors.at(-1); this.x0 = -0.08; this.x1 = q.x + q.w + 0.08; }
    this.cyl.sort((a, b) => a.s * 1.2 + a.x * 0.6 - b.s * 1.2 - b.x * 0.6);
    // las elipses de cada inclinación no cambian: se calculan una vez
    const u = [1, 0, 0]; for (const c of this.cyl) { const w = [0, c.c, -c.s], ax = [0, c.s, c.c], el = (r) => ellipse(mul(u, r), mul(w, r), ax); c.bore = el(0.335); c.pis = el(0.31); c.pin = ellipse([0, 0.12, 0], [0, 0, 0.12], u); }
    this.wheel = (r) => ellipse([0, r, 0], [0, 0, r], u);
    this.S = 1; this.ox = this.oy = 0; this.scale = 1;
    // pasada en vacío para saber cuánto ocupa
    this.pts = []; this.ring([this.x0 - 0.25, 0, 0], [1, 0, 0], 0.67).forEach((v) => this.p(v)); this.back(null); this.front(null); const p = this.pts; this.pts = null;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); this.bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    // centro del círculo que lo encierra
    let c = [(this.bounds[0] + this.bounds[2]) / 2, (this.bounds[1] + this.bounds[3]) / 2], r = 0;
    for (let i = 1; i < 60; i++) { let far = null; r = 0; for (const q of p) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d > r) { r = d; far = q; } } c = [c[0] + (far[0] - c[0]) / (i + 1), c[1] + (far[1] - c[1]) / (i + 1)]; }
    this.circle = [c[0], c[1], Math.max(...p.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])))];
  }
  /** Encaja el motor en una caja, o en un círculo si se pasa el radio. */
  fit(cx, cy, w, h) {
    const [a, b, c, d] = this.bounds; this.S = Math.min(w / (c - a), h / (d - b)); this.ox = cx - (a + c) / 2 * this.S; this.oy = cy - (b + d) / 2 * this.S; this.layers = null;
  }
  fitCircle(cx, cy, r) { const [a, b, q] = this.circle; this.S = r / q; this.ox = cx - a * this.S; this.oy = cy - b * this.S; this.layers = null; }
  p(v) { const q = flat2(v[0], v[1], v[2]); if (this.pts) this.pts.push(q); return [this.ox + q[0] * this.S, this.oy + q[1] * this.S]; }

  /* ---------- dibujo fijo ---------- */
  path(g, q) { g.beginPath(); for (const a of q) g.lineTo(a[0], a[1]); g.closePath(); }
  /** Cuerpo entre dos anillos de puntos, con cada cara sombreada según la luz. */
  body(g, A, B, color, { edges = false, alpha = 1, line = 0.75, cap, side = true } = {}) {
    const a2 = A.map((v) => this.p(v)), b2 = B.map((v) => this.p(v)); if (!g) return; const n = A.length, C = mean([mean(A), mean(B)]); g.lineJoin = 'round';
    const face = (q, k, w, col) => { let m = unit(k); if (dot(m, sub(w, C)) < 0) m = mul(m, -1); if (dot(m, VIEW) <= 0.001) return; const f = shade(col, m); this.path(g, q); g.globalAlpha = alpha; g.fillStyle = f; g.fill(); if (alpha === 1) { g.strokeStyle = edges ? INK : f; g.lineWidth = edges ? 0.7 : 0.8; g.globalAlpha = edges ? 0.35 : 1; g.stroke(); } };
    if (side) for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([a2[i], a2[j], b2[j], b2[i]], cross(sub(A[j], A[i]), sub(B[i], A[i])), mean([A[i], A[j], B[i], B[j]]), color); }
    for (const [R, r2] of [[A, a2], [B, b2]]) face(r2, cross(sub(R[1], R[0]), sub(R[Math.floor(n / 2)], R[0])), mean(R), cap || color);
    if (line) { this.path(g, hull(a2.concat(b2))); g.globalAlpha = line; g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); } g.globalAlpha = 1;
  }
  ring(c, axis, r, n = 22, r2 = r) { const w = unit(axis), u = unit(cross(w, Math.abs(w[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(w, u); return Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return add(c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r2))); }); }
  tube(g, a, b, r, color, o = {}) { const w = sub(b, a); this.body(g, this.ring(a, w, r), this.ring(b, w, o.r1 ?? r), color, o); }
  /** Perfil en (y, z) o en el plano del cilindro, extruido a lo largo del cigüeñal. */
  bar(g, prof, x0, x1, color, o) { this.body(g, prof.map(([y, z]) => [x0, y, z]), prof.map(([y, z]) => [x1, y, z]), color, o); }
  bankBar(g, c, prof, x0, x1, color, o) { this.bar(g, prof.map(([d, q]) => c.at(d, q * c.out).slice(1)), x0, x1, color, o); }
  block(g, x0, x1, y0, y1, z0, z1, color, o = { edges: true }) { this.bar(g, [[y0, z0], [y1, z0], [y1, z1], [y0, z1]], x0, x1, color, o); }
  /** Tubo doblado con brillo. Devuelve el trazado para que después corra la llama por dentro. */
  hose(g, v, r, color) {
    const q = v.map((a) => this.p(a)); if (!g) { for (let i = 1; i < 8; i++) { const t = i / 8, m = 1 - t; this.pts.push([0, 1].map((k) => m * m * m * q[0][k] + 3 * m * m * t * q[1][k] + 3 * m * t * t * q[2][k] + t * t * t * q[3][k]).map((z, k) => (z - [this.ox, this.oy][k]) / this.S)); } return null; }
    const P = new Path2D(); P.moveTo(...q[0]); P.bezierCurveTo(...q[1], ...q[2], ...q[3]); const w = r * 2 * this.S, off = (d, lw, c, al) => { g.save(); g.translate(d * 0.5, -d); g.lineWidth = lw; g.strokeStyle = c; g.globalAlpha = al; g.stroke(P); g.restore(); };
    g.lineCap = 'butt'; off(0, w + 1.8, '#aaa79f', 1); off(0, w, shade(color, [0, 0.8, -0.2]), 1); off(w * 0.1, w * 0.62, shade(color, [0, 0.7, 0.5]), 1); off(w * 0.2, w * 0.2, '#cfc9c0', 0.42);
    let len = 0, a = q[0]; for (let i = 1; i <= 16; i++) { const t = i / 16, m = 1 - t, b = [0, 1].map((k) => m * m * m * q[0][k] + 3 * m * m * t * q[1][k] + 3 * m * t * t * q[2][k] + t * t * t * q[3][k]); len += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
    return { P, len, w };
  }
  /** Rueda vista de canto: disco grueso con su cara. */
  puck(g, x, y, z, r, th, color, o) { this.tube(g, [x - th / 2, y, z], [x + th / 2, y, z], r, color, o); }

  /** Detrás de lo que se mueve: sombra, cárter, admisión del lado oculto y escape de la bancada de atrás. */
  back(g) {
    const { x0, x1, shape } = this;
    if (g) { const [a, b] = this.p([(x0 + x1) / 2, 0.3, -1]), w = (x1 - x0 + 2.4) * 0.5 * this.S; g.save(); g.translate(a, b); g.rotate(0.3); g.scale(1, 0.34); const l = g.createRadialGradient(0, 0, 0, 0, 0, w); l.addColorStop(0, 'rgba(0,0,0,.55)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.beginPath(); g.arc(0, 0, w, 0, TAU); g.fill(); g.restore(); }
    const far = this.rows.find((r) => r.c.out < 0); if (far && shape !== 'rotary') this.exhaust(g, far, true);
    // cárter con nervios
    const low = shape === 'flat' || shape === 'rotary' ? 0.12 : 0;
    this.bar(g, [[-0.42, -0.36 - low], [0.42, -0.36 - low], [0.42, -0.56 - low], [0.28, -0.84], [-0.28, -0.84], [-0.42, -0.56 - low]], x0, x1, DARK, { edges: true });
    if (g) for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.25) { g.strokeStyle = 'rgba(228,225,216,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(...this.p([x, 0.42, -0.4 - low])); g.lineTo(...this.p([x, 0.42, -0.56 - low])); g.lineTo(...this.p([x, 0.28, -0.84])); g.stroke(); }
    if (shape === 'inline') this.intakeInline(g);
    // pared trasera del bloque
    if (shape !== 'rotary') { const w = this.wall(); this.bar(g, w, x0, x0 + 0.03, DARK, { alpha: 0.75, line: 0.3 }); }
  }
  /** Contorno del bloque visto de frente. */
  wall() { const p = [[-0.42, -0.36], [0.42, -0.36]]; for (const { c } of this.rows) for (const [d, o] of [[0.66, -0.4 * this.hw], [0.66, 0.4 * this.hw]]) p.push(c.at(d, o).slice(1)); return hull(p); }
  intakeInline(g) {
    const { c, list, x0, x1 } = this.rows[0], port = (q, d, o) => c.at(d, o < -0.5 ? o : o * this.hw, q.x);
    if (this.look.itb) for (const q of list) { this.tube(g, port(q, 1.5, -0.4), port(q, 1.68, -0.86), 0.13, STEEL); this.tube(g, port(q, 1.68, -0.86), port(q, 1.76, -1.06), 0.14, ALU, { r1: 0.2, cap: '#101214' }); } else {
      for (const q of list) this.hose(g, [port(q, 1.5, -0.4), port(q, 1.55, -0.7), port(q, 1.25, -1.0), port(q, 1.5, -1.02)], 0.1, ALU);
      if (this.e.induction.type === 'super') { // compresor en el costado, con su polea
        this.bar(g, [[-1.36, 1.3], [-0.76, 1.3], [-0.72, 1.62], [-0.88, 1.9], [-1.24, 1.9], [-1.4, 1.62]], x0 + 0.2, x1 - 0.1, ALU, { edges: true }); this.tube(g, [x1 - 0.1, -1.06, 1.6], [x1 + 0.12, -1.06, 1.6], 0.08, STEEL); this.puck(g, x1 + 0.12, -1.06, 1.6, 0.24, 0.1, STEEL); this.blower = [x1 + 0.17, -1.06, 1.6, 0.24]; return;
      }
      this.tube(g, c.at(1.6, -1.02, x0 + 0.1), c.at(1.6, -1.02, x1 + 0.12), 0.23, this.look.chrome ? '#a9b2b8' : ALU); this.tube(g, c.at(1.6, -1.02, x1 + 0.12), c.at(1.6, -1.02, x1 + 0.34), 0.15, STEEL, { cap: '#101214' }); }
  }
  /** Delante de lo que se mueve: camisas, bloque transparente, culatas, admisión, escapes y distribución. */
  front(g) {
    const { x0, x1, shape, rows } = this; if (shape === 'rotary') return this.rotaryFront(g);
    // el bloque es de cristal para ver el cigüeñal
    this.bar(g, this.wall(), x0, x1, '#8fa0ad', { alpha: 0.07, line: 0.4 });
    if (g) { g.strokeStyle = 'rgba(228,225,216,.22)'; g.lineWidth = 1; this.path(g, this.wall().map(([y, z]) => this.p([x1, y, z]))); g.stroke(); }
    const near = [...rows].sort((a, b) => a.c.s - b.c.s);
    near.forEach((r, i) => { this.liners(g, r); this.head(g, r); if (!i && rows.length > 1) this.valley(g); if (r.c.out > 0) this.exhaust(g, r, false); });
    this.timing(g);
  }
  liners(g, r) {
    for (const c of r.list) {
      const a = this.p(c.at(0.62)), b = this.p(c.at(1.36)); this.p(c.at(1, 0.35)); if (!g) continue; const [tx, ty] = c.bore.t.map((v) => v * this.S);
      this.path(g, [[a[0] + tx, a[1] + ty], [b[0] + tx, b[1] + ty], [b[0] - tx, b[1] - ty], [a[0] - tx, a[1] - ty]]);
      const l = g.createLinearGradient(a[0] - tx, a[1] - ty, a[0] + tx, a[1] + ty); l.addColorStop(0, 'rgba(190,210,225,.2)'); l.addColorStop(0.25, 'rgba(190,210,225,.03)'); l.addColorStop(0.8, 'rgba(190,210,225,.05)'); l.addColorStop(1, 'rgba(190,210,225,.24)'); g.fillStyle = l; g.fill();
      const el = (q, k, al, lw) => { g.globalAlpha = al; g.strokeStyle = INK; g.lineWidth = lw; g.beginPath(); g.ellipse(q[0], q[1], c.bore.rx * this.S * k, c.bore.ry * this.S * k, c.bore.rot, 0, TAU); g.stroke(); g.globalAlpha = 1; };
      el(a, 1, 0.5, 1); if (this.look.air) for (let i = 0; i < 9; i++) el(this.p(c.at(0.68 + i * 0.08)), 1.22, 0.42, 1.6);
      g.strokeStyle = INK; g.globalAlpha = 0.45; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0] + tx, a[1] + ty); g.lineTo(b[0] + tx, b[1] + ty); g.moveTo(a[0] - tx, a[1] - ty); g.lineTo(b[0] - tx, b[1] - ty); g.stroke(); g.globalAlpha = 1;
    }
  }
  /** Culata, tapa de árboles y bobinas. */
  head(g, r) {
    const { c, x0, x1, list } = r, L = this.look, W = this.hw, glass = this.rows.length > 1 && c.out > 0 && this.per > 1 ? this.shape === 'flat' ? 0.4 : 0.62 : 1, split = this.per === 1 ? [[x0 + 0.06, x1 - 0.06]] : [[x0, x1]];
    for (const [a, b] of split) {
      this.bankBar(g, c, [[1.37, -0.43 * W], [1.37, 0.43 * W], [1.6, 0.43 * W], [1.68, 0.36 * W], [1.68, -0.36 * W], [1.6, -0.43 * W]], a, b, STEEL, { edges: true, alpha: glass });
      const lobe = (o, w, h) => Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return [1.68 + Math.sin(t) * h, o + Math.cos(t) * w]; });
      if (L.pushrod) this.bankBar(g, c, [[1.68, -0.3], [1.68, 0.3], [1.86, 0.2], [1.86, -0.2]], a + 0.05, b - 0.05, L.cover, { edges: true, alpha: glass < 0.5 ? 0.6 : 1 });
      else for (const o of c.out > 0 ? [-0.21, 0.21] : [0.21, -0.21]) this.bankBar(g, c, lobe(o * W, 0.16, 0.17), a + 0.04, b - 0.04, L.cover, { alpha: glass < 0.5 ? 0.6 : 1 });
    }
    for (const q of list) { // bobinas o cables; al saltar la chispa se encienden
      const o = L.pushrod ? 0.3 : 0, t = (d, x, y) => c.at(d, (o + y) * q.out, q.x + x), box = (d) => [t(d, -0.1, -0.07), t(d, 0.1, -0.07), t(d, 0.1, 0.07), t(d, -0.1, 0.07)];
      this.body(g, box(1.7), box(L.pushrod ? 1.84 : 1.93), '#3b4147', { edges: true }); q.coil = box(L.pushrod ? 1.85 : 1.94).map((v) => this.p(v)); q.spot = this.p(t(1.94, 0, 0));
      if (g && !L.pushrod) { const [u, v] = this.p(c.at(1.62, 0.43 * W * q.out, q.x + 0.3)); g.fillStyle = 'rgba(228,225,216,.5)'; g.beginPath(); g.arc(u, v, Math.max(1, 0.025 * this.S), 0, TAU); g.fill(); }
    }
  }
  /** Admisión en el valle de la V, o encima en un bóxer. */
  valley(g) {
    const { x0, x1, look: L, e, cyl, shape } = this, flat = shape === 'flat', z = flat ? 0.95 : Math.min(...this.rows.map((r) => r.c.c)) * 1.62, a = x0 + 0.25, b = x1 - 0.2; if (this.per === 1) return this.oneCarb(g);
    if (e.induction.type === 'super') { // compresor con sus dos rotores marcados y la polea
      this.bar(g, [[-0.34, z], [0.34, z], [0.36, z + 0.26], [0.2, z + 0.46], [-0.2, z + 0.46], [-0.36, z + 0.26]], a, b, ALU, { edges: true }); if (g) for (let x = a + 0.16; x < b - 0.05; x += 0.16) { g.strokeStyle = 'rgba(15,17,19,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...this.p([x, 0.36, z + 0.26])); g.lineTo(...this.p([x, 0.2, z + 0.46])); g.lineTo(...this.p([x, -0.2, z + 0.46])); g.stroke(); }
      this.tube(g, [b, 0, z + 0.22], [x1 + 0.12, 0, z + 0.22], 0.08, STEEL); this.blower = [x1 + 0.16, 0, z + 0.22, 0.19]; this.puck(g, x1 + 0.12, 0, z + 0.22, 0.19, 0.08, STEEL);
    } else if (L.itb) for (const c of cyl) { const y = c.out * (flat ? 0.3 : 0.17), base = [c.x, y, z - 0.12]; this.tube(g, base, [c.x, y, z + 0.14], 0.12, STEEL); this.tube(g, [c.x, y, z + 0.14], [c.x, y, z + 0.34], 0.12, ALU, { r1: 0.18, cap: '#0d0f11' }); } else if (L.carb) {
      this.block(g, a + 0.2, b - 0.2, -0.24, 0.24, z - 0.1, z + 0.1, ALU); const m = (a + b) / 2; this.tube(g, [m, 0, z + 0.1], [m, 0, z + 0.26], 0.24, STEEL); this.tube(g, [m, 0, z + 0.26], [m, 0, z + 0.42], 0.56, '#23262a'); this.tube(g, [m, 0, z + 0.42], [m, 0, z + 0.46], 0.5, '#9aa3a9'); this.tube(g, [m, 0, z + 0.46], [m, 0, z + 0.52], 0.06, STEEL);
    } else { for (const c of cyl) this.hose(g, [c.at(flat ? 1.25 : 1.52, -0.38 * c.out), c.at(flat ? 1.25 : 1.6, -0.62 * c.out), [c.x, c.out * 0.25, z - 0.05], [c.x, c.out * 0.12, z + 0.12]], 0.085, L.chrome ? '#aab3b9' : ALU); this.bar(g, [[-0.26, z + 0.04], [0.26, z + 0.04], [0.3, z + 0.18], [0.2, z + 0.36], [-0.2, z + 0.36], [-0.3, z + 0.18]], a - 0.1, b + 0.05, L.chrome ? '#8b949a' : '#4a5157', { edges: true }); this.tube(g, [b + 0.05, 0, z + 0.2], [b + 0.32, 0, z + 0.2], 0.14, STEEL, { cap: '#101214' }); }
  }
  oneCarb(g) { const z = 1.15, x = (this.x0 + this.x1) / 2 + 0.1; if (this.e.id !== 'harley') return; this.tube(g, [x, 0.1, z], [x, 0.62, z], 0.12, STEEL); this.tube(g, [x, 0.62, z], [x, 0.78, z], 0.36, '#9aa3a9'); }
  /** Colector de una bancada: codos, tubos, turbo o unión, silencioso y cola. */
  exhaust(g, r, far) {
    const { e, shape } = this, { list, x1 } = r, y = shape === 'flat' ? 1.42 : r.c.s ? Math.max(1.35, Math.abs(r.c.s) * 1.7 + 0.35) : 1.02, z = shape === 'flat' ? -0.82 : r.c.s ? -0.12 : -0.42, sgn = far ? -1 : 1, w = list.length > 5 ? 0.095 : 0.115, end = [x1 - 0.02, y * sgn, z];
    const jobs = list.map((c) => { const a = r.c.at(1.5, 0.42 * this.hw * c.out, c.x), o = r.c.at(1.5, 0.78 * c.out, c.x); return () => { const d = sub(o, a); this.tube(g, a, add(a, mul(unit(d), 0.06)), w * 1.5, STEEL); const h = this.hose(g, [add(a, mul(unit(d), 0.06)), o, [end[0] - 0.55 - (x1 - c.x) * 0.12, end[1], end[2] + (shape === 'flat' ? 0.1 : 0.55)], end], w, PIPE); if (h) c.pipe = h; }; }); jobs.forEach((f) => f());
    const turbo = e.induction.type === 'turbo'; let x = end[0];
    if (turbo) { // caracol del turbo: turbina, eje y compresor
      const [, Y, Z] = end; this.tube(g, [x, Y, Z], [x + 0.16, Y, Z], 0.26, PIPE); this.tube(g, [x + 0.16, Y, Z], [x + 0.26, Y, Z], 0.15, STEEL); this.tube(g, [x + 0.26, Y, Z + 0.3], [x + 0.26, Y - 0.05 * sgn, Z + 0.62], 0.12, ALU);
      this.tube(g, [x + 0.24, Y, Z], [x + 0.46, Y, Z], 0.4, ALU); this.tube(g, [x + 0.46, Y, Z], [x + 0.54, Y, Z], 0.25, ALU, { cap: '#0d0f11' }); (this.turbos ||= {})[r.r] = [x + 0.54, Y, Z]; this.tail(g, r, [x + 0.02, Y + 0.3 * sgn, Z - 0.3], true); return; }
    this.tube(g, end, [x + 0.3, end[1], end[2]], w * 1.9, PIPE, { r1: w * 1.45 }); this.tail(g, r, [x + 0.3, end[1], end[2]]);
  }
  tail(g, r, a, turbo) {
    const open = this.e.muffler < 0.1, [x, y, z] = a, q = turbo ? 0.42 : 0; if (turbo) this.tube(g, [x, y, z], [x + q, y, z], 0.12, PIPE); const b = x + q;
    if (open) { this.tube(g, [b, y, z], [b + 0.62, y, z], 0.13, '#8a7a6a', { r1: 0.21, cap: '#0b0c0d' }); (this.tips ||= {})[r.r] = [b + 0.62, y, z, 0.17]; } else {
      const box = (X) => Array.from({ length: 16 }, (_, i) => { const t = i / 16 * TAU, m = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [X, y + m(Math.cos(t)) * 0.27, z + m(Math.sin(t)) * 0.21]; }); this.body(g, box(b + 0.06), box(b + 0.68), '#6d757b'); this.tube(g, [b + 0.68, y, z], [b + 0.94, y, z], 0.12, '#9aa3a9', { cap: '#0b0c0d' }); (this.tips ||= {})[r.r] = [b + 0.94, y, z, 0.1]; }
  }
  /** Correa y poleas en la cara delantera. */
  timing(g) {
    const X = this.x1 + 0.1, L = this.look, w = [[X, 0, 0, 0.27]]; this.pulleys = w; if (this.per === 1) { this.puck(g, X - 0.02, 0, 0, 0.34, 0.12, STEEL); w[0][0] = X + 0.05; w[0][3] = 0.3; return; }
    if (L.pushrod || this.shape === 'flat') w.push([X, 0.42, 0.42, 0.15], [X, -0.42, 0.42, 0.17]); else for (const { c } of this.rows) for (const o of [-0.21, 0.21]) w.push([...c.at(1.66, o * this.hw, X), 0.19]);
    const h = hull(w.flatMap(([, y, z, r]) => Array.from({ length: 24 }, (_, i) => [y + Math.cos(i / 24 * TAU) * (r + 0.025), z + Math.sin(i / 24 * TAU) * (r + 0.025)])));
    const b = h.map(([y, z]) => this.p([X, y, z])); if (g) { this.path(g, b); g.fillStyle = 'rgba(20,23,26,.34)'; g.fill(); g.strokeStyle = '#8f8d86'; g.lineWidth = Math.max(3, 0.075 * this.S); g.stroke(); g.strokeStyle = '#15181a'; g.lineWidth = Math.max(1.6, 0.05 * this.S); g.stroke(); this.belt = new Path2D(); b.forEach((q) => this.belt.lineTo(q[0], q[1])); this.belt.closePath(); }
    for (const [x, y, z, r] of w) this.puck(g, x, y, z, r, 0.08, r > 0.2 ? '#6b7278' : ALU); for (const q of w) q[0] += 0.045;
  }

  /* ---------- rotativo ---------- */
  get rotors() { const m = Math.max(1, this.per / 2), gap = 0.98; return Array.from({ length: m }, (_, j) => ({ j, x: j * gap, w: 0.46, m })); }
  shell(k = 1) { return Array.from({ length: 40 }, (_, i) => { const t = i / 40 * TAU, q = (0.86 + 0.14 * Math.cos(2 * t)) * k; return [Math.cos(t) * q * 0.86, Math.sin(t) * q * 1.06]; }); }
  rotaryFront(g) {
    const R = this.rotors, last = R.at(-1), xe = last.x + last.w; const ex = [xe + 0.05, 1.42, -0.5], port = [];
    this.tube(g, [xe, 0, 0], [xe + 0.34, 0, 0], 0.1, ALU);
    for (const q of R) { // cada carcasa es un anillo grueso abierto por delante
      const out = this.shell(1.12); this.body(g, out.map(([y, z]) => [q.x, y, z]), out.map(([y, z]) => [q.x + q.w, y, z]), STEEL, { cap: '#23272b' }); const face = this.shell().map(([y, z]) => this.p([q.x + q.w, y, z]));
      if (g) { this.path(g, face); g.fillStyle = '#0d0f11'; g.fill(); g.strokeStyle = INK; g.globalAlpha = 0.6; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; this.shell(1.06).forEach(([y, z], i) => { if (i % 4) return; const [u, v] = this.p([q.x + q.w, y, z]); g.fillStyle = '#aeb4b8'; g.beginPath(); g.arc(u, v, Math.max(1, 0.028 * this.S), 0, TAU); g.fill(); }); }
      (this.faces ||= [])[q.j] = face; port.push([q.x + q.w / 2, 0.82, -0.42]);
      if (this.look.itb || this.e.induction.type === 'na') { this.tube(g, [q.x + 0.24, -0.5, 0.86], [q.x + 0.24, -0.78, 1.28], 0.14, STEEL); this.tube(g, [q.x + 0.24, -0.78, 1.28], [q.x + 0.24, -0.88, 1.45], 0.14, ALU, { r1: 0.21, cap: '#0d0f11' }); } else this.hose(g, [[q.x + 0.24, -0.45, 0.86], [q.x + 0.24, -0.6, 1.15], [q.x + 0.24, -0.75, 1.2], [q.x + 0.24, -0.92, 1.3]], 0.12, ALU);
    }
    if (this.e.induction.type !== 'na') { this.tube(g, [-0.15, -0.95, 1.34], [xe + 0.15, -0.95, 1.34], 0.2, ALU); }
    const r = { r: 0, x1: xe, c: this.cyl[0] }; port.forEach((a, i) => { this.tube(g, a, add(a, [0, 0.07, 0]), 0.18, STEEL); const h = this.hose(g, [add(a, [0, 0.07, 0]), add(a, [0, 0.45, 0]), [ex[0] - 0.7, ex[1], ex[2]], ex], 0.13, PIPE); if (h) (this.rpipes ||= [])[i] = h; });
    if (this.e.induction.type === 'turbo') { const [x, Y, Z] = ex; this.tube(g, [x, Y, Z], [x + 0.16, Y, Z], 0.28, PIPE); this.tube(g, [x + 0.24, Y, Z], [x + 0.48, Y, Z], 0.42, ALU); this.tube(g, [x + 0.48, Y, Z], [x + 0.56, Y, Z], 0.26, ALU, { cap: '#0d0f11' }); this.turbos = { 0: [x + 0.56, Y, Z] }; this.tail(g, r, [x + 0.02, Y + 0.32, Z - 0.3], true); } else this.tail(g, r, ex);
    this.pulleys = [[xe + 0.34, 0, 0, 0.25]]; this.puck(g, xe + 0.3, 0, 0, 0.25, 0.1, ALU);
  }

  /* ---------- piezas móviles ---------- */
  /** Prepara las dos capas fijas a la resolución de la pantalla. */
  bake(d) {
    const [a, b, c, e] = this.bounds, S = this.S, m = 14, x = this.ox + a * S - m, y = this.oy + b * S - m, w = (c - a) * S + m * 2, h = (e - b) * S + m * 2, make = (f) => { const n = document.createElement('canvas'); n.width = Math.ceil(w * d); n.height = Math.ceil(h * d); const g = n.getContext('2d'); g.scale(n.width / w, n.height / h); g.translate(-x, -y); f(g); return n; };
    this.layers = { x, y, w, h, back: make((g) => this.back(g)), front: make((g) => this.front(g)) };
    // la llama: un brillo ya pintado que solo se copia
    const n = document.createElement('canvas'); n.width = n.height = 64; const g = n.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,240,200,1)'); l.addColorStop(0.25, 'rgba(255,170,70,.75)'); l.addColorStop(0.6, 'rgba(255,92,34,.25)'); l.addColorStop(1, 'rgba(255,92,34,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); this.spark = n;
  }
  glow(g, q, r, a) { if (a < 0.03) return; g.globalAlpha = Math.min(1, a); r *= this.S; g.drawImage(this.spark, q[0] - r, q[1] - r, r * 2, r * 2); g.globalAlpha = 1; }
  disc(g, q, E, fill, k = 1) { g.beginPath(); g.ellipse(q[0], q[1], E.rx * this.S * k, E.ry * this.S * k, E.rot, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
  /** Cilindro móvil barato: un rectángulo y dos elipses ya calculadas. */
  can(g, a, b, E, fill, cap) {
    const [x, y] = [E.t[0] * this.S, E.t[1] * this.S]; this.disc(g, a, E, fill); g.stroke(); this.path(g, [[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]); g.fillStyle = fill; g.fill();
    g.beginPath(); g.moveTo(a[0] + x, a[1] + y); g.lineTo(b[0] + x, b[1] + y); g.moveTo(a[0] - x, a[1] - y); g.lineTo(b[0] - x, b[1] - y); g.stroke(); this.disc(g, b, E, cap); g.stroke();
  }
  spokes(g, [x, y, z, r], a, n, k = 0.8) { g.beginPath(); for (let i = 0; i < n; i++) { const t = a + i / n * TAU, c = Math.cos(t), s = Math.sin(t); g.moveTo(...this.p([x, y + s * r * 0.25, z + c * r * 0.25])); g.lineTo(...this.p([x, y + s * r * k, z + c * r * k])); } g.stroke(); }
  web(g, x, t, tilt) { // muela del cigüeñal: estrecha en la muñequilla y ancha en el contrapeso
    const a = t + tilt, f = (d, r) => [x, Math.sin(a + d) * r, Math.cos(a + d) * r]; return [f(-0.42, 0.36), f(0, 0.42), f(0.42, 0.36), f(1.3, 0.2), f(1.95, 0.44), f(2.5, 0.5), f(Math.PI, 0.52), f(-2.5, 0.5), f(-1.95, 0.44), f(-1.3, 0.2)].map((v) => this.p(v));
  }
  draw(g, angle, load, spool, running, d = 1, lift = false) {
    if (!this.layers) this.bake(d); const L = this.layers, rot = angle * RAD, S = this.S; g.lineJoin = 'round'; g.lineCap = 'butt';
    g.drawImage(L.back, L.x, L.y, L.w, L.h);
    // volante con sus taladros
    const X = this.x0 - 0.32, W = this.shape === 'rotary' ? 0.62 : 0.66, big = this.big ||= this.wheel(W); g.strokeStyle = INK; g.lineWidth = 1; g.globalAlpha = 1;
    this.can(g, this.p([X, 0, 0]), this.p([X + 0.14, 0, 0]), big, '#2b3034', '#474e54'); const hole = this.hole ||= this.wheel(0.085); g.globalAlpha = 0.8; this.disc(g, this.p([X + 0.14, 0, 0]), big, null, 0.88); g.stroke(); for (let i = 0; i < 8; i++) { const t = rot + i / 8 * TAU; this.disc(g, this.p([X + 0.14, Math.sin(t) * W * 0.62, Math.cos(t) * W * 0.62]), hole, '#0e1012'); g.stroke(); } g.globalAlpha = 1;
    const shaft = this.shaft ||= this.wheel(0.1); this.can(g, this.p([X + 0.14, 0, 0]), this.p([this.shape === 'rotary' ? 0 : this.x1, 0, 0]), shaft, '#7b848b', '#99a2a8');
    if (this.shape === 'rotary') { g.drawImage(L.front, L.x, L.y, L.w, L.h); this.spin(g, angle, load, running); } else {
      const phase = (c) => ((angle - c.fire) % 720 + 720) % 720;
      for (const c of this.cyl) { // contrapesos primero, para que no tapen las bielas
        const t = phase(c) * RAD; c.t = t; for (const x of [c.x - 0.17, c.x + 0.09]) { const q = this.web(g, x, t, c.tilt), q2 = q.map(([a, b]) => [a + 0.07 * 0.87 * S, b + 0.07 * 0.3 * S]); this.path(g, q); g.fillStyle = '#262a2e'; g.fill(); this.path(g, q2); g.fillStyle = '#525a61'; g.fill(); g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1; }
      }
      for (const c of this.cyl) {
        const ph = c.t / RAD, r = 0.26, u = Math.cos(c.t) * r, v = Math.sin(c.t) * r, top = u + Math.sqrt(0.6084 - v * v), hit = c.hit = running * (ph < 180 ? Math.exp(-ph / 55) : 0);
        // biela con su ojo y su nervio
        const a = this.p(c.at(u, v)), b = this.p(c.at(top)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * S, ny = (b[0] - a[0]) / l * S; this.disc(g, a, c.pin, '#8c959b'); g.stroke();
        this.path(g, [[a[0] + nx * 0.085, a[1] + ny * 0.085], [b[0] + nx * 0.05, b[1] + ny * 0.05], [b[0] - nx * 0.05, b[1] - ny * 0.05], [a[0] - nx * 0.085, a[1] - ny * 0.085]]); g.fillStyle = '#a7afb4'; g.fill(); g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1; g.strokeStyle = '#4d555b'; g.lineWidth = Math.max(1, 0.035 * S); g.beginPath(); g.moveTo(a[0] + (b[0] - a[0]) * 0.2, a[1] + (b[1] - a[1]) * 0.2); g.lineTo(b[0], b[1]); g.stroke(); g.strokeStyle = INK; g.lineWidth = 1; this.disc(g, a, c.pin, '#22262a', 0.5);
        // pistón con segmentos y brillo
        const p0 = this.p(c.at(top - 0.13)), p1 = this.p(c.at(top + 0.18)); this.can(g, p0, p1, c.pis, '#737c83', '#a4acb1'); g.strokeStyle = '#1b1e21'; g.lineWidth = Math.max(1, 0.022 * S); const E = c.pis; for (const k of [0.72, 0.86]) { const q = [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k], fr = Math.atan2(p0[1] - p1[1], p0[0] - p1[0]); g.beginPath(); g.ellipse(q[0], q[1], E.rx * S, E.ry * S, E.rot, fr - E.rot - 1.45, fr - E.rot + 1.45); g.stroke(); }
        g.strokeStyle = INK; g.lineWidth = 1; if (hit > 0.05) { const f = this.p(c.at((top + 1.55) / 2)); this.glow(g, f, 0.62, hit * (0.45 + 0.55 * load)); }
      }
      for (const c of this.cyl) if (c.out < 0) this.pulse(g, c.pipe, (c.t / RAD - 140) / 230, load, running);
      g.drawImage(L.front, L.x, L.y, L.w, L.h);
      // chispa en la bobina y gases corriendo por el tubo
      for (const c of this.cyl) {
        const ph = c.t / RAD; if (c.hit > 0.06 && c.coil) { g.globalAlpha = c.hit; this.path(g, c.coil); g.fillStyle = '#ffb347'; g.fill(); g.globalAlpha = 1; this.glow(g, c.spot, 0.34, c.hit * 0.9); this.glow(g, this.p(c.at(1.3)), 0.62, c.hit * (0.3 + 0.35 * load)); }
        if (c.out > 0) this.pulse(g, c.pipe, (ph - 140) / 230, load, running);
      }
    }
    // lo que gira por delante
    g.strokeStyle = 'rgba(16,18,20,.85)'; g.lineWidth = Math.max(1.2, 0.03 * S); this.pulleys?.forEach((q, i) => this.spokes(g, q, i && !this.look.pushrod && this.shape !== 'flat' ? rot / 2 : rot, 5)); if (this.blower) this.spokes(g, this.blower, rot * 1.7, 4);
    if (this.belt) { g.save(); g.setLineDash([0.05 * S, 0.09 * S]); g.lineDashOffset = -rot * 0.27 * S % (0.14 * S); g.strokeStyle = 'rgba(200,197,188,.5)'; g.lineWidth = Math.max(1, 0.028 * S); g.stroke(this.belt); g.restore(); }
    for (const k in this.turbos) { const q = this.turbos[k], t = this.angle * 0.02 * (0.3 + spool * 3); g.strokeStyle = '#c9ced1'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 9; i++) { const a = t + i / 9 * TAU; g.moveTo(...this.p([q[0], q[1] + Math.sin(a) * 0.05, q[2] + Math.cos(a) * 0.05])); g.quadraticCurveTo(...this.p([q[0], q[1] + Math.sin(a + 0.1) * 0.14, q[2] + Math.cos(a + 0.1) * 0.14]), ...this.p([q[0], q[1] + Math.sin(a + 0.55) * 0.21, q[2] + Math.cos(a + 0.55) * 0.21])); } g.stroke(); if (spool > 0.05) this.glow(g, this.p([q[0] - 0.42, q[1], q[2]]), 0.42, running * spool * load * 0.55); }
    // cola del escape: calor, y llamarada al cortar o soltar gas a muchas vueltas
    for (const k in this.tips) { const [x, y, z, r] = this.tips[k], q = this.p([x, y, z]); this.glow(g, q, r * 1.7, running * (0.1 + 0.5 * load)); if (lift && Math.random() < 0.22) this.glow(g, this.p([x + 0.2, y, z]), 0.45 + Math.random() * 0.35, 0.9); }
  }
  /** Mancha de gases calientes que recorre el tubo tras cada explosión. */
  pulse(g, h, t, load, running) {
    if (!h || !running || t < 0 || t > 1.25) return; const n = h.len * 0.3; g.save(); g.lineCap = 'round'; g.setLineDash([n, h.len * 3]); g.lineDashOffset = n - t * h.len; g.globalAlpha = (0.35 + 0.5 * load) * Math.min(1, (1.25 - t) * 2.5); g.strokeStyle = HOT; g.lineWidth = h.w * 0.8; g.stroke(h.P); g.strokeStyle = '#ffc878'; g.lineWidth = h.w * 0.36; g.stroke(h.P); g.restore();
  }
  spin(g, angle, load, running) {
    const S = this.S, R = this.rotors;
    for (const q of R) {
      const th = angle * RAD + q.j * Math.PI * (R.length > 2 ? 0.5 : 1), e = 0.11, X = q.x + q.w, cx = Math.sin(th) * e, cz = Math.cos(th) * e, face = this.faces?.[q.j]; if (!face) continue;
      // tres caras curvas; el rotor gira a un tercio del eje
      const pts = Array.from({ length: 36 }, (_, i) => { const t = i / 36 * TAU, k = 0.68 + 0.085 * Math.cos(3 * t), a = t + th / 3; return this.p([X, Math.sin(a) * k * 0.94 + cx, Math.cos(a) * k * 1.02 + cz]); });
      const near = this.cyl.filter((c) => Math.round(c.fire / 180) % R.length === q.j % R.length), hit = running * near.reduce((m, c) => Math.max(m, Math.exp(-(((angle - c.fire) % 720 + 720) % 720) / 70)), 0);
      if (hit > 0.05) { g.save(); this.path(g, face); g.clip(); this.glow(g, this.p([X, 0.62, 0.05]), 0.75, hit * (0.5 + 0.5 * load)); g.restore(); }
      this.path(g, pts); g.fillStyle = '#7a838a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke();
      for (let i = 0; i < 3; i++) { const a = th / 3 + i * TAU / 3, w = this.pocket ||= this.wheel(0.1); this.disc(g, this.p([X, Math.sin(a + 0.35) * 0.42 + cx, Math.cos(a + 0.35) * 0.42 + cz]), w, '#474e54'); g.stroke(); this.disc(g, this.p([X, Math.sin(a - 0.35) * 0.42 + cx, Math.cos(a - 0.35) * 0.42 + cz]), w, '#474e54'); g.stroke(); const [u, v] = this.p([X, Math.sin(a) * 0.75 + cx, Math.cos(a) * 0.8 + cz]); g.fillStyle = '#e8e6df'; g.beginPath(); g.arc(u, v, Math.max(1.2, 0.03 * S), 0, TAU); g.fill(); }
      const ec = this.ec ||= this.wheel(0.26), c0 = this.p([X, cx, cz]); this.disc(g, c0, ec, '#2b3034'); g.stroke(); this.disc(g, c0, ec, '#8d969c', 0.72); g.stroke(); this.disc(g, this.p([X, 0, 0]), this.shaft, '#c2c9cd', 0.95); g.stroke();
      this.glow(g, this.p([X, 0.88, 0.12]), 0.2, hit); this.glow(g, this.p([X, 0.88, -0.14]), 0.2, hit * 0.8); const h = this.rpipes?.[q.j], ph = Math.min(...near.map((c) => ((angle - c.fire) % 720 + 720) % 720)); this.pulse(g, h, ph / 260, load, running);
    }
  }
}
