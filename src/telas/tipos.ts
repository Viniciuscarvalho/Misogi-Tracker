import type { Dia, Estado, TipoPeriodo } from "../dominio";

export type FolhaAberta =
  | { tipo: "habito" | "aventura"; i: number }
  | { tipo: "registro" | "misogi" | "dados" | "novoAno" | "lembrete" | "plano" | "premios" | "avisoDoPlano" };

/** As divisões da aba Metas. */
export type Divisao = "dia" | TipoPeriodo | "plano";

export interface TelaProps {
  estado: Estado;
  hoje: Dia;
  mudar: (f: (e: Estado) => Estado) => void;
  abrir: (f: FolhaAberta) => void;
  /** Em que divisão a aba Metas abre. */
  divisao: Divisao;
  verMetas: (d: Divisao) => void;
}
