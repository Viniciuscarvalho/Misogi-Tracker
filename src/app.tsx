import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type Armazem, DadosIlegiveis, fila } from "./armazem";
import { type Dia, diaLocal, type Estado } from "./dominio";
import { Folhas, Restaurar } from "./folhas";
import { atualizar, reafirmar } from "./lembrete";
import { Folha, Icone, Passagem } from "./pecas";
import { feitosDoPlano, fimDoPlano, inicioDoPlano } from "./plano";
import { esquecerConexao, lerConexao, sincronizar } from "./sincronia";
import { Aventuras } from "./telas/aventuras";
import { Hoje } from "./telas/hoje";
import { Inicio } from "./telas/inicio";
import { Metas } from "./telas/metas";
import { TelaMisogi } from "./telas/misogi";
import type { Divisao, FolhaAberta } from "./telas/tipos";

const ABAS = [
  ["hoje", "Hoje", Hoje],
  ["metas", "Metas", Metas],
  ["misogi", "Misogi", TelaMisogi],
  ["aventuras", "Aventuras", Aventuras],
] as const;

/** O dia de hoje, atualizado quando o app volta para a frente ou a meia-noite passa. */
function useHoje(): Dia {
  const [hoje, setHoje] = useState(() => diaLocal(new Date()));
  useEffect(() => {
    const ver = () => setHoje(diaLocal(new Date()));
    const t = setInterval(ver, 30_000);
    document.addEventListener("visibilitychange", ver);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", ver);
    };
  }, []);
  return hoje;
}

export function App({ armazem }: { armazem: Armazem }) {
  const hoje = useHoje();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [carga, setCarga] = useState<"lendo" | "pronto" | Error>("lendo");
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>("hoje");
  const [divisao, setDivisao] = useState<Divisao>("mes");
  const [folha, setFolha] = useState<FolhaAberta | null>(null);
  const [restaurando, setRestaurando] = useState(false);
  const [semSalvar, setSemSalvar] = useState(false);
  const gravador = useMemo(() => fila(armazem, setSemSalvar), [armazem]);

  useEffect(() => {
    armazem.ler().then(
      (e) => {
        setEstado(e);
        setCarga("pronto");
      },
      (erro: Error) => setCarga(erro),
    );
  }, [armazem]);

  // Sem internet, o recado do dia fica desatualizado até a próxima abertura, e isso basta.
  useEffect(() => {
    if (estado) atualizar(estado, hoje).catch(() => {});
  }, [estado, hoje]);

  // Duas mudanças podem chegar antes da tela se redesenhar. Cada uma parte da mais nova, sem apagar a outra.
  const atual = useRef(estado);
  atual.current = estado;
  const aplicar = (e: Estado) => {
    atual.current = e;
    setEstado(e);
    gravador.gravar(e);
  };
  const mudar = (f: (e: Estado) => Estado) => atual.current && aplicar(f(atual.current));

  // O plano conversa com o servidor ao abrir, ao voltar para a frente e pouco depois de um check dele.
  const pronto = estado !== null;
  // O plano pode mudar de datas na sincronização: o aviso dele no servidor acompanha.
  const prazo = estado?.plano && `${inicioDoPlano(estado.plano)} ${fimDoPlano(estado.plano)}`;
  useEffect(() => {
    if (atual.current) reafirmar(atual.current).catch(() => {});
  }, [pronto, prazo]);
  const checks = estado ? feitosDoPlano(estado).join() : "";
  useEffect(() => {
    if (!pronto || !lerConexao()) return;
    const falar = () => void sincronizar(() => atual.current, mudar).catch(() => {});
    const aoVoltar = () => document.visibilityState === "visible" && falar();
    const t = setTimeout(falar, 1200);
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("online", falar);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("online", falar);
    };
  }, [pronto, checks, folha === null]);

  const virarAno = () => {
    setFolha(null);
    if (!estado) return;
    armazem.arquivar(estado).then(
      () => {
        // O plano é do ano que terminou: fica no arquivo, sem conversar com o ano novo.
        esquecerConexao();
        setEstado(null);
      },
      () => setSemSalvar(true),
    );
  };

  if (carga === "lendo") return null;
  if (carga instanceof Error)
    return (
      <main class="tela">
        <h1>Não consegui abrir seus dados</h1>
        <p>{carga.message} Nada foi apagado.</p>
        {carga instanceof DadosIlegiveis && (
          <textarea aria-label="Dados salvos" readOnly rows={6} value={carga.bruto} />
        )}
        <Restaurar
          temDados
          restaurar={(e) => {
            aplicar(e);
            setCarga("pronto");
          }}
        />
      </main>
    );

  if (!estado)
    return (
      <>
        <Inicio hoje={hoje} comecar={aplicar} restaurar={() => setRestaurando(true)} />
        {restaurando && (
          <Folha titulo="Restaurar uma cópia" fechar={() => setRestaurando(false)}>
            <Restaurar restaurar={aplicar} />
          </Folha>
        )}
      </>
    );

  const Tela = ABAS.find(([id]) => id === aba)?.[2] ?? Hoje;
  const ir = (para: typeof aba, d: Divisao = "mes") => {
    setDivisao(d);
    setAba(para);
    scrollTo(0, 0);
  };
  return (
    <>
      {semSalvar && (
        <button type="button" class="alerta" onClick={gravador.tentarDeNovo}>
          Não consegui salvar. Toque para tentar de novo.
        </button>
      )}
      <Passagem ordem={ABAS.findIndex(([id]) => id === aba)}>
        <Tela
          estado={estado}
          hoje={hoje}
          mudar={mudar}
          abrir={setFolha}
          divisao={divisao}
          verMetas={(d) => ir("metas", d)}
        />
      </Passagem>
      <nav class="abas" aria-label="Seções">
        {ABAS.map(([id, nome]) => (
          <button type="button" key={id} aria-current={aba === id ? "page" : undefined} onClick={() => ir(id)}>
            <Icone nome={id} />
            {nome}
          </button>
        ))}
      </nav>
      {folha && (
        <Folhas
          aberta={folha}
          estado={estado}
          hoje={hoje}
          mudar={mudar}
          ler={() => atual.current}
          fechar={() => setFolha(null)}
          virarAno={virarAno}
          abrir={setFolha}
          verMetas={(d) => {
            setFolha(null);
            ir("metas", d);
          }}
        />
      )}
    </>
  );
}
