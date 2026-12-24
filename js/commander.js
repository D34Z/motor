// Lee velocidad y pedal del S3XY Commander por Bluetooth. Solo lectura: aquí no hay ninguna orden para el coche.
// Protocolo documentado por la comunidad en github.com/niklaswa/S3XYCommander (licencia MIT); no es oficial de Enhance.

export const SERVICE = '5857a678-87c6-11eb-8dcd-0242ac130003';
const POP = 's3xy_enh'; // valor fijo del saludo; el permiso de verdad se da desde el volante
export const FIELD = { current: 29, speed: 61, pedal: 62, brake: 65, gear: 66 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const limit = (p, ms, what) => { let id; return Promise.race([p, new Promise((_, no) => { id = setTimeout(() => no(new Error(what)), ms); })]).finally(() => clearTimeout(id)); };
const bytes = (v) => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);

/* ---------- protobuf, lo justo ---------- */
const varint = (n) => { const o = []; while (n > 127) { o.push(n % 128 + 128); n = Math.floor(n / 128); } o.push(n); return o; };
export const msg = (...fields) => Uint8Array.from(fields.flatMap(([f, v]) => (typeof v === 'number' ? [...varint(f * 8), ...varint(v)] : [...varint(f * 8 + 2), ...varint(v.length), ...v])));
export function parse(b) { // campo -> número o bytes
  const out = new Map(); let i = 0;
  const num = () => { let r = 0, m = 1; for (;;) { if (i >= b.length) throw new Error('mensaje cortado'); const c = b[i++]; r += (c & 127) * m; if (c < 128) return r; m *= 128; } };
  while (i < b.length) {
    const k = num(), f = Math.floor(k / 8), w = k % 8;
    if (w === 0) out.set(f, num());
    else if (w === 1) i += 8; else if (w === 5) i += 4;
    else if (w === 2) { const n = num(); if (i + n > b.length) throw new Error('mensaje cortado'); out.set(f, b.subarray(i, i + n)); i += n; } else throw new Error('mensaje no válido');
  }
  return out;
}
const sub = (m, f) => { const v = m.get(f); return parse(v instanceof Uint8Array ? v : new Uint8Array()); };

/* ---------- cifrado: X25519 y AES-CTR continuo entre mensajes ---------- */
export class Stream {
  constructor(key, iv) { this.key = key; this.iv = iv; this.pos = 0; }
  async run(data) {
    const skip = this.pos % 16, c = this.iv.slice(); let add = Math.floor(this.pos / 16);
    for (let i = 15; i >= 0 && add; i--) { add += c[i]; c[i] = add % 256; add = Math.floor(add / 256); }
    this.pos += data.length; const buf = new Uint8Array(skip + data.length); buf.set(data, skip); // reservado antes de esperar
    return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CTR', counter: c, length: 128 }, this.key, buf)).slice(skip);
  }
}
export async function sessionKey(priv, pub) {
  const peer = await crypto.subtle.importKey('raw', pub, { name: 'X25519' }, false, []);
  const s = new Uint8Array(await crypto.subtle.deriveBits({ name: 'X25519', public: peer }, priv, 256));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(POP)));
  return crypto.subtle.importKey('raw', s.map((x, i) => x ^ h[i]), 'AES-CTR', false, ['encrypt']);
}

/* ---------- velocidad: llega en km/h enteros y solo cuando cambia ---------- */
export class CarSpeed {
  constructor() { this.raw = null; this.from = 0; this.to = 0; this.t0 = 0; this.dur = 0.1; this.unit = 1; this.votes = [0, 0]; }
  at(t) { return this.from + (this.to - this.from) * Math.min(1, Math.max(0, (t - this.t0) / this.dur)); }
  push(raw, t) {
    if (raw * this.unit > 320) this.unit = raw > 3200 ? 0.01 : 0.1;
    const now = this.raw == null ? raw * this.unit : this.at(t); // une los escalones con rectas
    this.dur = Math.min(0.6, Math.max(0.1, t - this.t0)); this.from = now; this.to = raw * this.unit; this.t0 = t; this.raw = raw;
  }
  /** La escala no está documentada: se comprueba con el GPS a velocidad estable. */
  check(gps, t) {
    if (this.raw == null || gps * 3.6 < 25 || t - this.t0 < 0.3 && Math.abs(this.to - this.from) > 1.5) return;
    const r = gps * 3.6 / this.raw, u = [1, 0.1, 0.01, 1.609].find((x) => Math.abs(r / x - 1) < 0.12); if (!u) return;
    this.votes = this.votes[0] === u ? [u, this.votes[1] + 1] : [u, 1];
    if (this.votes[1] >= 4 && u !== this.unit) { this.unit = u; this.from = this.to = this.raw * u; }
  }
}

/* ---------- conexión ---------- */
export class Commander {
  constructor(id) { this.id = id; this.want = false; this.text = 'Sin conectar.'; this.state = 'off'; this.clear(); }
  static get supported() { return typeof navigator !== 'undefined' && !!navigator.bluetooth; }
  clear() { this.car = new CarSpeed(); this.pedal = null; this.peak = 0; this.gear = 0; this.last = -1e9; }
  now() { return performance.now() / 1000; }
  say(state, text) { this.state = state; this.text = text; }
  /** ¿Hay datos en los que confiar? Parado puede no llegar nada, porque solo se envían cambios. */
  live(t = this.now()) { return this.state === 'on' && this.car.raw != null && (t - this.last < 4 || this.car.to < 3); }
  get speed() { return this.car.at(this.now()) / 3.6; }
  get throttle() { return this.pedal == null ? null : Math.min(1, this.pedal / (this.peak > 255 ? 1000 : this.peak > 100 ? 250 : 100)); }

  /** Llamar dentro de un toque del usuario: la primera vez abre la lista de dispositivos. */
  async open() {
    if (this.want) return; this.want = true;
    try {
      if (!this.device) {
        this.say('wait', 'Elige tu Commander en la lista. Si no sale, cierra la app S3XY.');
        this.device = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }, { namePrefix: 'ENH' }], optionalServices: [SERVICE] });
        this.device.addEventListener('gattserverdisconnected', () => { this.drop?.(new Error('desconectado')); });
      }
    } catch (e) { this.want = false; this.say('off', e.name === 'NotFoundError' ? 'No has elegido ningún Commander.' : 'El navegador no deja usar el Bluetooth. Revisa que esté encendido y con permiso.'); return; }
    if (!this.busy) { this.busy = true; await this.loop(); this.busy = false; }
  }
  close() { this.want = false; this.drop?.(new Error('cerrado')); try { this.device?.gatt.disconnect(); } catch { /* ya estaba */ } this.clear(); this.say('off', 'Sin conectar.'); }

  async loop() {
    while (this.want) {
      const lost = new Promise((_, no) => { this.drop = no; }); lost.catch(() => {});
      try { await Promise.race([this.session(), lost]); await lost; } catch (e) {
        if (!this.want) break;
        console.warn('Commander:', e); this.clear();
        try { this.device.gatt.disconnect(); } catch { /* ya estaba */ }
        if (e.fatal) { this.want = false; this.say('off', e.message); break; }
        this.say('wait', 'Commander sin conexión, reintentando.'); await wait(2500);
      }
    }
  }
  async ask(ch, data) { // escribe y lee la respuesta en el mismo sitio
    await limit(ch.writeValueWithResponse(data), 8000, 'no responde al escribir');
    return bytes(await limit(ch.readValue(), 8000, 'no responde al leer'));
  }
  async command(ch, data) { const r = parse(await this.cipher.run(await this.ask(ch, await this.cipher.run(data)))); for (const v of r.values()) if (v instanceof Uint8Array) return parse(v).get(1) || 0; return 0; }

  async session() {
    const fatal = (t) => Object.assign(new Error(t), { fatal: true });
    this.say('wait', 'Conectando con el Commander.');
    const gatt = await limit(this.device.gatt.connect(), 15000, 'no conecta'), end = {};
    const service = await limit(gatt.getPrimaryService(SERVICE), 10000, 'sin servicio');
    for (const ch of await limit(service.getCharacteristics(), 10000, 'sin características')) { // el nombre de cada una va en su descriptor
      try { const d = await ch.getDescriptor(0x2901); end[new TextDecoder().decode(await limit(d.readValue(), 5000, 'sin nombre')).replace(/\0/g, '').trim()] = ch; } catch { /* sin nombre */ }
    }
    const ses = end['prov-session'], cmd = end.enhapi, push = end['push-enhapi'];
    if (!ses || !cmd || !push) throw fatal('Este Commander tiene una versión que la app no entiende.');
    push.addEventListener('characteristicvaluechanged', (e) => { try { this.read(bytes(e.target.value)); } catch (x) { console.warn('Commander, dato ignorado:', x); } });
    await limit(push.startNotifications(), 8000, 'sin avisos');

    // saludo cifrado
    let pair; try { pair = await crypto.subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']); } catch { throw fatal('Actualiza Chrome para poder usar el Commander.'); }
    const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const r0 = sub(sub(parse(await this.ask(ses, msg([2, 1], [11, msg([1, 0], [20, msg([1, mine], [2, 1])])]))), 11), 21);
    const pub = r0.get(2), rnd = r0.get(3); if (r0.get(1) || pub?.length !== 32 || rnd?.length !== 16) throw new Error('saludo rechazado');
    this.cipher = new Stream(await sessionKey(pair.privateKey, pub), rnd.slice());
    const r1 = sub(sub(parse(await this.ask(ses, msg([2, 1], [11, msg([1, 2], [22, msg([2, await this.cipher.run(pub)], [3, 1])])]))), 11), 23);
    const proof = r1.get(3); if (r1.get(1) || !proof || (await this.cipher.run(proof)).some((x, i) => x !== mine[i])) throw new Error('saludo no verificado');

    // identificación: un móvil nuevo se autoriza desde el volante
    const hello = msg([1, 32], [43, msg([1, new TextEncoder().encode(this.id)])]);
    for (let n = 0; await this.command(cmd, hello); n++) {
      if (n >= 45) throw fatal('No se ha autorizado este móvil. Vuelve a conectar y pulsa dos veces la rueda derecha del volante.');
      this.say('wait', 'Con el coche parado, pulsa dos veces la rueda derecha del volante para autorizar este móvil.'); await wait(1500);
    }
    // solo lo que hace falta; la corriente cambia siempre y sirve para saber que sigue vivo
    if (await this.command(cmd, msg([1, 124], [135, msg([13, Uint8Array.from(Object.values(FIELD))])])) && await this.command(cmd, msg([1, 124], [135, msg([1, 1])]))) throw new Error('no envía datos');
    this.say('on', 'Conectado.');
  }
  read(b) {
    const m = parse(b); if (m.get(1) !== 16) return;
    const v = sub(m, 25), t = this.now(); this.last = t;
    if (v.has(FIELD.speed)) this.car.push(v.get(FIELD.speed), t);
    if (v.has(FIELD.pedal)) { this.pedal = v.get(FIELD.pedal); this.peak = Math.max(this.peak, this.pedal); }
    if (v.has(FIELD.gear)) { this.gear = v.get(FIELD.gear); if (this.gear === 1 && this.car.raw == null) this.car.push(0, t); }
  }
}
