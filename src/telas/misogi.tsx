import {
  anoDe,
  correnteMisogi,
  type Dia,
  diaDaSemana,
  diasNoAno,
  type Estado,
  fezMisogi,
  fimDoMes,
  fracaoDoAno,
  fracaoMisogi,
  inicioDo,
  inicioDoMes,
  intervalo,
  marcarMisogi,
  totalMisogi,
  trimestreDe,
} from "../dominio";
import { lerLembrete } from "../lembrete";
import { MetasDoMisogi, PassosDoMisogi } from "../metas";
import { EtiquetaDaArea, Icone } from "../pecas";
import { Personagem } from "../personagens";
import { contar, diaCurto, mesCurto, numero, SEMANA } from "../textos";
import type { TelaProps } from "./tipos";

/** Até 60 unidades, cada uma vira um risco para contar com os olhos. Acima disso, uma barra. */
function Contagem({ estado, hoje }: { estado: Estado; hoje: Dia }) {
  const { alvo } = estado.misogi;
  const ritmo = fracaoDoAno(estado, hoje);
  if (!Number.isInteger(alvo) || alvo > 60)
    return (
      <div class="barra">
        <i style={{ width: `${fracaoMisogi(estado) * 100}%` }} />
        <span style={{ left: `${ritmo * 100}%` }} />
      </div>
    );
  const total = totalMisogi(estado);
  const esperado = Math.floor(alvo * ritmo);
  return (
    <div class="riscos" style={{ gridTemplateColumns: `repeat(${alvo > 30 ? Math.ceil(alvo / 2) : alvo}, 1fr)` }}>
      {Array.from({ length: alvo }, (_, i) => (
        <i key={i} class={i < Math.floor(total) ? "feito" : i < esperado ? "devido" : ""} />
      ))}
    </div>
  );
}

export function Avanco({ estado, hoje }: { estado: Estado; hoje: Dia }) {
  const { misogi } = estado;
  const esperado = Math.floor(misogi.alvo * fracaoDoAno(estado, hoje));
  return (
    <>
      <Contagem estado={estado} hoje={hoje} />
      <p class="placar">
        <b>
          {numero(totalMisogi(estado))} de {numero(misogi.alvo)} {misogi.unidade}
        </b>
        <span>
          {misogi.concluidoEm
            ? `concluído em ${diaCurto(misogi.concluidoEm)}`
            : esperado > 0
              ? `no ritmo do ano, ${numero(esperado)}`
              : "o ano está começando"}
        </span>
      </p>
    </>
  );
}

/** O check do dia: uma pergunta só, sem quantidade. Serve para hoje e para corrigir um dia recente. */
export function CheckMisogi({ estado, dia, hoje, mudar }: Pick<TelaProps, "estado" | "hoje" | "mudar"> & { dia: Dia }) {
  const feito = fezMisogi(estado, dia);
  const seguidos = correnteMisogi(estado, hoje);
  const quando = dia === hoje ? "hoje" : `${SEMANA[diaDaSemana(dia)]}, ${diaCurto(dia)}`;
  return (
    <>
      <button type="button" class="check" aria-pressed={feito} onClick={() => mudar((e) => marcarMisogi(e, dia))}>
        <span class="caixa">
          <Icone nome="hoje" />
        </span>
        {feito ? `Feito ${quando}` : `Fiz um pouco ${quando}`}
      </button>
      <p class="placar">
        <b>
          {estado.diasMisogi.length} de {diasNoAno(estado.ano)} dias
        </b>
        <span>{seguidos > 0 ? contar(seguidos, "dia seguido", "dias seguidos") : "comece a corrente"}</span>
      </p>
    </>
  );
}

/** O ano em riscos, um por dia e uma linha por mês, como quem conta os dias na parede. */
function AnoEmRiscos({ estado, hoje }: { estado: Estado; hoje: Dia }) {
  const feitos = new Set(estado.diasMisogi);
  return (
    <div
      class="ano-riscos"
      role="img"
      aria-label={`${contar(feitos.size, "dia feito", "dias feitos")} de ${diasNoAno(estado.ano)}`}
    >
      {Array.from({ length: 12 }, (_, m) => (
        <div key={m}>
          <span>{mesCurto(m + 1)}</span>
          {intervalo(inicioDoMes(estado.ano, m + 1), fimDoMes(estado.ano, m + 1)).map((d) => (
            <i key={d} class={feitos.has(d) ? "feito" : d === hoje ? "agora" : d < hoje ? "devido" : ""} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TelaMisogi({ estado, hoje, mudar, abrir }: TelaProps) {
  const { misogi } = estado;
  const lembrete = lerLembrete();
  const atual = trimestreDe(hoje) - 1;
  const ligadas = estado.metas.filter((m) => m.area === "misogi");
  const registros = [...estado.registros].sort((a, b) => b.dia.localeCompare(a.dia));
  // O diário: cada passo cumprido, do mais novo para o mais antigo.
  const diario = estado.doDia
    .flatMap((m) => (m.area === "misogi" ? m.feitas.map((dia) => ({ dia, texto: m.texto, id: m.id })) : []))
    .sort((a, b) => b.dia.localeCompare(a.dia))
    .slice(0, 14);
  return (
    <main class="tela campo-verde">
      <header>
        <h1 class="desafio">{misogi.titulo}</h1>
        {misogi.motivo && <p class="motivo">{misogi.motivo}</p>}
      </header>
      {anoDe(hoje) === estado.ano && (
        <section>
          <CheckMisogi estado={estado} dia={hoje} hoje={hoje} mudar={mudar} />
          <PassosDoMisogi estado={estado} dia={hoje} hoje={hoje} mudar={mudar} />
          <button type="button" class="texto" onClick={() => abrir({ tipo: "lembrete" })}>
            Lembrete diário: {lembrete?.situacao === "ligado" ? `às ${lembrete.hora}` : "desligado"}
          </button>
        </section>
      )}
      <section>
        <h2>Dia a dia</h2>
        <AnoEmRiscos estado={estado} hoje={hoje} />
        <p class="nota">Para corrigir um dia da última semana, toque nele em Hoje.</p>
      </section>
      {diario.length > 0 && (
        <section>
          <h2>O que você já fez</h2>
          <ul class="lista">
            {diario.map((p) => (
              <li key={p.id + p.dia}>
                <span class="registro">
                  <b>{p.texto}</b>
                  <span>{diaCurto(p.dia)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Rumo ao total</h2>
        <Avanco estado={estado} hoje={hoje} />
        <button type="button" class="principal" onClick={() => abrir({ tipo: "registro" })}>
          Registrar avanço
        </button>
        <div class="acoes">
          <button
            type="button"
            onClick={() =>
              mudar((e) => ({ ...e, misogi: { ...e.misogi, concluidoEm: e.misogi.concluidoEm ? null : hoje } }))
            }
          >
            {misogi.concluidoEm ? "Reabrir o desafio" : "Marcar como concluído"}
          </button>
          <button type="button" onClick={() => abrir({ tipo: "misogi" })}>
            Editar
          </button>
        </div>
      </section>

      {ligadas.length > 0 && (
        <section>
          <h2>Metas do misogi</h2>
          <MetasDoMisogi estado={estado} metas={ligadas} mudar={mudar} hoje={hoje} />
        </section>
      )}

      <section>
        <h2>A turma do ano</h2>
        <p class="nota-turma">Seus hábitos, um por trimestre. A etiqueta diz se ele é do misogi ou de outra área.</p>
        <div class="fila">
          {estado.habitos.map((h, i) => (
            <button type="button" key={i} onClick={() => abrir({ tipo: "habito", i })}>
              <Personagem n={i} humor={h && inicioDo(h) <= hoje ? "minimo" : "esperando"} sombra={!h} />
              <b>{h?.nome ?? (i === atual ? "Escolher agora" : "Escolher")}</b>
              <span>
                {mesCurto(i * 3 + 1)} a {mesCurto(i * 3 + 3)}
              </span>
              {h && <EtiquetaDaArea area={h.area} />}
            </button>
          ))}
        </div>
      </section>

      {registros.length > 0 && (
        <section>
          <h2>Avanços</h2>
          <ul class="lista">
            {registros.map((r) => (
              <li key={r.id}>
                <span class="registro">
                  <b>
                    +{numero(r.valor)} {misogi.unidade}
                  </b>
                  <span>{diaCurto(r.dia)}</span>
                </span>
                <button
                  type="button"
                  class="apagar"
                  aria-label={`Apagar o avanço de ${diaCurto(r.dia)}`}
                  onClick={() => mudar((e) => ({ ...e, registros: e.registros.filter((x) => x.id !== r.id) }))}
                >
                  <Icone nome="x" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button type="button" class="texto" onClick={() => abrir({ tipo: "dados" })}>
        Cópia de segurança dos dados
      </button>
    </main>
  );
}
