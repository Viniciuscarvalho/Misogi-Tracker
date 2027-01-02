import { useEffect, useState } from "preact/hooks";
import { type Dia, diaCompleto, type Estado, somarDias } from "./dominio";
import { avisosDoPlano, notificacaoDoDia } from "./encorajar";
import { Erro } from "./formularios";
import {
  atualizar,
  buscarChave,
  desligar,
  HORA_PADRAO,
  horarioPerto,
  lerLembrete,
  ligar,
  oQueFalta,
  paraOLembrete,
  podeLembrar,
  type Qual,
  Recusado,
  SemPermissao,
  testar,
} from "./lembrete";
import { Campo, Folha } from "./pecas";
import { inicioDoPlano } from "./plano";
import { diaLongo } from "./textos";

const TEXTOS: Record<Qual, { titulo: string; explica: string; ligar: string; guarda: string }> = {
  dia: {
    titulo: "Lembrete diário",
    explica:
      "Um toque por dia, só com o que ainda estiver em aberto: o misogi, os hábitos e as metas do dia. Fez tudo antes? O dia fica em silêncio.",
    ligar: "Ligar o lembrete",
    guarda:
      "O servidor guarda só o endereço de notificação deste aparelho, o horário, o fuso e o último dia em que você completou tudo. Suas metas e textos não saem daqui.",
  },
  plano: {
    titulo: "Aviso do estudo",
    explica:
      "Um toque por dia, do começo ao fim do plano, com a missão de hoje e o andamento. Já cumpriu? O dia fica em silêncio. Com este aviso ligado, o lembrete diário deixa de falar do plano.",
    ligar: "Ligar o aviso",
    guarda:
      "Para este aviso, o servidor guarda o endereço de notificação deste aparelho, o horário, o fuso, o primeiro e o último dia do plano e o último dia em que você cumpriu a missão.",
  },
};

export function FolhaLembrete({
  qual,
  estado,
  hoje,
  fechar,
}: {
  qual: Qual;
  estado: Estado;
  hoje: Dia;
  fechar: () => void;
}) {
  const t = TEXTOS[qual];
  const [lembrete, setLembrete] = useState(() => lerLembrete(qual));
  const [hora, setHora] = useState(lembrete?.hora ?? HORA_PADRAO[qual]);
  const [chave, setChave] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const falta = oQueFalta();
  const ligado = lembrete?.situacao === "ligado";
  // Com o dia completo, o próximo lembrete é o de amanhã.
  const doDia = paraOLembrete(estado);
  const recado =
    qual === "dia"
      ? notificacaoDoDia(doDia, diaCompleto(doDia, hoje) ? somarDias(hoje, 1) : hoje)
      : Object.values(avisosDoPlano(estado, hoje))[0];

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
    <Folha titulo={t.titulo} fechar={fechar}>
      <p>{t.explica}</p>
      {recado && (
        <div class="previa">
          <b>{recado.titulo}</b>
          <span>{recado.corpo}</span>
        </div>
      )}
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
            onClick={() => {
              const perto = horarioPerto(hora, qual);
              if (perto) return setErro(`O outro aviso toca às ${perto}. Deixe pelo menos uma hora entre os dois.`);
              fazer(async () => {
                setLembrete(await ligar(qual, estado, hora, chave as string));
                await atualizar(estado, hoje).catch(() => {});
                const inicio = qual === "plano" && estado.plano ? inicioDoPlano(estado.plano) : hoje;
                return `Combinado. Todo dia às ${hora}${inicio > hoje ? `, a partir de ${diaLongo(inicio)}` : ""}.`;
              });
            }}
          >
            {ligado ? (hora === lembrete?.hora ? `Ligado, às ${hora}` : "Mudar o horário") : t.ligar}
          </button>
          {ligado && (
            <div class="acoes">
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  fazer(async () => {
                    await testar(lembrete, qual);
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
                    setLembrete(await desligar(lembrete, qual));
                    await atualizar(estado, hoje).catch(() => {});
                    return "Desligado.";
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
        {aviso || t.guarda}
      </p>
    </Folha>
  );
}
