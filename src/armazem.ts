import { type Estado, lerEstado } from "./dominio";

/** Onde o estado fica guardado. `ler` rejeita se não souber dizer o que há lá: nunca confunda falha com vazio. */
export interface Armazem {
  ler(): Promise<Estado | null>;
  gravar(e: Estado): Promise<void>;
  /** Guarda o ano que terminou e deixa o lugar livre para o próximo. */
  arquivar(e: Estado): Promise<void>;
}

const CHAVE = "misogi.v1";

export class DadosIlegiveis extends Error {
  constructor(readonly bruto: string) {
    super("Os dados salvos não puderam ser lidos.");
  }
}

export function armazemLocal(storage: Storage): Armazem {
  return {
    async ler() {
      const bruto = storage.getItem(CHAVE);
      if (bruto === null) return null;
      let dados: unknown = null;
      try {
        dados = JSON.parse(bruto);
      } catch {
        // cai no erro abaixo
      }
      const estado = lerEstado(dados);
      if (!estado) throw new DadosIlegiveis(bruto);
      return estado;
    },
    async gravar(e) {
      storage.setItem(CHAVE, JSON.stringify(e));
    },
    async arquivar(e) {
      storage.setItem(`${CHAVE}.${e.ano}`, JSON.stringify(e));
      storage.removeItem(CHAVE);
    },
  };
}

/** Grava um estado por vez e sempre termina no mais novo. */
export function fila(armazem: Armazem, aoMudar: (erro: boolean) => void) {
  let proximo: Estado | null = null;
  let gravando = false;
  async function rodar() {
    if (gravando) return;
    gravando = true;
    while (proximo) {
      const e = proximo;
      proximo = null;
      try {
        await armazem.gravar(e);
        aoMudar(false);
      } catch {
        aoMudar(true);
        proximo ??= e;
        break;
      }
    }
    gravando = false;
  }
  return {
    gravar(e: Estado) {
      proximo = e;
      return rodar();
    },
    tentarDeNovo: rodar,
    ocupada: () => gravando || proximo !== null,
  };
}
