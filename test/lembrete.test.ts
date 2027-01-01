import { expect, test } from "vitest";
import { autorizacao, diaNoFuso, enderecoValido, lerLembrete, novasChaves, proximoEnvio } from "../servidor/push";
import { checarDoDia, diaCompleto, intervalo, marcarMisogi, novoEstado } from "../src/dominio";
import { notificacaoDoDia, recadoDoDia, recadosAdiante } from "../src/encorajar";

const base = novoEstado(2027, { titulo: "Ler", motivo: "Porque sim", alvo: 30, unidade: "livros" });
const ano = intervalo("2027-01-01", "2027-12-31");

test("nenhum recado cobra, sobra marcador ou passa do tamanho de uma notificação", () => {
  const estados = [base, [...ano].slice(0, 40).reduce(marcarMisogi, base), marcarMisogi(base, "2027-01-01")];
  for (const e of estados)
    for (const d of ano) {
      const { titulo, corpo } = recadoDoDia(e, d);
      expect(titulo).toMatch(/^Dia \d+ de 365$/);
      expect(corpo.length).toBeLessThan(140);
      expect(corpo).not.toMatch(/[{}]|undefined|falhou|perdeu|esqueceu|atrasad|quebrou|deveria/i);
    }
});
test("o recado muda de um dia para o outro e acompanha o caminho", () => {
  const seguidos = ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06"];
  const e = seguidos.reduce(marcarMisogi, base);
  expect(recadoDoDia(e, "2027-01-07").corpo).toContain("fecha 7 dias seguidos");
  expect(recadoDoDia(e, "2027-01-20").corpo).not.toBe(recadoDoDia(e, "2027-01-21").corpo);
  expect(recadoDoDia(marcarMisogi(e, "2027-01-07"), "2027-01-07").corpo).toContain("7 dias seguidos");
});
test("deixa recados só para dias do ano do desafio", () => {
  expect(Object.keys(recadosAdiante(base, "2027-12-30"))).toEqual(["2027-12-30", "2027-12-31"]);
});

const as = (iso: string) => Date.parse(iso);
test("toca na hora da pessoa: hoje se ainda não passou, senão amanhã", () => {
  const l = { hora: "20:00", fuso: "America/Fortaleza" };
  expect(proximoEnvio(as("2027-01-01T22:59:00Z"), l)).toBe(as("2027-01-01T23:00:00Z"));
  expect(proximoEnvio(as("2027-01-01T23:00:00Z"), l)).toBe(as("2027-01-02T23:00:00Z"));
  // 1h UTC do dia 2 ainda é dia 1 em Fortaleza
  expect(proximoEnvio(as("2027-01-02T01:00:00Z"), l)).toBe(as("2027-01-02T23:00:00Z"));
  expect(diaNoFuso(as("2027-01-02T01:00:00Z"), l.fuso)).toBe("2027-01-01");
});
test("segue a hora local quando o horário de verão muda", () => {
  const l = { hora: "08:00", fuso: "America/New_York" };
  expect(proximoEnvio(as("2027-03-13T14:00:00Z"), l)).toBe(as("2027-03-14T12:00:00Z"));
});
test("só aceita serviços de push conhecidos e horários que existem", () => {
  expect(enderecoValido("https://web.push.apple.com/abc")).toBe(true);
  expect(enderecoValido("https://exemplo.com/?x=.push.apple.com")).toBe(false);
  expect(enderecoValido("https://push.apple.com.exemplo.com/")).toBe(false);
  expect(enderecoValido("http://web.push.apple.com/abc")).toBe(false);
  const ok = { endereco: "https://web.push.apple.com/abc", hora: "20:00", fuso: "America/Fortaleza" };
  expect(lerLembrete(ok)).toEqual(ok);
  expect(lerLembrete({ ...ok, hora: "24:00" })).toBeNull();
  expect(lerLembrete({ ...ok, fuso: "Marte/Base" })).toBeNull();
});
test("a assinatura confere com a chave pública e vale menos de um dia", async () => {
  const chaves = await novasChaves();
  const agora = as("2027-01-01T23:00:00Z");
  const valor = await autorizacao("https://web.push.apple.com/abc", chaves, "https://app.exemplo", agora);
  const [, t = "", k = ""] = /^vapid t=(.+), k=(.+)$/.exec(valor) ?? [];
  const bytes = (x: string) => Uint8Array.from(Buffer.from(x, "base64url"));
  const [topo = "", corpo = "", assinatura = ""] = t.split(".");
  const curva = { name: "ECDSA", namedCurve: "P-256" };
  const publica = await crypto.subtle.importKey("raw", bytes(k), curva, false, ["verify"]);
  const dados = new TextEncoder().encode(`${topo}.${corpo}`);
  const certo = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publica, bytes(assinatura), dados);
  expect(certo).toBe(true);
  const { aud, exp, sub } = JSON.parse(Buffer.from(corpo, "base64url").toString());
  expect({ aud, sub }).toEqual({ aud: "https://web.push.apple.com", sub: "https://app.exemplo" });
  expect(exp - agora / 1000).toBeLessThan(86_400);
});

const meta = (id: string, texto: string, area: "misogi" | "financeiro" | null = null, ate: string | null = null) => ({
  id,
  area,
  texto,
  desde: "2027-01-01",
  ate,
  feitas: [],
});
test("a notificação diz o que está em aberto e o dia só fica completo sem nada faltando", () => {
  const d = "2027-01-05";
  const e = { ...base, doDia: [meta("a", "Ler 10 páginas", "misogi"), meta("b", "Anotar gastos.", "financeiro")] };
  expect(notificacaoDoDia(e, d).corpo).toContain("Também para hoje: Ler 10 páginas e Anotar gastos.");
  // A meta ligada ao misogi marca o dia dele.
  const meio = checarDoDia(e, "a", d);
  expect(meio.diasMisogi).toEqual([d]);
  expect(diaCompleto(meio, d)).toBe(false);
  expect(notificacaoDoDia(meio, d).corpo).toContain("Anotar gastos.");
  expect(notificacaoDoDia(meio, d).corpo).not.toContain("Ler 10");
  const fim = checarDoDia(meio, "b", d);
  expect(diaCompleto(fim, d)).toBe(true);
  expect(diaCompleto(fim, "2027-01-06")).toBe(false);
  expect(checarDoDia(fim, "a", d).diasMisogi).toEqual([d]);
});
test("as metas de um período só entram no último dia dele", () => {
  const m = (periodo: string) => ({
    id: periodo,
    area: null,
    periodo,
    texto: "Poupar",
    feita: false,
    meses: [],
    desde: 1,
  });
  const metas = ["mes-1", "mes-3", "trimestre-1", "ano-1"].map(m);
  const e = { ...base, metas, diasMisogi: ["2027-01-30", "2027-01-31", "2027-03-31"] };
  expect(diaCompleto(e, "2027-01-30")).toBe(true);
  expect(diaCompleto(e, "2027-01-31")).toBe(false);
  expect(notificacaoDoDia(e, "2027-01-31").corpo).toBe("Para encerrar hoje: 1 meta do mês.");
  expect(notificacaoDoDia(e, "2027-03-31").corpo).toBe("Para encerrar hoje: 1 meta do mês, 1 meta do trimestre.");
});
test("nomes longos não estouram a notificação", () => {
  const doDia = ["a", "b", "c", "d"].map((id) => meta(id, "palavra ".repeat(15)));
  for (const d of ano) expect(notificacaoDoDia({ ...base, doDia }, d).corpo.length).toBeLessThan(260);
});
