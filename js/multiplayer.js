// ================= CS:AR MULTIPLAYER ENGINE (MQTT OVER WSS) =================
// Usa WebSockets seguros (WSS) com fallback automático entre 2 brokers globais.
// Funciona em 4G, 5G, Wi-Fi e Netlify sem travar em NAT/Firewall como o PeerJS!

window.CSMultiplayer = (() => {
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  let client = null;
  let roomCode = null;
  let myId = null;
  let myName = 'Jogador';
  let brokerIndex = 0;
  let heartbeatTimer = null;
  let callbacks = {};
  let connected = false;

  function topicBase() {
    return `csar-fps-2026/room/${roomCode}`;
  }

  function connect({ room, playerId, playerName, onConnected, onError, onMessage, onStatus }) {
    disconnect();
    roomCode = room.toUpperCase();
    myId = playerId;
    myName = playerName;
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
        if (connected) send({ type: 'LEAVE', id: myId });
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
    isConnected: () => connected
  };
})();
