/**
 * O conector do Claude: um servidor MCP pequeno, sem sessão, com três ferramentas sobre um único plano.
 * Fala as versões com `initialize`. Um cliente mais novo recebe 400 e, pela especificação, volta para elas.
 */
import { comMudancas, existe, lerPlano, type Plano, type PlanoGuardado, PlanoInvalido } from "../src/plano";

export interface Guarda {
  ler(): Promise<PlanoGuardado | null>;
  gravar(g: PlanoGuardado): Promise<void>;
}

const VERSOES = ["2025-11-25", "2025-06-18", "2025-03-26"];

const INSTRUCOES =
  "Guarda o plano de estudo da pessoa, que aparece no app Misogi no celular. Antes de mudar qualquer coisa, chame ver_plano. " +
  "Ao mudar textos, datas ou ordem, mantenha o id de cada item: é ele que liga o item ao que já foi marcado como feito. " +
  "Os checks feitos no celular aparecem em ver_plano, e o que mudar aqui chega ao celular quando o app for aberto.";

const texto = (description: string) => ({ type: "string", description });
const PLANO = {
  type: "object",
  required: ["titulo", "area", "semanas"],
  properties: {
    titulo: texto("Nome curto, até 60 caracteres."),
    area: { type: "string", enum: ["misogi", "profissional", "pessoal", "saude", "financeiro"] },
    minimo: texto('O que já conta num dia ruim, como "25 minutos".'),
    semanas: {
      type: "array",
      description: "Em ordem, sem sobrepor datas, todas no mesmo ano.",
      items: {
        type: "object",
        required: ["inicio", "fim", "itens"],
        properties: {
          inicio: texto("AAAA-MM-DD"),
          fim: texto("AAAA-MM-DD"),
          itens: {
            type: "array",
            items: {
              type: "object",
              required: ["id", "texto"],
              properties: {
                id: texto("Único e estável: letras minúsculas, números e hífen."),
                rotulo: texto('Tipo do item, como "Estudo".'),
                texto: texto("Até 300 caracteres."),
              },
            },
          },
        },
      },
    },
    fases: {
      type: "array",
      description:
        "Os meses do plano, cada um com título e objetivo. Toda semana precisa começar dentro de uma fase, e só uma.",
      items: {
        type: "object",
        required: ["periodo", "titulo", "inicio", "fim"],
        properties: {
          periodo: texto("mes-1 a mes-12. Liga a fase às metas com o mesmo período."),
          titulo: texto("Até 60 caracteres."),
          objetivo: texto("Uma frase sobre onde se quer chegar."),
          nome: texto("Opcional. O nome da fase no jogo, até 40 caracteres."),
          chefao: texto("Opcional. O id da meta que libera o prêmio da fase. O prêmio, a pessoa escolhe no app."),
          inicio: texto("AAAA-MM-DD"),
          fim: texto("AAAA-MM-DD"),
        },
      },
    },
    metas: {
      type: "array",
      description: "O que fecha cada mês. Escreva cada texto de modo que faça sentido sozinho, começando por um verbo.",
      items: {
        type: "object",
        required: ["id", "periodo", "texto"],
        properties: {
          id: texto("Único no plano inteiro."),
          periodo: texto("mes-1 a mes-12, trimestre-1 a trimestre-4, semestre-1, semestre-2 ou ano-1."),
          rotulo: texto('Tipo, como "Conversa" ou "Pronto quando".'),
          texto: texto("Até 300 caracteres."),
        },
      },
    },
    rotina: {
      type: "array",
      description: "O que fazer em cada dia da semana, entre a primeira e a última semana.",
      items: {
        type: "object",
        required: ["dias", "texto"],
        properties: {
          dias: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 }, description: "0 é domingo." },
          texto: texto("Até 200 caracteres."),
        },
      },
    },
    jogo: {
      type: "object",
      description: "Opcional. Liga os pontos, a sequência com vidas e os prêmios.",
      required: ["passa", "vidas"],
      properties: {
        passa: { type: "integer", minimum: 0, description: "Pontos para passar de semana." },
        vidas: {
          type: "integer",
          minimum: 0,
          maximum: 10,
          description: "Dias perdidos por fase sem quebrar a sequência.",
        },
        repetir: texto("O que fazer se a semana fechar sem passar, até 120 caracteres."),
      },
    },
    missoes: {
      type: "array",
      description:
        "O que fazer em um dia certo, no máximo uma por dia. É o check do dia; a rotina daquele dia aparece abaixo, como o que vem depois.",
      items: {
        type: "object",
        required: ["dia", "texto"],
        properties: {
          dia: texto("AAAA-MM-DD, dentro de uma semana do plano."),
          texto: texto("Até 300 caracteres. Precisa fazer sentido sozinho e começar por um verbo."),
          pontos: { type: "integer", minimum: 0, description: "Opcional. Quanto a missão vale no jogo." },
          links: {
            type: "array",
            description: "Até 5, como vídeos e artigos.",
            items: {
              type: "object",
              required: ["titulo", "url"],
              properties: { titulo: texto("Até 80 caracteres."), url: texto("Começa com https://.") },
            },
          },
        },
      },
    },
  },
};

const FERRAMENTAS = [
  {
    name: "ver_plano",
    title: "Ver o plano",
    description: "Mostra o plano inteiro, com os ids, e a lista do que já foi feito.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "guardar_plano",
    title: "Guardar o plano",
    description:
      "Troca o plano inteiro pelo enviado. Itens que mantêm o id mantêm o check; os que faltarem saem do celular. Não mexe nas outras metas do app.",
    inputSchema: { type: "object", required: ["plano"], properties: { plano: PLANO } },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "marcar",
    title: "Marcar como feito",
    description:
      "Marca ou desmarca itens. Use o id de um item de semana ou de uma meta. Para a missão ou a rotina de um dia, use dia:AAAA-MM-DD.",
    inputSchema: {
      type: "object",
      required: ["ids", "feito"],
      properties: { ids: { type: "array", items: { type: "string" } }, feito: { type: "boolean" } },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

const VAZIO = "Ainda não há plano guardado. Use guardar_plano.";

async function usar(nome: unknown, args: Record<string, unknown>, guarda: Guarda): Promise<string> {
  const atual = await guarda.ler();
  if (nome === "ver_plano")
    return atual
      ? JSON.stringify({ plano: atual.plano, feitos: atual.feitos.filter((f) => existe(atual.plano, f)) })
      : VAZIO;
  if (nome === "guardar_plano") {
    const plano: Plano = lerPlano(args.plano);
    // Os checks de itens retirados continuam guardados: se o item voltar, o check volta junto.
    await guarda.gravar({ plano, feitos: atual?.feitos ?? [] });
    return `Plano guardado: ${plano.semanas.length} semanas e ${plano.metas.length} metas. Chega ao celular quando o app for aberto.`;
  }
  const { ids, feito } = args;
  if (!atual) throw new PlanoInvalido(VAZIO);
  if (!Array.isArray(ids) || ids.length === 0 || typeof feito !== "boolean")
    throw new PlanoInvalido("Envie ids, uma lista, e feito, true ou false.");
  const estranho = ids.find((i) => typeof i !== "string" || !existe(atual.plano, i));
  if (estranho !== undefined) throw new PlanoInvalido(`"${estranho}" não existe no plano. Nada foi marcado.`);
  const feitos = comMudancas(atual.feitos, Object.fromEntries(ids.map((i) => [i, feito])));
  await guarda.gravar({ ...atual, feitos });
  return feito ? "Marcado como feito." : "Desmarcado.";
}

export async function responderMcp(pedido: Request, guarda: Guarda): Promise<Response> {
  const versao = pedido.headers.get("MCP-Protocol-Version");
  if (versao && !VERSOES.includes(versao)) return new Response(null, { status: 400 });
  const m = (await pedido.json().catch(() => null)) as Record<string, unknown> | null;
  const erro = (code: number, message: string, status = 200) =>
    Response.json({ jsonrpc: "2.0", id: m?.id ?? null, error: { code, message } }, { status });
  if (typeof m !== "object" || m === null || m.jsonrpc !== "2.0" || typeof m.method !== "string")
    return erro(-32600, "Pedido inválido.", 400);
  if (m.id === undefined) return new Response(null, { status: 202 });
  const ok = (result: unknown) => Response.json({ jsonrpc: "2.0", id: m.id, result });
  const params = (m.params ?? {}) as Record<string, unknown>;
  switch (m.method) {
    case "initialize": {
      const pedida = params.protocolVersion as string;
      return ok({
        protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
        capabilities: { tools: {} },
        serverInfo: { name: "misogi", title: "Misogi", version: "1.0.0" },
        instructions: INSTRUCOES,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: FERRAMENTAS });
    case "tools/call": {
      if (!FERRAMENTAS.some((f) => f.name === params.name)) return erro(-32602, "Ferramenta desconhecida.");
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const [text, isError] = await usar(params.name, args, guarda).then(
        (t) => [t, false] as const,
        (e) => {
          if (e instanceof PlanoInvalido) return [e.message, true] as const;
          throw e;
        },
      );
      return ok({ content: [{ type: "text", text }], isError });
    }
    default:
      return erro(-32601, "Método desconhecido.");
  }
}
