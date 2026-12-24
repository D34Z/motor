// Commander de mentira para probar la conexión sin coche. Implementa el otro extremo del protocolo.
import { SERVICE, Stream, msg, parse, sessionKey } from '../js/commander.js';

const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
class Char extends EventTarget {
  constructor(name, answer) { super(); this.name = name; this.answer = answer; this.reply = new Uint8Array(); }
  async getDescriptor() { return { readValue: async () => view(new TextEncoder().encode(this.name)) }; }
  async writeValueWithResponse(d) { this.reply = await this.answer(new Uint8Array(d)); }
  async readValue() { return view(this.reply); }
  async startNotifications() { this.on = true; }
}
export class FakeCommander extends EventTarget {
  constructor({ known = false, makeStream = async (key, iv) => new Stream(key, iv) } = {}) {
    super(); this.known = known; this.makeStream = makeStream; this.log = []; this.sessions = 0; this.name = 'ENH_TEST';
    const self = this; this.gatt = { connected: false, async connect() { if (self.off) throw new Error('fuera de alcance'); self.gatt.connected = true; self.sessions++; self.build(); return self.gatt; }, disconnect() { if (self.gatt.connected) { self.gatt.connected = false; self.dispatchEvent(new Event('gattserverdisconnected')); } },
      async getPrimaryService(u) { if (u !== SERVICE) throw new Error('servicio'); return { getCharacteristics: async () => [self.ses, self.cmd, self.push, new Char('proto-ver', async () => new Uint8Array())] }; } };
  }
  build() {
    this.ses = new Char('prov-session', (d) => this.hello(d)); this.cmd = new Char('enhapi\0', (d) => this.command(d)); this.push = new Char('push-enhapi'); this.subscribed = false;
  }
  async hello(d) {
    const p = parse(parse(d).get(11));
    if (!p.get(1)) {
      this.peer = parse(p.get(20)).get(1).slice(); const k = await crypto.subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']);
      this.pub = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)); const iv = crypto.getRandomValues(new Uint8Array(16)); iv.fill(255, 8); // obliga a llevar acarreo
      this.stream = await this.makeStream(await sessionKey(k.privateKey, this.peer), iv, k.privateKey, this.peer);
      return msg([2, 1], [11, msg([1, 1], [21, msg([1, 0], [2, this.pub], [3, iv], [4, 1])])]);
    }
    const got = await this.stream.run(parse(p.get(22)).get(2)), ok = got.every((x, i) => x === this.pub[i]);
    return msg([2, 1], [11, msg([1, 3], [23, msg([1, ok ? 0 : 6], [3, await this.stream.run(this.peer)])])]);
  }
  async command(d) {
    const m = parse(await this.stream.run(d)), type = m.get(1); this.log.push(type); let st = 0;
    if (type === 32) st = this.known ? 0 : 4; else if (type === 124) { this.fields = parse(m.get(135)).get(13); this.subscribed = true; } else st = 8;
    return this.stream.run(msg([1, type + 1], [type === 32 ? 44 : 136, msg([1, st])]));
  }
  send(o) { // { campo: valor }
    if (!this.gatt.connected || !this.subscribed) return; const b = msg([1, 16], [25, msg(...Object.entries(o).map(([f, v]) => [+f, Math.round(v)]))]);
    this.push.value = view(b); this.push.dispatchEvent(new Event('characteristicvaluechanged'));
  }
}
