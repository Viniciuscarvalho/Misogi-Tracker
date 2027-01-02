import { type Area, type Dia, diaDaSemana, mesDe, type Periodo, type Resumo, type TipoPeriodo } from "./dominio";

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

export const NOME_DO_PERIODO: Record<TipoPeriodo, string> = {
  mes: "mês",
  trimestre: "trimestre",
  semestre: "semestre",
  ano: "ano",
};

export const NOME_DA_AREA: Record<Area, string> = {
  misogi: "Misogi",
  profissional: "Profissional",
  pessoal: "Pessoal",
  saude: "Saúde",
  financeiro: "Financeiro",
};

export const nomeDoMes = (m: number) => MESES[m - 1] ?? "";
export const mesCurto = (m: number) => nomeDoMes(m).slice(0, 3);
export const diaCurto = (d: Dia) => `${Number(d.slice(8))} ${mesCurto(mesDe(d))}`;
export const diaLongo = (d: Dia) => `${SEMANA[diaDaSemana(d)]}, ${Number(d.slice(8))} de ${nomeDoMes(mesDe(d))}`;
export const bimestre = (i: number) => `${mesCurto(i * 2 + 1)} e ${mesCurto(i * 2 + 2)}`;
export const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const contar = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function tituloDoPeriodo(p: Periodo, ano: number): string {
  if (p.tipo === "mes") return maiuscula(nomeDoMes(p.n));
  if (p.tipo === "ano") return String(ano);
  return `${maiuscula(p.tipo)} ${p.n}`;
}
/** "1,5" e "1.5" valem o mesmo; "1.000" é mil. Devolve null se não for um número maior que zero. */
export function lerNumero(texto: string): number | null {
  const semMilhar = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(texto.trim()) ? texto.replaceAll(".", "") : texto;
  const limpo = semMilhar.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  const n = Number(limpo);
  return n > 0 ? n : null;
}

/** O resumo do período em uma frase. */
export function fraseDoPeriodo(r: Resumo, unidade: string): string {
  if (r.constancia === null)
    return r.avanco > 0 ? `Você registrou ${numero(r.avanco)} ${unidade}.` : "Ainda não há nada para contar aqui.";
  const vezes = `${contar(r.completos, "vez completo", "vezes completo")} e ${contar(r.minimos, "vez no mínimo", "vezes no mínimo")}`;
  const avanco = r.avanco > 0 ? ` Somou ${numero(r.avanco)} ${unidade}.` : "";
  return `Você apareceu em ${r.constancia}% dos dias combinados: ${vezes}.${avanco}`;
}
