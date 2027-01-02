import { useState } from "preact/hooks";
import { type Dia, type Estado, fezDoPlano, intervalo, marcarPlano, mudarMeta, periodoDaChave } from "../dominio";
import { Icone, Passagem } from "../pecas";
import {
  doDiaNoPlano,
  type Fase,
  fasesDe,
  fimDoPlano,
  idDaRotina,
  idNasMetas,
  inicioDoPlano,
  type Missao,
  type Plano,
  semanaDe,
} from "../plano";
import { diaCurto, diaLongo, tituloDoPeriodo } from "../textos";
import type { TelaProps } from "./tipos";

type Muda = Pick<TelaProps, "mudar">;

/** Uma linha do plano. O rótulo vem antes do texto, para dizer do que se trata. */
export function LinhaDoPlano({
  rotulo,
  texto,
  nota,
  feito,
  marcar,
  futuro = false,
  links = [],
}: {
  rotulo?: string;
  texto: string;
  nota?: string;
  feito: boolean;
  marcar: () => void;
  futuro?: boolean;
  links?: Missao["links"];
}) {
  return (
    <li>
      <div class="meta do-plano">
        <label>
          <input type="checkbox" checked={feito} disabled={futuro} onChange={marcar} />
          <span>
            {rotulo && <b>{rotulo}</b>}
            {texto}
          </span>
        </label>
        {links.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
            {l.titulo}
          </a>
        ))}
        {nota && <small>{nota}</small>}
      </div>
    </li>
  );
}

const nomeDaFase = (f: Fase, ano: number) => {
  const p = periodoDaChave(f.periodo);
  return p ? tituloDoPeriodo(p, ano) : "";
};
const semMinimo = (p: Plano) => (p.minimo ? `No mínimo, ${p.minimo}` : undefined);

/** A missão é o mínimo do dia, então a nota mostra o que vem depois. Na rotina, mostra o mínimo. */
const notaDoDia = (p: Plano, x: { depois: string | null }) => (x.depois ? `Depois: ${x.depois}` : semMinimo(p));

/** Em Hoje: o que o plano pede hoje e nesta semana, num lugar só. O resto fica na página dele. */
export function PlanoEmHoje({
  estado,
  dia,
  hoje,
  mudar,
  verMetas,
}: Pick<TelaProps, "estado" | "hoje" | "mudar" | "verMetas"> & { dia: Dia }) {
  const { plano } = estado;
  if (!plano || dia > fimDoPlano(plano)) return null;
  const i = semanaDe(plano, dia);
  const semana = plano.semanas[i];
  const doDia = doDiaNoPlano(plano, dia);
  const id = idDaRotina(dia);
  return (
    <section class="plano-em-hoje">
      <h2>{plano.titulo}</h2>
      <p>
        {semana
          ? `Semana ${i + 1} de ${plano.semanas.length}, até ${diaCurto(semana.fim)}`
          : `Começa ${diaLongo(inicioDoPlano(plano))}`}
      </p>
      {semana && (
        <ul class="lista">
          {doDia && (
            <LinhaDoPlano
              rotulo={dia === hoje ? "Hoje" : diaCurto(dia)}
              texto={doDia.texto}
              links={doDia.links}
              nota={notaDoDia(plano, doDia)}
              feito={fezDoPlano(estado, id)}
              marcar={() => mudar((e) => marcarPlano(e, id))}
            />
          )}
          {semana.itens.map((x) => (
            <LinhaDoPlano
              key={x.id}
              rotulo={`Na semana${x.rotulo ? `: ${x.rotulo}` : ""}`}
              texto={x.texto}
              feito={fezDoPlano(estado, x.id)}
              marcar={() => mudar((e) => marcarPlano(e, x.id))}
            />
          ))}
        </ul>
      )}
      <button type="button" class="texto" onClick={() => verMetas("plano")}>
        Ver o plano, mês a mês
      </button>
    </section>
  );
}

const inicial = (plano: Plano, hoje: Dia) => {
  const ultima = plano.semanas.length - 1;
  const agora = semanaDe(plano, hoje);
  const semana = agora >= 0 ? agora : hoje < inicioDoPlano(plano) ? 0 : ultima;
  return {
    semana,
    fase: Math.max(
      0,
      fasesDe(plano).findIndex((f) => f.semanas.includes(semana)),
    ),
  };
};

/** A página do plano: um mês por vez, com uma aba por semana e o que fecha o mês. */
export function PaginaDoPlano({ estado, hoje, mudar, abrir }: Pick<TelaProps, "estado" | "hoje" | "mudar" | "abrir">) {
  const { plano } = estado;
  const [onde, setOnde] = useState(() => (plano ? inicial(plano, hoje) : { semana: 0, fase: 0 }));
  if (!plano) return null;
  const fases = fasesDe(plano);
  // O Claude pode ter encurtado o plano enquanto a página estava aberta.
  const n = Math.min(onde.fase, fases.length - 1);
  const fase = fases[n];
  if (!fase) return null;
  const i = fase.semanas.includes(onde.semana) ? onde.semana : (fase.semanas[0] ?? 0);
  const ir = (passo: number) => setOnde({ fase: n + passo, semana: fases[n + passo]?.semanas[0] ?? 0 });
  const nome = nomeDaFase(fase, estado.ano);
  const metas = plano.metas.filter((m) => m.periodo === fase.periodo);
  const maiores = plano.metas.filter((m) => !fases.some((f) => f.periodo === m.periodo));
  return (
    <>
      <header class="periodo">
        <h1>{nome}</h1>
        <div>
          <button type="button" class="redondo" aria-label="Mês anterior" disabled={n === 0} onClick={() => ir(-1)}>
            <Icone nome="esquerda" />
          </button>
          <button
            type="button"
            class="redondo"
            aria-label="Próximo mês"
            disabled={n === fases.length - 1}
            onClick={() => ir(1)}
          >
            <Icone nome="direita" />
          </button>
        </div>
      </header>
      <Passagem ordem={n}>
        <div class="fase">
          <p>
            Mês {n + 1} de {fases.length} do {plano.titulo}
          </p>
          {fase.titulo && <h2>{fase.titulo}</h2>}
          {fase.objetivo && <p>{fase.objetivo}</p>}
        </div>

        <section>
          <div class="semanas" role="group" aria-label="Semana">
            {fase.semanas.map((k) => {
              const s = plano.semanas[k];
              if (!s) return null;
              const completa = s.itens.length > 0 && s.itens.every((x) => fezDoPlano(estado, x.id));
              return (
                <button
                  type="button"
                  key={k}
                  aria-pressed={k === i}
                  aria-label={`Semana ${k + 1}, de ${diaCurto(s.inicio)} a ${diaCurto(s.fim)}${completa ? ", completa" : ""}`}
                  onClick={() => setOnde({ fase: n, semana: k })}
                >
                  <b>
                    {completa && <Icone nome="hoje" />}
                    Sem {k + 1}
                  </b>
                  <span>{diaCurto(s.inicio)}</span>
                </button>
              );
            })}
          </div>
          <Passagem ordem={i}>
            <Semana estado={estado} plano={plano} i={i} hoje={hoje} mudar={mudar} />
          </Passagem>
        </section>

        <Fechar
          titulo={`Para fechar ${nome.toLowerCase()}`}
          nota="Valem para o mês inteiro, sem semana certa."
          metas={metas}
          estado={estado}
          mudar={mudar}
        />
        <Fechar titulo="Para o plano inteiro" nota="Passam de um mês." metas={maiores} estado={estado} mudar={mudar} />
        <button type="button" class="texto" onClick={() => abrir({ tipo: "plano" })}>
          Sincronia com o Claude
        </button>
      </Passagem>
    </>
  );
}

function Semana({ estado, plano, i, hoje, mudar }: Muda & { estado: Estado; plano: Plano; i: number; hoje: Dia }) {
  const s = plano.semanas[i];
  if (!s) return null;
  const dias = intervalo(s.inicio, s.fim).flatMap((d) => {
    const x = doDiaNoPlano(plano, d);
    return x ? [{ d, x }] : [];
  });
  return (
    <>
      <div>
        <h3 class="titulo-da-semana">
          Entregas da semana
          <span>
            {diaCurto(s.inicio)} a {diaCurto(s.fim)}
          </span>
        </h3>
        <ul class="lista">
          {s.itens.map((x) => (
            <LinhaDoPlano
              key={x.id}
              rotulo={x.rotulo}
              texto={x.texto}
              feito={fezDoPlano(estado, x.id)}
              marcar={() => mudar((e) => marcarPlano(e, x.id))}
            />
          ))}
        </ul>
      </div>
      {dias.length > 0 && (
        <div>
          <h3 class="titulo-da-semana">
            Dia a dia
            <span>{semMinimo(plano)}</span>
          </h3>
          <ul class="lista">
            {dias.map(({ d, x }) => (
              <LinhaDoPlano
                key={d}
                rotulo={d === hoje ? "Hoje" : diaLongo(d).split(",")[0]}
                texto={x.texto}
                links={x.links}
                nota={x.depois ? `Depois: ${x.depois}` : undefined}
                feito={fezDoPlano(estado, idDaRotina(d))}
                marcar={() => mudar((e) => marcarPlano(e, idDaRotina(d)))}
                futuro={d > hoje}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Fechar({
  titulo,
  nota,
  metas,
  estado,
  mudar,
}: Muda & { titulo: string; nota: string; metas: Plano["metas"]; estado: Estado }) {
  if (metas.length === 0) return null;
  const feita = (id: string) => estado.metas.some((m) => m.id === idNasMetas(id) && m.feita);
  return (
    <section>
      <h2>{titulo}</h2>
      <p class="livre antes">
        {metas.filter((m) => feita(m.id)).length} de {metas.length}. {nota}
      </p>
      <ul class="lista">
        {metas.map((m) => (
          <LinhaDoPlano
            key={m.id}
            rotulo={m.rotulo}
            texto={m.texto}
            feito={feita(m.id)}
            marcar={() => mudar((e) => mudarMeta(e, idNasMetas(m.id), { feita: !feita(m.id) }))}
          />
        ))}
      </ul>
    </section>
  );
}
