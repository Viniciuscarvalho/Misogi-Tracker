import { bimestreDe } from "../dominio";
import { Desenho } from "../personagens";
import { bimestre, diaCurto } from "../textos";
import type { TelaProps } from "./tipos";

export function Aventuras({ estado, hoje, abrir }: TelaProps) {
  const feitas = estado.aventuras.filter((a) => a?.feitaEm).length;
  const atual = bimestreDe(hoje) - 1;
  return (
    <main class="tela">
      <header>
        <h1>Seis mini-aventuras</h1>
        <p class="frase">
          {feitas === 0
            ? "Uma coisa diferente a cada dois meses: uma trilha nova, uma receita difícil, uma cidade que você não conhece."
            : feitas === 6
              ? "As seis estão carimbadas."
              : `${feitas} ${feitas === 1 ? "carimbada" : "carimbadas"}, ${6 - feitas} pela frente.`}
        </p>
      </header>
      <ol class="aventuras">
        {estado.aventuras.map((a, i) => (
          <li key={i}>
            <button
              type="button"
              class={a || i === atual ? "" : "longe"}
              onClick={() => abrir({ tipo: "aventura", i })}
            >
              <Desenho n={i} />
              <span class="aventura-texto">
                <b>{a?.titulo ?? (i === atual ? "Escolher agora" : "A escolher")}</b>
                <span>{bimestre(i)}</span>
              </span>
              {a?.feitaEm && (
                <span class="carimbo">
                  feita
                  <b>{diaCurto(a.feitaEm)}</b>
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>
    </main>
  );
}
