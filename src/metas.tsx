import { AREAS, type Area, type Meta, mudarMeta, periodoDaChave, porArea } from "./dominio";
import { Icone } from "./pecas";
import type { TelaProps } from "./telas/tipos";
import { NOME_DA_AREA, tituloDoPeriodo } from "./textos";

type Props = Pick<TelaProps, "estado" | "mudar"> & { metas: Meta[] };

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
export function MetasEditaveis({ metas, mudar }: Omit<Props, "estado">) {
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

/** Fora de Metas: só o check, com a área ou o período ao lado. */
export function MetasParaMarcar({ estado, metas, mudar, mostrar }: Props & { mostrar: "area" | "periodo" }) {
  const detalhe = (m: Meta) => {
    if (mostrar === "area") return m.area && NOME_DA_AREA[m.area];
    const p = periodoDaChave(m.periodo);
    return p && tituloDoPeriodo(p, estado.ano);
  };
  return (
    <ul class="lista">
      {porArea(metas).flatMap((g) =>
        g.metas.map((m) => (
          <li key={m.id}>
            <Linha meta={m} mudar={mudar}>
              <small>{detalhe(m)}</small>
            </Linha>
          </li>
        )),
      )}
    </ul>
  );
}

/** Um risco por meta, uma linha por área: mostra que a vida anda também fora do misogi. */
export function AvancoPorArea({ metas }: { metas: Meta[] }) {
  return (
    <ul class="por-area">
      {porArea(metas).map(({ area, metas: dela }) => {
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
