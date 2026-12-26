// Catálogo de motores.
// fire: ángulo de encendido de cada explosión en un ciclo de 720 grados.
// bank: línea de escape (0 o 1) por la que sale cada una.
// cross: tramo de escape que une un lado del motor con el otro. body: peso del retumbar del bloque (1 si no se indica).
// Longitudes en metros, par en Nm, masa en kg, inercia en kg m2, wheel = radio de rueda.
// Relaciones de cambio y datos de fábrica aproximados; las longitudes de escape están elegidas de oído.

const even = (n) => Array.from({ length: n }, (_, i) => (i * 720) / n);
const zeros = (n) => Array(n).fill(0);
const alt = (n) => Array.from({ length: n }, (_, i) => i % 2);
const CROSS_V8 = [0, 1, 1, 0, 1, 0, 0, 1]; // orden 1-8-4-3-6-5-7-2: cada bancada respira a 90, 180, 270 y 180 grados

const base = {
  idle: 850, header: 0.5, collector: 0.7, tail: 1.1, chamber: 0.4, muffler: 0.35, intake: 0.35, intakeGain: 0.5,
  inertia: 0.16, wheel: 0.32, mass: 1450, box: 'manual', pops: 0.2, rough: 1, induction: { type: 'na' },
};
const turbo = (boost, lag, whine, bov, pitch = 1) => ({ type: 'turbo', boost, lag, whine, bov, pitch });
const blower = (boost, whine, pitch = 1) => ({ type: 'super', boost, whine, pitch });

// Cómo cambia la caja de cada coche: solo lo que se aparta de su tipo (BOXES, en audio/engine-worklet.js).
// Relaciones combinadas con el grupo que toca cuando la caja lleva dos (Golf, RS3). Los tiempos de cambio
// publicados son los de R35, LFA, M5 E60, Aventador y WRC; el resto, y todos los puntos de cambio, son estimados.
const TR = {
  supra: { shift: 0.26, lo: 2700 }, r34: { shift: 0.24, lo: 2900 }, s2000: { shift: 0.15, engage: 0.2, lo: 3600, hi: 0.95 },
  sti: { lo: 2700 }, rx7: { lo: 3000 }, ek9: { shift: 0.18, engage: 0.22, lo: 3500, hi: 0.95 }, ae86: { shift: 0.24, lo: 3500 },
  mx5: { shift: 0.17, engage: 0.22, lo: 3000 }, rx7bp: { shift: 0.18, engage: 0.18, lo: 4800, hi: 0.95, brk: 0.6 },
  lfa: { shift: 0.12, engage: 0.08, soft: 2.6, damp: 0.4, lo: 3000, brk: 0.5, skip: 2 },
  r35: { shift: 0.07, engage: 0.08, soft: 2.2, lo: 2100, hi: 0.97 },
  gt3: { shift: 0.16, engage: 0.18, lo: 3200, hi: 0.95, blip: 0.75 }, gt3992: { shift: 0.035, engage: 0.055, soft: 2.8, lo: 2400, hi: 0.985, brk: 0.55, blip: 0.75 },
  f458: { shift: 0.03, engage: 0.05, soft: 2.4, lo: 2800, hi: 0.98, blip: 0.75 },
  aventador: { shift: 0.05, engage: 0.055, soft: 4.5, damp: 0.28, lo: 2700, brk: 0.5, skip: 2, blip: 0.8 },
  e46: { shift: 0.24, lo: 3000 }, e60: { shift: 0.065, engage: 0.07, soft: 3.6, damp: 0.3, lo: 2700, brk: 0.4, skip: 2 },
  c63: { shift: 0.12, engage: 0.15, lo: 1900, lock: 3, first: 2, stall: 2400, pop: 0.6, blip: 0.6, keep: 0.5 },
  quattro: { shift: 0.27, lo: 3200 }, beetle: { shift: 0.33, engage: 0.32, lo: 2400, hi: 0.86, blip: 0.2, skip: 1 },
  gti: { lo: 1950, pop: 1, self: true }, rs3: { lo: 1900, pop: 1.1, self: true }, rs5: { lo: 1700, pop: 0.6, stall: 2300, self: true },
  gtidecat: { shift: 0.24, lo: 2500 }, r32: { shift: 0.24, lo: 2500 }, n54: { shift: 0.25, lo: 2300 }, b58: { lo: 1750, pop: 0.4 }, r53: { lo: 2700 }, busso: { shift: 0.25, lo: 2800 },
  ftype: { lo: 1900, pop: 0.7, blip: 0.6 }, p993: { shift: 0.27, lo: 2900 }, missions: { lo: 2600, hi: 0.98 },
  f40: { shift: 0.3, lo: 3200, blip: 0.7 }, mclf1: { shift: 0.22, lo: 2800, blip: 0.75 }, chiron: { lo: 1800, soft: 2.4, pop: 0.4 },
  mustang: { lo: 1800, upskip: true, stall: 2500 }, c7: { lo: 1700, stall: 2300 }, hellcat: { lo: 1700, stall: 2600, blip: 0.5 },
  must69: { shift: 0.33, engage: 0.28, lo: 2600, blip: 0.4 }, cobra: { shift: 0.3, lo: 2600, blip: 0.5 }, gt40: { shift: 0.28, engage: 0.22, lo: 3600, blip: 0.75, brk: 0.6 },
  nascar: { shift: 0.12, engage: 0.1, soft: 1.1, lo: 6200, hi: 0.98, blip: 0.8, brk: 0.7, skip: 1 },
  f1v10: { shift: 0.02, engage: 0.025, lo: 12500, hi: 0.985, stiff: 60 }, f1v12: { shift: 0.04, engage: 0.05, lo: 10500, hi: 0.98 },
  f1v8: { shift: 0.012, engage: 0.02, keep: 0.5, lo: 12500, hi: 0.985, stiff: 60 }, f1v6: { shift: 0.012, engage: 0.02, keep: 0.6, lo: 8300, hi: 0.91, stiff: 60, pop: 0.6 },
  '787b': { shift: 0.18, engage: 0.14, lo: 5600, hi: 0.96, blip: 0.8, brk: 0.7 }, gt3cup: { shift: 0.045, engage: 0.05, lo: 5800, hi: 0.98 },
  s1: { shift: 0.16, engage: 0.14, lo: 4600, hi: 0.95, blip: 0.8, brk: 0.7 }, delta: { shift: 0.15, engage: 0.12, lo: 4300, hi: 0.94, blip: 0.8, brk: 0.7 },
  wrc: { shift: 0.045, engage: 0.05, lo: 4300, hi: 0.94 }, escort: { shift: 0.16, engage: 0.14, lo: 5200, hi: 0.96, blip: 0.8, brk: 0.7 },
  r1: { shift: 0.035, engage: 0.045, soft: 2.2, lo: 5000, pop: 0.5, hi: 0.97 }, ducati: { lo: 4300 }, harley: { shift: 0.28, engage: 0.26, lo: 2500, hi: 0.86, blip: 0.15, brk: 0.2 },
};

export const ENGINES = [
  { id: 'supra', group: 'Japón', name: 'Toyota Supra MkIV', spec: '2JZ-GTE, 6 en línea turbo', paint: '#ff8a2b', fire: even(6), bank: zeros(6),
    idle: 700, redline: 6800, torque: 431, inertia: 0.24, header: 0.42, collector: 0.62, tail: 1.5, muffler: 0.2, mass: 1570,
    gears: [3.83, 2.36, 1.69, 1.31, 1, 0.79], final: 3.27, induction: turbo(0.9, 0.55, 0.9, 'flutter'), pops: 0.3 },
  { id: 'r34', group: 'Japón', name: 'Nissan Skyline GT-R R34', spec: 'RB26DETT, 6 en línea biturbo', paint: '#5aa9ff', fire: even(6), bank: zeros(6),
    idle: 950, redline: 8000, torque: 392, inertia: 0.18, header: 0.36, collector: 0.5, tail: 1.6, muffler: 0.22, mass: 1560,
    gears: [3.83, 2.36, 1.69, 1.31, 1, 0.79], final: 3.55, induction: turbo(1, 0.45, 1, 'flutter', 1.1), pops: 0.35 },
  { id: 'lfa', group: 'Japón', name: 'Lexus LFA', spec: '1LR-GUE, V10 a 72 grados', paint: '#ffd21f', fire: even(10), bank: alt(10),
    redline: 9300, torque: 480, inertia: 0.09, header: 0.48, collector: 0.42, tail: 0.7, muffler: 0.12, chamber: 0.24, intake: 0.24, intakeGain: 0.75, mass: 1480,
    box: 'seq', gears: [3.231, 2.188, 1.609, 1.233, 0.97, 0.795], final: 4.3, wheel: 0.34, pops: 0.25 },
  { id: 's2000', group: 'Japón', name: 'Honda S2000', spec: 'F20C, 4 en línea VTEC', paint: '#ff6a5e', fire: even(4), bank: zeros(4), vtec: 6000,
    redline: 9000, torque: 208, inertia: 0.09, header: 0.55, collector: 0.55, tail: 1.3, muffler: 0.3, intakeGain: 0.9, intake: 0.27, mass: 1260,
    gears: [3.13, 2.05, 1.48, 1.16, 0.97, 0.81], final: 4.77, wheel: 0.31, pops: 0.1 },
  { id: 'sti', group: 'Japón', name: 'Subaru Impreza WRX STI', spec: 'EJ25, bóxer 4 turbo, colectores desiguales', paint: '#4f9bff', fire: even(4), bank: zeros(4), hdr: [1, 0.8, 1.1, 0.9],
    // encendido 1-3-2-4: dos explosiones seguidas de un lado y dos del otro, que cruza bajo el motor y llega tarde y apagado
    cross: { side: [0, 0, 1, 1], len: 0.9, gain: 0.44, damp: 1100 }, body: 0.55,
    idle: 750, redline: 7000, torque: 393, inertia: 0.17, header: 0.42, collector: 0.7, tail: 1.9, muffler: 0.28, mass: 1500, rough: 1.4,
    gears: [3.64, 2.38, 1.76, 1.35, 0.97, 0.76], final: 3.9, induction: turbo(1, 0.5, 0.4, 'vent'), pops: 0.2 },
  { id: 'rx7', group: 'Japón', name: 'Mazda RX-7 FD', spec: '13B-REW, 2 rotores biturbo', paint: '#ff7a3d', fire: even(4), bank: zeros(4), rotary: true,
    idle: 900, redline: 8000, torque: 294, inertia: 0.1, header: 0.4, collector: 0.7, tail: 1.4, muffler: 0.12, mass: 1280,
    gears: [3.48, 2.02, 1.39, 1, 0.72], final: 4.1, wheel: 0.31, induction: turbo(0.8, 0.45, 0.7, 'vent', 1.15), pops: 0.6 },

  { id: 'ek9', group: 'Japón', name: 'Honda Civic Type R EK9', spec: 'B16B, 4 en línea VTEC', paint: '#ff8f85', fire: even(4), bank: zeros(4), vtec: 6100,
    redline: 8400, torque: 160, inertia: 0.09, header: 0.52, collector: 0.6, tail: 1.2, muffler: 0.25, intake: 0.26, intakeGain: 0.95, mass: 1100,
    gears: [3.23, 2.11, 1.46, 1.11, 0.85], final: 4.4, wheel: 0.3, pops: 0.15 },
  { id: 'ae86', group: 'Japón', name: 'Toyota AE86 Trueno', spec: '4A-GE con mariposas individuales y árboles de competición', paint: '#e9ecef', fire: even(4), bank: zeros(4),
    idle: 1000, redline: 8000, torque: 165, inertia: 0.08, header: 0.58, collector: 0.5, tail: 1.1, muffler: 0.15, intake: 0.22, intakeGain: 1.2, mass: 960, rough: 1.7,
    gears: [3.59, 2.02, 1.38, 1, 0.86], final: 4.3, wheel: 0.29, pops: 0.35 },
  { id: 'mx5', group: 'Japón', name: 'Mazda MX-5 NA', spec: '1.6, 4 en línea atmosférico', paint: '#ff6f66', fire: even(4), bank: zeros(4),
    redline: 7000, torque: 137, inertia: 0.11, header: 0.45, collector: 0.75, tail: 1.3, muffler: 0.4, mass: 960,
    gears: [3.14, 1.89, 1.33, 1, 0.81], final: 4.3, wheel: 0.29, pops: 0.1 },
  { id: 'r35', group: 'Japón', name: 'Nissan GT-R R35', spec: 'VR38DETT, V6 biturbo', paint: '#c9d1d8', fire: even(6), bank: alt(6),
    idle: 700, redline: 7000, torque: 588, inertia: 0.2, header: 0.38, collector: 0.7, tail: 1.5, muffler: 0.22, chamber: 0.45, mass: 1740,
    box: 'dct', gears: [4.06, 2.3, 1.6, 1.25, 1, 0.8], final: 3.7, wheel: 0.35, induction: turbo(1, 0.4, 0.9, 'vent', 1.05), pops: 0.4 },
  { id: 'rx7bp', group: 'Japón', name: 'Mazda RX-7 atmosférico', spec: '13B bridge port, 2 rotores y escape libre', paint: '#ffc23d', fire: even(4), bank: zeros(4), rotary: true,
    idle: 1400, redline: 9500, torque: 240, inertia: 0.08, header: 0.6, collector: 0.45, tail: 0.9, muffler: 0, chamber: 0.25, intake: 0.24, intakeGain: 1, mass: 1200, rough: 2.4,
    gears: [3.48, 2.02, 1.39, 1, 0.72], final: 4.3, wheel: 0.31, pops: 1 },
  { id: 'gt3', group: 'Europa', name: 'Porsche 911 GT3 991', spec: 'Bóxer 6 atmosférico 4.0', paint: '#7ee0c0', fire: even(6), bank: alt(6),
    redline: 9000, torque: 460, inertia: 0.12, header: 0.6, collector: 0.45, tail: 0.55, muffler: 0.2, chamber: 0.3, intake: 0.3, intakeGain: 0.8, mass: 1435,
    gears: [3.75, 2.38, 1.72, 1.34, 1.08, 0.88], final: 3.76, wheel: 0.35, pops: 0.15 },
  { id: 'gt3992', group: 'Europa', name: 'Porsche 911 GT3 992', spec: 'Bóxer 6 4.0 con mariposas individuales', paint: '#6fd3ff', fire: even(6), bank: alt(6),
    redline: 9000, torque: 470, inertia: 0.11, header: 0.56, collector: 0.5, tail: 0.65, muffler: 0.24, chamber: 0.33, intake: 0.25, intakeGain: 1.15, mass: 1435,
    box: 'dct', gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], final: 4.19, wheel: 0.35, pops: 0.25 },
  { id: 'f458', group: 'Europa', name: 'Ferrari 458 Italia', spec: 'V8 de cigüeñal plano 4.5', paint: '#ff5a4d', fire: even(8), bank: alt(8),
    redline: 9000, torque: 540, inertia: 0.13, header: 0.5, collector: 0.6, tail: 0.75, muffler: 0.15, chamber: 0.28, intake: 0.28, intakeGain: 0.7, mass: 1485,
    box: 'dct', gears: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.69], final: 5.143, wheel: 0.35, pops: 0.35 },
  { id: 'aventador', group: 'Europa', name: 'Lamborghini Aventador', spec: 'V12 6.5 atmosférico', paint: '#c8f03c', fire: even(12), bank: alt(12),
    redline: 8500, torque: 690, inertia: 0.2, header: 0.5, collector: 0.55, tail: 0.65, muffler: 0.15, chamber: 0.3, intake: 0.28, intakeGain: 0.7, mass: 1700,
    box: 'seq', gears: [3.91, 2.44, 1.81, 1.46, 1.19, 0.97, 0.84], final: 3.54, wheel: 0.36, pops: 0.7 },
  { id: 'e46', group: 'Europa', name: 'BMW M3 E46', spec: 'S54, 6 en línea atmosférico', paint: '#6fc7ff', fire: even(6), bank: zeros(6),
    redline: 8000, torque: 365, inertia: 0.15, header: 0.5, collector: 0.7, tail: 1.2, muffler: 0.22, intake: 0.26, intakeGain: 1, mass: 1570,
    gears: [4.23, 2.53, 1.67, 1.23, 1, 0.83], final: 3.62, wheel: 0.33, pops: 0.15 },
  { id: 'e60', group: 'Europa', name: 'BMW M5 E60', spec: 'S85, V10 5.0', paint: '#a9b8ff', fire: [0, 90, 144, 234, 288, 378, 432, 522, 576, 666], bank: alt(10),
    redline: 8250, torque: 520, inertia: 0.16, header: 0.5, collector: 0.65, tail: 1.2, muffler: 0.25, intake: 0.26, intakeGain: 0.7, mass: 1830,
    box: 'seq', gears: [3.99, 2.65, 1.81, 1.39, 1.16, 1, 0.83], final: 3.62, wheel: 0.34, pops: 0.2 },
  { id: 'c63', group: 'Europa', name: 'Mercedes C63 AMG', spec: 'M156, V8 6.2 atmosférico', paint: '#d9dde3', fire: even(8), bank: CROSS_V8,
    idle: 700, redline: 7200, torque: 600, inertia: 0.26, header: 0.6, collector: 0.9, tail: 1.3, muffler: 0.18, chamber: 0.45, mass: 1730,
    box: 'auto', gears: [4.38, 2.86, 1.92, 1.37, 1, 0.82, 0.73], final: 2.82, wheel: 0.33, pops: 0.6 },
  { id: 'quattro', group: 'Europa', name: 'Audi Sport quattro', spec: '5 en línea turbo', paint: '#f4d35e', fire: even(5), bank: zeros(5),
    idle: 950, redline: 7500, torque: 480, inertia: 0.15, header: 0.45, collector: 0.6, tail: 1.1, muffler: 0.08, mass: 1200,
    gears: [3.5, 2.08, 1.37, 0.96, 0.76], final: 4.88, induction: turbo(1.4, 0.7, 1, 'flutter'), pops: 0.9 },
  { id: 'gti', group: 'Europa', name: 'Volkswagen Golf GTI', spec: '2.0 TFSI, 4 en línea turbo', paint: '#ff7468', fire: even(4), bank: zeros(4),
    redline: 6900, torque: 280, inertia: 0.13, header: 0.4, collector: 0.55, tail: 1.5, muffler: 0.22, mass: 1340,
    box: 'dct', gears: [3.462, 2.15, 1.464, 1.079, 0.845, 0.712], final: 4.06, induction: turbo(0.9, 0.4, 0.6, 'vent'), pops: 0.8 },
  { id: 'beetle', group: 'Europa', name: 'Volkswagen Escarabajo 1600', spec: 'Bóxer 4 refrigerado por aire', paint: '#a8d8b9', fire: even(4), bank: [0, 0, 1, 1],
    redline: 4500, torque: 110, inertia: 0.13, header: 0.55, collector: 0.45, tail: 0.5, muffler: 0.5, mass: 820, rough: 1.6,
    gears: [3.8, 2.06, 1.26, 0.89], final: 4.13, wheel: 0.3, pops: 0.1 },

  { id: 'rs3', group: 'Europa', name: 'Audi RS3', spec: '2.5 TFSI, 5 en línea turbo', paint: '#8fe36b', fire: even(5), bank: zeros(5),
    idle: 750, redline: 7000, torque: 500, inertia: 0.15, header: 0.4, collector: 0.65, tail: 1.5, muffler: 0.18, mass: 1570,
    box: 'dct', gears: [3.563, 2.147, 1.427, 1.022, 0.788, 0.647, 0.54], final: 4.059, wheel: 0.33, induction: turbo(1.2, 0.4, 0.7, 'vent'), pops: 0.7 },
  { id: 'rs5', group: 'Europa', name: 'Audi RS4 y RS5 B9', spec: '2.9 TFSI, V6 biturbo', paint: '#ff5f7a', fire: even(6), bank: alt(6),
    idle: 700, redline: 6800, torque: 600, inertia: 0.19, header: 0.26, collector: 0.8, tail: 1.65, muffler: 0.18, chamber: 0.5, mass: 1740,
    box: 'auto', gears: [5, 3.2, 2.14, 1.72, 1.31, 1, 0.82, 0.64], final: 3.2, wheel: 0.34, induction: turbo(1.1, 0.3, 0.5, 'vent', 1.05), pops: 0.65 },
  { id: 'gtidecat', group: 'Europa', name: 'Volkswagen Golf GTI Mk5 descatalizado', spec: '2.0 TFSI con mapa de petardeos', paint: '#ff9a3d', fire: even(4), bank: zeros(4),
    redline: 7000, torque: 350, inertia: 0.12, header: 0.4, collector: 0.5, tail: 1.4, muffler: 0.03, mass: 1340,
    gears: [3.364, 2.087, 1.469, 1.098, 0.869, 0.727], final: 3.94, induction: turbo(1.3, 0.45, 1, 'flutter', 1.1), pops: 1.8 },
  { id: 'r32', group: 'Europa', name: 'Volkswagen Golf R32 Mk5', spec: 'VR6 3.2 de 24 válvulas, atmosférico', paint: '#5b8cff', fire: even(6), bank: zeros(6),
    // encendido 1-5-3-6-2-4: tres explosiones seguidas de la fila de conductos largos y tres de la de cortos
    hdr: [1.12, 1.09, 1.14, 0.89, 0.92, 0.87], body: 1.2, rough: 1.2,
    idle: 700, redline: 6700, torque: 320, inertia: 0.19, header: 0.42, collector: 0.8, tail: 1.6, chamber: 0.5, muffler: 0.17, intake: 0.38, intakeGain: 1.05, mass: 1540,
    gears: [3.357, 2.087, 1.469, 1.098, 0.858, 0.716], final: 4.235, wheel: 0.318, pops: 0.25 },
  { id: 'n54', group: 'Europa', name: 'BMW 335i E92', spec: 'N54, 6 en línea biturbo descatalizado', paint: '#7fb4ff', fire: even(6), bank: zeros(6),
    idle: 700, redline: 7000, torque: 450, inertia: 0.18, header: 0.38, collector: 0.6, tail: 1.5, muffler: 0.08, mass: 1610,
    gears: [4.06, 2.4, 1.58, 1.19, 1, 0.87], final: 3.08, wheel: 0.33, induction: turbo(1.1, 0.35, 0.8, 'vent', 1.1), pops: 1.1 },
  { id: 'b58', group: 'Europa', name: 'BMW M340i G20', spec: 'B58, 6 en línea turbo de doble entrada', paint: '#8fd0ff', fire: even(6), bank: zeros(6),
    idle: 700, redline: 7000, torque: 500, inertia: 0.19, header: 0.3, collector: 0.55, tail: 1.7, muffler: 0.24, chamber: 0.45, intake: 0.32, intakeGain: 0.6, mass: 1745,
    box: 'auto', gears: [5.25, 3.36, 2.17, 1.72, 1.32, 1, 0.82, 0.64], final: 2.81, wheel: 0.33, induction: turbo(0.9, 0.3, 0.45, 'vent', 1.15), pops: 0.55 },
  { id: 'r53', group: 'Europa', name: 'Mini Cooper S R53', spec: '1.6, 4 en línea con compresor', paint: '#ffe14d', fire: even(4), bank: zeros(4),
    idle: 800, redline: 6750, torque: 220, inertia: 0.12, header: 0.42, collector: 0.85, tail: 1.1, muffler: 0.3, mass: 1215,
    gears: [3.31, 2.13, 1.48, 1.14, 0.95, 0.81], final: 3.94, wheel: 0.3, induction: blower(0.7, 1.1, 1.2), pops: 0.4 },
  { id: 'busso', group: 'Europa', name: 'Alfa Romeo 156 GTA', spec: 'V6 Busso 3.2', paint: '#ff5c57', fire: even(6), bank: alt(6),
    idle: 750, redline: 7000, torque: 300, inertia: 0.17, header: 0.55, collector: 0.75, tail: 1.2, muffler: 0.2, intake: 0.3, intakeGain: 1.1, mass: 1410,
    gears: [3.5, 2.24, 1.52, 1.16, 0.97, 0.82], final: 3.73, wheel: 0.31, pops: 0.15 },
  { id: 'ftype', group: 'Europa', name: 'Jaguar F-Type V6 S', spec: 'V6 3.0 con compresor', paint: '#ff7d52', fire: even(6), bank: alt(6),
    idle: 780, redline: 6500, torque: 460, inertia: 0.2, header: 0.55, collector: 1.2, tail: 1.5, muffler: 0.12, chamber: 0.45, mass: 1614,
    box: 'auto', gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67], final: 3.31, wheel: 0.34, induction: blower(0.6, 0.6, 0.9), pops: 1.4 },
  { id: 'p993', group: 'Europa', name: 'Porsche 911 Carrera 993', spec: 'Bóxer 6 refrigerado por aire', paint: '#9ad6e8', fire: even(6), bank: alt(6),
    idle: 800, redline: 6800, torque: 340, inertia: 0.17, header: 0.7, collector: 0.6, tail: 0.6, muffler: 0.28, chamber: 0.38, intake: 0.36, intakeGain: 0.7, mass: 1370, rough: 1.3,
    gears: [3.82, 2.15, 1.56, 1.24, 1.03, 0.82], final: 3.44, wheel: 0.32, pops: 0.25 },
  { id: 'missions', group: 'Europa', name: 'Porsche Mission S', spec: 'Prototipo, bóxer 8 turbo', paint: '#b9c4ff', fire: even(8), bank: alt(8),
    idle: 950, redline: 8000, torque: 800, inertia: 0.17, header: 0.5, collector: 0.45, tail: 0.4, muffler: 0, chamber: 0.65, intake: 0.3, mass: 1500,
    box: 'dct', gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], final: 3.7, wheel: 0.36, induction: turbo(1, 0.35, 0.6, 'none'), pops: 0.2 },
  { id: 'f40', group: 'Europa', name: 'Ferrari F40', spec: 'V8 2.9 biturbo de cigüeñal plano', paint: '#ff4f45', fire: even(8), bank: alt(8),
    idle: 1000, redline: 7800, torque: 577, inertia: 0.14, header: 0.45, collector: 0.5, tail: 0.7, muffler: 0.05, chamber: 0.3, mass: 1250,
    gears: [2.77, 1.71, 1.23, 0.96, 0.77], final: 3.63, wheel: 0.33, induction: turbo(1.2, 0.8, 1.1, 'flutter'), pops: 0.9 },
  { id: 'mclf1', group: 'Europa', name: 'McLaren F1', spec: 'BMW S70/2, V12 6.1', paint: '#ff9d2e', fire: even(12), bank: alt(12),
    idle: 900, redline: 7500, torque: 650, inertia: 0.13, header: 0.55, collector: 0.5, tail: 0.7, muffler: 0.12, chamber: 0.32, intake: 0.24, intakeGain: 1.2, mass: 1140,
    gears: [3.23, 2.19, 1.71, 1.39, 1.16, 0.93], final: 2.89, wheel: 0.345, pops: 0.25 },
  { id: 'chiron', group: 'Europa', name: 'Bugatti Chiron', spec: 'W16 8.0 con cuatro turbos', paint: '#59b2ff', fire: even(16), bank: alt(16),
    idle: 700, redline: 6700, torque: 1600, inertia: 0.4, header: 0.4, collector: 0.8, tail: 1.1, muffler: 0.15, chamber: 0.5, mass: 1995,
    box: 'dct', gears: [3.2, 2.05, 1.45, 1.09, 0.85, 0.68, 0.55], final: 2.95, wheel: 0.36, induction: turbo(1.6, 0.5, 1, 'vent', 0.9), pops: 0.2 },
  { id: 'mustang', group: 'América', name: 'Ford Mustang GT', spec: 'Coyote, V8 5.0 de cigüeñal en cruz', paint: '#ff6b57', fire: even(8), bank: CROSS_V8,
    idle: 700, redline: 7500, torque: 556, inertia: 0.27, header: 0.65, collector: 1.1, tail: 1.4, muffler: 0.22, chamber: 0.5, mass: 1720,
    box: 'auto', gears: [4.7, 2.99, 2.15, 1.77, 1.52, 1.28, 1, 0.85, 0.69, 0.64], final: 3.55, wheel: 0.34, pops: 0.4 },
  { id: 'c7', group: 'América', name: 'Chevrolet Corvette C7', spec: 'LT1, V8 6.2 de cigüeñal en cruz', paint: '#ffd400', fire: even(8), bank: CROSS_V8,
    idle: 600, redline: 6600, torque: 630, inertia: 0.25, header: 0.52, collector: 0.85, tail: 1.7, muffler: 0.13, chamber: 0.42, intakeGain: 0.6, mass: 1510,
    box: 'auto', gears: [4.56, 2.97, 2.08, 1.69, 1.27, 1, 0.85, 0.65], final: 2.41, wheel: 0.34, pops: 0.45 },
  { id: 'hellcat', group: 'América', name: 'Dodge Challenger Hellcat', spec: 'HEMI 6.2, V8 con compresor', paint: '#b6f23a', fire: even(8), bank: CROSS_V8,
    idle: 700, redline: 6200, torque: 880, inertia: 0.34, header: 0.7, collector: 1.2, tail: 1.3, muffler: 0.2, chamber: 0.5, mass: 2000,
    box: 'auto', gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67], final: 2.62, wheel: 0.35, induction: blower(0.5, 1), pops: 0.3 },

  { id: 'must69', group: 'América', name: 'Ford Mustang 1969', spec: 'V8 427 con árbol de levas radical', paint: '#f2c14e', fire: even(8), bank: CROSS_V8,
    idle: 1050, redline: 6500, torque: 740, inertia: 0.3, header: 0.75, collector: 0.9, tail: 1.1, muffler: 0.06, chamber: 0.5, intakeGain: 0.8, mass: 1560, rough: 3.2,
    gears: [2.32, 1.69, 1.29, 1], final: 3.7, wheel: 0.33, pops: 0.8 },
  { id: 'cobra', group: 'América', name: 'Shelby Cobra 427 S/C', spec: 'V8 7.0 con escapes laterales', paint: '#5d9dff', fire: even(8), bank: CROSS_V8,
    idle: 850, redline: 6500, torque: 650, inertia: 0.32, header: 0.8, collector: 0.5, tail: 0.8, muffler: 0.04, chamber: 0.4, intakeGain: 0.8, mass: 1070, rough: 2.2,
    gears: [2.32, 1.69, 1.29, 1], final: 3.54, wheel: 0.34, pops: 0.8 },
  { id: 'gt40', group: 'América', name: 'Ford GT40 Mk I', spec: 'V8 302 con colectores cruzados', paint: '#8fd0f5', fire: even(8), bank: alt(8),
    idle: 1050, redline: 6800, torque: 536, inertia: 0.2, header: 1, collector: 0.45, tail: 0.6, muffler: 0, chamber: 0.3, intake: 0.25, intakeGain: 1, mass: 1080, rough: 1.8,
    gears: [2.42, 1.47, 1.14, 1, 0.85], final: 3.09, wheel: 0.335, pops: 0.6 },
  { id: 'nascar', group: 'América', name: 'NASCAR Cup', spec: 'V8 358 de varillas, escapes conectados', paint: '#ffe03a', fire: even(8), bank: alt(8),
    idle: 2000, redline: 9000, torque: 720, inertia: 0.16, header: 0.8, collector: 0.6, tail: 0.7, muffler: 0, chamber: 0.3, intakeGain: 0.7, mass: 1580, gearWhine: 0.35, rough: 1.6,
    gears: [2.66, 1.7, 1.28, 1], final: 3.89, wheel: 0.355, pops: 0.7 },
  { id: 'f1v10', group: 'Competición', name: 'Fórmula 1 V10, 2005', spec: 'V10 3.0 a 19000 rpm', paint: '#ff5a5a', fire: even(10), bank: alt(10),
    idle: 4500, redline: 19000, torque: 370, inertia: 0.045, header: 0.4, collector: 0.28, tail: 0.3, muffler: 0, chamber: 0.15, intake: 0.2, intakeGain: 0.6, mass: 600, gearWhine: 0.6,
    box: 'seq', gears: [2.8, 2.2, 1.8, 1.5, 1.3, 1.13, 1], final: 7, wheel: 0.33, pops: 0 },
  { id: 'f1v12', group: 'Competición', name: 'Fórmula 1 V12, 1995', spec: 'V12 3.0 a 17000 rpm', paint: '#ff6e4a', fire: even(12), bank: alt(12),
    idle: 4000, redline: 17000, torque: 330, inertia: 0.055, header: 0.45, collector: 0.3, tail: 0.3, muffler: 0, chamber: 0.15, intake: 0.2, intakeGain: 0.6, mass: 600, gearWhine: 0.5,
    box: 'seq', gears: [2.8, 2.2, 1.8, 1.5, 1.3, 1.13], final: 6.4, wheel: 0.33, pops: 0.1 },
  { id: 'f1v6', group: 'Competición', name: 'Fórmula 1 V6 turbo híbrido', spec: 'V6 1.6 turbo', paint: '#4fe3d2', fire: even(6), bank: alt(6),
    idle: 4000, redline: 13000, torque: 500, inertia: 0.05, header: 0.35, collector: 0.45, tail: 0.35, muffler: 0.02, chamber: 0.2, intake: 0.2, mass: 800, gearWhine: 0.6,
    box: 'seq', gears: [3, 2.3, 1.85, 1.55, 1.33, 1.17, 1.06, 1], final: 5.5, wheel: 0.36, induction: turbo(1.5, 0.3, 1.2, 'none', 1.2), pops: 0.15 },
  { id: '787b', group: 'Competición', name: 'Mazda 787B', spec: 'R26B, 4 rotores', paint: '#ffa033', fire: even(8), bank: zeros(8), rotary: true,
    idle: 1500, redline: 9000, torque: 608, inertia: 0.12, header: 0.5, collector: 0.5, tail: 0.6, muffler: 0, chamber: 0.2, intake: 0.35, intakeGain: 0.8, mass: 830, gearWhine: 0.7,
    box: 'manual', gears: [2.8, 1.95, 1.5, 1.2, 1], final: 3.5, wheel: 0.34, pops: 0.8 },

  { id: 'f1v8', group: 'Competición', name: 'Fórmula 1 V8, 2006 a 2013', spec: 'V8 2.4 a 18000 rpm', paint: '#63c4ff', fire: even(8), bank: alt(8),
    idle: 4500, redline: 18000, torque: 290, inertia: 0.04, header: 0.42, collector: 0.3, tail: 0.3, muffler: 0, chamber: 0.15, intake: 0.2, intakeGain: 0.6, mass: 640, gearWhine: 0.6,
    box: 'seq', gears: [2.8, 2.2, 1.8, 1.5, 1.3, 1.13, 1], final: 7, wheel: 0.33, pops: 0.15 },
  { id: 'gt3cup', group: 'Competición', name: 'Porsche 911 GT3 Cup', spec: 'Bóxer 6 4.0 con caja de dientes rectos', paint: '#ff867a', fire: even(6), bank: alt(6),
    idle: 1100, redline: 8750, torque: 470, inertia: 0.1, header: 0.58, collector: 0.42, tail: 0.45, muffler: 0.03, chamber: 0.28, intake: 0.28, intakeGain: 0.8, mass: 1260, gearWhine: 1.6,
    box: 'seq', gears: [3.15, 2.35, 1.85, 1.5, 1.25, 1.07], final: 3.74, wheel: 0.355, pops: 0.6 },
  { id: 's1', group: 'Competición', name: 'Audi Quattro S1 Grupo B', spec: '5 en línea turbo', paint: '#ffd94a', fire: even(5), bank: zeros(5),
    idle: 1200, redline: 8000, torque: 590, inertia: 0.12, header: 0.42, collector: 0.5, tail: 0.8, muffler: 0, mass: 1090, gearWhine: 0.6, rough: 1.5,
    gears: [2.9, 2, 1.5, 1.2, 1, 0.85], final: 4.6, wheel: 0.31, induction: turbo(1.8, 0.6, 1.3, 'flutter'), pops: 1.6 },
  { id: 'delta', group: 'Competición', name: 'Lancia Delta Integrale Grupo A', spec: '2.0, 4 en línea turbo', paint: '#f4f0e6', fire: even(4), bank: zeros(4),
    idle: 1000, redline: 7200, torque: 450, inertia: 0.13, header: 0.42, collector: 0.55, tail: 0.9, muffler: 0.02, mass: 1180, gearWhine: 0.7, rough: 1.5,
    gears: [3.18, 2.29, 1.71, 1.35, 1.13, 0.96], final: 3.11, wheel: 0.3, induction: turbo(1.6, 0.35, 1.1, 'flutter'), pops: 1.6 },
  { id: 'wrc', group: 'Competición', name: 'Subaru Impreza WRC 2001', spec: 'EJ20, bóxer 4 turbo', paint: '#5f93ff', fire: even(4), bank: zeros(4), hdr: [1, 0.85, 1.1, 0.95], cross: { side: [0, 0, 1, 1], len: 0.7, gain: 0.42, damp: 1500 }, body: 0.55,
    idle: 1100, redline: 7500, torque: 470, inertia: 0.12, header: 0.48, collector: 0.55, tail: 1, muffler: 0.02, mass: 1230, gearWhine: 1, rough: 1.5,
    box: 'seq', gears: [3.1, 2.1, 1.6, 1.25, 1, 0.82], final: 4.4, wheel: 0.31, induction: turbo(1.6, 0.3, 1, 'flutter'), pops: 1.6 },
  { id: 'escort', group: 'Competición', name: 'Ford Escort Mk2 RS1800', spec: 'BDA, 4 en línea atmosférico', paint: '#7fd6a4', fire: even(4), bank: zeros(4),
    idle: 1300, redline: 9000, torque: 230, inertia: 0.08, header: 0.65, collector: 0.45, tail: 0.9, muffler: 0.03, intake: 0.2, intakeGain: 1.3, mass: 960, gearWhine: 0.9, rough: 1.9,
    gears: [2.9, 2, 1.52, 1.2, 1], final: 4.9, wheel: 0.3, pops: 0.8 },
  { id: 'r1', group: 'Motos', name: 'Yamaha YZF-R1', spec: '4 en línea crossplane', paint: '#6aa8ff', fire: [0, 270, 450, 540], bank: zeros(4),
    idle: 1200, redline: 13800, torque: 112, inertia: 0.025, header: 0.42, collector: 0.4, tail: 0.45, muffler: 0.15, chamber: 0.22, intake: 0.2, intakeGain: 0.7, mass: 270,
    box: 'moto', gears: [2.6, 2.176, 1.842, 1.579, 1.381, 1.25], final: 4.187, wheel: 0.31, pops: 0.2 },
  { id: 'ducati', group: 'Motos', name: 'Ducati 1098', spec: 'Bicilíndrica en V a 90 grados', paint: '#ff5f52', fire: [0, 270], bank: zeros(2),
    idle: 1250, redline: 10500, torque: 123, inertia: 0.035, header: 0.7, collector: 0.45, tail: 0.45, muffler: 0.15, chamber: 0.25, intake: 0.25, intakeGain: 0.7, mass: 260, rough: 1.4,
    box: 'moto', gears: [2.467, 1.765, 1.4, 1.182, 1.043, 0.958], final: 4.66, wheel: 0.32, pops: 0.4 },
  { id: 'harley', group: 'Motos', name: 'Harley-Davidson Road King', spec: 'Bicilíndrica en V a 45 grados', paint: '#e8c08a', fire: [0, 315], bank: zeros(2),
    idle: 900, redline: 5500, torque: 150, inertia: 0.09, header: 0.8, collector: 0.35, tail: 0.8, muffler: 0.18, chamber: 0.35, mass: 440, rough: 1.8,
    box: 'moto', gears: [3.34, 2.3, 1.72, 1.41, 1.18, 1], final: 3.4, wheel: 0.33, pops: 0.4 },

].map((e) => ({ ...base, ...e, tr: TR[e.id] }));

// Arquitecturas que se pueden elegir al crear un coche propio.
export const LAYOUTS = {
  i3: { name: '3 cilindros en línea', fire: even(3), bank: zeros(3) },
  i4: { name: '4 cilindros en línea', fire: even(4), bank: zeros(4) },
  b4: { name: 'Bóxer 4, colectores desiguales', fire: even(4), bank: zeros(4), hdr: [0.75, 1.75, 0.95, 2.05] },
  i5: { name: '5 cilindros en línea', fire: even(5), bank: zeros(5) },
  i6: { name: '6 cilindros en línea', fire: even(6), bank: zeros(6) },
  v6: { name: 'V6 o bóxer 6', fire: even(6), bank: alt(6) },
  v8x: { name: 'V8 de cigüeñal en cruz', fire: even(8), bank: CROSS_V8 },
  v8f: { name: 'V8 de cigüeñal plano', fire: even(8), bank: alt(8) },
  v10: { name: 'V10', fire: even(10), bank: alt(10) },
  v12: { name: 'V12', fire: even(12), bank: alt(12) },
  r2: { name: 'Rotativo de 2 rotores', fire: even(4), bank: zeros(4), rotary: true },
  v2: { name: 'Bicilíndrico en V a 90 grados', fire: [0, 270], bank: zeros(2) },
};

export const BOX_NAMES = { manual: 'manual', auto: 'automática', dct: 'doble embrague', seq: 'secuencial', moto: 'secuencial de pedal' };

/** Construye un motor completo a partir de los datos del formulario. */
export function buildCustom(f) {
  const lay = LAYOUTS[f.layout] || LAYOUTS.i4;
  const cyl = lay.fire.length;
  const k = f.redline / 7000;
  const induction = f.induction === 'turbo' ? turbo(f.diesel ? 1 : 0.9, 0.5, 0.9, f.diesel ? 'none' : f.bov ? 'flutter' : 'vent')
    : f.induction === 'super' ? blower(0.6, 0.9) : { type: 'na' };
  const { name: _n, ...geometry } = lay;
  return {
    ...base, ...geometry, id: f.id, custom: true, form: f, group: 'Mis coches', name: f.name, paint: f.paint || '#ffd21f',
    spec: `${lay.name}${f.diesel ? ', diésel' : ''}${f.induction === 'turbo' ? ', turbo' : f.induction === 'super' ? ', compresor' : ''}`,
    idle: f.idle, redline: f.redline, torque: f.torque, mass: f.mass, gears: f.gears, final: f.final, wheel: f.wheel, box: f.box,
    inertia: Math.max(0.06, 0.028 * cyl / Math.max(k, 0.5)), muffler: f.muffler, pops: f.diesel ? 0 : f.pops, diesel: f.diesel ? 0.5 : 0,
    header: 0.5 / Math.sqrt(k), collector: 0.6 / Math.sqrt(k), tail: 1.3, intake: 0.32 / Math.sqrt(k), induction,
  };
}

/** Radio de rodadura en metros a partir de una medida tipo 205/55 R16. */
export function tyreRadius(text) {
  const m = /(\d{3})\s*\/\s*(\d{2})\s*Z?R?\s*(\d{2})/i.exec(text || '');
  if (!m) return null;
  return +(((+m[1] * +m[2] / 100) + (+m[3] * 25.4) / 2) / 1000 * 0.97).toFixed(3);
}
