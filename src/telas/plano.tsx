import { useState } from "preact/hooks";
import { CenaDaSemana } from "../cena";
import { type Dia, type Estado, fezDoPlano, intervalo, marcarPlano, mudarMeta, periodoDaChave } from "../dominio";
import { fasesComPremio, paraCompensar, placarDaSemana, sequencia, venceu } from "../jogo";
import { lerLembrete } from "../lembrete";
import { Icone, Passagem } from "../pecas";
import { Daruma, Turma } from "../personagens";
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
import { contar, diaCurto, diaLongo, tituloDoPeriodo } from "../textos";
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

const faseDa = (p: Plano, i: number) => fasesDe(p).findIndex((f) => f.semanas.includes(i));

const comPontos = (quando: string, pontos: number) =>
  pontos > 0 ? `${quando}, ${contar(pontos, "ponto", "pontos")}` : quando;

/** Os pontos da semana. Em Hoje, blocos com a largura do que cada missão vale; na página do plano, a subida. */
function Placar({
  plano,
  i,
  hoje,
  cena = false,
}: {
  plano: NonNullable<Estado["plano"]>;
  i: number;
  hoje: Dia;
  cena?: boolean;
}) {
  const { jogo } = plano;
  const { dias, pontos, total, passou } = placarDaSemana(plano, i);
  const fim = plano.semanas[i]?.fim;
  if (!jogo || total === 0 || !fim) return null;
  const faltam = jogo.passa - pontos;
  return (
    <div class="placar-do-plano">
      <p>
        <b>
          {pontos} de {total} pontos
        </b>
        <span>
          {passou ? "Você passou de semana" : fim < hoje ? `Faltaram ${faltam}` : `Faltam ${faltam} para passar`}
        </span>
      </p>
      {cena ? (
        <CenaDaSemana plano={plano} i={i} hoje={hoje} fase={Math.max(0, faseDa(plano, i))} />
      ) : (
        <div class="blocos" aria-hidden="true">
          {dias.map((d) => (
            <i key={d.dia} class={d.feito ? "feito" : ""} style={{ flexGrow: d.pontos }} />
          ))}
        </div>
      )}
      {!cena && !passou && fim < hoje && jogo.repetir && <p>{jogo.repetir}</p>}
    </div>
  );
}

function Folego({ plano, hoje }: { plano: NonNullable<Estado["plano"]>; hoje: Dia }) {
  const { jogo } = plano;
  if (!jogo) return null;
  const { seguidos, vidas } = sequencia(plano, hoje);
  return (
    <p class="folego">
      <span>{seguidos > 0 ? contar(seguidos, "dia seguido", "dias seguidos") : "A sequência começa hoje"}</span>
      <span>
        {contar(vidas, "vida", "vidas")} no mês
        {Array.from({ length: jogo.vidas }, (_, n) => (
          <span key={n} class={n < vidas ? "vida cheia" : "vida"}>
            <Icone nome="vida" />
          </span>
        ))}
      </span>
    </p>
  );
}

/** O prêmio aparece fechado até o chefão da fase cair. */
function Premio({ estado, fase, abrir }: Pick<TelaProps, "estado" | "abrir"> & { fase: Fase }) {
  if (!estado.plano?.jogo || !fase.chefao) return null;
  const premio = estado.premios[fase.periodo];
  const ganhou = venceu(estado, fase);
  return (
    <section class={ganhou ? "premio ganho" : "premio"}>
      {ganhou && <Turma membros={[0, 1, 2, 3].map((n) => ({ n, humor: "completo" as const }))} />}
      <div class="voto">
        <Daruma olhos={ganhou ? 2 : premio ? 1 : 0} />
        <h2>{ganhou ? "Chefão vencido" : "Chefão da fase"}</h2>
      </div>
      <p>
        {ganhou
          ? premio
            ? `O prêmio é seu: ${premio}`
            : "Falta escolher o que você ganhou."
          : premio
            ? `Prêmio: ${premio}. O segundo olho é pintado quando você vencer o chefão.`
            : "Escolha o que você ganha ao vencer o chefão. É assim que o daruma recebe o primeiro olho."}
      </p>
      <button type="button" class="texto" onClick={() => abrir({ tipo: "premios" })}>
        {premio ? "Mudar os prêmios" : "Escolher os prêmios"}
      </button>
    </section>
  );
}

/** Em Hoje: o que o plano pede hoje e nesta semana, num lugar só. O resto fica na página dele. */
export function PlanoEmHoje({
  estado,
  dia,
  hoje,
  mudar,
  verMetas,
  abrir,
}: Pick<TelaProps, "estado" | "hoje" | "mudar" | "verMetas" | "abrir"> & { dia: Dia }) {
  const { plano } = estado;
  if (!plano || dia > fimDoPlano(plano)) return null;
  const i = semanaDe(plano, dia);
  const semana = plano.semanas[i];
  const doDia = doDiaNoPlano(plano, dia);
  const id = idDaRotina(dia);
  const compensar = paraCompensar(plano, hoje);
  const semPremio = !semana && fasesComPremio(plano).some((f) => !estado.premios[f.periodo]);
  return (
    <section class="plano-em-hoje">
      <h2>{plano.titulo}</h2>
      <p>
        {semana
          ? `Semana ${i + 1} de ${plano.semanas.length}, até ${diaCurto(semana.fim)}`
          : `Começa ${diaLongo(inicioDoPlano(plano))}`}
      </p>
      {semana && <Placar plano={plano} i={i} hoje={hoje} />}
      {semana && <Folego plano={plano} hoje={dia} />}
      {semana && (
        <ul class="lista">
          {doDia && (
            <LinhaDoPlano
              rotulo={comPontos(dia === hoje ? "Hoje" : diaCurto(dia), doDia.pontos)}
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
      {dia === hoje && compensar.length > 0 && (
        <>
          <h3 class="titulo-da-semana">
            Para compensar
            <span>Vale os mesmos pontos</span>
          </h3>
          <ul class="lista">
            {compensar.map((m) => (
              <LinhaDoPlano
                key={m.dia}
                rotulo={comPontos(diaLongo(m.dia).split(",")[0] as string, m.pontos)}
                texto={m.texto}
                links={m.links}
                feito={false}
                marcar={() => mudar((e) => marcarPlano(e, idDaRotina(m.dia)))}
              />
            ))}
          </ul>
        </>
      )}
      {semPremio && (
        <button type="button" class="texto" onClick={() => abrir({ tipo: "premios" })}>
          Escolher os prêmios antes de começar
        </button>
      )}
      {!lerLembrete("plano") && (
        <button type="button" class="texto" onClick={() => abrir({ tipo: "avisoDoPlano" })}>
          Receber a missão do dia de manhã
        </button>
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
  const aviso = lerLembrete("plano");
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
            {fase.nome
              ? `Fase ${n + 1} de ${fases.length}: ${fase.nome}`
              : `Mês ${n + 1} de ${fases.length} do ${plano.titulo}`}
          </p>
          {fase.titulo && <h2>{fase.titulo}</h2>}
          {fase.objetivo && <p>{fase.objetivo}</p>}
        </div>

        <section>
          <div class="semanas" role="group" aria-label="Semana">
            {fase.semanas.map((k) => {
              const s = plano.semanas[k];
              if (!s) return null;
              const completa = plano.jogo
                ? placarDaSemana(plano, k).passou
                : s.itens.length > 0 && s.itens.every((x) => fezDoPlano(estado, x.id));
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
        <Premio estado={estado} fase={fase} abrir={abrir} />
        <Fechar titulo="Para o plano inteiro" nota="Passam de um mês." metas={maiores} estado={estado} mudar={mudar} />
        <button type="button" class="texto" onClick={() => abrir({ tipo: "avisoDoPlano" })}>
          Aviso do estudo: {aviso?.situacao === "ligado" ? `às ${aviso.hora}` : "desligado"}
        </button>
        <button type="button" class="texto" onClick={() => abrir({ tipo: "plano" })}>
          Sincronia com o Claude
        </button>
      </Passagem>
    </>
  );
}

function Semana({
  estado,
  plano,
  i,
  hoje,
  mudar,
}: Muda & { estado: Estado; plano: NonNullable<Estado["plano"]>; i: number; hoje: Dia }) {
  const s = plano.semanas[i];
  if (!s) return null;
  const dias = intervalo(s.inicio, s.fim).flatMap((d) => {
    const x = doDiaNoPlano(plano, d);
    return x ? [{ d, x }] : [];
  });
  return (
    <>
      <Placar plano={plano} i={i} hoje={hoje} cena />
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
                rotulo={comPontos(d === hoje ? "Hoje" : (diaLongo(d).split(",")[0] as string), x.pontos)}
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
