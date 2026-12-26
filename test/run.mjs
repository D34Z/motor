// node test/run.mjs   Pruebas sin navegador: sonido, caja de cambios y estimador de velocidad.
import { load } from './load.mjs';
import { ENGINES, LAYOUTS, buildCustom, tyreRadius } from '../js/engines.js';
import { SpeedTracker } from '../js/speed.js';
import { createCipheriv } from 'node:crypto';
import { Commander, CarSpeed, FIELD } from '../js/commander.js';
import { FakeCommander } from './fake-commander.mjs';

const { EngineSynth, DriveModel, STYLES } = load();
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('  FALLO', msg); } };

// --- recorrido: parado, 0 a 120, crucero, frenada hasta 0 ---
const profile = (t) => {
  if (t < 6) return 0;
  if (t < 20) return 33.3 * Math.sin(((t - 6) / 14) * Math.PI / 2);
  if (t < 50) return 33.3 + 0.35 * Math.sin(t * 0.9);
  if (t < 60) return 33.3 * (1 - (t - 50) / 10);
  return 0;
};

console.log('Caja de cambios');
for (const e of ENGINES) for (const style of Object.keys(STYLES)) {
  const d = new DriveModel(e); d.style = style; d.start();
  let up = 0, down = 0, cruise = 0, last = 0, maxG = 0, maxR = 0, nan = 0;
  for (let t = 0; t < 66; t += 0.00267) {
    d.vT = profile(t); d.step(0.00267);
    if (d.gear !== last) { if (d.gear > last) up++; else down++; if (t > 27 && t < 49) cruise++; last = d.gear; }
    maxG = Math.max(maxG, d.gear); maxR = Math.max(maxR, d.rpm); if (!Number.isFinite(d.rpm)) nan++;
  }
  if (style === 'normal') console.log(' ', e.id.padEnd(10), `sube ${up}, baja ${down}, marcha máx. ${maxG} de ${e.gears.length}, rpm máx. ${Math.round(maxR)}, final ${Math.round(d.rpm)}`);
  check(!nan, `${e.id} ${style}: rpm no válidas`);
  check(cruise <= 1, `${e.id} ${style}: ${cruise} cambios en crucero`);
  check(maxR <= e.redline * 1.02, `${e.id} ${style}: pasa del corte`);
  check(d.gear === 0 && Math.abs(d.rpm - e.idle) < e.idle * 0.15, `${e.id} ${style}: no vuelve al ralentí (${d.gear}, ${Math.round(d.rpm)})`);
}

console.log('Carácter de cada caja');
{
  const car = (id, o = {}) => { const d = new DriveModel(ENGINES.find((e) => e.id === id)); Object.assign(d, o); d.setBox(o.gearbox || 'real'); d.start(); return d; };
  const run = (d, s, v) => { const seen = []; for (let t = 0; t < s; t += 0.00267) { d.vT = v(t); d.step(0.00267); if (seen.at(-1) !== d.gear) seen.push(d.gear); } return seen; };
  // elegir otra caja no debe provocar dudas ni pasarse del corte
  for (const kind of ['manual', 'auto', 'dct', 'seq']) for (const e of ENGINES) {
    const d = car(e.id, { gearbox: kind }); let last = 0, n = 0, max = 0;
    for (let t = 0; t < 66; t += 0.0107) { d.vT = profile(t); d.step(0.0107); if (d.gear !== last) { if (t > 27 && t < 49) n++; last = d.gear; } max = Math.max(max, d.rpm); }
    check(n <= 1 && max <= e.redline * 1.02 && d.gear === 0, `${e.id} con caja ${kind}: ${n} cambios en crucero, ${Math.round(max)} rpm`);
  }
  const kick = (id) => { const d = car(id); run(d, 30, (t) => Math.min(22, t * 1.2)); const g = d.gear, s = run(d, 2.5, (t) => 22 + t * 4.5); return [g, ...s.slice(1)]; };
  const zf = kick('b58'), h = kick('r1'); console.log('  a fondo desde 80 km/h: BMW M340i', zf.join(' '), ', Yamaha R1', h.join(' '));
  check(zf[1] <= zf[0] - 2, 'la automática no baja varias marchas de golpe'); check(h.every((g, i) => !i || g >= h[i - 1] - 1), 'la secuencial se salta marchas');
  check(run(car('c63'), 8, (t) => t)[1] === 2, 'el C63 no sale en segunda'); check(run(car('c63', { style: 'sport' }), 8, (t) => t)[1] === 1, 'el C63 deportivo no sale en primera');
  const hand = (id) => { const d = car(id, { manual: true }); d.vT = 0; run(d, 2, () => 0); for (const v of [1, 9, 15]) { d.request(1); run(d, 2, () => v); } const top = d.gear; run(d, 6, () => 0); return [top, d.gear]; };
  check(String(hand('r35')) === '3,1', 'la de doble embrague no baja sola al parar'); check(String(hand('supra')) === '3,3', 'la manual cambia sin permiso');
  // programa de fábrica: suave prioriza consumo, alegre estira, y a velocidad estable busca la marcha larga
  const go = (id, a, top) => { const d = car(id), ups = []; let g = 0, v = 0, back = 0; for (let t = 0; t < 2 + top / 3.6 / a + 25; t += 0.0053) { if (t > 2) v = Math.min(top / 3.6, v + Math.min(a, a * 22 / Math.max(v, 1)) * 0.0053); d.vT = v; d.step(0.0053); if (d.gear !== g) { if (d.gear > g && g) ups.push(d.sh ? d.sh.from : d.rpm); else if (g) back++; g = d.gear; } } return { up: ups[0], g, rpm: d.rpm, back }; };
  for (const e of ENGINES.filter((e) => ['Japón', 'Europa', 'América'].includes(e.group) && !['nascar', 'gt40', 'rx7bp'].includes(e.id))) {
    const s = go(e.id, 0.8, 120), f = go(e.id, 3, 120); check(f.up > s.up * 1.15, `${e.id}: no estira al ir alegre (${Math.round(s.up)}, ${Math.round(f.up)})`); check(s.back === 0 && s.g === f.g, `${e.id}: duda o acaba en otra marcha`);
  }
  for (const [id, g] of [['b58', 8], ['mustang', 10], ['c63', 7], ['gti', 6], ['supra', 6]]) check(go(id, 0.8, 120).g === g, `${id}: a 120 no va en la más larga`);
  const time = (id, hold) => { const d = car(id); d.running = true; d.v = d.vT = 25; d.gear = 2; d.rpm = 5000; d.hold = hold; d.shiftTo(3); return Math.round(d.sh.dur * 1000); };
  for (const id of ['beetle', 'supra', 's2000', 'b58', 'aventador', 'e60', 'r35', 'f458', 'wrc', 'f1v8']) console.log(' ', id.padEnd(10), `cambio suave ${time(id, 0.1)} ms, a fondo ${time(id, 1)} ms`);
  check(time('beetle', 1) > time('supra', 1) && time('supra', 1) > time('r35', 1) && time('r35', 1) > time('f458', 1) && time('f458', 1) > time('f1v8', 1), 'orden de rapidez');
}

console.log('Caja con GPS real: un dato por segundo, con ruido y retraso');
{
  // [km/h, m/s2, segundos manteniendo]: ciudad y carretera tranquilas
  const legs = [[50, 1.6, 8], [25, -1.4, 2], [50, 1.2, 8], [0, -1.8, 5], [90, 1.5, 15], [60, -1.3, 3], [90, 1.2, 15], [0, -2, 4]], path = []; let v = 0, a = 0, s = 11;
  const noise = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (let i = 0; i < 150; i++) path.push([0, 0]);
  for (const [k, ac, keep] of legs) for (let held = 0; held < keep;) { const e = k / 3.6 - v; if (Math.abs(e) < 0.15) held += 0.02; const q = Math.abs(e) < 0.15 ? 0 : Math.sign(e) * Math.min(Math.abs(ac), Math.abs(e) * 0.9 + 0.15); a += Math.max(-0.06, Math.min(0.06, q - a)); v = Math.max(0, v + a * 0.02); path.push([v, a]); }
  const k = new SpeedTracker(), feed = path.map(([, ], i) => { if (i % 50 === 0) k.gps({ speed: Math.max(0, path[Math.max(0, i - 18)][0] + noise() * 0.35), lat: 40, lon: 0, accuracy: 5, t: i / 50 }); return [k.step(i / 50), k.a]; });
  const drive = (e, box) => { const d = new DriveModel(e); d.setBox(box); d.start(); const ev = []; let g = 0; feed.forEach(([fv, fa], i) => { d.vT = fv; d.aT = fa; for (let q = 0; q < 2; q++) d.step(0.01); if (d.gear !== g) { ev.push({ t: i / 50, from: g, to: d.gear, v: d.v * 3.6, a: path[i][1], rpm: d.sh ? d.sh.from : d.rpm }); g = d.gear; } }); return ev; };
  let worst = 0;
  for (const e of ENGINES) for (const box of ['real', 'manual', 'auto', 'dct', 'seq']) {
    const ev = drive(e, box), back = ev.filter((x, i) => { const y = ev[i + 1]; return y && x.from && x.to && y.to && (x.to - x.from) * (y.to - y.from) < 0 && y.t - x.t < 3; }).length;
    check(back <= 1, `${e.id} ${box}: duda ${back} veces`); worst = Math.max(worst, back);
    check(!ev.some((x) => x.from > 1 && x.to === 1 && x.v > 9), `${e.id} ${box}: mete primera rodando`);
    check(!ev.some((x) => x.from && x.to > x.from && x.a < -1), `${e.id} ${box}: sube de marcha frenando`);
    if (box === 'real') { const up = ev.find((x) => x.from && x.to > x.from), d = new DriveModel(e); check(up.rpm < Math.max(3100, d.point(0.3)), `${e.id}: acelerando suave estira hasta ${Math.round(up.rpm)}`); if (['supra', 'b58', 'gti', 'mustang', 'r32'].includes(e.id)) console.log(' ', e.id.padEnd(10), `${ev.filter((x) => x.from && x.to).length} cambios, sube de primera a ${Math.round(up.rpm)} rpm`); }
  }
}

console.log('Banco de pruebas a fondo');
for (const e of ENGINES) {
  const d = new DriveModel(e); d.mode = 'demo'; d.style = 'sport'; d.start();
  let t100 = null, seen = new Set();
  for (let t = 0; t < 60; t += 0.00267) { d.pedal = t > 2 ? 1 : 0; d.step(0.00267); seen.add(d.gear); if (t100 == null && d.v > 27.8) t100 = t - 2; }
  console.log(' ', e.id.padEnd(10), `0 a 100 en ${t100 ? t100.toFixed(1) : '--'} s, marchas ${[...seen].join(' ')}, punta ${Math.round(d.v * 3.6)} km/h`);
  check(t100 != null, `${e.id}: no llega a 100`);
}

console.log('Sonido');
for (const e of ENGINES) {
  const s = new EngineSynth(48000, e); let peak = 0, nan = 0;
  for (let i = 0; i < 24000; i++) {
    const u = i / 24000; s.sample(e.idle + (e.redline - e.idle) * u, i < 16000 ? 1 : 0, u > 0.95, 3000, i < 16000 ? 0 : 1);
    if (!Number.isFinite(s.L + s.R)) nan++; peak = Math.max(peak, Math.abs(s.L));
  }
  check(!nan && peak > 0.05 && peak < 6, `${e.id}: pico ${peak}`);
}
for (const layout of Object.keys(LAYOUTS)) {
  const e = buildCustom({ id: 'x', name: 'x', layout, idle: 850, redline: 6500, torque: 250, mass: 1300, gears: [3.6, 2, 1.4, 1, 0.8], final: 3.9, wheel: 0.31, box: 'manual', muffler: 0.3, pops: 0.3, induction: 'turbo' });
  const s = new EngineSynth(48000, e); for (let i = 0; i < 9600; i++) s.sample(3000, 0.7, false, 0, 0); check(Number.isFinite(s.L), layout);
}
check(Math.abs(tyreRadius('205/55 R16') - 0.306) < 0.003, 'radio de neumático');

console.log('Velocidad por GPS a 1 Hz con ruido y 0,35 s de retraso');
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; })();
for (const [name, imu, coords] of [['solo GPS', false, false], ['GPS y acelerómetro', true, false], ['GPS sin dato de velocidad', false, true]]) {
  const k = new SpeedTracker(); let err = 0, max = 0, n = 0, jump = 0, prev = 0, x = 0;
  const route = (t) => profile(t % 66); // tres vueltas: el eje se aprende en la primera
  const axis = [0.36, -0.48, 0.8];
  for (let i = 0; i < 198 * 50; i++) {
    const t = i / 50, v = route(t), a = (route(t + 0.01) - route(t - 0.01)) / 0.02; x += v / 50;
    if (imu) k.motion(...axis.map((c) => c * a + rnd() * 0.8), t);
    if (i % 50 === 0) k.gps({ speed: coords ? null : Math.max(0, route(t - 0.35) + rnd() * 0.4), lat: 40 + (x + rnd() * 2) / 111195, lon: 0, accuracy: 5, t });
    const e = k.step(t); if (t > 72) { err += (e - v) ** 2; max = Math.max(max, Math.abs(e - v)); n++; jump = Math.max(jump, Math.abs(e - prev)); } prev = e;
  }
  const rms = Math.sqrt(err / n) * 3.6;
  console.log(' ', name.padEnd(26), `error medio ${rms.toFixed(1)} km/h, máximo ${(max * 3.6).toFixed(1)}, confianza ${k.axis.conf.toFixed(2)}`);
  check(rms < (coords ? 9 : 5), name); if (imu) check(k.axis.conf > 0.55, 'el eje no se aprende');
}
console.log('Corrección del retraso del GPS');
for (const lag of [0.4, 0.8, 1.2, 1.7]) {
  const k = new SpeedTracker(); k.fixLag = true; let err = 0, n = 0; const route = (t) => profile(t % 66), axis = [0.36, -0.48, 0.8];
  for (let i = 0; i < 198 * 50; i++) {
    const t = i / 50, a = (route(t + 0.01) - route(t - 0.01)) / 0.02; k.motion(...axis.map((c) => c * a + rnd() * 0.8), t);
    if (i % 50 === 0) k.gps({ speed: Math.max(0, route(Math.max(0, t - lag)) + rnd() * 0.4), lat: 40, lon: 0, accuracy: 5, t });
    const e = k.step(t); if (t > 72) { err += (e - route(t)) ** 2; n++; }
  }
  const rms = Math.sqrt(err / n) * 3.6; console.log(`  real ${lag} s, medido ${k.delay} s, error medio ${rms.toFixed(1)} km/h`);
  check(k.delay != null && Math.abs(k.delay - lag) <= 0.25 && rms < 3, `retraso ${lag}`);
}
console.log('Commander simulado');
{
  const nap = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms = 6000) => { for (let i = 0; i < ms / 20 && !f(); i++) await nap(20); return f(); };
  // el otro extremo cifra con OpenSSL, para no comprobar mi cifrado contra sí mismo
  const { createHash } = await import('node:crypto');
  const makeStream = async (_k, iv, priv, peer) => {
    const pub = await crypto.subtle.importKey('raw', peer, { name: 'X25519' }, false, []), s = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: pub }, priv, 256)), h = createHash('sha256').update('s3xy_enh').digest();
    const c = createCipheriv('aes-256-ctr', s.map((x, i) => x ^ h[i]), iv); return { run: async (d) => new Uint8Array(c.update(d)) };
  };
  const fake = new FakeCommander({ makeStream }), warn = console.warn; console.warn = () => {};
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { bluetooth: { requestDevice: async () => fake } } });
  const c = new Commander('{prueba}'); c.open();
  check(await until(() => c.text.includes('rueda derecha')), 'no pide autorizar'); fake.known = true;
  check(await until(() => c.state === 'on'), 'no conecta tras autorizar');
  fake.send({ [FIELD.speed]: 50, [FIELD.pedal]: 40, [FIELD.gear]: 4 }); await nap(150);
  check(c.live() && Math.abs(c.speed * 3.6 - 50) < 0.1 && c.throttle === 0.4, 'velocidad o pedal mal leídos');
  check(fake.log.every((t) => t === 32 || t === 124), 'ha enviado algo que no es lectura');
  fake.gatt.disconnect(); await nap(50); check(!c.live(), 'sigue vivo sin conexión');
  check(await until(() => c.state === 'on' && fake.sessions === 2), 'no reconecta'); c.close(); await nap(50);
  check(!fake.gatt.connected && !c.live(), 'no cierra'); console.warn = warn;
  for (const u of [1, 0.1, 0.01, 1.609]) { const s = new CarSpeed(); for (let t = 0; t < 10; t++) { s.push(Math.round(80 / u), t); s.check((80 + (t % 3)) / 3.6, t + 0.9); } check(Math.abs(s.at(20) - 80) < 1, `escala ${u}`); }
  const d = new DriveModel(ENGINES[0]); d.start(); d.vT = 20; d.real = 0.2; const run = (s) => { for (let t = 0; t < s; t += 0.00267) d.step(0.00267); };
  run(6); d.real = 1; run(0.2); check(d.demand > 0.9, 'el pedal no llega al momento'); d.real = 0; run(0.2); check(d.demand < 0.1, 'soltar el pedal no se nota'); run(3); check(d.demand > 0.03 && d.demand < 0.5, 'control de crucero sin gas');
}
{ const { readFileSync } = await import('node:fs'), at = (f, r) => readFileSync(new URL(f, import.meta.url), 'utf8').match(r)?.[1];
  check(at('../sw.js', /'motor-(\d+)'/) === at('../js/app.js', /VERSION = (\d+)/), 'la versión de sw.js y la de app.js no coinciden'); }
console.log(bad ? `\n${bad} fallos` : '\nTodo correcto'); process.exit(bad ? 1 : 0);
