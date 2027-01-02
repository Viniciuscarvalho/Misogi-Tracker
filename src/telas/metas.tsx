import { useState } from "preact/hooks";
import { Caminho, Pedra } from "../caminho";
import {
  type Area,
  chavePeriodo,
  type Dia,
  diaDaSemana,
  diaDoAno,
  type Estado,
  fimDoMes,
  inicioDoMes,
  intervalo,
  limitarAoAno,
  mesAtual,
  minhasMetasDe,
  type Periodo,
  periodoDe,
  quantosPeriodos,
  resumo,
  situacaoDoDia,
  somarDias,
} from "../dominio";
import { AvancoPorArea, MetasDoDia, MetasEditaveis, NovaMeta } from "../metas";
import { Icone, Passagem } from "../pecas";
import { diaCurto, diaLongo, fraseDoPeriodo, PERIODOS, SEMANA, tituloDoPeriodo } from "../textos";
import { PaginaDoPlano } from "./plano";
import type { Divisao, TelaProps } from "./tipos";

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

function Divisoes({ atual, escolher }: { atual: Divisao; escolher: (d: Divisao) => void }) {
  const todas: [Divisao, string][] = [["dia", "Dia"], ...PERIODOS];
  return (
    <div class="segmentos" role="group" aria-label="Período">
      {todas.map(([d, nome]) => (
        <button type="button" key={d} aria-pressed={atual === d} onClick={() => escolher(d)}>
          {nome}
        </button>
      ))}
    </div>
  );
}

function Setas({ antes, depois, ir }: { antes: boolean; depois: boolean; ir: (passo: 1 | -1) => void }) {
  return (
    <div>
      <button type="button" class="redondo" aria-label="Período anterior" disabled={!antes} onClick={() => ir(-1)}>
        <Icone nome="esquerda" />
      </button>
      <button type="button" class="redondo" aria-label="Próximo período" disabled={!depois} onClick={() => ir(1)}>
        <Icone nome="direita" />
      </button>
    </div>
  );
}

/** Metas de um dia qualquer do ano: dá para planejar os próximos e rever os anteriores. */
function DoDia({ estado, mudar, hoje }: Pick<TelaProps, "estado" | "mudar" | "hoje">) {
  const inicial = limitarAoAno(hoje, estado.ano);
  const [dia, setDia] = useState(inicial);
  const nome = { [hoje]: "Hoje", [somarDias(hoje, 1)]: "Amanhã", [somarDias(hoje, -1)]: "Ontem" }[dia];
  return (
    <>
      <header class="periodo">
        <h1>{nome ?? diaCurto(dia)}</h1>
        <Setas
          antes={diaDoAno(dia) > 1}
          depois={dia < `${estado.ano}-12-31`}
          ir={(passo) => setDia(somarDias(dia, passo))}
        />
      </header>
      <Passagem ordem={diaDoAno(dia)}>
        <p class="livre antes">{diaLongo(dia)}</p>
        <MetasDoDia key={dia} estado={estado} dia={dia} hoje={hoje} mudar={mudar} editavel />
      </Passagem>
    </>
  );
}

export function Metas({ divisao, ...props }: TelaProps) {
  const [atual, setAtual] = useState(divisao);
  const { plano } = props.estado;
  const noPlano = plano !== null && atual === "plano";
  const dela = atual === "plano" ? "mes" : atual;
  return (
    <main class="tela">
      {plano && (
        <div class="segmentos dois" role="group" aria-label="O que mostrar">
          <button type="button" aria-pressed={!noPlano} onClick={() => setAtual(dela)}>
            Minhas metas
          </button>
          <button type="button" aria-pressed={noPlano} onClick={() => setAtual("plano")}>
            {plano.titulo}
          </button>
        </div>
      )}
      <Passagem ordem={noPlano ? 1 : 0}>
        {noPlano ? (
          <PaginaDoPlano {...props} />
        ) : (
          <>
            <Divisoes atual={dela} escolher={setAtual} />
            <Passagem ordem={["dia", ...PERIODOS.map(([t]) => t)].indexOf(dela)}>
              {dela === "dia" ? <DoDia {...props} /> : <DoPeriodo tipo={dela} {...props} />}
            </Passagem>
          </>
        )}
      </Passagem>
    </main>
  );
}

function DoPeriodo({
  tipo,
  estado,
  mudar,
  hoje,
  abrir,
}: Pick<TelaProps, "estado" | "mudar" | "hoje" | "abrir"> & { tipo: Periodo["tipo"] }) {
  const [p, setP] = useState<Periodo>(() => periodoDe(tipo, limitarAoAno(hoje, estado.ano)));
  const [area, setArea] = useState<Area | null>(null);
  const chave = chavePeriodo(p);
  const metas = minhasMetasDe(estado, p);
  return (
    <>
      <header class="periodo">
        <h1>{tituloDoPeriodo(p, estado.ano)}</h1>
        {tipo !== "ano" && (
          <Setas antes={p.n > 1} depois={p.n < quantosPeriodos(tipo)} ir={(passo) => setP({ ...p, n: p.n + passo })} />
        )}
      </header>
      <Passagem ordem={p.n}>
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

        {!estado.plano && (
          <button type="button" class="texto" onClick={() => abrir({ tipo: "plano" })}>
            Trazer um plano do Claude
          </button>
        )}

        {metas.length > 0 && (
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
      </Passagem>
    </>
  );
}
