import { bimestreDe } from "../dominio";
import { Titulo } from "../pecas";
import { Desenho } from "../personagens";
import { bimestre, diaCurto } from "../textos";
import type { TelaProps } from "./tipos";

export function Aventuras({ estado, hoje, abrir }: TelaProps) {
  const feitas = estado.aventuras.filter((a) => a?.feitaEm).length;
  const atual = bimestreDe(hoje) - 1;
  return (
    <main class="tela">
      <Titulo antes="mini" verde="aventuras" legenda={`${feitas} de 6 feitas`} />
      <div class="aventuras">
        {estado.aventuras.map((a, i) => (
          <button
            type="button"
            key={i}
            class={`cartao${a?.feitaEm ? " feita" : ""}${a ? "" : " aberta"}`}
            onClick={() => abrir({ tipo: "aventura", i })}
          >
            <span class="mono">{bimestre(i)}</span>
            <Desenho n={i} />
            <b>{a?.titulo ?? (i === atual ? "escolher agora" : "a escolher")}</b>
            {a?.feitaEm && <span class="mono">feita em {diaCurto(a.feitaEm)}</span>}
          </button>
        ))}
      </div>
      <p class="nota">
        Uma coisa diferente a cada dois meses: uma trilha nova, uma receita difícil, uma cidade que você não conhece.
      </p>
    </main>
  );
}
