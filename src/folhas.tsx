import { useState } from "preact/hooks";
import { type Dia, type Estado, inicioDoMes, lerCopia, limitarAoAno, periodoDe, trocar } from "./dominio";
import { paraQuebrar } from "./fatia";
import { FolhaDaFatia, FolhaQuebrar } from "./folha-fatia";
import { FolhaLembrete } from "./folha-lembrete";
import { FolhaPlano } from "./folha-plano";
import { FolhaPremios } from "./folha-premios";
import { Erro, FormHabito, FormMisogi } from "./formularios";
import { ListaDoPeriodo, MetasDoDia } from "./metas";
import { Campo, Folha } from "./pecas";
import { PlanoEmHoje } from "./telas/plano";
import type { Divisao, FolhaAberta } from "./telas/tipos";
import { bimestre, diaLongo, lerNumero, tituloDoPeriodo } from "./textos";

interface Props {
  estado: Estado;
  hoje: Dia;
  mudar: (f: (e: Estado) => Estado) => void;
  /** O estado mais novo, mesmo no meio de uma espera. */
  ler: () => Estado | null;
  fechar: () => void;
  virarAno: () => void;
  abrir: (f: FolhaAberta) => void;
  verMetas: (d: Divisao) => void;
}

export function Folhas({ aberta, ...p }: Props & { aberta: FolhaAberta }) {
  const { estado, hoje, mudar, fechar } = p;
  switch (aberta.tipo) {
    case "habito":
      return (
        <Folha titulo={`Hábito do ${aberta.i + 1}º trimestre`} fechar={fechar}>
          <FormHabito
            indice={aberta.i}
            ano={estado.ano}
            hoje={hoje}
            inicial={estado.habitos[aberta.i] ?? null}
            acao="Salvar hábito"
            salvar={(h) => {
              mudar((e) => ({ ...e, habitos: trocar(e.habitos, aberta.i, h) }));
              fechar();
            }}
          />
        </Folha>
      );
    case "metas":
      return <FolhaMetas {...p} {...aberta} />;
    case "planoDoDia":
      return <FolhaPlanoDoDia {...p} dia={aberta.dia} />;
    case "fatia":
      return <FolhaDaFatia {...p} id={aberta.id} dia={aberta.dia} />;
    case "quebrar":
      return <FolhaQuebrar {...p} id={aberta.id} />;
    case "misogi":
      return (
        <Folha titulo="Editar o desafio" fechar={fechar}>
          <FormMisogi
            inicial={estado.misogi}
            acao="Salvar desafio"
            salvar={(m) => {
              mudar((e) => ({ ...e, misogi: { ...e.misogi, ...m } }));
              fechar();
            }}
          />
        </Folha>
      );
    case "registro":
      return <FolhaRegistro {...p} />;
    case "aventura":
      return <FolhaAventura {...p} i={aberta.i} />;
    case "lembrete":
      return <FolhaLembrete qual="dia" estado={estado} hoje={hoje} fechar={fechar} />;
    case "avisoDoPlano":
      return <FolhaLembrete qual="plano" estado={estado} hoje={hoje} fechar={fechar} />;
    case "plano":
      return <FolhaPlano estado={estado} ler={p.ler} mudar={mudar} fechar={fechar} />;
    case "premios":
      return <FolhaPremios estado={estado} mudar={mudar} fechar={fechar} />;
    case "dados":
      return <FolhaDados {...p} />;
    case "novoAno":
      return (
        <Folha titulo="Começar outro ano" fechar={fechar}>
          <p>
            O ano {estado.ano} sai da tela e fica arquivado neste aparelho. Para poder abrir de novo depois, salve uma
            cópia antes, em Misogi.
          </p>
          <button type="button" class="principal" onClick={p.virarAno}>
            Arquivar {estado.ano} e começar
          </button>
        </Folha>
      );
  }
}

function FolhaMetas({
  tempo,
  dia,
  area,
  estado,
  hoje,
  mudar,
  fechar,
  abrir,
}: Props & Omit<Extract<FolhaAberta, { tipo: "metas" }>, "tipo">) {
  const titulo =
    tempo !== "dia"
      ? `Metas: ${tituloDoPeriodo(periodoDe(tempo, dia), estado.ano).toLowerCase()}`
      : dia === hoje
        ? "Metas de hoje"
        : `Metas de ${diaLongo(dia)}`;
  return (
    <Folha titulo={titulo} fechar={fechar}>
      {tempo === "dia" ? (
        <>
          {dia === hoje && paraQuebrar(estado, hoje).length > 0 && (
            <button type="button" class="secundario" onClick={() => abrir({ tipo: "quebrar" })}>
              Quebrar uma meta em dias
            </button>
          )}
          <MetasDoDia estado={estado} dia={dia} hoje={hoje} mudar={mudar} area={area} />
        </>
      ) : (
        <ListaDoPeriodo estado={estado} periodo={periodoDe(tempo, dia)} hoje={hoje} mudar={mudar} abrir={abrir} />
      )}
    </Folha>
  );
}

function FolhaPlanoDoDia({ dia, estado, hoje, mudar, fechar, abrir, verMetas }: Props & { dia: Dia }) {
  return (
    <Folha titulo={estado.plano?.titulo ?? "Plano"} fechar={fechar}>
      <PlanoEmHoje estado={estado} dia={dia} hoje={hoje} mudar={mudar} abrir={abrir} verMetas={verMetas} />
    </Folha>
  );
}

function FolhaRegistro({ estado, hoje, mudar, fechar }: Props) {
  const limite = limitarAoAno(hoje, estado.ano);
  const [valor, setValor] = useState("1");
  const [dia, setDia] = useState(limite);
  const [erro, setErro] = useState("");
  return (
    <Folha titulo="Registrar avanço" fechar={fechar}>
      <form
        onInput={() => setErro("")}
        onSubmit={(ev) => {
          ev.preventDefault();
          const n = lerNumero(valor);
          if (!n) return setErro("Use um número maior que zero.");
          if (!dia || dia > limite || dia < inicioDoMes(estado.ano, 1))
            return setErro(`Escolha um dia de ${estado.ano} que já passou.`);
          mudar((e) => ({ ...e, registros: [...e.registros, { id: crypto.randomUUID(), dia, valor: n }] }));
          fechar();
        }}
      >
        <Campo
          rotulo={`Quanto avançou (${estado.misogi.unidade})`}
          valor={valor}
          mudar={setValor}
          inputMode="decimal"
        />
        <Campo rotulo="Quando" type="date" valor={dia} mudar={setDia} min={inicioDoMes(estado.ano, 1)} max={limite} />
        <Erro texto={erro} />
        <button class="principal">Somar ao misogi</button>
      </form>
    </Folha>
  );
}

function FolhaAventura({ estado, hoje, mudar, fechar, i }: Props & { i: number }) {
  const atual = estado.aventuras[i];
  const [titulo, setTitulo] = useState(atual?.titulo ?? "");
  const [nota, setNota] = useState(atual?.nota ?? "");
  const [erro, setErro] = useState("");
  const salvar = (feitaEm: Dia | null) => {
    if (!titulo.trim()) return setErro("Dê um nome à aventura.");
    mudar((e) => ({ ...e, aventuras: trocar(e.aventuras, i, { titulo: titulo.trim(), nota: nota.trim(), feitaEm }) }));
    fechar();
  };
  return (
    <Folha titulo={`Mini-aventura de ${bimestre(i)}`} fechar={fechar}>
      <form
        onInput={() => setErro("")}
        onSubmit={(ev) => {
          ev.preventDefault();
          salvar(atual?.feitaEm ?? null);
        }}
      >
        <Campo
          rotulo="O que vai ser"
          valor={titulo}
          mudar={setTitulo}
          placeholder="Fazer uma trilha nova"
          maxLength={60}
        />
        <Campo rotulo="Anotação" valor={nota} mudar={setNota} linhas={2} placeholder="Onde, quando, com quem" />
        <Erro texto={erro} />
        <button class="principal">Salvar</button>
        <button
          type="button"
          class="secundario"
          onClick={() => salvar(atual?.feitaEm ? null : limitarAoAno(hoje, estado.ano))}
        >
          {atual?.feitaEm ? "Marcar como não feita" : "Já fiz"}
        </button>
      </form>
    </Folha>
  );
}

function FolhaDados({ estado, hoje, mudar, fechar }: Props) {
  const [aviso, setAviso] = useState("");
  async function exportar() {
    const nome = `misogi-${hoje}.json`;
    const arquivo = new File([JSON.stringify(estado)], nome, { type: "application/json" });
    if (navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo] });
        setAviso("Cópia enviada.");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setAviso("Não foi possível compartilhar a cópia. Tente de novo.");
      }
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(arquivo);
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    setAviso("Cópia baixada.");
  }
  return (
    <Folha titulo="Cópia dos dados" fechar={fechar}>
      <p>
        {estado.plano ? "Fora o plano com o Claude, seus dados" : "Seus dados"} ficam só neste aparelho. Guarde uma
        cópia de vez em quando, por exemplo no app Arquivos.
      </p>
      <button type="button" class="principal" onClick={exportar}>
        Salvar uma cópia
      </button>
      <Restaurar
        temDados
        restaurar={(e) => {
          mudar(() => e);
          fechar();
        }}
      />
      <p class="dica" aria-live="polite">
        {aviso}
      </p>
    </Folha>
  );
}

export function Restaurar({ restaurar, temDados }: { restaurar: (e: Estado) => void; temDados?: boolean }) {
  const [lido, setLido] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  return (
    <>
      {lido ? (
        <>
          <p>
            A cópia tem o desafio <b>{lido.misogi.titulo}</b>, de {lido.ano}.{" "}
            {temDados && "Ela substitui tudo o que está no app agora."}
          </p>
          <button type="button" class="principal" onClick={() => restaurar(lido)}>
            {temDados ? "Substituir meus dados" : "Usar esta cópia"}
          </button>
        </>
      ) : (
        <label class="secundario arquivo">
          Restaurar uma cópia
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (ev) => {
              const f = ev.currentTarget.files?.[0];
              if (!f) return;
              const e = lerCopia(await f.text());
              setLido(e);
              setErro(e ? "" : "Este arquivo não é uma cópia válida do Misogi.");
            }}
          />
        </label>
      )}
      <Erro texto={erro} />
    </>
  );
}
