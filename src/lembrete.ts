import { type Dia, diaCompleto, type Estado, fezDoPlano } from "./dominio";
import { avisosDoPlano, recadosAdiante } from "./encorajar";
import { fimDoPlano, idDaRotina, inicioDoPlano, tirarPlano } from "./plano";

/** O lembrete diário deste aparelho. Não faz parte do Estado: uma cópia restaurada em outro lugar não o liga lá. */
export interface Lembrete {
  id: string;
  hora: string;
  situacao: "ligado" | "desligado" | "dispensado";
}

/** Os dois avisos: o do dia, à noite, e o do plano, de manhã. Cada um liga, desliga e toca por conta própria. */
export type Qual = "dia" | "plano";
const CHAVES: Record<Qual, string> = { dia: "misogi.lembrete.v1", plano: "misogi.aviso-do-plano.v1" };
export const HORA_PADRAO: Record<Qual, string> = { dia: "20:30", plano: "07:00" };
const outro = (q: Qual): Qual => (q === "dia" ? "plano" : "dia");

export function lerLembrete(qual: Qual = "dia"): Lembrete | null {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVES[qual]) ?? "null");
    return l && typeof l.id === "string" && typeof l.hora === "string" ? l : null;
  } catch {
    return null;
  }
}
export const guardarLembrete = (l: Lembrete, qual: Qual = "dia") =>
  localStorage.setItem(CHAVES[qual], JSON.stringify(l));
export const ligado = (qual: Qual): boolean => lerLembrete(qual)?.situacao === "ligado";

/** Com o aviso do plano ligado, o do dia não fala do plano: a pessoa não recebe a mesma coisa duas vezes. */
export const paraOLembrete = (e: Estado): Estado => (ligado("plano") ? tirarPlano(e) : e);

const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
/** O texto é escolhido pelo horário em que o push chega, então os dois avisos precisam de distância. */
export function horarioPerto(hora: string, qual: Qual): string | null {
  const l = lerLembrete(outro(qual));
  if (l?.situacao !== "ligado") return null;
  const d = Math.abs(minutos(hora) - minutos(l.hora));
  return Math.min(d, 1440 - d) < 60 ? l.hora : null;
}

/** O que falta para ligar o lembrete neste aparelho, ou `null` se nada falta. */
export function oQueFalta(): string | null {
  const instalado = matchMedia("(display-mode: standalone)").matches || "standalone" in navigator === false;
  if (podeLembrar())
    return Notification.permission === "denied"
      ? "As notificações do Misogi estão bloqueadas. No iPhone, abra Ajustes, Notificações, Misogi e permita."
      : null;
  return instalado
    ? "Este aparelho não aceita notificações de apps da web. No iPhone, é preciso ter o iOS 16.4 ou mais novo."
    : "Abra o Misogi pelo ícone da Tela de Início. No Safari, o iPhone não permite notificações.";
}

export const podeLembrar = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const pedir = (caminho: string, corpo: unknown = null) =>
  fetch(`./lembrete/${caminho}`, { method: "POST", body: JSON.stringify(corpo) }).then((r) => {
    if (!r.ok) throw new Error(`lembrete ${r.status}`);
    return r;
  });

export const buscarChave = async (): Promise<string> => {
  const r = await fetch("./lembrete/chave");
  if (!r.ok) throw new Error(`chave ${r.status}`);
  return (await r.json()).publica;
};

const emBytes = (b64: string) =>
  Uint8Array.from(atob(b64.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function assinar(l: Lembrete, qual: Qual, estado: Estado, chave: string | null) {
  const { plano } = estado;
  if (qual === "plano" && !plano) return;
  const { pushManager } = await navigator.serviceWorker.ready;
  const assinatura =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: emBytes(chave ?? (await buscarChave())),
    }));
  // Fora do plano não há o que avisar, mesmo que o app fique dias sem abrir.
  const prazo = qual === "plano" && plano ? { desde: inicioDoPlano(plano), ate: fimDoPlano(plano) } : {};
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  await pedir(`${l.id}/ligar`, { endereco: assinatura.endpoint, hora: l.hora, fuso, ...prazo });
}

export class SemPermissao extends Error {}

/** Precisa ser chamada direto do toque: o iPhone só pergunta sobre notificações nessa hora. */
export async function ligar(qual: Qual, estado: Estado, hora: string, chave: string): Promise<Lembrete> {
  if ((await Notification.requestPermission()) !== "granted") throw new SemPermissao();
  const l: Lembrete = { id: lerLembrete(qual)?.id ?? crypto.randomUUID(), hora, situacao: "ligado" };
  await assinar(l, qual, estado, chave);
  guardarLembrete(l, qual);
  return l;
}

export async function desligar(l: Lembrete, qual: Qual): Promise<Lembrete> {
  const novo: Lembrete = { ...l, situacao: "desligado" };
  if (ligado(outro(qual))) {
    // O outro aviso usa a mesma assinatura: só o servidor pode calar este.
    await pedir(`${l.id}/apagar`);
    guardarLembrete(novo, qual);
    return novo;
  }
  // Primeiro o aparelho: mesmo sem internet para avisar o servidor, nada mais chega aqui.
  const assinatura = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  await assinatura?.unsubscribe();
  guardarLembrete(novo, qual);
  await pedir(`${l.id}/apagar`).catch(() => {});
  return novo;
}

export class Recusado extends Error {}

export async function testar(l: Lembrete, qual: Qual): Promise<void> {
  // O push chega vazio: este bilhete diz ao sw.js qual texto mostrar fora do horário.
  const gaveta = await caches.open("lembrete");
  await gaveta.put("./teste", Response.json({ qual, ate: Date.now() + 60_000 }));
  const { status, motivo } = await (await pedir(`${l.id}/teste`)).json();
  if (status < 200 || status >= 300) throw new Recusado(`${status} ${motivo ?? ""}`.trim());
}

/** Ao abrir o app, confirma a assinatura: o sistema pode tê-la trocado. */
export async function reafirmar(estado: Estado) {
  if (!podeLembrar() || Notification.permission !== "granted") return;
  for (const qual of ["dia", "plano"] as const) {
    const l = lerLembrete(qual);
    if (l?.situacao === "ligado") await assinar(l, qual, estado, null);
  }
}

let ultima: Promise<unknown> = Promise.resolve();

/** Deixa os próximos recados no aparelho e conta ao servidor só se o dia está completo. Uma por vez: a última vale. */
export function atualizar(estado: Estado, hoje: Dia): Promise<void> {
  const esta = ultima.then(() => enviarDia(estado, hoje));
  ultima = esta.catch(() => {});
  return esta;
}
async function enviarDia(estado: Estado, hoje: Dia) {
  const dia = lerLembrete("dia");
  let plano = lerLembrete("plano");
  // O plano saiu do app: o aviso dele sai junto.
  if (plano?.situacao === "ligado" && !estado.plano) plano = await desligar(plano, "plano");
  const avisos: { hora: string; qual: Qual; recados: object }[] = [];
  if (dia?.situacao === "ligado")
    avisos.push({ hora: dia.hora, qual: "dia", recados: recadosAdiante(paraOLembrete(estado), hoje) });
  if (plano?.situacao === "ligado")
    avisos.push({ hora: plano.hora, qual: "plano", recados: avisosDoPlano(estado, hoje) });
  if (avisos.length === 0) return;
  await (await caches.open("lembrete")).put("./avisos", Response.json(avisos));
  if (dia?.situacao === "ligado")
    await pedir(`${dia.id}/dia`, { dia: diaCompleto(paraOLembrete(estado), hoje) ? hoje : null });
  if (plano?.situacao === "ligado")
    await pedir(`${plano.id}/dia`, { dia: fezDoPlano(estado, idDaRotina(hoje)) ? hoje : null });
}
