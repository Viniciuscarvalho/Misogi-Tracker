import { useRef } from "preact/hooks";
import type { Area } from "./dominio";

/** Cada área ergue uma obra de 12 peças, de baixo para cima. Cada marca vale uma peça. */
export const PECAS = 12;

type Tom = "verde" | "tinta" | "branco";
type Peca = [d: string, tom: Tom];

const ret = (x: number, y: number, l: number, a: number) => `M${x} ${y}h${l}v${a}h${-l}Z`;
const moeda = (x: number, n: number) => {
  const y = 103 - n * 14;
  return `M${x + 6} ${y}h20a6 6.5 0 0 1 0 13h-20a6 6.5 0 0 1 0 -13Z`;
};
const folha = (x: number, y: number) => `M${x - 14} ${y}a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z`;
const janela = (x: number, y: number) => `${ret(x, y, 30, 17)}M${x + 10} ${y + 5}h10v7h-10Z`;

const OBRAS: Record<Area, { nome: string; pronta: string; prontas: string; outra: string; pecas: Peca[] }> = {
  misogi: {
    nome: "do portal",
    pronta: "portal pronto",
    prontas: "portais prontos",
    outra: "outro",
    pecas: [
      [ret(20, 106, 24, 10), "tinta"],
      [ret(76, 106, 24, 10), "tinta"],
      [ret(25, 82, 14, 24), "verde"],
      [ret(81, 82, 14, 24), "verde"],
      [ret(25, 58, 14, 24), "verde"],
      [ret(81, 58, 14, 24), "verde"],
      [ret(25, 34, 14, 24), "verde"],
      [ret(81, 34, 14, 24), "verde"],
      [ret(14, 46, 92, 9), "verde"],
      [ret(54, 32, 12, 14), "branco"],
      [ret(12, 24, 96, 9), "verde"],
      ["M4 8Q60 20 116 8L110 24H10Z", "tinta"],
    ],
  },
  profissional: {
    nome: "do prédio",
    pronta: "prédio pronto",
    prontas: "prédios prontos",
    outra: "outro",
    pecas: [
      [ret(30, 99, 30, 17), "tinta"],
      [`${ret(60, 99, 30, 17)}M70 116v-11h10v11`, "branco"],
      [janela(30, 82), "verde"],
      [janela(60, 82), "branco"],
      [janela(30, 65), "branco"],
      [janela(60, 65), "verde"],
      [janela(30, 48), "verde"],
      [janela(60, 48), "branco"],
      [janela(30, 31), "branco"],
      [janela(60, 31), "verde"],
      [ret(24, 23, 72, 8), "tinta"],
      ["M60 23V4L82 9L60 15", "verde"],
    ],
  },
  pessoal: {
    nome: "da casa",
    pronta: "casa pronta",
    prontas: "casas prontas",
    outra: "outra",
    pecas: [
      [ret(20, 92, 24, 24), "branco"],
      [`${ret(44, 84, 20, 32)}M58 100v3`, "verde"],
      [ret(64, 92, 32, 24), "branco"],
      [ret(20, 66, 24, 26), "branco"],
      [ret(44, 66, 20, 18), "branco"],
      [`${ret(64, 66, 32, 26)}M73 72h14v13h-14ZM80 72v13`, "branco"],
      ["M10 66L34 45H58V66Z", "tinta"],
      ["M106 66L82 45H58V66Z", "tinta"],
      ["M34 45L58 24V45Z", "tinta"],
      ["M82 45L58 24V45Z", "tinta"],
      [ret(76, 22, 11, 23), "verde"],
      ["M108 116v-14M108 102a8 11 0 1 1 .1 0Z", "verde"],
    ],
  },
  saude: {
    nome: "da árvore",
    pronta: "árvore pronta",
    prontas: "árvores prontas",
    outra: "outra",
    pecas: [
      ["M46 116Q54 108 53 96H67Q66 108 74 116Z", "tinta"],
      ["M53 96L54 76H66L67 96Z", "tinta"],
      [folha(28, 72), "verde"],
      [folha(92, 72), "verde"],
      [folha(48, 68), "branco"],
      [folha(72, 68), "verde"],
      [folha(22, 50), "verde"],
      [folha(98, 50), "branco"],
      [folha(44, 44), "verde"],
      [folha(76, 44), "verde"],
      [folha(40, 24), "branco"],
      [folha(64, 20), "verde"],
    ],
  },
  financeiro: {
    nome: "da reserva",
    pronta: "reserva pronta",
    prontas: "reservas prontas",
    outra: "outra",
    pecas: [
      [moeda(4, 0), "verde"],
      [moeda(44, 0), "branco"],
      [moeda(84, 0), "verde"],
      [moeda(4, 1), "branco"],
      [moeda(44, 1), "verde"],
      [moeda(84, 1), "branco"],
      [moeda(44, 2), "branco"],
      [moeda(84, 2), "verde"],
      [moeda(44, 3), "verde"],
      [moeda(84, 3), "branco"],
      [moeda(84, 4), "verde"],
      [moeda(84, 5), "tinta"],
    ],
  },
};

/** Quantas peças a obra atual mostra. Ao fechar 12, ela fica inteira até a próxima marca. */
export const pecasNaObra = (total: number) => (total === 0 ? 0 : ((total - 1) % PECAS) + 1);

export function fraseDaObra(area: Area, total: number): string {
  const o = OBRAS[area];
  const n = pecasNaObra(total);
  const prontas = Math.floor(total / PECAS);
  if (total === 0) return "A primeira marca já põe uma peça.";
  if (n === PECAS)
    return `${prontas === 1 ? `1\u00a0${o.pronta}` : `${prontas}\u00a0${o.prontas}`}. A próxima marca começa ${o.outra}.`;
  const atual = `${n} de ${PECAS} peças ${o.nome}.`;
  return prontas === 0 ? atual : `${atual} ${prontas === 1 ? `1\u00a0${o.pronta}` : `${prontas}\u00a0${o.prontas}`}.`;
}

export function Obra({ area, total }: { area: Area; total: number }) {
  const n = pecasNaObra(total);
  // Só a peça recém-ganha cai no lugar; abrir a tela não repete o movimento.
  const antes = useRef(total);
  const cresceu = useRef(false);
  if (total !== antes.current) {
    cresceu.current = total > antes.current;
    antes.current = total;
  }
  return (
    <svg class="obra" viewBox="0 0 120 120" aria-hidden="true">
      {/* O que falta fica por baixo, para o contorno claro não riscar as peças prontas. */}
      {OBRAS[area].pecas.slice(n).map(([d]) => (
        <path key={d} d={d} class="vaga" />
      ))}
      {OBRAS[area].pecas.slice(0, n).map(([d, tom], i) => (
        <path key={d} d={d} class={cresceu.current && i === n - 1 ? `${tom} nova-peca` : tom} />
      ))}
      <path d="M0 118H120" class="chao" />
    </svg>
  );
}
