// Iniciador FGD v4 (CSAR): painel estilo PM2 só com Node.js nativo (zero dependências).
// Desenvolvido por FGDeveloper's.
// - Esquerda: SERVIÇOS (Jogo CSAR, Túnel HTTPS para celular, Validação), escolhidos com ↑ ↓ e acionados com Enter.
// - Direita: abas Console | Erros | Processos | Salas | Sistema (← →).
//   * Salas: monitor MQTT WSS em tempo real (broker EMQX/HiveMQ, tópico csar-fps-2026/public-rooms/+).
//   * Sistema: arquitetura real (estático Cloudflare Pages / Netlify), inventário de assets e saúde.
// - Rodapé: CPU do PC, CPU/RAM do servidor local, jogadores/salas online via MQTT, endereço local e link do túnel.
// - Teclas: ↑↓ serviço | ←→ aba | Enter liga/roda | [1] iniciar | [2] parar | [3] reiniciar | [T] túnel | [A] abrir | [S] saúde | [Q] sair.
import { spawn, execFile, type ChildProcess } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync } from "node:fs";
import { connect } from "node:net";
import { cpus } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Tunel } from "./fgd-tunel.mts";
import { MonitorSalas } from "./mqtt-monitor.mjs";

export const VERSAO = "Iniciador FGD v4";
export const MAX_REINICIOS = 5;
export const MAX_LOG_BYTES = 2 * 1024 * 1024;
const LINHAS_NA_MEMORIA = 500;
const ESTAVEL_MS = 60_000;

// ---------- limpeza de segredos ----------
export function limparLinha(texto: string): string {
  return String(texto ?? "")
    .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "")
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 •••")
    .replace(/\b[0-9a-f]{32,}\b/gi, "•••")
    .replace(/\b[A-Za-z0-9+/_-]{40,}={0,2}/g, "•••")
    .replace(/(AUTH_SECRET|SECRET|TOKEN|SENHA|PASSWORD|API_KEY)([^\s:=]*\s*[:=]\s*)\S+/gi, "$1$2•••")
    .replace(/([?&](?:token|code|codigo|key|chave|secret)=)[^&\s]+/gi, "$1•••");
}
export function nivelDaLinha(linha: string): "erro" | "aviso" | "info" {
  const l = String(linha ?? "");
  if (/\b(error|erro|fatal|exception|falhou|failed)\b|✘|\[ERRO\]|\[ERROR\]/i.test(l)) return "erro";
  if (/\b(warn|warning|aviso|404)\b|▲|\[WARNING\]/i.test(l)) return "aviso";
  return "info";
}

// ---------- porta ----------
const portaValida = (n: number) => Number.isInteger(n) && n >= 1024 && n <= 65535;
export function portaDoProjeto(root: string, env: Record<string, string | undefined> = process.env): { porta: number; fixa: boolean } {
  const daEnv = Number(env.FGD_PORTA);
  if (portaValida(daEnv)) return { porta: daEnv, fixa: true };
  try { const p = Number(JSON.parse(readFileSync(join(root, ".fgd", "porta.json"), "utf8"))?.dev); if (portaValida(p)) return { porta: p, fixa: true }; } catch { /* padrão */ }
  return { porta: 4173, fixa: true };
}
export function portaAnunciada(linha: string): number | null {
  const m = /(?:Ready on|Local:|listening (?:on|at)|server running at)[^\n]*?https?:\/\/(?:localhost|127\.0\.0\.1|\[::1?\]|0\.0\.0\.0):(\d{2,5})/i.exec(String(linha ?? "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ""));
  const p = m ? Number(m[1]) : NaN;
  return portaValida(p) ? p : null;
}

// ---------- vigia ----------
export function esperaDoReinicio(tentativa: number): number | null {
  return Number.isInteger(tentativa) && tentativa >= 1 && tentativa <= MAX_REINICIOS ? 1000 * 2 ** (tentativa - 1) : null;
}

// ---------- processos ----------
export type Proc = { pid: number; ppid: number; nome: string; mem: number; cpuMs: number; criado?: number };
export function arvoreDe(lista: Proc[], raiz: number): Proc[] {
  const filhos = new Map<number, Proc[]>();
  for (const p of lista) if (p.pid !== p.ppid) (filhos.get(p.ppid) ?? filhos.set(p.ppid, []).get(p.ppid)!).push(p);
  const out: Proc[] = [], vistos = new Set<number>();
  const fila = lista.filter((p) => p.pid === raiz);
  while (fila.length) {
    const p = fila.shift()!;
    if (vistos.has(p.pid)) continue;
    vistos.add(p.pid); out.push(p);
    fila.push(...(filhos.get(p.pid) ?? []).filter((f) => f.criado === undefined || p.criado === undefined || f.criado >= p.criado));
  }
  return out;
}
export function cpuPct(cpuAntesMs: number, cpuAgoraMs: number, paredeMs: number, nucleos: number): number {
  if (!(paredeMs > 0) || !(nucleos > 0) || cpuAgoraMs < cpuAntesMs) return 0;
  return Math.min(100, ((cpuAgoraMs - cpuAntesMs) / paredeMs / nucleos) * 100);
}
export function sobrasNossas(foto: Proc[], vistos: Map<number, number>, raiz: number | null, desde: number): number[] {
  const out = new Set<number>();
  for (const p of foto) {
    if (p.criado === undefined) continue;
    if (vistos.get(p.pid) === p.criado) out.add(p.pid);
    else if (raiz !== null && p.ppid === raiz && p.criado >= desde - 5000) out.add(p.pid);
  }
  return [...out];
}
export function lerPs(saida: string): Proc[] {
  const out: Proc[] = [];
  for (const l of String(saida).split(/\r?\n/)) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\s+(.+)$/.exec(l);
    if (!m) continue;
    const seg = Number(m[4] ?? 0) * 86400 + Number(m[5] ?? 0) * 3600 + Number(m[6]) * 60 + Number(m[7]);
    out.push({ pid: Number(m[1]), ppid: Number(m[2]), mem: Number(m[3]) * 1024, cpuMs: Math.round(seg * 1000), nome: basename((m[8] ?? "").trim()) });
  }
  return out;
}
export function lerWin32(json: string): Proc[] {
  let d: any; try { d = JSON.parse(String(json).trim() || "[]"); } catch { return []; }
  return (Array.isArray(d) ? d : [d]).filter(Boolean).map((p: any) => ({
    pid: Number(p.ProcessId), ppid: Number(p.ParentProcessId), nome: String(p.Name ?? ""), mem: Number(p.WorkingSetSize) || 0,
    cpuMs: Math.round(((Number(p.KernelModeTime) || 0) + (Number(p.UserModeTime) || 0)) / 10_000),
    ...(Number(p.Criado) > 0 ? { criado: Number(p.Criado) } : {}),
  }));
}
const POWERSHELL = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
const rodar = (exe: string, args: string[], limiteMs = 10_000) => new Promise<string | null>((ok) =>
  execFile(exe, args, { windowsHide: true, shell: false, timeout: limiteMs, maxBuffer: 8 * 1024 * 1024 }, (e, saida) => ok(e ? null : String(saida))));
async function fotoDosProcessos(): Promise<Proc[] | null> {
  if (process.platform === "win32") {
    const s = await rodar(POWERSHELL, ["-NoProfile", "-NonInteractive", "-Command",
      "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,WorkingSetSize,KernelModeTime,UserModeTime,@{n='Criado';e={if($_.CreationDate){([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds()}}} | ConvertTo-Json -Compress"]);
    return s === null ? null : lerWin32(s);
  }
  const s = await rodar("ps", ["-A", "-o", "pid=,ppid=,rss=,time=,comm="]);
  return s === null ? null : lerPs(s);
}
async function donoDaPorta(porta: number): Promise<string | null> {
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535 || process.platform !== "win32") return null;
  const s = await rodar(POWERSHELL, ["-NoProfile", "-NonInteractive", "-Command",
    `$c=Get-NetTCPConnection -State Listen -LocalPort ${porta} -ErrorAction SilentlyContinue | Select-Object -First 1; if($c){ $p=Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue; Write-Output ($p.ProcessName + ' (PID ' + $c.OwningProcess + ')') }`]);
  return s?.trim() || null;
}
export function portaEmUso(porta: number, host = "127.0.0.1", limiteMs = 800): Promise<boolean> {
  return new Promise((ok) => {
    const s = connect({ port: porta, host });
    const fim = (v: boolean) => { s.destroy(); ok(v); };
    s.setTimeout(limiteMs, () => fim(false));
    s.once("connect", () => fim(true));
    s.once("error", () => fim(false));
  });
}

// ---------- npm sem shell ----------
export function acharNpm(execPath = process.execPath, env: Record<string, string | undefined> = process.env): string | null {
  const cands = [env.npm_execpath, join(dirname(execPath), "node_modules", "npm", "bin", "npm-cli.js"),
    join(dirname(execPath), "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")];
  return cands.find((c) => c && /npm-cli\.js$/i.test(c) && existsSync(c)) ?? null;
}

// ---------- inventário real do CSAR ----------
function inventariar(root: string) {
  const contar = (sub: string, ext: string) => {
    let qtd = 0, bytes = 0;
    const base = join(root, sub);
    if (!existsSync(base)) return { qtd, bytes };
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const f = join(d, e.name);
        if (e.isDirectory()) walk(f);
        else if (e.isFile() && e.name.toLowerCase().endsWith(ext)) { qtd++; bytes += statSync(f).size; }
      }
    };
    walk(base);
    return { qtd, bytes };
  };
  const clientBase = existsSync(join(root, "client")) ? join(root, "client") : root;
  const contarClient = (sub: string, ext: string) => contar(clientBase === root ? sub : join("client", sub), ext);
  let sw = "-";
  try { const m = /CACHE_NAME\s*=\s*['"]([^'"]+)['"]/.exec(readFileSync(join(clientBase, "sw.js"), "utf8")); if (m?.[1]) sw = m[1]; } catch { /* noop */ }
  const glb = contarClient("assets/models", ".glb");
  const mp3 = contarClient("assets/audio", ".mp3");
  const webp = contarClient("assets/backgrounds", ".webp");
  const js = contarClient("js", ".js");
  const css = contarClient("css", ".css");
  return { glb, mp3, webp, js, css, sw, totalBytes: glb.bytes + mp3.bytes + webp.bytes + js.bytes + css.bytes };
}

// ---------- log em arquivo, com rotação ----------
export class RegistroDeLog {
  arquivo: string; limite: number;
  constructor(root: string, limite = MAX_LOG_BYTES) { this.arquivo = join(root, ".fgd", "logs", "iniciador.log"); this.limite = limite; }
  escrever(linha: string, agora = new Date()) {
    try {
      mkdirSync(dirname(this.arquivo), { recursive: true });
      if (existsSync(this.arquivo) && statSync(this.arquivo).size >= this.limite) {
        const old = join(dirname(this.arquivo), "old");
        mkdirSync(old, { recursive: true });
        renameSync(this.arquivo, join(old, `iniciador-${agora.toISOString().replace(/[:.]/g, "-")}.log`));
      }
      appendFileSync(this.arquivo, `${agora.toISOString()} ${limparLinha(linha)}\n`, "utf8");
    } catch { /* log nunca derruba o iniciador */ }
  }
}

// ---------- identidade visual FGD ----------
const COR = process.stdout.isTTY && !process.env.NO_COLOR;
const rgb = (r: number, g: number, b: number) => (t: string) => (COR ? `\x1b[38;2;${r};${g};${b}m${t}\x1b[0m` : t);
export const ouro = rgb(197, 160, 100), ouroClaro = rgb(243, 226, 184), cinza = rgb(142, 139, 131), verde = rgb(111, 191, 115),
  vinho = rgb(196, 78, 92), ambar = rgb(216, 180, 124), ciano = rgb(100, 195, 225),
  negrito = (t: string) => (COR ? `\x1b[1m${t}\x1b[22m` : t);
const semCor = (t: string) => t.replace(/\x1b\[[0-9;]*m/g, "");
const larguraDe = (t: string) => [...semCor(t)].length;
const encaixar = (t: string, n: number) => {
  if (n <= 0) return "";
  const s = semCor(t);
  return s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : t + " ".repeat(Math.max(0, n - larguraDe(t)));
};
export function duracao(ms: number): string {
  if (!(ms >= 0)) return "-";
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : m ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}
export function tamanho(bytes: number): string {
  if (!(bytes >= 0)) return "-";
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}
export function cpuDoComputador(): { ocioso: number; total: number } {
  let ocioso = 0, total = 0;
  for (const c of cpus()) { ocioso += c.times.idle; total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq; }
  return { ocioso, total };
}
export const usoEntre = (a: { ocioso: number; total: number }, b: { ocioso: number; total: number }) =>
  b.total > a.total ? Math.max(0, Math.min(100, 100 * (1 - (b.ocioso - a.ocioso) / (b.total - a.total)))) : 0;

export function lerTecla(bruto: string): string {
  const mapa: Record<string, string> = { "\x1b[A": "cima", "\x1b[B": "baixo", "\x1b[C": "direita", "\x1b[D": "esquerda", "\r": "enter", "\n": "enter", "\x1bOA": "cima", "\x1bOB": "baixo", "\x1bOC": "direita", "\x1bOD": "esquerda" };
  return mapa[bruto] ?? bruto.slice(0, 1);
}
export function tabela(colunas: { titulo: string; largura: number }[], linhas: string[][], vazio = "nenhum registro"): string {
  const borda = (e: string, m: string, d: string) => cinza(e + colunas.map((c) => "─".repeat(c.largura + 2)).join(m) + d);
  const linha = (cel: string[]) => cinza("│") + cel.map((t, i) => ` ${encaixar(t ?? "", colunas[i]?.largura ?? 0)} `).join(cinza("│")) + cinza("│");
  return [borda("┌", "┬", "┐"), linha(colunas.map((c) => ouro(negrito(c.titulo)))), borda("├", "┼", "┤"),
    ...(linhas.length ? linhas.map(linha) : [linha(colunas.map((_, i) => (i ? "" : cinza(vazio))))]), borda("└", "┴", "┘")].join("\n");
}
export function caixa(titulo: string, largura: number, altura: number, linhas: string[]): string[] {
  const dentro = largura - 2;
  const topo = cinza("┌─") + titulo + cinza("─".repeat(Math.max(0, dentro - 1 - larguraDe(titulo))) + "┐");
  const corpo = Array.from({ length: altura }, (_, i) => cinza("│") + encaixar(linhas[i] ?? "", dentro) + cinza("│"));
  return [topo, ...corpo, cinza("└" + "─".repeat(dentro) + "┘")];
}
export function estadoColorido(e: string): string {
  return e === "online" ? verde("● online") : e === "erro" ? vinho("● erro") : e === "reiniciando" || e === "iniciando" ? ambar(`● ${e}`) : cinza("● parado");
}

// ---------- serviços e abas ----------
type EstadoDev = "parado" | "iniciando" | "online" | "reiniciando" | "erro";
export const ITENS = [
  { id: "dev", rotulo: "Jogo CSAR", origem: "dev" },
  { id: "tunel", rotulo: "Túnel HTTPS", origem: "túnel" },
  { id: "testes", rotulo: "Validação", origem: "testes" },
] as const;
export const ABAS = ["Console", "Erros", "Processos", "Salas", "Sistema"] as const;
export type Ajuste = { servicos?: string[]; rotulo?: string; abrir?: boolean };
export function ajusteDoProjeto(root: string): Ajuste {
  try { const j = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))?.fgdIniciador; return j && typeof j === "object" ? j : {}; } catch { return {}; }
}
export function itensDoProjeto(a: Ajuste = {}) {
  return ITENS.filter((i) => i.id === "dev" || !Array.isArray(a.servicos) || a.servicos.includes(i.id)).map((i) => (i.id === "dev" && a.rotulo ? { ...i, rotulo: a.rotulo } : i));
}

class Iniciador {
  root: string; projeto: string; porta: number; portaFixa: boolean; log: RegistroDeLog; npm: string | null;
  estado: EstadoDev = "parado"; filho: ChildProcess | null = null; pid: number | null = null; inicio = 0; onlineDesde = 0;
  reinicios = 0; seguidas = 0; pedidoParar = false; nossos = new Map<number, number>(); arvore: Proc[] = []; raizAnterior: number | null = null;
  cpuAntes = new Map<number, number>(); medidoEm = 0; cpus = new Map<number, number>();
  linhas: { t: string; n: string; o: string }[] = []; aviso = "";
  sel = 0; aba = 0; resultados = new Map<string, number>(); tarefa: ChildProcess | null = null; nomeTarefa = "";
  timerReinicio: ReturnType<typeof setTimeout> | undefined; saindo = false;
  cpuComputador = cpuDoComputador(); usoComputador = 0;
  tunel: Tunel; monitor: MonitorSalas; inv: ReturnType<typeof inventariar>;
  ajuste: Ajuste; itens: ReturnType<typeof itensDoProjeto>; abriu = false;
  reqsServidas = 0;

  constructor(root: string) {
    this.root = root; this.projeto = basename(root); this.log = new RegistroDeLog(root); this.npm = acharNpm();
    this.ajuste = ajusteDoProjeto(root); this.itens = itensDoProjeto(this.ajuste);
    const p = portaDoProjeto(root);
    this.porta = p.porta; this.portaFixa = p.fixa;
    this.inv = inventariar(root);
    this.tunel = new Tunel(() => this.porta, (t) => this.anotar(t, "túnel"), (pid) => this.matarArvore(pid));
    this.monitor = new MonitorSalas(() => this.agendarDesenho());
  }
  tem(id: string) { return this.itens.some((i) => i.id === id); }
  posicao(id: string) { return Math.max(0, this.itens.findIndex((i) => i.id === id)); }
  get endereco() { return `http://127.0.0.1:${this.porta}`; }

  anotar(texto: string, origem = "dev") {
    for (const bruta of String(texto).split(/\r?\n/)) {
      if (!bruta.trim()) continue;
      if (origem === "dev") { const anunciada = portaAnunciada(bruta); if (anunciada) this.porta = anunciada; }
      const t = origem === "túnel" && /trycloudflare\.com/.test(bruta) ? bruta : limparLinha(bruta);
      this.log.escrever(`[${origem}] ${bruta}`);
      this.linhas.push({ t, n: nivelDaLinha(t), o: origem });
      if (this.linhas.length > LINHAS_NA_MEMORIA) this.linhas.shift();
    }
    this.agendarDesenho();
  }
  avisar(t: string) { this.aviso = t; this.log.escrever(`[iniciador] ${t}`); this.desenhar(); }

  async iniciar() {
    if (this.filho) return this.avisar("O servidor CSAR já está ligado.");
    if (!this.npm) return this.avisar("Não achei o npm deste Node. Reinstale o Node.js (LTS).");
    if (this.portaFixa && await portaEmUso(this.porta)) {
      const dono = await donoDaPorta(this.porta);
      this.estado = "erro";
      return this.avisar(`A porta ${this.porta} já está em uso${dono ? ` por ${dono}` : ""}. Feche esse programa e tecle [1].`);
    }
    clearTimeout(this.timerReinicio);
    this.pedidoParar = false; this.estado = "iniciando"; this.inicio = Date.now(); this.onlineDesde = 0;
    const filho = spawn(process.execPath, [this.npm, "run", "dev"], { cwd: this.root, shell: false, windowsHide: true,
      detached: process.platform !== "win32", env: { ...process.env, FORCE_COLOR: "0", FGD_PORTA: String(this.porta) }, stdio: ["ignore", "pipe", "pipe"] });
    this.filho = filho; this.pid = filho.pid ?? null; this.raizAnterior = this.pid; this.arvore = []; this.medidoEm = 0;
    filho.stdout?.on("data", (b) => this.anotar(String(b)));
    filho.stderr?.on("data", (b) => this.anotar(String(b)));
    filho.on("error", (e) => this.anotar(`erro ao iniciar: ${e.message}`, "iniciador"));
    filho.on("exit", (code) => this.aoSair(filho, code));
    this.avisar(`Iniciando servidor local em ${this.endereco}...`);
  }
  async aoSair(filho: ChildProcess, code: number | null) {
    if (this.filho !== filho) return;
    this.filho = null; this.pid = null; this.onlineDesde = 0;
    await this.matarSobras();
    if (this.pedidoParar || this.saindo) { this.estado = "parado"; return this.avisar("Servidor CSAR parado."); }
    this.seguidas++;
    const espera = esperaDoReinicio(this.seguidas);
    if (espera === null) { this.estado = "erro"; return this.avisar(`O servidor caiu ${MAX_REINICIOS} vezes seguidas (código ${code}). Veja Erros e tecle [1].`); }
    this.reinicios++; this.estado = "reiniciando";
    this.avisar(`Servidor caiu (código ${code}). Vigia: religando em ${espera / 1000} s (${this.seguidas}/${MAX_REINICIOS}).`);
    this.timerReinicio = setTimeout(() => { if (!this.pedidoParar) this.iniciar(); }, espera);
  }
  async matarArvore(pid: number) {
    if (process.platform === "win32") await rodar(join(process.env.SystemRoot || "C:\\Windows", "System32", "taskkill.exe"), ["/PID", String(pid), "/T", "/F"]);
    else { try { process.kill(-pid, "SIGTERM"); } catch { try { process.kill(pid, "SIGTERM"); } catch { /* já saiu */ } } }
  }
  async matarSobras() {
    const raiz = this.raizAnterior;
    if (raiz === null) return;
    if (process.platform !== "win32") { await this.matarArvore(raiz); }
    else {
      const foto = await fotoDosProcessos();
      if (!foto) return;
      for (const pid of sobrasNossas(foto, this.nossos, raiz, this.inicio)) await this.matarArvore(pid);
    }
    this.nossos.clear(); this.arvore = []; this.raizAnterior = null;
  }
  async parar() {
    clearTimeout(this.timerReinicio);
    this.pedidoParar = true; this.seguidas = 0;
    if (!this.filho) { this.estado = "parado"; await this.matarSobras(); return this.avisar("O servidor já está parado."); }
    this.avisar("Parando servidor CSAR...");
    const f = this.filho;
    await new Promise<void>((ok) => { f.once("exit", () => ok()); if (f.pid) this.matarArvore(f.pid); setTimeout(ok, 8000); });
  }
  async reiniciar() { await this.parar(); this.seguidas = 0; await this.iniciar(); }

  async medir() {
    if (this.filho && this.estado !== "online" && await portaEmUso(this.porta)) {
      this.estado = "online"; this.onlineDesde = Date.now();
      this.avisar(`Online em ${this.endereco}`);
      if (this.ajuste.abrir && !this.abriu) { this.abriu = true; this.abrir(); }
    }
    if (this.estado === "online") {
      if (this.onlineDesde && Date.now() - this.onlineDesde > ESTAVEL_MS) this.seguidas = 0;
      try {
        const r = await fetch(`${this.endereco}/api/health`, { signal: AbortSignal.timeout(1500) });
        if (r.ok) { const j: any = await r.json(); this.reqsServidas = Number(j.requests) || this.reqsServidas; }
      } catch { /* sem bloqueio */ }
    }
    if (!this.pid) { this.arvore = []; return; }
    const foto = await fotoDosProcessos();
    if (!foto || !this.pid) return;
    const agora = Date.now(), parede = this.medidoEm ? agora - this.medidoEm : 0, n = cpus().length || 1;
    this.arvore = arvoreDe(foto, this.pid);
    for (const p of this.arvore) {
      if (p.criado !== undefined) this.nossos.set(p.pid, p.criado);
      this.cpus.set(p.pid, cpuPct(this.cpuAntes.get(p.pid) ?? p.cpuMs, p.cpuMs, parede, n));
      this.cpuAntes.set(p.pid, p.cpuMs);
    }
    this.medidoEm = agora;
  }
  medirComputador() {
    const agora = cpuDoComputador();
    this.usoComputador = usoEntre(this.cpuComputador, agora); this.cpuComputador = agora;
  }
  async alternarTunel() {
    if (this.tunel.ligado) return this.tunel.desligar();
    if (this.estado !== "online") return this.avisar("Ligue o jogo antes ([1]): o túnel expõe o servidor local via HTTPS.");
    this.sel = this.posicao("tunel"); this.aba = 0;
    await this.tunel.ligar();
  }
  tarefaNpm(nome: string, args: string[]): Promise<number> {
    return new Promise((ok) => {
      if (!this.npm) { this.avisar("Não achei o npm deste Node."); return ok(1); }
      this.anotar(`$ npm ${args.join(" ")}`, nome);
      const t = spawn(process.execPath, [this.npm, ...args], { cwd: this.root, shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0" } });
      this.tarefa = t; this.nomeTarefa = nome;
      t.stdout?.on("data", (b) => this.anotar(String(b), nome));
      t.stderr?.on("data", (b) => this.anotar(String(b), nome));
      t.on("error", (e) => this.anotar(e.message, nome));
      t.on("close", (code) => { this.tarefa = null; this.nomeTarefa = ""; ok(code ?? 1); });
    });
  }
  async rodarTarefa(nome: string, passos: () => Promise<number>, id: string): Promise<number> {
    if (this.tarefa) { this.avisar(`Espere: ${this.nomeTarefa} ainda está rodando.`); return 1; }
    this.sel = this.posicao(id); this.aba = 0; this.resultados.delete(id);
    this.avisar(`${nome}: rodando...`);
    const code = await passos();
    this.resultados.set(id, code);
    this.avisar(code === 0 ? `${nome}: tudo OK.` : `${nome}: falhou (código ${code}). Veja o console.`);
    return code;
  }
  async saude() {
    for (const rota of ["/api/health", "/"]) {
      try {
        const ini = Date.now();
        const r = await fetch(this.endereco + rota, { signal: AbortSignal.timeout(8_000), redirect: "manual" });
        if (r.status === 404 && rota !== "/") continue;
        return this.avisar(`Saúde: ${rota} respondeu ${r.status} em ${Date.now() - ini} ms | MQTT: ${this.monitor.status} (${this.monitor.broker}).`);
      } catch { /* tenta próxima */ }
    }
    this.avisar(`Saúde: ${this.endereco} não respondeu. Se parado, tecle [1].`);
  }
  abrir() {
    const [exe, args] = process.platform === "win32" ? [join(process.env.SystemRoot || "C:\\Windows", "explorer.exe"), [this.endereco]]
      : process.platform === "darwin" ? ["open", [this.endereco]] : ["xdg-open", [this.endereco]];
    try { spawn(exe as string, args as string[], { shell: false, detached: true, stdio: "ignore", windowsHide: true }).unref(); this.avisar(`Abrindo ${this.endereco} no navegador.`); }
    catch { this.avisar(`Abra manualmente: ${this.endereco}`); }
  }

  agendado = false;
  agendarDesenho() { if (this.agendado) return; this.agendado = true; setTimeout(() => { this.agendado = false; this.desenhar(); }, 120); }

  estadoDo(id: string): string {
    const r = this.resultados.get(id);
    if (id === "dev") return estadoColorido(this.estado);
    if (id === "tunel") return this.tunel.ligado ? (this.tunel.link ? verde("● ligado") : ambar("● ligando")) : cinza("● desligado");
    if (this.nomeTarefa === id) return ambar("● rodando");
    return r === undefined ? cinza("-") : r === 0 ? verde("● ok") : vinho("● falhou");
  }

  conteudoDaAba(largura: number, altura: number): string[] {
    const pinta = (l: { t: string; n: string }) => (l.n === "erro" ? vinho : l.n === "aviso" ? ambar : (t: string) => t)(encaixar(l.t, largura));
    const abaAtual = ABAS[this.aba];

    if (abaAtual === "Processos") {
      const mem = this.arvore.reduce((s, p) => s + p.mem, 0), cpu = this.arvore.reduce((s, p) => s + (this.cpus.get(p.pid) ?? 0), 0);
      const linhas: string[][] = this.pid ? [[negrito("csar (dev)"), String(this.pid), `${cpu.toFixed(1)} %`, tamanho(mem),
        this.onlineDesde ? duracao(Date.now() - this.onlineDesde) : "-", String(this.reinicios)]] : [];
      for (const p of this.arvore.filter((x) => x.pid !== this.pid).sort((a, b) => b.mem - a.mem).slice(0, Math.max(0, altura - 6)))
        linhas.push([cinza(`└ ${p.nome.replace(/\.exe$/i, "")}`), String(p.pid), `${(this.cpus.get(p.pid) ?? 0).toFixed(1)} %`, tamanho(p.mem), "", ""]);
      return tabela([
        { titulo: "nome", largura: 12 }, { titulo: "pid", largura: 6 }, { titulo: "cpu", largura: 7 },
        { titulo: "memória", largura: 8 }, { titulo: "ligado há", largura: 9 }, { titulo: "reinícios", largura: 9 },
      ], linhas, "nenhum processo").split("\n");
    }

    if (abaAtual === "Salas") {
      const salas = this.monitor.listaSalas();
      const st = this.monitor.status === "online" ? verde("● conectado") : this.monitor.status === "conectando" ? ambar("● conectando") : vinho("● offline");
      const cab = `${cinza("Broker MQTT:")} ${ouroClaro(this.monitor.broker)}   ${st}   ${cinza("Salas:")} ${ouroClaro(String(salas.length))}   ${cinza("Jogadores:")} ${ciano(String(this.monitor.totalJogadores()))}`;
      const linhas = salas.slice(0, Math.max(0, altura - 7)).map((s) => [
        ouroClaro(s.code), s.name, s.host, `${s.players}/${s.maxPlayers}`, s.hasPassword ? ambar("Sim") : cinza("Não"), verde(s.status),
      ]);
      const tab = tabela([
        { titulo: "código", largura: 7 }, { titulo: "sala", largura: 18 }, { titulo: "anfitrião", largura: 13 },
        { titulo: "jog.", largura: 5 }, { titulo: "senha", largura: 5 }, { titulo: "status", largura: 8 },
      ], linhas, "nenhuma sala pública ativa agora").split("\n");
      return [cab, "", ...tab];
    }

    if (abaAtual === "Sistema") {
      const mem = this.arvore.reduce((s, p) => s + p.mem, 0);
      const kv = (k: string, v: string) => `${cinza(encaixar(k, 22))} ${ouroClaro(v)}`;
      return [
        ouro(negrito("CS:AR 3D FPS — Arquitetura & Inventário Real")),
        "",
        kv("Produção:", "https://csar.fgdhub.com (Cloudflare Pages / Netlify)"),
        kv("Modo do projeto:", "100% Estático (HTML5, CSS3, JS modular, WebGL Three.js)"),
        kv("Banco / Contas:", "Sem BD próprio (codinome local + salas em tempo real MQTT WSS)"),
        kv("Service Worker:", this.inv.sw),
        kv("Modelos 3D (.glb):", `${this.inv.glb.qtd} arquivo(s) · ${tamanho(this.inv.glb.bytes)}`),
        kv("Áudios (.mp3):", `${this.inv.mp3.qtd} faixa(s) · ${tamanho(this.inv.mp3.bytes)}`),
        kv("Fundos (.webp):", `${this.inv.webp.qtd} imagem(ns) · ${tamanho(this.inv.webp.bytes)}`),
        kv("Código (JS + CSS):", `${this.inv.js.qtd} JS + ${this.inv.css.qtd} CSS · ${tamanho(this.inv.js.bytes + this.inv.css.bytes)}`),
        kv("Peso total assets:", tamanho(this.inv.totalBytes)),
        kv("Requisições sessão:", String(this.reqsServidas)),
        kv("Memória servidor:", this.pid ? tamanho(mem) : "parado"),
        kv("Log do iniciador:", ".fgd\\logs\\iniciador.log"),
        "",
        cinza("Desenvolvido por FGDeveloper's · https://fgdhub.com"),
      ];
    }

    const item = this.itens[this.sel];
    if (!item) return [cinza("(nenhum serviço selecionado)")];
    const vis = abaAtual === "Erros" ? this.linhas.filter((l) => l.n !== "info")
      : this.linhas.filter((l) => l.o === item.origem || (item.id === "dev" && l.o === "iniciador"));
    if (!vis.length) {
      if (abaAtual === "Erros") return [cinza("Nenhum erro ou aviso.")];
      if (item.id === "tunel") return [
        cinza("Enter ou [T] liga um link temporário HTTPS (*.trycloudflare.com)."),
        cinza("Ideal para testar a câmera do CSAR no celular (iOS/Android exigem HTTPS)."),
      ];
      return [cinza("(nada ainda: Enter executa este serviço)")];
    }
    return vis.slice(-altura).map(pinta);
  }

  desenhar() {
    if (this.saindo) return;
    const L = Math.max(72, process.stdout.columns || 120), A = Math.max(20, process.stdout.rows || 36);
    const topo = `${ouro("◆")} ${ouroClaro(negrito("FGD"))} ${cinza("·")} ${negrito(this.projeto)} ${cinza("· Desenvolvido por FGDeveloper's")}`;
    const out: string[] = [topo + " ".repeat(Math.max(1, L - larguraDe(topo) - larguraDe(VERSAO) - 1)) + cinza(VERSAO)];
    const altura = A - 9, esq = 30, dir = L - esq - 2;
    const servicos = this.itens.map((it, i) => `${i === this.sel ? ouro("›") : " "} ${i === this.sel ? negrito(encaixar(it.rotulo, 14)) : encaixar(it.rotulo, 14)} ${this.estadoDo(it.id)}`);
    const abas = ABAS.map((a, i) => (i === this.aba ? ouro(negrito(` ${a} `)) : cinza(` ${a} `))).join(cinza("│"));
    const ladoE = caixa("SERVIÇOS", esq, altura, servicos), ladoD = caixa(abas, dir, altura, this.conteudoDaAba(dir - 2, altura));
    for (let i = 0; i < ladoE.length; i++) out.push(ladoE[i] + " " + ladoD[i]);

    const mem = this.arvore.reduce((s, p) => s + p.mem, 0), cpu = this.arvore.reduce((s, p) => s + (this.cpus.get(p.pid) ?? 0), 0);
    const ate = this.tunel.ate ? new Date(this.tunel.ate).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
    const s = (r: string, v: string) => `${cinza(r)} ${ouroClaro(v)}`;
    const mqttResumo = this.monitor.status === "online"
      ? `${this.monitor.salas.size} sala(s) · ${this.monitor.totalJogadores()} jog.`
      : this.monitor.status;

    out.push(" " + [
      s("CPU PC", `${this.usoComputador.toFixed(0)} %`),
      s("dev", this.pid ? `${cpu.toFixed(1)} % · ${tamanho(mem)}` : "-"),
      s("MQTT", mqttResumo),
      s("site", this.endereco),
    ].join(cinza("   ")));
    out.push(" " + (this.tunel.link ? s("túnel", `${this.tunel.link}  até ${ate}`) : s("túnel", "desligado (tecle T p/ celular HTTPS)")));
    const t = (k: string, d: string) => `${ouro(k)} ${cinza(d)}`;
    out.push(" " + [t("↑↓", "serviço"), t("←→", "aba"), t("Enter", "liga/roda"), t("[1]", "iniciar"), t("[2]", "parar"), t("[3]", "reiniciar")].join("  "));
    out.push(" " + [t("[T]", "túnel"), t("[A]", "abrir"), t("[S]", "saúde"), t("[Q]", "sair")].join("  "));
    out.push(this.aviso ? ` ${encaixar(this.aviso, L - 2)}` : "");
    process.stdout.write("\x1b[H\x1b[2J" + out.join("\n"));
  }

  async acionar() {
    const id = this.itens[this.sel]?.id;
    if (!id) return;
    if (id === "dev") return this.filho ? this.parar() : this.iniciar();
    if (id === "tunel") return this.alternarTunel();
    if (id === "testes") return this.rodarTarefa("Validação", () => this.tarefaNpm("testes", ["test"]), "testes");
  }

  async tecla(k: string) {
    this.aviso = "";
    switch (k.toLowerCase()) {
      case "cima": this.sel = (this.sel + this.itens.length - 1) % this.itens.length; return this.desenhar();
      case "baixo": this.sel = (this.sel + 1) % this.itens.length; return this.desenhar();
      case "esquerda": this.aba = (this.aba + ABAS.length - 1) % ABAS.length; return this.desenhar();
      case "direita": this.aba = (this.aba + 1) % ABAS.length; return this.desenhar();
      case "enter": return this.acionar();
      case "1": return this.iniciar();
      case "2": return this.parar();
      case "3": return this.reiniciar();
      case "t": return this.alternarTunel();
      case "a": return this.abrir();
      case "s": return this.saude();
      case "q": case "\u0003": return this.sair();
      default: return this.desenhar();
    }
  }

  async sair() {
    if (this.saindo) return;
    this.avisar("Desligando tudo o que este iniciador abriu...");
    this.saindo = true; this.pedidoParar = true; clearTimeout(this.timerReinicio);
    this.monitor.parar();
    await this.tunel.desligar();
    if (this.tarefa?.pid) await this.matarArvore(this.tarefa.pid);
    if (this.filho?.pid) await this.matarArvore(this.filho.pid);
    await this.matarSobras();
    this.log.escrever("[iniciador] saiu");
    process.stdout.write(COR ? "\x1b[0m\x1b[H\x1b[2J" : "\n");
    process.exit(0);
  }
}

export function raizDoProjeto(arquivo: string, cwd = process.cwd()): string {
  if (existsSync(join(cwd, "package.json")) && existsSync(join(cwd, "INICIAR.bat"))) return resolve(cwd);
  return resolve(dirname(arquivo), "..");
}

async function principal() {
  const i = process.argv.indexOf("--raiz");
  const argRaiz = i > 0 ? process.argv[i + 1] : undefined;
  const root = argRaiz ? resolve(argRaiz) : raizDoProjeto(fileURLToPath(import.meta.url));
  if (!existsSync(join(root, "package.json"))) { console.error("package.json não encontrado na raiz."); process.exit(1); }
  const ini = new Iniciador(root);
  if (process.argv.includes("--conferir")) {
    console.log(`${VERSAO} ok: ${ini.projeto}, porta ${ini.porta}, npm ${ini.npm ? "encontrado" : "NÃO encontrado"}, ${ini.inv.glb.qtd} GLBs, ${ini.inv.mp3.qtd} áudios.`);
    process.exit(ini.npm ? 0 : 1);
  }
  ini.log.escrever(`[iniciador] ${VERSAO} em ${root} (Node ${process.version})`);
  ini.monitor.iniciar();
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (k: string) => { ini.tecla(lerTecla(k)); });
  process.on("SIGINT", () => ini.sair());
  process.on("SIGTERM", () => ini.sair());
  process.on("SIGHUP", () => ini.sair());
  process.stdin.on("end", () => ini.sair());
  process.stdout.on("resize", () => ini.desenhar());
  const ciclo = async () => { ini.medirComputador(); await ini.medir().catch(() => {}); ini.desenhar(); };
  setInterval(ciclo, 2500);
  ini.desenhar();
  await ini.iniciar();
}

const mesmo = (a: string, b: string) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && mesmo(resolve(process.argv[1]), fileURLToPath(import.meta.url))) principal();
