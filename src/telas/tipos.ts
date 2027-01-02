import type { Area, Dia, Estado, TipoPeriodo } from "../dominio";

export type FolhaAberta =
  /** As metas de um dia ou do período em que ele cai, para escrever, trocar a área e apagar. */
  | { tipo: "metas"; tempo: "dia" | TipoPeriodo; dia: Dia; area?: Area }
  | { tipo: "planoDoDia"; dia: Dia }
  /** Do dia até a meta: o caminho de uma meta quebrada. */
  | { tipo: "fatia"; id: string; dia: Dia }
  /** Quebrar uma meta em dias. Sem `id`, começa pela lista das que ainda estão inteiras. */
  | { tipo: "quebrar"; id?: string }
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
