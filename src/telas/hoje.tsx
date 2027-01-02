import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  AREAS,
  type Area,
  anoDe,
  checada,
  checarDoDia,
  checarMeta,
  corrente,
  type Dia,
  diaDaSemana,
  diaDoAno,
  diasNoAno,
  type Estado,
  fezDoPlano,
  fezMisogi,
  habitosDoDia,
  limitarAoAno,
  marcaDe,
  marcar,
  marcarMisogi,
  marcarPlano,
  mesDe,
  metasDoDia,
  minhasMetasDe,
  mudarMeta,
  pecasDaArea,
  periodoDaChave,
  periodoDe,
  porArea,
  proximaDaArea,
  seteDias,
  type TipoPeriodo,
  trimestreDe,
} from "../dominio";
import { recadoDoDia } from "../encorajar";
import {
  andamento,
  contaRefeita,
  ehFatiada,
  fatiasDoDia,
  folgas,
  type MetaFatiada,
  marcarFatia,
  medida,
  paraQuebrar,
  passoDoDia,
  pedaco,
  semNumero,
  semPassos,
  valorDoDia,
} from "../fatia";
import { guardarLembrete, HORA_PADRAO, lerLembrete } from "../lembrete";
import { fraseDaObra, Obra } from "../obras";
import { Barra, Icone, Passagem } from "../pecas";
import { Personagem, Turma } from "../personagens";
import { doDiaNoPlano, fimDoPlano, idDaRotina, inicioDoPlano, semanaDe } from "../plano";
import { contar, diaLongo, mesCurto, NOME_DA_AREA, NOME_DO_PERIODO, nomeDoMes, PERIODOS, SEMANA } from "../textos";
import { type Arrumada, type Medida, pendurar } from "../varal";
import type { TelaProps } from "./tipos";

export const TEMPO = 60_000;

type Tempo = "dia" | TipoPeriodo;
const CURTO: Record<TipoPeriodo, string> = { mes: "Mês", trimestre: "Tri", semestre: "Sem", ano: "Ano" };

interface Botao {
  nome: string;
  nota?: string;
  ligado?: boolean;
  tocar: () => void;
}
interface Placa extends Medida {
  id: string;
  area: Area | null;
  rotulo: string;
  /** O pedaço do dia, em letra grande. */
  numero?: string;
  /** Uma linha abaixo do texto. */
  nota?: string;
  /** Quanto da meta já andou, de 0 a 1. */
  barra?: { parte: number; texto: string };
  /** `null`: não é algo a cumprir, só um convite. */
  feita: boolean | null;
  tocar: () => void;
  botoes?: Botao[];
  /** O check do mês, nas metas maiores que um mês. */
  avanco?: Botao;
  /** Abre os detalhes, ao lado do check. */
  detalhes?: () => void;
  nomeDosDetalhes?: string;
}

const NUMERO_GRANDE = 30;
const NOTA = 18;
/** O pedaço de hoje de uma meta. Marcado, troca o nome da meta pelo que ela já andou. */
function placaDaFatia(m: MetaFatiada, ano: number, dia: Dia, { mudar, abrir }: Ferramentas): Placa {
  const { corte } = m.fatia;
  const feito = valorDoDia(m.fatia, dia);
  const misogi = m.area === "misogi";
  const comum = {
    id: m.id,
    area: m.area,
    larga: misogi,
    extra: 0,
    canto: misogi ? 78 : 30,
    rotulo: misogi ? "O passo do misogi" : m.area ? NOME_DA_AREA[m.area] : "Sem área",
    feita: feito > 0,
    tocar: () => mudar((x) => marcarFatia(x, m.id, dia)),
    detalhes: () => abrir({ tipo: "fatia", id: m.id, dia }),
    nomeDosDetalhes: `Ver o caminho: ${m.texto}`,
  };
  if (corte.tipo === "passos")
    return { ...comum, texto: passoDoDia(m.fatia, dia), linhas: 3, nota: m.texto, junto: NOTA };
  const numero = { linhas: 2, reserva: misogi ? 1 : 2, junto: NUMERO_GRANDE };
  const andou = andamento(m, dia, ano).texto;
  if (corte.tipo === "dias") {
    const sobram = Math.max(0, folgas(m, dia, ano));
    const tipo = NOME_DO_PERIODO[periodoDaChave(m.periodo)?.tipo ?? "ano"];
    const nome = semNumero(m.texto);
    const sobre = feito ? andou : sobram ? `${contar(sobram, "folga", "folgas")} no ${tipo}` : "cada dia conta";
    return nome.length <= 10
      ? { ...comum, ...numero, numero: nome, texto: sobre }
      : { ...comum, texto: nome, linhas: 2, nota: sobre, junto: NOTA };
  }
  const hoje = medida(m.fatia, feito || pedaco(m, dia, ano));
  return { ...comum, ...numero, numero: hoje, texto: feito ? andou : m.texto };
}

type Ferramentas = Pick<TelaProps, "mudar" | "abrir"> & { hoje: Dia; dispensar: () => void; convidar: boolean };

function placasDoDia(e: Estado, dia: Dia, ferramentas: Ferramentas): Placa[] {
  const { mudar, abrir, hoje, dispensar, convidar } = ferramentas;
  const simples = { larga: false, extra: 0 };
  if (anoDe(hoje) > e.ano)
    return [
      {
        ...simples,
        id: "novo-ano",
        area: null,
        rotulo: `${e.ano} terminou. O caminho está em Metas`,
        texto: `Montar ${anoDe(hoje)}`,
        feita: null,
        tocar: () => abrir({ tipo: "novoAno" }),
      },
    ];
  if (anoDe(dia) !== e.ano) return [];
  const placas: Placa[] = [];
  const metas = metasDoDia(e, dia);
  const pedacos = fatiasDoDia(e, dia);
  const temFatia = e.metas.some(ehFatiada);
  // Quem já tem metas não precisa inventar o assunto do dia: ele sai delas.
  if (!temFatia && dia === hoje && paraQuebrar(e, hoje).length > 0)
    placas.push({
      ...simples,
      larga: true,
      id: "quebrar",
      area: null,
      rotulo: "Sem inventar um assunto por dia",
      texto: "Quebrar minhas metas em dias",
      feita: null,
      tocar: () => abrir({ tipo: "quebrar" }),
    });
  else if (!temFatia && !fezMisogi(e, dia) && !metas.some((m) => m.area === "misogi"))
    placas.push({
      ...simples,
      id: "passo",
      area: "misogi",
      rotulo: "Misogi",
      texto: "Qual é o passo de hoje?",
      feita: null,
      tocar: () => abrir({ tipo: "metas", tempo: "dia", dia, area: "misogi" }),
    });
  const doDia: Placa[] = pedacos.map((m) => placaDaFatia(m, e.ano, dia, ferramentas));
  for (const m of e.metas.filter(ehFatiada).filter((x) => dia === hoje && semPassos(x, dia)))
    doDia.push({
      ...simples,
      id: m.id,
      area: m.area,
      rotulo: m.texto,
      texto: "Todos os passos feitos. E agora?",
      feita: null,
      tocar: () => abrir({ tipo: "fatia", id: m.id, dia }),
    });
  for (const m of metas)
    doDia.push({
      ...simples,
      id: m.id,
      area: m.area,
      rotulo: m.area === "misogi" ? "O passo do dia" : m.area ? NOME_DA_AREA[m.area] : "Meta do dia",
      texto: m.texto,
      feita: m.feitas.includes(dia),
      tocar: () => mudar((x) => checarDoDia(x, m.id, dia)),
    });
  placas.push(...porArea(doDia).flatMap((g) => g.metas));

  const { plano } = e;
  if (plano && dia <= fimDoPlano(plano)) {
    const i = semanaDe(plano, dia);
    const semana = plano.semanas[i];
    const doDia = doDiaNoPlano(plano, dia);
    const detalhes = () => abrir({ tipo: "planoDoDia", dia });
    const id = idDaRotina(dia);
    const comum = { id: "plano", area: plano.area, larga: true, extra: 0, linhas: 2, canto: 78, detalhes };
    if (doDia)
      placas.push({
        ...comum,
        rotulo: doDia.pontos > 0 ? `${plano.titulo}, ${doDia.pontos} pontos` : plano.titulo,
        texto: doDia.texto,
        feita: fezDoPlano(e, id),
        tocar: () => mudar((x) => marcarPlano(x, id)),
      });
    else
      placas.push({
        ...comum,
        rotulo: plano.titulo,
        texto: semana
          ? `Entregas da semana: ${semana.itens.filter((x) => fezDoPlano(e, x.id)).length} de ${semana.itens.length}`
          : `Começa ${diaLongo(inicioDoPlano(plano))}`,
        feita: null,
        tocar: detalhes,
      });
  }

  const habitos = habitosDoDia(e, dia);
  for (const i of habitos) {
    const h = e.habitos[i];
    if (!h) continue;
    const marca = marcaDe(e, dia, i);
    const dias = corrente(e, i, hoje);
    placas.push({
      id: `habito-${i}`,
      area: h.area,
      rotulo: `${h.area ? NOME_DA_AREA[h.area] : "Escolher a área"}, ${dias > 0 ? contar(dias, "dia seguido", "dias seguidos") : "comece a corrente"}`,
      texto: h.nome,
      larga: true,
      extra: 52,
      feita: marca !== undefined,
      tocar: () => abrir({ tipo: "habito", i }),
      botoes: [
        {
          nome: "Completo",
          nota: h.meta,
          ligado: marca === "completo",
          tocar: () => mudar((x) => marcar(x, dia, i, "completo")),
        },
        {
          nome: "Mínimo",
          nota: h.minimo,
          ligado: marca === "minimo",
          tocar: () => mudar((x) => marcar(x, dia, i, "minimo")),
        },
      ],
    });
  }
  const tri = trimestreDe(hoje) - 1;
  if (!e.habitos[tri] && anoDe(hoje) === e.ano)
    placas.push({
      ...simples,
      id: "falta-habito",
      area: null,
      rotulo: "Novo na turma",
      texto: `Escolher o hábito do ${tri + 1}º trimestre`,
      feita: null,
      tocar: () => abrir({ tipo: "habito", i: tri }),
    });
  if (convidar && dia === hoje)
    placas.push({
      id: "convite",
      area: null,
      rotulo: `Às ${HORA_PADRAO.dia}, só se algo estiver em aberto`,
      texto: "Quer um toque por dia?",
      larga: true,
      extra: 52,
      feita: null,
      tocar: () => abrir({ tipo: "lembrete" }),
      botoes: [
        { nome: "Ver o lembrete", tocar: () => abrir({ tipo: "lembrete" }) },
        { nome: "Agora não", tocar: dispensar },
      ],
    });
  return placas;
}

function placasDoPeriodo(e: Estado, tipo: TipoPeriodo, dia: Dia, { mudar, abrir }: Ferramentas): Placa[] {
  const mes = mesDe(dia);
  const metas = porArea(minhasMetasDe(e, periodoDe(tipo, dia))).flatMap((g) => g.metas);
  if (metas.length === 0)
    return [
      {
        id: "vazio",
        area: null,
        rotulo: "Nada pendurado aqui ainda",
        texto: "Escrever a primeira meta",
        larga: true,
        extra: 0,
        feita: null,
        tocar: () => abrir({ tipo: "metas", tempo: tipo, dia }),
      },
    ];
  return metas.map((m) => {
    const andou = ehFatiada(m) ? andamento(m, dia, e.ano) : null;
    return andou
      ? {
          id: m.id,
          area: m.area,
          rotulo: m.area ? NOME_DA_AREA[m.area] : "Sem área",
          texto: m.texto,
          larga: true,
          extra: 40,
          canto: m.feita ? 78 : 44,
          feita: m.feita,
          tocar: () => mudar((x) => mudarMeta(x, m.id, { feita: !m.feita })),
          barra: { parte: Math.min(1, andou.tem / andou.de), texto: andou.texto },
          detalhes: () => abrir({ tipo: "fatia", id: m.id, dia }),
          nomeDosDetalhes: `Ver o caminho: ${m.texto}`,
        }
      : {
          id: m.id,
          area: m.area,
          rotulo: m.area ? NOME_DA_AREA[m.area] : "Sem área",
          texto: m.texto,
          larga: tipo !== "mes",
          extra: tipo !== "mes" && !m.feita ? 40 : 0,
          canto: m.feita ? 34 : 0,
          feita: m.feita,
          tocar: () => mudar((x) => mudarMeta(x, m.id, { feita: !m.feita })),
          avanco:
            tipo !== "mes" && !m.feita
              ? {
                  nome: `Avancei em ${nomeDoMes(mes)}`,
                  ligado: checada(m, mes),
                  tocar: () => mudar((x) => checarMeta(x, m.id, mes)),
                }
              : undefined,
        };
  });
}

let pincel: CanvasRenderingContext2D | null | undefined;
/** Mede com a fonte das placas. Sem canvas, estima pela contagem de letras. */
function regua(texto: string): number {
  if (pincel === undefined) pincel = document.createElement("canvas").getContext?.("2d") ?? null;
  if (!pincel) return texto.length * 7.8;
  pincel.font = "900 15px Zen, system-ui, sans-serif";
  return pincel.measureText(texto).width;
}

/** O portal do misogi segura o dia: cada coisa a fazer é uma placa, e a viga troca o período. Nada rola. */
export function Hoje({ estado, mudar, hoje, abrir }: TelaProps) {
  const [escolhido, setEscolhido] = useState<Dia | null>(null);
  const dia = escolhido ?? hoje;
  const [tempo, setTempo] = useState<Tempo>("dia");
  const [leva, setLeva] = useState(0);
  const [dispensou, setDispensou] = useState(false);
  // Ao virar o dia ou voltar para o app, a tela volta para hoje: marcar pensando em hoje não pode mexer em ontem.
  useEffect(() => {
    const voltar = () => setEscolhido(null);
    voltar();
    document.addEventListener("visibilitychange", voltar);
    return () => document.removeEventListener("visibilitychange", voltar);
  }, [hoje]);

  const noAno = anoDe(dia) === estado.ano;
  const ferramentas: Ferramentas = {
    mudar,
    abrir,
    hoje,
    convidar: !dispensou && !lerLembrete(),
    dispensar: () => {
      guardarLembrete({ id: crypto.randomUUID(), hora: HORA_PADRAO.dia, situacao: "dispensado" });
      setDispensou(true);
    },
  };
  const placas =
    tempo === "dia"
      ? placasDoDia(estado, dia, ferramentas)
      : placasDoPeriodo(estado, tempo, limitarAoAno(dia, estado.ano), ferramentas);
  const fez = fezMisogi(estado, dia);
  const faltam = placas.filter((p) => p.feita === false).length + Number(tempo === "dia" && noAno && !fez);
  const temMarca = placas.some((p) => p.feita !== null) || (tempo === "dia" && noAno);

  const varal = useRef<HTMLDivElement>(null);
  const [espaco, setEspaco] = useState({ largura: 300, altura: 0 });
  useLayoutEffect(() => {
    const el = varal.current;
    if (!el) return;
    const medir = () => el.clientHeight && setEspaco({ largura: el.clientWidth, altura: el.clientHeight - 24 });
    medir();
    const olho = new ResizeObserver(medir);
    olho.observe(el);
    return () => olho.disconnect();
  }, []);
  // A fonte chega depois da primeira pintura; quando chega, as placas são medidas de novo.
  const [, setFonte] = useState(false);
  useEffect(() => void document.fonts?.ready.then(() => setFonte(true)), []);
  const levas = pendurar(placas, espaco.largura, espaco.altura, regua);
  const atual = Math.min(leva, levas.length - 1);
  const adiante = levas.slice(atual + 1).reduce((s, l) => s + l.length, 0);
  const tempos: [Tempo, string, string][] = [
    ["dia", dia === hoje ? "Hoje" : "Dia", dia === hoje ? "Hoje" : diaLongo(dia)],
    ...PERIODOS.map(([t, nome]): [Tempo, string, string] => [t, CURTO[t], nome]),
  ];
  const escolherDia = (d: Dia) => {
    setEscolhido(d === hoje ? null : d);
    setTempo("dia");
    setLeva(0);
  };

  return (
    <main class="tela tela-hoje">
      <Topo
        estado={estado}
        dia={dia}
        hoje={hoje}
        escolher={escolherDia}
        falta={!temMarca ? "" : faltam === 0 ? "tudo feito" : faltam === 1 ? "falta 1" : `faltam ${faltam}`}
        escrever={
          noAno
            ? () => abrir({ tipo: "metas", tempo, dia: tempo === "dia" ? dia : limitarAoAno(dia, estado.ano) })
            : null
        }
      />
      <div class="torii">
        <svg class="telhado" viewBox="0 0 393 34" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 4Q196 26 393 4L384 25Q196 42 9 25Z" />
        </svg>
        <button
          type="button"
          class="tabuleta"
          aria-pressed={fez}
          disabled={!noAno}
          onClick={() => mudar((e) => marcarMisogi(e, dia))}
        >
          <span class="caixa">
            <Icone nome="hoje" />
          </span>
          <span>
            <small>
              {fez
                ? `Feito. ${estado.diasMisogi.length} de ${diasNoAno(estado.ano)} dias`
                : dia === hoje
                  ? "Meu misogi, um pouco hoje"
                  : "Meu misogi, um pouco todo dia"}
            </small>
            <b class={estado.misogi.titulo.length > 34 ? "longo" : ""}>{estado.misogi.titulo}</b>
          </span>
        </button>
        <div class="viga" role="group" aria-label="Período">
          {tempos.map(([t, curto, nome]) => (
            <button
              type="button"
              key={t}
              aria-label={nome}
              aria-pressed={tempo === t}
              onClick={() => {
                setTempo(t);
                setLeva(0);
              }}
            >
              {curto}
            </button>
          ))}
        </div>
        <div class="varal" ref={varal}>
          <Passagem ordem={diaDoAno(dia) * 1000 + tempos.findIndex(([t]) => t === tempo) * 100 + atual}>
            {(levas[atual] ?? []).map((a) => (
              <PlacaPendurada key={a.item.id} {...a} />
            ))}
            {placas.length === 0 && <p class="nada">O ano começa em 1º de janeiro de {estado.ano}.</p>}
          </Passagem>
        </div>
      </div>
      <Chao
        estado={estado}
        dia={dia}
        hoje={hoje}
        festa={tempo === "dia" && faltam === 0 && noAno}
        mais={levas.length > 1 ? (adiante > 0 ? `Ver mais ${adiante}` : "Voltar ao começo") : null}
        verMais={() => setLeva(adiante > 0 ? atual + 1 : 0)}
      />
    </main>
  );
}

function Topo({
  estado,
  dia,
  hoje,
  escolher,
  falta,
  escrever,
}: {
  estado: Estado;
  dia: Dia;
  hoje: Dia;
  escolher: (d: Dia) => void;
  falta: string;
  escrever: (() => void) | null;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useFora(ref, aberto, () => setAberto(false));
  return (
    <header class="topo" ref={ref}>
      <h1>
        <button type="button" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          <b>dia {diaDoAno(dia)}</b>
          <span>
            {SEMANA[diaDaSemana(dia)]}, {Number(dia.slice(8))} {mesCurto(mesDe(dia))}
          </span>
          <svg class={aberto ? "icone virado" : "icone"} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9L12 15L18 9" />
          </svg>
        </button>
      </h1>
      <span class="falta" role="status">
        {falta}
      </span>
      {escrever && (
        <button type="button" class="redondo" aria-label="Escrever ou mudar metas" onClick={escrever}>
          <Icone nome="mais" />
        </button>
      )}
      {aberto && (
        <nav class="sete-dias" aria-label="Últimos dias">
          {seteDias(hoje).map((d) => {
            const feito = fezMisogi(estado, d);
            return (
              <button
                type="button"
                key={d}
                disabled={d > hoje || anoDe(d) !== estado.ano}
                aria-label={`${diaLongo(d)}${feito ? ", misogi feito" : ""}`}
                aria-current={d === dia ? "date" : undefined}
                onClick={() => {
                  escolher(d);
                  setAberto(false);
                }}
              >
                <span>{SEMANA[diaDaSemana(d)]?.slice(0, 3)}</span>
                <b>{Number(d.slice(8))}</b>
                <i class={feito ? "feito" : ""} />
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

function PlacaPendurada({ item: p, larga, altura }: Arrumada<Placa>) {
  // Só a placa recém-cumprida vira; trocar de período não repete o movimento.
  const antes = useRef(p.feita);
  const virou = useRef(false);
  if (p.feita !== antes.current) {
    virou.current = p.feita === true;
    antes.current = p.feita;
  }
  const classe = [
    "placa",
    larga ? "larga" : "",
    p.area === "misogi" ? "do-portal" : "",
    p.feita ? "feita" : "",
    p.feita === null ? "convite" : "",
    virou.current ? "virou" : "",
    p.numero || p.nota ? "pedaco" : "",
  ];
  return (
    <div class={classe.join(" ")} style={{ height: `${altura}px` }}>
      <svg class="madeira" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={larga ? "M0 12L50 1L100 12V99H0Z" : "M1 18L50 2L99 18V98H1Z"} vector-effect="non-scaling-stroke" />
      </svg>
      <div class="placa-linha">
        <button
          type="button"
          class="placa-toque"
          aria-pressed={p.feita === null || p.botoes ? undefined : p.feita}
          onClick={p.tocar}
        >
          <small>{p.rotulo}</small>
          {p.numero && <strong class={p.numero.length > 6 ? "longo" : ""}>{p.numero}</strong>}
          <b style={p.linhas ? { "-webkit-line-clamp": String(p.linhas) } : undefined}>{p.texto}</b>
          {p.nota && <small class="nota-da-placa">{p.nota}</small>}
        </button>
        {p.feita && !p.botoes && (
          <svg class="visto" viewBox="0 0 24 24" aria-hidden="true">
            <path pathLength="1" d="M4 13L10 18.5L20.5 5.5" />
          </svg>
        )}
        {p.detalhes && p.feita !== null && (
          <button
            type="button"
            class="redondo"
            aria-label={p.nomeDosDetalhes ?? `Abrir ${p.rotulo}`}
            onClick={p.detalhes}
          >
            <Icone nome="direita" />
          </button>
        )}
      </div>
      {p.botoes && (
        <div class="duas">
          {p.botoes.map((b) => (
            <button type="button" key={b.nome} aria-pressed={b.ligado} onClick={b.tocar}>
              <b>{b.nome}</b>
              {b.nota && <span>{b.nota}</span>}
            </button>
          ))}
        </div>
      )}
      {p.barra && (
        <div class="andou">
          <Barra parte={p.barra.parte} />
          <small>{p.barra.texto}</small>
        </div>
      )}
      {p.avanco && (
        <button type="button" class="avanco" aria-pressed={p.avanco.ligado} onClick={p.avanco.tocar}>
          <i aria-hidden="true" />
          {p.avanco.nome}
        </button>
      )}
    </div>
  );
}

/** A turma, que fala o recado do dia, e a obra de uma área por minuto. Tocar na obra passa para a próxima. */
function Chao({
  estado,
  dia,
  hoje,
  festa,
  mais,
  verMais,
}: {
  estado: Estado;
  dia: Dia;
  hoje: Dia;
  festa: boolean;
  mais: string | null;
  verMais: () => void;
}) {
  const [i, setI] = useState(() => Math.floor(Date.now() / TEMPO) % AREAS.length);
  const [fala, setFala] = useState<"turma" | "obra" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useFora(ref, fala !== null, () => setFala(null));
  const totais = AREAS.map((a) => pecasDaArea(estado, a));
  const antes = useRef(totais);
  useEffect(() => {
    const t = setTimeout(() => setI((i + 1) % AREAS.length), TEMPO);
    return () => clearTimeout(t);
  }, [i]);
  // Quem acabou de ganhar uma peça aparece na hora.
  useEffect(() => {
    const qual = totais.findIndex((t, k) => t > (antes.current[k] ?? 0));
    antes.current = totais;
    if (qual >= 0) setI(qual);
  }, [totais.join()]);

  const area = AREAS[i] as Area;
  const total = totais[i] ?? 0;
  const proxima = proximaDaArea(estado, area, hoje);
  const habitos = habitosDoDia(estado, dia);
  const tri = trimestreDe(hoje) - 1;
  const noAno = anoDe(dia) === estado.ano;
  const refeita = contaRefeita(estado, dia);
  return (
    <div class="piso" ref={ref}>
      {fala && (
        <div class={fala === "obra" ? "fala obra-fala" : "fala"} role="status">
          {fala === "turma" ? (
            <p>
              {recadoDoDia(estado, dia).corpo}
              {refeita && <span>{refeita}</span>}
            </p>
          ) : (
            <p>
              <b>{fraseDaObra(area, total)}</b>
              <span>{proxima ? `${proxima.rotulo}: ${proxima.texto}` : "Tudo em dia por aqui."}</span>
            </p>
          )}
        </div>
      )}
      <button
        type="button"
        class={`gente g${habitos.length}`}
        aria-label="Ouvir o recado do dia"
        disabled={!noAno}
        onClick={() => setFala(fala === "turma" ? null : "turma")}
      >
        {habitos.length > 0 ? (
          <Turma
            membros={habitos.map((n) => ({ n, humor: festa ? "completo" : (marcaDe(estado, dia, n) ?? "esperando") }))}
          />
        ) : (
          <Personagem
            n={tri}
            humor={festa ? "completo" : "esperando"}
            sombra={!estado.habitos[tri] && anoDe(hoje) === estado.ano}
          />
        )}
      </button>
      {mais && (
        <button type="button" class="texto mais" onClick={verMais}>
          {mais}
        </button>
      )}
      <button
        type="button"
        class="obra-da-vez"
        aria-label={`${NOME_DA_AREA[area]}. ${fraseDaObra(area, total)}`}
        onClick={() => {
          if (fala === "obra") setI((i + 1) % AREAS.length);
          setFala("obra");
        }}
      >
        {!(mais && habitos.length > 2) && (
          <span>
            <b>{NOME_DA_AREA[area]}</b>
            {!mais && habitos.length < 3 && <small>{fraseDaObra(area, total).split(".")[0]}</small>}
          </span>
        )}
        <Obra key={area} area={area} total={total} />
      </button>
    </div>
  );
}

/** Tocar em qualquer outro lugar fecha o que estava aberto. */
function useFora(ref: { current: HTMLElement | null }, aberto: boolean, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return;
    const ver = (ev: Event) => !ref.current?.contains(ev.target as Node) && fechar();
    document.addEventListener("pointerdown", ver);
    return () => document.removeEventListener("pointerdown", ver);
  }, [aberto]);
}
