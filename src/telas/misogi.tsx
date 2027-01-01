import { type Dia, type Estado, fracaoDoAno, fracaoMisogi, inicioDo, totalMisogi, trimestreDe } from "../dominio";
import { Icone } from "../pecas";
import { Personagem } from "../personagens";
import { diaCurto, mesCurto, numero } from "../textos";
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

export function TelaMisogi({ estado, hoje, mudar, abrir }: TelaProps) {
  const { misogi } = estado;
  const atual = trimestreDe(hoje) - 1;
  const registros = [...estado.registros].sort((a, b) => b.dia.localeCompare(a.dia));
  return (
    <main class="tela campo-verde">
      <header>
        <h1 class="desafio">{misogi.titulo}</h1>
        {misogi.motivo && <p class="motivo">{misogi.motivo}</p>}
      </header>
      <section>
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

      <section>
        <h2>A turma do ano</h2>
        <div class="fila">
          {estado.habitos.map((h, i) => (
            <button type="button" key={i} onClick={() => abrir({ tipo: "habito", i })}>
              <Personagem n={i} humor={h && inicioDo(h) <= hoje ? "minimo" : "esperando"} sombra={!h} />
              <b>{h?.nome ?? (i === atual ? "Escolher agora" : "Escolher")}</b>
              <span>
                {mesCurto(i * 3 + 1)} a {mesCurto(i * 3 + 3)}
              </span>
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
