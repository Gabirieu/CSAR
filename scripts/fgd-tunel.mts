// Túnel do iniciador (tecla T ou "Túnel HTTPS" na lista): gera link temporário HTTPS (*.trycloudflare.com)
// para testar o CSAR no celular com câmera liberada (WebRTC/getUserMedia exige HTTPS fora de localhost).
// Desenvolvido por FGDeveloper's.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";

export const PRAZO_TUNEL_MIN = 60;
const PRIVADO = /^\/(\.git|\.fgd|old|scripts)(\/|$)/;
const API_LIVRE = /^\/api\/health$/;
const HOST_DO_TUNEL = /^(?!api\.)[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com$/;

export function caminhoNormalizado(caminho: string): string | null {
  if (!caminho.startsWith("/") || caminho.includes("\\")) return null;
  try {
    const u = new URL(caminho.replace(/\/{2,}/g, "/"), "http://porteiro");
    return u.pathname.replace(/\/{2,}/g, "/") + u.search;
  } catch { return null; }
}

export function liberadoNoTunel(metodo: string, caminho: string): boolean {
  if (metodo !== "GET" && metodo !== "HEAD") return false;
  let c: string;
  try { c = decodeURIComponent(caminho.split("?")[0] ?? "/").toLowerCase(); } catch { return false; }
  if (c.includes("..") || c.includes("\\") || c.includes("//") || PRIVADO.test(c)) return false;
  if (c === "/api" || c.startsWith("/api/")) return API_LIVRE.test(c);
  return true;
}

export function hostAceito(host: string, hostDoTunel: string, portaPorteiro: number): boolean {
  const h = host.trim().toLowerCase();
  return h === `127.0.0.1:${portaPorteiro}` || (hostDoTunel !== "" && h === hostDoTunel && HOST_DO_TUNEL.test(h));
}

export function linkDoTunel(linha: string): string | null {
  const m = /https:\/\/((?!api\.)[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com)\b/.exec(linha);
  return m ? `https://${m[1]}` : null;
}

export function acharCloudflared(env: Record<string, string | undefined> = process.env): string | null {
  const exe = process.platform === "win32" ? "cloudflared.exe" : "cloudflared";
  const sep = process.platform === "win32" ? ";" : ":";
  const pastas = (d: string) => { try { return readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };
  const candidatos = String(env.PATH ?? env.Path ?? "").split(sep).filter(Boolean).map((d) => join(d.replace(/^"|"$/g, ""), exe));
  for (const pf of [env.ProgramFiles, env["ProgramFiles(x86)"]]) if (pf) candidatos.push(join(pf, "cloudflared", exe));
  if (env.LOCALAPPDATA) candidatos.push(join(env.LOCALAPPDATA, "Microsoft", "WinGet", "Links", exe));
  for (const base of [env.APPDATA && join(env.APPDATA, "xdg.config", ".wrangler", "cloudflared"), env.HOME && join(env.HOME, ".config", ".wrangler", "cloudflared")]) {
    if (!base) continue;
    const versoes = pastas(base).filter((n) => /^\d+\.\d+\.\d+$/.test(n)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const v of versoes) candidatos.push(join(base, v, exe));
  }
  return candidatos.find((c) => existsSync(c)) ?? null;
}

type Aviso = (texto: string) => void;

export class Tunel {
  link = ""; ate = 0; processo: ChildProcess | null = null; porteiro: http.Server | null = null; timer: ReturnType<typeof setTimeout> | undefined;
  portaDev: () => number; anotar: Aviso; matar: (pid: number) => Promise<void>;
  constructor(portaDev: () => number, anotar: Aviso, matar: (pid: number) => Promise<void>) { this.portaDev = portaDev; this.anotar = anotar; this.matar = matar; }
  get ligado() { return !!this.processo; }

  private abrirPorteiro(): Promise<number> {
    return new Promise((ok, falha) => {
      const servidor = http.createServer((req, res) => {
        const porta = (servidor.address() as { port: number }).port;
        const host = this.link ? new URL(this.link).host : "";
        const caminho = caminhoNormalizado(req.url ?? "/");
        if (!caminho || !hostAceito(String(req.headers.host ?? ""), host, porta) || !liberadoNoTunel(req.method ?? "", caminho)) {
          res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" });
          return res.end("Não encontrado.");
        }
        if (caminho.split("?")[0] === "/robots.txt") {
          res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" });
          return res.end("User-agent: *\nDisallow: /\n");
        }
        const ida = http.request({ host: "127.0.0.1", port: this.portaDev(), path: caminho, method: req.method,
          headers: { ...req.headers, host: `127.0.0.1:${this.portaDev()}`, "x-forwarded-host": host } }, (volta) => {
          res.writeHead(volta.statusCode ?? 502, { ...volta.headers, "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" });
          volta.pipe(res);
        });
        ida.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end("O site do projeto não respondeu."); });
        req.pipe(ida);
      });
      servidor.on("error", falha);
      servidor.listen(0, "127.0.0.1", () => { this.porteiro = servidor; ok((servidor.address() as { port: number }).port); });
    });
  }

  async ligar(prazoMin = PRAZO_TUNEL_MIN): Promise<void> {
    if (this.processo) return this.anotar(`O túnel já está ligado: ${this.link || "esperando o link"}.`);
    const exe = acharCloudflared();
    if (!exe) return this.anotar('Não achei o cloudflared. Instale com: winget install --id Cloudflare.cloudflared');
    const porta = await this.abrirPorteiro();
    const p = spawn(exe, ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${porta}`], { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    this.processo = p;
    const ler = (b: Buffer) => {
      for (const linha of String(b).split(/\r?\n/)) {
        if (!linha.trim()) continue;
        const link = linkDoTunel(linha);
        if (link && !this.link) { this.link = link; this.anotar(`Link HTTPS mobile: ${link} (câmera liberada).`); }
        else if (/ERR|error/i.test(linha)) this.anotar(linha.replace(/^\S+\s+/, ""));
      }
    };
    p.stdout?.on("data", ler);
    p.stderr?.on("data", ler);
    p.on("exit", () => { if (this.processo === p) this.limpar("O túnel caiu."); });
    this.ate = Date.now() + prazoMin * 60_000;
    this.timer = setTimeout(() => void this.desligar(`Prazo de ${prazoMin} min acabou: túnel desligado.`), prazoMin * 60_000);
    this.anotar(`Ligando o túnel HTTPS (prazo de ${prazoMin} min)...`);
  }

  private limpar(aviso: string) {
    clearTimeout(this.timer);
    this.porteiro?.close(); this.porteiro = null; this.processo = null; this.link = ""; this.ate = 0;
    this.anotar(aviso);
  }
  async desligar(aviso = "Túnel desligado."): Promise<void> {
    const p = this.processo;
    if (!p) return;
    this.processo = null;
    if (p.pid) await this.matar(p.pid);
    this.limpar(aviso);
  }
}
