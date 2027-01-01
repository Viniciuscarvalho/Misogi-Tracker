import { useState } from "preact/hooks";
import {
  chavePeriodo,
  type Dia,
  diaDaSemana,
  type Estado,
  fimDoMes,
  inicioDoMes,
  intervalo,
  limitarAoAno,
  mesesDo,
  type Periodo,
  periodoDe,
  quantosPeriodos,
  resumo,
  situacaoDoDia,
} from "../dominio";
import { Icone, Titulo } from "../pecas";
import { diaCurto, faixaDoPeriodo, nomeDoMes, numero, PERIODOS, tituloDoPeriodo } from "../textos";
import type { TelaProps } from "./tipos";

const SITUACAO = {
  livre: "sem hábito",
  vazio: "sem registro",
  parcial: "em parte",
  minimo: "mínimo",
  completo: "completo",
};

function Mes({ estado, mes, hoje, grande }: { estado: Estado; mes: number; hoje: Dia; grande: boolean }) {
  const dias = intervalo(inicioDoMes(estado.ano, mes), fimDoMes(estado.ano, mes));
  return (
    <div class={grande ? "mes grande" : "mes"}>
      {!grande && <h3>{nomeDoMes(mes)}</h3>}
      <div class="grade">
        {dias.map((d, i) => {
          const s = d > hoje ? "futuro" : situacaoDoDia(estado, d);
          return (
            <i
              key={d}
              class={`ponto ${s}${d === hoje ? " hoje" : ""}`}
              style={i === 0 ? { gridColumnStart: diaDaSemana(d) + 1 } : undefined}
              role="img"
              aria-label={`${diaCurto(d)}: ${s === "futuro" ? "ainda não chegou" : SITUACAO[s]}`}
            >
              {grande ? Number(d.slice(8)) : null}
            </i>
          );
        })}
      </div>
    </div>
  );
}

export function Metas({ estado, mudar, hoje }: TelaProps) {
  const [p, setP] = useState<Periodo>(() => periodoDe("mes", limitarAoAno(hoje, estado.ano)));
  const [texto, setTexto] = useState("");
  const r = resumo(estado, p, hoje);
  const chave = chavePeriodo(p);
  const metas = estado.metas.filter((m) => m.periodo === chave);
  const total = quantosPeriodos(p.tipo);
  return (
    <main class="tela">
      <div class="segmentos" role="group" aria-label="Período">
        {PERIODOS.map(([tipo, nome]) => (
          <button
            type="button"
            key={tipo}
            aria-pressed={p.tipo === tipo}
            onClick={() => setP(periodoDe(tipo, limitarAoAno(hoje, estado.ano)))}
          >
            {nome}
          </button>
        ))}
      </div>
      <div class="navegar">
        <button
          type="button"
          class="redondo"
          aria-label="Período anterior"
          disabled={p.n === 1}
          onClick={() => setP({ ...p, n: p.n - 1 })}
        >
          <Icone nome="esquerda" />
        </button>
        <Titulo verde={tituloDoPeriodo(p, estado.ano)} legenda={faixaDoPeriodo(p, estado.ano)} />
        <button
          type="button"
          class="redondo"
          aria-label="Próximo período"
          disabled={p.n === total}
          onClick={() => setP({ ...p, n: p.n + 1 })}
        >
          <Icone nome="direita" />
        </button>
      </div>

      <section class="cartao">
        <dl class="numeros">
          <div>
            <dd>{r.constancia === null ? "–" : `${r.constancia}%`}</dd>
            <dt>constância</dt>
          </div>
          <div>
            <dd>{r.completos}</dd>
            <dt>completos</dt>
          </div>
          <div>
            <dd>{r.minimos}</dd>
            <dt>mínimos</dt>
          </div>
          <div>
            <dd>{numero(r.avanco)}</dd>
            <dt>{estado.misogi.unidade}</dt>
          </div>
        </dl>
        <div class={`meses ${p.tipo}`}>
          {mesesDo(p).map((m) => (
            <Mes key={m} estado={estado} mes={m} hoje={hoje} grande={p.tipo === "mes"} />
          ))}
        </div>
        <p class="legenda" aria-hidden="true">
          <i class="ponto completo" /> completo <i class="ponto minimo" /> mínimo <i class="ponto parcial" /> em parte
        </p>
      </section>

      <section>
        <h2 class="secao">metas {p.tipo === "ano" ? "do ano" : p.tipo === "mes" ? "do mês" : `do ${p.tipo}`}</h2>
        <ul class="cartao lista">
          {metas.map((m) => (
            <li key={m.id}>
              <label>
                <input
                  type="checkbox"
                  checked={m.feita}
                  onChange={() =>
                    mudar((e) => ({ ...e, metas: e.metas.map((x) => (x.id === m.id ? { ...x, feita: !x.feita } : x)) }))
                  }
                />
                <span>{m.texto}</span>
              </label>
              <button
                type="button"
                class="apagar"
                aria-label={`Apagar a meta ${m.texto}`}
                onClick={() => mudar((e) => ({ ...e, metas: e.metas.filter((x) => x.id !== m.id) }))}
              >
                <Icone nome="x" />
              </button>
            </li>
          ))}
          <li>
            <form
              class="nova"
              onSubmit={(ev) => {
                ev.preventDefault();
                const t = texto.trim();
                if (!t) return;
                mudar((e) => ({
                  ...e,
                  metas: [...e.metas, { id: crypto.randomUUID(), periodo: chave, texto: t, feita: false }],
                }));
                setTexto("");
              }}
            >
              <input
                type="text"
                aria-label="Nova meta"
                placeholder="Nova meta"
                maxLength={120}
                enterkeyhint="done"
                value={texto}
                onInput={(ev) => setTexto(ev.currentTarget.value)}
              />
              <button class="redondo" aria-label="Adicionar meta">
                <Icone nome="mais" />
              </button>
            </form>
          </li>
        </ul>
      </section>
    </main>
  );
}
