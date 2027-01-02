// @vitest-environment happy-dom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../src/app";
import { armazemLocal } from "../src/armazem";
import type { Estado } from "../src/dominio";
import { aplicarPlano } from "../src/plano";

const estado: Estado = {
  versao: 1,
  ano: new Date().getFullYear(),
  misogi: { titulo: "Ler 30 livros", motivo: "", alvo: 30, unidade: "livros", concluidoEm: null },
  registros: [],
  diasMisogi: [],
  habitos: [null, null, null, null],
  marcas: {},
  aventuras: [null, null, null, null, null, null],
  metas: [],
  doDia: [],
  plano: null,
  premios: {},
};

let raiz: HTMLElement;
const guardadas = () => JSON.parse(localStorage.getItem("misogi.v1") ?? "{}").metas as Estado["metas"];
const campo = () => raiz.querySelector<HTMLInputElement>('[aria-label="Nova meta"]') as HTMLInputElement;
const tocar = (nome: string) =>
  act(() => {
    [...raiz.querySelectorAll("button")].find((b) => b.textContent === nome)?.click();
  });
const sair = () =>
  act(() => {
    campo().focus();
    campo().blur();
  });
const avisar = (alvo: EventTarget, tipo: string) =>
  act(() => {
    alvo.dispatchEvent(new Event(tipo, { bubbles: tipo === "submit", cancelable: true }));
  });
const escrever = (texto: string) =>
  act(() => {
    campo().value = texto;
    campo().dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(async () => {
  localStorage.setItem("misogi.v1", JSON.stringify(estado));
  raiz = document.body.appendChild(document.createElement("div"));
  act(() => render(<App armazem={armazemLocal(localStorage)} />, raiz));
  await vi.waitFor(() => expect(raiz.querySelector(".abas")).not.toBeNull());
  await tocar("Metas");
});
afterEach(() => {
  act(() => render(null, raiz));
  raiz.remove();
  localStorage.clear();
});

test.each([
  ["Mês", "mes-"],
  ["Trimestre", "trimestre-"],
  ["Semestre", "semestre-"],
  ["Ano", "ano-1"],
])("%s: fechar o teclado guarda a meta", async (nome, chave) => {
  await tocar(nome);
  await escrever("Visitar minha avó");
  await sair();
  expect(guardadas()).toMatchObject([{ texto: "Visitar minha avó", feita: false }]);
  expect(guardadas()[0]?.periodo.startsWith(chave)).toBe(true);
  expect(raiz.querySelector(".lista")?.textContent).toContain("Visitar minha avó");
  expect(campo().value).toBe("");
});

test("trocar de aba com o teclado aberto guarda a meta uma vez só", async () => {
  await escrever("Aprender a nadar");
  await tocar("Hoje");
  await tocar("Metas");
  expect(guardadas().map((m) => m.texto)).toEqual(["Aprender a nadar"]);
  expect(raiz.querySelector(".lista")?.textContent).toContain("Aprender a nadar");
});

test("trocar de período guarda a meta no período em que foi escrita", async () => {
  await escrever("Aprender a nadar");
  await tocar("Ano");
  expect(guardadas()).toMatchObject([{ texto: "Aprender a nadar", periodo: expect.stringMatching(/^mes-/) }]);
  expect(campo().value).toBe("");
});

test("fechar o app no meio guarda a meta", async () => {
  await escrever("Aprender a nadar");
  await avisar(window, "pagehide");
  expect(guardadas().map((m) => m.texto)).toEqual(["Aprender a nadar"]);
});

test("o botão não guarda a meta em dobro, nem uma meta vazia", async () => {
  await escrever("Aprender a nadar");
  await sair();
  await avisar(campo().form as HTMLFormElement, "submit");
  await escrever("   ");
  await sair();
  expect(guardadas()).toHaveLength(1);
});

test("a meta guarda a área escolhida, e ir do texto para a área não a guarda antes da hora", async () => {
  await escrever("Guardar dinheiro");
  await act(() => {
    campo().focus();
    [...raiz.querySelectorAll<HTMLButtonElement>(".areas button")].at(-1)?.focus();
  });
  expect(guardadas()).toEqual([]);
  await tocar("Financeiro");
  await avisar(campo().form as HTMLFormElement, "submit");
  expect(guardadas()).toMatchObject([{ texto: "Guardar dinheiro", area: "financeiro" }]);
  expect(raiz.querySelector(".por-area")?.textContent).toBe("Financeiro0 de 1");
});

test("uma meta do ano aparece só no ano, e o avanço do mês marcado em Hoje não a conclui", async () => {
  await tocar("Ano");
  await tocar("Saúde");
  await escrever("Correr 300 km");
  await sair();
  await tocar("Hoje");
  await tocar("Ano");
  await act(() => {
    raiz.querySelector<HTMLElement>(".placa .avanco")?.click();
  });
  const mes = new Date().getMonth() + 1;
  expect(guardadas()).toMatchObject([{ meses: [mes], feita: false, desde: mes }]);
  await tocar("Metas");
  expect(raiz.textContent).not.toContain("Correr 300 km");
  await tocar("Ano");
  expect(raiz.textContent).toContain("Correr 300 km");
  expect(raiz.querySelectorAll('.por-area [aria-label$="completo"]')).toHaveLength(1);
});

const guardado = () => JSON.parse(localStorage.getItem("misogi.v1") ?? "{}") as Estado;
const abrirCom = async (e: Estado) => {
  act(() => render(null, raiz));
  localStorage.setItem("misogi.v1", JSON.stringify(e));
  act(() => render(<App armazem={armazemLocal(localStorage)} />, raiz));
  await vi.waitFor(() => expect(raiz.querySelector(".abas")).not.toBeNull());
};
const placa = (texto: string) =>
  [...raiz.querySelectorAll<HTMLElement>(".placa")].find((p) => p.textContent?.includes(texto)) as HTMLElement;

test("o passo do misogi escrito no portal vira placa, e tocar nela marca o dia", async () => {
  await tocar("Hoje");
  act(() => placa("Qual é o passo de hoje?").querySelector("button")?.click());
  await escrever("Ler 10 páginas");
  await sair();
  await vi.waitFor(() => expect(guardado().doDia).toHaveLength(1));
  expect(guardado().doDia[0]).toMatchObject({ texto: "Ler 10 páginas", area: "misogi", feitas: [] });
  act(() => placa("Ler 10 páginas").querySelector("button")?.click());
  await vi.waitFor(() => expect(guardado().diasMisogi).toHaveLength(1));
  expect(guardado().doDia[0]?.feitas).toEqual(guardado().diasMisogi);
  expect(raiz.querySelector(".tabuleta")?.getAttribute("aria-pressed")).toBe("true");
});

test("no portal, cada período mostra só as suas metas, e o vazio convida a escrever no período certo", async () => {
  const meta = (id: string, periodo: string, texto: string) => ({
    id,
    area: null,
    periodo,
    texto,
    feita: false,
    meses: [],
    desde: 1,
  });
  await abrirCom({ ...estado, metas: [meta("a", "ano-1", "Correr 300 km")] });
  expect(placa("Correr 300 km")).toBeUndefined();
  await tocar("Ano");
  act(() => placa("Correr 300 km").querySelector("button")?.click());
  expect(guardadas()).toMatchObject([{ feita: true }]);
  await tocar("Sem");
  act(() => placa("Escrever a primeira meta").querySelector("button")?.click());
  await escrever("Guardar dinheiro");
  await sair();
  expect(guardadas()[1]).toMatchObject({ texto: "Guardar dinheiro", periodo: expect.stringMatching(/^semestre-/) });
});

test("o hábito se marca completo ou mínimo na própria placa", async () => {
  const habito = {
    nome: "Estudar",
    area: "pessoal" as const,
    meta: "30 min",
    minimo: "5 min",
    agendas: [{ desde: `${estado.ano}-01-01`, dias: [0, 1, 2, 3, 4, 5, 6] }],
  };
  await abrirCom({ ...estado, habitos: [habito, null, null, null] });
  await tocar("Mínimo5 min");
  expect(Object.values(guardado().marcas)).toEqual([{ 0: "minimo" }]);
  await tocar("Completo30 min");
  expect(Object.values(guardado().marcas)).toEqual([{ 0: "completo" }]);
  await tocar("Completo30 min");
  expect(guardado().marcas).toEqual({});
});

const metaDoAno = (area: "misogi" | "financeiro" | "pessoal", texto: string, id = "a") => ({
  id,
  area,
  periodo: "ano-1",
  texto,
  feita: false,
  meses: [],
  desde: 1,
});
const botao = (nome: string) =>
  [...raiz.querySelectorAll("button")].find((b) =>
    (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(nome),
  ) as HTMLElement;
const apertar = (nome: string) => act(() => botao(nome).click());

test("as metas viram o dia em três toques, e marcar o pedaço soma na meta", async () => {
  await abrirCom({
    ...estado,
    metas: [metaDoAno("financeiro", "Guardar 5200 reais"), metaDoAno("pessoal", "Aprender espanhol", "b")],
  });
  expect(placa("Qual é o passo de hoje?")).toBeUndefined();
  act(() => placa("Quebrar minhas metas em dias").querySelector("button")?.click());
  await apertar("Guardar 5200 reais");
  await apertar("Pendurar em Hoje");
  expect(guardadas()[0]).toMatchObject({ fatia: { corte: { tipo: "valor", total: 5200 }, vezes: 5, feitas: [] } });
  // Ainda há uma meta inteira: a lista volta para a próxima.
  await apertar("Aprender espanhol");
  await apertar("Mais");
  await apertar("Pendurar em Hoje");
  expect(guardadas()[1]?.fatia?.corte).toEqual({ tipo: "tempo", minutos: 25 });
  expect(placa("Quebrar minhas metas")).toBeUndefined();

  act(() => placa("Guardar 5200 reais").querySelector("button")?.click());
  const [feita] = guardadas()[0]?.fatia?.feitas ?? [];
  expect(guardadas()[0]?.meses).toHaveLength(1);
  expect(placa("de R$ 5.200").classList.contains("feita")).toBe(true);
  await tocar("Ano");
  expect(placa("Guardar 5200 reais").textContent).toContain(`R$ ${feita?.valor} de R$ 5.200`);
});

test("no caminho da meta dá para anotar outro valor, e tirar do dia pede confirmação", async () => {
  await abrirCom({ ...estado, metas: [metaDoAno("financeiro", "Guardar 5200 reais")] });
  act(() => placa("Quebrar minhas metas em dias").querySelector("button")?.click());
  await apertar("Guardar 5200 reais");
  await apertar("Pendurar em Hoje");
  await apertar("Ver o caminho: Guardar 5200 reais");
  const quanto = raiz.querySelector<HTMLInputElement>(".anotar input") as HTMLInputElement;
  await act(() => {
    quanto.value = "1.000";
    quanto.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await apertar("Anotar");
  expect(guardadas()[0]?.fatia?.feitas).toMatchObject([{ valor: 1000 }]);
  expect(raiz.querySelector(".trajeto")?.textContent).toContain("R$ 1.000 de R$ 5.200");
  await apertar("Tirar do dia");
  expect(guardadas()[0]?.fatia).toBeDefined();
  await apertar("Parar e apagar o andamento");
  expect(guardadas()[0]).toMatchObject({ texto: "Guardar 5200 reais" });
  expect(guardadas()[0]?.fatia).toBeUndefined();
});

test("uma lista de passos do misogi puxa o dia, e marcar um passo marca o misogi", async () => {
  await abrirCom({ ...estado, metas: [metaDoAno("misogi", "Montar a estante")] });
  act(() => placa("Quebrar minhas metas em dias").querySelector("button")?.click());
  await apertar("Montar a estante");
  await tocar("Passos em ordem");
  await apertar("Pendurar em Hoje");
  expect(raiz.querySelector(".erro")?.textContent).toBe("Escreva pelo menos um passo.");
  const lista = raiz.querySelector("textarea") as HTMLTextAreaElement;
  await act(() => {
    lista.value = "Medir a parede\n\nCortar as tábuas";
    lista.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await apertar("Pendurar em Hoje");
  act(() => placa("Medir a parede").querySelector("button")?.click());
  expect(guardado().diasMisogi).toHaveLength(1);
  expect(guardadas()[0]).toMatchObject({
    feita: false,
    fatia: { corte: { passos: ["Medir a parede", "Cortar as tábuas"] } },
  });
});

test("o endereço do plano cabe inteiro no campo", async () => {
  await tocar("Trazer um plano do Claude");
  const c = raiz.querySelector<HTMLInputElement>('dialog input[type="url"]');
  // O campo comum corta em 80 caracteres; um endereço de Worker passa de 110.
  expect(c?.maxLength).toBeGreaterThanOrEqual(250);
});

test("a página do plano abre na semana de hoje e troca de semana", async () => {
  const ano = estado.ano;
  const semana = (m: string, id: string) => ({
    inicio: `${ano}-${m}-01`,
    fim: `${ano}-${m}-07`,
    itens: [{ id, rotulo: "Estudo", texto: `Texto ${id}` }],
  });
  const plano = {
    titulo: "Plano X",
    area: "profissional" as const,
    minimo: "",
    fases: [
      {
        periodo: "mes-1",
        titulo: "Base",
        nome: "O Medidor",
        objetivo: "",
        chefao: "m1",
        inicio: `${ano}-01-01`,
        fim: `${ano}-01-31`,
      },
    ],
    jogo: { passa: 10, vidas: 2, repetir: "" },
    semanas: [semana("01", "s1"), { ...semana("01", "s2"), inicio: `${ano}-01-08`, fim: `${ano}-01-14` }],
    metas: [{ id: "m1", periodo: "mes-1", rotulo: "Resultado", texto: "Fechar o mês" }],
    rotina: [],
    missoes: [
      {
        dia: `${ano}-01-01`,
        texto: "Ver o vídeo um",
        pontos: 10,
        links: [{ titulo: "Vídeo um", url: "https://exemplo.com/1" }],
      },
    ],
  };
  act(() => render(null, raiz));
  localStorage.setItem("misogi.v1", JSON.stringify(aplicarPlano(estado, { plano, feitos: [] })));
  act(() => render(<App armazem={armazemLocal(localStorage)} />, raiz));
  await vi.waitFor(() => expect(raiz.querySelector(".abas")).not.toBeNull());
  await tocar("Metas");
  expect(raiz.textContent).not.toContain("Fechar o mês");
  await tocar("Plano X");
  expect(raiz.textContent).toContain("Para fechar janeiro");
  expect(raiz.querySelector('.do-plano a[href="https://exemplo.com/1"]')?.closest("label")).toBeNull();
  expect(raiz.textContent).toContain("Ver o vídeo um");
  act(() => raiz.querySelectorAll<HTMLElement>(".semanas button")[1]?.click());
  expect(raiz.textContent).toContain("Texto s2");
  expect(raiz.textContent).not.toContain("Texto s1");

  // O prêmio fica fechado até o chefão cair, e o texto guardado não se perde.
  await tocar("Escolher os prêmios");
  const premio = raiz.querySelector<HTMLInputElement>("dialog input") as HTMLInputElement;
  act(() => {
    premio.value = "Jantar fora";
    premio.dispatchEvent(new Event("input", { bubbles: true }));
  });
  avisar(raiz.querySelector("dialog form") as HTMLFormElement, "submit");
  expect(raiz.textContent).toContain("Prêmio: Jantar fora.");
  const chefao = [...raiz.querySelectorAll("label")].find((l) => l.textContent?.includes("Fechar o mês"));
  act(() => chefao?.querySelector("input")?.click());
  expect(raiz.textContent).toContain("O prêmio é seu: Jantar fora");
  expect(JSON.parse(localStorage.getItem("misogi.v1") ?? "{}").premios).toEqual({ "mes-1": "Jantar fora" });
});
