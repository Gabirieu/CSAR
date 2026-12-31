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
  let isHost = false;
  let brokerIndex = 0;
  let heartbeatTimer = null;
  let callbacks = {};
  let connected = false;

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
            status: 'Aberta',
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
          const d = JSON.parse(payload.toString());
          if (!d || !d.code) return;
          if (d.closed) publicRooms.delete(d.code);
          else publicRooms.set(d.code, { ...d, seenAt: Date.now() });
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

  function connect({ room, playerId, playerName, host = false, roomName = '', maxPlayers = 8, password = '', onConnected, onError, onMessage, onStatus }) {
    disconnect();
    stopDiscovery();
    roomCode = room.toUpperCase();
    myId = playerId;
    myName = playerName;
    isHost = Boolean(host);
    myTeam = host ? 'alpha' : 'bravo';
    roomMeta = {
      name: (roomName || `Sala ${roomCode}`).trim(),
      maxPlayers: Number(maxPlayers) || 8,
      hasPassword: Boolean(password && password.trim().length > 0),
      password: (password || '').trim()
    };
    playersCount = 1;
    callbacks = { onConnected, onError, onMessage, onStatus };
    brokerIndex = 0;
    tryBroker();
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
        // Anuncia entrada na sala
        send({ type: 'JOIN', id: myId, name: myName });
        announcePublicRoom(false);
        startHeartbeat();
        callbacks.onConnected && callbacks.onConnected();
      });
    });

    client.on('message', (topic, payload) => {
      try {
        const msg = JSON.parse(payload.toString());
        if (!msg || !msg.type) return;
        callbacks.onMessage && callbacks.onMessage(msg);
      } catch (e) {
        // ignora mensagens malformadas
      }
    });

    client.on('offline', () => {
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
    try {
      client.publish(`${topicBase()}/events`, JSON.stringify(data), { qos: 0 });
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
    connected = false;
  }

  return {
    connect,
    send,
    disconnect,
    discoverRooms,
    stopDiscovery,
    setPlayersCount,
    getRoomMeta: () => ({ ...roomMeta }),
    isConnected: () => connected
  };
})();
