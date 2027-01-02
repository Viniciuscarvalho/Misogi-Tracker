/** O protocolo do Web Push, sem rede e sem armazenamento. O envio vai vazio: o texto nasce no aparelho. */

export interface Lembrete {
  endereco: string;
  /** HH:MM no fuso da pessoa. */
  hora: string;
  fuso: string;
  /** O primeiro e o último dia em que o aviso vale. Sem eles, vale sempre. */
  desde?: string;
  ate?: string;
}
export interface Chaves {
  publica: string;
  privada: JsonWebKey;
}

const SERVICOS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/];

export function enderecoValido(x: unknown, hostDeTeste?: string): x is string {
  if (typeof x !== "string" || x.length > 1000 || !URL.canParse(x)) return false;
  const { protocol, host } = new URL(x);
  if (hostDeTeste && host === hostDeTeste) return true;
  return protocol === "https:" && SERVICOS.some((s) => s.test(host));
}

export function lerLembrete(x: unknown, hostDeTeste?: string): Lembrete | null {
  if (typeof x !== "object" || x === null) return null;
  const { endereco, hora, fuso, desde, ate } = x as Record<string, unknown>;
  if (!enderecoValido(endereco, hostDeTeste)) return null;
  if (typeof hora !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null;
  if (typeof fuso !== "string" || fuso.length > 60) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: fuso });
  } catch {
    return null;
  }
  if (desde === undefined && ate === undefined) return { endereco, hora, fuso };
  const dia = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  return dia(desde) && dia(ate) ? { endereco, hora, fuso, desde, ate } : null;
}

const DIA = 86_400_000;

/** O relógio de parede do fuso, lido como se fosse UTC. */
function parede(ms: number, fuso: string): number {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(ms);
  const n = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
}

export const diaNoFuso = (ms: number, fuso: string): string => new Date(parede(ms, fuso)).toISOString().slice(0, 10);

/** O próximo instante em que o relógio da pessoa marca a hora pedida, mesmo com mudança de horário de verão. */
export function proximoEnvio(agora: number, { hora, fuso }: Pick<Lembrete, "hora" | "fuso">): number {
  const [h = 0, m = 0] = hora.split(":").map(Number);
  const meiaNoite = Math.floor(parede(agora, fuso) / DIA) * DIA;
  for (let d = 0; ; d++) {
    const alvo = meiaNoite + d * DIA + (h * 60 + m) * 60_000;
    let t = alvo;
    for (let i = 0; i < 2; i++) t = alvo - (parede(t, fuso) - t);
    if (t > agora) return t;
  }
}

const b64 = (x: ArrayBuffer | Uint8Array | string): string => {
  const bytes = typeof x === "string" ? new TextEncoder().encode(x) : new Uint8Array(x);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
};

const CURVA = { name: "ECDSA", namedCurve: "P-256" };

export async function novasChaves(): Promise<Chaves> {
  const par = (await crypto.subtle.generateKey(CURVA, true, ["sign", "verify"])) as CryptoKeyPair;
  return {
    publica: b64((await crypto.subtle.exportKey("raw", par.publicKey)) as ArrayBuffer),
    privada: (await crypto.subtle.exportKey("jwk", par.privateKey)) as JsonWebKey,
  };
}

/** Assinatura VAPID (RFC 8292): prova ao serviço de push que o aviso veio deste app. */
export async function autorizacao(endereco: string, chaves: Chaves, contato: string, agora: number): Promise<string> {
  const corpo = [
    { typ: "JWT", alg: "ES256" },
    { aud: new URL(endereco).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: contato },
  ]
    .map((x) => b64(JSON.stringify(x)))
    .join(".");
  const chave = await crypto.subtle.importKey("jwk", chaves.privada, CURVA, false, ["sign"]);
  const assinatura = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    chave,
    new TextEncoder().encode(corpo),
  );
  return `vapid t=${corpo}.${b64(assinatura)}, k=${chaves.publica}`;
}
