import { expect, test } from "vitest";
import { linhasDe, pendurar } from "../src/varal";

const curta = { texto: "Regar", larga: false, extra: 0 };
const longa = { texto: "palavra ".repeat(15).trim(), larga: false, extra: 0 };
const habito = { texto: "Ler", larga: true, extra: 52 };
const largura = 300;

test("quebra por palavra e parte a palavra que não cabe", () => {
  const regua = (t: string) => t.length;
  expect(linhasDe("um dois tres", 7, regua)).toBe(2);
  expect(linhasDe("abcdefghij", 4, regua)).toBe(3);
});

test("duas curtas dividem a linha; a sobra, a longa e o hábito ocupam a linha toda", () => {
  const [leva] = pendurar([curta, curta, curta, longa, habito], largura, 0);
  expect(leva?.map((a) => a.larga)).toEqual([false, false, true, true, true]);
  expect(leva?.[0]?.altura).toBe(leva?.[1]?.altura);
});

test("o número, a nota e o lugar guardado entram na altura, na placa estreita e na larga", () => {
  const base = { ...curta, linhas: 2 };
  const pedaco = { ...base, reserva: 2, junto: 30 };
  const altura = (item: typeof base) => pendurar([item, item], largura, 0)[0]?.[0]?.altura ?? 0;
  expect(altura(pedaco) - altura(base)).toBe(48);
  expect(altura({ ...pedaco, larga: true }) - altura({ ...base, larga: true })).toBe(48);
});

test("o que não cabe na altura passa para a próxima leva, sem perder nem repetir nada", () => {
  const itens = Array.from({ length: 9 }, (_, i) => ({ ...(i % 3 ? curta : longa), id: i }));
  const levas = pendurar(itens, largura, 200);
  expect(levas.length).toBeGreaterThan(1);
  expect(levas.flat().map((a) => a.item.id)).toEqual(itens.map((i) => i.id));
  expect(levas.every((l) => l.length > 0)).toBe(true);
});

test("uma placa maior que o espaço ainda aparece", () => {
  expect(pendurar([longa, habito], largura, 10).map((l) => l.length)).toEqual([1, 1]);
});
