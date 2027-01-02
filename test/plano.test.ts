import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Planos } from "../servidor/index";
import {
  type Estado,
  emAberto,
  lerEstado,
  marcarPlano,
  minhasMetasDe,
  mudarMeta,
  novoEstado,
  pecasDaArea,
} from "../src/dominio";
import {
  aplicarPlano,
  doDiaNoPlano,
  fasesDe,
  feitosDoPlano,
  lerPlano,
  type Plano,
  PlanoInvalido,
  tirarPlano,
} from "../src/plano";
import { codigoDe, lerConexao, sincronizar } from "../src/sincronia";

vi.mock("../build/worker/arquivos.js", () => ({ default: {} }));

const plano: Plano = {
  titulo: "Estudo",
  area: "profissional",
  minimo: "25 minutos",
  fases: [],
  semanas: [
    { inicio: "2027-01-04", fim: "2027-01-10", itens: [{ id: "s1", rotulo: "Estudo", texto: "Ler o capítulo 1" }] },
    { inicio: "2027-01-11", fim: "2027-01-17", itens: [{ id: "s2", rotulo: "", texto: "Ler o capítulo 2" }] },
  ],
  metas: [{ id: "m1", periodo: "mes-1", rotulo: "", texto: "Resumo pronto" }],
  rotina: [{ dias: [1, 3], texto: "Exercícios" }],
  missoes: [],
  jogo: null,
};
const minha = { id: "x", area: null, periodo: "mes-1", texto: "Minha", feita: true, meses: [], desde: 1 };
const base = (): Estado => ({
  ...novoEstado(2027, { titulo: "Ler", motivo: "", alvo: 30, unidade: "livros" }),
  metas: [minha],
});
const CODIGO = "a".repeat(40);

test("um plano errado é recusado com o lugar do erro", () => {
  const com = (x: object) => () => lerPlano({ ...plano, ...x });
  expect(lerPlano(plano)).toEqual(plano);
  expect(com({ area: "lazer" })).toThrow(/plano\.area/);
  expect(com({ metas: [{ id: "s1", periodo: "mes-1", texto: "x" }] })).toThrow(/"s1" está repetido/);
  expect(com({ metas: [{ id: "m", periodo: "mes-13", texto: "x" }] })).toThrow(/plano\.metas\[0\]\.periodo/);
  expect(com({ semanas: [...plano.semanas].reverse() })).toThrow(/semanas\[1\]/);
  expect(com({ semanas: [] })).toThrow(PlanoInvalido);
});

test("trazer o plano duas vezes não duplica nem mexe nas metas da pessoa; tirar devolve o que havia", () => {
  const um = aplicarPlano(base(), { plano, feitos: ["m1", "s1"] });
  expect(um.metas).toHaveLength(2);
  expect(um.metas[0]).toEqual(minha);
  expect(um.metas[1]).toMatchObject({ area: "profissional", feita: true });
  expect(aplicarPlano(um, { plano, feitos: ["m1", "s1"] })).toBe(um);
  expect(tirarPlano(um)).toEqual(base());
  expect(lerEstado(JSON.parse(JSON.stringify(um)))).toEqual(um);
});

test("o plano de outro ano não entra, e um plano estragado não derruba os outros dados", () => {
  const e = { ...base(), ano: 2028 };
  expect(aplicarPlano(e, { plano, feitos: [] })).toBe(e);
  expect(lerEstado({ ...base(), plano: { titulo: 3 } })).toEqual(base());
  const { plano: _, ...antigo } = base();
  expect(lerEstado(antigo)).toEqual(base());
});

test("a rotina só vale dentro do plano, abre o dia e soma na área", () => {
  const textos = ["2027-01-01", "2027-01-04", "2027-01-05"].map((d) => doDiaNoPlano(plano, d)?.texto);
  expect(textos).toEqual([undefined, "Exercícios", undefined]);
  const e = aplicarPlano(base(), { plano, feitos: [] });
  expect(emAberto(e, "2027-01-04").itens).toEqual(["Exercícios"]);
  const feita = marcarPlano(e, "dia:2027-01-04");
  expect(emAberto(feita, "2027-01-04").itens).toEqual([]);
  expect(pecasDaArea(feita, "profissional")).toBe(1);
  // No último dia da semana, o que falta dela entra no lembrete.
  expect(emAberto(e, "2027-01-10").encerram).toEqual([{ tipo: "semana", quantas: 1 }]);
  expect(emAberto(marcarPlano(e, "s1"), "2027-01-10").encerram).toEqual([]);
});

// ---------- celular e Claude falando com o mesmo servidor ----------

function servidor() {
  const guardado = new Map<string, unknown>();
  const objeto = new Planos({
    storage: {
      get: async (k: string) => structuredClone(guardado.get(k)),
      put: async (k: string, v: unknown) => void guardado.set(k, structuredClone(v)),
      deleteAll: async () => guardado.clear(),
    },
  } as unknown as ConstructorParameters<typeof Planos>[0]);
  const claude = async (method: string, params: object = {}) => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
    return (await objeto.fetch(new Request("https://x/mcp", { method: "POST", body }))).json();
  };
  const usar = async (name: string, args: object = {}) => {
    const { content, isError } = (await claude("tools/call", { name, arguments: args })).result;
    return { texto: content[0].text as string, isError };
  };
  return { objeto, claude, usar };
}
let s: ReturnType<typeof servidor>;
let celular: Estado;
const ler = () => celular;
const mudar = (f: (e: Estado) => Estado) => {
  celular = f(celular);
};
beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  s = servidor();
  celular = base();
  vi.stubGlobal("fetch", (url: string, o: RequestInit) =>
    s.objeto.fetch(new Request(new URL(url, "https://x/plano/"), o)),
  );
});
afterEach(() => vi.unstubAllGlobals());
// O app chama ./plano/sincronizar; aqui o objeto recebe o caminho já sem o prefixo, como no Worker.
const ligar = async () => {
  await s.usar("guardar_plano", { plano });
  await sincronizar(ler, mudar, CODIGO);
};

test("os checks vão e voltam, e mudar o texto de um item mantém o check", async () => {
  await ligar();
  expect(celular.plano?.titulo).toBe("Estudo");
  mudar((e) => marcarPlano(e, "s1"));
  mudar((e) => mudarMeta(e, "plano:m1", { feita: true }));
  await sincronizar(ler, mudar);
  expect(JSON.parse((await s.usar("ver_plano")).texto).feitos).toEqual(["m1", "s1"]);

  await s.usar("marcar", { ids: ["s2", "dia:2027-01-04"], feito: true });
  await s.usar("marcar", { ids: ["m1"], feito: false });
  const novo = structuredClone(plano);
  (novo.semanas[0] as Plano["semanas"][0]).itens[0] = { id: "s1", rotulo: "Estudo", texto: "Ler os capítulos 1 e 2" };
  await s.usar("guardar_plano", { plano: novo });
  await sincronizar(ler, mudar);
  expect(celular.plano?.semanas[0]?.itens[0]?.texto).toBe("Ler os capítulos 1 e 2");
  expect(feitosDoPlano(celular)).toEqual(["dia:2027-01-04", "s1", "s2"]);
  expect(celular.metas[0]).toEqual(minha);
});

test("o que foi marcado sem internet ou durante a conversa não se perde", async () => {
  await ligar();
  const fetchBom = fetch;
  vi.stubGlobal("fetch", () => Promise.reject(new Error("sem rede")));
  mudar((e) => marcarPlano(e, "s1"));
  await expect(sincronizar(ler, mudar)).rejects.toThrow();
  vi.stubGlobal("fetch", async (u: string, o: RequestInit) => {
    const r = await fetchBom(u, o);
    mudar((e) => marcarPlano(e, "s2"));
    return r;
  });
  await sincronizar(ler, mudar);
  expect(feitosDoPlano(celular)).toEqual(["s1", "s2"]);
  vi.stubGlobal("fetch", fetchBom);
  await sincronizar(ler, mudar);
  expect(JSON.parse((await s.usar("ver_plano")).texto).feitos).toEqual(["s1", "s2"]);
});

test("um item retirado e devolvido recupera o check", async () => {
  await ligar();
  mudar((e) => marcarPlano(e, "s2"));
  await sincronizar(ler, mudar);
  await s.usar("guardar_plano", { plano: { ...plano, semanas: plano.semanas.slice(0, 1) } });
  await sincronizar(ler, mudar);
  await sincronizar(ler, mudar);
  expect(feitosDoPlano(celular)).toEqual([]);
  await s.usar("guardar_plano", { plano });
  await sincronizar(ler, mudar);
  expect(feitosDoPlano(celular)).toEqual(["s2"]);
});

test("restaurar uma cópia sem o plano não apaga os checks do servidor", async () => {
  await ligar();
  mudar((e) => marcarPlano(e, "s1"));
  await sincronizar(ler, mudar);
  celular = base();
  await sincronizar(ler, mudar);
  expect(feitosDoPlano(celular)).toEqual(["s1"]);
});

test("um endereço sem plano não liga nada", async () => {
  await expect(sincronizar(ler, mudar, CODIGO)).rejects.toThrow();
  expect(lerConexao()).toBeNull();
  expect(celular).toEqual(base());
});

test("o conector se apresenta, lista as ferramentas e explica os erros", async () => {
  const inicio = await s.claude("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: {} });
  expect(inicio.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "misogi" } });
  const { tools } = (await s.claude("tools/list")).result;
  expect(tools.map((t: { name: string }) => t.name)).toEqual(["ver_plano", "guardar_plano", "marcar"]);
  expect((await s.usar("marcar", { ids: ["s1"], feito: true })).isError).toBe(true);
  await s.usar("guardar_plano", { plano });
  expect(await s.usar("marcar", { ids: ["s1", "nada"], feito: true })).toMatchObject({ isError: true });
  expect(JSON.parse((await s.usar("ver_plano")).texto).feitos).toEqual([]);
  expect((await s.usar("guardar_plano", { plano: { ...plano, area: "x" } })).texto).toContain("plano.area");
  expect((await s.claude("resources/list")).error.code).toBe(-32601);
});

test("o endereço colado vale com espaço, quebra de linha ou maiúsculas, e cortado não vale", () => {
  const endereco = `https://misogi.exemplo.workers.dev/claude/${CODIGO}/mcp`;
  for (const t of [endereco, CODIGO, ` ${endereco.slice(0, 60)}\n${endereco.slice(60)}`, endereco.toUpperCase()])
    expect(codigoDe(t)).toBe(CODIGO);
  expect(codigoDe(endereco.slice(0, 70))).toBeNull();
});

test("cada semana aparece em um mês do plano, e só um, mesmo atravessando o calendário", () => {
  // Sem fases, vale o calendário. É assim que abre um plano guardado antes delas.
  const { fases: _, ...antigo } = plano;
  expect(fasesDe(lerPlano(antigo)).map((f) => [f.periodo, f.semanas])).toEqual([["mes-1", [0, 1]]]);
  const fase = (periodo: string, inicio: string, fim: string) => ({
    periodo,
    titulo: "x",
    nome: "",
    objetivo: "",
    chefao: "",
    inicio,
    fim,
  });
  const fases = [fase("mes-1", "2027-01-04", "2027-01-10"), fase("mes-2", "2027-01-11", "2027-02-28")];
  expect(fasesDe(lerPlano({ ...plano, fases })).map((f) => f.semanas)).toEqual([[0], [1]]);
  expect(() => lerPlano({ ...plano, fases: fases.slice(0, 1) })).toThrow(/semana de 2027-01-11/);
});

test("as metas do plano não se misturam com as da pessoa", () => {
  const e = aplicarPlano(base(), { plano, feitos: [] });
  expect(minhasMetasDe(e, { tipo: "mes", n: 1 })).toEqual([minha]);
});

test("a missão do dia é o check do dia, com a rotina depois, e mantém o que já foi marcado", () => {
  const links = [{ titulo: "Vídeo", url: "https://exemplo.com/v" }];
  const com = lerPlano({ ...plano, missoes: [{ dia: "2027-01-04", texto: "Ver o vídeo", links, pontos: 10 }] });
  expect(doDiaNoPlano(com, "2027-01-04")).toEqual({ texto: "Ver o vídeo", links, pontos: 10, depois: "Exercícios" });
  expect(doDiaNoPlano(com, "2027-01-06")).toEqual({ texto: "Exercícios", links: [], pontos: 0, depois: null });
  const e = aplicarPlano(base(), { plano: com, feitos: [] });
  expect(emAberto(e, "2027-01-04").itens).toEqual(["Ver o vídeo"]);
  const marcado = marcarPlano(aplicarPlano(base(), { plano, feitos: [] }), "dia:2027-01-04");
  expect(feitosDoPlano(aplicarPlano(marcado, { plano: com, feitos: feitosDoPlano(marcado) }))).toEqual([
    "dia:2027-01-04",
  ]);
  // Um plano guardado antes das missões continua abrindo.
  const { missoes: _, ...antigo } = plano;
  expect(lerPlano(antigo)).toEqual(plano);
});

test("uma missão fora do plano, repetida ou com link que não é https é recusada", () => {
  const com =
    (...missoes: object[]) =>
    () =>
      lerPlano({ ...plano, missoes });
  const m = { dia: "2027-01-04", texto: "x" };
  expect(com({ ...m, dia: "2027-02-01" })).toThrow(/missoes\[0\]\.dia/);
  expect(com(m, m)).toThrow(/já tem missão/);
  for (const url of ["javascript:alert(1)", "http://exemplo.com", "https://"])
    expect(com({ ...m, links: [{ titulo: "x", url }] })).toThrow(/https/);
});
