import { useEffect, useRef, useState } from "preact/hooks";
import { Pedra } from "./caminho";
import {
  AREAS,
  type Area,
  checada,
  checarDoDia,
  checarMeta,
  type Dia,
  type Estado,
  ehDoMes,
  fezDoPlano,
  fezMisogi,
  type Meta,
  type MetaDoDia,
  marcarPlano,
  mesAtual,
  mesDe,
  mesesDo,
  metasDoDia,
  minhasMetasDe,
  mudarMeta,
  type Periodo,
  periodoDaChave,
  periodoDe,
  porArea,
  situacaoDaArea,
  tirarDoDia,
} from "./dominio";
import { Icone } from "./pecas";
import { doDiaNoPlano, idDaRotina } from "./plano";
import { LinhaDoPlano } from "./telas/plano";
import type { TelaProps } from "./telas/tipos";
import { contar, mesCurto, NOME_DA_AREA, nomeDoMes, PERIODOS, tituloDoPeriodo } from "./textos";

type Props = Pick<TelaProps, "estado" | "mudar" | "hoje"> & { metas: Meta[] };

/** Uma meta com o seu check. O que vem embaixo do texto depende da tela. */
function Linha({
  meta,
  mudar,
  children,
}: {
  meta: Meta;
  mudar: TelaProps["mudar"];
  children?: preact.ComponentChildren;
}) {
  return (
    <div class="meta">
      <label>
        <input
          type="checkbox"
          checked={meta.feita}
          onChange={() => mudar((e) => mudarMeta(e, meta.id, { feita: !meta.feita }))}
        />
        <span>{meta.texto}</span>
      </label>
      {children}
    </div>
  );
}

/** O centro do dia: o passo que a pessoa quer dar no misogi. Cumprir um passo marca o dia. */
export function PassosDoMisogi({
  estado,
  dia,
  hoje,
  mudar,
}: Pick<TelaProps, "estado" | "mudar" | "hoje"> & { dia: Dia }) {
  const passos = metasDoDia(estado, dia).filter((m) => m.area === "misogi");
  const fez = fezMisogi(estado, dia);
  return (
    <ul class="lista passos-do-dia">
      {passos.map((m) => (
        <LinhaDoDia key={m.id} meta={m} dia={dia} hoje={hoje} mudar={mudar} />
      ))}
      <li>
        <NovaMeta
          rotulo={fez ? "O que você fez?" : "Qual é o passo de hoje?"}
          guardar={(texto) =>
            // Com o dia já marcado, o que se escreve é o que foi feito.
            mudar((e) => ({
              ...e,
              doDia: [
                ...e.doDia,
                {
                  id: crypto.randomUUID(),
                  area: "misogi",
                  texto,
                  desde: dia,
                  ate: dia,
                  feitas: fezMisogi(e, dia) ? [dia] : [],
                },
              ],
            }))
          }
        />
      </li>
    </ul>
  );
}

function LinhaDoDia({
  meta: m,
  dia,
  hoje,
  mudar,
  children,
}: Pick<TelaProps, "mudar" | "hoje"> & { meta: MetaDoDia; dia: Dia; children?: preact.ComponentChildren }) {
  return (
    <li>
      <div class="meta">
        <label>
          <input
            type="checkbox"
            checked={m.feitas.includes(dia)}
            disabled={dia > hoje}
            onChange={() => mudar((e) => checarDoDia(e, m.id, dia))}
          />
          <span>{m.texto}</span>
        </label>
        <small>
          {[
            m.area && m.area !== "misogi" && NOME_DA_AREA[m.area],
            m.ate !== m.desde && "todo dia",
            m.ate !== m.desde && m.feitas.length > 0 && `feita ${contar(m.feitas.length, "vez", "vezes")}`,
          ]
            .filter(Boolean)
            .join(", ")}
        </small>
      </div>
      {children}
    </li>
  );
}

/**
 * As metas de um dia, com o campo para escrever outra. Em Metas aparecem todas e dá para apagar. Em Hoje, o misogi e
 * o plano têm lugar próprio e ficam fora desta lista.
 */
export function MetasDoDia({
  estado,
  dia,
  hoje,
  mudar,
  editavel = false,
}: Pick<TelaProps, "estado" | "mudar" | "hoje"> & { dia: Dia; editavel?: boolean }) {
  const [area, setArea] = useState<Area | null>(null);
  const [repete, setRepete] = useState(false);
  const metas = metasDoDia(estado, dia).filter((m) => editavel || m.area !== "misogi");
  const { plano } = estado;
  const doPlano = editavel && plano && doDiaNoPlano(plano, dia);
  return (
    <ul class="lista">
      {doPlano && (
        <LinhaDoPlano
          texto={doPlano.texto}
          links={doPlano.links}
          nota={plano.titulo}
          feito={fezDoPlano(estado, idDaRotina(dia))}
          marcar={() => mudar((e) => marcarPlano(e, idDaRotina(dia)))}
          futuro={dia > hoje}
        />
      )}
      {porArea(metas).flatMap((g) =>
        g.metas.map((m) => (
          <LinhaDoDia key={m.id} meta={m} dia={dia} hoje={hoje} mudar={mudar}>
            {/* Num dia que já passou, apagar uma meta que se repete levaria junto o que veio depois. */}
            {editavel && (m.ate === m.desde || dia >= hoje) && (
              <button
                type="button"
                class="apagar"
                aria-label={m.ate === m.desde ? `Apagar a meta ${m.texto}` : `Parar de repetir ${m.texto}`}
                onClick={() => mudar((e) => tirarDoDia(e, m.id, dia))}
              >
                <Icone nome="x" />
              </button>
            )}
          </LinhaDoDia>
        )),
      )}
      <li>
        <NovaMeta
          area={area}
          escolher={setArea}
          areas={editavel ? AREAS : AREAS.filter((a) => a !== "misogi")}
          repete={repete}
          repetir={setRepete}
          guardar={(texto) => {
            const nova = { id: crypto.randomUUID(), area, texto, desde: dia, ate: repete ? null : dia, feitas: [] };
            mudar((e) => ({ ...e, doDia: [...e.doDia, nova] }));
            setRepete(false);
          }}
        />
      </li>
    </ul>
  );
}

/** Em Hoje: cada meta só no seu período. O quadrado conclui, como em Metas; o círculo marca o avanço do mês. */
export function MetasPorPeriodo({
  estado,
  dia,
  mudar,
  verMetas,
}: Pick<TelaProps, "estado" | "mudar" | "verMetas"> & { dia: Dia }) {
  const mes = mesDe(dia);
  return (
    <>
      {PERIODOS.map(([tipo, nome]) => {
        const p = periodoDe(tipo, dia);
        const metas = minhasMetasDe(estado, p);
        const titulo = tituloDoPeriodo(p, estado.ano);
        return (
          <div key={tipo} class="por-periodo">
            <h3>
              {tipo === "ano" || tipo === "mes" ? `${nome}: ${titulo.toLowerCase()}` : titulo}
              {metas.length > 0 && (
                <span>
                  {metas.filter((m) => m.feita).length} de {metas.length}
                </span>
              )}
            </h3>
            {metas.length > 0 ? (
              <ul class="lista">
                {porArea(metas).flatMap((g) =>
                  g.metas.map((m) => (
                    <li key={m.id}>
                      <Linha meta={m} mudar={mudar}>
                        <small>{m.area && NOME_DA_AREA[m.area]}</small>
                        {tipo !== "mes" && !m.feita && (
                          <button
                            type="button"
                            class="avancei"
                            aria-pressed={checada(m, mes)}
                            onClick={() => mudar((e) => checarMeta(e, m.id, mes))}
                          >
                            <svg viewBox="-10 -10 20 20" aria-hidden="true">
                              <Pedra situacao={checada(m, mes) ? "completo" : "vazio"} r={8.5} />
                            </svg>
                            Avancei em {nomeDoMes(mes)}
                          </button>
                        )}
                      </Linha>
                    </li>
                  )),
                )}
              </ul>
            ) : (
              <button type="button" class="texto" onClick={() => verMetas(tipo)}>
                Escrever a primeira meta
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

/** Em Metas: dá para trocar a área e apagar. */
export function MetasEditaveis({ estado, metas, mudar, hoje }: Props) {
  return (
    <>
      {porArea(metas).flatMap((g) =>
        g.metas.map((m) => (
          <li key={m.id}>
            <Linha meta={m} mudar={mudar}>
              <select
                aria-label={`Área da meta ${m.texto}`}
                value={m.area ?? ""}
                onChange={(ev) => {
                  const area = (ev.currentTarget.value || null) as Area | null;
                  mudar((e) => mudarMeta(e, m.id, { area }));
                }}
              >
                <option value="">Escolher a área</option>
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {NOME_DA_AREA[a]}
                  </option>
                ))}
              </select>
              {!ehDoMes(m) && <ChecksDaMeta meta={m} ate={mesAtual(estado, hoje)} mudar={mudar} />}
            </Linha>
            <button
              type="button"
              class="apagar"
              aria-label={`Apagar a meta ${m.texto}`}
              onClick={() => mudar((e) => ({ ...e, metas: e.metas.filter((x) => x.id !== m.id) }))}
            >
              <Icone nome="x" />
            </button>
          </li>
        )),
      )}
    </>
  );
}

/** Uma meta maior, mês a mês. Só os meses que já começaram aceitam o check. */
function ChecksDaMeta({ meta, ate, mudar }: { meta: Meta; ate: number; mudar: TelaProps["mudar"] }) {
  const p = periodoDaChave(meta.periodo);
  if (!p) return null;
  return (
    <div class="checks" role="group" aria-label={`Check mensal de ${meta.texto}`}>
      {mesesDo(p).map((mes) => {
        const feito = checada(meta, mes);
        return (
          <button
            type="button"
            key={mes}
            disabled={mes > ate}
            aria-pressed={feito}
            aria-label={nomeDoMes(mes)}
            onClick={() => mudar((e) => checarMeta(e, meta.id, mes))}
          >
            {mesCurto(mes)}
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <Pedra situacao={feito ? "completo" : mes > ate ? "futuro" : "vazio"} r={8.5} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

/** Na tela Misogi: as metas ligadas a ele, com o período ao lado. */
export function MetasDoMisogi({ estado, metas, mudar, hoje }: Props) {
  return (
    <ul class="lista">
      {metas.map((m) => {
        const p = periodoDaChave(m.periodo);
        return (
          <li key={m.id}>
            <Linha meta={m} mudar={mudar}>
              <small>{p && tituloDoPeriodo(p, estado.ano)}</small>
              {!ehDoMes(m) && <ChecksDaMeta meta={m} ate={mesAtual(estado, hoje)} mudar={mudar} />}
            </Linha>
          </li>
        );
      })}
    </ul>
  );
}

const SITUACAO = {
  livre: "sem meta",
  vazio: "sem check",
  parcial: "em parte",
  minimo: "em parte",
  completo: "completo",
  futuro: "ainda não chegou",
};

/** Mostra que a vida anda também fora do misogi: uma linha por área. */
export function AvancoPorArea({ estado, periodo, hoje }: { estado: Estado; periodo: Periodo; hoje: string }) {
  const so = { ...estado, metas: minhasMetasDe(estado, periodo) };
  const ate = mesAtual(estado, hoje);
  const meses = mesesDo(periodo);
  if (periodo.tipo === "mes") {
    return (
      <ul class="por-area">
        {porArea(so.metas).map(({ area, metas: dela }) => {
          const feitas = dela.filter((m) => m.feita).length;
          return (
            <li key={area}>
              <b>{area ? NOME_DA_AREA[area] : "Sem área"}</b>
              <span class="tracos" aria-hidden="true">
                {dela.map((m, i) => (
                  <i key={m.id} class={i < feitas ? "feito" : ""} />
                ))}
              </span>
              <span>
                {feitas} de {dela.length}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  const colunas = { gridTemplateColumns: `104px repeat(${meses.length}, 1fr)` };
  return (
    <ul class="por-area mes-a-mes">
      <li style={colunas} aria-hidden="true">
        <span />
        {meses.map((mes) => (
          <span key={mes}>{meses.length > 6 ? mesCurto(mes)[0] : mesCurto(mes)}</span>
        ))}
      </li>
      {porArea(so.metas).map(({ area }) => (
        <li key={area} style={colunas}>
          <b>{area ? NOME_DA_AREA[area] : "Sem área"}</b>
          {meses.map((mes) => {
            const s = mes > ate ? "futuro" : situacaoDaArea(so, area, mes);
            return (
              <svg key={mes} viewBox="-10 -10 20 20" role="img" aria-label={`${nomeDoMes(mes)}: ${SITUACAO[s]}`}>
                <Pedra situacao={s} r={8.5} />
              </svg>
            );
          })}
        </li>
      ))}
    </ul>
  );
}

/**
 * No iPhone, o OK do teclado só tira o foco, sem enviar o formulário. Por isso a meta é guardada
 * sempre que a pessoa sai do campo: fechando o teclado, trocando de tela ou deixando o app.
 */
export function NovaMeta({
  area = null,
  escolher,
  areas = AREAS,
  rotulo,
  guardar,
  repete,
  repetir,
}: {
  area?: Area | null;
  /** Sem ela, não há área para escolher. */
  escolher?: (a: Area | null) => void;
  areas?: readonly Area[];
  /** A pergunta que o campo faz. */
  rotulo?: string;
  guardar: (texto: string) => void;
  /** Só nas metas do dia. */
  repete?: boolean;
  repetir?: (r: boolean) => void;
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
          aria-label={rotulo ?? "Nova meta"}
          placeholder={rotulo ?? "Escrever uma meta"}
          maxLength={120}
          enterkeyhint="done"
          value={texto}
          onInput={(ev) => escrever(ev.currentTarget.value)}
        />
        <button class="redondo" aria-label={rotulo ? "Adicionar" : "Adicionar meta"}>
          <Icone nome="mais" />
        </button>
      </div>
      {escolher && (
        <div class="areas" role="group" aria-label="Área da nova meta">
          {areas.map((a) => (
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
      )}
      {repetir && (
        <button
          type="button"
          class="repetir"
          aria-pressed={repete}
          onPointerDown={(ev) => ev.preventDefault()}
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={() => repetir(!repete)}
        >
          <i aria-hidden="true" />
          Repetir todo dia
        </button>
      )}
    </form>
  );
}
