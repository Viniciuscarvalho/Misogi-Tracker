import { type Dia, type Estado, fracaoDoAno, fracaoMisogi, mesDe, totalMisogi, trimestreDe } from "../dominio";
import { Icone, Titulo } from "../pecas";
import { Personagem, Portal } from "../personagens";
import { diaCurto, mesCurto, numero } from "../textos";
import type { TelaProps } from "./tipos";

export function Avanco({ estado, hoje }: { estado: Estado; hoje: Dia }) {
  const { misogi } = estado;
  const ritmo = fracaoDoAno(estado, hoje);
  return (
    <div class="avanco">
      <div class="avanco-topo">
        <h2>{misogi.titulo}</h2>
        <Portal />
      </div>
      <p class="placar">
        <b>{numero(totalMisogi(estado))}</b> de {numero(misogi.alvo)} {misogi.unidade}
      </p>
      <div class="barra">
        <i style={{ width: `${fracaoMisogi(estado) * 100}%` }} />
        <span style={{ left: `${ritmo * 100}%` }} />
      </div>
      <p class="mono">
        {misogi.concluidoEm
          ? `concluído em ${diaCurto(misogi.concluidoEm)}`
          : `no ritmo do ano: ${numero(Math.round(misogi.alvo * ritmo * 10) / 10)}`}
      </p>
    </div>
  );
}

export function TelaMisogi({ estado, hoje, mudar, abrir }: TelaProps) {
  const { misogi } = estado;
  const atual = trimestreDe(hoje) - 1;
  const registros = [...estado.registros].sort((a, b) => b.dia.localeCompare(a.dia));
  return (
    <main class="tela">
      <Titulo antes="meu" verde="misogi" legenda={String(estado.ano)} />
      <section class="cartao verde">
        <Avanco estado={estado} hoje={hoje} />
        {misogi.motivo && <p class="motivo">{misogi.motivo}</p>}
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
        <h2 class="secao">quatro hábitos, um por trimestre</h2>
        <div class="turma">
          {estado.habitos.map((h, i) => (
            <button type="button" key={i} class="cartao" onClick={() => abrir({ tipo: "habito", i })}>
              <span class="turma-texto">
                <span class="mono">
                  {mesCurto(i * 3 + 1)} a {mesCurto(i * 3 + 3)}
                </span>
                <b>{h?.nome ?? (i === atual ? "escolher agora" : "a escolher")}</b>
              </span>
              <Personagem n={i} humor={h && mesDe(h.desde) <= mesDe(hoje) ? "minimo" : "esperando"} apagado={!h} />
            </button>
          ))}
        </div>
      </section>

      {registros.length > 0 && (
        <section>
          <h2 class="secao">avanços</h2>
          <ul class="cartao lista">
            {registros.map((r) => (
              <li key={r.id}>
                <span class="registro">
                  <b>
                    +{numero(r.valor)} {misogi.unidade}
                  </b>
                  <span class="mono">{diaCurto(r.dia)}</span>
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
