import { useEffect, useRef, useState } from "preact/hooks";
import { AREAS, type Dia, type Estado, fezMisogi, pecasDaArea, proximaDaArea } from "./dominio";
import { fraseDaObra, Obra } from "./obras";
import type { TelaProps } from "./telas/tipos";
import { contar, NOME_DA_AREA } from "./textos";

export const TEMPO = 60_000;

/** Uma área por minuto. Começa pelo relógio: cada abertura do app pode mostrar outra. */
export function BannerDasAreas({
  estado,
  hoje,
  verMetas,
}: Pick<TelaProps, "verMetas"> & { estado: Estado; hoje: Dia }) {
  const [i, setI] = useState(() => Math.floor(Date.now() / TEMPO) % AREAS.length);
  const [volta, setVolta] = useState(0);
  const totais = AREAS.map((a) => pecasDaArea(estado, a));
  const antes = useRef(totais);
  const ir = (n: number) => {
    setI((n + AREAS.length) % AREAS.length);
    setVolta((v) => v + 1);
  };
  // Escolher uma área à mão dá a ela um minuto inteiro.
  useEffect(() => {
    const t = setTimeout(() => ir(i + 1), TEMPO);
    return () => clearTimeout(t);
  }, [i, volta]);
  // Quem acabou de ganhar uma peça aparece na hora.
  useEffect(() => {
    const ganhou = totais.findIndex((t, k) => t > (antes.current[k] ?? 0));
    antes.current = totais;
    if (ganhou >= 0) ir(ganhou);
  }, [totais.join()]);

  const toque = useRef(0);
  const area = AREAS[i] as (typeof AREAS)[number];
  const total = totais[i] ?? 0;
  const proxima = proximaDaArea(estado, area, hoje);
  const semArea = estado.metas.filter((m) => m.area === null).length;
  const primeiraSemArea = estado.metas.find((m) => m.area === null)?.periodo.split("-")[0];
  return (
    <section
      class="banner"
      aria-label="Suas áreas"
      onTouchStart={(ev) => {
        toque.current = ev.touches[0]?.clientX ?? 0;
      }}
      onTouchEnd={(ev) => {
        const andou = (ev.changedTouches[0]?.clientX ?? 0) - toque.current;
        if (Math.abs(andou) > 50) ir(i + (andou < 0 ? 1 : -1));
      }}
    >
      <div class="banner-vez" key={`${area}${volta}`}>
        <div class="banner-texto">
          <h2>{NOME_DA_AREA[area]}</h2>
          <p>{fraseDaObra(area, total)}</p>
          {area === "misogi" && !fezMisogi(estado, hoje) ? (
            <p class="banner-acao">
              <span>Para hoje</span>
              <b>Marcar o dia, logo abaixo</b>
            </p>
          ) : proxima ? (
            <button type="button" class="banner-acao" onClick={() => verMetas(proxima.onde)}>
              <span>{proxima.rotulo}</span>
              <b>{proxima.texto}</b>
            </button>
          ) : area !== "misogi" && !temMeta(estado, area) ? (
            <button
              type="button"
              class="banner-acao"
              onClick={() => verMetas(semArea > 0 ? (primeiraSemArea as "mes") : "mes")}
            >
              <span>
                {semArea > 0 ? `${contar(semArea, "meta sua está", "metas suas estão")} sem área` : "Sem metas aqui"}
              </span>
              <b>{semArea > 0 ? "Escolher a área" : "Escrever a primeira"}</b>
            </button>
          ) : (
            <p class="banner-acao">
              <b>Tudo em dia por aqui</b>
            </p>
          )}
        </div>
        <Obra area={area} total={total} />
      </div>
      <div class="banner-partes" role="group" aria-label="Escolher a área">
        {AREAS.map((a, k) => (
          <button
            type="button"
            key={a}
            aria-label={NOME_DA_AREA[a]}
            aria-current={k === i ? "true" : undefined}
            onClick={() => ir(k)}
          >
            <i>{k === i && <i key={volta} />}</i>
          </button>
        ))}
      </div>
    </section>
  );
}

const temMeta = (e: Estado, area: string) =>
  e.metas.some((m) => m.area === area) || e.doDia.some((m) => m.area === area);
