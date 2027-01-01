// Declaração de tipos para o monitor MQTT legado usado pelo Iniciador FGD v4.
// Desenvolvido pela FGDeveloper's.
export interface SalaMonitorada {
  code: string;
  name: string;
  host: string;
  players: number;
  maxPlayers: number;
  hasPassword: boolean;
  status: string;
}

export declare class MonitorSalas {
  broker: string;
  status: 'online' | 'conectando' | 'offline';
  salas: Map<string, SalaMonitorada>;
  constructor(onUpdate?: () => void);
  iniciar(): void;
  parar(): void;
  listaSalas(): SalaMonitorada[];
  totalJogadores(): number;
}
