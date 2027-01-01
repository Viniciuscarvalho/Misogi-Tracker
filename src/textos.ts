import { type Dia, diaDaSemana, mesDe, mesesDo, type Periodo, type TipoPeriodo } from "./dominio";

export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const PERIODOS: [TipoPeriodo, string][] = [
  ["mes", "Mês"],
  ["trimestre", "Trimestre"],
  ["semestre", "Semestre"],
  ["ano", "Ano"],
];

export const nomeDoMes = (m: number) => MESES[m - 1] ?? "";
export const mesCurto = (m: number) => nomeDoMes(m).slice(0, 3);
export const diaCurto = (d: Dia) => `${Number(d.slice(8))} ${mesCurto(mesDe(d))}`;
export const diaLongo = (d: Dia) => `${SEMANA[diaDaSemana(d)]}, ${Number(d.slice(8))} de ${nomeDoMes(mesDe(d))}`;
export const bimestre = (i: number) => `${mesCurto(i * 2 + 1)} e ${mesCurto(i * 2 + 2)}`;
export const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const contar = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

export function tituloDoPeriodo(p: Periodo, ano: number): string {
  if (p.tipo === "mes") return nomeDoMes(p.n);
  if (p.tipo === "ano") return String(ano);
  return `${p.n}º ${p.tipo}`;
}
export function faixaDoPeriodo(p: Periodo, ano: number): string {
  const m = mesesDo(p);
  if (p.tipo === "mes") return String(ano);
  return `${nomeDoMes(m[0] as number)} a ${nomeDoMes(m[m.length - 1] as number)}`;
}

/** "1,5" e "1.5" valem o mesmo. Devolve null se não for um número maior que zero. */
export function lerNumero(texto: string): number | null {
  const limpo = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  const n = Number(limpo);
  return n > 0 ? n : null;
}
