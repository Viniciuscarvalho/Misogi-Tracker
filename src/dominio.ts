/** Regras do Misogi. Tudo aqui é puro: sem relógio, sem tela e sem armazenamento. */

import { type Fatia, fatiaLida, fatiasDoDia, nomeDoPedaco, valorDoDia } from "./fatia";
import { doDiaNoPlano, ehDoPlano, idDaRotina, lerPlano, type Plano, semanaDe } from "./plano";

/** Dia no formato AAAA-MM-DD, sempre no calendário local da pessoa. */
export type Dia = string;
export type Marca = "completo" | "minimo";
export type TipoPeriodo = "mes" | "trimestre" | "semestre" | "ano";
export interface Periodo {
  tipo: TipoPeriodo;
  /** Posição no ano, a partir de 1. */
  n: number;
}

export interface Misogi {
  titulo: string;
  motivo: string;
  alvo: number;
  unidade: string;
  concluidoEm: Dia | null;
}
export interface Registro {
  id: string;
  dia: Dia;
  valor: number;
}
export interface Habito {
  nome: string;
  /** Parte do misogi ou de outra área. `null` é um hábito de antes das áreas, ainda por escolher. */
  area: Area | null;
  meta: string;
  minimo: string;
  /** Em ordem de data. Mudar os dias cria uma agenda nova e não reescreve o passado. */
  agendas: Agenda[];
}
export interface Agenda {
  desde: Dia;
  /** Dias da semana combinados: 0 é domingo. */
  dias: number[];
}
export interface Aventura {
  titulo: string;
  nota: string;
  feitaEm: Dia | null;
}
/** O misogi é o centro. As outras áreas andam ao lado, com avanço próprio. */
export const AREAS = ["misogi", "profissional", "pessoal", "saude", "financeiro"] as const;
export type Area = (typeof AREAS)[number];
export interface Meta {
  id: string;
  /** `null` é uma meta ainda sem área. */
  area: Area | null;
  periodo: string;
  texto: string;
  /** Concluída de vez. Numa meta do mês, é também o check daquele mês. */
  feita: boolean;
  /** Metas maiores que um mês: os meses em que houve avanço. */
  meses: number[];
  /** Mês em que foi escrita. Antes dele, nada é cobrado. */
  desde: number;
  /** A meta quebrada em pedaços do dia. Sem ela, a pessoa acompanha a meta inteira. */
  fatia?: Fatia;
}
/** O que a pessoa quer fazer num dia. Vale só para ele ou se repete todo dia. */
export interface MetaDoDia {
  id: string;
  area: Area | null;
  texto: string;
  desde: Dia;
  /** O último dia em que vale; `null` enquanto se repete. Só para um dia: igual a `desde`. */
  ate: Dia | null;
  feitas: Dia[];
}
export interface Estado {
  versao: 1;
  ano: number;
  misogi: Misogi;
  registros: Registro[];
  /** Os dias em que a pessoa atuou no misogi. Não depende dos hábitos. */
  diasMisogi: Dia[];
  /** Um por trimestre. */
  habitos: (Habito | null)[];
  /** dia → posição do hábito → marca */
  marcas: Record<Dia, Record<string, Marca>>;
  /** Uma por bimestre. */
  aventuras: (Aventura | null)[];
  metas: Meta[];
  doDia: MetaDoDia[];
  /** O plano que vem do Claude. As metas dele ficam em `metas`; `feitos` guarda as semanas e a rotina. */
  plano: (Plano & { feitos: string[] }) | null;
  /** O que a pessoa ganha ao vencer cada fase do plano, pelo período da fase. Não sai do aparelho. */
  premios: Record<string, string>;
}

// ---------- calendário ----------

const MS_DIA = 86_400_000;
const utc = (d: Dia) => Date.parse(`${d}T00:00:00Z`);
const deUtc = (ms: number): Dia => new Date(ms).toISOString().slice(0, 10);
const p2 = (n: number) => String(n).padStart(2, "0");

export const diaLocal = (d: Date): Dia => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const somarDias = (d: Dia, n: number): Dia => deUtc(utc(d) + n * MS_DIA);
export const diaDaSemana = (d: Dia): number => new Date(utc(d)).getUTCDay();
export const mesDe = (d: Dia): number => Number(d.slice(5, 7));
export const anoDe = (d: Dia): number => Number(d.slice(0, 4));
export const diasNoAno = (ano: number): number => diaDoAno(`${ano}-12-31`);
export const diaDoAno = (d: Dia): number => Math.round((utc(d) - utc(`${d.slice(0, 4)}-01-01`)) / MS_DIA) + 1;
export const inicioDoMes = (ano: number, mes: number): Dia => `${ano}-${p2(mes)}-01`;
export const fimDoMes = (ano: number, mes: number): Dia => deUtc(Date.UTC(ano, mes, 0));
export const trimestreDe = (d: Dia): number => Math.ceil(mesDe(d) / 3);
export const bimestreDe = (d: Dia): number => Math.ceil(mesDe(d) / 2);

export function intervalo(a: Dia, b: Dia): Dia[] {
  const dias: Dia[] = [];
  for (let d = a; d <= b; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

/** Os sete dias que a pessoa pode ver e corrigir: os últimos sete, sem voltar antes de 1º de janeiro. */
export function seteDias(hoje: Dia): Dia[] {
  const janeiro = `${anoDe(hoje)}-01-01`;
  const atras = somarDias(hoje, -6);
  const inicio = atras < janeiro ? janeiro : atras;
  return intervalo(inicio, somarDias(inicio, 6));
}

/** Traz o dia para dentro do ano do desafio. */
export function limitarAoAno(d: Dia, ano: number): Dia {
  if (anoDe(d) < ano) return `${ano}-01-01`;
  if (anoDe(d) > ano) return `${ano}-12-31`;
  return d;
}

// ---------- períodos ----------

const MESES_POR: Record<TipoPeriodo, number> = { mes: 1, trimestre: 3, semestre: 6, ano: 12 };

export const quantosPeriodos = (tipo: TipoPeriodo): number => 12 / MESES_POR[tipo];
export const chavePeriodo = (p: Periodo): string => `${p.tipo}-${p.n}`;
export const periodoDe = (tipo: TipoPeriodo, d: Dia): Periodo => ({
  tipo,
  n: Math.ceil(mesDe(d) / MESES_POR[tipo]),
});

export function mesesDo(p: Periodo): number[] {
  const tamanho = MESES_POR[p.tipo];
  return Array.from({ length: tamanho }, (_, i) => (p.n - 1) * tamanho + i + 1);
}

export function limitesDo(p: Periodo, ano: number): [Dia, Dia] {
  const meses = mesesDo(p);
  return [inicioDoMes(ano, meses[0] as number), fimDoMes(ano, meses[meses.length - 1] as number)];
}

export function periodoDaChave(chave: string): Periodo | null {
  const [tipo, n] = chave.split("-");
  if (!tipo || !Object.hasOwn(MESES_POR, tipo)) return null;
  const p = { tipo: tipo as TipoPeriodo, n: Number(n) };
  return Number.isInteger(p.n) && p.n >= 1 && p.n <= quantosPeriodos(p.tipo) ? p : null;
}

// ---------- metas ----------

const mesesDaMeta = (m: Meta): number[] => {
  const p = periodoDaChave(m.periodo);
  return p ? mesesDo(p) : [];
};
export const ehDoMes = (m: Meta): boolean => m.periodo.startsWith("mes-");

/** O último mês que já começou no ano do desafio: 0 antes dele, 12 depois. */
export const mesAtual = (e: Estado, hoje: Dia): number =>
  anoDe(hoje) < e.ano ? 0 : anoDe(hoje) > e.ano ? 12 : mesDe(hoje);

/** As metas da pessoa num período. As do plano aparecem na página dele, junto das semanas. */
export const minhasMetasDe = (e: Estado, p: Periodo): Meta[] => metasDe(e, p).filter((m) => !ehDoPlano(m));
/** As metas escritas para este período, e só elas: cada meta aparece apenas no seu tempo. */
export const metasDe = (e: Estado, p: Periodo): Meta[] => e.metas.filter((m) => m.periodo === chavePeriodo(p));

export const checada = (m: Meta, mes: number): boolean => (ehDoMes(m) ? m.feita : m.meses.includes(mes));

/** Dá o check do mês; repetir desfaz. */
export const checarMeta = (e: Estado, id: string, mes: number): Estado => ({
  ...e,
  metas: e.metas.map((m) => {
    if (m.id !== id) return m;
    if (ehDoMes(m)) return { ...m, feita: !m.feita };
    return {
      ...m,
      meses: checada(m, mes) ? m.meses.filter((x) => x !== mes) : [...m.meses, mes].sort((a, b) => a - b),
    };
  }),
});

/** As metas que pedem um check no mês. Uma meta maior deixa de pedir depois de concluída e não pede antes de existir. */
export const metasDoMes = (e: Estado, mes: number): Meta[] =>
  e.metas.filter(
    (m) => mesesDaMeta(m).includes(mes) && (ehDoMes(m) || checada(m, mes) || (!m.feita && mes >= m.desde)),
  );

export function situacaoDaArea(e: Estado, area: Area | null, mes: number): SituacaoDia {
  const metas = metasDoMes(e, mes).filter((m) => m.area === area);
  const feitas = metas.filter((m) => checada(m, mes)).length;
  if (metas.length === 0) return "livre";
  if (feitas === 0) return "vazio";
  return feitas < metas.length ? "parcial" : "completo";
}

export const mudarMeta = (e: Estado, id: string, mudanca: Partial<Omit<Meta, "id">>): Estado => ({
  ...e,
  metas: e.metas.map((m) => (m.id === id ? { ...m, ...mudanca } : m)),
});

/** Misogi primeiro, depois as outras áreas, e por fim o que ainda não tem área. */
export const porArea = <T extends { area: Area | null }>(metas: T[]): { area: Area | null; metas: T[] }[] =>
  [...AREAS, null]
    .map((area) => ({ area, metas: metas.filter((m) => m.area === area) }))
    .filter((g) => g.metas.length > 0);

// ---------- metas do dia ----------

export const metasDoDia = (e: Estado, d: Dia): MetaDoDia[] =>
  e.doDia.filter((m) => m.desde <= d && (m.ate === null || d <= m.ate));

/** Cumprir uma meta do dia ligada ao misogi também marca o dia dele. Desfazer não tira essa marca. */
export function checarDoDia(e: Estado, id: string, d: Dia): Estado {
  const meta = e.doDia.find((m) => m.id === id);
  if (!meta) return e;
  const fez = !meta.feitas.includes(d);
  const feitas = fez ? [...meta.feitas, d].sort() : meta.feitas.filter((x) => x !== d);
  const novo = { ...e, doDia: e.doDia.map((m) => (m.id === id ? { ...m, feitas } : m)) };
  return fez && meta.area === "misogi" && !fezMisogi(e, d) ? marcarMisogi(novo, d) : novo;
}

/** Tira a meta do dia em diante. O que já foi feito antes continua guardado. */
export const tirarDoDia = (e: Estado, id: string, d: Dia): Estado => ({
  ...e,
  doDia: e.doDia.flatMap((m) => {
    if (m.id !== id) return [m];
    if (m.desde >= d) return [];
    return [{ ...m, ate: somarDias(d, -1), feitas: m.feitas.filter((x) => x < d) }];
  }),
});

// ---------- plano ----------

/** Marca ou desmarca um item de semana ou a rotina de um dia. A rotina de um plano do misogi marca o dia dele. */
export function marcarPlano(e: Estado, id: string): Estado {
  if (!e.plano) return e;
  const fez = !e.plano.feitos.includes(id);
  const feitos = fez ? [...e.plano.feitos, id].sort() : e.plano.feitos.filter((f) => f !== id);
  const novo = { ...e, plano: { ...e.plano, feitos } };
  const dia = id.startsWith("dia:") ? id.slice(4) : null;
  return fez && dia && e.plano.area === "misogi" && !fezMisogi(e, dia) ? marcarMisogi(novo, dia) : novo;
}
export const fezDoPlano = (e: Estado, id: string): boolean => e.plano?.feitos.includes(id) ?? false;
const rotinaAberta = (e: Estado, d: Dia): string | null =>
  e.plano && !fezDoPlano(e, idDaRotina(d)) ? (doDiaNoPlano(e.plano, d)?.texto ?? null) : null;
/** O que falta na semana do plano em que o dia cai. */
const semanaAberta = (e: Estado, d: Dia) => {
  const semana = e.plano?.semanas[semanaDe(e.plano, d)];
  return semana && { fim: semana.fim, itens: semana.itens.filter((i) => !fezDoPlano(e, i.id)) };
};

/** Tudo o que foi marcado numa área no ano. No misogi vale o dia: os hábitos e as metas do dia ligados a ele já o marcam. */
export function pecasDaArea(e: Estado, area: Area): number {
  const doDia =
    area === "misogi"
      ? e.diasMisogi.length
      : e.doDia.reduce((s, m) => s + (m.area === area ? m.feitas.length : 0), 0) +
        Object.values(e.marcas).flatMap((m) => Object.keys(m).filter((i) => e.habitos[Number(i)]?.area === area))
          .length +
        (e.plano?.area === area ? e.plano.feitos.length : 0);
  return e.metas.reduce(
    (s, m) => s + (m.area === area ? m.meses.length + Number(m.feita) + fatiasSomadas(m) : 0),
    doDia,
  );
}

/** No misogi os pedaços já contam pelo dia marcado. */
const fatiasSomadas = (m: Meta): number => (m.area === "misogi" ? 0 : (m.fatia?.feitas.length ?? 0));

/** Onde atuar agora numa área: primeiro o dia, depois o período mais curto. `null` se nada espera. */
export function proximaDaArea(
  e: Estado,
  area: Area,
  hoje: Dia,
): { rotulo: string; texto: string; onde: "dia" | "plano" | TipoPeriodo | null } | null {
  if (anoDe(hoje) !== e.ano) return null;
  const doDia = metasDoDia(e, hoje).find((m) => m.area === area && !m.feitas.includes(hoje));
  if (doDia) return { rotulo: "Para hoje", texto: doDia.texto, onde: "dia" };
  const pedaco = fatiasAbertas(e, hoje).find((m) => m.area === area);
  if (pedaco) return { rotulo: "Para hoje", texto: nomeDoPedaco(pedaco, hoje, e.ano), onde: "dia" };
  const doPlano = e.plano?.area === area;
  const rotina = doPlano && rotinaAberta(e, hoje);
  if (rotina) return { rotulo: "Para hoje", texto: rotina, onde: "plano" };
  const habito = habitosDoDia(e, hoje).find((i) => e.habitos[i]?.area === area && !marcaDe(e, hoje, i));
  // O hábito se marca ali mesmo, em Hoje: não há para onde ir.
  if (habito !== undefined) return { rotulo: "Hábito de hoje", texto: (e.habitos[habito] as Habito).nome, onde: null };
  const daSemana = doPlano && semanaAberta(e, hoje)?.itens[0];
  if (daSemana) return { rotulo: "Para esta semana", texto: daSemana.texto, onde: "plano" };
  for (const tipo of Object.keys(MESES_POR) as TipoPeriodo[]) {
    const m = metasDe(e, periodoDe(tipo, hoje)).find(
      // Uma meta quebrada já aparece no dia, pelo pedaço dela.
      (x) => x.area === area && !x.feita && !x.fatia && !checada(x, mesDe(hoje)),
    );
    if (m) return { rotulo: ROTULO[tipo], texto: m.texto, onde: ehDoPlano(m) ? "plano" : tipo };
  }
  return null;
}
const ROTULO: Record<TipoPeriodo, string> = {
  mes: "Para este mês",
  trimestre: "Para o trimestre",
  semestre: "Para o semestre",
  ano: "Para o ano",
};

const fatiasAbertas = (e: Estado, d: Dia) => fatiasDoDia(e, d).filter((m) => !valorDoDia(m.fatia, d));

export interface EmAberto {
  misogi: boolean;
  /** Hábitos, metas do dia, pedaços de metas maiores e a rotina do plano ainda sem marca. */
  itens: string[];
  /** Os períodos que terminam neste dia e quantas metas deles ainda não foram concluídas. */
  encerram: { tipo: TipoPeriodo | "semana"; quantas: number }[];
}

/** O que ainda falta num dia. É isso que decide se há notificação e o que ela diz. */
export function emAberto(e: Estado, d: Dia): EmAberto {
  const rotina = rotinaAberta(e, d);
  const semana = semanaAberta(e, d);
  return {
    misogi: !fezMisogi(e, d),
    itens: [
      ...metasDoDia(e, d).flatMap((m) => (m.feitas.includes(d) ? [] : [m.texto])),
      ...fatiasAbertas(e, d).map((m) => nomeDoPedaco(m, d, e.ano)),
      ...(rotina ? [rotina] : []),
      ...habitosDoDia(e, d).flatMap((i) => (marcaDe(e, d, i) ? [] : [(e.habitos[i] as Habito).nome])),
    ],
    encerram: [
      ...(semana?.fim === d && semana.itens.length > 0
        ? [{ tipo: "semana" as const, quantas: semana.itens.length }]
        : []),
      ...(Object.keys(MESES_POR) as TipoPeriodo[]).flatMap((tipo) => {
        const p = periodoDe(tipo, d);
        const quantas = limitesDo(p, e.ano)[1] === d ? metasDe(e, p).filter((m) => !m.feita).length : 0;
        return quantas > 0 ? [{ tipo, quantas }] : [];
      }),
    ],
  };
}
export function diaCompleto(e: Estado, d: Dia): boolean {
  const { misogi, itens, encerram } = emAberto(e, d);
  return !misogi && itens.length === 0 && encerram.length === 0;
}

// ---------- hábitos ----------

/** Um hábito nasce no início do seu trimestre, ou hoje se o trimestre já começou. */
export function inicioSugerido(indice: number, ano: number, hoje: Dia): Dia {
  const inicio = inicioDoMes(ano, indice * 3 + 1);
  return hoje > inicio ? limitarAoAno(hoje, ano) : inicio;
}

export const inicioDo = (h: Habito): Dia => (h.agendas[0] as Agenda).desde;
export const agendaEm = (h: Habito, d: Dia): Agenda | undefined => h.agendas.findLast((a) => a.desde <= d);
export const combinado = (h: Habito, d: Dia): boolean => agendaEm(h, d)?.dias.includes(diaDaSemana(d)) ?? false;

/** Antes de começar, a agenda é livre. Depois, a mudança vale de hoje em diante. */
export function mudarAgenda(agendas: Agenda[], nova: Agenda, hoje: Dia): Agenda[] {
  const primeira = agendas[0];
  if (!primeira || primeira.desde >= hoje) return [nova];
  const atual = agendas.at(-1) as Agenda;
  if (String(atual.dias) === String(nova.dias)) return agendas;
  return [...agendas.filter((a) => a.desde < hoje), { desde: hoje, dias: nova.dias }];
}

/** Posições dos hábitos combinados para o dia. Os trimestres somam: o hábito novo entra e os antigos ficam. */
export const habitosDoDia = (e: Estado, d: Dia): number[] =>
  anoDe(d) === e.ano ? e.habitos.flatMap((h, i) => (h && combinado(h, d) ? [i] : [])) : [];

export const marcaDe = (e: Estado, d: Dia, i: number): Marca | undefined => e.marcas[d]?.[i];

/** Marca o dia; repetir a mesma marca desfaz. Um hábito do misogi também marca o dia dele, mesmo no mínimo. */
export function marcar(e: Estado, d: Dia, i: number, marca: Marca): Estado {
  const doDia = { ...e.marcas[d] };
  if (doDia[i] === marca) delete doDia[i];
  else doDia[i] = marca;
  const marcas = { ...e.marcas, [d]: doDia };
  if (Object.keys(doDia).length === 0) delete marcas[d];
  const novo = { ...e, marcas };
  return doDia[i] && e.habitos[i]?.area === "misogi" && !fezMisogi(e, d) ? marcarMisogi(novo, d) : novo;
}

/**
 * Corrente: dias combinados seguidos com alguma marca. O mínimo viável mantém a corrente, dia de
 * descanso não conta nem quebra, e hoje ainda em aberto não quebra.
 */
export function corrente(e: Estado, i: number, hoje: Dia): number {
  const h = e.habitos[i];
  if (!h) return 0;
  let total = 0;
  for (let d = limitarAoAno(hoje, e.ano); d >= inicioDo(h); d = somarDias(d, -1)) {
    if (!combinado(h, d)) continue;
    if (marcaDe(e, d, i)) total++;
    else if (d !== hoje) break;
  }
  return total;
}

export type SituacaoDia = "livre" | "vazio" | "parcial" | "minimo" | "completo";

export function situacaoDoDia(e: Estado, d: Dia): SituacaoDia {
  const habitos = habitosDoDia(e, d);
  if (habitos.length === 0) return "livre";
  const marcas = habitos.map((i) => marcaDe(e, d, i));
  const feitas = marcas.filter(Boolean).length;
  if (feitas === 0) return "vazio";
  if (feitas < habitos.length) return "parcial";
  return marcas.every((m) => m === "completo") ? "completo" : "minimo";
}

export interface Resumo {
  combinados: number;
  completos: number;
  minimos: number;
  /** 0 a 100, ou null se ainda não havia nada combinado. */
  constancia: number | null;
  /** Quanto do Misogi foi registrado no período. */
  avanco: number;
}

export function resumo(e: Estado, p: Periodo, hoje: Dia): Resumo {
  const [inicio, fim] = limitesDo(p, e.ano);
  let combinados = 0;
  let completos = 0;
  let minimos = 0;
  for (const d of intervalo(inicio, fim < hoje ? fim : hoje)) {
    for (const i of habitosDoDia(e, d)) {
      const marca = marcaDe(e, d, i);
      if (!marca && d === hoje) continue; // o dia de hoje ainda está em aberto
      combinados++;
      if (marca === "completo") completos++;
      if (marca === "minimo") minimos++;
    }
  }
  return {
    combinados,
    completos,
    minimos,
    constancia: combinados === 0 ? null : Math.round(((completos + minimos) / combinados) * 100),
    avanco: somar(e.registros.filter((r) => r.dia >= inicio && r.dia <= fim)),
  };
}

// ---------- misogi ----------

const somar = (rs: Registro[]) => Math.round(rs.reduce((s, r) => s + r.valor, 0) * 100) / 100;

export const totalMisogi = (e: Estado): number => somar(e.registros);
export const fracaoMisogi = (e: Estado): number => Math.min(1, totalMisogi(e) / e.misogi.alvo);
/** Onde o progresso estaria hoje num ritmo igual o ano inteiro. */
export const fracaoDoAno = (e: Estado, hoje: Dia): number => diaDoAno(limitarAoAno(hoje, e.ano)) / diasNoAno(e.ano);

export const fezMisogi = (e: Estado, d: Dia): boolean => e.diasMisogi.includes(d);

/** Marca o dia do misogi; repetir desfaz. */
export const marcarMisogi = (e: Estado, d: Dia): Estado => ({
  ...e,
  diasMisogi: fezMisogi(e, d) ? e.diasMisogi.filter((x) => x !== d) : [...e.diasMisogi, d].sort(),
});

/** Dias seguidos de misogi. Hoje ainda em aberto não quebra. */
export function correnteMisogi(e: Estado, hoje: Dia): number {
  const fim = limitarAoAno(hoje, e.ano);
  let total = 0;
  for (let d = fezMisogi(e, fim) ? fim : somarDias(fim, -1); fezMisogi(e, d); d = somarDias(d, -1)) total++;
  return total;
}

// ---------- criação e leitura ----------

export function novoEstado(ano: number, misogi: Omit<Misogi, "concluidoEm">): Estado {
  return {
    versao: 1,
    ano,
    misogi: { ...misogi, concluidoEm: null },
    registros: [],
    diasMisogi: [],
    habitos: [null, null, null, null],
    marcas: {},
    aventuras: [null, null, null, null, null, null],
    metas: [],
    doDia: [],
    plano: null,
    premios: {},
  };
}

export const trocar = <T>(lista: T[], i: number, valor: T): T[] => lista.map((x, j) => (j === i ? valor : x));

type Obj = Record<string, unknown>;
const obj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const txt = (x: unknown): x is string => typeof x === "string";
export const ehDia = (x: unknown): x is Dia =>
  txt(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(utc(x)) && deUtc(utc(x)) === x;
const diaOuNada = (x: unknown) => x === null || ehDia(x);
const positivo = (x: unknown) => typeof x === "number" && Number.isFinite(x) && x > 0;
const lista = (x: unknown, ok: (i: unknown) => boolean, n?: number) =>
  Array.isArray(x) && (n === undefined || x.length === n) && x.every(ok);

const ehAgenda = (a: unknown) =>
  obj(a) &&
  ehDia(a.desde) &&
  lista(a.dias, (d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) &&
  (a.dias as number[]).length > 0;
const ehHabito = (h: unknown) =>
  obj(h) &&
  txt(h.nome) &&
  txt(h.meta) &&
  txt(h.minimo) &&
  ehArea(h.area) &&
  lista(h.agendas, ehAgenda) &&
  (h.agendas as Agenda[]).length > 0 &&
  (h.agendas as Agenda[]).every((a, i, todas) => i === 0 || (todas[i - 1] as Agenda).desde < a.desde);
const ehAventura = (a: unknown) => obj(a) && txt(a.titulo) && txt(a.nota) && diaOuNada(a.feitaEm);
const ehRegistro = (r: unknown) => obj(r) && txt(r.id) && ehDia(r.dia) && positivo(r.valor);
const ehArea = (a: unknown) => a === undefined || a === null || AREAS.includes(a as Area);
const ehMes = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 12;
const ehMeta = (m: unknown) =>
  obj(m) &&
  txt(m.id) &&
  txt(m.periodo) &&
  txt(m.texto) &&
  typeof m.feita === "boolean" &&
  ehArea(m.area) &&
  (m.meses === undefined || lista(m.meses, ehMes)) &&
  (m.desde === undefined || ehMes(m.desde));
const ehMetaDoDia = (m: unknown) =>
  obj(m) && txt(m.id) && ehArea(m.area) && txt(m.texto) && ehDia(m.desde) && diaOuNada(m.ate) && lista(m.feitas, ehDia);
const ehMarcas = (m: unknown) =>
  obj(m) &&
  Object.entries(m).every(
    ([d, v]) =>
      ehDia(d) &&
      obj(v) &&
      Object.entries(v).every(([i, x]) => /^[0-3]$/.test(i) && (x === "completo" || x === "minimo")),
  );

/** O plano tem cópia no servidor: se vier estragado, sai sozinho e não leva o resto dos dados junto. */
function planoLido(x: unknown): Estado["plano"] {
  try {
    const { feitos } = x as { feitos: unknown };
    return lista(feitos, txt) ? { ...lerPlano(x), feitos: feitos as string[] } : null;
  } catch {
    return null;
  }
}

/** Aceita só um estado íntegro; qualquer outra coisa vira null, para nunca carregar dados quebrados. */
export function lerEstado(x: unknown): Estado | null {
  const ok =
    obj(x) &&
    x.versao === 1 &&
    Number.isInteger(x.ano) &&
    obj(x.misogi) &&
    txt(x.misogi.titulo) &&
    txt(x.misogi.motivo) &&
    txt(x.misogi.unidade) &&
    positivo(x.misogi.alvo) &&
    diaOuNada(x.misogi.concluidoEm) &&
    lista(x.registros, ehRegistro) &&
    (x.diasMisogi === undefined || lista(x.diasMisogi, ehDia)) &&
    lista(x.habitos, (h) => h === null || ehHabito(h), 4) &&
    ehMarcas(x.marcas) &&
    lista(x.aventuras, (a) => a === null || ehAventura(a), 6) &&
    lista(x.metas, ehMeta) &&
    (x.doDia === undefined || lista(x.doDia, ehMetaDoDia));
  if (!ok) return null;
  // Dados gravados por versões anteriores não têm `diasMisogi`, `doDia` nem a área e os checks das metas.
  const e = x as unknown as Estado;
  return {
    ...e,
    diasMisogi: e.diasMisogi ?? [],
    doDia: e.doDia ?? [],
    plano: planoLido(x.plano),
    premios: obj(x.premios) && Object.values(x.premios).every(txt) ? e.premios : {},
    habitos: e.habitos.map((h) => h && { ...h, area: h.area ?? null }),
    metas: e.metas.map((m) => ({
      ...m,
      area: m.area ?? null,
      meses: m.meses ?? [],
      desde: m.desde ?? 1,
      fatia: fatiaLida(m.fatia) ?? undefined,
    })),
  };
}

export function lerCopia(texto: string): Estado | null {
  try {
    return lerEstado(JSON.parse(texto));
  } catch {
    return null;
  }
}
