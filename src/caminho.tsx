import {
  type Dia,
  type Estado,
  fimDoMes,
  inicioDoMes,
  intervalo,
  mesesDo,
  type Periodo,
  situacaoDoDia,
  trimestreDe,
} from "./dominio";
import { Cabeca, Portal } from "./personagens";
import { mesCurto } from "./textos";

const LARGURA = 345;
const MARGEM = 16;
const ALTURA = { trimestre: 78, semestre: 58, ano: 44 };

/**
 * O período como um caminho que sobe: começa embaixo, vira a cada mês e, no ano inteiro, chega ao portal.
 * Cada pedra é um dia. A mesma marca vale em todo o app: cheia, meia e vazia.
 */
export function Caminho({
  estado,
  periodo,
  hoje,
}: {
  estado: Estado;
  periodo: Periodo & { tipo: "trimestre" | "semestre" | "ano" };
  hoje: Dia;
}) {
  const meses = mesesDo(periodo);
  const passo = ALTURA[periodo.tipo];
  const topo = periodo.tipo === "ano" ? 74 : 40;
  const altura = topo + passo * (meses.length - 1) + 22;
  const raio = periodo.tipo === "trimestre" ? 4.6 : 4.2;

  const linhas = meses.map((mes, k) => {
    const dias = intervalo(inicioDoMes(estado.ano, mes), fimDoMes(estado.ano, mes));
    const y = altura - 22 - k * passo;
    const volta = k % 2 === 1;
    const x = (i: number) => {
      const avanco = MARGEM + (i * (LARGURA - 2 * MARGEM)) / (dias.length - 1);
      return volta ? LARGURA - avanco : avanco;
    };
    return { mes, y, volta, pedras: dias.map((dia, i) => ({ dia, x: x(i), y })) };
  });
  const aqui = linhas.flatMap((l) => l.pedras).find((p) => p.dia === hoje);
  const feitas = new Set(estado.aventuras.flatMap((a) => (a?.feitaEm ? [a.feitaEm] : [])));
  const trilha = linhas
    .map(({ y, volta }, k) => {
      const fim = volta ? MARGEM : LARGURA - MARGEM;
      const curva = k < linhas.length - 1 ? `A${passo / 2} ${passo / 2} 0 0 ${volta ? 1 : 0} ${fim} ${y - passo}` : "";
      return `${k === 0 ? `M${MARGEM} ${y}` : ""}H${fim}${curva}`;
    })
    .join("");

  return (
    <div class="caminho">
      {periodo.tipo === "ano" && (
        <div class="chegada">
          <Portal />
          <p>{estado.misogi.titulo}</p>
        </div>
      )}
      <svg viewBox={`-22 0 ${LARGURA + 44} ${altura}`} role="img" aria-label="Caminho dos dias do período">
        <path d={trilha} class="trilha" />
        {linhas.map(({ mes, y, volta, pedras }) => (
          <g key={mes}>
            <text x={volta ? LARGURA - MARGEM : MARGEM} y={y - 12} text-anchor={volta ? "end" : "start"}>
              {mesCurto(mes)}
            </text>
            {pedras.map(({ dia, x }) => (
              <g key={dia} transform={`translate(${x} ${y})`}>
                <Pedra situacao={dia > hoje ? "futuro" : situacaoDoDia(estado, dia)} r={raio} />
                {feitas.has(dia) && <path d="M0 -6V-22L12 -17.5L0 -13" class="bandeira" />}
              </g>
            ))}
          </g>
        ))}
        {aqui && <Cabeca n={trimestreDe(hoje) - 1} x={aqui.x - 17} y={aqui.y - 42} width={34} height={37} />}
      </svg>
    </div>
  );
}

export type Situacao = ReturnType<typeof situacaoDoDia> | "futuro";

/** A marca de um dia. Muda de forma, e não só de cor: cheia, meia, ponto no centro e vazia. */
export function Pedra({ situacao, r }: { situacao: Situacao; r: number }) {
  if (situacao === "futuro" || situacao === "livre") return <circle r={r * 0.5} class="pedra-futura" />;
  return (
    <>
      <circle r={r} class={situacao === "completo" ? "pedra cheia" : "pedra"} />
      {situacao === "minimo" && <path d={`M${-r} 0A${r} ${r} 0 0 0 ${r} 0Z`} class="pedra-dentro" />}
      {situacao === "parcial" && <circle r={r * 0.4} class="pedra-dentro" />}
    </>
  );
}
