// ================= CS:AR MULTIPLAYER ENGINE (MQTT OVER WSS) =================
// Usa WebSockets seguros (WSS) com fallback automático entre 2 brokers globais.
// Funciona em 4G, 5G, Wi-Fi e Netlify sem travar em NAT/Firewall como o PeerJS!

window.CSMultiplayer = (() => {
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  let client = null;
  let discoveryClient = null;
  let discoveryPruneTimer = null;
  let publicRooms = new Map();
  let roomCode = null;
  let roomMeta = { name: 'Arena Tática', maxPlayers: 8, hasPassword: false, password: '' };
  let myId = null;
  let myName = 'Jogador';
  let myTeam = 'alpha';
  let playersCount = 1;
  let roomInGame = false;
  let roomPlayerList = [];
  let isHost = false;
  let brokerIndex = 0;
  let heartbeatTimer = null;
  let callbacks = {};
  let connected = false;
  let e2eKey = null;

  // Criptografia E2E (AES-256-GCM via Web Crypto API nativa) para salas privadas com senha
  async function deriveRoomKey(code, password) {
    if (!password || !window.crypto?.subtle) return null;
    try {
      const enc = new TextEncoder();
      const baseKey = await crypto.subtle.importKey('raw', enc.encode(`${code}:${password}`), 'PBKDF2', false, ['deriveKey']);
      return await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: enc.encode(`csar-e2e-${code}`), iterations: 100000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    } catch {
      return null;
    }
  }

  async function encryptPayload(obj) {
    if (!e2eKey) return JSON.stringify(obj);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const pt = new TextEncoder().encode(JSON.stringify(obj));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, e2eKey, pt));
    const b64 = (u8) => btoa(String.fromCharCode(...u8));
    return JSON.stringify({ e2e: 1, iv: b64(iv), ct: b64(ct) });
  }

  const MAX_PAYLOAD_BYTES = 4096;
  const ALLOWED_TYPES = new Set(['JOIN', 'SYNC', 'START_MATCH', 'HIT', 'ELIMINATED', 'PING', 'LEAVE']);
  const rateBuckets = new Map();

  function cleanStr(v, maxLen = 24, fallback = '') {
    if (typeof v !== 'string') return fallback;
    return v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen) || fallback;
  }
  function cleanId(v) {
    if (typeof v !== 'string') return '';
    return v.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  }
  function clampNum(v, min, max, fallback = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }
  function hasDangerousKey(raw) {
    return /"(?:__proto__|constructor|prototype)"\s*:/i.test(raw);
  }
  function checkRateLimit(senderKey) {
    const now = Date.now();
    const key = senderKey || '_anon';
    let b = rateBuckets.get(key);
    if (!b || now - b.win > 1000) { b = { win: now, count: 0 }; rateBuckets.set(key, b); }
    b.count++;
    if (rateBuckets.size > 64) {
      for (const [k, val] of rateBuckets) if (now - val.win > 5000) rateBuckets.delete(k);
    }
    return b.count <= 25;
  }
  function sanitizeEventMessage(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null;
    if (!ALLOWED_TYPES.has(msg.type)) return null;
    const id = cleanId(msg.id || msg.shooterId || msg.victimId);
    if (!checkRateLimit(id)) return null;
    const out = Object.create(null);
    out.type = msg.type;
    if (msg.id) out.id = cleanId(msg.id);
    if (msg.name) out.name = cleanStr(msg.name, 16, 'Operador');
    if (msg.team === 'alpha' || msg.team === 'bravo') out.team = msg.team;
    if (typeof msg.isHost === 'boolean') out.isHost = msg.isHost;
    if (typeof msg.inGame === 'boolean') out.inGame = msg.inGame;
    if (msg.roomCode) out.roomCode = cleanStr(msg.roomCode, 8).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (msg.roomName) out.roomName = cleanStr(msg.roomName, 24);
    if (msg.maxPlayers !== undefined) out.maxPlayers = clampNum(msg.maxPlayers, 2, 16, 8);
    if (msg.kills !== undefined) out.kills = Math.round(clampNum(msg.kills, 0, 999, 0));
    if (msg.deaths !== undefined) out.deaths = Math.round(clampNum(msg.deaths, 0, 999, 0));
    if (msg.damage !== undefined) out.damage = Math.round(clampNum(msg.damage, 1, 150, 25));
    if (msg.category) out.category = cleanStr(msg.category, 14, 'rifle');
    if (msg.shooterId) out.shooterId = cleanId(msg.shooterId);
    if (msg.shooterName) out.shooterName = cleanStr(msg.shooterName, 16, 'Operador');
    if (msg.victimId) out.victimId = cleanId(msg.victimId);
    if (msg.victimName) out.victimName = cleanStr(msg.victimName, 16, 'Operador');
    if (msg.weapon) out.weapon = cleanStr(msg.weapon, 16, 'ARMA');
    if (typeof msg.headshot === 'boolean') out.headshot = msg.headshot;
    if (msg.elimId) out.elimId = cleanStr(msg.elimId, 40);
    if (msg.ts !== undefined) out.ts = clampNum(msg.ts, 0, Date.now() + 60000, Date.now());
    return out;
  }
  function sanitizePublicRoom(rawStr) {
    if (typeof rawStr !== 'string' || rawStr.length > MAX_PAYLOAD_BYTES || hasDangerousKey(rawStr)) return null;
    const d = JSON.parse(rawStr);
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const code = cleanStr(String(d.code || ''), 8).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) return null;
    if (d.closed) return { code, closed: true };
    const rawList = Array.isArray(d.playerList) ? d.playerList.slice(0, 16) : [];
    const playerList = rawList.map((p) => ({
      name: cleanStr(p?.name, 16, 'Operador'),
      team: p?.team === 'bravo' ? 'bravo' : 'alpha',
      isHost: Boolean(p?.isHost),
      kills: Math.round(clampNum(p?.kills, 0, 999, 0))
    }));
    return {
      code,
      name: cleanStr(d.name, 24, `Sala ${code}`),
      host: cleanStr(d.host, 16, 'Operador'),
      players: Math.round(clampNum(d.players, 1, 16, 1)),
      maxPlayers: Math.round(clampNum(d.maxPlayers, 2, 16, 8)),
      hasPassword: Boolean(d.hasPassword),
      status: cleanStr(d.status, 16, 'Aberta'),
      inGame: Boolean(d.inGame),
      playerList,
      closed: false,
      seenAt: Date.now()
    };
  }

  async function decryptPayload(raw) {
    if (typeof raw !== 'string' || raw.length > MAX_PAYLOAD_BYTES || hasDangerousKey(raw)) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.e2e === 1) {
      if (!e2eKey || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') return null;
      const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parsed.iv) }, e2eKey, fromB64(parsed.ct));
      const decoded = new TextDecoder().decode(pt);
      if (decoded.length > MAX_PAYLOAD_BYTES || hasDangerousKey(decoded)) return null;
      return sanitizeEventMessage(JSON.parse(decoded));
    }
    // Se a sala exige senha (e2eKey ativa), descarta pacotes não cifrados
    if (e2eKey) return null;
    return sanitizeEventMessage(parsed);
  }

  const PUBLIC_TOPIC_PREFIX = 'csar-fps-2026/public-rooms';

  function topicBase() {
    return `csar-fps-2026/room/${roomCode}`;
  }

  function announcePublicRoom(closed = false) {
    if (!client || !connected || !roomCode || !isHost) return;
    try {
      const payload = closed
        ? { code: roomCode, closed: true }
        : {
            code: roomCode,
            name: roomMeta.name || `Sala ${roomCode}`,
            host: myName,
            players: playersCount,
            maxPlayers: roomMeta.maxPlayers || 8,
            hasPassword: Boolean(roomMeta.hasPassword),
            status: roomInGame ? 'Em partida' : 'Aguardando',
            inGame: Boolean(roomInGame),
            playerList: roomPlayerList.slice(0, 16),
            ts: Date.now(),
            closed: false
          };
      client.publish(`${PUBLIC_TOPIC_PREFIX}/${roomCode}`, JSON.stringify(payload), { qos: 0 });
    } catch (e) {}
  }

  function setPlayersCount(n) {
    playersCount = Math.max(1, Number(n) || 1);
    announcePublicRoom(false);
  }

  function setRoomState({ count, inGame, playerList } = {}) {
    if (typeof count === 'number') playersCount = Math.max(1, count);
    if (typeof inGame === 'boolean') roomInGame = inGame;
    if (Array.isArray(playerList)) roomPlayerList = playerList;
    announcePublicRoom(false);
  }

  function stopDiscovery() {
    if (discoveryPruneTimer) { clearInterval(discoveryPruneTimer); discoveryPruneTimer = null; }
    if (discoveryClient) {
      try { discoveryClient.end(true); } catch (e) {}
      discoveryClient = null;
    }
  }

  function discoverRooms({ onUpdate, onStatus }) {
    stopDiscovery();
    publicRooms.clear();
    if (typeof mqtt === 'undefined') {
      onStatus && onStatus('Biblioteca multiplayer indisponível (offline).');
      onUpdate && onUpdate([]);
      return;
    }
    onStatus && onStatus('Buscando salas abertas...');
    let idx = 0;
    const tryDisc = () => {
      const url = BROKERS[idx];
      let settled = false;
      const tid = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { discoveryClient && discoveryClient.end(true); } catch (e) {}
          if (idx + 1 < BROKERS.length) { idx++; tryDisc(); }
          else { onStatus && onStatus('Não foi possível consultar salas abertas.'); onUpdate && onUpdate([]); }
        }
      }, 5000);

      try {
        discoveryClient = mqtt.connect(url, {
          clientId: `csar_disc_${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          connectTimeout: 4500,
          reconnectPeriod: 0
        });
      } catch (e) {
        clearTimeout(tid);
        onStatus && onStatus('Erro ao iniciar busca de salas.');
        return;
      }

      discoveryClient.on('connect', () => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        discoveryClient.subscribe(`${PUBLIC_TOPIC_PREFIX}/+`, { qos: 0 }, () => {
          onStatus && onStatus('Conectado. Exibindo salas ativas em tempo real.');
          onUpdate && onUpdate([...publicRooms.values()]);
        });
      });

      discoveryClient.on('message', (_t, payload) => {
        try {
          const d = sanitizePublicRoom(payload.toString());
          if (!d) return;
          if (d.closed) publicRooms.delete(d.code);
          else publicRooms.set(d.code, d);
          onUpdate && onUpdate([...publicRooms.values()].sort((a, b) => (b.players || 1) - (a.players || 1)));
        } catch (e) {}
      });

      discoveryPruneTimer = setInterval(() => {
        const now = Date.now();
        let changed = false;
        for (const [k, v] of publicRooms.entries()) {
          if (now - v.seenAt > 15000) { publicRooms.delete(k); changed = true; }
        }
        if (changed) onUpdate && onUpdate([...publicRooms.values()]);
      }, 3000);
    };
    tryDisc();
  }

  function connect({ room, playerId, playerName, host = false, team = '', roomName = '', maxPlayers = 8, password = '', onConnected, onError, onMessage, onStatus }) {
    disconnect();
    stopDiscovery();
    roomCode = room.toUpperCase();
    myId = playerId;
    myName = playerName;
    isHost = Boolean(host);
    myTeam = (team === 'alpha' || team === 'bravo') ? team : (host ? 'alpha' : 'bravo');
    roomInGame = false;
    roomPlayerList = [{ id: myId, name: myName, team: myTeam, isHost: isHost, kills: 0 }];
    roomMeta = {
      name: (roomName || `Sala ${roomCode}`).trim(),
      maxPlayers: Number(maxPlayers) || 8,
      hasPassword: Boolean(password && password.trim().length > 0),
      password: (password || '').trim()
    };
    playersCount = 1;
    callbacks = { onConnected, onError, onMessage, onStatus };
    brokerIndex = 0;
    e2eKey = null;
    if (roomMeta.hasPassword) {
      deriveRoomKey(roomCode, roomMeta.password).then((k) => { e2eKey = k; tryBroker(); });
    } else {
      tryBroker();
    }
  }

  function tryBroker() {
    if (typeof mqtt === 'undefined') {
      callbacks.onError && callbacks.onError('Biblioteca de rede não carregou. Verifique a internet.');
      return;
    }

    const url = BROKERS[brokerIndex];
    callbacks.onStatus && callbacks.onStatus(`Conectando servidor ${brokerIndex + 1}/${BROKERS.length}...`);

    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled && !connected) {
        settled = true;
        if (client) {
          try { client.end(true); } catch (e) {}
          client = null;
        }
        if (brokerIndex + 1 < BROKERS.length) {
          brokerIndex++;
          tryBroker();
        } else {
          callbacks.onError && callbacks.onError('Não foi possível conectar. Tente novamente.');
        }
      }
    }, 5500);

    try {
      client = mqtt.connect(url, {
        clientId: `csar_${myId}_${Math.random().toString(16).slice(2, 6)}`,
        clean: true,
        connectTimeout: 5000,
        reconnectPeriod: 3000
      });
    } catch (err) {
      clearTimeout(timeoutId);
      callbacks.onError && callbacks.onError('Erro ao iniciar conexão.');
      return;
    }

    client.on('connect', () => {
      if (settled) return;
      settled = true;
      connected = true;
      clearTimeout(timeoutId);

      const topic = `${topicBase()}/events`;
      client.subscribe(topic, { qos: 0 }, (err) => {
        if (err) {
          callbacks.onError && callbacks.onError('Erro ao entrar no canal da sala.');
          return;
        }
        // Anuncia entrada na sala com o time escolhido
        send({ type: 'JOIN', id: myId, name: myName, team: myTeam, isHost: isHost });
        announcePublicRoom(false);
        startHeartbeat();
        callbacks.onConnected && callbacks.onConnected();
      });
    });

    client.on('message', (_topic, payload) => {
      decryptPayload(payload.toString())
        .then((msg) => {
          if (!msg || !msg.type) return;
          callbacks.onMessage && callbacks.onMessage(msg);
        })
        .catch(() => { /* ignora pacotes inválidos ou de chave incorreta */ });
    });

    client.on('offline', () => {
      e2eKey = null;
    connected = false;
      callbacks.onStatus && callbacks.onStatus('Reconectando...');
    });

    client.on('reconnect', () => {
      callbacks.onStatus && callbacks.onStatus('Reconectando...');
    });
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (connected) {
        send({ type: 'PING', id: myId, name: myName, ts: Date.now() });
        announcePublicRoom(false);
      }
    }, 3000);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function send(data) {
    if (!client || !connected) return;
    const topic = `${topicBase()}/events`;
    if (e2eKey) {
      encryptPayload(data).then((wire) => {
        if (client && connected) client.publish(topic, wire, { qos: 0 });
      }).catch(() => {});
      return;
    }
    try {
      client.publish(topic, JSON.stringify(data), { qos: 0 });
    } catch (e) {}
  }

  function disconnect() {
    stopHeartbeat();
    if (client) {
      try {
        if (connected) {
          announcePublicRoom(true);
          send({ type: 'LEAVE', id: myId });
        }
        client.end(true);
      } catch (e) {}
      client = null;
    }
    e2eKey = null;
    connected = false;
  }

  function watchRoom(code, { onUpdate, onStatus }) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return;
    stopDiscovery();
    if (typeof mqtt === 'undefined') {
      onStatus && onStatus('Biblioteca multiplayer indisponível (offline).');
      return;
    }
    onStatus && onStatus(`Conectando para ver a sala ${clean}...`);
    let idx = 0;
    let lastRoom = null;
    const tryWatch = () => {
      const url = BROKERS[idx];
      let settled = false;
      const tid = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { discoveryClient && discoveryClient.end(true); } catch (e) {}
          if (idx + 1 < BROKERS.length) { idx++; tryWatch(); }
          else { onStatus && onStatus('Não foi possível consultar a sala agora.'); }
        }
      }, 5000);

      try {
        discoveryClient = mqtt.connect(url, {
          clientId: `csar_watch_${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          connectTimeout: 4500,
          reconnectPeriod: 0
        });
      } catch (e) {
        clearTimeout(tid);
        onStatus && onStatus('Erro ao consultar sala.');
        return;
      }

      discoveryClient.on('connect', () => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        discoveryClient.subscribe(`${PUBLIC_TOPIC_PREFIX}/${clean}`, { qos: 0 }, () => {
          onStatus && onStatus(`Aguardando sinal da sala ${clean}...`);
        });
      });

      discoveryClient.on('message', (_t, payload) => {
        try {
          const d = sanitizePublicRoom(payload.toString());
          if (!d || d.code !== clean) return;
          if (d.closed) {
            lastRoom = null;
            onStatus && onStatus(`A sala ${clean} foi encerrada pelo anfitrião.`);
            onUpdate && onUpdate(null);
          } else {
            lastRoom = d;
            onStatus && onStatus(d.inGame ? 'Partida em andamento' : 'Aguardando no lobby');
            onUpdate && onUpdate(lastRoom);
          }
        } catch (e) {}
      });

      discoveryPruneTimer = setInterval(() => {
        if (lastRoom && Date.now() - lastRoom.seenAt > 15000) {
          lastRoom = null;
          onStatus && onStatus(`Sala ${clean} sem resposta no momento.`);
          onUpdate && onUpdate(null);
        }
      }, 4000);
    };
    tryWatch();
  }

  return {
    connect,
    send,
    disconnect,
    discoverRooms,
    watchRoom,
    stopDiscovery,
    setPlayersCount,
    setRoomState,
    getRoomMeta: () => ({ ...roomMeta }),
    isConnected: () => connected
  };
})();
