import { useEffect, useState } from "preact/hooks";
import { BannerDasAreas } from "../banner";
import { Pedra } from "../caminho";
import {
  anoDe,
  bimestreDe,
  corrente,
  type Dia,
  diaDaSemana,
  diaDoAno,
  diasNoAno,
  fezMisogi,
  habitosDoDia,
  marcaDe,
  marcar,
  marcarMisogi,
  mesDe,
  minhasMetasDe,
  periodoDe,
  seteDias,
  somarDias,
  totalMisogi,
  trimestreDe,
} from "../dominio";
import { recadoDoDia } from "../encorajar";
import { guardarLembrete, HORA_PADRAO, lerLembrete } from "../lembrete";
import { MetasDoDia, MetasPorPeriodo, PassosDoMisogi } from "../metas";
import { EtiquetaDaArea } from "../pecas";
import { Desenho, Personagem, Turma } from "../personagens";
import { bimestre, contar, diaCurto, diaLongo, nomeDoMes, numero, SEMANA } from "../textos";
import { CheckMisogi } from "./misogi";
import { PlanoEmHoje } from "./plano";
import type { TelaProps } from "./tipos";

export function Hoje({ estado, mudar, hoje, abrir, verMetas }: TelaProps) {
  const [escolhido, setEscolhido] = useState<Dia | null>(null);
  const dia = escolhido ?? hoje;
  // Ao virar o dia ou voltar para o app, a tela volta para hoje: marcar pensando em hoje não pode mexer em ontem.
  useEffect(() => {
    const voltar = () => setEscolhido(null);
    voltar();
    document.addEventListener("visibilitychange", voltar);
    return () => document.removeEventListener("visibilitychange", voltar);
  }, [hoje]);
  const habitos = habitosDoDia(estado, dia);
  const tri = trimestreDe(hoje) - 1;
  const bi = bimestreDe(hoje) - 1;
  const aventura = estado.aventuras[bi];
  const faltaHabito = !estado.habitos[tri] && anoDe(hoje) === estado.ano;
  const ontem = somarDias(hoje, -1);
  const [dispensou, setDispensou] = useState(false);
  const convidar = !dispensou && anoDe(hoje) === estado.ano && !lerLembrete();
  const doMes = minhasMetasDe(estado, periodoDe("mes", dia)).filter((m) => m.area === "misogi");
  const numeroDoDia = String(diaDoAno(dia));
  return (
    <main class="tela tela-hoje">
      <div class="cena">
        <p class="cena-topo">
          <span aria-hidden="true">dia</span>
          <span>{diaLongo(dia)}</span>
        </p>
        <h1 class={`n${numeroDoDia.length}`}>
          <span class="so-leitor">dia </span>
          {numeroDoDia}
          <span class="so-leitor"> de {diasNoAno(estado.ano)}</span>
        </h1>
        <div class={`elenco e${habitos.length}`}>
          {habitos.length > 0 ? (
            <Turma membros={habitos.map((n) => ({ n, humor: marcaDe(estado, dia, n) ?? "esperando" }))} />
          ) : (
            <Personagem n={tri} sombra={faltaHabito} />
          )}
        </div>
      </div>

      <nav class="semana" aria-label="Últimos dias">
        {seteDias(hoje).map((d) => {
          const fora = d > hoje || anoDe(d) !== estado.ano;
          return (
            <button
              type="button"
              key={d}
              disabled={fora}
              aria-label={`${diaLongo(d)}${fezMisogi(estado, d) ? ", misogi feito" : ""}`}
              aria-current={d === dia ? "date" : undefined}
              onClick={() => setEscolhido(d === hoje ? null : d)}
            >
              <span>{SEMANA[diaDaSemana(d)]?.slice(0, 3)}</span>
              <b>{Number(d.slice(8))}</b>
              <svg viewBox="-10 -10 20 20" aria-hidden="true">
                <Pedra situacao={fora ? "futuro" : fezMisogi(estado, d) ? "completo" : "vazio"} r={8.5} />
              </svg>
            </button>
          );
        })}
      </nav>

      <section class="faixa-verde">
        <p class="olho">Meu misogi, um pouco todo dia</p>
        <h2>{estado.misogi.titulo}</h2>
        {anoDe(dia) === estado.ano && (
          <>
            <p class="recado-do-dia">{recadoDoDia(estado, dia).corpo}</p>
            <CheckMisogi estado={estado} dia={dia} hoje={hoje} mudar={mudar} />
            <PassosDoMisogi key={dia} estado={estado} dia={dia} hoje={hoje} mudar={mudar} />
          </>
        )}
        <div class="atalhos">
          {dia === hoje && anoDe(ontem) === estado.ano && !fezMisogi(estado, ontem) && (
            <button type="button" class="texto" onClick={() => mudar((e) => marcarMisogi(e, ontem))}>
              Fez ontem também? Marcar ontem
            </button>
          )}
          {doMes.length > 0 && (
            <button type="button" class="texto" onClick={() => verMetas("mes")}>
              Metas do misogi em {nomeDoMes(mesDe(dia))}: {doMes.filter((m) => m.feita).length} de {doMes.length}
            </button>
          )}
          <button type="button" class="texto" onClick={() => abrir({ tipo: "registro" })}>
            Somar {estado.misogi.unidade}: {numero(totalMisogi(estado))} de {numero(estado.misogi.alvo)}
          </button>
        </div>
      </section>

      {anoDe(hoje) === estado.ano && <BannerDasAreas estado={estado} hoje={hoje} verMetas={verMetas} />}

      {convidar && (
        <section class="convite">
          <h2>Quer um toque por dia?</h2>
          <p>Às {HORA_PADRAO.dia}, ou na hora que você escolher. Só nos dias em que ainda houver algo em aberto.</p>
          <div>
            <button type="button" class="principal" onClick={() => abrir({ tipo: "lembrete" })}>
              Ver o lembrete
            </button>
            <button
              type="button"
              class="texto"
              onClick={() => {
                guardarLembrete({ id: crypto.randomUUID(), hora: HORA_PADRAO.dia, situacao: "dispensado" });
                setDispensou(true);
              }}
            >
              Agora não
            </button>
          </div>
        </section>
      )}

      {anoDe(dia) === estado.ano && (
        <section class="metas-de-hoje">
          <h2>{dia === hoje ? "Outras metas de hoje" : `Outras metas de ${diaCurto(dia)}`}</h2>
          <MetasDoDia key={dia} estado={estado} dia={dia} hoje={hoje} mudar={mudar} />
        </section>
      )}

      <section aria-label="Hábitos do dia" class="habitos">
        {habitos.map((i) => {
          const h = estado.habitos[i];
          if (!h) return null;
          const marca = marcaDe(estado, dia, i);
          const dias = corrente(estado, i, hoje);
          return (
            <article key={i}>
              <h2>{h.nome}</h2>
              <p>{dias > 0 ? `${contar(dias, "dia seguido", "dias seguidos")}` : "comece a corrente"}</p>
              {h.area ? (
                <EtiquetaDaArea area={h.area} />
              ) : (
                <button type="button" class="escolher-area" onClick={() => abrir({ tipo: "habito", i })}>
                  <EtiquetaDaArea area={null} />
                </button>
              )}
              <div class="marcas">
                <button
                  type="button"
                  aria-pressed={marca === "completo"}
                  onClick={() => mudar((e) => marcar(e, dia, i, "completo"))}
                >
                  <b>Completo</b>
                  <span>{h.meta}</span>
                </button>
                <button
                  type="button"
                  class="min"
                  aria-pressed={marca === "minimo"}
                  onClick={() => mudar((e) => marcar(e, dia, i, "minimo"))}
                >
                  <b>Mínimo</b>
                  <span>{h.minimo}</span>
                </button>
              </div>
            </article>
          );
        })}
        {faltaHabito && (
          <div class="recado">
            <h2>Falta alguém na turma</h2>
            <p>O {tri + 1}º trimestre pede um hábito novo. Ele se soma aos que você já tem.</p>
            <button type="button" class="principal" onClick={() => abrir({ tipo: "habito", i: tri })}>
              Escolher o hábito
            </button>
          </div>
        )}
        {anoDe(hoje) > estado.ano && (
          <div class="recado">
            <h2>{estado.ano} terminou</h2>
            <p>O caminho inteiro está em Metas.</p>
            <button type="button" class="principal" onClick={() => abrir({ tipo: "novoAno" })}>
              Montar {anoDe(hoje)}
            </button>
          </div>
        )}
        {habitos.length === 0 && estado.habitos[tri] && anoDe(hoje) === estado.ano && (
          <p class="recado">Nada combinado para este dia. Descansar também conta.</p>
        )}
      </section>

      {anoDe(dia) === estado.ano && (
        <PlanoEmHoje abrir={abrir} estado={estado} dia={dia} hoje={hoje} mudar={mudar} verMetas={verMetas} />
      )}

      {anoDe(dia) === estado.ano && (
        <section class="metas-do-mes">
          <h2>Metas por período</h2>
          <MetasPorPeriodo estado={estado} dia={dia} mudar={mudar} verMetas={verMetas} />
        </section>
      )}

      <button type="button" class="aventura-do-dia" onClick={() => abrir({ tipo: "aventura", i: bi })}>
        <Desenho n={bi} />
        <span class="aventura-texto">
          <b>{aventura?.titulo ?? "Escolher a mini-aventura"}</b>
          <span>{aventura?.feitaEm ? `feita em ${diaCurto(aventura.feitaEm)}` : bimestre(bi)}</span>
        </span>
      </button>
    </main>
  );
}
