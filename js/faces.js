// Cuadros de instrumentos de cada coche, dibujados a mano a partir de fotos. Sin logotipos ni tipografías originales.
// Aquí están los cuentavueltas y las pantallas; el cuadro completo de cada coche se monta en clusters.js.
// Cada cuadro tiene base(g, R), que se dibuja una vez, y live(g, R, s), que se dibuja en cada fotograma.
// Los redondos usan el centro de la esfera como origen y R como radio; los anchos (wide) usan su propio sistema de coordenadas.

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LABEL = '"Roboto Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

/* ---------- números trazados ---------- */
/** Traza una cifra en una caja de ancho w y alto 1. r = redondez de las curvas. */
function glyph(g, c, w, r) {
  const box = (x0, y0, x1, y1) => { const q = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2), m = (x0 + x1) / 2; g.moveTo(m, y0); g.arcTo(x1, y0, x1, y1, q); g.arcTo(x1, y1, x0, y1, q); g.arcTo(x0, y1, x0, y0, q); g.arcTo(x0, y0, x1, y0, q); g.closePath(); };
  const m = 0.47, k = Math.min(r, w / 2), h = Math.min(r, 0.25);
  switch (c) {
    case '0': box(0, 0, w, 1); break;
    case '1': g.moveTo(w * 0.22, 0.2); g.lineTo(w * 0.62, 0.02); g.lineTo(w * 0.62, 1.05); break;
    case '2': g.moveTo(0, 0.3); g.arcTo(0, 0, w, 0, k); g.arcTo(w, 0, w, 0.5, k); g.lineTo(w, 0.28); g.bezierCurveTo(w, 0.52, 0, 0.7, 0, 1); g.lineTo(w * 1.04, 1); break;
    case '3': g.moveTo(0, 0.25); g.arcTo(0, 0, w, 0, h); g.arcTo(w, 0, w, m, h); g.arcTo(w, m, 0, m, h * 0.9); g.lineTo(w * 0.35, m); g.moveTo(w * 0.5, m); g.arcTo(w, m, w, 1, h); g.arcTo(w, 1, 0, 1, h); g.arcTo(0, 1, 0, 0.7, h); g.lineTo(0, 0.73); break;
    case '4': g.moveTo(w * 0.76, 1.05); g.lineTo(w * 0.76, 0); g.lineTo(0, 0.72); g.lineTo(w * 1.08, 0.72); break;
    case '5': g.moveTo(w * 0.96, 0); g.lineTo(w * 0.06, 0); g.lineTo(0, 0.48); g.arcTo(w * 0.1, 0.38, w, 0.38, h * 0.6); g.arcTo(w, 0.38, w, 1, h); g.arcTo(w, 1, 0, 1, h); g.arcTo(0, 1, 0, 0.7, h); g.lineTo(0, 0.74); break;
    case '6': g.moveTo(w, 0.24); g.arcTo(w, 0, 0, 0, k); g.arcTo(0, 0, 0, 1, k); g.lineTo(0, 0.7); box(0, 0.42, w, 1); break;
    case '7': g.moveTo(-w * 0.03, 0); g.lineTo(w, 0); g.bezierCurveTo(w * 0.7, 0.35, w * 0.42, 0.6, w * 0.36, 1.05); break;
    case '8': box(w * 0.04, 0, w * 0.96, m); box(0, m, w, 1); break;
    case '9': g.moveTo(0, 0.76); g.arcTo(0, 1, w, 1, k); g.arcTo(w, 1, w, 0, k); g.lineTo(w, 0.3); box(0, 0, w, 0.58); break;
  }
}
/** Número centrado en (x, y). st: { h alto, w ancho, r redondez, t grosor, gap, lean inclinación } */
function number(g, text, x, y, st, color, rot = 0) {
  const step = st.w + st.gap, W = st.w + step * (text.length - 1);
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(st.h, st.h); g.transform(1, 0, -(st.lean || 0), 1, 0, 0); g.translate(-W / 2, -0.5);
  g.strokeStyle = color; g.lineWidth = st.t; g.lineCap = 'butt'; g.lineJoin = st.join || 'miter'; g.miterLimit = 3;
  for (const c of text) { g.beginPath(); glyph(g, c, st.w, st.r); g.stroke(); g.translate(step, 0); }
  g.restore();
}
/** Cifra de siete segmentos, como las pantallas de cristal líquido. */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function segments(g, c, x, y, w, h, t, on, off) {
  const m = y + h / 2, e = t * 0.16, H = (yy) => [[x + e, yy], [x + t / 2 + e, yy - t / 2], [x + w - t / 2 - e, yy - t / 2], [x + w - e, yy], [x + w - t / 2 - e, yy + t / 2], [x + t / 2 + e, yy + t / 2]];
  const V = (xx, a, b) => [[xx, a + e], [xx + t / 2, a + t / 2 + e], [xx + t / 2, b - t / 2 - e], [xx, b - e], [xx - t / 2, b - t / 2 - e], [xx - t / 2, a + t / 2 + e]];
  const P = { a: H(y), g: H(m), d: H(y + h), f: V(x, y, m), e: V(x, m, y + h), b: V(x + w, y, m), c: V(x + w, m, y + h) };
  for (const k in P) { const lit = (SEG[c] || '').includes(k), f = lit ? on : off; if (!f) continue; g.fillStyle = f; g.beginPath(); P[k].forEach((q) => g.lineTo(q[0], q[1])); g.closePath(); g.fill(); }
}

/* ---------- piezas comunes ---------- */
const ray = (g, a, r0, r1, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); };
const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const label = (g, t, x, y, size, color, weight = 600, align = 'center') => { g.font = `${weight} ${size}px ${LABEL}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const sheen = (g, R, stops) => { const l = g.createLinearGradient(-R * 0.7, -R, R * 0.7, R); stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), c)); return l; };
/** Aguja con su sombra. back = lo que asoma por detrás del eje. */
function needle(g, a, r, back, w0, w1, color, R) {
  for (const [dx, dy, c] of [[R * 0.012, R * 0.022, 'rgba(0,0,0,.45)'], [0, 0, color]]) {
    g.save(); g.translate(dx, dy); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(-back, -w0); g.lineTo(r, -w1); g.lineTo(r, w1); g.lineTo(-back, w0); g.closePath(); g.fill(); g.restore();
  }
}

/* ---------- Ford Mustang 1969 ---------- */
const must69 = {
  max: 8000, sweep: false,
  ang: (rpm) => (146.5 + 249 * clamp(rpm / 8000, 0, 1.01)) * RAD,
  base(g, R) {
    // aro cromado hundido en el salpicadero
    disc(g, 0, 0, R, sheen(g, R, ['#f4f4f0', '#8d8f90', '#2a2c2e', '#6e7172', '#e9e9e4', '#4b4d4f'])); disc(g, 0, 0, R * 0.955, '#0a0a0a');
    const f = g.createRadialGradient(-R * 0.2, -R * 0.3, 0, 0, 0, R * 0.94); f.addColorStop(0, '#17181a'); f.addColorStop(1, '#050506'); disc(g, 0, 0, R * 0.935, f);
    const W = '#e9e8e0';
    for (let q = 0; q <= 80; q++) { const a = this.ang(q * 100), big = q % 10 === 0, mid = q % 5 === 0; ray(g, a, R * 0.775, R * (big ? 0.885 : mid ? 0.865 : 0.85), R * (big ? 0.017 : 0.0085), W); }
    const st = { h: R * 0.165, w: 0.3, r: 0.15, t: 0.115, gap: 0.2 };
    for (let q = 0; q <= 8; q++) { const a = this.ang(q * 1000); number(g, q ? `${q}0` : '0', Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, st, W, a + Math.PI / 2); }
    label(g, 'RPM x 100', 0, R * 0.49, R * 0.082, W, 700);
    g.strokeStyle = '#d9d8d0'; g.lineWidth = R * 0.017; g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.stroke();
  },
  live(g, R, s) {
    needle(g, this.ang(s.rpm), R * 0.84, 0, R * 0.019, R * 0.012, '#f0281c', R);
    disc(g, 0, 0, R * 0.188, '#0c0c0d'); disc(g, 0, 0, R * 0.082, sheen(g, R * 0.08, ['#ffffff', '#a9a69a', '#5e5b52', '#d8d5c8'])); disc(g, 0, 0, R * 0.042, '#d9d6ca');
    // reflejo del cristal
    const l = g.createLinearGradient(0, -R, 0, 0); l.addColorStop(0, 'rgba(255,255,255,.07)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.ellipse(0, -R * 0.42, R * 0.72, R * 0.48, 0, 0, TAU); g.fill();
  },
};

/* ---------- BMW M3 E46 ---------- */
const e46 = {
  max: 9000, sweep: true,
  ang: (rpm) => (149 + 242 * clamp(rpm / 9000, 0, 1.01)) * RAD,
  oil: (c) => (203 + 134 * clamp((c - 50) / 100, -0.06, 1)) * RAD,
  led(g, R, i, color, glow) { // i = tramo de 500 rpm
    const p = 0.6 * RAD, big = 2.6 * RAD, a = this.ang(i * 500) + (i % 2 ? p : big), b = this.ang((i + 1) * 500) - (i % 2 ? big : p);
    g.strokeStyle = color; g.lineCap = 'butt'; if (glow) { g.globalAlpha = 0.09; for (const w of [0.128, 0.142, 0.156]) { g.lineWidth = R * w; g.beginPath(); g.arc(0, 0, R * 0.875, a, b); g.stroke(); } g.globalAlpha = 1; }
    g.lineWidth = R * 0.105; g.beginPath(); g.arc(0, 0, R * 0.885, a, b); g.stroke();
  },
  base(g, R) {
    disc(g, 0, 0, R, sheen(g, R, ['#fafcff', '#aeb6bd', '#4c5257', '#8f979d', '#e6ebef'])); disc(g, 0, 0, R * 0.965, '#14171a');
    const f = g.createRadialGradient(0, -R * 0.15, R * 0.1, 0, 0, R * 0.96); f.addColorStop(0, '#4c5559'); f.addColorStop(0.75, '#3f474b'); f.addColorStop(1, '#2b3134'); disc(g, 0, 0, R * 0.95, f);
    const W = '#ffd0b4', st = { h: R * 0.165, w: 0.44, r: 0.21, t: 0.16, gap: 0.2 };
    for (let i = 8; i < 18; i++) this.led(g, R, i, i > 15 ? '#5a3a36' : '#566064');
    for (let q = 0; q <= 9; q++) {
      const a = this.ang(q * 1000); ray(g, a, R * 0.825, R * 0.94, R * 0.026, W); number(g, String(q), Math.cos(a) * R * 0.69, Math.sin(a) * R * 0.69, st, W);
      if (q < 9) { const b = this.ang(q * 1000 + 500); disc(g, Math.cos(b) * R * 0.775, Math.sin(b) * R * 0.775, R * 0.017, W); }
    }
    label(g, '1/min', 0, -R * 0.42, R * 0.085, W); label(g, 'x1000', 0, -R * 0.325, R * 0.085, W);
    // temperatura de aceite
    g.save(); g.translate(0, R * 0.69); const small = { ...st, h: R * 0.085, t: 0.16 };
    ray(g, this.oil(50), R * 0.35, R * 0.44, R * 0.012, W); ray(g, this.oil(100), R * 0.33, R * 0.4, R * 0.012, W); ray(g, this.oil(150), R * 0.35, R * 0.44, R * 0.012, W);
    for (const c of [75, 125]) disc(g, Math.cos(this.oil(c)) * R * 0.37, Math.sin(this.oil(c)) * R * 0.37, R * 0.014, W);
    number(g, '50', -R * 0.23, -R * 0.15, small, W); number(g, '100', 0, -R * 0.26, small, W); number(g, '150', R * 0.22, -R * 0.145, small, W);
    label(g, '°C', R * 0.3, R * 0.04, R * 0.08, W);
    // símbolo de aceite: aceitera
    g.strokeStyle = W; g.lineWidth = R * 0.012; g.lineJoin = 'round'; g.beginPath(); [[-0.4, -0.01], [-0.36, 0.055], [-0.27, 0.055], [-0.2, -0.015], [-0.27, 0.005], [-0.37, 0.005], [-0.4, -0.01]].forEach(([x, y]) => g.lineTo(x * R, y * R)); g.moveTo(-R * 0.32, R * 0.005); g.lineTo(-R * 0.32, -R * 0.02); g.stroke(); disc(g, -R * 0.18, R * 0.03, R * 0.011, W);
    g.restore();
  },
  live(g, R, s) {
    // en frío se encienden desde 4000 y se van apagando de 500 en 500 al calentarse
    const from = 8 + Math.floor(8 * s.warm + 0.001);
    for (let i = s.on ? from : 99; i < 18; i++) this.led(g, R, i, i > 15 ? '#ff5a3c' : '#ffc814', true);
    g.save(); g.translate(0, R * 0.69); needle(g, this.oil(s.on ? 44 + 48 * s.warm : 44), R * 0.37, 0, R * 0.024, R * 0.008, '#ff6a2c', R); disc(g, 0, 0, R * 0.12, sheen(g, R * 0.12, ['#4a4d50', '#1b1d1f', '#0c0d0e'])); g.restore();
    needle(g, this.ang(s.rpm), R * 0.89, 0, R * 0.034, R * 0.009, '#ff6a2c', R);
    disc(g, 0, 0, R * 0.168, '#0c0d0e'); disc(g, 0, 0, R * 0.158, sheen(g, R * 0.16, ['#505458', '#25282a', '#111213']));
  },
};

/* ---------- Honda S2000 ---------- */
// Puntos medidos sobre la foto: la escala no es regular, las primeras mil vueltas van muy juntas.
const S_IN = [[112, 342], [143, 299], [205, 252], [270, 206], [343, 165], [427, 132], [514, 111], [609, 101], [704, 102], [803, 122]];
const S_OUT = [[45, 342], [92, 281], [158, 216], [230, 160], [313, 113], [402, 77], [500, 54], [606, 44], [712, 48], [822, 70]];
const S_NUM = [[152, 332], [180, 302], [233, 263], [295, 222], [361, 183], [438, 156], [523, 136], [611, 128], [698, 131], [788, 146]];
const spline = (p, t) => { const i = clamp(Math.floor(t), 0, p.length - 2), u = t - i, a = p[i ? i - 1 : 0], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
const band = (g, a, b, color) => { g.fillStyle = color; g.beginPath(); const n = Math.max(1, Math.ceil((b - a) * 8)); for (let i = 0; i <= n; i++) g.lineTo(...spline(S_OUT, a + (b - a) * i / n)); for (let i = n; i >= 0; i--) g.lineTo(...spline(S_IN, a + (b - a) * i / n).map((v, k) => v + (spline(S_OUT, a + (b - a) * i / n)[k] - v) * 0.13)); g.closePath(); g.fill(); };
const s2000 = {
  max: 9000, sweep: true, wide: [30, 28, 1200, 330], speed: true,
  base(g) {
    const l = g.createLinearGradient(0, 30, 0, 350); l.addColorStop(0, '#16181a'); l.addColorStop(1, '#060707'); g.fillStyle = l;
    g.beginPath(); g.moveTo(30, 356); g.bezierCurveTo(90, 190, 330, 28, 640, 28); g.bezierCurveTo(950, 28, 1160, 180, 1230, 356); g.closePath(); g.fill();
    const W = '#e6e8ea', st = { h: 25, w: 1, r: 0.2, t: 0.24, gap: 0.3, lean: 0.12 };
    band(g, 0, 8, '#3a1a08'); band(g, 8, 9, '#3d0a08');
    const line = (a, b, c) => { g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'butt'; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...spline(S_IN, a + (b - a) * i / 40)); g.stroke(); };
    line(0, 8, '#c6c81e'); line(8, 9, '#f0231c');
    for (let q = 0; q <= 18; q++) { // marcas blancas cada 500
      const t = q / 2, p = spline(S_IN, t), o = spline(S_OUT, t), d = [p[0] - o[0], p[1] - o[1]], n = Math.hypot(...d), big = q % 2 === 0; g.strokeStyle = t > 8 ? '#f0231c' : W; g.lineWidth = big ? 9 : 7;
      g.beginPath(); g.moveTo(p[0] - d[0] / n * 5, p[1] - d[1] / n * 5); g.lineTo(p[0] + d[0] / n * (big ? 13 : 8), p[1] + d[1] / n * (big ? 13 : 8)); g.stroke();
    }
    S_NUM.forEach(([x, y], q) => number(g, String(q), x + (q < 5 ? 7 : 3), y + (q ? 7 : 0), q === 1 ? { ...st, w: 0.6 } : st, W));
    label(g, 'x1000r/min', 184, 339, 18, W, 600, 'left');
    // pantalla central
    g.fillStyle = '#4c0b07'; g.beginPath(); g.roundRect(503, 158, 270, 184, 6); g.fill();
    // temperatura y gasolina, solo decorativas
    const side = (a, b, r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(860, 420, r1, a * RAD, b * RAD); g.arc(860, 420, r0, b * RAD, a * RAD, true); g.closePath(); g.fill(); };
    side(-78, -50, 274, 316, '#3a1a08'); side(-43, -14, 274, 316, '#3a1a08'); side(-78, -50, 264, 268, '#c6c81e'); side(-43, -14, 264, 268, '#c6c81e');
    for (let i = 0; i < 6; i++) side(-62 + i * 2, -61 + i * 2, 274, 316, '#ff9a1f'); for (let i = 0; i < 13; i++) side(-40 + i * 2, -39 + i * 2, 274, 316, '#ff9a1f');
    side(-79, -77, 258, 326, '#f0231c'); side(-51, -49, 258, 326, W); side(-44, -42, 258, 326, W); side(-15, -13, 258, 326, '#f0231c');
    for (const [t, a] of [['H', -78], ['C', -54], ['F', -41], ['E', -16]]) label(g, t, 860 + Math.cos(a * RAD) * 236, 420 + Math.sin(a * RAD) * 236, 24, W, 700);
    label(g, 'km/h', 786, 250, 24, '#ff4a2a', 700, 'left');
  },
  live(g, _R, s) {
    const lit = s.on || s.rpm > 0 ? s.rpm / 100 : 0, blink = s.rpm >= 8900 && s.time % 160 < 80;
    // un segmento por cada 100 vueltas
    if (!blink) for (let i = 0; i < 90; i++) { if (i < 80 && i >= lit) continue; const on = i < lit; band(g, i / 10 + 0.012, i / 10 + 0.076, i >= 80 ? on ? '#ff3a26' : '#8e1a12' : on ? '#ffa21f' : '#3a1a08'); }
    const v = String(Math.min(299, Math.round(s.kmh))), on = '#ff9340', w = 50;
    for (let k = 0; k < 3; k++) segments(g, v[v.length - 3 + k] ?? ' ', 548 + k * 78, 174, w, 82, 15, on, 'rgba(255,120,60,.07)');
    g.fillStyle = on; g.fillRect(516, 278, 244, 2);
    label(g, `${String(Math.round(s.rpm / 50) * 50).padStart(4, ' ')} rpm`, 750, 311, 30, on, 600, 'right'); label(g, s.gear, 536, 311, 34, on, 700, 'left');
  },
};

/* ---------- generador de esferas redondas ---------- */
// Estilos de cifra. h va en proporción al radio.
const VDO = { h: 0.15, w: 0.54, r: 0.24, t: 0.15, gap: 0.24 }, DIN = { h: 0.16, w: 0.5, r: 0.25, t: 0.15, gap: 0.22 }, JP = { h: 0.15, w: 0.54, r: 0.2, t: 0.17, gap: 0.24, lean: 0.14 }, SMITHS = { h: 0.14, w: 0.4, r: 0.2, t: 0.11, gap: 0.22 }, WIDE = { h: 0.13, w: 0.82, r: 0.2, t: 0.17, gap: 0.28 }, FAT = { h: 0.19, w: 0.56, r: 0.2, t: 0.22, gap: 0.26 }, SQ = { h: 0.145, w: 0.62, r: 0.1, t: 0.17, gap: 0.26, lean: 0.12 };
const CHROME = ['#ffffff', '#9da1a4', '#34373a', '#83878a', '#f1f2f0', '#54585b'], SILVER = ['#e9ecee', '#a4aaae', '#666c70', '#a0a6aa', '#d6dadc'], BLACK = ['#3a3d40', '#141516', '#050505', '#1b1d1e', '#2f3234'], DARK = ['#5d6266', '#2a2d30', '#121314', '#2c2f32', '#4a4f53'];
const arcLine = (g, r, a, b, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); };
const box = (g, x, y, w, h, r, fill, line, lw = 1) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const speed = (s) => String(Math.min(499, Math.round(s.kmh)));
/** Símbolo de temperatura de aceite y otros relojes pequeños: arco con tres números y su aguja. */
function small(g, R, y, texts, c, st) { g.save(); g.translate(0, y); const at = [205, 270, 335].map((d) => d * RAD); at.forEach((a, i) => { ray(g, a, R * 0.33, R * 0.42, R * 0.012, c); number(g, texts[i], Math.cos(a) * R * (i === 1 ? 0.24 : 0.215), Math.sin(a) * R * 0.24, { ...st, h: R * 0.075 }, c); }); for (const d of [237, 303]) disc(g, Math.cos(d * RAD) * R * 0.37, Math.sin(d * RAD) * R * 0.37, R * 0.012, c); g.restore(); }
const smallNeedle = (g, R, y, warm, color) => { g.save(); g.translate(0, y); needle(g, (200 + 70 * warm) * RAD, R * 0.36, 0, R * 0.02, R * 0.007, color, R); disc(g, 0, 0, R * 0.1, sheen(g, R * 0.1, DARK)); g.restore(); };

/**
 * o: { max, a0, sweep | map (grados por cada mil), hello, rim, rimW, face [centro, borde],
 *      ticks { r, len [grande, media, pequeña], w, every, c, red, from }, nums { r, st, c, red, from, div, rot, skip },
 *      arcs [[radio, grosor, desde, hasta, color]], labels [[texto, x, y, tamaño, color, peso]],
 *      needle { r, back, w0, w1, c }, hub { r, c, dot }, under(g,R,A), extra(g,R,A), over(g,R,s,A), top(g,R,s,A) }
 */
function dial(o) {
  const A = (rpm) => { const x = clamp(rpm, 0, o.max * 1.012); if (!o.map) return (o.a0 + o.sweep * x / o.max) * RAD; const i = Math.min(o.map.length - 2, Math.floor(x / 1000)); return (o.map[i] + (o.map[i + 1] - o.map[i]) * (x / 1000 - i)) * RAD; };
  const val = (s) => o.val === 'kmh' ? Math.max(s.kmh, (s.sweep || 0) * o.max) : s.rpm;
  return {
    o, max: o.max, sweep: !!o.hello, ang: A,
    base(g, R) {
      const rim = 1 - (o.rimW ?? 0.05); disc(g, 0, 0, R, o.rim ? sheen(g, R, o.rim) : '#0b0c0d'); disc(g, 0, 0, R * rim, '#060707');
      const f = g.createRadialGradient(0, -R * 0.2, R * 0.05, 0, 0, R * rim); f.addColorStop(0, o.face[0]); f.addColorStop(1, o.face[1]); disc(g, 0, 0, R * (rim - 0.012), f);
      o.under?.(g, R, A);
      for (const [r, w, a, b, c] of o.arcs || []) arcLine(g, R * r, A(a), A(b), R * w, c);
      const t = o.ticks;
      if (t) { const [E, M, e] = t.every || [1000, 500, 100], w = t.w || [0.018, 0.012, 0.008]; for (let q = 0; q <= o.max; q += e) { const k = q % E === 0 ? 0 : q % M === 0 ? 1 : 2; if (t.len[k] && !(t.min > q)) ray(g, A(q), R * t.r, R * (t.r - t.len[k]), R * w[k], t.red && q >= t.from ? t.red : t.c); } }
      const n = o.nums, st = { ...n.st, h: n.st.h * R };
      const by = n.step || 1000; for (let q = 0; q <= o.max / by; q++) { if (n.skip?.includes(q)) continue; const a = A(q * by); number(g, String(n.step ? q * by : n.div === 100 ? q * 10 : n.div === 1 ? q * 1000 : q), Math.cos(a) * R * n.r, Math.sin(a) * R * n.r, st, n.red && q * by >= n.from ? n.red : n.c, n.rot ? a + Math.PI / 2 : 0); }
      for (const [x, lx, ly, z, c, p] of o.labels || []) label(g, x, lx * R, ly * R, z * R, c, p || 600);
      o.extra?.(g, R, A);
    },
    live(g, R, s) {
      o.over?.(g, R, s, A); const n = o.needle, h = o.hub;
      if (n) { if (n.from) { g.save(); g.rotate(A(val(s))); g.fillStyle = n.c; g.beginPath(); g.moveTo(n.from * R, -n.w0 * R); g.lineTo(n.r * R, -n.w1 * R); g.lineTo(n.r * R, n.w1 * R); g.lineTo(n.from * R, n.w0 * R); g.fill(); g.restore(); } else needle(g, A(val(s)), n.r * R, (n.back || 0) * R, n.w0 * R, n.w1 * R, n.c, R); }
      if (h) { disc(g, 0, 0, R * h.r, h.edge || '#050505'); disc(g, 0, 0, R * h.r * 0.93, h.c ? sheen(g, R * h.r, h.c) : '#0c0d0e'); if (h.dot) disc(g, 0, 0, R * h.r * 0.35, h.dot); }
      o.top?.(g, R, s, A);
    },
  };
}

/* ---------- Japón ---------- */
const W = '#eceae2';
const supra = dial({ max: 8000, a0: 149, sweep: 248, rim: BLACK, rimW: 0.04, face: ['#1a1b1c', '#0b0b0c'], arcs: [[0.88, 0.075, 6800, 8000, '#d8241c']],
  ticks: { r: 0.92, len: [0.13, 0.09, 0.055], every: [1000, 500, 250], w: [0.022, 0.014, 0.01], c: W }, nums: { r: 0.66, st: { ...DIN, h: 0.17 }, c: W, div: 1000 },
  labels: [['x1000RPM', 0, 0.36, 0.085, W, 500]], needle: { r: 0.86, back: 0.16, w0: 0.024, w1: 0.009, c: '#ef2b22' }, hub: { r: 0.11, c: BLACK } });
// la escala real comprime las tres primeras mil vueltas
const r34 = dial({ max: 10000, map: [135, 150, 165, 182, 213.5, 245, 277, 309, 341, 373, 405], rim: DARK, rimW: 0.045, face: ['#191a1b', '#0a0a0b'], arcs: [[0.905, 0.045, 8000, 10000, '#e22d20'], [0.72, 0.006, 0, 10000, '#5b3a18']],
  ticks: { r: 0.93, len: [0.13, 0.085, 0.05], every: [1000, 500, 100], w: [0.02, 0.012, 0.007], c: '#ffb04a' }, nums: { r: 0.64, st: { ...JP, h: 0.14 }, c: '#ffb04a', red: '#ff5a3a', from: 8000, div: 1000 },
  labels: [['x1000r/min', 0, 0.42, 0.075, '#ffb04a', 500]], needle: { r: 0.88, back: 0.2, w0: 0.022, w1: 0.008, c: '#ff3a24' }, hub: { r: 0.1, c: BLACK } });
const LFA_MAP = [90, 107, 123, 142, 161, 180, 210, 240, 270, 298, 326];
const lfa = dial({ max: 10000, map: LFA_MAP, hello: true, rim: SILVER, rimW: 0.045, face: ['#0a0e16', '#05070b'],
  under(g, R, A) { arcLine(g, R * 0.79, 0, TAU, R * 0.27, '#f1f3f5'); arcLine(g, R * 0.79, A(9000), A(10000), R * 0.27, '#f0381e'); arcLine(g, R * 0.655, 0, TAU, R * 0.012, '#6f7780'); },
  ticks: { r: 0.945, len: [0.1, 0.06, 0], every: [1000, 500, 500], w: [0.016, 0.01, 0.01], c: '#15181c' }, nums: { r: 0.76, st: { ...DIN, h: 0.125, t: 0.14 }, c: '#15181c', div: 1000 },
  labels: [['x1000', 0.27, 0.74, 0.055, '#444', 500], ['r/min', 0.27, 0.8, 0.055, '#444', 500]],
  over(g, R, s, A) { const a = A(s.rpm); arcLine(g, R * 0.665, A(0), a, R * 0.035, s.rpm >= 9000 ? '#ff3b20' : '#3f9dff'); label(g, speed(s), 0, -R * 0.27, R * 0.27, '#fff', 500); label(g, 'km/h', 0, -R * 0.1, R * 0.075, '#aeb6be'); label(g, s.gear, 0, R * 0.17, R * 0.4, '#fff', 600); label(g, 'SPORT', 0, R * 0.43, R * 0.08, '#ff6a4a'); },
  needle: { from: 0.63, r: 0.95, w0: 0.012, w1: 0.012, c: '#e3201a' } });
const sti = dial({ max: 9000, a0: 145, sweep: 250, hello: true, rim: SILVER, rimW: 0.085, face: ['#1c1110', '#0a0707'], arcs: [[0.865, 0.03, 8000, 9000, '#ff2a1a'], [0.5, 0.008, 0, 9000, '#7a2416']],
  ticks: { r: 0.89, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: '#ff7a3c', red: '#ff2a1a', from: 8000 }, nums: { r: 0.62, st: { ...JP, h: 0.15 }, c: '#ff7a3c', div: 1000 },
  labels: [['x1000r/min', 0, -0.27, 0.075, '#ff7a3c', 500]], needle: { r: 0.85, back: 0.05, w0: 0.026, w1: 0.01, c: '#ff3d2c' }, hub: { r: 0.14, c: DARK } });
const FD = { a0: 90, sweep: 315, rim: SILVER, rimW: 0.045, face: ['#17181a', '#09090a'], nums: { r: 0.66, st: { ...DIN, h: 0.145, lean: 0.06 }, c: W, div: 1000 }, labels: [['x1000r/min', 0, -0.36, 0.075, W, 500]], needle: { r: 0.87, back: 0.24, w0: 0.026, w1: 0.01, c: '#ee2b20' }, hub: { r: 0.1, c: BLACK } };
const rx7 = dial({ ...FD, max: 9000, arcs: [[0.86, 0.13, 8000, 9000, '#c9231a']], ticks: { r: 0.925, len: [0.15, 0.11, 0.07], every: [1000, 500, 100], w: [0.02, 0.013, 0.008], c: W } });
// tacómetro de carreras de tres pulgadas y pico con luz de cambio, como los que se montan en estos motores
const rx7bp = dial({ max: 11000, a0: 90, sweep: 270, hello: true, rim: BLACK, rimW: 0.09, face: ['#fbfaf4', '#e6e4da'], arcs: [[0.86, 0.05, 9500, 11000, '#e0261c']],
  ticks: { r: 0.89, len: [0.13, 0.09, 0.055], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: '#141414' }, nums: { r: 0.64, st: { ...JP, h: 0.135 }, c: '#141414', red: '#d5231a', from: 9500, div: 1000 }, labels: [['x1000r/min', 0, -0.26, 0.075, '#222', 600]],
  over(g, R, s) { const on = s.rpm > 9000 && s.time % 120 < 70; disc(g, R * 0.44, R * 0.44, R * 0.13, '#222'); disc(g, R * 0.44, R * 0.44, R * 0.105, on ? '#ff3b1f' : '#4d1610'); if (on) disc(g, R * 0.44, R * 0.44, R * 0.24, 'rgba(255,70,30,.3)'); }, needle: { r: 0.85, back: 0.2, w0: 0.026, w1: 0.01, c: '#e8431f' }, hub: { r: 0.12, c: BLACK } });
const ek9 = dial({ max: 10000, a0: 146, sweep: 250, rim: BLACK, rimW: 0.04, face: ['#3b3e40', '#25282a'],
  under(g, R, A) { g.save(); g.beginPath(); g.arc(0, 0, R * 0.92, A(8400), A(10000)); g.arc(0, 0, R * 0.52, A(10000), A(8400), true); g.clip(); g.fillStyle = '#e5391f'; for (let y = -0.9; y < 0.95; y += 0.062) g.fillRect(0, y * R, R, R * 0.042); g.restore(); },
  ticks: { r: 0.92, len: [0.12, 0.09, 0.05], every: [1000, 500, 250], w: [0.024, 0.014, 0.01], c: W }, nums: { r: 0.67, st: { ...JP, h: 0.16, t: 0.19 }, c: W, div: 1000 }, labels: [['x1000r/min', 0, -0.32, 0.075, W, 500]], needle: { r: 0.88, back: 0.02, w0: 0.03, w1: 0.012, c: '#ffd21c' }, hub: { r: 0.14, c: BLACK } });
const ae86 = dial({ max: 8000, a0: 160, sweep: 220, rimW: 0.02, face: ['#17191a', '#0e0f10'], arcs: [[0.88, 0.03, 7500, 8000, '#ff4a26']],
  ticks: { r: 0.93, len: [0.12, 0.085, 0.05], every: [1000, 500, 100], w: [0.02, 0.013, 0.007], c: '#e4e6df', red: '#ff4a26', from: 7500 }, nums: { r: 0.69, st: { ...DIN, h: 0.13, t: 0.13, lean: 0.1 }, c: '#e4e6df', div: 1000 }, labels: [['x1000r/min', 0, 0.3, 0.08, '#e4e6df', 500]],
  needle: { r: 0.88, back: 0.12, w0: 0.02, w1: 0.009, c: '#ff9a3a' }, hub: { r: 0.1, c: BLACK } });
const mx5 = dial({ max: 8000, a0: 148, sweep: 248, rim: CHROME, rimW: 0.035, face: ['#17191b', '#0b0c0d'], ticks: { r: 0.93, len: [0.12, 0.09, 0.055], every: [1000, 500, 100], w: [0.018, 0.012, 0.007], c: W, red: '#ff6a2a', from: 7000 }, nums: { r: 0.69, st: { ...VDO, h: 0.14, t: 0.125 }, c: W, div: 1000 },
  labels: [['X1000 RPM', 0, 0.36, 0.085, W, 500]], needle: { r: 0.88, back: 0.18, w0: 0.02, w1: 0.008, c: '#f5f3ea' }, hub: { r: 0.12, c: BLACK } });
const carbon = (g, R, r0, r1) => { g.save(); g.beginPath(); g.arc(0, 0, R * r1, 0, TAU); g.arc(0, 0, R * r0, 0, TAU, true); g.clip(); const q = R * 0.045; for (let y = -R, j = 0; y < R; y += q, j++) for (let x = -R, i = 0; x < R; x += q, i++) if ((i + j) % 2) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(x, y, q, q); } g.restore(); };
const r35 = dial({ max: 9000, a0: 118, sweep: 252, hello: true, rim: SILVER, rimW: 0.06, face: ['#26292c', '#111315'], under(g, R) { carbon(g, R, 0, 0.92); }, arcs: [[0.885, 0.04, 7000, 9000, '#e0261c']],
  ticks: { r: 0.915, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: '#f4f6f8' }, nums: { r: 0.66, st: { ...JP, h: 0.15 }, c: '#f4f6f8', div: 1000 }, labels: [['x1000r/min', 0, -0.36, 0.07, '#f4f6f8', 500]],
  over(g, R, s) { g.beginPath(); g.moveTo(R * 0.12, R * 0.16); g.arc(0, 0, R * 0.9, 17 * RAD, 86 * RAD); g.closePath(); const l = g.createLinearGradient(0, R * 0.1, 0, R * 0.9); l.addColorStop(0, '#1d6cf0'); l.addColorStop(1, '#0a2fa8'); g.fillStyle = l; g.fill(); label(g, s.gear, R * 0.28, R * 0.29, R * 0.17, '#fff', 700); label(g, speed(s), R * 0.33, R * 0.5, R * 0.23, '#fff', 600); label(g, 'km/h', R * 0.27, R * 0.68, R * 0.08, '#dfe9ff', 500); },
  needle: { r: 0.87, back: 0.1, w0: 0.026, w1: 0.01, c: '#ff8a1e' }, hub: { r: 0.13, c: DARK } });

/* ---------- Europa ---------- */
const PORSCHE = { ...DIN, w: 0.56, r: 0.27, t: 0.125 };
const gt3 = dial({ max: 10000, a0: 132, sweep: 276, hello: true, rim: SILVER, rimW: 0.04, face: ['#4a4e52', '#34383b'], arcs: [[0.9, 0.05, 9000, 10000, '#e0261c']], ticks: { r: 0.93, len: [0.11, 0.075, 0.045], every: [1000, 500, 100], w: [0.018, 0.012, 0.007], c: '#f3f3ee' }, nums: { r: 0.7, st: { ...PORSCHE, h: 0.13 }, c: '#f3f3ee', div: 1000 },
  labels: [['1/min x 1000', 0, -0.33, 0.065, '#d7d7d0', 500]], over(g, R, s) { box(g, -R * 0.24, R * 0.42, R * 0.48, R * 0.36, R * 0.03, '#0b0c0d', '#5b6064', R * 0.008); label(g, s.gear, R * 0.13, R * 0.52, R * 0.13, '#f3f3ee', 600); label(g, speed(s), 0, R * 0.67, R * 0.17, '#f3f3ee', 600); label(g, 'km/h', -R * 0.1, R * 0.52, R * 0.06, '#c8c8c0', 500); }, needle: { r: 0.87, back: 0.16, w0: 0.02, w1: 0.01, c: '#ffc414' }, hub: { r: 0.12, c: BLACK } });
const gt3992 = dial({ max: 10000, a0: 135, sweep: 270, hello: true, rim: BLACK, rimW: 0.035, face: ['#0f1011', '#060607'], ticks: { r: 0.95, len: [0.12, 0.08, 0.05], every: [1000, 500, 100], w: [0.022, 0.01, 0.006], c: '#f6f6f2', red: '#ee2a20', from: 9000 }, nums: { r: 0.72, st: { ...PORSCHE, h: 0.125 }, c: '#f6f6f2', red: '#ee2a20', from: 9000, div: 1000 }, arcs: [[0.96, 0.02, 0, 9000, '#4a4d50'], [0.93, 0.07, 9000, 10000, '#c01f18']],
  labels: [['x1000 1/min', 0, -0.4, 0.06, '#b9b9b2', 500]], over(g, R, s) { label(g, speed(s), 0, R * 0.42, R * 0.24, '#fff', 500); label(g, 'km/h', 0, R * 0.58, R * 0.07, '#c8c8c0', 500); label(g, s.gear, 0, R * 0.78, R * 0.18, '#ffd21c', 600); }, needle: { r: 0.9, back: 0.14, w0: 0.02, w1: 0.012, c: '#ffd21c' }, hub: { r: 0.13, c: BLACK, dot: '#1f2224' } });
const f458 = dial({ max: 10000, a0: 62, sweep: 298, hello: true, rim: DARK, rimW: 0.07, face: ['#ffd21a', '#f2b705'], arcs: [[0.55, 0.012, 1000, 10000, '#2a2205']], ticks: { r: 0.915, len: [0.11, 0.08, 0.045], every: [1000, 500, 100], w: [0.024, 0.014, 0.008], c: '#15120a', red: '#e0261c', from: 9000, min: 700 }, nums: { r: 0.7, st: { ...SQ, h: 0.145, lean: 0, r: 0.16 }, c: '#15120a', red: '#e0261c', from: 8000, div: 1000, skip: [0] },
  labels: [['RPM x1000', 0, -0.3, 0.065, '#15120a', 600]], over(g, R, s) { g.fillStyle = '#151515'; g.beginPath(); g.moveTo(R * 0.1, R * 0.08); g.lineTo(R * 0.86, R * 0.13); g.arc(0, 0, R * 0.87, 9 * RAD, 66 * RAD); g.closePath(); g.fill(); g.fillStyle = s.rpm > 8600 ? '#e0261c' : '#7a130e'; g.beginPath(); g.moveTo(R * 0.2, R * 0.14); g.lineTo(R * 0.8, R * 0.18); g.arc(0, 0, R * 0.82, 13 * RAD, 60 * RAD); g.closePath(); g.fill(); label(g, s.gear, R * 0.46, R * 0.38, R * 0.32, '#fff', 700); },
  needle: { r: 0.84, back: 0.16, w0: 0.026, w1: 0.012, c: '#d8231a' }, hub: { r: 0.13, c: BLACK } });
const aventador = dial({ max: 9000, a0: 92, sweep: 268, hello: true, rim: DARK, rimW: 0.04, face: ['#0b1420', '#04070b'],
  under(g, R) { for (const [w, a] of [[0.12, 0.08], [0.07, 0.14], [0.02, 0.9]]) { g.globalAlpha = a; arcLine(g, R * 0.93, 0, TAU, R * w, '#4fc9f0'); } g.globalAlpha = 1; arcLine(g, R * 0.5, 0, TAU, R * 0.01, '#4fc9f0'); }, arcs: [[0.86, 0.09, 8250, 9000, '#e0261c']],
  ticks: { r: 0.9, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.02, 0.012, 0.006], c: '#e9f4fa' }, nums: { r: 0.66, st: { ...SQ, h: 0.15 }, c: '#f2f8fb', red: '#ff3d2c', from: 8000, div: 1000 },
  over(g, R, s) { label(g, s.gear, 0, -R * 0.24, R * 0.26, '#ff3d2c', 700); g.fillStyle = '#f2f8fb'; g.beginPath(); g.moveTo(R * 0.3, R * 0.2); g.lineTo(R * 0.93, R * 0.2); g.lineTo(R * 0.86, R * 0.44); g.lineTo(R * 0.24, R * 0.44); g.closePath(); g.fill(); label(g, speed(s), R * 0.82, R * 0.325, R * 0.22, '#0b1420', 700, 'right'); label(g, 'km/h', R * 0.68, R * 0.52, R * 0.07, '#bcd3de', 500); }, needle: { r: 0.88, back: 0.12, w0: 0.016, w1: 0.008, c: '#ffffff' }, hub: { r: 0.09, c: DARK } });
const BMW = { a0: 140, sweep: 260, hello: true, rim: ['#fafcff', '#aeb6bd', '#4c5257', '#8f979d', '#e6ebef'], rimW: 0.045 }, BN = { h: 0.145, w: 0.46, r: 0.22, t: 0.15, gap: 0.2 };
const e60 = dial({ ...BMW, max: 9000, face: ['#141a22', '#070a0e'], ticks: { r: 0.86, len: [0.12, 0.07, 0], every: [1000, 500, 500], w: [0.02, 0.012, 0], c: '#f1f3f5' }, nums: { r: 0.63, st: BN, c: '#f1f3f5', div: 1000 }, labels: [['1/min x1000', 0, -0.36, 0.07, '#f1f3f5', 500]],
  extra(g, R) { small(g, R, R * 0.66, ['50', '100', '150'], '#f1f3f5', BN); label(g, '°C', R * 0.31, R * 0.72, R * 0.065, '#f1f3f5', 500); },
  over(g, R, s, A) { const from = s.on ? 6500 + 1500 * s.warm : 8250; arcLine(g, R * 0.905, A(from), A(8250), R * 0.055, '#ffb21a'); arcLine(g, R * 0.905, A(8250), A(9000), R * 0.055, '#ec2a1f'); smallNeedle(g, R, R * 0.66, s.on ? s.warm : 0, '#ff3d2c'); }, needle: { r: 0.86, w0: 0.03, w1: 0.009, c: '#ff3522' }, hub: { r: 0.15, c: DARK } });
const n54 = dial({ ...BMW, max: 8000, rimW: 0.035, face: ['#1b1310', '#0a0706'], arcs: [[0.915, 0.05, 7000, 8000, '#e8281c'], [0.94, 0.008, 0, 7000, '#ff7a3c']], ticks: { r: 0.94, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.018, 0.012, 0.006], c: '#ffb68c' }, nums: { r: 0.69, st: BN, c: '#ffb68c', div: 1000 }, labels: [['1/min x1000', 0, -0.36, 0.07, '#ffb68c', 500]],
  extra(g, R) { small(g, R, R * 0.68, ['70', '120', '170'], '#ffb68c', BN); label(g, '°C', R * 0.31, R * 0.74, R * 0.065, '#ffb68c', 500); }, over(g, R, s) { smallNeedle(g, R, R * 0.68, s.on ? s.warm * 0.85 : 0, '#ff5a2c'); }, needle: { r: 0.88, w0: 0.03, w1: 0.009, c: '#ff4a26' }, hub: { r: 0.15, c: DARK } });
const c63 = dial({ max: 8000, a0: 135, sweep: 262, hello: true, rim: SILVER, rimW: 0.05, face: ['#17181a', '#0a0b0c'],
  under(g, R, A) { arcLine(g, R * 0.86, A(0), A(8000), R * 0.13, '#c9ced1'); arcLine(g, R * 0.86, A(7200), A(8000), R * 0.13, '#d8241c'); for (let q = 0; q <= 8000; q += 100) ray(g, A(q), R * 0.925, R * (q % 500 ? 0.86 : 0.795), R * (q % 1000 ? 0.01 : 0.022), '#141516'); },
  nums: { r: 0.65, st: { ...VDO, h: 0.14, t: 0.13 }, c: '#f1f3f4', div: 1000 }, labels: [['1/min', 0, 0.33, 0.07, '#d6dadc', 500], ['x1000', 0, 0.42, 0.07, '#d6dadc', 500], ['6.3 V8', 0, 0.62, 0.1, '#f1f3f4', 700]], needle: { r: 0.86, back: 0.1, w0: 0.024, w1: 0.01, c: '#ff3522' }, hub: { r: 0.15, c: SILVER } });
const VAG = { ...WIDE, h: 0.105, w: 0.72 };
const quattro = dial({ max: 9000, a0: 132, sweep: 276, rim: BLACK, rimW: 0.03, face: ['#1a1b1c', '#0d0d0e'], arcs: [[0.9, 0.04, 7300, 9000, '#e5331f']], ticks: { r: 0.93, len: [0.12, 0.085, 0.05], every: [1000, 500, 100], w: [0.02, 0.013, 0.007], c: W }, nums: { r: 0.68, st: VAG, c: W, div: 100, skip: [0] }, labels: [['1/min x 100', 0, 0.4, 0.075, W, 500]], needle: { r: 0.88, back: 0.16, w0: 0.022, w1: 0.009, c: '#ff5a24' }, hub: { r: 0.12, c: BLACK } });
const gti = dial({ max: 8000, a0: 143, sweep: 254, hello: true, rim: CHROME, rimW: 0.04, face: ['#14171d', '#08090c'],
  under(g, R, A) { for (const [w, a] of [[0.1, 0.1], [0.05, 0.22], [0.012, 1]]) { g.globalAlpha = a; arcLine(g, R * 0.925, A(0), A(8000), R * w, '#3a62ff'); } g.globalAlpha = 1; }, arcs: [[0.885, 0.03, 7000, 8000, '#ff2a1a']],
  ticks: { r: 0.925, len: [0.12, 0.085, 0.05], every: [1000, 500, 100], w: [0.018, 0.012, 0.007], c: '#dfe8ff', red: '#ff4a34', from: 7000 }, nums: { r: 0.68, st: { ...VDO, h: 0.12, t: 0.14 }, c: '#dfe8ff', div: 100 }, labels: [['1/min x 100', 0, 0.42, 0.07, '#dfe8ff', 500]], needle: { r: 0.87, back: 0.04, w0: 0.024, w1: 0.01, c: '#ff2a1a' }, hub: { r: 0.15, c: DARK } });
const r32 = dial({ ...gti.o, arcs: [[0.885, 0.03, 6500, 8000, '#ff2a1a']], ticks: { ...gti.o.ticks, from: 6500 }, labels: [['1/min x 100', 0, 0.42, 0.07, '#dfe8ff', 500], ['R32', 0, -0.3, 0.1, '#dfe8ff', 700]], needle: { ...gti.o.needle, c: '#2f86ff' } }); // agujas azules, solo suyas
const beetle = dial({ max: 6000, a0: 138, sweep: 264, rim: BLACK, rimW: 0.09, face: ['#1b1c1d', '#101111'], ticks: { r: 0.87, len: [0.15, 0.08, 0], every: [1000, 500, 500], w: [0.034, 0.014, 0], c: W }, nums: { r: 0.59, st: { ...DIN, h: 0.13, t: 0.14 }, c: W, div: 100 }, labels: [['RPM', 0, -0.27, 0.11, W, 600], ['x100', 0, 0.34, 0.11, W, 600]], needle: { r: 0.72, back: 0.02, w0: 0.032, w1: 0.018, c: '#f4511e' }, hub: { r: 0.17, c: BLACK } });
const rs3 = dial({ max: 8000, a0: 130, sweep: 262, hello: true, rim: SILVER, rimW: 0.035, face: ['#1b1d1f', '#0d0e0f'], arcs: [[0.885, 0.09, 7000, 8000, '#d8241c'], [0.5, 0.01, 0, 8000, '#55595c']], ticks: { r: 0.94, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: '#f4f5f5' }, nums: { r: 0.68, st: { ...VDO, h: 0.15, t: 0.15 }, c: '#f4f5f5', div: 1000 }, labels: [['1/min x 1000', 0, 0.4, 0.07, '#d5d7d8', 500]], needle: { r: 0.87, back: 0.05, w0: 0.026, w1: 0.012, c: '#ff2f20' }, hub: { r: 0.16, c: DARK } });
// cuadro digital con el cuentavueltas en el centro
const rs5 = dial({ max: 8000, a0: 128, sweep: 284, hello: true, rim: BLACK, rimW: 0.02, face: ['#0d0e10', '#050506'], arcs: [[0.86, 0.17, 6800, 8000, '#8e1510'], [0.955, 0.012, 0, 8000, '#8b9094'], [0.56, 0.012, 0, 8000, '#8b9094']], ticks: { r: 0.945, len: [0.08, 0.05, 0.03], every: [1000, 500, 100], w: [0.018, 0.01, 0.005], c: '#f3f4f5' }, nums: { r: 0.74, st: { ...VDO, h: 0.14, t: 0.13, lean: 0.12 }, c: '#f3f4f5', div: 1000 },
  over(g, R, s, A) { const a = A(s.rpm), c = s.rpm > 6300 ? '#ff2f20' : s.rpm > 5600 ? '#ffb21a' : '#e8ebee'; g.globalAlpha = 0.16; arcLine(g, R * 0.76, A(0), a, R * 0.37, c); g.globalAlpha = 1; arcLine(g, R * 0.955, A(0), a, R * 0.022, c); label(g, speed(s), 0, -R * 0.06, R * 0.36, '#fff', 500); label(g, 'km/h', 0, R * 0.15, R * 0.075, '#b4b9bd', 500); label(g, s.gear === 'N' ? 'N' : `S${s.gear}`, 0, R * 0.36, R * 0.18, '#ff4a34', 600); }, needle: { from: 0.57, r: 0.96, w0: 0.014, w1: 0.014, c: '#ff2f20' } });
const r53 = dial({ max: 8000, a0: 150, sweep: 240, rim: SILVER, rimW: 0.11, face: ['#d9dcda', '#b9bdbb'], ticks: { r: 0.86, len: [0.17, 0.12, 0.06], every: [1000, 500, 250], w: [0.018, 0.012, 0.01], c: '#1a1b1c', red: '#d8241c', from: 6750 }, nums: { r: 0.59, st: { ...DIN, h: 0.105, t: 0.14 }, c: '#1a1b1c', div: 1000 }, labels: [['x1000', -0.5, 0.52, 0.06, '#1a1b1c', 600], ['1/min', -0.5, 0.59, 0.06, '#1a1b1c', 600]],
  extra(g, R) { for (let i = 0; i < 7; i++) { const a = (195 + i * 25) * RAD; disc(g, Math.cos(a) * R * 0.33, Math.sin(a) * R * 0.33, R * 0.052, '#2b2d2e'); } }, over(g, R, s) { box(g, -R * 0.28, R * 0.42, R * 0.56, R * 0.24, R * 0.04, '#2f3331', '#7d817f', R * 0.012); label(g, `${speed(s)} km/h`, 0, R * 0.545, R * 0.115, '#ff9a4a', 600); }, needle: { r: 0.8, back: 0.14, w0: 0.024, w1: 0.012, c: '#ff6a1c' }, hub: { r: 0.11, c: SILVER } });
const busso = dial({ max: 8000, a0: 92, sweep: 286, hello: true, rim: BLACK, rimW: 0.09, face: ['#1a0f0e', '#080505'], arcs: [[0.87, 0.045, 7000, 8000, '#ff2a1a']], ticks: { r: 0.89, len: [0.1, 0.075, 0.04], every: [1000, 500, 250], w: [0.02, 0.013, 0.009], c: '#ff5138' }, nums: { r: 0.67, st: { ...VDO, h: 0.14, t: 0.12 }, c: '#ff5138', div: 1000 }, labels: [['RPM x1000', 0, -0.3, 0.07, '#ff5138', 500]], needle: { r: 0.84, back: 0.05, w0: 0.02, w1: 0.009, c: '#ff3a24' }, hub: { r: 0.15, c: BLACK } });
const ftype = dial({ max: 8000, a0: 132, sweep: 276, hello: true, rim: SILVER, rimW: 0.05, face: ['#15171a', '#08090a'], under(g, R, A) { const m = (a, b) => { g.fillStyle = '#c4211a'; g.beginPath(); g.arc(0, 0, R * 0.92, A(a), A(b)); g.arc(0, 0, R * 0.54, A(b), A(a), true); g.closePath(); g.fill(); }; m(6500, 7500); arcLine(g, R * 0.52, A(0), A(8000), R * 0.012, '#e0261c'); }, ticks: { r: 0.92, len: [0.11, 0.075, 0.045], every: [1000, 500, 100], w: [0.018, 0.012, 0.006], c: '#f1f3f5' }, nums: { r: 0.69, st: { ...DIN, h: 0.145, t: 0.125 }, c: '#f1f3f5', div: 1000 }, labels: [['RPM x1000', 0, 0.36, 0.07, '#d5d9dc', 500]], needle: { r: 0.87, back: 0.14, w0: 0.02, w1: 0.009, c: '#f5f6f7' }, hub: { r: 0.14, c: DARK } });
const p993 = dial({ max: 8000, a0: 135, sweep: 250, rim: BLACK, rimW: 0.055, face: ['#18191a', '#0b0b0c'], arcs: [[0.89, 0.05, 6800, 8000, '#e0321f']], ticks: { r: 0.915, len: [0.15, 0.11, 0.06], every: [1000, 500, 100], w: [0.026, 0.016, 0.008], c: W, red: '#e0321f', from: 6800 }, nums: { r: 0.64, st: { ...PORSCHE, h: 0.15, t: 0.13 }, c: W, div: 1000, skip: [0] }, labels: [['1/min x 1000', 0, -0.3, 0.07, W, 500]],
  extra(g, R) { box(g, -R * 0.27, R * 0.36, R * 0.54, R * 0.2, R * 0.02, '#1c1512', '#3a3c3e', R * 0.01); }, over(g, R, s) { label(g, `${speed(s)} km/h`, 0, R * 0.465, R * 0.115, '#ff9a3a', 600); }, needle: { r: 0.86, back: 0.14, w0: 0.024, w1: 0.012, c: '#ff6a1c' }, hub: { r: 0.12, c: BLACK } });
const missions = dial({ max: 9000, a0: 135, sweep: 270, hello: true, rimW: 0.02, face: ['#0a0c10', '#040506'], arcs: [[0.93, 0.008, 0, 9000, '#3f4a55'], [0.93, 0.03, 8000, 9000, '#e0261c']], ticks: { r: 0.88, len: [0.07, 0.035, 0], every: [1000, 500, 500], w: [0.01, 0.006, 0], c: '#bfd9e6' }, nums: { r: 0.72, st: { ...PORSCHE, h: 0.095, t: 0.11 }, c: '#d9ecf5', div: 1000 },
  over(g, R, s, A) { const a = A(s.rpm), c = s.rpm > 7600 ? '#ff4a34' : '#35e0c8'; g.globalAlpha = 0.14; arcLine(g, R * 0.93, A(0), a, R * 0.13, c); g.globalAlpha = 1; arcLine(g, R * 0.93, A(0), a, R * 0.035, c); arcLine(g, R * 0.52, 0, TAU, R * 0.008, '#2b3640'); label(g, speed(s), 0, -R * 0.05, R * 0.4, '#fff', 400); label(g, 'km/h', 0, R * 0.2, R * 0.075, '#9fb4c0', 500); label(g, s.gear, 0, R * 0.72, R * 0.2, '#35e0c8', 600); } });
const f40 = dial({ max: 10000, a0: 135, sweep: 270, rim: BLACK, rimW: 0.05, face: ['#161616', '#0a0a0a'], arcs: [[0.89, 0.05, 7750, 10000, '#e0261c']], ticks: { r: 0.915, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.024, 0.014, 0.007], c: W }, nums: { r: 0.66, st: { ...DIN, h: 0.135, t: 0.15 }, c: W, div: 1000 }, labels: [['giri/min', 0, 0.36, 0.075, W, 500], ['x1000', 0, 0.45, 0.075, W, 500]], needle: { r: 0.86, back: 0.18, w0: 0.024, w1: 0.01, c: '#ff6a24' }, hub: { r: 0.12, c: BLACK } });
const mclf1 = dial({ max: 8000, a0: 33, sweep: 304, rim: BLACK, rimW: 0.03, face: ['#eceeed', '#c9cdcd'], arcs: [[0.915, 0.035, 7500, 8000, '#d8241c']], ticks: { r: 0.93, len: [0.1, 0.075, 0.045], every: [1000, 500, 100], w: [0.016, 0.011, 0.006], c: '#16181a', red: '#d8241c', from: 7500 }, nums: { r: 0.68, st: { ...DIN, h: 0.085, t: 0.14 }, c: '#16181a', div: 1, skip: [0] }, labels: [['rpm', 0, 0.42, 0.085, '#16181a', 500]], needle: { r: 0.84, back: 0.22, w0: 0.02, w1: 0.012, c: '#16181a' }, hub: { r: 0.09, c: BLACK, dot: '#8b9092' } });
const chiron = dial({ max: 8000, a0: 97, sweep: 304, hello: true, rim: CHROME, rimW: 0.055, face: ['#10131a', '#05070a'], arcs: [[0.85, 0.09, 6700, 8000, '#a81c16']], ticks: { r: 0.9, len: [0.14, 0.1, 0.055], every: [1000, 500, 100], w: [0.022, 0.014, 0.008], c: '#f4f6f8' }, nums: { r: 0.65, st: { ...SMITHS, h: 0.135, t: 0.15 }, c: '#f4f6f8', div: 1000 }, labels: [['rpm x1000', 0, -0.32, 0.07, '#c9cfd6', 500]],
  over(g, R, s) { label(g, speed(s).padStart(3, '0'), 0, R * 0.32, R * 0.2, '#fff', 500); label(g, 'km/h', 0, R * 0.46, R * 0.07, '#c9cfd6', 500); }, needle: { r: 0.84, back: 0.14, w0: 0.022, w1: 0.013, c: '#f7f8f9' }, hub: { r: 0.12, c: SILVER } });

/* ---------- América, competición y motos: redondos ---------- */
const hellcat = dial({ max: 7000, a0: 146, sweep: 244, hello: true, rim: DARK, rimW: 0.05, face: ['#8e1712', '#5a0d0a'],
  under(g, R, A) { g.fillStyle = '#d42a1e'; g.beginPath(); g.arc(0, 0, R * 0.92, A(6200), A(7000)); g.arc(0, 0, R * 0.55, A(7000), A(6200), true); g.fill(); disc(g, 0, 0, R * 0.5, sheen(g, R * 0.5, SILVER)); disc(g, 0, 0, R * 0.475, '#1a1b1d'); g.save(); g.beginPath(); g.arc(0, 0, R * 0.47, 0, TAU); g.clip(); g.strokeStyle = '#4b4f53'; g.lineWidth = R * 0.008; for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(i * R * 0.05 - R * 0.5, -R * 0.5); g.lineTo(i * R * 0.05 + R * 0.5, R * 0.5); g.moveTo(i * R * 0.05 + R * 0.5, -R * 0.5); g.lineTo(i * R * 0.05 - R * 0.5, R * 0.5); g.stroke(); } g.restore(); },
  ticks: { r: 0.92, len: [0.1, 0.08, 0.045], every: [1000, 500, 100], w: [0.024, 0.014, 0.008], c: '#fff' }, nums: { r: 0.7, st: { ...FAT, h: 0.18 }, c: '#fff', div: 1000 }, labels: [['RPM', 0, 0.66, 0.11, '#fff', 700], ['x1000', 0, 0.77, 0.08, '#fff', 600]],
  extra(g, R, A) { for (let q = 2; q < 6; q++) { const a = A(q * 1000 + 500); label(g, `${q}500`, Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75, R * 0.05, '#fff', 500); } }, needle: { from: 0.5, r: 0.9, w0: 0.03, w1: 0.014, c: '#ff3b22' } });
const SM = { max: 8000, a0: 132, sweep: 276, face: ['#1a1b1b', '#0d0d0d'], nums: { r: 0.72, st: SMITHS, c: W, div: 100, skip: [0] }, needle: { r: 0.84, back: 0.2, w0: 0.02, w1: 0.005, c: '#e9e8e0' }, hub: { r: 0.09, c: BLACK, dot: '#4a4c4d' } };
const rings = (g, R) => { arcLine(g, R * 0.56, 0, TAU, R * 0.01, '#3b3d3e'); disc(g, 0, 0, R * 0.55, '#161717'); };
const cobra = dial({ ...SM, rim: CHROME, rimW: 0.07, under: rings, ticks: { r: 0.9, len: [0.08, 0.06, 0.035], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: W }, labels: [['RPM', 0, 0.62, 0.1, W, 500], ['X 100', 0, 0.72, 0.07, W, 500]] });
const gt40 = dial({ ...SM, rim: BLACK, rimW: 0.1, under(g, R, A) { rings(g, R); g.fillStyle = '#c4261d'; g.beginPath(); g.arc(0, 0, R * 0.8, A(6500), A(7000)); g.arc(0, 0, R * 0.2, A(7000), A(6500), true); g.fill(); }, ticks: { r: 0.87, len: [0.08, 0.055, 0.035], every: [1000, 500, 100], w: [0.022, 0.014, 0.007], c: W }, nums: { ...SM.nums, r: 0.7 }, labels: [['RPM', 0, 0.34, 0.12, W, 500], ['X 100', 0, 0.45, 0.075, W, 500]] });
const nascar = dial({ max: 10000, a0: 100, sweep: 340, hello: true, rim: BLACK, rimW: 0.05, face: ['#0e2748', '#071425'],
  under(g, R, A) { disc(g, 0, 0, R * 0.93, '#f4f4f0'); disc(g, 0, 0, R * 0.62, '#0c0d0e'); arcLine(g, R * 0.62, 0, TAU, R * 0.02, '#8b9094'); arcLine(g, R * 0.895, A(9000), A(10000), R * 0.07, '#e0261c'); }, ticks: { r: 0.93, len: [0.1, 0.075, 0.045], every: [1000, 500, 100], w: [0.024, 0.015, 0.008], c: '#111' }, nums: { r: 0.74, st: { ...DIN, h: 0.135, t: 0.18 }, c: '#111', div: 1000 }, labels: [['RPM x1000', 0, -0.3, 0.085, '#e8e8e2', 600]],
  over(g, R, s) { for (let i = 0; i < 6; i++) { const on = s.rpm > 6600 + i * 380, a = (228 + i * 16.8) * RAD; disc(g, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.04, on ? i < 3 ? '#5be04a' : i < 5 ? '#ffd21c' : '#ff3522' : '#2b2e30'); } label(g, s.gear, 0, R * 0.36, R * 0.24, '#ffd21c', 700); }, needle: { r: 0.88, back: 0.16, w0: 0.024, w1: 0.01, c: '#ff7a1c' }, hub: { r: 0.1, c: DARK } });
const s1 = dial({ max: 10000, a0: 132, sweep: 276, rim: BLACK, rimW: 0.07, face: ['#f7f6f0', '#dddbd1'], arcs: [[0.885, 0.045, 8000, 10000, '#d8241c']], ticks: { r: 0.91, len: [0.13, 0.09, 0.05], every: [1000, 500, 100], w: [0.024, 0.014, 0.007], c: '#141414' }, nums: { r: 0.65, st: { ...VDO, h: 0.135, t: 0.15 }, c: '#141414', div: 1000 }, labels: [['x 1000/min', 0, 0.4, 0.08, '#141414', 600]], needle: { r: 0.86, back: 0.18, w0: 0.026, w1: 0.008, c: '#141414' }, hub: { r: 0.14, c: BLACK } });
// la escala empieza a la derecha y acaba arriba, como en el coche
const delta = dial({ max: 9000, a0: 0, sweep: 270, rim: BLACK, rimW: 0.04, face: ['#131312', '#090908'], arcs: [[0.76, 0.012, 0, 9000, '#f2c71c'], [0.42, 0.01, 0, 9000, '#f2c71c']],
  under(g, R, A) { for (let q = 6500; q <= 9000; q += 100) disc(g, Math.cos(A(q)) * R * 0.92, Math.sin(A(q)) * R * 0.92, R * 0.016, '#ff3a24'); }, ticks: { r: 0.88, len: [0.12, 0.08, 0.045], every: [1000, 500, 100], w: [0.022, 0.014, 0.008], c: '#f2c71c' }, nums: { r: 0.6, st: { ...DIN, h: 0.12, t: 0.15 }, c: '#f2c71c', div: 100, skip: [0] },
  labels: [['RPM', 0.5, -0.5, 0.1, '#f2c71c', 600], ['x100', 0.5, -0.38, 0.08, '#f2c71c', 600]], needle: { r: 0.85, back: 0.2, w0: 0.024, w1: 0.01, c: '#ffe04a' }, hub: { r: 0.13, c: BLACK } });
// esfera de competición: las primeras cuatro mil vueltas van juntas abajo
const escort = dial({ max: 10000, map: [45, 60, 75, 90, 108, 150, 187, 224, 261, 298, 335], rim: BLACK, rimW: 0.08, face: ['#191a1a', '#0c0c0c'], arcs: [[0.875, 0.04, 9000, 10000, '#e0321f']], ticks: { r: 0.9, len: [0.13, 0.09, 0.05], every: [1000, 500, 250], w: [0.022, 0.013, 0.008], c: W }, nums: { r: 0.64, st: { ...DIN, h: 0.125, t: 0.14 }, c: W, div: 1000, skip: [0] }, labels: [['RPM x1000', 0, 0.3, 0.08, W, 500]], extra(g, R) { box(g, -R * 0.26, -R * 0.36, R * 0.52, R * 0.12, R * 0.02, '#0f5a3a', '#cfd4cf', R * 0.008); label(g, 'COMPETICIÓN', 0, -R * 0.297, R * 0.075, '#f2f2ec', 700); }, needle: { r: 0.86, back: 0.2, w0: 0.02, w1: 0.007, c: '#f2f1ea' }, hub: { r: 0.12, c: BLACK } });
const harley = dial({ max: 8000, a0: 165, sweep: 210, rim: CHROME, rimW: 0.085, face: ['#dadcdc', '#9ea2a3'],
  under(g, R) { for (let i = 0; i < 40; i++) arcLine(g, R * (0.05 + i * 0.021), 0, TAU, R * 0.006, i % 2 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.08)'); g.lineCap = 'round'; g.strokeStyle = '#111213'; g.lineWidth = R * 0.29; g.beginPath(); g.arc(0, 0, R * 0.72, 165 * RAD, 375 * RAD); g.stroke(); }, arcs: [[0.85, 0.03, 5500, 8000, '#e0321f']],
  ticks: { r: 0.86, len: [0.1, 0.07, 0.045], every: [1000, 500, 250], w: [0.022, 0.014, 0.01], c: '#f6f6f0' }, nums: { r: 0.66, st: { ...DIN, h: 0.125, t: 0.17 }, c: '#f6f6f0', div: 1000 }, labels: [['RPM X 1000', 0, -0.3, 0.075, '#17181a', 700]], over(g, R, s) { box(g, -R * 0.27, R * 0.36, R * 0.54, R * 0.2, R * 0.03, '#2a1210', '#4a4c4d', R * 0.012); label(g, `${speed(s)} km/h`, 0, R * 0.465, R * 0.115, '#ff5a3a', 600); }, needle: { r: 0.8, back: 0.22, w0: 0.018, w1: 0.008, c: '#e8331f' }, hub: { r: 0.1, c: CHROME } });

/* ---------- pantallas anchas ---------- */
/** Franja de segmentos entre dos curvas. in/out: puntos por cada paso de escala. */
const strip = (g, I, O, a, b, color) => { g.fillStyle = color; g.beginPath(); const n = Math.max(1, Math.ceil((b - a) * 6)); for (let i = 0; i <= n; i++) g.lineTo(...spline(O, a + (b - a) * i / n)); for (let i = n; i >= 0; i--) g.lineTo(...spline(I, a + (b - a) * i / n)); g.closePath(); g.fill(); };
const digits = (g, t, x, y, w, h, th, on, off, gap = 1.42) => { const n = t.length; for (let i = 0; i < n; i++) segments(g, t[i], x + i * w * gap, y, w, h, th, on, off); };
const leds = (g, n, x0, x1, y, r, lit, color) => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1), c = color(i), on = i < lit; if (on) { g.globalAlpha = 0.25; disc(g, x, y, r * 1.9, c); g.globalAlpha = 1; } disc(g, x, y, r, on ? c : '#26292b'); } };
/** Luces de cambio: se encienden entre lo y hi y parpadean al llegar. */
const shift = (s, n, lo, hi) => s.rpm >= hi ? (s.time % 120 < 70 ? n : 0) : clamp(Math.ceil((s.rpm - lo) / (hi - lo) * n), 0, n);
const vgrad = (g, y0, y1, a, b) => { const l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, a); l.addColorStop(1, b); return l; };

// BMW G20: velocidad a la izquierda y vueltas a la derecha, que suben al revés que un reloj
const G_OUT = [[905, 330], [1015, 318], [1090, 262], [1118, 196], [1092, 130], [1026, 78], [930, 52], [800, 44]], G_IN = [[905, 304], [1002, 292], [1062, 250], [1086, 196], [1064, 142], [1010, 102], [924, 80], [800, 72]], mirror = (p) => p.map(([x, y]) => [1200 - x, y]);
const b58 = { max: 7000, sweep: true, wide: [40, 20, 1120, 330],
  base(g) {
    box(g, 44, 24, 1112, 322, 90, vgrad(g, 24, 346, '#14181d', '#07090b')); const st = { h: 26, w: 0.56, r: 0.24, t: 0.15, gap: 0.24, lean: 0.12 }, C = '#eef1f4';
    for (const [I, O] of [[G_IN, G_OUT], [mirror(G_IN), mirror(G_OUT)]]) { strip(g, I, O, 0, 7, '#22282e'); }
    strip(g, G_IN, G_OUT, 6.6, 7, '#8e1510');
    for (let q = 0; q <= 7; q++) { const o = spline(G_OUT, q), p = spline(G_IN, q), d = [p[0] - o[0], p[1] - o[1]], n = Math.hypot(...d); for (const m of [0, 1]) { const X = (x) => m ? 1200 - x : x; g.strokeStyle = C; g.lineWidth = 3; g.beginPath(); g.moveTo(X(o[0]), o[1]); g.lineTo(X(p[0]), p[1]); g.stroke(); number(g, String(m ? q * 40 : q), X(p[0] + d[0] / n * (m ? 34 : 24)), p[1] + d[1] / n * 22, m ? { ...st, h: 20 } : st, C); } }
    label(g, 'km/h', 420, 236, 25, '#9aa4ad', 500); label(g, 'x1000 1/min', 800, 236, 25, '#9aa4ad', 500);
  },
  live(g, _R, s) {
    const c = s.rpm > 6300 ? '#ff3522' : '#ff7a2c', t = clamp(s.rpm / 1000, 0, 7), v = clamp(s.kmh / 40, 0, 7); if (t > 0.02) strip(g, G_IN, G_OUT, 0, t, c); if (v > 0.02) strip(g, mirror(G_IN), mirror(G_OUT), 0, v, '#ff7a2c');
    for (const [I, O, q] of [[G_IN, G_OUT, t], [mirror(G_IN), mirror(G_OUT), v]]) { const o = spline(O, q), p = spline(I, q); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(...o); g.lineTo(p[0] * 1.4 - o[0] * 0.4, p[1] * 1.4 - o[1] * 0.4); g.stroke(); }
    label(g, speed(s), 420, 190, 78, '#fff', 500); label(g, s.gear === 'N' ? 'N' : `S${s.gear}`, 800, 190, 78, '#fff', 500);
  } };
// Mustang de 2018 en modo circuito: barra horizontal
const mustang = { max: 8000, sweep: true, wide: [30, 20, 1140, 320], x: (r) => 120 + 960 * (r / 8000),
  base(g) {
    g.fillStyle = vgrad(g, 20, 340, '#15171b', '#08090b'); g.beginPath(); g.moveTo(60, 340); g.bezierCurveTo(10, 200, 60, 60, 190, 40); g.bezierCurveTo(450, 16, 750, 16, 1010, 40); g.bezierCurveTo(1140, 60, 1190, 200, 1140, 340); g.closePath(); g.fill();
    g.fillStyle = '#1d2026'; g.fillRect(120, 76, 960, 66); g.fillStyle = '#5c120e'; g.fillRect(this.x(7500), 76, this.x(8000) - this.x(7500), 66);
    for (let q = 0; q <= 80; q++) { g.fillStyle = q >= 75 ? '#ff4a34' : '#e9eef4'; const h = q % 10 ? q % 5 ? 8 : 14 : 24; g.fillRect(this.x(q * 100) - (q % 10 ? 1 : 2), 142, q % 10 ? 2 : 4, h); }
    for (let q = 0; q <= 8; q++) number(g, String(q), this.x(q * 1000), 188, { h: 28, w: 0.54, r: 0.2, t: 0.16, gap: 0.2, lean: 0.1 }, q === 8 ? '#ff4a34' : '#e9eef4');
    label(g, 'MARCHA', 190, 232, 24, '#8c98a6'); label(g, 'KM/H', 1010, 232, 24, '#8c98a6'); label(g, 'RPM', 600, 232, 24, '#8c98a6');
  },
  live(g, _R, s) {
    const x = this.x(Math.min(8000, s.rpm)), l = g.createLinearGradient(120, 0, x + 1, 0), hot = s.rpm > 7000; l.addColorStop(0, hot ? '#5c120e' : '#0c2f63'); l.addColorStop(1, hot ? '#ff4a34' : '#4aa8ff'); g.fillStyle = l; g.fillRect(120, 76, Math.max(0, x - 120), 66); g.fillStyle = '#fff'; g.fillRect(x - 3, 68, 6, 82);
    label(g, s.gear, 190, 284, 80, '#fff', 500); label(g, speed(s), 1010, 284, 80, '#fff', 500); label(g, String(Math.round(s.rpm / 10) * 10), 600, 280, 56, hot ? '#ff4a34' : '#fff', 500);
  } };
// Corvette C7 en modo circuito: la banda sube y se ensancha hacia el corte
const C_OUT = [[130, 316], [170, 236], [240, 166], [340, 112], [470, 76], [640, 50], [840, 36], [1080, 34]], C_IN = [[166, 326], [210, 262], [284, 206], [380, 166], [500, 142], [660, 128], [850, 124], [1080, 130]];
const c7 = { max: 7000, sweep: true, wide: [60, 14, 1080, 340],
  base(g) { box(g, 64, 16, 1072, 334, 26, vgrad(g, 16, 350, '#101216', '#050607')); strip(g, C_IN, C_OUT, 0, 7, '#23272c'); strip(g, C_IN, C_OUT, 6.5, 7, '#7a1510');
    for (let q = 0; q <= 14; q++) { const o = spline(C_OUT, q / 2), p = spline(C_IN, q / 2); g.strokeStyle = '#e8ecef'; g.lineWidth = q % 2 ? 2 : 4; g.beginPath(); g.moveTo(...o); g.lineTo(...(q % 2 ? [(o[0] * 2 + p[0]) / 3, (o[1] * 2 + p[1]) / 3] : p)); g.stroke(); }
    for (let q = 0; q <= 7; q++) { const p = spline(C_IN, q); number(g, String(q), p[0] + (q < 3 ? 26 : 8) - (q === 7 ? 18 : 0), p[1] + (q ? 26 : 0), { h: 32, w: 0.56, r: 0.2, t: 0.17, gap: 0.2, lean: 0.2 }, q === 7 ? '#ff4a34' : '#fff'); }
    label(g, 'RPM x1000', 330, 326, 24, '#9aa4ad'); label(g, 'km/h', 1080, 326, 25, '#9aa4ad'); },
  live(g, _R, s) { const t = clamp(s.rpm / 1000, 0, 7), c = s.rpm > 6100 ? '#ff3522' : s.rpm > 5200 ? '#ffb21a' : '#dfe6ec'; if (t > 0.02) strip(g, C_IN, C_OUT, 0, t, c); label(g, s.gear, 600, 266, 130, '#fff', 700); label(g, speed(s), 1040, 262, 84, '#fff', 600, 'right'); } };
/** Volante de carreras: panel de carbono, luces de cambio y pantalla. */
const panel = (g, x, y, w, h, r) => { box(g, x, y, w, h, r, vgrad(g, y, y + h, '#23262a', '#0d0f11'), '#3a3f44', 3); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = 'rgba(255,255,255,.035)'; for (let j = 0; j * 14 < h; j++) for (let i = j % 2; i * 14 < w; i += 2) g.fillRect(x + i * 14, y + j * 14, 14, 14); g.restore(); };
const knob = (g, x, y, r, c) => { disc(g, x, y, r * 1.25, '#0a0b0c'); disc(g, x, y, r, c); disc(g, x - r * 0.25, y - r * 0.3, r * 0.3, 'rgba(255,255,255,.35)'); };
const RGB = (i, n) => i < n / 3 ? '#4be04a' : i < n * 2 / 3 ? '#ff3522' : '#4a7dff';
const f1v10 = { max: 20000, wide: [100, 10, 1000, 340],
  base(g) { panel(g, 104, 14, 992, 332, 60); box(g, 270, 40, 660, 44, 22, '#0a0b0c'); box(g, 330, 112, 540, 150, 10, '#9fb09a', '#0a0b0c', 8); [[170, 90, '#e8c51c'], [170, 170, '#2f6fe0'], [170, 250, '#e8e8e2'], [1030, 90, '#e0321f'], [1030, 170, '#38b04a'], [1030, 250, '#ff8a1c']].forEach(([x, y, c]) => knob(g, x, y, 24, c)); [['FUEL', 250, 90], ['MIX', 250, 170], ['PIT', 250, 250], ['N', 958, 90], ['DIFF', 950, 170], ['TC', 954, 250]].forEach(([t, x, y]) => label(g, t, x - 20, y, 25, '#d5d9dc')); label(g, 'RPM', 400, 300, 25, '#d5d9dc'); label(g, 'MARCHA', 600, 300, 25, '#d5d9dc'); label(g, 'KM/H', 800, 300, 25, '#d5d9dc'); },
  live(g, _R, s) { leds(g, 15, 300, 900, 62, 13, shift(s, 15, 14500, 18800), (i) => RGB(i, 15)); const on = '#141a12', off = 'rgba(20,26,18,.07)'; digits(g, String(Math.round(s.rpm / 10) * 10).padStart(5), 352, 154, 26, 62, 7, on, off); digits(g, speed(s).padStart(3), 742, 154, 26, 62, 7, on, off); if (s.gear === 'N') label(g, 'N', 600, 190, 110, on, 700); else segments(g, s.gear, 572, 136, 56, 104, 14, on, off); } };
/** Pantalla de cristal líquido con escala curva, como las de los noventa. */
function lcd({ max, step, ink, frame, I, O, n, wide, red, text }) {
  const N = O.length - 1, u = max / N;
  return { max, wide, base(g) { frame(g); const off = 'rgba(15,25,20,.09)'; for (let i = 0; i < n; i++) strip(g, I, O, (i + 0.12) * N / n, (i + 0.8) * N / n, off); for (let q = 0; q <= max; q += step) { const o = spline(O, q / u), p = spline(I, q / u), d = [o[0] - p[0], o[1] - p[1]], k = Math.hypot(...d); number(g, String(q / 1000), o[0] + d[0] / k * 20, o[1] + d[1] / k * 20, { h: 22, w: 0.52, r: 0.12, t: 0.14, gap: 0.24 }, q >= red ? '#a01c14' : ink); } text?.(g, ink); },
    live(g, _R, s) { const lit = s.rpm / max * n; for (let i = 0; i < n && i < lit; i++) strip(g, I, O, (i + 0.12) * N / n, (i + 0.8) * N / n, ink); this.info(g, s, ink); } };
}
const LC_O = [[250, 250], [262, 170], [330, 106], [450, 74], [600, 64], [750, 74], [870, 106], [938, 170], [950, 250]], LC_I = [[296, 250], [306, 186], [362, 138], [464, 112], [600, 104], [736, 112], [838, 138], [894, 186], [904, 250]];
const LCS = ([x, y]) => [600 + (x - 600) * 0.83, 88 + (y - 64) * 0.86];
const f1v12 = Object.assign(lcd({ max: 18000, step: 3000, red: 17000, ink: '#1a211c', I: LC_I.map(LCS), O: LC_O.map(LCS), n: 54, wide: [150, 8, 900, 344],
  frame(g) { g.fillStyle = '#c3221a'; g.beginPath(); g.moveTo(160, 346); g.bezierCurveTo(150, 120, 330, 10, 600, 10); g.bezierCurveTo(870, 10, 1050, 120, 1040, 346); g.closePath(); g.fill(); g.fillStyle = '#17191b'; g.beginPath(); g.moveTo(186, 346); g.bezierCurveTo(176, 136, 350, 24, 600, 24); g.bezierCurveTo(850, 24, 1024, 136, 1014, 346); g.closePath(); g.fill(); g.fillStyle = vgrad(g, 34, 330, '#c9cfc2', '#a9b1a2'); g.beginPath(); g.moveTo(208, 330); g.bezierCurveTo(200, 150, 360, 36, 600, 36); g.bezierCurveTo(840, 36, 1000, 150, 992, 330); g.closePath(); g.fill(); },
  text(g, c) { label(g, 'km/h', 450, 292, 24, c); label(g, 'rpm x1000', 750, 292, 24, c); } }), { info(g, s, c) { digits(g, speed(s).padStart(3), 392, 206, 30, 60, 8, c, 'rgba(15,25,20,.06)'); const r = (s.rpm / 1000).toFixed(1).padStart(4); digits(g, r.replace('.', ''), 690, 206, 30, 60, 8, c, 'rgba(15,25,20,.06)'); disc(g, 768, 268, 5, c); if (s.gear === 'N') label(g, 'N', 600, 220, 140, c, 700); else segments(g, s.gear, 566, 152, 68, 130, 17, c, 'rgba(15,25,20,.06)'); } });
const Z_O = [[270, 262], [276, 200], [300, 146], [350, 106], [430, 82], [530, 72], [640, 70], [760, 72], [880, 78], [960, 84]], Z_I = [[316, 262], [320, 212], [340, 170], [380, 140], [446, 122], [536, 114], [640, 112], [760, 114], [880, 118], [960, 122]];
const b787 = Object.assign(lcd({ max: 9000, step: 1000, red: 9000, ink: '#16241a', I: Z_I, O: Z_O, n: 45, wide: [200, 14, 830, 330], frame(g) { box(g, 204, 18, 822, 322, 34, '#17191b', '#33383c', 4); box(g, 232, 38, 766, 282, 14, vgrad(g, 38, 320, '#c2e08a', '#93b85e')); }, text(g, c) { label(g, 'km/h', 470, 292, 24, c); label(g, 'r/min', 850, 292, 24, c); } }), { info(g, s, c) { const f = 'rgba(15,35,20,.07)'; digits(g, speed(s).padStart(3), 410, 194, 34, 72, 9, c, f); if (s.gear === 'N') label(g, 'N', 640, 216, 140, c, 700); else segments(g, s.gear, 608, 146, 66, 128, 17, c, f); digits(g, String(Math.round(s.rpm / 50) * 50).padStart(4), 770, 194, 30, 72, 9, c, f); } });
const K_O = [[180, 214], [270, 148], [380, 106], [500, 82], [630, 72], [760, 76], [880, 96], [980, 130]], K_I = [[204, 246], [290, 184], [394, 144], [508, 122], [630, 112], [754, 116], [868, 134], [962, 166]];
const KS = ([x, y]) => [575 + (x - 530) * 0.78, 100 + (y - 72) * 0.72];
const ducati = Object.assign(lcd({ max: 12000, step: 1000, red: 10500, ink: '#16242c', I: K_I.slice(0, 7).map(KS), O: K_O.slice(0, 7).map(KS), n: 60, wide: [90, 12, 1000, 336], frame(g) { g.fillStyle = '#1b1d1f'; g.beginPath(); g.moveTo(96, 232); g.bezierCurveTo(220, 40, 460, 14, 590, 14); g.bezierCurveTo(760, 14, 980, 60, 1084, 232); g.lineTo(1000, 330); g.quadraticCurveTo(590, 360, 180, 330); g.closePath(); g.fill(); g.strokeStyle = '#4a4e52'; g.lineWidth = 3; g.stroke(); g.fillStyle = vgrad(g, 36, 320, '#bfe0e6', '#8fbcc6'); g.beginPath(); g.moveTo(130, 230); g.bezierCurveTo(240, 62, 460, 34, 590, 34); g.bezierCurveTo(740, 34, 950, 76, 1050, 230); g.lineTo(980, 306); g.quadraticCurveTo(590, 336, 200, 306); g.closePath(); g.fill(); }, text(g, c) { label(g, 'x1000 rpm', 590, 300, 24, c); label(g, 'km/h', 850, 296, 24, c); label(g, '°C', 508, 256, 22, c); } }), { info(g, s, c) { const f = 'rgba(15,30,40,.06)'; digits(g, speed(s).padStart(3), 756, 182, 44, 90, 11, c, f); digits(g, String(Math.round(20 + 65 * s.warm)).padStart(3), 392, 214, 24, 50, 7, c, f); if (s.gear === 'N') label(g, 'N', 590, 216, 130, c, 700); else segments(g, s.gear, 560, 158, 60, 114, 15, c, f); } });
const f1v8 = { max: 18000, wide: [100, 10, 1000, 340],
  base(g) { panel(g, 104, 14, 992, 332, 84); box(g, 250, 34, 700, 52, 26, '#08090a'); box(g, 520, 104, 160, 200, 12, '#120504', '#3a3f44', 3); box(g, 250, 130, 230, 110, 8, '#120504', '#3a3f44', 3); box(g, 720, 130, 230, 110, 8, '#120504', '#3a3f44', 3); label(g, 'KM/H', 365, 266, 25, '#d5d9dc'); label(g, 'RPM x10', 835, 266, 25, '#d5d9dc'); [[180, 110, '#38b04a'], [180, 190, '#e8c51c'], [180, 270, '#e0321f'], [1020, 110, '#2f6fe0'], [1020, 190, '#e8e8e2'], [1020, 270, '#c04ae0']].forEach(([x, y, c]) => knob(g, x, y, 22, c)); },
  live(g, _R, s) { leds(g, 15, 284, 916, 60, 14, shift(s, 15, 13500, 17700), (i) => RGB(i, 15)); const on = '#ff3a24', off = 'rgba(255,70,50,.07)'; digits(g, speed(s).padStart(3), 282, 152, 42, 66, 9, on, off); digits(g, String(Math.round(s.rpm / 10)).padStart(4), 738, 152, 34, 66, 8, on, off); if (s.gear === 'N') label(g, 'N', 600, 210, 170, on, 700); else segments(g, s.gear, 556, 126, 88, 156, 20, on, off); } };
/** Casillas de datos de las pantallas en color. */
const cell = (g, x, y, w, h, t, v, c) => { box(g, x, y, w, h, 6, '#0c0f12', c, 2); label(g, t, x + 10, y + 20, 21, '#9aa4ad', 600, 'left'); label(g, v, x + w - 10, y + h - 22, 34, c, 600, 'right'); };
const f1v6 = { max: 13000, wide: [90, 8, 1020, 344],
  base(g) { panel(g, 94, 12, 1012, 336, 70); box(g, 250, 24, 700, 40, 20, '#08090a'); box(g, 240, 74, 720, 250, 14, '#030405', '#4a4f54', 4); [[166, 90, '#35e0c8'], [166, 170, '#e8c51c'], [166, 250, '#e0321f'], [1034, 90, '#38b04a'], [1034, 170, '#c04ae0'], [1034, 250, '#2f6fe0']].forEach(([x, y, c]) => knob(g, x, y, 24, c)); },
  live(g, _R, s) { leds(g, 15, 280, 920, 44, 12, shift(s, 15, 9800, 12600), (i) => i < 5 ? '#4be04a' : i < 10 ? '#ff3522' : '#b04aff'); const f = clamp(s.rpm / 13000, 0, 1); g.fillStyle = '#14181c'; g.fillRect(256, 88, 688, 16); g.fillStyle = f > 0.95 ? '#b04aff' : f > 0.85 ? '#ff3522' : '#35e0c8'; g.fillRect(256, 88, 688 * f, 16); label(g, s.gear, 600, 204, 170, '#fff', 700); cell(g, 256, 118, 210, 88, 'KM/H', speed(s), '#fff'); cell(g, 256, 218, 210, 88, 'MOTOR °C', String(Math.round(30 + 90 * s.warm)), '#ffb21a'); cell(g, 734, 118, 210, 88, 'RPM', String(Math.round(s.rpm / 10) * 10), '#35e0c8'); cell(g, 734, 218, 210, 88, 'BATERÍA', `${Math.round(60 + 30 * Math.sin(s.time / 9000))}%`, '#4be04a'); } };
const gt3cup = { max: 9000, wide: [120, 6, 960, 346],
  base(g) { box(g, 124, 10, 952, 338, 28, '#141618', '#3a3f44', 4); box(g, 160, 62, 880, 268, 6, '#040506', '#2a2e32', 3); for (let i = 1; i < 9; i++) label(g, String(i), 176 + 848 * i / 9, 100, 18, i >= 8 ? '#ff4a34' : '#c5cbd0'); },
  live(g, _R, s) { leds(g, 16, 190, 1010, 38, 12, shift(s, 16, 6400, 8500), (i) => i < 6 ? '#4be04a' : i < 11 ? '#ffd21c' : '#ff3522'); const f = clamp(s.rpm / 9000, 0, 1); for (let i = 0; i < 60; i++) { g.fillStyle = i / 60 < f ? i > 55 ? '#ff3522' : i > 47 ? '#ffd21c' : '#4be04a' : '#1b1f23'; g.fillRect(176 + i * 14.1, 74, 11, 14); } box(g, 510, 118, 180, 196, 6, '#040506', '#ffd21c', 3); label(g, s.gear, 600, 222, 180, '#fff', 700); cell(g, 176, 118, 316, 92, 'KM/H', speed(s), '#ffd21c'); cell(g, 176, 222, 150, 92, 'ACEITE', String(Math.round(25 + 75 * s.warm)), '#4be04a'); cell(g, 342, 222, 150, 92, 'AGUA', String(Math.round(25 + 60 * s.warm)), '#4aa8ff'); cell(g, 708, 118, 316, 92, 'RPM', String(Math.round(s.rpm / 10) * 10), '#fff'); cell(g, 708, 222, 150, 92, 'CORTE', '8750', '#ff4a34'); cell(g, 874, 222, 150, 92, 'MAPA', '1', '#c04ae0'); } };
const wrc = { max: 8000, wide: [190, 24, 820, 310],
  base(g) { box(g, 194, 28, 812, 302, 26, '#17191b', '#34393d', 4); box(g, 222, 78, 756, 226, 8, '#14160a', '#000', 4); for (let i = 0; i <= 8; i++) label(g, String(i), 250 + 700 * i / 8, 150, 20, '#8f9a1c'); label(g, 'KM/H', 340, 286, 22, '#8f9a1c'); label(g, 'RPM', 850, 286, 22, '#8f9a1c'); },
  live(g, _R, s) { leds(g, 8, 440, 760, 54, 12, shift(s, 8, 5200, 7200), (i) => i < 3 ? '#4be04a' : i < 6 ? '#ffb21a' : '#ff3522'); const on = '#e6f03a', off = 'rgba(230,240,60,.06)', f = s.rpm / 8000 * 50; for (let i = 0; i < 50; i++) { g.fillStyle = i < f ? on : 'rgba(230,240,60,.09)'; const h = 16 + i * 0.5; g.fillRect(250 + i * 14, 134 - h, 10, h); } digits(g, speed(s).padStart(3), 272, 184, 40, 78, 10, on, off); digits(g, String(Math.round(s.rpm / 10) * 10).padStart(4), 768, 184, 34, 78, 9, on, off); if (s.gear === 'N') label(g, 'N', 600, 232, 140, on, 700); else segments(g, s.gear, 566, 170, 68, 112, 16, on, off); } };
// Yamaha R1: esfera a la izquierda y cristal líquido a la derecha
const r1dial = dial({ max: 15000, a0: 135, sweep: 250, rim: DARK, rimW: 0.05, face: ['#17191b', '#0a0b0c'], arcs: [[0.89, 0.06, 13750, 15000, '#e0261c']], ticks: { r: 0.92, len: [0.13, 0.09, 0.05], every: [1000, 500, 500], w: [0.022, 0.01, 0.01], c: '#f1f3f4' }, nums: { r: 0.68, st: { ...DIN, h: 0.115, t: 0.15, lean: 0.12 }, c: '#f1f3f4', red: '#ff4a34', from: 14000, div: 1000 }, labels: [['x1000r/min', 0, 0.42, 0.08, '#d5d9dc', 500]], needle: { r: 0.86, back: 0.18, w0: 0.022, w1: 0.009, c: '#f7f8f8' }, hub: { r: 0.12, c: BLACK } });
const r1 = { max: 15000, sweep: true, wide: [200, 0, 800, 360],
  base(g) { g.fillStyle = '#1b1d1f'; g.beginPath(); g.moveTo(400, 40); g.lineTo(900, 60); g.lineTo(990, 170); g.lineTo(900, 320); g.lineTo(400, 340); g.closePath(); g.fill(); g.strokeStyle = '#43484c'; g.lineWidth = 3; g.stroke(); g.fillStyle = vgrad(g, 80, 300, '#c9c58a', '#a7a467'); g.beginPath(); g.moveTo(560, 84); g.lineTo(880, 92); g.lineTo(948, 172); g.lineTo(880, 294); g.lineTo(560, 304); g.closePath(); g.fill(); label(g, 'km/h', 850, 228, 20, '#1c1d12'); label(g, '°C', 700, 270, 18, '#1c1d12'); g.save(); g.translate(400, 180); r1dial.base(g, 176); g.restore(); },
  live(g, _R, s) { const c = '#1c1d12', f = 'rgba(28,29,18,.07)'; digits(g, speed(s).padStart(3), 650, 118, 50, 96, 12, c, f); if (s.gear === 'N') label(g, 'N', 882, 168, 60, c, 700); else segments(g, s.gear, 870, 144, 26, 50, 8, c, f); digits(g, String(Math.round(20 + 65 * s.warm)).padStart(3), 606, 246, 18, 36, 5, c, f); disc(g, 545, 62, 24, '#0a0b0c'); const on = s.rpm > 13000 && s.time % 120 < 70; disc(g, 545, 62, 18, on ? '#fff' : '#3a3f43'); if (on) disc(g, 545, 62, 44, 'rgba(255,255,255,.25)'); g.save(); g.translate(400, 180); r1dial.live(g, 176, s); g.restore(); } };

export const FACES = {
  must69, e46, s2000, supra, r34, lfa, sti, rx7, rx7bp, ek9, ae86, mx5, r35, gt3, gt3992, f458, aventador, e60, n54, c63, quattro, gti, gtidecat: gti, r32, beetle, rs3, rs5, b58, r53, busso, ftype, p993, missions, f40, mclf1, chiron,
  mustang, c7, hellcat, cobra, gt40, nascar, f1v10, f1v12, f1v8, f1v6, '787b': b787, gt3cup, s1, delta, wrc, escort, r1, ducati, harley,
};

export { TAU, RAD, clamp, W, CHROME, SILVER, BLACK, DARK, DIN, dial, disc, ray, label, number, needle, sheen, box, vgrad, speed };
