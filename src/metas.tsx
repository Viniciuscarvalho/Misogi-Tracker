import { Pedra } from "./caminho";
import {
  AREAS,
  type Area,
  checada,
  checarMeta,
  type Estado,
  ehDoMes,
  type Meta,
  mesAtual,
  mesesDo,
  metasDoMes,
  metasQuePassamPor,
  mudarMeta,
  type Periodo,
  periodoDaChave,
  porArea,
  situacaoDaArea,
} from "./dominio";
import { Icone } from "./pecas";
import type { TelaProps } from "./telas/tipos";
import { mesCurto, NOME_DA_AREA, nomeDoMes, tituloDoPeriodo } from "./textos";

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
export function CheckDoMes({ metas, mes, mudar }: Pick<Props, "metas" | "mudar"> & { mes: number }) {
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
                <small>{[m.area && NOME_DA_AREA[m.area], tamanho].filter(Boolean).join(", ")}</small>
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
