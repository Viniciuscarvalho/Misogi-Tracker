import { useEffect, useRef, useState } from "preact/hooks";
import { AREAS, type Area, type Dia, type Estado, fezMisogi, pecasDaArea, proximaDaArea } from "./dominio";
import { fraseDaObra, Obra } from "./obras";
import type { Divisao, TelaProps } from "./telas/tipos";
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
  const anterior = useRef(i);
  const totais = AREAS.map((a) => pecasDaArea(estado, a));
  const antes = useRef(totais);
  const ir = (n: number) => {
    anterior.current = i;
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
    const qual = totais.findIndex((t, k) => t > (antes.current[k] ?? 0));
    antes.current = totais;
    if (qual >= 0) ir(qual);
  }, [totais.join()]);

  // O cartão acompanha o dedo; ao soltar, segue para o lado ou volta ao lugar.
  const janela = useRef<HTMLDivElement>(null);
  const toque = useRef<number | null>(null);
  const arrastar = (x: number | null) => {
    janela.current?.classList.toggle("arrastando", x !== null);
    janela.current?.style.setProperty("--dedo", `${x ?? 0}px`);
  };
  return (
    <section class="banner" aria-label="Suas áreas">
      <div
        class="banner-janela"
        ref={janela}
        onTouchStart={(ev) => {
          toque.current = ev.touches[0]?.clientX ?? null;
        }}
        onTouchMove={(ev) => {
          const andou = (ev.touches[0]?.clientX ?? 0) - (toque.current ?? 0);
          if (toque.current !== null && Math.abs(andou) > 8) arrastar(andou);
        }}
        onTouchEnd={(ev) => {
          const andou = (ev.changedTouches[0]?.clientX ?? 0) - (toque.current ?? 0);
          toque.current = null;
          arrastar(null);
          if (Math.abs(andou) > 50) ir(i + (andou < 0 ? 1 : -1));
        }}
        onTouchCancel={() => {
          toque.current = null;
          arrastar(null);
        }}
      >
        {AREAS.map((area, k) => {
          // Distância até a vez, pelo lado mais curto da roda: -2 a 2.
          const longe = ((k - i + AREAS.length + 2) % AREAS.length) - 2;
          const lado = Math.sign(longe);
          const emCena = k === i || k === anterior.current;
          return (
            <div
              key={area}
              class={`banner-vez ${emCena ? "em-cena" : ""} ${Math.abs(longe) === 1 ? "vizinha" : ""}`}
              style={{ "--lugar": `${lado * 100}%` }}
              inert={k !== i}
            >
              <Cartao area={area} total={totais[k] ?? 0} estado={estado} hoje={hoje} verMetas={verMetas} />
            </div>
          );
        })}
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

function Cartao({
  area,
  total,
  estado,
  hoje,
  verMetas,
}: Pick<TelaProps, "estado" | "hoje" | "verMetas"> & { area: Area; total: number }) {
  const proxima = proximaDaArea(estado, area, hoje);
  const semArea = estado.metas.filter((m) => m.area === null).length;
  const primeiraSemArea = estado.metas.find((m) => m.area === null)?.periodo.split("-")[0];
  return (
    <>
      <div class="banner-texto">
        <h2>{NOME_DA_AREA[area]}</h2>
        <p>{fraseDaObra(area, total)}</p>
        {area === "misogi" && !fezMisogi(estado, hoje) ? (
          <p class="banner-acao">
            <span>Para hoje</span>
            <b>Marcar o dia, logo abaixo</b>
          </p>
        ) : proxima?.onde === null ? (
          <p class="banner-acao">
            <span>{proxima.rotulo}</span>
            <b>{proxima.texto}</b>
          </p>
        ) : proxima ? (
          <button type="button" class="banner-acao" onClick={() => verMetas(proxima.onde as Divisao)}>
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
    </>
  );
}

const temMeta = (e: Estado, area: string) =>
  e.metas.some((m) => m.area === area) ||
  [...e.doDia, ...e.habitos].some((m) => m?.area === area) ||
  e.plano?.area === area;
