/**
 * Uma meta grande vira o pedaço de hoje. O pedaço sai sempre do que falta dividido pelos dias que ainda cabem:
 * um dia em branco não vira dívida, a conta só se refaz. Tudo aqui é puro.
 */
import {
  anoDe,
  type Dia,
  diaDaSemana,
  type Estado,
  ehDia,
  ehDoMes,
  fezMisogi,
  fimDoMes,
  inicioDoMes,
  limitesDo,
  type Meta,
  marcarMisogi,
  mesDe,
  periodoDaChave,
  somarDias,
  type TipoPeriodo,
} from "./dominio";
import { ehDoPlano } from "./plano";
import { lerNumero, NOME_DO_PERIODO, nomeDoMes, numero } from "./textos";

/** O que se faz em cada dia combinado. */
export type Corte =
  /** Uma quantia que se junta aos poucos: dinheiro, páginas, quilômetros. `inicial` é o que já havia. */
  | { tipo: "valor"; total: number; unidade: string; inicial: number }
  /** Tantos dias no período. Os outros são folgas. */
  | { tipo: "dias"; total: number; inicial: number }
  | { tipo: "tempo"; minutos: number }
  /** Passos em ordem: feito um, o próximo aparece sozinho. */
  | { tipo: "passos"; passos: string[] };
export type TipoDeCorte = Corte["tipo"];
export interface Fatia {
  corte: Corte;
  /** Dias por semana. Em "dias", a conta é do app. */
  vezes: number;
  desde: Dia;
  /** Um por dia, em ordem. */
  feitas: { dia: Dia; valor: number }[];
}
export type MetaFatiada = Meta & { fatia: Fatia };

export const DINHEIRO = "R$";
const DEPOIS = "9999-12-31";

export const ehFatiada = (m: Meta): m is MetaFatiada => !!m.fatia;
export const fimDa = (m: Meta, ano: number): Dia => {
  const p = periodoDaChave(m.periodo);
  return p ? limitesDo(p, ano)[1] : `${ano}-12-31`;
};
const inicioDa = (m: Meta, ano: number): Dia => {
  const p = periodoDaChave(m.periodo);
  return p ? limitesDo(p, ano)[0] : `${ano}-01-01`;
};
const tipoDa = (m: Meta): TipoPeriodo => periodoDaChave(m.periodo)?.tipo ?? "ano";
const segunda = (d: Dia): Dia => somarDias(d, -((diaDaSemana(d) + 6) % 7));
const quantos = (de: Dia, ate: Dia): number =>
  ate < de ? 0 : Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000) + 1;
const menor = (a: Dia, b: Dia): Dia => (a < b ? a : b);
const maior = (a: Dia, b: Dia): Dia => (a < b ? b : a);
const centavos = (n: number) => Math.round(n * 100) / 100;

const soma = (f: Fatia, desde: Dia = "", antesDe: Dia = DEPOIS): number =>
  centavos(f.feitas.reduce((s, x) => (x.dia >= desde && x.dia < antesDe ? s + x.valor : s), 0));
const inicialDa = ({ corte }: Fatia): number => ("inicial" in corte ? corte.inicial : 0);
/** O que já foi feito da meta, contando o que havia antes. */
export const feitoAte = (f: Fatia, antesDe: Dia = DEPOIS): number => centavos(inicialDa(f) + soma(f, "", antesDe));
export const valorDoDia = (f: Fatia, d: Dia): number => f.feitas.find((x) => x.dia === d)?.valor ?? 0;

/** Onde a meta acaba. O tempo por dia não tem um total: vai até o fim do período. */
const alvoDe = ({ corte }: Fatia): number =>
  corte.tipo === "passos" ? corte.passos.length : corte.tipo === "tempo" ? Number.POSITIVE_INFINITY : corte.total;
const faltava = (f: Fatia, d: Dia): number => Math.max(0, centavos(alvoDe(f) - feitoAte(f, d)));
const completou = (f: Fatia): boolean => feitoAte(f) >= alvoDe(f);

/** Dias por semana. Em "dias", o mínimo para chegar ao total, revisto a cada segunda-feira. */
export function vezesNaSemana(m: MetaFatiada, d: Dia, ano: number): number {
  const f = m.fatia;
  if (f.corte.tipo !== "dias") return f.vezes;
  const comeco = maior(segunda(d), f.desde);
  const dias = quantos(comeco, fimDa(m, ano));
  return Math.min(7, Math.max(1, Math.ceil((faltava(f, comeco) * 7) / Math.max(1, dias))));
}
const feitasNaSemana = (f: Fatia, d: Dia): number => f.feitas.filter((x) => x.dia >= segunda(d) && x.dia < d).length;

/** Quantos dias combinados ainda cabem, contando este, até uma data. */
export function sessoes(m: MetaFatiada, d: Dia, ate: Dia, ano: number): number {
  const vezes = vezesNaSemana(m, d, ano);
  const domingo = somarDias(segunda(d), 6);
  let n = Math.max(0, Math.min(vezes - feitasNaSemana(m.fatia, d), quantos(d, menor(domingo, ate))));
  for (let s = somarDias(domingo, 1); s <= ate; s = somarDias(s, 7)) n += Math.min(vezes, quantos(s, ate));
  return n;
}

/** O pedaço deste dia. Sai do que havia antes dele, para não mudar depois de marcado. */
export function pedaco(m: MetaFatiada, d: Dia, ano: number): number {
  const { corte } = m.fatia;
  if (corte.tipo === "tempo") return corte.minutos;
  if (corte.tipo !== "valor") return 1;
  return Math.ceil(faltava(m.fatia, d) / Math.max(1, sessoes(m, d, fimDa(m, ano), ano)));
}

/**
 * Se o dia pede este pedaço. Os dias combinados enchem a semana a partir de segunda; o que passou em branco
 * vai para o próximo dia livre, e a semana cumprida descansa até domingo.
 */
export function pedeHoje(m: MetaFatiada, d: Dia, ano: number): boolean {
  const f = m.fatia;
  if (anoDe(d) !== ano || d < f.desde || d > fimDa(m, ano)) return false;
  if (valorDoDia(f, d) > 0) return true;
  if (m.feita || faltava(f, d) === 0) return false;
  const vezes = vezesNaSemana(m, d, ano);
  const aEstaAltura = Math.ceil((vezes * quantos(segunda(d), d)) / Math.max(5, vezes));
  return feitasNaSemana(f, d) < Math.min(vezes, aEstaAltura);
}
export const fatiasDoDia = (e: Estado, d: Dia): MetaFatiada[] =>
  e.metas.filter(ehFatiada).filter((m) => pedeHoje(m, d, e.ano));
/** A lista de passos acabou num dia anterior, e só a pessoa sabe se a meta também. */
export const semPassos = (m: MetaFatiada, d: Dia): boolean =>
  m.fatia.corte.tipo === "passos" && !m.feita && faltava(m.fatia, d) === 0;

/** Dias que ainda podem passar em branco, na meta de tantos dias. */
export const folgas = (m: MetaFatiada, d: Dia, ano: number): number => quantos(d, fimDa(m, ano)) - faltava(m.fatia, d);

// ---------- marcar ----------

/** Anota quanto foi feito no dia; zero desfaz. Chegar ao total conclui a meta. */
export function anotarFatia(e: Estado, id: string, d: Dia, valor: number): Estado {
  const meta = e.metas.find((m) => m.id === id);
  if (!meta || !ehFatiada(meta)) return e;
  const outras = meta.fatia.feitas.filter((x) => x.dia !== d);
  const fatia = {
    ...meta.fatia,
    feitas: valor > 0 ? [...outras, { dia: d, valor }].sort((a, b) => a.dia.localeCompare(b.dia)) : outras,
  };
  const mes = mesDe(d);
  const andou = fatia.feitas.some((x) => mesDe(x.dia) === mes);
  const meses = meta.meses.filter((x) => x !== mes);
  // Os passos acabam antes da meta: aí quem diz que ela acabou é a pessoa.
  const conta = fatia.corte.tipo !== "passos";
  const nova: Meta = {
    ...meta,
    fatia,
    feita: conta && completou(fatia) ? true : conta && completou(meta.fatia) ? false : meta.feita,
    meses: ehDoMes(meta) ? meta.meses : andou ? [...meses, mes].sort((a, b) => a - b) : meses,
  };
  const novo = { ...e, metas: e.metas.map((m) => (m.id === id ? nova : m)) };
  return valor > 0 && meta.area === "misogi" && !fezMisogi(e, d) ? marcarMisogi(novo, d) : novo;
}
export function marcarFatia(e: Estado, id: string, d: Dia): Estado {
  const m = e.metas.find((x) => x.id === id);
  return m && ehFatiada(m) ? anotarFatia(e, id, d, valorDoDia(m.fatia, d) ? 0 : pedaco(m, d, e.ano)) : e;
}

// ---------- quebrar ----------

/** As metas da pessoa, dos períodos em que o dia cai, que ainda não viraram pedaços. */
export const paraQuebrar = (e: Estado, d: Dia): Meta[] =>
  anoDe(d) === e.ano
    ? e.metas.filter((m) => !ehDoPlano(m) && podeQuebrar(m, d, e.ano) && inicioDa(m, e.ano) <= d && !m.fatia)
    : [];
export const podeQuebrar = (m: Meta, d: Dia, ano: number): boolean => !m.feita && fimDa(m, ano) >= d;

export const quebrar = (m: Meta, corte: Corte, vezes: number, hoje: Dia, ano: number): MetaFatiada => ({
  ...m,
  fatia: {
    corte,
    vezes,
    desde: m.fatia?.desde ?? maior(hoje, inicioDa(m, ano)),
    feitas: m.fatia?.feitas ?? [],
  },
});

const NUMERO = /(^|[\s(])(R\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(mil\b|k\b)?\s*([\p{L}]+)?/iu;
const SEM_UNIDADE = /^(para|pra|de|do|da|e|a|o|as|os|com|no|na|em|por|at[eé]|x)$/i;
/** Lê no próprio texto como a meta se divide, para a pessoa só conferir. */
export function sugerirCorte(m: Meta, hoje: Dia, ano: number): { corte: Corte; vezes: number } {
  const vezes = m.area === "misogi" ? 7 : 5;
  const tempo = { corte: { tipo: "tempo", minutos: 20 } as Corte, vezes };
  const [, , cifrao, digitos, mil, palavra = ""] = NUMERO.exec(m.texto) ?? [];
  const n = (lerNumero(digitos ?? "") ?? 0) * (mil ? 1000 : 1);
  if (!n) return tempo;
  if (cifrao || /^rea(l|is)$/i.test(palavra) || (mil && SEM_UNIDADE.test(palavra || "de")))
    return { corte: { tipo: "valor", total: n, unidade: DINHEIRO, inicial: 0 }, vezes };
  if (/^(dias?|vezes|treinos?|aulas?|corridas?)$/i.test(palavra) && Number.isInteger(n))
    return { corte: { tipo: "dias", total: n, inicial: 0 }, vezes: 7 };
  if (!palavra || SEM_UNIDADE.test(palavra)) return tempo;
  const corte: Corte = { tipo: "valor", total: n, unidade: palavra.toLowerCase(), inicial: 0 };
  const nova = quebrar({ ...m, fatia: undefined }, corte, vezes, hoje, ano);
  // Doze livros em um ano não dão um livro por dia: aí o que se combina é o tempo.
  return n >= sessoes(nova, nova.fatia.desde, fimDa(m, ano), ano) ? { corte, vezes } : tempo;
}

// ---------- palavras ----------

export function medida({ corte }: Fatia, n: number): string {
  if (corte.tipo === "valor") return corte.unidade === DINHEIRO ? `R$ ${numero(n)}` : `${numero(n)} ${corte.unidade}`;
  if (corte.tipo === "tempo") return n < 60 ? `${n} min` : `${numero(Math.round(n / 6) / 10)} h`;
  const [um, varios] = corte.tipo === "dias" ? ["dia", "dias"] : ["passo", "passos"];
  return `${numero(n)} ${n === 1 ? um : varios}`;
}
export const deQuanto = (f: Fatia, tem: number, de: number): string =>
  f.corte.tipo === "dias" || f.corte.tipo === "passos"
    ? `${numero(tem)} de ${medida(f, de)}`
    : `${medida(f, tem)} de ${medida(f, de)}`;

/** "Treinar pelo menos 345 dias do ano" se faz, num dia, só com "Treinar". */
export function semNumero(texto: string): string {
  const antes = texto.split(/\s+(?:pelo menos|no m[ií]nimo|ao menos|por)?\s*(?:R\$\s*)?\d/i)[0]?.trim() ?? "";
  return antes || texto;
}
/** O passo de um dia, na lista de passos. */
export const passoDoDia = (f: Fatia, d: Dia): string =>
  f.corte.tipo === "passos" ? (f.corte.passos[Math.min(feitoAte(f, d), f.corte.passos.length - 1)] ?? "") : "";

const curta = (t: string): string => (t.length > 25 ? `${t.slice(0, 24).trimEnd()}…` : t);
/** Como o pedaço do dia se escreve fora da placa: no lembrete e na obra. */
export function nomeDoPedaco(m: MetaFatiada, d: Dia, ano: number): string {
  const f = m.fatia;
  if (f.corte.tipo === "passos") return passoDoDia(f, d);
  if (f.corte.tipo === "dias") return semNumero(m.texto);
  return `${curta(m.texto)} (${medida(f, pedaco(m, d, ano))})`;
}

export interface Trecho {
  nome: string;
  tem: number;
  de: number;
}
/** De hoje até a meta: cada trecho cabe no seguinte. */
export function trechos(m: MetaFatiada, d: Dia, ano: number): Trecho[] {
  const f = m.fatia;
  const p = pedaco(m, d, ano);
  const fim = fimDa(m, ano);
  const mes = mesDe(d);
  const ate = (nome: string, desde: Dia, ultimo: Dia): Trecho => ({
    nome,
    tem: soma(f, desde),
    de: soma(f, desde, d) + Math.min(faltava(f, d), p * sessoes(m, d, menor(ultimo, fim), ano)),
  });
  const tipo = tipoDa(m);
  const total = alvoDe(f);
  return [
    { nome: "Hoje", tem: valorDoDia(f, d), de: Math.min(p, faltava(f, d)) },
    ate("Esta semana", segunda(d), somarDias(segunda(d), 6)),
    ...(tipo === "mes" ? [] : [ate(maiuscula(nomeDoMes(mes)), inicioDoMes(ano, mes), fimDoMes(ano, mes))]),
    {
      nome: tipo === "mes" ? maiuscula(nomeDoMes(mes)) : `O ${NOME_DO_PERIODO[tipo]}`,
      tem: feitoAte(f),
      de: Number.isFinite(total) ? total : feitoAte(f, d) + p * sessoes(m, d, fim, ano),
    },
  ];
}
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** O que já andou da meta inteira, em uma linha. */
export function andamento(m: MetaFatiada, d: Dia, ano: number): Trecho & { texto: string } {
  const t = trechos(m, d, ano).at(-1) as Trecho;
  return { ...t, texto: deQuanto(m.fatia, t.tem, t.de) };
}

/** Depois de um dia em branco, conta que a divisão se refez. Nunca fala em dívida. */
export function contaRefeita(e: Estado, d: Dia): string | null {
  const ontem = somarDias(d, -1);
  for (const m of fatiasDoDia(e, ontem)) {
    if (m.fatia.corte.tipo !== "valor" || valorDoDia(m.fatia, ontem) || !pedeHoje(m, d, e.ano)) continue;
    const [antes, agora] = [ontem, d].map((x) => medida(m.fatia, pedaco(m, x, e.ano)));
    const nome = `“${curta(m.texto)}”`;
    return antes === agora
      ? `Ontem passou em branco, e o pedaço de ${nome} nem mudou: segue em ${agora}.`
      : `Ontem passou em branco, e a conta de ${nome} se refez, de ${antes} para ${agora} por dia.`;
  }
  return null;
}

// ---------- leitura ----------

const positivo = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;
function ehCorte(x: unknown): x is Corte {
  const c = x as Record<string, unknown> | null;
  if (typeof c !== "object" || c === null) return false;
  const inicial = c.inicial === 0 || positivo(c.inicial);
  if (c.tipo === "valor") return positivo(c.total) && typeof c.unidade === "string" && inicial;
  if (c.tipo === "dias") return positivo(c.total) && inicial;
  if (c.tipo === "tempo") return positivo(c.minutos);
  return (
    c.tipo === "passos" &&
    Array.isArray(c.passos) &&
    c.passos.length > 0 &&
    c.passos.every((p) => typeof p === "string")
  );
}
/** Uma fatia estragada sai sozinha: a meta e os outros dados ficam. */
export function fatiaLida(x: unknown): Fatia | null {
  const f = x as Fatia | null | undefined;
  return f &&
    ehCorte(f.corte) &&
    Number.isInteger(f.vezes) &&
    f.vezes >= 1 &&
    f.vezes <= 7 &&
    ehDia(f.desde) &&
    Array.isArray(f.feitas) &&
    f.feitas.every((y) => ehDia(y?.dia) && positivo(y.valor))
    ? { corte: f.corte, vezes: f.vezes, desde: f.desde, feitas: f.feitas }
    : null;
}
