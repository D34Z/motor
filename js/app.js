import { ENGINES, LAYOUTS, BOX_NAMES, buildCustom, tyreRadius } from './engines.js';
import { SpeedTracker } from './speed.js';
import { Dash } from './dash.js';
import { Commander } from './commander.js';

const $ = (id) => document.getElementById(id);
const now = () => performance.now() / 1000;

/* ---------- datos guardados ---------- */
const DEFAULTS = { engine: 'supra', mode: 'gps', style: 'normal', manual: false, gearbox: 'real', scale: 1, sens: 1, imu: true, lag: false, pops: 1, cabin: 0.4, road: 0.7, coast: 1, volume: 0.8, audio: 'ambient', night: false, view: 'face' };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };
const set = { ...DEFAULTS, ...read('motor.ajustes', {}) };
let mine = read('motor.coches', []);
const save = () => write('motor.ajustes', set);
const cars = () => [...mine.map(buildCustom), ...ENGINES];
let engine = cars().find((e) => e.id === set.engine) || ENGINES[0];

/* ---------- audio ---------- */
// Sin etiquetas <audio> ni sesión multimedia: es lo que haría que el móvil parase Spotify.
let ctx = null, node = null, wanted = false, starting = false;
const send = (m) => node && node.port.postMessage(m);
const audioSettings = () => { const { mode, style, manual, gearbox, scale, sens, pops, cabin, road, coast, volume } = set; return { mode: mode === 'demo' ? 'demo' : 'gps', style, manual, gearbox, scale: mode === 'demo' ? 1 : scale, sens, pops, cabin, road, coast, volume }; };

async function openAudio() {
  if ('audioSession' in navigator) { try { navigator.audioSession.type = set.audio; } catch { /* no admitido */ } }
  const c = new AudioContext({ latencyHint: 'balanced' });
  const resumed = c.resume(); // dentro del toque del usuario
  await c.audioWorklet.addModule('audio/engine-worklet.js');
  await resumed;
  ctx = c;
  node = new AudioWorkletNode(c, 'engine', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { engine, settings: audioSettings() } });
  node.port.onmessage = (e) => { state = e.data; };
  node.onprocessorerror = () => { say('El motor de sonido ha fallado. Pulsa Arrancar otra vez.'); closeAudio(); };
  node.connect(c.destination);
}
function closeAudio() { if (ctx) ctx.close(); ctx = node = null; state = IDLE; wanted = false; label(); }

async function toggle() {
  if (starting) return;
  if (wanted) {
    wanted = false; send({ type: 'stop' }); stopSensors(); com.close(); releaseLock(); label();
    setTimeout(() => { if (!wanted && ctx) ctx.suspend(); }, 2500);
    return;
  }
  starting = true; wanted = true; label(); dash.greet(); startSensors();
  try {
    if (!ctx) await openAudio(); else await ctx.resume();
    send({ type: 'start' }); lock();
  } catch (e) { console.error(e); closeAudio(); stopSensors(); say('Este navegador no puede generar el sonido. Usa Safari o Chrome actualizados.'); }
  starting = false;
}
const label = () => { $('start').textContent = wanted ? 'Parar' : 'Arrancar'; };

/* ---------- pantalla encendida y vuelta a primer plano ---------- */
let wake = null;
async function lock() { try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; } }
function releaseLock() { wake?.release?.(); wake = null; }
document.addEventListener('visibilitychange', () => {
  if (!wanted) return;
  // en segundo plano el móvil corta el GPS: mejor callar que quedarse clavado a una velocidad
  send({ type: 'mute', on: document.hidden });
  if (!document.hidden) { ctx?.resume(); lock(); stopSensors(); startSensors(); }
});

/* ---------- velocidad ---------- */
const phoneId = () => { let id = read('motor.movil', null); if (!id) { id = `{${crypto.randomUUID()}}`; write('motor.movil', id); } return id; };
const com = new Commander(isSecureContext ? phoneId() : '');
let tracker = new SpeedTracker(), watch = null, gpsError = '', clockOffset = null;
const onMotion = (e) => { const a = e.acceleration; if (a && a.x != null) tracker.motion(a.x, a.y, a.z, now()); };

function startSensors() {
  if (set.mode === 'demo') return;
  if (set.mode === 'commander' && Commander.supported && (com.device || navigator.userActivation?.isActive !== false)) com.open(); // el GPS queda de reserva
  tracker = new SpeedTracker(); tracker.useImu = set.imu; tracker.fixLag = set.lag; gpsError = '';
  if (!('geolocation' in navigator)) gpsError = 'Este navegador no da la posición.';
  else watch = navigator.geolocation.watchPosition((p) => {
    gpsError = '';
    // la hora del dato es más fiable que la de llegada, pasada a nuestro reloj
    const raw = p.timestamp / 1000, off = now() - raw;
    clockOffset = clockOffset == null || Math.abs(off - clockOffset) > 5 ? off : Math.min(off, clockOffset + 0.01);
    if (p.coords.speed != null && p.coords.accuracy < 30) com.car.check(p.coords.speed, com.now());
    tracker.gps({ speed: p.coords.speed, lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, t: raw + clockOffset });
  }, (e) => { gpsError = e.code === 1 ? 'Sin permiso de ubicación. Actívalo para esta web en los ajustes del navegador.' : 'Buscando satélites. Pon el móvil con vista al cielo.'; },
  { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  if (set.imu) {
    const D = window.DeviceMotionEvent;
    if (D?.requestPermission) D.requestPermission().then((r) => { if (r === 'granted' && wanted) addEventListener('devicemotion', onMotion); }).catch(() => {});
    else if (D) addEventListener('devicemotion', onMotion);
  }
}
function stopSensors() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; removeEventListener('devicemotion', onMotion); }

setInterval(() => {
  if (!wanted || set.mode === 'demo') return;
  const t = now(); let v = tracker.step(t);
  if (set.mode === 'commander' && com.live()) return send({ type: 'speed', v: com.speed, pedal: com.throttle });
  let a = tracker.a; if (tracker.age(t) > 25) v = a = 0; // sin GPS mucho tiempo: vuelve al ralentí
  send({ type: 'speed', v, a });
}, 40);

/* ---------- cuadro ---------- */
const IDLE = { rpm: 0, gear: 0, v: 0, load: 0, cut: false, running: false, spool: 0 };
let state = IDLE, shown = 0;
const dash = new Dash($('dial'));
const fields = {}; document.querySelectorAll('[data-f]').forEach((n) => { fields[n.dataset.f] = n; });
const put = (k, v) => { if (fields[k].textContent !== v) fields[k].textContent = v; };

const boxKind = () => (set.gearbox === 'real' ? engine.box : set.gearbox);
function paintFace() {
  dash.setEngine(engine, set.view !== 'engine');
  document.documentElement.style.setProperty('--dim', set.night ? 0.5 : 1);
  $('engineBtn').setAttribute('aria-label', `Cambiar motor. Ahora: ${engine.name}`);
  const box = BOX_NAMES[boxKind()];
  put('name', engine.name); put('spec', `${engine.spec}. ${box[0].toUpperCase() + box.slice(1)} de ${engine.gears.length} marchas`);
}

const say = (t) => { put('status', t); if ($('live').textContent !== t) $('live').textContent = t; };
const seconds = (x) => `${x.toFixed(1).replace('.', ',')} s`;
function statusText() {
  if (!wanted) return null;
  if (set.mode === 'demo') return 'Modo de prueba';
  if (set.mode === 'commander') {
    if (com.live()) return com.throttle == null ? 'Commander' : 'Commander, con pedal';
    if (!Commander.supported) return 'Este navegador no admite el Commander, usando GPS';
    if (com.state === 'wait') return com.text;
    if (com.state === 'on') return 'Commander conectado, esperando datos';
  }
  if (gpsError) return gpsError;
  const age = tracker.age(now());
  if (age === Infinity) return 'Esperando la primera posición';
  if (age > 4) return 'Sin señal GPS';
  if (tracker.delay != null) return `Retraso corregido, ${seconds(tracker.delay)}`;
  if (set.lag) return 'GPS, midiendo el retraso';
  return tracker.fused ? 'GPS y acelerómetro' : 'GPS';
}

function frame() {
  requestAnimationFrame(frame);
  const s = state;
  shown += (s.rpm - shown) * 0.45;
  dash.draw(s, shown, set.mode !== 'demo' ? set.scale : 1);
  $('dash').classList.toggle('real', !!dash.face);
  $('dash').classList.toggle('full', !!dash.face && !dash.face.engine);
  $('dash').classList.toggle('cutting', !!s.cut);
  $('dash').classList.toggle('peak', s.running && s.rpm > engine.redline * 0.9);
  put('gear', s.gear > 0 ? String(s.gear) : 'N'); fields.gear.classList.toggle('two', s.gear > 9);
  put('rpm', String(Math.round(shown / 50) * 50)); put('speed', String(Math.round(s.v * 3.6)));
  const t = statusText(); if (t != null) say(t);
}

/* ---------- mandos ---------- */
$('start').onclick = toggle;
function hold(el, msg) {
  const on = (v) => { el.classList.toggle('on', v); send({ type: 'pedals', ...msg(v ? 1 : 0) }); };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); on(true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) el.addEventListener(n, () => on(false));
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); on(true); } });
  el.addEventListener('keyup', () => on(false)); el.addEventListener('contextmenu', (e) => e.preventDefault());
}
hold($('rev'), (v) => ({ rev: v })); hold($('gas'), (v) => ({ pedal: v })); hold($('brake'), (v) => ({ brake: v * 0.8 }));
$('up').onclick = () => send({ type: 'shift', dir: 1 }); $('down').onclick = () => send({ type: 'shift', dir: -1 });
$('volume').value = set.volume;
$('volume').oninput = (e) => { set.volume = +e.target.value; send({ type: 'settings', settings: { volume: set.volume } }); save(); };

const keys = { ArrowUp: { pedal: 1 }, ArrowDown: { brake: 0.8 } };
addEventListener('keydown', (e) => { if (e.repeat || document.querySelector('dialog[open]') || e.target.matches('input')) return; if (keys[e.key]) { e.preventDefault(); send({ type: 'pedals', ...keys[e.key] }); } if (e.key === 'ArrowRight') $('up').click(); if (e.key === 'ArrowLeft') $('down').click(); });
addEventListener('keyup', (e) => { const k = keys[e.key]; if (k) send({ type: 'pedals', [Object.keys(k)[0]]: 0 }); });

function layoutControls() {
  $('pedals').hidden = set.mode !== 'demo'; $('rev').hidden = set.mode === 'demo'; $('paddles').hidden = !set.manual;
}
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d && e.offsetX < 0) d.close(); }));

/* ---------- garaje ---------- */
function choose(e) {
  engine = e; set.engine = e.id; save(); paintFace(); send({ type: 'engine', engine });
}
function drawList() {
  const box = $('list'); box.textContent = ''; let group = '';
  for (const e of cars()) {
    if (e.group !== group) { group = e.group; const h = document.createElement('h3'); h.textContent = group; box.append(h); }
    const b = document.createElement('button'); b.className = 'car'; b.setAttribute('aria-pressed', e.id === engine.id);
    const d = document.createElement('div'), n = document.createElement('b'), s = document.createElement('span'), g = document.createElement('span');
    n.textContent = e.name; s.textContent = e.spec; g.textContent = `${e.gears.length} marchas`; d.append(n, s); b.append(d, g);
    b.onclick = () => { choose(e); $('garage').close(); };
    if (e.custom) { const r = document.createElement('div'), m = document.createElement('button'); r.className = 'row'; m.textContent = 'Editar'; m.onclick = () => edit(e.form); r.append(b, m); box.append(r); } else box.append(b);
  }
}
$('engineBtn').onclick = () => { drawList(); $('garage').showModal(); $('list').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); };

/* ---------- ajustes ---------- */
const sf = $('sForm');
const FORMAT = { scale: (v) => `×${v.toFixed(1).replace('.', ',')}`, default: (v) => `${Math.round(v * 100)} %` };
function fillSettings() {
  for (const el of sf.elements) {
    if (!el.name) continue;
    if (el.type === 'radio') el.checked = set[el.name] === el.value; else if (el.type === 'checkbox') el.checked = set[el.name]; else el.value = set[el.name];
    if (el.type === 'range') el.parentElement.querySelector('output').textContent = (FORMAT[el.name] || FORMAT.default)(+el.value);
  }
  $('imuState').textContent = !wanted || set.mode === 'demo' ? 'Aprende solo hacia dónde apunta el móvil tras unas cuantas aceleraciones y frenadas. Déjalo fijo en un soporte.'
    : tracker.fused ? 'Funcionando.' : tracker.imu.length ? 'Aprendiendo la posición del móvil. Necesita unas cuantas aceleraciones y frenadas.' : 'No llegan datos del acelerómetro.';
  $('boxState').textContent = set.gearbox === 'real' ? `Ahora, ${engine.name}: ${BOX_NAMES[engine.box]} de ${engine.gears.length} marchas.` : `Conserva las ${engine.gears.length} marchas del ${engine.name}, pero cambia como la caja elegida.`;
  $('lagState').textContent = lagText(); comState();
}
function comState() {
  $('comBox').hidden = set.mode !== 'commander'; $('comBtn').hidden = !Commander.supported;
  $('comState').textContent = Commander.supported ? com.live() ? `Funcionando. ${Math.round(com.speed * 3.6)} km/h, pedal ${com.throttle == null ? 'sin datos' : `${Math.round(com.throttle * 100)} %`}.` : com.text : 'Este navegador no puede. Hace falta Chrome en Android.';
  $('comBtn').textContent = com.want ? 'Desconectar' : 'Conectar Commander';
}
$('comBtn').onclick = () => { if (com.want) com.close(); else com.open(); comState(); };
setInterval(() => { if ($('settings').open) comState(); }, 300);
function lagText() {
  if (!set.lag) return 'Para cuando el motor suena por detrás del coche. Necesita el acelerómetro y el móvil fijo en un soporte. En la pantalla del Tesla no hace falta.';
  if (!wanted || set.mode === 'demo') return 'Se medirá al conducir, con unas cuantas aceleraciones y frenadas.';
  if (tracker.delay != null) return `Funcionando. Tu GPS llega ${seconds(tracker.delay)} tarde.`;
  return tracker.imu.length ? 'Midiendo el retraso. Necesita unas cuantas aceleraciones y frenadas.' : 'No llegan datos del acelerómetro, así que no se puede corregir.';
}
$('mixSet').hidden = !('audioSession' in navigator);
$('open').onclick = () => { fillSettings(); $('settings').showModal(); };
sf.onsubmit = (e) => e.preventDefault();
sf.oninput = (e) => {
  const el = e.target, was = set[el.name];
  set[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
  if (el.name === 'lag' && set.lag) set.imu = true; // uno necesita al otro
  if (el.name === 'imu' && !set.imu) set.lag = false;
  save(); layoutControls(); fillSettings();
  send({ type: 'settings', settings: audioSettings() });
  if (el.name === 'night' || el.name === 'view' || el.name === 'gearbox') paintFace();
  if (el.name === 'mode' && set.mode !== 'commander') com.close();
  if ((el.name === 'mode' || el.name === 'imu' || el.name === 'lag') && wanted) {
    stopSensors(); startSensors();
  }
  if (el.name === 'audio' && was !== set.audio && ctx) { stopSensors(); releaseLock(); closeAudio(); toggle(); }
};

/* ---------- editor de coches ---------- */
const ef = $('eForm'); let editing = null;
for (const [k, l] of Object.entries(LAYOUTS)) ef.layout.add(new Option(l.name, k));
const num = (t) => parseFloat(String(t).replace(',', '.'));
const PAINTS = ['#ffd21f', '#7ee0c0', '#ff8a2b', '#6fc7ff', '#c8f03c', '#ff7468', '#d9dde3'];
function edit(f) {
  editing = f || null;
  const v = f || { name: '', layout: 'i4', induction: 'turbo', diesel: false, idle: 850, redline: 6500, torque: 250, mass: 1350, gears: [3.78, 2.06, 1.36, 0.97, 0.77], final: 3.9, tyre: '205/55 R16', box: 'manual', muffler: 0.25 };
  for (const k of ['name', 'layout', 'induction', 'idle', 'redline', 'torque', 'mass', 'tyre', 'box']) ef.elements[k].value = v[k];
  ef.elements.gears.value = v.gears.map((g) => String(g).replace('.', ',')).join('  '); ef.elements.final.value = String(v.final).replace('.', ',');
  ef.elements.diesel.checked = v.diesel; ef.elements.muffler.value = String(v.muffler);
  $('eErr').textContent = ''; $('delCar').hidden = !f; $('garage').close(); $('editor').showModal();
}
$('newCar').onclick = () => edit(null);
ef.onsubmit = (e) => {
  e.preventDefault(); const q = ef.elements, fail = (m) => { $('eErr').textContent = m; };
  // admite coma o punto decimal y cualquier separador entre marchas
  const gears = (q.gears.value.match(/\d+(?:[.,]\d+)?/g) || []).map(num).filter((x) => x > 0);
  const f = { id: editing?.id || 'mio-' + Date.now(), name: q.name.value.trim(), layout: q.layout.value, induction: q.induction.value, diesel: q.diesel.checked,
    idle: num(q.idle.value), redline: num(q.redline.value), torque: num(q.torque.value), mass: num(q.mass.value), gears, final: num(q.final.value), tyre: q.tyre.value.trim(), wheel: tyreRadius(q.tyre.value),
    box: q.box.value, muffler: num(q.muffler.value), pops: num(q.muffler.value) < 0.1 ? 0.7 : num(q.muffler.value) < 0.3 ? 0.35 : 0.05, paint: editing?.paint || PAINTS[mine.length % PAINTS.length] };
  if (!f.name) return fail('Ponle un nombre al coche.');
  if (gears.length < 1 || gears.length > 10) return fail('Escribe entre 1 y 10 relaciones de cambio, separadas por espacios.');
  if (gears.some((g, i) => i && g >= gears[i - 1])) return fail('Cada marcha debe tener una relación menor que la anterior.');
  if (!(f.redline >= 1500 && f.redline <= 20000)) return fail('El corte debe estar entre 1500 y 20000 rpm.');
  if (!(f.idle >= 400 && f.idle < f.redline * 0.5)) return fail('El ralentí debe ser de al menos 400 rpm y menos de la mitad del corte.');
  if (!(f.final > 0.5 && f.final < 15)) return fail('El grupo final debe estar entre 0,5 y 15.');
  if (!(f.torque >= 30 && f.torque <= 4000)) return fail('El par debe estar entre 30 y 4000 Nm.');
  if (!(f.mass >= 100 && f.mass <= 40000)) return fail('El peso debe estar entre 100 y 40000 kg.');
  if (!f.wheel) return fail('Escribe el neumático como aparece en el flanco, por ejemplo 205/55 R16.');
  mine = editing ? mine.map((m) => (m.id === f.id ? f : m)) : [f, ...mine]; write('motor.coches', mine);
  choose(buildCustom(f)); $('editor').close();
};
$('delCar').onclick = () => {
  if (!confirm(`¿Borrar ${editing.name}?`)) return;
  mine = mine.filter((m) => m.id !== editing.id); write('motor.coches', mine);
  if (engine.id === editing.id) choose(ENGINES[0]); $('editor').close();
};

/* ---------- inicio ---------- */
paintFace(); layoutControls(); label(); say('Elige motor y ajustes antes de ponerte en marcha'); requestAnimationFrame(frame);
const VERSION = 21; // la misma que en sw.js
$('version').textContent = `Versión ${VERSION}, ${ENGINES.length} motores.`;
const sw = isSecureContext ? navigator.serviceWorker : null;
if (sw) {
  const had = !!sw.controller; let fresh = false;
  // al llegar una versión nueva se recarga sola, pero nunca con el motor en marcha ni con un menú abierto
  const reload = () => { if (fresh && !wanted && !starting && !document.querySelector('dialog[open]')) { fresh = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { fresh = had; reload(); }); setInterval(reload, 3000);
  sw.register('sw.js', { updateViaCache: 'none' }).then((r) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
}
$('update').onclick = async () => {
  const say = (t) => { $('version').textContent = t; };
  $('update').disabled = true; say('Buscando la última versión.');
  try {
    const last = +(await (await fetch(`sw.js?nueva=${Date.now()}`, { cache: 'no-store' })).text()).match(/'motor-(\d+)'/)[1];
    if (last === VERSION) say(`Ya tienes la última, la ${VERSION}, con ${ENGINES.length} motores.`);
    else if (wanted) say(`Hay una versión nueva, la ${last}. Para el motor y vuelve a pulsar.`);
    else {
      say(`Instalando la versión ${last}.`);
      const r = sw && await sw.getRegistration();
      if (r) {
        await r.update(); const w = r.installing;
        if (w) await new Promise((ok, no) => { w.onstatechange = () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(); }; });
      } else await Promise.all(['./', 'css/style.css', 'js/app.js', 'js/engines.js', 'js/speed.js', 'js/dash.js', 'js/faces.js', 'js/clusters.js', 'js/engine-view.js', 'js/commander.js', 'audio/engine-worklet.js'].map((f) => fetch(f, { cache: 'reload' })));
      location.reload();
    }
  } catch { say('No se ha podido actualizar. Comprueba la conexión e inténtalo otra vez.'); }
  $('update').disabled = false;
};
