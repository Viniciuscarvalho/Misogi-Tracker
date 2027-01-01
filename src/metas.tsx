import { useEffect, useRef, useState } from "preact/hooks";
import { Pedra } from "./caminho";
import {
  AREAS,
  type Area,
  chavePeriodo,
  checada,
  checarDoDia,
  checarMeta,
  type Dia,
  type Estado,
  ehDoMes,
  type Meta,
  mesAtual,
  mesDe,
  mesesDo,
  metasDoDia,
  metasDoMes,
  metasQuePassamPor,
  mudarMeta,
  type Periodo,
  periodoDaChave,
  periodoDe,
  porArea,
  situacaoDaArea,
  tirarDoDia,
} from "./dominio";
import { Icone } from "./pecas";
import type { Divisao, TelaProps } from "./telas/tipos";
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

/** As metas de um dia, com o campo para escrever outra. Em Metas dá também para apagar. */
export function MetasDoDia({
  estado,
  dia,
  hoje,
  mudar,
  editavel = false,
}: Pick<TelaProps, "estado" | "mudar" | "hoje"> & { dia: Dia; editavel?: boolean }) {
  const [area, setArea] = useState<Area | null>(null);
  const [repete, setRepete] = useState(false);
  const metas = metasDoDia(estado, dia);
  return (
    <ul class="lista">
      {porArea(metas).flatMap((g) =>
        g.metas.map((m) => (
          <li key={m.id}>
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
                  m.area && NOME_DA_AREA[m.area],
                  m.ate !== m.desde && "todo dia",
                  m.ate !== m.desde && m.feitas.length > 0 && `feita ${contar(m.feitas.length, "vez", "vezes")}`,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </small>
            </div>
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
          </li>
        )),
      )}
      <li>
        <NovaMeta
          area={area}
          escolher={setArea}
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

/** Em Hoje: as metas maiores que um dia, uma parte por período, com o check do mês. */
export function MetasPorPeriodo({
  estado,
  dia,
  mudar,
  verMetas,
}: Pick<TelaProps, "estado" | "mudar" | "verMetas"> & { dia: Dia }) {
  const mes = mesDe(dia);
  const pedem = metasDoMes(estado, mes);
  return (
    <>
      {PERIODOS.map(([tipo, nome]) => {
        const p = periodoDe(tipo, dia);
        const chave = chavePeriodo(p);
        const metas = estado.metas.filter((m) => m.periodo === chave);
        const abertas = metas.filter((m) => pedem.includes(m));
        const concluidas = metas.filter((m) => m.feita && !abertas.includes(m));
        return (
          <div key={tipo} class="por-periodo">
            <h3>
              {tipo === "ano" || tipo === "mes"
                ? `${nome}: ${tituloDoPeriodo(p, estado.ano).toLowerCase()}`
                : tituloDoPeriodo(p, estado.ano)}
              {abertas.length > 0 && (
                <span>
                  {abertas.filter((m) => checada(m, mes)).length} de {abertas.length}
                </span>
              )}
            </h3>
            {abertas.length > 0 && <CheckDoMes metas={abertas} mes={mes} mudar={mudar} semTamanho />}
            {concluidas.map((m) => (
              <p key={m.id} class="concluida">
                <s>{m.texto}</s> concluída
              </p>
            ))}
            {metas.length === 0 && (
              <button type="button" class="texto" onClick={() => verMetas(tipo as Divisao)}>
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

/** O check de um mês: as metas dele e as maiores que passam por ele. */
export function CheckDoMes({
  metas,
  mes,
  mudar,
  semTamanho = false,
}: Pick<Props, "metas" | "mudar"> & { mes: number; semTamanho?: boolean }) {
  return (
    <ul class="lista">
      {porArea(metas).flatMap((g) =>
        g.metas.map((m) => {
          const p = periodoDaChave(m.periodo);
          const tamanho = p && p.tipo !== "mes" && `meta do ${p.tipo}`;
          return (
            <li key={m.id}>
              <div class={tamanho ? "meta maior" : "meta"}>
                <label>
                  <input
                    type="checkbox"
                    checked={checada(m, mes)}
                    onChange={() => mudar((e) => checarMeta(e, m.id, mes))}
                  />
                  <span>{m.texto}</span>
                </label>
                <small>{[m.area && NOME_DA_AREA[m.area], !semTamanho && tamanho].filter(Boolean).join(", ")}</small>
              </div>
            </li>
          );
        }),
      )}
    </ul>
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
  const ate = mesAtual(estado, hoje);
  const meses = mesesDo(periodo);
  if (periodo.tipo === "mes") {
    // Um risco por check do mês.
    const metas = metasDoMes(estado, periodo.n).filter((m) => ehDoMes(m) || periodo.n <= ate);
    return (
      <ul class="por-area">
        {porArea(metas).map(({ area, metas: dela }) => {
          const feitas = dela.filter((m) => checada(m, periodo.n)).length;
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
      {porArea(metasQuePassamPor(estado, periodo)).map(({ area }) => (
        <li key={area} style={colunas}>
          <b>{area ? NOME_DA_AREA[area] : "Sem área"}</b>
          {meses.map((mes) => {
            const s = mes > ate ? "futuro" : situacaoDaArea(estado, area, mes);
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
  area,
  escolher,
  guardar,
  repete,
  repetir,
}: {
  area: Area | null;
  escolher: (a: Area | null) => void;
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
