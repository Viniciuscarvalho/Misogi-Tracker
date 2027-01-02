import { useState } from "preact/hooks";
import type { Estado } from "./dominio";
import { Erro } from "./formularios";
import { Campo, Folha } from "./pecas";
import { tirarPlano } from "./plano";
import { apagarNoServidor, codigoDe, enderecoDoPlano, lerConexao, SemPlano, sincronizar } from "./sincronia";

interface Props {
  estado: Estado;
  ler: () => Estado | null;
  mudar: (f: (e: Estado) => Estado) => void;
  fechar: () => void;
}

const hora = (ms: number) =>
  new Date(ms).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function FolhaPlano({ estado, ler, mudar, fechar }: Props) {
  const [conexao, setConexao] = useState(lerConexao);
  const [endereco, setEndereco] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const { plano } = estado;

  const fazer = (acao: () => Promise<string>) => {
    setErro("");
    setAviso("");
    setOcupado(true);
    acao()
      .then(setAviso, (e) =>
        setErro(
          e instanceof SemPlano
            ? "Não há plano neste endereço. Confira se ele foi copiado inteiro."
            : "Não consegui falar com o servidor. Seus checks continuam aqui e vão na próxima vez.",
        ),
      )
      .finally(() => {
        setConexao(lerConexao());
        setOcupado(false);
      });
  };
  const trazer = (codigo?: string) =>
    fazer(async () => {
      await sincronizar(ler, mudar, codigo);
      return ler()?.plano ? "Tudo em dia com o Claude." : `Este plano não é de ${estado.ano}.`;
    });

  if (!conexao)
    return (
      <Folha titulo="Plano com o Claude" fechar={fechar}>
        <p>
          O Claude escreve o plano, e ele aparece aqui dividido por dia, semana e mês. O que você marca volta para o
          Claude. Suas outras metas não mudam.
        </p>
        <form
          onInput={() => setErro("")}
          onSubmit={(ev) => {
            ev.preventDefault();
            const codigo = codigoDe(endereco);
            if (!codigo) return setErro("Cole o endereço do plano inteiro.");
            trazer(codigo);
          }}
        >
          <Campo
            rotulo="Endereço do plano"
            valor={endereco}
            mudar={setEndereco}
            placeholder="https://"
            type="url"
            maxLength={300}
          />
          <Erro texto={erro} />
          <button class="principal" disabled={ocupado}>
            Trazer o plano
          </button>
        </form>
        <p class="dica">
          Só o plano e os checks dele ficam no seu servidor. Misogi, hábitos e outras metas não saem do aparelho.
        </p>
      </Folha>
    );

  return (
    <Folha titulo={plano?.titulo ?? "Plano com o Claude"} fechar={fechar}>
      <p>Última sincronia: {hora(conexao.em)}. Acontece sozinha ao abrir o app e ao marcar algo do plano.</p>
      <button type="button" class="principal" disabled={ocupado} onClick={() => trazer()}>
        Sincronizar agora
      </button>
      <p>
        Para mudar o plano conversando, adicione este endereço no Claude, em Conectores, sem login. Quem tem o endereço
        pode ler e mudar o plano: trate como senha.
      </p>
      <button
        type="button"
        class="secundario"
        onClick={() =>
          navigator.clipboard.writeText(enderecoDoPlano(conexao.codigo)).then(
            () => setAviso("Endereço copiado."),
            () => setErro("O aparelho não deixou copiar. Tente de novo."),
          )
        }
      >
        Copiar o endereço
      </button>
      <div class="acoes">
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            if (!confirmar) return setConfirmar(true);
            fazer(async () => {
              await apagarNoServidor(conexao);
              mudar(tirarPlano);
              return "Plano retirado daqui e do servidor.";
            });
          }}
        >
          {confirmar ? "Toque de novo para apagar o plano e os checks dele" : "Tirar o plano do app"}
        </button>
      </div>
      <Erro texto={erro} />
      <p class="dica" aria-live="polite">
        {aviso}
      </p>
    </Folha>
  );
}
