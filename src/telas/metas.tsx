import { useEffect, useRef, useState } from "preact/hooks";
import { Caminho, Pedra } from "../caminho";
import {
  AREAS,
  type Area,
  chavePeriodo,
  type Dia,
  diaDaSemana,
  type Estado,
  ehDoMes,
  fimDoMes,
  inicioDoMes,
  intervalo,
  limitarAoAno,
  mesAtual,
  metasDoMes,
  metasQuePassamPor,
  type Periodo,
  periodoDe,
  quantosPeriodos,
  resumo,
  situacaoDoDia,
} from "../dominio";
import { AvancoPorArea, CheckDoMes, MetasEditaveis } from "../metas";
import { Icone } from "../pecas";
import { diaCurto, fraseDoPeriodo, NOME_DA_AREA, nomeDoMes, PERIODOS, SEMANA, tituloDoPeriodo } from "../textos";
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
function NovaMeta({
  area,
  escolher,
  guardar,
}: {
  area: Area | null;
  escolher: (a: Area | null) => void;
  guardar: (texto: string) => void;
}) {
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
      class="nova-meta"
      onSubmit={(ev) => {
        ev.preventDefault();
        concluir();
      }}
      onFocusOut={(ev) => {
        // Ir do texto para a área ainda é escrever a mesma meta.
        if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) concluir();
      }}
    >
      <div class="nova">
        <input
          type="text"
          aria-label="Nova meta"
          placeholder="Escrever uma meta"
          maxLength={120}
          enterkeyhint="done"
          value={texto}
          onInput={(ev) => escrever(ev.currentTarget.value)}
        />
        <button class="redondo" aria-label="Adicionar meta">
          <Icone nome="mais" />
        </button>
      </div>
      <div class="areas" role="group" aria-label="Área da nova meta">
        {AREAS.map((a) => (
          <button
            type="button"
            key={a}
            aria-pressed={area === a}
            // Mantém o teclado aberto: escolher a área não pode guardar a meta antes da hora.
            onPointerDown={(ev) => ev.preventDefault()}
            onMouseDown={(ev) => ev.preventDefault()}
            onClick={() => escolher(area === a ? null : a)}
          >
            {NOME_DA_AREA[a]}
          </button>
        ))}
      </div>
    </form>
  );
}

export function Metas({ estado, mudar, hoje }: TelaProps) {
  const [p, setP] = useState<Periodo>(() => periodoDe("mes", limitarAoAno(hoje, estado.ano)));
  const [area, setArea] = useState<Area | null>(null);
  const chave = chavePeriodo(p);
  const metas = estado.metas.filter((m) => m.periodo === chave);
  const passam = metasQuePassamPor(estado, p);
  const maiores =
    p.tipo === "mes" && p.n <= mesAtual(estado, hoje) ? metasDoMes(estado, p.n).filter((m) => !ehDoMes(m)) : [];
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
          <MetasEditaveis estado={estado} metas={metas} mudar={mudar} hoje={hoje} />
          <li>
            <NovaMeta
              key={chave}
              area={area}
              escolher={setArea}
              guardar={(t) =>
                mudar((e) => ({
                  ...e,
                  metas: [
                    ...e.metas,
                    {
                      id: crypto.randomUUID(),
                      periodo: chave,
                      area,
                      texto: t,
                      feita: false,
                      meses: [],
                      desde: Math.max(1, mesAtual(e, hoje)),
                    },
                  ],
                }))
              }
            />
          </li>
        </ul>
        {tipo !== "mes" && metas.length > 0 && (
          <p class="livre">O quadrado conclui a meta. Os círculos marcam os meses em que você avançou.</p>
        )}
        {metas.length === 0 && (
          <p class="livre">Escolha a área e escreva. Nem toda meta precisa estar ligada ao misogi.</p>
        )}
      </section>

      {maiores.length > 0 && (
        <section>
          <h2>Check de {nomeDoMes(p.n)}</h2>
          <p class="livre antes">Você avançou nestas metas maiores este mês?</p>
          <CheckDoMes metas={maiores} mes={p.n} mudar={mudar} />
        </section>
      )}

      {(tipo === "mes" ? metas.length + maiores.length : passam.length) > 0 && (
        <section>
          <h2>{tipo === "mes" ? "Avanço por área" : "Áreas, mês a mês"}</h2>
          <AvancoPorArea estado={estado} periodo={p} hoje={hoje} />
        </section>
      )}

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
