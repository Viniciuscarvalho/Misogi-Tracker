/** Como as placas do dia cabem no portal: quantas linhas cada texto ocupa, quem divide a linha e quem passa de leva. */

export interface Medida {
  texto: string;
  /** Ocupa a linha inteira mesmo com texto curto, por ter mais de um botão. */
  larga: boolean;
  /** O que a placa larga tem além do texto e do rótulo, em pixels. */
  extra: number;
  /** Até quantas linhas do texto mostrar. O resto fica para quem abrir os detalhes. */
  linhas?: number;
  /** O que fica à direita do texto na placa larga, em pixels. */
  canto?: number;
}
/** A largura de um texto, em pixels. Na tela, vem da própria fonte. */
export type Regua = (texto: string) => number;
export interface Arrumada<T> {
  item: T;
  larga: boolean;
  altura: number;
}

export const VAO = 12;
const LINHA = 18;
const ROTULO = 17;
const MAX_ESTREITA = 4;
const MAX_LARGA = 5;
/** Sem a fonte à mão: a largura média de uma letra a 15px, com folga. */
const porLetra: Regua = (texto) => texto.length * 7.8;

/** Quebra como o navegador: palavra por palavra, e uma palavra maior que a linha é partida. */
export function linhasDe(texto: string, largura: number, regua: Regua = porLetra): number {
  let linhas = 1;
  let linha = "";
  for (const palavra of texto.split(/\s+/)) {
    const junto = linha ? `${linha} ${palavra}` : palavra;
    if (regua(junto) <= largura) {
      linha = junto;
      continue;
    }
    if (linha) linhas++;
    linha = "";
    for (const letra of palavra) {
      if (linha && regua(linha + letra) > largura) {
        linhas++;
        linha = "";
      }
      linha += letra;
    }
  }
  return linhas;
}

/**
 * Duas placas curtas seguidas dividem a linha; as outras ocupam a linha toda. Quando a altura acaba, começa outra leva.
 * Sem medida de altura ainda, tudo fica em uma leva só.
 */
export function pendurar<T extends Medida>(
  itens: T[],
  largura: number,
  altura: number,
  regua?: Regua,
): Arrumada<T>[][] {
  const estreita = (largura - 10) / 2 - 20;
  const curta = (m: T | undefined) => m && !m.larga && linhasDe(m.texto, estreita, regua) <= MAX_ESTREITA;
  const levas: Arrumada<T>[][] = [[]];
  let usada = 0;
  for (let i = 0; i < itens.length; ) {
    const a = itens[i] as T;
    const b = itens[i + 1];
    let linha: Arrumada<T>[];
    if (curta(a) && b && curta(b)) {
      const n = Math.max(linhasDe(a.texto, estreita, regua), linhasDe(b.texto, estreita, regua));
      const h = 20 + ROTULO + n * LINHA + 8;
      linha = [a, b].map((item) => ({ item, larga: false, altura: h }));
    } else {
      const n = Math.min(a.linhas ?? MAX_LARGA, linhasDe(a.texto, largura - 26 - (a.canto ?? 0), regua));
      linha = [{ item: a, larga: true, altura: 16 + ROTULO + n * LINHA + 8 + a.extra }];
    }
    const h = (linha[0] as Arrumada<T>).altura + VAO;
    if (usada > 0 && altura > 0 && usada + h > altura + VAO) {
      levas.push([]);
      usada = 0;
    }
    (levas.at(-1) as Arrumada<T>[]).push(...linha);
    usada += h;
    i += linha.length;
  }
  return levas;
}
