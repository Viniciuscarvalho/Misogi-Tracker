import { useState } from "preact/hooks";
import {
  anoDe,
  bimestreDe,
  corrente,
  type Dia,
  diaDaSemana,
  diaDoAno,
  diasNoAno,
  habitosDoDia,
  marcaDe,
  marcar,
  semanaDe,
  situacaoDoDia,
  trimestreDe,
} from "../dominio";
import { Titulo } from "../pecas";
import { Desenho, Personagem } from "../personagens";
import { bimestre, contar, diaLongo, SEMANA } from "../textos";
import { Avanco } from "./misogi";
import type { TelaProps } from "./tipos";

export function Hoje({ estado, mudar, hoje, abrir }: TelaProps) {
  const [escolhido, setEscolhido] = useState<Dia | null>(null);
  // Se o dia virou com o app aberto, a escolha de ontem continua válida, mas o padrão acompanha o relógio.
  const dia = escolhido ?? hoje;
  const habitos = habitosDoDia(estado, dia);
  const tri = trimestreDe(hoje) - 1;
  const bi = bimestreDe(hoje) - 1;
  const aventura = estado.aventuras[bi];
  const unico = habitos.length === 1;
  return (
    <main class="tela">
      <Titulo
        antes="dia"
        verde={String(diaDoAno(dia))}
        depois={`de ${diasNoAno(estado.ano)}`}
        legenda={diaLongo(dia)}
      />

      <nav class="semana" aria-label="Dias da semana">
        {semanaDe(hoje).map((d) => {
          const fora = d > hoje || anoDe(d) !== estado.ano;
          return (
            <button
              type="button"
              key={d}
              disabled={fora}
              aria-label={diaLongo(d)}
              aria-current={d === dia ? "date" : undefined}
              onClick={() => setEscolhido(d === hoje ? null : d)}
            >
              <span class="mono">{SEMANA[diaDaSemana(d)]?.[0]}</span>
              <b>{Number(d.slice(8))}</b>
              <i class={`ponto ${fora ? "futuro" : situacaoDoDia(estado, d)}`} />
            </button>
          );
        })}
      </nav>

      <section aria-label="Hábitos do dia" class="pilha">
        {habitos.map((i) => {
          const h = estado.habitos[i];
          if (!h) return null;
          const marca = marcaDe(estado, dia, i);
          const dias = corrente(estado, i, hoje);
          return (
            <article class={unico ? "cartao habito grande" : "cartao habito"} key={i}>
              <div class="habito-topo">
                <h2>{h.nome}</h2>
                <p class="mono">{dias > 0 ? `corrente de ${contar(dias, "dia", "dias")}` : "comece a corrente"}</p>
              </div>
              <div class="palco">
                <Personagem n={i} humor={marca ?? "esperando"} />
              </div>
              <div class="marcas">
                <button
                  type="button"
                  aria-pressed={marca === "completo"}
                  onClick={() => mudar((e) => marcar(e, dia, i, "completo"))}
                >
                  <b>Completo</b>
                  <span>{h.meta}</span>
                </button>
                <button
                  type="button"
                  class="min"
                  aria-pressed={marca === "minimo"}
                  onClick={() => mudar((e) => marcar(e, dia, i, "minimo"))}
                >
                  <b>Mínimo</b>
                  <span>{h.minimo}</span>
                </button>
              </div>
            </article>
          );
        })}
        {!estado.habitos[tri] && anoDe(hoje) === estado.ano && (
          <button type="button" class="cartao convite" onClick={() => abrir({ tipo: "habito", i: tri })}>
            <Personagem n={tri} />
            <span>
              <b>Escolha o hábito do {tri + 1}º trimestre</b>
              <span>Só um. Ele se soma aos que você já tem.</span>
            </span>
          </button>
        )}
        {habitos.length === 0 && estado.habitos[tri] && (
          <p class="cartao recado">
            {anoDe(hoje) === estado.ano
              ? "Nada combinado para este dia. Descansar também conta."
              : `O ano ${estado.ano} terminou. Veja como foi em Metas.`}
          </p>
        )}
      </section>

      <section class="cartao verde">
        <Avanco estado={estado} hoje={hoje} />
        <button type="button" class="principal" onClick={() => abrir({ tipo: "registro" })}>
          Registrar avanço
        </button>
      </section>

      <button type="button" class="cartao convite aventura-do-dia" onClick={() => abrir({ tipo: "aventura", i: bi })}>
        <Desenho n={bi} />
        <span>
          <b>{aventura?.titulo ?? "Escolha uma mini-aventura"}</b>
          <span>{aventura?.feitaEm ? "feita" : `para ${bimestre(bi)}`}</span>
        </span>
      </button>
    </main>
  );
}
