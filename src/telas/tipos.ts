import type { Dia, Estado } from "../dominio";

export type FolhaAberta =
  { tipo: "habito" | "aventura"; i: number } | { tipo: "registro" | "misogi" | "dados" | "novoAno" | "lembrete" };

export interface TelaProps {
  estado: Estado;
  hoje: Dia;
  mudar: (f: (e: Estado) => Estado) => void;
  abrir: (f: FolhaAberta) => void;
}
