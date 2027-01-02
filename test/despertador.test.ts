import { afterEach, expect, test, vi } from "vitest";
import { Lembretes } from "../servidor/index";
import { novasChaves } from "../servidor/push";

vi.mock("../build/worker/arquivos.js", () => ({ default: {} }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const SETE = (dia: string) => Date.parse(`${dia}T10:00:00Z`); // 7h em Fortaleza

async function aparelho(prazo: object) {
  const guardado = new Map<string, unknown>();
  let alarme: number | null = null;
  const storage = {
    get: async (k: string) => guardado.get(k),
    put: async (k: string, v: unknown) => void guardado.set(k, v),
    delete: async (k: string) => guardado.delete(k),
    deleteAll: async () => guardado.clear(),
    setAlarm: async (t: number) => {
      alarme = t;
    },
    deleteAlarm: async () => {
      alarme = null;
    },
  };
  const chaves = await novasChaves();
  const env = { LEMBRETES: { idFromName: () => 0, get: () => ({ fetch: async () => Response.json(chaves) }) } };
  const enviados: string[] = [];
  vi.stubGlobal("fetch", async () => {
    enviados.push(new Date().toISOString().slice(0, 10));
    return new Response(null, { status: 201 });
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse("2027-01-02T12:00:00Z"));
  const o = new Lembretes({ storage } as never, env as never);
  const pedir = (c: string, corpo: object) =>
    o.fetch(new Request(`https://x/${c}`, { method: "POST", body: JSON.stringify(corpo) }));
  const l = { endereco: "https://web.push.apple.com/a", hora: "07:00", fuso: "America/Fortaleza", ...prazo };
  expect((await pedir("ligar", l)).status).toBe(204);
  /** Deixa os despertadores tocarem até o dia pedido. */
  const ate = async (dia: string) => {
    while (alarme !== null && alarme <= SETE(dia)) {
      vi.setSystemTime(alarme);
      alarme = null;
      await o.alarm();
    }
  };
  return { pedir, ate, enviados, parado: () => alarme === null };
}

test("o aviso do plano toca só entre o primeiro e o último dia, e pula o dia já cumprido", async () => {
  const a = await aparelho({ desde: "2027-01-04", ate: "2027-01-07" });
  await a.ate("2027-01-04");
  await a.pedir("dia", { dia: "2027-01-05" });
  await a.ate("2027-01-20");
  expect(a.enviados).toEqual(["2027-01-04", "2027-01-06", "2027-01-07"]);
  expect(a.parado()).toBe(true);
});

test("o lembrete do dia, sem prazo, continua tocando todo dia", async () => {
  const a = await aparelho({});
  await a.ate("2027-01-05");
  expect(a.enviados).toEqual(["2027-01-03", "2027-01-04", "2027-01-05"]);
  expect(a.parado()).toBe(false);
});
