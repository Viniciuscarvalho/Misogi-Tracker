// Gerado por publicar/worker.mjs a partir do dist/.
import arquivos from "../build/worker/arquivos.js";
import { comMudancas, type PlanoGuardado } from "../src/plano";
import { responderMcp } from "./mcp";
import { autorizacao, type Chaves, diaNoFuso, type Lembrete, lerLembrete, novasChaves, proximoEnvio } from "./push";

interface Armazenamento {
  get<T>(chave: string): Promise<T | undefined>;
  put(chave: string, valor: unknown): Promise<void>;
  delete(chave: string): Promise<boolean>;
  deleteAll(): Promise<void>;
  setAlarm(quando: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
interface Casa {
  idFromName(nome: string): unknown;
  get(id: unknown): { fetch(url: string | Request, opcoes?: RequestInit): Promise<Response> };
}
interface Ambiente {
  LEMBRETES: Casa;
  PLANOS: Casa;
  /** Só no teste local: um endereço de push de mentira. */
  PUSH_TESTE?: string;
}

const vazio = (status: number) => new Response(null, { status });
const MINUTO = 60_000;

/** Um por aviso de cada aparelho, com o próprio despertador. O objeto "chaves" guarda só a assinatura do app. */
export class Lembretes {
  constructor(
    private ctx: { storage: Armazenamento },
    private env: Ambiente,
  ) {}

  async fetch(pedido: Request): Promise<Response> {
    const s = this.ctx.storage;
    const { pathname, origin } = new URL(pedido.url);
    if (pathname === "/chaves") {
      let chaves = await s.get<Chaves>("chaves");
      if (!chaves) {
        chaves = await novasChaves();
        await s.put("chaves", chaves);
      }
      return Response.json(chaves);
    }
    if (pathname === "/apagar") {
      await s.deleteAlarm();
      await s.deleteAll();
      return vazio(204);
    }
    const corpo = await pedido.json().catch(() => null);
    if (pathname === "/ligar") {
      const novo = lerLembrete(corpo, this.env.PUSH_TESTE);
      if (!novo) return vazio(400);
      await s.put("lembrete", novo);
      await s.put("contato", origin);
      await s.setAlarm(proximoEnvio(Date.now(), novo));
      return vazio(204);
    }
    const lembrete = await s.get<Lembrete>("lembrete");
    if (!lembrete) return vazio(404);
    if (pathname === "/dia") {
      const dia = (corpo as { dia?: unknown } | null)?.dia;
      if (typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia)) await s.put("feito", dia);
      else await s.delete("feito");
      return vazio(204);
    }
    if (pathname === "/teste") return Response.json(await this.enviar(lembrete));
    return vazio(404);
  }

  async alarm(): Promise<void> {
    const s = this.ctx.storage;
    const lembrete = await s.get<Lembrete>("lembrete");
    if (!lembrete) return;
    const agora = Date.now();
    const hoje = diaNoFuso(agora, lembrete.fuso);
    const amanha = () => s.setAlarm(proximoEnvio(agora, lembrete));
    // Passou do último dia: o despertador para. Se o prazo mudar, o app liga de novo ao abrir.
    if (lembrete.ate && hoje > lembrete.ate) return;
    if (lembrete.desde && hoje < lembrete.desde) return amanha();
    // Quem já marcou o dia não precisa de lembrete. E nunca são dois no mesmo dia.
    if ((await s.get("feito")) === hoje || (await s.get("enviado")) === hoje) return amanha();

    const { status } = await this.enviar(lembrete).catch(() => ({ status: 0 }));
    if (status === 404 || status === 410) return s.deleteAll(); // o aparelho saiu: apaga tudo
    const tentativas = ((await s.get<number>("tentativas")) ?? 0) + 1;
    if (status >= 200 && status < 300) {
      await s.put("enviado", hoje);
    } else if (tentativas < 4) {
      await s.put("tentativas", tentativas);
      return s.setAlarm(agora + tentativas * 5 * MINUTO);
    }
    await s.delete("tentativas");
    return amanha();
  }

  private async enviar({ endereco }: Lembrete): Promise<{ status: number; motivo: string }> {
    const casa = this.env.LEMBRETES;
    const chaves = (await (await casa.get(casa.idFromName("chaves")).fetch("https://interno/chaves")).json()) as Chaves;
    const contato = (await this.ctx.storage.get<string>("contato")) ?? "";
    const r = await fetch(endereco, {
      method: "POST",
      headers: {
        Authorization: await autorizacao(endereco, chaves, contato, Date.now()),
        // Depois de quatro horas o lembrete perdeu a graça: melhor não chegar do que chegar de madrugada.
        TTL: String(4 * 3600),
        Urgency: "normal",
        Topic: "misogi",
      },
    });
    const motivo = r.ok ? "" : (await r.text()).slice(0, 200);
    if (motivo) console.warn("push recusado", r.status, motivo);
    return { status: r.status, motivo };
  }
}

/** Um por plano. Quem tem o código lê e escreve; sem ele, não há como achar o objeto. */
export class Planos {
  constructor(private ctx: { storage: Armazenamento }) {}

  async fetch(pedido: Request): Promise<Response> {
    const s = this.ctx.storage;
    const guarda = {
      ler: async () => (await s.get<PlanoGuardado>("plano")) ?? null,
      gravar: (g: PlanoGuardado) => s.put("plano", g),
    };
    const { pathname } = new URL(pedido.url);
    if (pathname === "/mcp") return responderMcp(pedido, guarda);
    if (pathname === "/apagar") {
      await s.deleteAll();
      return vazio(204);
    }
    const corpo = (await pedido.json().catch(() => null)) as { mudancas?: unknown } | null;
    const mudancas = Object.entries(corpo?.mudancas ?? {});
    if (mudancas.length > 1000 || mudancas.some(([id, v]) => id.length > 60 || typeof v !== "boolean"))
      return vazio(400);
    // Lê depois de receber tudo: nada pode mudar o plano entre a leitura e a gravação.
    const atual = await guarda.ler();
    if (!atual) return vazio(404);
    const novo = { ...atual, feitos: comMudancas(atual.feitos, Object.fromEntries(mudancas)) };
    if (mudancas.length > 0) await guarda.gravar(novo);
    return Response.json(novo, { headers: { "Cache-Control": "no-store" } });
  }
}

/** `/plano/…` é do app, com o código no cabeçalho. `/claude/<código>/mcp` é do conector, que só aceita um endereço. */
async function plano(pedido: Request, env: Ambiente): Promise<Response> {
  const { pathname, origin } = new URL(pedido.url);
  const doApp = /^\/plano\/(sincronizar|apagar)$/.exec(pathname);
  const codigo = doApp
    ? /^Bearer ([0-9a-f]{40})$/.exec(pedido.headers.get("Authorization") ?? "")?.[1]
    : /^\/claude\/([0-9a-f]{40})\/mcp$/.exec(pathname)?.[1];
  if (!codigo) return vazio(404);
  if (pedido.method !== "POST") return vazio(405);
  if (doApp && pedido.headers.get("Origin") !== origin) return vazio(403);
  const corpo = await pedido.text();
  if (corpo.length > 200_000) return vazio(413);
  const versao = pedido.headers.get("MCP-Protocol-Version");
  return env.PLANOS.get(env.PLANOS.idFromName(codigo)).fetch(`${origin}/${doApp ? doApp[1] : "mcp"}`, {
    method: "POST",
    body: corpo,
    headers: versao ? { "MCP-Protocol-Version": versao } : {},
  });
}

async function lembrete(pedido: Request, env: Ambiente): Promise<Response> {
  const { pathname, origin } = new URL(pedido.url);
  const casa = env.LEMBRETES;
  if (pathname === "/lembrete/chave" && pedido.method === "GET") {
    const r = await casa.get(casa.idFromName("chaves")).fetch("https://interno/chaves");
    const { publica } = (await r.json()) as Chaves;
    return Response.json({ publica }, { headers: { "Cache-Control": "no-store" } });
  }
  const achado = /^\/lembrete\/([0-9a-f-]{36})\/(ligar|dia|teste|apagar)$/.exec(pathname);
  if (!achado || pedido.method !== "POST") return vazio(404);
  if (pedido.headers.get("Origin") !== origin) return vazio(403);
  const corpo = await pedido.text();
  if (corpo.length > 2000) return vazio(413);
  const objeto = casa.get(casa.idFromName(`aparelho:${achado[1]}`));
  return objeto.fetch(`${origin}/${achado[2]}`, { method: "POST", body: corpo });
}

export default {
  async fetch(pedido: Request, env: Ambiente): Promise<Response> {
    const { pathname } = new URL(pedido.url);
    if (pathname.startsWith("/lembrete/")) return lembrete(pedido, env);
    if (pathname.startsWith("/plano/") || pathname.startsWith("/claude/")) return plano(pedido, env);
    if (pedido.method !== "GET" && pedido.method !== "HEAD") return vazio(405);
    const arquivo = Object.hasOwn(arquivos, pathname)
      ? arquivos[pathname]
      : pathname === "/"
        ? arquivos["/index.html"]
        : undefined;
    if (!arquivo) return new Response("Não encontrado", { status: 404 });
    const corpo = pedido.method === "HEAD" ? null : Uint8Array.from(atob(arquivo.corpo), (c) => c.charCodeAt(0));
    return new Response(corpo, { headers: arquivo.cabecalhos });
  },
};
