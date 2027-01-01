import { type Dia, diaCompleto, type Estado } from "./dominio";
import { recadosAdiante } from "./encorajar";

/** O lembrete diário deste aparelho. Não faz parte do Estado: uma cópia restaurada em outro lugar não o liga lá. */
export interface Lembrete {
  id: string;
  hora: string;
  situacao: "ligado" | "desligado" | "dispensado";
}

const CHAVE = "misogi.lembrete.v1";
export const HORA_PADRAO = "20:30";

export function lerLembrete(): Lembrete | null {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    return l && typeof l.id === "string" && typeof l.hora === "string" ? l : null;
  } catch {
    return null;
  }
}
export const guardarLembrete = (l: Lembrete) => localStorage.setItem(CHAVE, JSON.stringify(l));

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

async function assinar(l: Lembrete, chave: string | null) {
  const { pushManager } = await navigator.serviceWorker.ready;
  const assinatura =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: emBytes(chave ?? (await buscarChave())),
    }));
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  await pedir(`${l.id}/ligar`, { endereco: assinatura.endpoint, hora: l.hora, fuso });
}

export class SemPermissao extends Error {}

/** Precisa ser chamada direto do toque: o iPhone só pergunta sobre notificações nessa hora. */
export async function ligar(hora: string, chave: string): Promise<Lembrete> {
  if ((await Notification.requestPermission()) !== "granted") throw new SemPermissao();
  const l: Lembrete = { id: lerLembrete()?.id ?? crypto.randomUUID(), hora, situacao: "ligado" };
  await assinar(l, chave);
  guardarLembrete(l);
  return l;
}

export async function desligar(l: Lembrete): Promise<Lembrete> {
  // Primeiro o aparelho: mesmo sem internet para avisar o servidor, nada mais chega aqui.
  const assinatura = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  await assinatura?.unsubscribe();
  const novo: Lembrete = { ...l, situacao: "desligado" };
  guardarLembrete(novo);
  await pedir(`${l.id}/apagar`).catch(() => {});
  return novo;
}

export class Recusado extends Error {}

export async function testar(l: Lembrete): Promise<void> {
  const { status, motivo } = await (await pedir(`${l.id}/teste`)).json();
  if (status < 200 || status >= 300) throw new Recusado(`${status} ${motivo ?? ""}`.trim());
}

/** Ao abrir o app, confirma a assinatura: o sistema pode tê-la trocado. */
export async function reafirmar() {
  const l = lerLembrete();
  if (l?.situacao === "ligado" && podeLembrar() && Notification.permission === "granted") await assinar(l, null);
}

let ultima: Promise<unknown> = Promise.resolve();

/** Deixa os próximos recados no aparelho e conta ao servidor só se o dia está completo. Uma por vez: a última vale. */
export function atualizar(estado: Estado, hoje: Dia): Promise<void> {
  const esta = ultima.then(() => enviarDia(estado, hoje));
  ultima = esta.catch(() => {});
  return esta;
}
async function enviarDia(estado: Estado, hoje: Dia) {
  const l = lerLembrete();
  if (l?.situacao !== "ligado") return;
  const gaveta = await caches.open("lembrete");
  await gaveta.put("./recados", Response.json(recadosAdiante(estado, hoje)));
  await pedir(`${l.id}/dia`, { dia: diaCompleto(estado, hoje) ? hoje : null });
}
