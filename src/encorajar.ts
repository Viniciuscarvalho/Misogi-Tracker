import {
  correnteMisogi,
  type Dia,
  diaDaSemana,
  diaDoAno,
  diasNoAno,
  type Estado,
  emAberto,
  fezMisogi,
  limitarAoAno,
  somarDias,
} from "./dominio";
import { paraCompensar, placarDaSemana, sequencia, venceu } from "./jogo";
import { doDiaNoPlano, fimDoPlano, inicioDoPlano, semanaDe } from "./plano";
import { contar, SEMANA } from "./textos";

export interface Recado {
  titulo: string;
  corpo: string;
}

// Regras da voz: uma frase curta, de quem torce junto. Nunca cobra, nunca conta o que faltou, nunca usa culpa.
const COMECO = [
  "O primeiro risco é o mais simples: faça um pouco e marque.",
  "Todo ano grande começa com um dia pequeno. Pode ser este.",
  "Cinco minutos já abrem o caminho.",
];
const SEGUNDO = [
  "Ontem você apareceu. Com hoje, já são dois seguidos.",
  "O segundo dia é o que transforma vontade em hábito.",
  "Ontem deu certo. Repita só um pedaço.",
];
const CORRENTE = [
  "{n} dias seguidos. Hoje pode ser o próximo.",
  "Não precisa ser bonito, só precisa ser hoje.",
  "Um risco por dia e a parede vai enchendo. Falta o de hoje.",
  "A turma está com você. Mais um?",
  "O que cabe em dez minutos? Comece por aí.",
  "Você fez isso {n} dias seguidos. Já sabe o caminho.",
  "Dia cheio? O pequeno também conta.",
  "O portal está lá no alto, e o degrau de hoje está aqui.",
  "É assim que se faz um misogi: um dia comum de cada vez.",
  "Faça a versão mais curta. Ela vale inteira.",
  "Dezembro vai gostar do que você fizer hoje.",
];
const VOLTA = [
  "O caminho continua no mesmo lugar. Que tal um passo hoje?",
  "Ninguém faz um ano perfeito. Hoje é um bom dia para voltar.",
  "Recomeçar também é treino, e um passo pequeno basta.",
  "{t} já são seus. Hoje pode somar mais um.",
  "A turma guardou o seu lugar.",
  "Só o de hoje. O resto do ano espera.",
];
const FEITO = [
  "Mais um risco na parede. Até amanhã.",
  "Está marcado. Esse dia já é seu.",
  "Você apareceu hoje. É isso que conta.",
  "Feito. O caminho ficou um dia mais curto.",
];
const MARCOS = [7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365];

/** O recado do dia. Muda a cada dia e conforme o caminho, mas é sempre o mesmo dentro do mesmo dia. */
export function recadoDoDia(e: Estado, dia: Dia): Recado {
  const numero = diaDoAno(dia);
  const titulo = `Dia ${numero} de ${diasNoAno(e.ano)}`;
  const sortear = (frases: string[]) => frases[numero % frases.length] as string;
  const n = correnteMisogi(e, dia);
  const total = e.diasMisogi.length;

  let corpo: string;
  if (fezMisogi(e, dia)) corpo = MARCOS.includes(n) ? `${n} dias seguidos. Que marca.` : sortear(FEITO);
  else if (total === 0) corpo = sortear(COMECO);
  else if (MARCOS.includes(n + 1)) corpo = `Hoje você fecha ${n + 1} dias seguidos. Vale um passo pequeno.`;
  else if (e.misogi.motivo && numero % 9 === 0)
    corpo = `Você escreveu por que isso importa: “${curto(e.misogi.motivo)}”`;
  else if (n === 1) corpo = sortear(SEGUNDO);
  else if (n > 1) corpo = sortear(CORRENTE);
  else corpo = sortear(VOLTA);
  return { titulo, corpo: corpo.replace("{n}", String(n)).replace("{t}", contar(total, "dia", "dias")) };
}

const curto = (t: string, limite = 110) => (t.length > limite ? `${t.slice(0, limite - 1).trimEnd()}…` : t);

const NOME = { semana: "da semana", mes: "do mês", trimestre: "do trimestre", semestre: "do semestre", ano: "do ano" };
const SO_ITENS = [
  "O misogi de hoje está feito. Se couber mais um passo: {i}.",
  "O principal já foi. Ainda dá tempo de: {i}.",
  "Misogi marcado. Para fechar o dia: {i}.",
];

/** A notificação do dia: o recado do misogi e o que mais está em aberto, com os nomes que a pessoa deu. */
export function notificacaoDoDia(e: Estado, dia: Dia): Recado {
  const { titulo, corpo } = recadoDoDia(e, dia);
  const { misogi, itens, encerram } = emAberto(e, dia);
  const nomes = itens.slice(0, 2).map((t) => curto(t.replace(/[.\s]+$/, ""), 40));
  const lista = itens.length > 2 ? `${nomes.join(", ")} e mais ${itens.length - 2}` : nomes.join(" e ");
  const frases: string[] = [];
  if (misogi || (itens.length === 0 && encerram.length === 0)) frases.push(corpo);
  if (itens.length > 0)
    frases.push(
      misogi
        ? `Também para hoje: ${lista}.`
        : (SO_ITENS[diaDoAno(dia) % SO_ITENS.length] as string).replace("{i}", () => lista),
    );
  if (encerram.length > 0) {
    const partes = encerram.map(({ tipo, quantas }) => `${contar(quantas, "meta", "metas")} ${NOME[tipo]}`);
    frases.push(`Para encerrar hoje: ${partes.join(", ")}.`);
  }
  return { titulo, corpo: frases.join(" ") };
}

/** Os recados dos próximos dias, para a notificação ter texto mesmo sem o app ser aberto. */
export function recadosAdiante(e: Estado, hoje: Dia, quantos = 120): Record<Dia, Recado> {
  const recados: Record<Dia, Recado> = {};
  for (let i = 0; i < quantos; i++) {
    const d = somarDias(hoje, i);
    if (limitarAoAno(d, e.ano) === d) recados[d] = notificacaoDoDia(e, d);
  }
  return recados;
}

/** O aviso da manhã: a missão do dia e, quando dá para saber, o que ela muda no jogo. */
export function avisoDoPlano(e: Estado, dia: Dia, hoje: Dia): Recado | null {
  const { plano } = e;
  const doDia = plano && doDiaNoPlano(plano, dia);
  if (!plano || !doDia) return null;
  const i = semanaDe(plano, dia);
  const missao = curto((doDia.texto.split(/\. /)[0] as string).replace(/\.$/, ""), 130);
  const frases = [`${missao}.`];
  const { jogo } = plano;
  const fase = plano.fases.find((f) => f.inicio <= dia && dia <= f.fim);
  const nome = fase?.nome || fase?.titulo;
  if (jogo && fase?.chefao && !venceu(e, fase) && dia >= somarDias(fase.fim, -2))
    frases.push(`É a reta final da fase ${nome}: o chefão espera você até domingo.`);
  // De depois de amanhã em diante o andamento ainda vai mudar: aí o aviso fala só da missão.
  else if (jogo && doDia.pontos > 0 && dia <= somarDias(hoje, 1)) {
    const { pontos, passou } = placarDaSemana(plano, i);
    const { seguidos } = sequencia(plano, dia);
    const devida = paraCompensar(plano, dia).at(-1);
    if (passou) frases.push("A semana já passou, e esta é por sua conta.");
    else if (pontos + doDia.pontos >= jogo.passa) frases.push("Com esta, você passa de semana.");
    else if (devida && [0, 6].includes(diaDaSemana(dia)))
      frases.push(`Se sobrar tempo, a missão de ${SEMANA[diaDaSemana(devida.dia)]} ainda vale os pontos dela.`);
    else if (seguidos > 1) frases.push(`${seguidos} dias seguidos. Este pode ser o próximo.`);
    else frases.push(`Vale ${contar(doDia.pontos, "ponto", "pontos")}.`);
  }
  return { titulo: `${plano.titulo}, semana ${i + 1} de ${plano.semanas.length}`, corpo: frases.join(" ") };
}

export function avisosDoPlano(e: Estado, hoje: Dia): Record<Dia, Recado> {
  const avisos: Record<Dia, Recado> = {};
  if (!e.plano) return avisos;
  const inicio = inicioDoPlano(e.plano);
  for (let d = hoje > inicio ? hoje : inicio; d <= fimDoPlano(e.plano); d = somarDias(d, 1)) {
    const a = avisoDoPlano(e, d, hoje);
    if (a) avisos[d] = a;
  }
  return avisos;
}
