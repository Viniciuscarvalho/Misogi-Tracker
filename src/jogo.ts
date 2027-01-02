/** O jogo do plano: pontos por missão, sequência com vidas e um prêmio por fase. Tudo sai dos checks. */
import { type Dia, type Estado, somarDias } from "./dominio";
import { type Fase, idDaRotina, idNasMetas, type Missao, type Plano } from "./plano";

type PlanoNoApp = NonNullable<Estado["plano"]>;
const fez = (p: PlanoNoApp, d: Dia) => p.feitos.includes(idDaRotina(d));

/** As missões de uma semana, com os pontos ganhos e os que dava para ganhar. */
export function placarDaSemana(p: PlanoNoApp, i: number) {
  const s = p.semanas[i];
  const dias = p.missoes
    .filter((m) => s && m.pontos > 0 && s.inicio <= m.dia && m.dia <= s.fim)
    .map((m) => ({ dia: m.dia, pontos: m.pontos, feito: fez(p, m.dia) }));
  const somar = (l: typeof dias) => l.reduce((t, d) => t + d.pontos, 0);
  const pontos = somar(dias.filter((d) => d.feito));
  return { dias, pontos, total: somar(dias), passou: !!p.jogo && dias.length > 0 && pontos >= p.jogo.passa };
}

/**
 * Os dias seguidos, as vidas que restam na fase e os dias que elas salvaram. Uma vida só é gasta para salvar uma sequência: sem sequência, não há o
 * que salvar. Hoje ainda em aberto não conta como dia perdido.
 */
export function sequencia(p: PlanoNoApp, hoje: Dia): { seguidos: number; vidas: number; salvos: Dia[] } {
  const cheias = p.jogo?.vidas ?? 0;
  const faseDe = (d: Dia) => p.fases.findIndex((f) => f.inicio <= d && d <= f.fim);
  let seguidos = 0;
  const salvos: Dia[] = [];
  let vidas = cheias;
  let fase = -1;
  const virar = (d: Dia) => {
    if (faseDe(d) === fase) return;
    fase = faseDe(d);
    vidas = cheias;
  };
  for (const { dia } of [...p.missoes].sort((a, b) => (a.dia < b.dia ? -1 : 1))) {
    if (dia > hoje) break;
    virar(dia);
    if (fez(p, dia)) seguidos++;
    else if (dia === hoje || seguidos === 0) continue;
    else if (vidas > 0) {
      vidas--;
      salvos.push(dia);
    } else seguidos = 0;
  }
  virar(hoje);
  return { seguidos, vidas, salvos };
}

/** As fases que têm chefão e, por isso, prêmio. */
export const fasesComPremio = (p: Plano): Fase[] => (p.jogo ? p.fases.filter((f) => f.chefao) : []);
export const venceu = (e: Estado, f: Fase): boolean => e.metas.some((m) => m.id === idNasMetas(f.chefao) && m.feita);

/** As missões dos últimos sete dias que ainda dá para compensar. Cumprida depois, a missão vale o mesmo. */
export const paraCompensar = (p: PlanoNoApp, hoje: Dia): Missao[] =>
  p.missoes.filter((m) => m.dia < hoje && m.dia >= somarDias(hoje, -7) && !fez(p, m.dia)).slice(-3);
