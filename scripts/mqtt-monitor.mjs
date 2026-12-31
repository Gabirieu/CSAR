// Monitor MQTT 3.1.1 em tempo real para o Iniciador FGD v4 (zero dependências — usa WebSocket nativo do Node 22+).
// Acompanha salas públicas anunciadas no tópico csar-fps-2026/public-rooms/+ (mesmos brokers de js/multiplayer.js).
// Desenvolvido por FGDeveloper's.

const BROKERS = [
  { nome: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
  { nome: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
];

const TOPIC_FILTER = 'csar-fps-2026/public-rooms/+';
const EXPIRA_MS = 35_000;

function encStr(str) {
  const buf = Buffer.from(str, 'utf8');
  return Buffer.concat([Buffer.from([(buf.length >> 8) & 0xff, buf.length & 0xff]), buf]);
}

function encRemLen(len) {
  const out = [];
  let x = len;
  do {
    let b = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) b |= 128;
    out.push(b);
  } while (x > 0);
  return Buffer.from(out);
}

function pktConnect(clientId) {
  const varHdr = Buffer.from([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x2d]); // MQTT 3.1.1, clean, keepalive 45s
  const payload = encStr(clientId);
  const body = Buffer.concat([varHdr, payload]);
  return Buffer.concat([Buffer.from([0x10]), encRemLen(body.length), body]);
}

function pktSubscribe(packetId, topic) {
  const varHdr = Buffer.from([(packetId >> 8) & 0xff, packetId & 0xff]);
  const payload = Buffer.concat([encStr(topic), Buffer.from([0x00])]);
  const body = Buffer.concat([varHdr, payload]);
  return Buffer.concat([Buffer.from([0x82]), encRemLen(body.length), body]);
}

const PKT_PINGREQ = Buffer.from([0xc0, 0x00]);

export class MonitorSalas {
  constructor(onChange) {
    this.onChange = onChange;
    this.status = 'conectando'; // conectando | online | offline
    this.broker = '-';
    this.brokerIdx = 0;
    this.ws = null;
    this.salas = new Map();
    this.pingTimer = null;
    this.pruneTimer = null;
    this.retryTimer = null;
    this.parado = false;
  }

  iniciar() {
    this.parado = false;
    if (typeof globalThis.WebSocket !== 'function') {
      this.status = 'offline';
      this.broker = 'sem WebSocket';
      this.onChange?.();
      return;
    }
    this.pruneTimer = setInterval(() => this.podar(), 10_000);
    this.conectar();
  }

  parar() {
    this.parado = true;
    clearInterval(this.pingTimer);
    clearInterval(this.pruneTimer);
    clearTimeout(this.retryTimer);
    try { this.ws?.close(); } catch { /* noop */ }
    this.ws = null;
  }

  podar() {
    const agora = Date.now();
    let mudou = false;
    for (const [k, s] of this.salas) {
      if (agora - s.seenAt > EXPIRA_MS) {
        this.salas.delete(k);
        mudou = true;
      }
    }
    if (mudou) this.onChange?.();
  }

  listaSalas() {
    this.podar();
    return [...this.salas.values()].sort((a, b) => (b.players || 1) - (a.players || 1));
  }

  totalJogadores() {
    let n = 0;
    for (const s of this.salas.values()) n += Math.max(0, Number(s.players) || 0);
    return n;
  }

  conectar() {
    if (this.parado) return;
    clearInterval(this.pingTimer);
    const alvo = BROKERS[this.brokerIdx % BROKERS.length];
    this.status = 'conectando';
    this.broker = alvo.nome;
    this.onChange?.();

    let ws;
    try {
      ws = new globalThis.WebSocket(alvo.url, ['mqtt']);
      ws.binaryType = 'arraybuffer';
    } catch {
      this.agendarReconectar();
      return;
    }
    this.ws = ws;

    const timeout = setTimeout(() => {
      if (this.status !== 'online') {
        try { ws.close(); } catch { /* noop */ }
      }
    }, 6000);

    ws.addEventListener('open', () => {
      const cid = `csar_fgd_${Math.random().toString(16).slice(2, 10)}`;
      ws.send(pktConnect(cid));
    });

    ws.addEventListener('message', (ev) => {
      const buf = Buffer.from(ev.data);
      let off = 0;
      while (off < buf.length) {
        const hdr = buf[off++];
        const tipo = hdr >> 4;
        let mult = 1;
        let remLen = 0;
        let byte = 0;
        do {
          if (off >= buf.length) return;
          byte = buf[off++];
          remLen += (byte & 127) * mult;
          mult *= 128;
        } while ((byte & 128) !== 0);

        const pktEnd = off + remLen;
        if (pktEnd > buf.length) return;

        if (tipo === 2) {
          // CONNACK
          clearTimeout(timeout);
          this.status = 'online';
          ws.send(pktSubscribe(1, TOPIC_FILTER));
          clearInterval(this.pingTimer);
          this.pingTimer = setInterval(() => {
            if (ws.readyState === 1) {
              try { ws.send(PKT_PINGREQ); } catch { /* noop */ }
            }
          }, 25_000);
          this.onChange?.();
        } else if (tipo === 3) {
          // PUBLISH
          const qos = (hdr >> 1) & 0x03;
          const tLen = (buf[off] << 8) | buf[off + 1];
          const pStart = off + 2 + tLen + (qos > 0 ? 2 : 0);
          const payloadStr = buf.subarray(pStart, pktEnd).toString('utf8');
          this.processarMensagem(payloadStr);
        }
        off = pktEnd;
      }
    });

    const aoFechar = () => {
      clearTimeout(timeout);
      clearInterval(this.pingTimer);
      if (this.ws === ws) this.ws = null;
      if (!this.parado) this.agendarReconectar();
    };
    ws.addEventListener('close', aoFechar);
    ws.addEventListener('error', () => {
      try { ws.close(); } catch { /* noop */ }
    });
  }

  processarMensagem(payloadStr) {
    try {
      const d = JSON.parse(payloadStr);
      if (!d || !d.code) return;
      if (d.closed) {
        this.salas.delete(d.code);
      } else {
        this.salas.set(d.code, {
          code: String(d.code).slice(0, 12),
          name: String(d.name || `Sala ${d.code}`).slice(0, 26),
          host: String(d.host || 'Anfitrião').slice(0, 18),
          players: Math.max(1, Number(d.players) || 1),
          maxPlayers: Math.max(2, Number(d.maxPlayers) || 8),
          hasPassword: Boolean(d.hasPassword),
          status: String(d.status || 'Aberta').slice(0, 12),
          seenAt: Date.now(),
        });
      }
      this.onChange?.();
    } catch { /* payload ignorado */ }
  }

  agendarReconectar() {
    this.status = 'offline';
    this.brokerIdx = (this.brokerIdx + 1) % BROKERS.length;
    this.onChange?.();
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.conectar(), 8_000);
  }
}
