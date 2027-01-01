import { expect, it, vi } from "vitest";
import { type Armazem, armazemLocal, DadosIlegiveis, fila } from "../src/armazem";
import { novoEstado } from "../src/dominio";

const estado = (titulo = "x") => novoEstado(2027, { titulo, motivo: "", alvo: 1, unidade: "etapas" });
function memoria(inicial?: string) {
  const m = new Map<string, string>(inicial === undefined ? [] : [["misogi.v1", inicial]]);
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as Storage;
}

it("grava e lê no aparelho", async () => {
  const a = armazemLocal(memoria());
  expect(await a.ler()).toBeNull();
  await a.gravar(estado());
  expect(await a.ler()).toEqual(estado());
});

it("arquiva o ano que terminou sem perder nada", async () => {
  const s = memoria();
  const a = armazemLocal(s);
  await a.gravar(estado());
  await a.arquivar(estado());
  expect(await a.ler()).toBeNull();
  expect(JSON.parse(s.getItem("misogi.v1.2027") ?? "")).toEqual(estado());
});

it("não trata dados ilegíveis como vazios", async () => {
  await expect(armazemLocal(memoria("{quebrado")).ler()).rejects.toBeInstanceOf(DadosIlegiveis);
});

it("a fila termina no estado mais novo e guarda o que falhou", async () => {
  const gravados: string[] = [];
  let falhar = false;
  const a: Armazem = {
    ler: async () => null,
    arquivar: async () => {},
    gravar: async (e) => {
      if (falhar) throw new Error("fora do ar");
      gravados.push(e.misogi.titulo);
    },
  };
  const aviso = vi.fn();
  const f = fila(a, aviso);
  const primeira = f.gravar(estado("1"));
  f.gravar(estado("2"));
  f.gravar(estado("3"));
  await primeira;
  expect(gravados).toEqual(["1", "3"]);
  falhar = true;
  await f.gravar(estado("4"));
  expect(aviso).toHaveBeenLastCalledWith(true);
  expect(f.ocupada()).toBe(true);
  falhar = false;
  await f.tentarDeNovo();
  expect(gravados.at(-1)).toBe("4");
  expect(f.ocupada()).toBe(false);
});
