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
  await act(() => {
    raiz.querySelector<HTMLElement>(".metas-do-mes .avancei")?.click();
  });
  const mes = new Date().getMonth() + 1;
  expect(guardadas()).toMatchObject([{ meses: [mes], feita: false, desde: mes }]);
  await tocar("Metas");
  expect(raiz.textContent).not.toContain("Correr 300 km");
  await tocar("Ano");
  expect(raiz.textContent).toContain("Correr 300 km");
  expect(raiz.querySelectorAll('.por-area [aria-label$="completo"]')).toHaveLength(1);
});

test("o passo do misogi escrito em Hoje marca o dia, e dá para ir de Hoje para o período vazio", async () => {
  await tocar("Hoje");
  const passo = raiz.querySelector<HTMLInputElement>(".faixa-verde .nova input") as HTMLInputElement;
  act(() => {
    passo.value = "Ler 10 páginas";
    passo.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    passo.focus();
    passo.blur();
  });
  const lidas = () => JSON.parse(localStorage.getItem("misogi.v1") ?? "{}").doDia;
  await vi.waitFor(() => expect(lidas()).toHaveLength(1));
  expect(lidas()[0]).toMatchObject({ texto: "Ler 10 páginas", area: "misogi" });
  act(() => raiz.querySelector<HTMLInputElement>(".faixa-verde [type=checkbox]")?.click());
  await vi.waitFor(() => expect(lidas()[0].feitas).toHaveLength(1));
  expect(JSON.parse(localStorage.getItem("misogi.v1") ?? "{}").diasMisogi).toEqual(lidas()[0].feitas);
  act(() => raiz.querySelectorAll<HTMLElement>(".por-periodo .texto")[2]?.click());
  expect(raiz.querySelector('.segmentos [aria-pressed="true"]')?.textContent).toBe("Semestre");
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
  expect(raiz.textContent).toContain("Jantar fora. Liberado quando");
  const chefao = [...raiz.querySelectorAll("label")].find((l) => l.textContent?.includes("Fechar o mês"));
  act(() => chefao?.querySelector("input")?.click());
  expect(raiz.textContent).toContain("O prêmio é seu: Jantar fora");
  expect(JSON.parse(localStorage.getItem("misogi.v1") ?? "{}").premios).toEqual({ "mes-1": "Jantar fora" });
});
