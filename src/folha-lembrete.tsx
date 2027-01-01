import { useEffect, useState } from "preact/hooks";
import { type Dia, diaCompleto, type Estado, somarDias } from "./dominio";
import { notificacaoDoDia } from "./encorajar";
import { Erro } from "./formularios";
import {
  atualizar,
  buscarChave,
  desligar,
  HORA_PADRAO,
  lerLembrete,
  ligar,
  oQueFalta,
  podeLembrar,
  Recusado,
  SemPermissao,
  testar,
} from "./lembrete";
import { Campo, Folha } from "./pecas";

export function FolhaLembrete({ estado, hoje, fechar }: { estado: Estado; hoje: Dia; fechar: () => void }) {
  const [lembrete, setLembrete] = useState(lerLembrete);
  const [hora, setHora] = useState(lembrete?.hora ?? HORA_PADRAO);
  const [chave, setChave] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const falta = oQueFalta();
  const ligado = lembrete?.situacao === "ligado";
  // Com o dia completo, o próximo lembrete é o de amanhã.
  const recado = notificacaoDoDia(estado, diaCompleto(estado, hoje) ? somarDias(hoje, 1) : hoje);

  // A chave chega antes do toque, para o pedido de permissão sair direto dele.
  useEffect(() => {
    if (podeLembrar())
      buscarChave().then(setChave, () => setErro("Sem internet agora. Abra de novo quando a conexão voltar."));
  }, []);

  const fazer = (acao: () => Promise<string>) => {
    setErro("");
    setAviso("");
    setOcupado(true);
    acao()
      .then(setAviso, (e) =>
        setErro(
          e instanceof SemPermissao
            ? (oQueFalta() ?? "Sem a permissão, o lembrete não chega. Toque de novo e escolha Permitir.")
            : e instanceof Recusado
              ? `O serviço de notificações recusou o envio (${e.message}). Desligue, ligue de novo e repita o teste.`
              : "Não consegui falar com o servidor. Tente de novo em instantes.",
        ),
      )
      .finally(() => setOcupado(false));
  };

  return (
    <Folha titulo="Lembrete diário" fechar={fechar}>
      <p>
        Um toque por dia, só com o que ainda estiver em aberto: o misogi, os hábitos e as metas do dia. Fez tudo antes?
        O dia fica em silêncio.
      </p>
      <div class="previa">
        <b>{recado.titulo}</b>
        <span>{recado.corpo}</span>
      </div>
      {falta && (
        <p class="falta">
          <b>{falta}</b>
        </p>
      )}
      {podeLembrar() && (
        <>
          <Campo rotulo="Horário" type="time" valor={hora} mudar={setHora} />
          <button
            type="button"
            class="principal"
            disabled={!chave || !hora || ocupado || (ligado && hora === lembrete?.hora)}
            onClick={() =>
              fazer(async () => {
                setLembrete(await ligar(hora, chave as string));
                await atualizar(estado, hoje).catch(() => {});
                return `Combinado. Todo dia às ${hora}.`;
              })
            }
          >
            {ligado ? (hora === lembrete?.hora ? `Ligado, às ${hora}` : "Mudar o horário") : "Ligar o lembrete"}
          </button>
          {ligado && (
            <div class="acoes">
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  fazer(async () => {
                    await testar(lembrete);
                    return "Enviado. Ele chega em alguns segundos. No modo silencioso, aparece sem som.";
                  })
                }
              >
                Enviar um teste
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  fazer(async () => {
                    setLembrete(await desligar(lembrete));
                    return "Lembrete desligado.";
                  })
                }
              >
                Desligar
              </button>
            </div>
          )}
        </>
      )}
      <Erro texto={erro} />
      <p class="dica" aria-live="polite">
        {aviso ||
          "O servidor guarda só o endereço de notificação deste aparelho, o horário, o fuso e o último dia em que você completou tudo. Suas metas e textos não saem daqui."}
      </p>
    </Folha>
  );
}
