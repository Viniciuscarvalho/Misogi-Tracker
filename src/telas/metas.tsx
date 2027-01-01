import { useEffect, useRef, useState } from "preact/hooks";
import { Caminho, Pedra } from "../caminho";
import {
  chavePeriodo,
  type Dia,
  diaDaSemana,
  type Estado,
  fimDoMes,
  inicioDoMes,
  intervalo,
  limitarAoAno,
  type Periodo,
  periodoDe,
  quantosPeriodos,
  resumo,
  situacaoDoDia,
} from "../dominio";
import { Icone } from "../pecas";
import { diaCurto, fraseDoPeriodo, PERIODOS, SEMANA, tituloDoPeriodo } from "../textos";
import type { TelaProps } from "./tipos";

const SITUACAO = {
  livre: "sem hábito",
  vazio: "vazio",
  parcial: "em parte",
  minimo: "mínimo",
  completo: "completo",
  futuro: "ainda não chegou",
};

function Mes({ estado, mes, hoje }: { estado: Estado; mes: number; hoje: Dia }) {
  const dias = intervalo(inicioDoMes(estado.ano, mes), fimDoMes(estado.ano, mes));
  return (
    <div class="calendario">
      {SEMANA.map((s) => (
        <abbr key={s} title={s}>
          {s[0]}
        </abbr>
      ))}
      {dias.map((d, i) => {
        const s = d > hoje ? "futuro" : situacaoDoDia(estado, d);
        return (
          <div
            key={d}
            class={d === hoje ? "dia hoje" : "dia"}
            style={i === 0 ? { gridColumnStart: diaDaSemana(d) + 1 } : undefined}
            role="img"
            aria-label={`${diaCurto(d)}: ${SITUACAO[s]}`}
          >
            <span>{Number(d.slice(8))}</span>
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <Pedra situacao={s} r={8.5} />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

/**
 * No iPhone, o OK do teclado só tira o foco, sem enviar o formulário. Por isso a meta é guardada
 * sempre que a pessoa sai do campo: fechando o teclado, trocando de tela ou deixando o app.
 */
function NovaMeta({ guardar }: { guardar: (texto: string) => void }) {
  const [texto, setTexto] = useState("");
  const escrito = useRef("");
  const ultimoGuardar = useRef(guardar);
  ultimoGuardar.current = guardar;
  const escrever = (t: string) => {
    escrito.current = t;
    setTexto(t);
  };
  const concluir = () => {
    const t = escrito.current.trim();
    escrever("");
    if (t) ultimoGuardar.current(t);
  };
  useEffect(() => {
    const aoEsconder = () => document.visibilityState === "hidden" && concluir();
    window.addEventListener("pagehide", concluir);
    document.addEventListener("visibilitychange", aoEsconder);
    return () => {
      window.removeEventListener("pagehide", concluir);
      document.removeEventListener("visibilitychange", aoEsconder);
      concluir();
    };
  }, []);
  return (
    <form
      class="nova"
      onSubmit={(ev) => {
        ev.preventDefault();
        concluir();
      }}
    >
      <input
        type="text"
        aria-label="Nova meta"
        placeholder="Escrever uma meta"
        maxLength={120}
        enterkeyhint="done"
        value={texto}
        onInput={(ev) => escrever(ev.currentTarget.value)}
        onBlur={concluir}
      />
      <button class="redondo" aria-label="Adicionar meta">
        <Icone nome="mais" />
      </button>
    </form>
  );
}

export function Metas({ estado, mudar, hoje }: TelaProps) {
  const [p, setP] = useState<Periodo>(() => periodoDe("mes", limitarAoAno(hoje, estado.ano)));
  const chave = chavePeriodo(p);
  const metas = estado.metas.filter((m) => m.periodo === chave);
  const { tipo } = p;
  return (
    <main class="tela">
      <div class="segmentos" role="group" aria-label="Período">
        {PERIODOS.map(([t, nome]) => (
          <button
            type="button"
            key={t}
            aria-pressed={tipo === t}
            onClick={() => setP(periodoDe(t, limitarAoAno(hoje, estado.ano)))}
          >
            {nome}
          </button>
        ))}
      </div>
      <header class="periodo">
        <h1>{tituloDoPeriodo(p, estado.ano)}</h1>
        {tipo !== "ano" && (
          <div>
            <button
              type="button"
              class="redondo"
              aria-label="Período anterior"
              disabled={p.n === 1}
              onClick={() => setP({ ...p, n: p.n - 1 })}
            >
              <Icone nome="esquerda" />
            </button>
            <button
              type="button"
              class="redondo"
              aria-label="Próximo período"
              disabled={p.n === quantosPeriodos(tipo)}
              onClick={() => setP({ ...p, n: p.n + 1 })}
            >
              <Icone nome="direita" />
            </button>
          </div>
        )}
      </header>
      <section>
        <h2>Metas {tipo === "ano" ? "do ano" : tipo === "mes" ? "do mês" : `do ${tipo}`}</h2>
        <ul class="lista">
          {metas.map((m) => (
            <li key={m.id}>
              <label>
                <input
                  type="checkbox"
                  checked={m.feita}
                  onChange={() =>
                    mudar((e) => ({
                      ...e,
                      metas: e.metas.map((x) => (x.id === m.id ? { ...x, feita: !x.feita } : x)),
                    }))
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
            <NovaMeta
              key={chave}
              guardar={(t) =>
                mudar((e) => ({
                  ...e,
                  metas: [...e.metas, { id: crypto.randomUUID(), periodo: chave, texto: t, feita: false }],
                }))
              }
            />
          </li>
        </ul>
        {metas.length === 0 && <p class="livre">Pode ser qualquer coisa, mesmo sem ligação com o seu misogi.</p>}
      </section>

      <div>
        <h2>Seus dias</h2>
        <p class="frase">{fraseDoPeriodo(resumo(estado, p, hoje), estado.misogi.unidade)}</p>
      </div>

      {tipo === "mes" ? (
        <Mes estado={estado} mes={p.n} hoje={hoje} />
      ) : (
        <Caminho estado={estado} periodo={{ tipo, n: p.n }} hoje={hoje} />
      )}
      <ul class="legenda" aria-hidden="true">
        {(["completo", "minimo", "parcial", "vazio"] as const).map((s) => (
          <li key={s}>
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <Pedra situacao={s} r={8.5} />
            </svg>
            {SITUACAO[s]}
          </li>
        ))}
      </ul>
    </main>
  );
}
