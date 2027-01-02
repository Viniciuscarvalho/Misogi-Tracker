import type { Estado } from "./dominio";
import { aplicarPlano, comMudancas, existe, feitosDoPlano, lerPlano, mudancas, type PlanoGuardado } from "./plano";

/** A ligação deste aparelho com o plano no servidor. Fica fora do Estado para o código não ir nas cópias. */
export interface Conexao {
  codigo: string;
  /** O que estava feito na última conversa com o servidor. */
  base: string[];
  /** Quando foi, em milissegundos. */
  em: number;
}

const CHAVE = "misogi.plano.v1";

export function lerConexao(): Conexao | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    return c && typeof c.codigo === "string" && Array.isArray(c.base) ? c : null;
  } catch {
    return null;
  }
}
const guardar = (c: Conexao) => localStorage.setItem(CHAVE, JSON.stringify(c));
export const esquecerConexao = () => localStorage.removeItem(CHAVE);

/** Aceita o endereço inteiro ou só o código, mesmo com espaços e quebras que a cópia trouxe. */
export const codigoDe = (texto: string): string | null =>
  /[0-9a-f]{40}/.exec(texto.toLowerCase().replace(/[\s\u00ad\u200b-\u200d\u2060\ufeff]/g, ""))?.[0] ?? null;
export const enderecoDoPlano = (codigo: string) => `${location.origin}/claude/${codigo}/mcp`;

export class SemPlano extends Error {}

async function conversar(codigo: string, acao: string, corpo: unknown): Promise<Response> {
  const r = await fetch(`./plano/${acao}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${codigo}` },
    body: JSON.stringify(corpo),
  });
  if (r.status === 404) throw new SemPlano();
  if (!r.ok) throw new Error(`plano ${r.status}`);
  return r;
}

let ultima: Promise<unknown> = Promise.resolve();

/** Uma conversa por vez: cada uma parte do que a anterior deixou. */
function emFila<T>(f: () => Promise<T>): Promise<T> {
  const esta = ultima.then(f);
  ultima = esta.catch(() => {});
  return esta;
}

/** Leva os checks daqui e traz o plano como está. Devolve `false` se não há plano ligado. */
export const sincronizar = (
  ler: () => Estado | null,
  mudar: (f: (e: Estado) => Estado) => void,
  novoCodigo?: string,
): Promise<boolean> =>
  emFila(async () => {
    const c = novoCodigo ? { codigo: novoCodigo, base: [], em: 0 } : lerConexao();
    const antes = ler();
    if (!c || !antes) return false;
    const enviados = feitosDoPlano(antes);
    // Sem plano aqui (outra cópia restaurada, outro ano), a falta de checks não é um pedido para apagá-los.
    const levar = antes.plano && !novoCodigo ? mudancas(c.base, enviados) : {};
    const bruto = (await (await conversar(c.codigo, "sincronizar", { mudancas: levar })).json()) as PlanoGuardado;
    const recebido = { plano: lerPlano(bruto.plano), feitos: bruto.feitos };
    // Desligou enquanto a resposta vinha: nada volta.
    if (!novoCodigo && lerConexao()?.codigo !== c.codigo) return false;
    // O que foi marcado durante a conversa continua marcado e vai na próxima.
    mudar((e) =>
      aplicarPlano(e, { ...recebido, feitos: comMudancas(recebido.feitos, mudancas(enviados, feitosDoPlano(e))) }),
    );
    // Os checks de itens retirados do plano ficam só no servidor; aqui eles pareceriam desmarcados.
    guardar({
      codigo: c.codigo,
      base: recebido.feitos.filter((f) => existe(recebido.plano, f)).sort(),
      em: Date.now(),
    });
    return true;
  });

export const apagarNoServidor = (c: Conexao): Promise<void> =>
  emFila(async () => {
    await conversar(c.codigo, "apagar", null).catch((e) => {
      if (!(e instanceof SemPlano)) throw e;
    });
    esquecerConexao();
  });
