/** A semana do plano como uma subida: um degrau por missão, com a turma subindo e o chefão no alto. */
import { useRef, useState } from "preact/hooks";
import { type Dia, diaDaSemana, type Estado, somarDias } from "./dominio";
import { placarDaSemana, sequencia } from "./jogo";
import { Daruma, Heroi } from "./personagens";
import { contar, SEMANA } from "./textos";

type PlanoNoApp = NonNullable<Estado["plano"]>;
const L = 335;
const A = 212;
const BASE = 30;
/** O chão antes do primeiro degrau, de onde a turma parte. */
const PARTIDA = 46;

// A turma fala curto, torce junto e nunca cobra.
const CONVERSA = [
  "Eu subo quando você sobe.",
  "Um degrau baixo também é um degrau.",
  "Devagar também chega lá em cima.",
  "Errar faz parte da subida.",
  "Estou com a mochila pronta.",
];
const nomeDo = (d: Dia) => SEMANA[diaDaSemana(d)] as string;

/** O que quem sobe diz, pelo que acabou de acontecer ou pelo momento da semana. */
export function falaDaSemana(p: PlanoNoApp, i: number, hoje: Dia): string {
  const { dias, passou } = placarDaSemana(p, i);
  const primeiro = dias[0]?.dia ?? hoje;
  const ultimo = dias.at(-1)?.dia ?? hoje;
  if (hoje < primeiro)
    return i === 0
      ? `A subida começa ${nomeDo(primeiro)}. Toque num degrau para espiar.`
      : "Esta subida ainda vem. Toque num degrau para espiar.";
  if (hoje > ultimo) return passou ? "Esta semana é nossa." : p.jogo?.repetir || "Dá para voltar aqui quando quiser.";
  if (dias.every((d) => d.feito)) return "Chegamos ao topo. Semana inteira!";
  const agora = dias.find((d) => d.dia === hoje);
  if (agora?.feito) return passou ? "Passamos de semana. O resto é bônus." : "Degrau de hoje: feito. Bom trabalho.";
  const ontem = somarDias(hoje, -1);
  if (sequencia(p, hoje).salvos.includes(ontem))
    return `Uma vida segurou a sequência. O degrau de ${nomeDo(ontem)} espera por nós.`;
  if (hoje === ultimo) return "O chefão da semana está logo ali. Vamos?";
  return agora
    ? `O degrau de hoje vale ${contar(agora.pontos, "ponto", "pontos")}. Vamos?`
    : "Hoje é dia de descansar.";
}

export function CenaDaSemana({ plano, i, hoje, fase }: { plano: PlanoNoApp; i: number; hoje: Dia; fase: number }) {
  const { dias, total, passou } = placarDaSemana(plano, i);
  const { salvos } = sequencia(plano, hoje);
  const [dito, setDito] = useState<string | null>(null);
  const [doChefe, setDoChefe] = useState(false);
  const [toques, setToques] = useState(0);
  const [balanco, setBalanco] = useState(0);
  // Um degrau antigo que acabou de ser cumprido merece a própria frase.
  const antes = useRef(dias);
  const novo = dias.find((d, k) => d.feito && !antes.current[k]?.feito);
  if (novo) {
    antes.current = dias;
    setDito(novo.dia < hoje ? `Compensado! O degrau de ${nomeDo(novo.dia)} voltou a ser nosso.` : null);
  } else if (dias.some((d, k) => !d.feito && antes.current[k]?.feito)) {
    antes.current = dias;
    setDito(null);
  }

  const passo = (L - PARTIDA) / dias.length;
  let soma = 0;
  const degraus = dias.map((d, k) => {
    soma += d.pontos;
    return { ...d, x: PARTIDA + k * passo, alto: BASE + (soma / total) * 96 };
  });
  const ultimo = dias.length - 1;
  const cheguei = dias.findLastIndex((d) => d.feito);
  const venceu = !!dias[ultimo]?.feito;
  // O último degrau é do chefão: quem vence comemora ao lado.
  const lugar = Math.min(Math.max(cheguei, 0), Math.max(ultimo - 1, 0));
  const chao = cheguei < 0 ? 0 : (degraus[lugar]?.alto ?? 0);
  const topo = degraus[ultimo];
  const meio = cheguei < 0 ? PARTIDA / 2 : PARTIDA + lugar * passo + passo / 2;
  const falar = (texto: string, chefe = false) => {
    setDito(texto);
    setDoChefe(chefe);
  };
  const em = (x: number, de: number) => `${(x / de) * 100}%`;
  return (
    <div class="subida">
      <div class="balao" style={{ "--de": em(doChefe && dito ? L - passo / 2 : meio, L) }}>
        <p aria-live="polite">{dito ?? falaDaSemana(plano, i, hoje)}</p>
      </div>
      <div class="palco">
        <svg viewBox={`0 0 ${L} ${A}`} aria-hidden="true">
          <path class="partida" d={`M0 ${A - 1.5}H${PARTIDA}`} />
          {degraus.map((d, k) => (
            <g key={d.dia} class={d.feito ? "degrau feito" : d.dia === hoje ? "degrau agora" : "degrau"}>
              <path
                d={`M${d.x + 1.5} ${A - 1.5}V${A - d.alto}H${d.x + passo - (k === ultimo ? 1.5 : 0)}V${A - 1.5}Z`}
              />
              <text x={d.x + passo / 2} y={A - 10} text-anchor="middle">
                {nomeDo(d.dia)[0]?.toUpperCase()}
              </text>
              {salvos.includes(d.dia) && (
                <path
                  class="salvo"
                  transform={`translate(${d.x + passo / 2 - 9} ${A - d.alto - 20}) scale(0.75)`}
                  d="M12 20L4.5 12.5A4.6 4.6 0 0 1 12 7.2A4.6 4.6 0 0 1 19.5 12.5Z"
                />
              )}
            </g>
          ))}
        </svg>
        {degraus.map((d) => (
          <button
            type="button"
            key={d.dia}
            class="toque"
            style={{ left: em(d.x, L), width: em(passo, L) }}
            aria-label={`${nomeDo(d.dia)}, ${contar(d.pontos, "ponto", "pontos")}${d.feito ? ", feita" : ""}. Ver a missão`}
            onClick={() => {
              const texto = plano.missoes.find((m) => m.dia === d.dia)?.texto.split(/\. /)[0];
              falar(
                `${(nomeDo(d.dia)[0] as string).toUpperCase()}${nomeDo(d.dia).slice(1)}, ${d.pontos} pontos: ${texto}`,
              );
            }}
          />
        ))}
        {topo && (
          <button
            type="button"
            class="chefe"
            aria-label="Cutucar o chefão da semana"
            style={{ bottom: em(topo.alto, A), width: em(passo, L) }}
            onClick={() => {
              setBalanco(balanco + 1);
              falar(
                venceu
                  ? "Vencido, com os dois olhos pintados."
                  : "Cai sete vezes, levanta oito. Espero você no último degrau.",
                true,
              );
            }}
          >
            <span key={balanco} class={balanco > 0 ? "balanco" : undefined}>
              <Daruma olhos={venceu ? 2 : 1} />
            </span>
          </button>
        )}
        <button
          type="button"
          class="heroi"
          aria-label="Conversar com a turma"
          style={{ left: em(meio, L), bottom: em(chao, A) }}
          onClick={() => {
            falar(CONVERSA[toques % CONVERSA.length] as string);
            setToques(toques + 1);
          }}
        >
          <span key={`${cheguei}-${toques}`} class={cheguei >= 0 || toques > 0 ? "pulo" : undefined}>
            <Heroi n={fase} humor={passou || venceu ? "completo" : cheguei >= 0 ? "minimo" : "esperando"} />
          </span>
        </button>
      </div>
    </div>
  );
}
