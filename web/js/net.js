// Rede. Topologia em estrela: o celular de quem cria a sala é o "host" e decide tudo
// (vida, abates, fim de jogo). Os outros mandam só "acertei X com a arma Y".
//
// Transportes:
//  - 'peer'  : WebRTC via PeerJS (precisa de internet/4G só para o aperto de mão; depois o tráfego
//              vai direto entre celulares ou por um servidor TURN quando a operadora bloqueia).
//  - 'local' : BroadcastChannel, para testes com várias abas no mesmo navegador (?net=local).
//
// Versão APK futura: adicionar transporte 'nearby' (Bluetooth/Wi-Fi Direct, sem internet).

const PREFIX = 'killgunx-v1-';
const qs = new URLSearchParams(location.search);

export class Net {
  constructor() {
    this.isHost = false; this.myId = null; this.conns = new Map();
    this.onMsg = () => {}; this.onPeerLeave = () => {}; this.onDown = () => {};
    this.kind = qs.get('net') === 'local' ? 'local' : 'peer';
  }

  peerOpts() {
    const o = { debug: 1 };
    if (qs.get('peerhost')) Object.assign(o, { host: qs.get('peerhost'), port: +qs.get('peerport') || 9000, path: '/', secure: false });
    return o;
  }

  async host(code) {
    this.isHost = true;
    if (this.kind === 'local') return this._local(code, 'host');
    return new Promise((res, rej) => {
      const p = this.peer = new Peer(PREFIX + code, this.peerOpts());
      p.on('open', () => { this.myId = 'host'; res(); });
      p.on('error', e => (this.myId ? this.onDown(e.type) : rej(e)));
      p.on('connection', c => {
        c.on('open', () => this.conns.set(c.peer, c));
        c.on('data', m => this.onMsg(m, c.peer));
        c.on('close', () => { this.conns.delete(c.peer); this.onPeerLeave(c.peer); });
      });
      p.on('disconnected', () => p.reconnect());
    });
  }

  async join(code) {
    if (this.kind === 'local') return this._local(code, 'c' + Math.random().toString(36).slice(2, 8));
    return new Promise((res, rej) => {
      const p = this.peer = new Peer(this.peerOpts());
      const to = setTimeout(() => rej({ type: 'timeout' }), 15000);
      p.on('open', id => {
        this.myId = id;
        const c = this.hostConn = p.connect(PREFIX + code, { reliable: true });
        c.on('open', () => { clearTimeout(to); res(); });
        c.on('data', m => this.onMsg(m, 'host'));
        c.on('close', () => this.onDown('host-left'));
      });
      p.on('error', e => { clearTimeout(to); this.hostConn?.open ? this.onDown(e.type) : rej(e); });
    });
  }

  _local(code, id) {
    this.myId = id;
    this.bc = new BroadcastChannel(PREFIX + code);
    this.bc.onmessage = ({ data }) => {
      if (data.to !== this.myId && data.to !== '*') return;
      if (this.isHost && data.from === 'host') return;
      this.onMsg(data.m, data.from);
    };
    return Promise.resolve();
  }

  // cliente → host (o host manda para si mesmo direto)
  send(m) {
    if (this.isHost) return this.onMsg(m, 'host');
    if (this.kind === 'local') return this.bc.postMessage({ from: this.myId, to: 'host', m });
    this.hostConn?.open && this.hostConn.send(m);
  }
  // host → todos (incluindo ele mesmo)
  broadcast(m) {
    this.onMsg(m, 'host');
    if (this.kind === 'local') return this.bc.postMessage({ from: 'host', to: '*', m });
    for (const c of this.conns.values()) c.open && c.send(m);
  }
  close() { try { this.peer?.destroy(); this.bc?.close(); } catch {} }
}

export function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 4 }, () => A[Math.random() * A.length | 0]).join('');
}
