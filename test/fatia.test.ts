import { expect, test } from "vitest";
import {
  type Area,
  type Dia,
  type Estado,
  emAberto,
  lerEstado,
  type Meta,
  novoEstado,
  pecasDaArea,
} from "../src/dominio";
import { notificacaoDoDia } from "../src/encorajar";
import {
  andamento,
  anotarFatia,
  type Corte,
  contaRefeita,
  fatiasDoDia,
  folgas,
  type MetaFatiada,
  marcarFatia,
  nomeDoPedaco,
  paraQuebrar,
  passoDoDia,
  pedaco,
  pedeHoje,
  quebrar,
  semNumero,
  semPassos,
  sugerirCorte,
  trechos,
} from "../src/fatia";

const ANO = 2027;
const meta = (texto: string, periodo = "trimestre-1", area: Area | null = "financeiro"): Meta => ({
  id: "m",
  area,
  periodo,
  texto,
  feita: false,
  meses: [],
  desde: 1,
});
const com = (m: Meta, corte: Corte, vezes = 5, hoje = "2027-01-04"): Estado => ({
  ...novoEstado(ANO, { titulo: "Abrir a oficina", motivo: "", alvo: 1, unidade: "oficina" }),
  metas: [quebrar(m, corte, vezes, hoje, ANO)],
});
const so = (e: Estado) => e.metas[0] as MetaFatiada;
const marcar = (e: Estado, ...dias: Dia[]) => dias.reduce((x, d) => marcarFatia(x, "m", d), e);
const pedem = (e: Estado, dias: number[]) =>
  dias.filter((n) => pedeHoje(so(e), `2027-01-${String(n).padStart(2, "0")}`, ANO));

const quantia: Corte = { tipo: "valor", total: 1300, unidade: "R$", inicial: 0 };
const passos: Corte = { tipo: "passos", passos: ["Medir", "Comprar", "Montar"] };

test("quem cumpre o combinado vê o mesmo valor todo dia e chega ao total no fim do período", () => {
  let e = com(meta("Juntar 1300 reais"), quantia);
  const valores = new Set<number>();
  for (let t = Date.parse("2027-01-04"); t <= Date.parse("2027-03-31"); t += 86_400_000) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (!pedeHoje(so(e), d, ANO)) continue;
    valores.add(pedaco(so(e), d, ANO));
    e = marcarFatia(e, "m", d);
  }
  expect(Math.max(...valores) - Math.min(...valores)).toBeLessThanOrEqual(1 + Math.min(...valores) * 0.1);
  expect(so(e).feita).toBe(true);
});

test("um dia em branco refaz a conta, e o pedaço não muda depois de marcado", () => {
  // A última semana de fevereiro tem cinco dias combinados: 100 por dia.
  const e = com(meta("Juntar 500 reais", "mes-2"), { ...quantia, total: 500 }, 5, "2027-02-22");
  expect(pedaco(so(e), "2027-02-22", ANO)).toBe(100);
  expect(pedaco(so(marcar(e, "2027-02-22")), "2027-02-22", ANO)).toBe(100);
  expect(pedaco(so(marcar(e, "2027-02-22")), "2027-02-23", ANO)).toBe(100);
  // Na segunda em branco, sábado ainda cabe na semana: nada muda até faltar dia.
  expect(pedaco(so(e), "2027-02-23", ANO)).toBe(100);
  expect(pedaco(so(e), "2027-02-25", ANO)).toBe(125);
  expect(contaRefeita(e, "2027-02-25")).toContain("de R$ 100 para R$ 125");
  expect(contaRefeita(e, "2027-02-23")).toContain("nem mudou: segue em R$ 100");
  expect(contaRefeita(marcar(e, "2027-02-22"), "2027-02-23")).toBeNull();
});

test("a semana cumprida descansa, e o dia perdido vai para o próximo livre", () => {
  const e = com(meta("Inglês"), { tipo: "tempo", minutos: 20 }, 3);
  const semana = [4, 5, 6, 7, 8, 9, 10];
  expect(pedem(marcar(e, "2027-01-04", "2027-01-05", "2027-01-07"), semana)).toEqual([4, 5, 7]);
  expect(pedem(marcar(e, "2027-01-05", "2027-01-06", "2027-01-09"), semana)).toEqual([4, 5, 6, 7, 8, 9]);
  expect(pedeHoje(so(e), "2027-01-03", ANO)).toBe(false);
  expect(pedeHoje(so(e), "2027-04-01", ANO)).toBe(false);
});

test("na meta de tantos dias, o app calcula o ritmo e conta as folgas", () => {
  const e = com(meta("Treinar 20 dias", "mes-1", "saude"), { tipo: "dias", total: 20, inicial: 0 });
  expect(folgas(so(e), "2027-01-04", ANO)).toBe(8);
  expect(folgas(so(marcar(e, "2027-01-04")), "2027-01-05", ANO)).toBe(8);
  expect(folgas(so(e), "2027-01-05", ANO)).toBe(7);
  // Com 20 de 28 dias, são cinco por semana.
  expect(pedem(marcar(e, "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"), [9, 10])).toEqual([]);
  const quase = com(meta("Treinar 20 dias", "mes-1"), { tipo: "dias", total: 20, inicial: 19 });
  expect(so(marcar(quase, "2027-01-04")).feita).toBe(true);
  expect(so(marcar(quase, "2027-01-04", "2027-01-04")).feita).toBe(false);
});

test("feito um passo, o próximo aparece sozinho; no fim, a pessoa decide se a meta acabou", () => {
  let e = com(meta("Reformar a oficina"), passos, 7);
  expect(passoDoDia(so(e).fatia, "2027-01-04")).toBe("Medir");
  e = marcar(e, "2027-01-04");
  expect(passoDoDia(so(e).fatia, "2027-01-04")).toBe("Medir");
  expect(passoDoDia(so(e).fatia, "2027-01-05")).toBe("Comprar");
  e = marcar(e, "2027-01-05", "2027-01-06");
  expect(so(e).feita).toBe(false);
  expect(semPassos(so(e), "2027-01-06")).toBe(false);
  expect(semPassos(so(e), "2027-01-07")).toBe(true);
  expect(pedeHoje(so(e), "2027-01-07", ANO)).toBe(false);
});

test("marcar o pedaço dá o avanço do mês, soma na obra e, no misogi, marca o dia", () => {
  const e = marcar(com(meta("Juntar 1300 reais"), quantia), "2027-01-04");
  expect(so(e).meses).toEqual([1]);
  expect(pecasDaArea(e, "financeiro")).toBe(2);
  expect(so(marcar(e, "2027-01-04")).meses).toEqual([]);
  const misogi = com(meta("Abrir", "ano-1", "misogi"), passos, 7);
  expect(marcar(misogi, "2027-01-04").diasMisogi).toEqual(["2027-01-04"]);
  expect(marcar(misogi, "2027-01-04", "2027-01-04").diasMisogi).toEqual(["2027-01-04"]);
});

test("anotar outro valor vale no lugar do pedaço, e o que sobra se redistribui", () => {
  const e = anotarFatia(com(meta("Juntar 1300 reais"), quantia), "m", "2027-01-04", 650);
  expect(andamento(so(e), "2027-01-04", ANO).texto).toBe("R$ 650 de R$ 1.300");
  expect(pedaco(so(e), "2027-01-05", ANO)).toBeLessThan(pedaco(so(e), "2027-01-04", ANO));
});

test("do dia até a meta, cada trecho cabe no seguinte", () => {
  for (const [corte, vezes] of [
    [quantia, 5],
    [{ tipo: "tempo", minutos: 25 }, 4],
    [{ tipo: "dias", total: 60, inicial: 2 }, 7],
  ] as [Corte, number][]) {
    const e = marcar(com(meta("Meta"), corte, vezes), "2027-01-04", "2027-01-05");
    const t = trechos(so(e), "2027-01-06", ANO);
    expect(t.map((x) => x.nome)).toEqual(["Hoje", "Esta semana", "Janeiro", "O trimestre"]);
    expect(t.map((x) => x.de)).toEqual(t.map((x) => x.de).toSorted((a, b) => a - b));
    expect(t.every((x) => x.tem <= x.de)).toBe(true);
  }
  expect(trechos(so(com(meta("Meta", "mes-1"), quantia)), "2027-01-06", ANO).map((x) => x.nome)).toEqual([
    "Hoje",
    "Esta semana",
    "Janeiro",
  ]);
});

test.each([
  ["Guardar pelo menos 2.500 reais", { tipo: "valor", total: 2500, unidade: "R$", inicial: 0 }],
  ["Juntar R$ 12 mil para o carro", { tipo: "valor", total: 12000, unidade: "R$", inicial: 0 }],
  ["Economizar 8k", { tipo: "valor", total: 8000, unidade: "R$", inicial: 0 }],
  ["Correr 300 km", { tipo: "valor", total: 300, unidade: "km", inicial: 0 }],
  ["Nadar 40 dias", { tipo: "dias", total: 40, inicial: 0 }],
  ["Ler 12 livros", { tipo: "tempo", minutos: 20 }],
  ["Chegar ao nível B2 em 2027", { tipo: "tempo", minutos: 20 }],
  ["Arrumar a garagem", { tipo: "tempo", minutos: 20 }],
])("a meta “%s” já chega com a divisão sugerida", (texto, corte) => {
  expect(sugerirCorte(meta(texto), "2027-01-04", ANO).corte).toEqual(corte);
});

test("num dia, a meta se diz sem o número", () => {
  expect(semNumero("Nadar pelo menos 40 dias no trimestre")).toBe("Nadar");
  expect(semNumero("Guardar R$ 500")).toBe("Guardar");
  expect(semNumero("40 dias de natação")).toBe("40 dias de natação");
});

test("só as metas do período de hoje, abertas e inteiras, são oferecidas para quebrar", () => {
  const e = com(meta("Juntar 1300 reais"), quantia);
  const outras = [meta("Ler"), { ...meta("Feita"), feita: true }, meta("Abril", "mes-4"), meta("Passou", "mes-1")];
  const todas = { ...e, metas: [...e.metas, ...outras] };
  expect(paraQuebrar(todas, "2027-02-10").map((m) => m.texto)).toEqual(["Ler"]);
});

test("o lembrete fala do pedaço só no dia em que ele é pedido", () => {
  const e = com(meta("Guardar para a viagem em família"), quantia, 1);
  expect(emAberto(e, "2027-01-04").itens).toEqual([nomeDoPedaco(so(e), "2027-01-04", ANO)]);
  expect(notificacaoDoDia(e, "2027-01-04").corpo).toContain("(R$ 100)");
  expect(emAberto(marcar(e, "2027-01-04"), "2027-01-05").itens).toEqual([]);
  expect(fatiasDoDia({ ...e, metas: [{ ...so(e), feita: true }] }, "2027-01-04")).toEqual([]);
});

test("os dados gravados voltam iguais, e uma fatia estragada não leva a meta junto", () => {
  const e = marcar(com(meta("Juntar 1300 reais"), quantia), "2027-01-04");
  expect(lerEstado(JSON.parse(JSON.stringify(e)))).toEqual(e);
  const ruim = { ...e, metas: [{ ...so(e), fatia: { corte: { tipo: "valor", total: -1 }, vezes: 9 } }] };
  expect(lerEstado(ruim)?.metas[0]).toMatchObject({ texto: "Juntar 1300 reais", fatia: undefined });
});
