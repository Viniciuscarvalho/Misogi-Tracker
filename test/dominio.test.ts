import { describe, expect, it } from "vitest";
import {
  chavePeriodo,
  checarDoDia,
  checarMeta,
  corrente,
  correnteMisogi,
  diaDoAno,
  diasNoAno,
  type Estado,
  fracaoMisogi,
  type Habito,
  habitosDoDia,
  inicioSugerido,
  intervalo,
  lerCopia,
  lerEstado,
  limitesDo,
  marcar,
  marcarMisogi,
  mesesDo,
  metasDe,
  metasDoDia,
  metasDoMes,
  mudarAgenda,
  novoEstado,
  pecasDaArea,
  periodoDe,
  porArea,
  proximaDaArea,
  quantosPeriodos,
  resumo,
  seteDias,
  situacaoDaArea,
  situacaoDoDia,
  tirarDoDia,
  trocar,
} from "../src/dominio";
import { pecasNaObra } from "../src/obras";
import { lerNumero } from "../src/textos";

const TODOS = [0, 1, 2, 3, 4, 5, 6];
const habito = (desde: string, dias = TODOS): Habito => ({
  nome: "ler",
  area: null,
  meta: "45 min",
  minimo: "2 páginas",
  agendas: [{ desde, dias }],
});
const base = (): Estado => ({
  ...novoEstado(2027, { titulo: "Ler 30 livros", motivo: "", alvo: 30, unidade: "livros" }),
  habitos: [habito("2027-01-01"), null, null, null],
});
const marcarVarios = (e: Estado, dias: string[], marca: "completo" | "minimo" = "completo", i = 0) =>
  dias.reduce((acc, d) => marcar(acc, d, i, marca), e);

describe("calendário", () => {
  it("conta os dias de 2027 e de um ano bissexto", () => {
    expect(diaDoAno("2027-01-01")).toBe(1);
    expect(diasNoAno(2027)).toBe(365);
    expect(diasNoAno(2028)).toBe(366);
  });
  it("sempre deixa corrigir ontem, e no início do ano não mostra dezembro", () => {
    expect(seteDias("2027-01-10")).toEqual(intervalo("2027-01-04", "2027-01-10"));
    expect(seteDias("2027-01-02")[0]).toBe("2027-01-01");
    expect(seteDias("2027-01-02")).toHaveLength(7);
  });
});

describe("períodos", () => {
  it("cobre o ano sem sobrar nem faltar dia em cada visão", () => {
    for (const tipo of ["mes", "trimestre", "semestre", "ano"] as const) {
      const dias = Array.from({ length: quantosPeriodos(tipo) }, (_, i) =>
        intervalo(...limitesDo({ tipo, n: i + 1 }, 2027)),
      ).flat();
      expect(dias).toEqual(intervalo("2027-01-01", "2027-12-31"));
    }
  });
  it("acha o período de um dia", () => {
    expect(chavePeriodo(periodoDe("trimestre", "2027-07-01"))).toBe("trimestre-3");
    expect(chavePeriodo(periodoDe("semestre", "2027-06-30"))).toBe("semestre-1");
    expect(mesesDo({ tipo: "trimestre", n: 4 })).toEqual([10, 11, 12]);
  });
});

describe("hábitos por trimestre", () => {
  it("soma o hábito novo aos antigos só quando o trimestre começa", () => {
    const e = { ...base(), habitos: [habito("2027-01-01"), habito("2027-04-01"), null, null] };
    expect(habitosDoDia(e, "2027-03-31")).toEqual([0]);
    expect(habitosDoDia(e, "2027-04-01")).toEqual([0, 1]);
  });
  it("não cobra dias antes de a pessoa começar", () => {
    expect(inicioSugerido(0, 2027, "2027-01-20")).toBe("2027-01-20");
    expect(inicioSugerido(1, 2027, "2027-01-20")).toBe("2027-04-01");
  });
  it("não cobra dias fora do ano", () => {
    expect(habitosDoDia(base(), "2028-01-01")).toEqual([]);
  });
});

describe("corrente", () => {
  it("o mínimo viável mantém a corrente", () => {
    let e = marcarVarios(base(), ["2027-01-01", "2027-01-03"]);
    e = marcar(e, "2027-01-02", 0, "minimo");
    expect(corrente(e, 0, "2027-01-03")).toBe(3);
  });
  it("hoje em aberto não quebra; ontem vazio quebra", () => {
    const e = marcarVarios(base(), ["2027-01-01", "2027-01-02"]);
    expect(corrente(e, 0, "2027-01-03")).toBe(2);
    expect(corrente(e, 0, "2027-01-04")).toBe(0);
  });
  it("dia de descanso não conta nem quebra", () => {
    const e = marcarVarios({ ...base(), habitos: [habito("2027-01-01", [1, 3, 5]), null, null, null] }, [
      "2027-01-01",
      "2027-01-04",
    ]);
    expect(corrente(e, 0, "2027-01-05")).toBe(2);
  });
  it("marcar de novo desfaz e não deixa sobra", () => {
    const e = marcar(marcar(base(), "2027-01-01", 0, "completo"), "2027-01-01", 0, "completo");
    expect(e.marcas).toEqual({});
  });
  it("trocar de completo para mínimo substitui", () => {
    const e = marcar(marcar(base(), "2027-01-01", 0, "completo"), "2027-01-01", 0, "minimo");
    expect(e.marcas["2027-01-01"]).toEqual({ 0: "minimo" });
  });
});

describe("mudança de agenda", () => {
  const tresPorSemana = { ...base(), habitos: [habito("2027-01-01", [1, 3, 5]), null, null, null] };
  const marcado = marcarVarios(
    tresPorSemana,
    intervalo("2027-01-01", "2027-03-01").filter((d) => habitosDoDia(tresPorSemana, d).length),
  );
  const agendas = (e: Estado) => (e.habitos[0] as Habito).agendas;
  it("não transforma descanso antigo em falta", () => {
    const novas = mudarAgenda(agendas(marcado), { desde: "2027-01-01", dias: TODOS }, "2027-03-02");
    const e = {
      ...marcado,
      habitos: trocar(marcado.habitos, 0, { ...(marcado.habitos[0] as Habito), agendas: novas }),
    };
    expect(corrente(e, 0, "2027-03-02")).toBe(corrente(marcado, 0, "2027-03-02"));
    expect(resumo(e, { tipo: "ano", n: 1 }, "2027-03-02").constancia).toBe(100);
    expect(habitosDoDia(e, "2027-03-02")).toEqual([0]);
  });
  it("mudar duas vezes no mesmo dia deixa só a última", () => {
    const uma = mudarAgenda(agendas(marcado), { desde: "2027-01-01", dias: TODOS }, "2027-03-02");
    expect(mudarAgenda(uma, { desde: "2027-01-01", dias: [0] }, "2027-03-02")).toEqual([
      { desde: "2027-01-01", dias: [1, 3, 5] },
      { desde: "2027-03-02", dias: [0] },
    ]);
  });
  it("antes de começar, troca a agenda inteira", () => {
    expect(mudarAgenda([{ desde: "2027-04-01", dias: [1] }], { desde: "2027-04-05", dias: [2] }, "2027-03-02")).toEqual(
      [{ desde: "2027-04-05", dias: [2] }],
    );
  });
});

describe("números digitados", () => {
  it("entende vírgula, ponto e milhar", () => {
    expect(["1,5", "1.5", "1.000", "1.234,5", "30"].map(lerNumero)).toEqual([1.5, 1.5, 1000, 1234.5, 30]);
    expect(["", "0", "-1", "abc"].map(lerNumero)).toEqual([null, null, null, null]);
  });
});

describe("resumo e situação do dia", () => {
  it("separa completo, mínimo, parcial, vazio e livre", () => {
    let e: Estado = { ...base(), habitos: [habito("2027-01-01"), habito("2027-01-02"), null, null] };
    expect(situacaoDoDia(e, "2027-01-02")).toBe("vazio");
    e = marcar(e, "2027-01-02", 0, "completo");
    expect(situacaoDoDia(e, "2027-01-02")).toBe("parcial");
    e = marcar(e, "2027-01-02", 1, "minimo");
    expect(situacaoDoDia(e, "2027-01-02")).toBe("minimo");
    e = marcar(e, "2027-01-02", 1, "completo");
    expect(situacaoDoDia(e, "2027-01-02")).toBe("completo");
    expect(situacaoDoDia({ ...e, habitos: [null, null, null, null] }, "2027-01-02")).toBe("livre");
  });
  it("calcula a constância só até hoje, sem punir o dia em aberto", () => {
    let e = marcarVarios(base(), ["2027-01-01"]);
    e = marcar(e, "2027-01-02", 0, "minimo");
    const r = resumo(e, { tipo: "mes", n: 1 }, "2027-01-05");
    expect(r).toMatchObject({ combinados: 4, completos: 1, minimos: 1, constancia: 50 });
  });
  it("não inventa porcentagem para período futuro", () => {
    expect(resumo(base(), { tipo: "mes", n: 5 }, "2027-01-05").constancia).toBeNull();
  });
  it("soma o avanço do misogi no período certo e limita a fração a 1", () => {
    const e = {
      ...base(),
      registros: [
        { id: "a", dia: "2027-01-10", valor: 0.1 },
        { id: "b", dia: "2027-01-20", valor: 0.2 },
        { id: "c", dia: "2027-04-01", valor: 40 },
      ],
    };
    expect(resumo(e, { tipo: "trimestre", n: 1 }, "2027-12-31").avanco).toBe(0.3);
    expect(fracaoMisogi(e)).toBe(1);
  });
});

describe("leitura dos dados", () => {
  it("aceita o que o próprio app grava", () => {
    const e = marcar(
      { ...base(), aventuras: trocar(base().aventuras, 0, { titulo: "trilha", nota: "", feitaEm: null }) },
      "2027-01-01",
      0,
      "minimo",
    );
    expect(lerCopia(JSON.stringify(e))).toEqual(e);
  });
  it("recusa dados quebrados", () => {
    expect(lerCopia("oi")).toBeNull();
    expect(lerEstado({ ...base(), versao: 2 })).toBeNull();
    expect(lerEstado({ ...base(), habitos: [null] })).toBeNull();
    expect(lerEstado({ ...base(), marcas: { "2027-02-30": { 0: "completo" } } })).toBeNull();
    expect(lerEstado({ ...base(), misogi: { ...base().misogi, alvo: 0 } })).toBeNull();
  });
});

describe("check diário do misogi", () => {
  const marcarDias = (...dias: string[]) => dias.reduce(marcarMisogi, base());
  it("marca, desfaz e não mexe nos hábitos", () => {
    const e = marcarDias("2027-01-02", "2027-01-01");
    expect(e.diasMisogi).toEqual(["2027-01-01", "2027-01-02"]);
    expect(e.marcas).toEqual({});
    expect(marcarMisogi(e, "2027-01-01").diasMisogi).toEqual(["2027-01-02"]);
  });
  it("conta dias seguidos, e hoje em aberto não quebra", () => {
    const e = marcarDias("2027-01-01", "2027-01-03", "2027-01-04");
    expect(correnteMisogi(e, "2027-01-04")).toBe(2);
    expect(correnteMisogi(e, "2027-01-05")).toBe(2);
    expect(correnteMisogi(e, "2027-01-06")).toBe(0);
  });
  it("abre os dados gravados antes do check, sem perder nada", () => {
    const { diasMisogi: _, ...antigo } = marcar(base(), "2027-01-01", 0, "completo");
    expect(lerEstado(JSON.parse(JSON.stringify(antigo)))).toEqual({ ...antigo, diasMisogi: [] });
  });
  it("recusa um dia que não existe", () => {
    expect(lerEstado({ ...base(), diasMisogi: ["2027-02-30"] })).toBeNull();
  });
});

describe("metas por área", () => {
  const meta = (id: string, periodo: string, area: "misogi" | "saude" | null = null) => ({
    id,
    periodo,
    area,
    texto: id,
    feita: false,
    meses: [],
    desde: 1,
  });
  const e = {
    ...base(),
    metas: [meta("a", "mes-4", "saude"), meta("b", "trimestre-2", "misogi"), meta("c", "mes-1"), meta("d", "ano-1")],
  };
  const ids = (tipo: "mes" | "trimestre" | "semestre" | "ano", n: number) => metasDe(e, { tipo, n }).map((m) => m.id);
  it("cada meta aparece só no período para o qual foi escrita", () => {
    expect(ids("mes", 4)).toEqual(["a"]);
    expect(ids("trimestre", 2)).toEqual(["b"]);
    expect(ids("trimestre", 1)).toEqual([]);
    expect(ids("ano", 1)).toEqual(["d"]);
  });
  it("dá um check por mês à meta maior, sem concluir a meta, e repetir desfaz", () => {
    const d = (x: Estado) => x.metas.find((m) => m.id === "d");
    const duas = checarMeta(checarMeta(e, "d", 3), "d", 1);
    expect(d(duas)).toMatchObject({ meses: [1, 3], feita: false });
    expect(d(checarMeta(duas, "d", 3))?.meses).toEqual([1]);
    expect(checarMeta(e, "a", 4).metas[0]).toMatchObject({ feita: true, meses: [] });
  });
  it("não cobra a meta maior antes de existir nem depois de concluída", () => {
    const so = (m: object) => ({ ...base(), metas: [{ ...meta("d", "ano-1"), ...m }] });
    expect(metasDoMes(so({ desde: 5 }), 4)).toHaveLength(0);
    expect(metasDoMes(so({ desde: 5 }), 5)).toHaveLength(1);
    expect(metasDoMes(so({ feita: true, meses: [2] }), 2)).toHaveLength(1);
    expect(metasDoMes(so({ feita: true, meses: [2] }), 3)).toHaveLength(0);
  });
  it("resume o mês da área: livre, vazio, em parte e completo", () => {
    const duas = { ...base(), metas: [meta("a", "mes-4", "saude"), meta("b", "ano-1", "saude")] };
    expect(situacaoDaArea(duas, "misogi", 4)).toBe("livre");
    expect(situacaoDaArea(duas, "saude", 4)).toBe("vazio");
    const uma = checarMeta(duas, "b", 4);
    expect(situacaoDaArea(uma, "saude", 4)).toBe("parcial");
    expect(situacaoDaArea(checarMeta(uma, "a", 4), "saude", 4)).toBe("completo");
  });
  it("põe o misogi primeiro e o que não tem área por último", () => {
    expect(porArea(e.metas).map((g) => g.area)).toEqual(["misogi", "saude", null]);
  });
  it("abre metas antigas sem área e recusa área desconhecida", () => {
    const antiga = { id: "x", periodo: "mes-1", texto: "Minha meta", feita: true };
    expect(lerEstado({ ...base(), metas: [antiga] })?.metas).toEqual([{ ...antiga, area: null, meses: [], desde: 1 }]);
    expect(lerEstado({ ...base(), metas: [{ ...antiga, area: "outra" }] })).toBeNull();
  });
});

it("meta do dia vale só para ele; a repetida segue até ser parada, sem perder o que foi feito", () => {
  const e0 = novoEstado(2027, { titulo: "x", motivo: "", alvo: 1, unidade: "x" });
  const comum = { area: null, desde: "2027-01-05", feitas: [] };
  let e: Estado = {
    ...e0,
    doDia: [
      { ...comum, id: "so", texto: "Só hoje", ate: "2027-01-05" },
      { ...comum, id: "todo", texto: "Todo dia", ate: null },
    ],
  };
  const ids = (d: string) => metasDoDia(e, d).map((m) => m.id);
  expect([ids("2027-01-04"), ids("2027-01-05"), ids("2027-02-01")]).toEqual([[], ["so", "todo"], ["todo"]]);
  e = checarDoDia(checarDoDia(e, "todo", "2027-01-05"), "todo", "2027-01-07");
  e = tirarDoDia(e, "todo", "2027-01-07");
  expect([ids("2027-01-06"), ids("2027-01-07")]).toEqual([["todo"], []]);
  expect(e.doDia[1]?.feitas).toEqual(["2027-01-05"]);
  e = tirarDoDia(e, "so", "2027-01-05");
  expect(e.doDia).toHaveLength(1);
  expect(lerEstado(JSON.parse(JSON.stringify(e)))).toEqual(e);
});
it("dados gravados antes das metas do dia continuam abrindo", () => {
  const { doDia: _, ...antigo } = novoEstado(2027, { titulo: "x", motivo: "", alvo: 1, unidade: "x" });
  expect(lerEstado(antigo)?.doDia).toEqual([]);
});

it("cada marca vale uma peça na obra da área, e o misogi conta o dia uma vez só", () => {
  const m = (id: string, area: "misogi" | "saude", periodo: string, x = {}) => ({
    ...{ id, area, periodo, texto: id, feita: false, meses: [], desde: 1 },
    ...x,
  });
  const d = (id: string, area: "misogi" | "saude", feitas: string[]) => ({
    ...{ id, area, texto: id, desde: "2027-01-01", ate: null, feitas },
  });
  const e: Estado = {
    ...novoEstado(2027, { titulo: "x", motivo: "", alvo: 1, unidade: "x" }),
    diasMisogi: ["2027-01-01"],
    metas: [m("ano", "saude", "ano-1", { meses: [1, 2] }), m("mês", "saude", "mes-3", { feita: true })],
    doDia: [d("ler", "misogi", ["2027-01-01"]), d("andar", "saude", ["2027-03-01"])],
  };
  expect([pecasDaArea(e, "misogi"), pecasDaArea(e, "saude"), pecasDaArea(e, "pessoal")]).toEqual([1, 4, 0]);
  // Primeiro o dia, depois a meta maior ainda sem avanço no mês.
  expect(proximaDaArea(e, "saude", "2027-03-02")).toMatchObject({ texto: "andar", onde: "dia" });
  expect(proximaDaArea(e, "saude", "2027-03-01")).toMatchObject({ texto: "ano", onde: "ano" });
  expect(proximaDaArea(checarMeta(e, "ano", 3), "saude", "2027-03-01")).toBeNull();
});
it("a obra fica inteira ao fechar 12 peças e recomeça na marca seguinte", () => {
  expect([0, 1, 12, 13, 24].map(pecasNaObra)).toEqual([0, 1, 12, 1, 12]);
});

it("o hábito de uma área conta na obra dela; o do misogi marca o dia, até no mínimo", () => {
  const com = (area: "misogi" | "pessoal"): Estado => ({
    ...base(),
    habitos: [{ ...habito("2027-01-01"), area }, null, null, null],
  });
  const pessoal = marcar(com("pessoal"), "2027-01-02", 0, "completo");
  expect([pecasDaArea(pessoal, "pessoal"), pessoal.diasMisogi.length]).toEqual([1, 0]);
  expect(proximaDaArea(pessoal, "pessoal", "2027-01-02")).toBeNull();
  expect(proximaDaArea(pessoal, "pessoal", "2027-01-03")).toMatchObject({ texto: "ler", onde: null });
  const misogi = marcar(com("misogi"), "2027-01-02", 0, "minimo");
  expect([pecasDaArea(misogi, "misogi"), misogi.diasMisogi]).toEqual([1, ["2027-01-02"]]);
  // Trocar de mínimo para completo não desmarca o dia; desfazer também não.
  expect(marcar(misogi, "2027-01-02", 0, "completo").diasMisogi).toEqual(["2027-01-02"]);
  expect(marcar(misogi, "2027-01-02", 0, "minimo").diasMisogi).toEqual(["2027-01-02"]);
});
it("um hábito gravado antes das áreas abre sem perder nada e fica por escolher", () => {
  const { area: _, ...antigo } = habito("2027-01-01");
  const e = { ...base(), habitos: [antigo, null, null, null], marcas: { "2027-01-01": { 0: "completo" } } };
  expect(lerEstado(e)).toMatchObject({ habitos: [{ ...antigo, area: null }, null, null, null], marcas: e.marcas });
});
