/**
 * Um plano com semanas, metas por período e rotina, escrito com o Claude. Vale no app e no servidor.
 * O que está feito é uma lista de ids: o de uma semana, o de uma meta ou `dia:AAAA-MM-DD`, para a rotina daquele dia.
 */
import {
  AREAS,
  type Area,
  anoDe,
  type Dia,
  diaDaSemana,
  type Estado,
  ehDia,
  fimDoMes,
  inicioDoMes,
  mesDe,
  mesesDo,
  periodoDaChave,
} from "./dominio";

export interface ItemDoPlano {
  id: string;
  /** Uma palavra que diz o tipo, como "Estudo". Pode ficar vazia. */
  rotulo: string;
  texto: string;
}
export interface Semana {
  inicio: Dia;
  fim: Dia;
  itens: ItemDoPlano[];
}
export interface MetaDoPlano {
  id: string;
  /** Como nas metas: "mes-1", "trimestre-2", "semestre-1" ou "ano-1". */
  periodo: string;
  rotulo: string;
  texto: string;
}
/** Um mês do plano, que pode começar ou terminar fora do mês do calendário. */
export interface Fase {
  /** O período das metas que fecham esta fase, como "mes-3". */
  periodo: string;
  titulo: string;
  /** O nome da fase no jogo. Pode ficar vazio. */
  nome: string;
  objetivo: string;
  /** O id da meta que, cumprida, libera o prêmio da fase. Vazio: a fase não tem prêmio. */
  chefao: string;
  inicio: Dia;
  fim: Dia;
}
export interface Rotina {
  /** 0 é domingo. */
  dias: number[];
  texto: string;
}
/** O que fazer num dia certo. Toma o lugar da rotina como o check do dia, e a rotina vira o que vem depois. */
export interface Missao {
  dia: Dia;
  texto: string;
  /** Quanto vale no jogo. */
  pontos: number;
  links: { titulo: string; url: string }[];
}
export interface Jogo {
  /** Os pontos que fazem passar de semana. */
  passa: number;
  /** Quantos dias perdidos por fase não quebram a sequência. */
  vidas: number;
  /** O que fazer quando a semana fecha sem passar. */
  repetir: string;
}
export interface Plano {
  titulo: string;
  area: Area;
  /** O que já conta num dia ruim. Pode ficar vazio. */
  minimo: string;
  /** Pode ficar vazia: aí cada mês do calendário é uma fase. */
  fases: Fase[];
  semanas: Semana[];
  metas: MetaDoPlano[];
  rotina: Rotina[];
  /** Pode ficar vazia: aí vale só a rotina. */
  missoes: Missao[];
  /** `null`: o plano não tem pontos, vidas nem prêmios. */
  jogo: Jogo | null;
}
export interface PlanoGuardado {
  plano: Plano;
  feitos: string[];
}

export class PlanoInvalido extends Error {}

const exigir: (ok: unknown, motivo: string) => asserts ok = (ok, motivo) => {
  if (!ok) throw new PlanoInvalido(motivo);
};
const objeto = (x: unknown, onde: string): Record<string, unknown> => {
  exigir(typeof x === "object" && x !== null && !Array.isArray(x), `${onde}: precisa ser um objeto.`);
  return x as Record<string, unknown>;
};
const lista = (x: unknown, onde: string, max: number): unknown[] => {
  exigir(Array.isArray(x) && x.length <= max, `${onde}: precisa ser uma lista com até ${max} itens.`);
  return x;
};
const texto = (x: unknown, onde: string, max: number, vazio = false): string => {
  const t = typeof x === "string" ? x.trim() : vazio && x === undefined ? "" : null;
  exigir(t !== null && t.length <= max && (vazio || t), `${onde}: precisa ser um texto de até ${max} caracteres.`);
  return t;
};

const inteiro = (x: unknown, onde: string, max: number): number => {
  exigir(Number.isInteger(x) && (x as number) >= 0 && (x as number) <= max, `${onde}: use um inteiro de 0 a ${max}.`);
  return x as number;
};

/** Devolve o plano limpo ou explica, em uma frase, o que está errado e onde. */
export function lerPlano(x: unknown): Plano {
  const p = objeto(x, "plano");
  const ids = new Set<string>();
  const id = (v: unknown, onde: string) => {
    exigir(typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v), `${onde}.id: use letras minúsculas, números e hífen.`);
    exigir(!ids.has(v), `${onde}.id: "${v}" está repetido.`);
    ids.add(v);
    return v;
  };
  exigir(AREAS.includes(p.area as Area), `plano.area: use ${AREAS.join(", ")}.`);
  let anterior = "";
  const semanas = lista(p.semanas, "plano.semanas", 53).map((s, i) => {
    const onde = `plano.semanas[${i}]`;
    const { inicio, fim, itens } = objeto(s, onde);
    exigir(
      ehDia(inicio) && ehDia(fim) && inicio <= fim,
      `${onde}: início e fim precisam ser dias AAAA-MM-DD, em ordem.`,
    );
    exigir(inicio > anterior, `${onde}: começa antes do fim da semana anterior.`);
    anterior = fim;
    return {
      inicio,
      fim,
      itens: lista(itens, `${onde}.itens`, 10).map((item, j) => {
        const o = objeto(item, `${onde}.itens[${j}]`);
        return {
          id: id(o.id, `${onde}.itens[${j}]`),
          rotulo: texto(o.rotulo, `${onde}.itens[${j}].rotulo`, 30, true),
          texto: texto(o.texto, `${onde}.itens[${j}].texto`, 300),
        };
      }),
    };
  });
  const primeira = semanas[0];
  exigir(primeira, "plano.semanas: precisa de pelo menos uma semana.");
  const fases = lista(p.fases ?? [], "plano.fases", 12).map((f, i) => {
    const onde = `plano.fases[${i}]`;
    const o = objeto(f, onde);
    exigir(
      typeof o.periodo === "string" && periodoDaChave(o.periodo)?.tipo === "mes",
      `${onde}.periodo: use mes-1 a mes-12.`,
    );
    exigir(ehDia(o.inicio) && ehDia(o.fim) && o.inicio <= o.fim, `${onde}: início e fim precisam ser dias AAAA-MM-DD.`);
    return {
      periodo: o.periodo,
      titulo: texto(o.titulo, `${onde}.titulo`, 60),
      nome: texto(o.nome, `${onde}.nome`, 40, true),
      objetivo: texto(o.objetivo, `${onde}.objetivo`, 300, true),
      chefao: texto(o.chefao, `${onde}.chefao`, 40, true),
      inicio: o.inicio,
      fim: o.fim,
    };
  });
  const solta = semanas.find((s) => fases.filter((f) => f.inicio <= s.inicio && s.inicio <= f.fim).length !== 1);
  exigir(
    fases.length === 0 || !solta,
    `plano.fases: a semana de ${solta?.inicio} precisa estar em uma fase, e só uma.`,
  );
  exigir(anoDe(primeira.inicio) === anoDe(anterior), "plano.semanas: o plano precisa caber em um só ano.");
  const dias = new Set<string>();
  const missoes = lista(p.missoes ?? [], "plano.missoes", 366).map((m, i) => {
    const onde = `plano.missoes[${i}]`;
    const o = objeto(m, onde);
    const { dia } = o;
    exigir(
      ehDia(dia) && semanas.some((s) => s.inicio <= dia && dia <= s.fim),
      `${onde}.dia: use AAAA-MM-DD, dentro de uma semana do plano.`,
    );
    exigir(!dias.has(dia), `${onde}.dia: ${dia} já tem missão.`);
    dias.add(dia);
    return {
      dia,
      texto: texto(o.texto, `${onde}.texto`, 300),
      pontos: inteiro(o.pontos ?? 0, `${onde}.pontos`, 1000),
      links: lista(o.links ?? [], `${onde}.links`, 5).map((l, j) => {
        const { titulo, url } = objeto(l, `${onde}.links[${j}]`);
        // Só https: um endereço "javascript:" rodaria dentro do app.
        exigir(
          typeof url === "string" && url.length <= 500 && /^https:\/\//.test(url) && URL.canParse(url),
          `${onde}.links[${j}].url: use um endereço https://.`,
        );
        return { titulo: texto(titulo, `${onde}.links[${j}].titulo`, 80), url };
      }),
    };
  });
  const j = p.jogo == null ? null : objeto(p.jogo, "plano.jogo");
  const jogo = j && {
    passa: inteiro(j.passa, "plano.jogo.passa", 10_000),
    vidas: inteiro(j.vidas, "plano.jogo.vidas", 10),
    repetir: texto(j.repetir, "plano.jogo.repetir", 120, true),
  };
  const plano: Plano = {
    titulo: texto(p.titulo, "plano.titulo", 60),
    area: p.area as Area,
    minimo: texto(p.minimo, "plano.minimo", 60, true),
    fases,
    semanas,
    metas: lista(p.metas ?? [], "plano.metas", 100).map((m, i) => {
      const o = objeto(m, `plano.metas[${i}]`);
      exigir(
        typeof o.periodo === "string" && periodoDaChave(o.periodo),
        `plano.metas[${i}].periodo: use mes-1 a mes-12, trimestre-1 a 4, semestre-1 ou 2, ou ano-1.`,
      );
      return {
        id: id(o.id, `plano.metas[${i}]`),
        periodo: o.periodo,
        rotulo: texto(o.rotulo, `plano.metas[${i}].rotulo`, 30, true),
        texto: texto(o.texto, `plano.metas[${i}].texto`, 300),
      };
    }),
    rotina: lista(p.rotina ?? [], "plano.rotina", 7).map((r, i) => {
      const o = objeto(r, `plano.rotina[${i}]`);
      const dias = lista(o.dias, `plano.rotina[${i}].dias`, 7);
      exigir(
        dias.length > 0 && dias.every((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6),
        `plano.rotina[${i}].dias: use números de 0 (domingo) a 6 (sábado).`,
      );
      return { dias: dias as number[], texto: texto(o.texto, `plano.rotina[${i}].texto`, 200) };
    }),
    missoes,
    jogo,
  };
  const perdido = fases.findIndex((f) => f.chefao && !plano.metas.some((m) => m.id === f.chefao));
  exigir(perdido < 0, `plano.fases[${perdido}].chefao: use o id de uma das metas.`);
  return plano;
}

export const inicioDoPlano = (p: Plano): Dia => (p.semanas[0] as Semana).inicio;
export const fimDoPlano = (p: Plano): Dia => (p.semanas.at(-1) as Semana).fim;
export const semanaDe = (p: Plano, d: Dia): number => p.semanas.findIndex((s) => s.inicio <= d && d <= s.fim);
const rotinaDe = (p: Plano, d: Dia): string | null =>
  d >= inicioDoPlano(p) && d <= fimDoPlano(p)
    ? (p.rotina.find((r) => r.dias.includes(diaDaSemana(d)))?.texto ?? null)
    : null;
/** O que o plano pede num dia: a missão dele ou, sem missão, a rotina. */
export function doDiaNoPlano(
  p: Plano,
  d: Dia,
): { texto: string; links: Missao["links"]; pontos: number; depois: string | null } | null {
  const missao = p.missoes.find((m) => m.dia === d);
  const rotina = rotinaDe(p, d);
  if (missao) return { texto: missao.texto, links: missao.links, pontos: missao.pontos, depois: rotina };
  return rotina ? { texto: rotina, links: [], pontos: 0, depois: null } : null;
}
/** O plano mês a mês: cada fase com as posições das semanas que começam nela. */
export function fasesDe(p: Plano): (Fase & { semanas: number[] })[] {
  const fases =
    p.fases.length > 0
      ? p.fases
      : [...new Set(p.semanas.map((s) => mesDe(s.inicio)))].map((mes) => ({
          periodo: `mes-${mes}`,
          titulo: "",
          nome: "",
          objetivo: "",
          chefao: "",
          inicio: inicioDoMes(anoDe(inicioDoPlano(p)), mes),
          fim: fimDoMes(anoDe(inicioDoPlano(p)), mes),
        }));
  return fases.map((f) => ({
    ...f,
    semanas: p.semanas.flatMap((s, i) => (f.inicio <= s.inicio && s.inicio <= f.fim ? [i] : [])),
  }));
}
export const idDaRotina = (d: Dia): string => `dia:${d}`;

/** Se o id existe no plano. Os de itens retirados ficam guardados, mas não contam. */
export function existe(p: Plano, id: string): boolean {
  if (id.startsWith("dia:")) return ehDia(id.slice(4)) && doDiaNoPlano(p, id.slice(4)) !== null;
  return p.metas.some((m) => m.id === id) || p.semanas.some((s) => s.itens.some((i) => i.id === id));
}

// ---------- o plano dentro do estado do app ----------

const PREFIXO = "plano:";
export const idNasMetas = (id: string): string => PREFIXO + id;
export const ehDoPlano = (m: { id: string }): boolean => m.id.startsWith(PREFIXO);

/** Tudo o que está feito no plano, venha das semanas, da rotina ou das metas. */
export const feitosDoPlano = (e: Estado): string[] =>
  e.plano
    ? [
        ...e.plano.feitos,
        ...e.metas.filter((m) => ehDoPlano(m) && m.feita).map((m) => m.id.slice(PREFIXO.length)),
      ].sort()
    : [];

/** Coloca o plano no estado. As metas da pessoa não mudam, e repetir não duplica nada. */
export function aplicarPlano(e: Estado, { plano, feitos }: PlanoGuardado): Estado {
  const metas = tirarPlano(e).metas;
  const ano = anoDe(inicioDoPlano(plano));
  if (ano !== e.ano) return e;
  const antigas = new Map(e.metas.map((m) => [m.id, m]));
  const doPlano = new Set(plano.metas.map((m) => m.id));
  const novo: Estado = {
    ...e,
    plano: { ...plano, feitos: feitos.filter((f) => !doPlano.has(f) && existe(plano, f)).sort() },
    metas: [
      ...metas,
      ...plano.metas.map((m) => ({
        id: PREFIXO + m.id,
        area: plano.area,
        periodo: m.periodo,
        texto: m.texto,
        feita: feitos.includes(m.id),
        meses: antigas.get(PREFIXO + m.id)?.meses ?? [],
        desde: mesesDo(periodoDaChave(m.periodo) as NonNullable<ReturnType<typeof periodoDaChave>>)[0] as number,
      })),
    ],
  };
  return JSON.stringify(novo) === JSON.stringify(e) ? e : novo;
}

export const tirarPlano = (e: Estado): Estado => ({
  ...e,
  plano: null,
  premios: {},
  metas: e.metas.filter((m) => !ehDoPlano(m)),
});

/** O que mudou aqui desde a última conversa com o servidor: id e se está feito. */
export function mudancas(base: string[], agora: string[]): Record<string, boolean> {
  return Object.fromEntries([
    ...agora.filter((f) => !base.includes(f)).map((f) => [f, true]),
    ...base.filter((f) => !agora.includes(f)).map((f) => [f, false]),
  ]);
}
export const comMudancas = (feitos: string[], m: Record<string, boolean>): string[] =>
  [...feitos.filter((f) => m[f] !== false), ...Object.keys(m).filter((f) => m[f] && !feitos.includes(f))].sort();
