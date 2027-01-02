import { expect, test } from "vitest";
import { falaDaSemana } from "../src/cena";
import { lerEstado, marcarPlano, novoEstado, somarDias } from "../src/dominio";
import { avisoDoPlano, avisosDoPlano } from "../src/encorajar";
import { paraCompensar, placarDaSemana, sequencia } from "../src/jogo";
import { aplicarPlano, lerPlano } from "../src/plano";

// Duas semanas: a primeira fecha a fase 1, a segunda abre a fase 2.
const DIA1 = "2027-01-25";
const dia = (n: number) => somarDias(DIA1, n - 1);
const fase = (n: number, inicio: string, fim: string) => ({ periodo: `mes-${n}`, titulo: "x", inicio, fim });
const plano = lerPlano({
  titulo: "Estudo",
  area: "profissional",
  fases: [fase(1, dia(1), dia(7)), fase(2, dia(8), dia(14))],
  semanas: [
    { inicio: dia(1), fim: dia(7), itens: [] },
    { inicio: dia(8), fim: dia(14), itens: [] },
  ],
  missoes: [10, 10, 10, 20, 20, 40, 30, 10, 10, 10, 20, 20, 40, 30].map((pontos, i) => ({
    dia: dia(i + 1),
    texto: "x",
    pontos,
  })),
  jogo: { passa: 100, vidas: 2 },
});
const base = () => novoEstado(2027, { titulo: "x", motivo: "", alvo: 1, unidade: "x" });
const com = (...feitos: number[]) => {
  const e = aplicarPlano(base(), { plano, feitos: [] });
  const p = feitos.reduce((x, n) => marcarPlano(x, `dia:${dia(n)}`), e).plano;
  if (!p) throw new Error("sem plano");
  return p;
};

test("a semana passa com 100 dos 140 pontos, e não com 90", () => {
  expect(placarDaSemana(com(4, 5, 6, 1), 0)).toMatchObject({ pontos: 90, total: 140, passou: false });
  expect(placarDaSemana(com(4, 5, 6, 1, 2), 0)).toMatchObject({ pontos: 100, passou: true });
  expect(placarDaSemana(com(4, 5, 6, 1, 2), 1)).toMatchObject({ pontos: 0, passou: false });
});

test("cada vida salva um dia perdido; a terceira falta quebra a sequência", () => {
  expect(sequencia(com(1, 2), dia(2))).toMatchObject({ seguidos: 2, vidas: 2 });
  // Hoje ainda em aberto não custa nada.
  expect(sequencia(com(1, 2), dia(3))).toMatchObject({ seguidos: 2, vidas: 2 });
  expect(sequencia(com(1, 2), dia(4))).toMatchObject({ seguidos: 2, vidas: 1 });
  expect(sequencia(com(1, 2, 5), dia(5))).toMatchObject({ seguidos: 3, vidas: 0 });
  expect(sequencia(com(1, 2), dia(6))).toMatchObject({ seguidos: 0, vidas: 0 });
  // Marcar depois um dia esquecido devolve a vida.
  expect(sequencia(com(1, 2, 3), dia(4))).toMatchObject({ seguidos: 3, vidas: 2 });
});

test("sem sequência nenhuma vida é gasta, e a fase nova traz as vidas de volta", () => {
  expect(sequencia(com(), dia(6))).toMatchObject({ seguidos: 0, vidas: 2 });
  expect(sequencia(com(1, 4, 5, 6, 7), dia(8))).toMatchObject({ seguidos: 5, vidas: 2 });
});

test("o chefão precisa ser uma meta do plano, e dados de antes do jogo continuam abrindo", () => {
  const fases = [{ ...fase(1, dia(1), dia(14)), chefao: "nada" }];
  expect(() => lerPlano({ ...plano, fases })).toThrow(/fases\[0\]\.chefao/);
  const { premios: _, ...antigo } = base();
  expect(lerEstado(antigo)?.premios).toEqual({});
});

test("uma missão perdida fica à mão por sete dias, e cumpri-la depois devolve pontos, vida e sequência", () => {
  const antes = com(1, 2, 4);
  expect(paraCompensar(antes, dia(5)).map((m) => m.dia)).toEqual([dia(3)]);
  expect([placarDaSemana(antes, 0).pontos, sequencia(antes, dia(4))]).toMatchObject([
    40,
    { seguidos: 3, vidas: 1, salvos: [dia(3)] },
  ]);
  const depois = com(1, 2, 3, 4);
  expect(paraCompensar(depois, dia(5))).toEqual([]);
  expect([placarDaSemana(depois, 0).pontos, sequencia(depois, dia(4))]).toMatchObject([
    50,
    { seguidos: 4, vidas: 2, salvos: [] },
  ]);
  expect(paraCompensar(com(1, 2), dia(11)).map((m) => m.dia)).toEqual([dia(8), dia(9), dia(10)]);
});

test("o aviso do estudo conta o andamento sem cobrar, cabe na notificação e só existe nos dias do plano", () => {
  const e = (...feitos: number[]) => ({ ...base(), plano: com(...feitos) });
  const corpo = (n: number, ...feitos: number[]) => avisoDoPlano(e(...feitos), dia(n), dia(n))?.corpo;
  expect(corpo(1)).toBe("x. Vale 10 pontos.");
  expect(corpo(3, 1, 2)).toContain("2 dias seguidos");
  expect(corpo(7, 4, 5, 6)).toContain("você passa de semana");
  expect(corpo(7, 1, 2, 4, 5, 6)).toContain("A semana já passou");
  // No fim de semana, lembra da missão que ainda dá para compensar.
  expect(corpo(6, 1, 2, 3, 4)).toContain("a missão de sexta ainda vale");
  // O andamento de depois de amanhã ainda vai mudar, então o aviso não o promete.
  expect(avisoDoPlano(e(1, 2), dia(5), dia(2))?.corpo).toBe("x.");
  const avisos = avisosDoPlano(e(), "2027-01-02");
  expect([Object.keys(avisos).length, Object.keys(avisos)[0]]).toEqual([14, dia(1)]);
  for (const a of Object.values(avisos)) expect(a.corpo).not.toMatch(/falhou|perdeu|esqueceu|atrasad|deveria/i);
});

test("a turma reage ao momento da semana e nunca cobra", () => {
  const fala = (n: number, ...feitos: number[]) => falaDaSemana(com(...feitos), 0, dia(n));
  expect(fala(0)).toContain("começa segunda");
  expect(fala(4)).toContain("vale 20 pontos");
  expect(fala(4, 4)).toContain("feito");
  expect(fala(4, 1, 2)).toContain("Uma vida segurou");
  expect(fala(6, 2, 3, 4, 5, 6)).toContain("Passamos de semana");
  expect(fala(7)).toContain("chefão");
  expect(fala(7, 1, 2, 3, 4, 5, 6, 7)).toContain("topo");
  expect(fala(9, 2, 4, 5, 6, 7)).toBe("Esta semana é nossa.");
  for (let n = 0; n < 12; n++) expect(fala(n)).not.toMatch(/falhou|perdeu|esqueceu|atrasad|deveria/i);
});
