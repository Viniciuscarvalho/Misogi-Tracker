import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";

/** Gera o sw.js com a lista exata de arquivos do build, para o app abrir sem internet. */
function offline(): Plugin {
  return {
    name: "offline",
    apply: "build",
    generateBundle(_, bundle) {
      const arquivos = ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"];
      const hash = createHash("sha256");
      for (const [nome, item] of Object.entries(bundle)) {
        if (nome !== "index.html") arquivos.push(nome);
        hash.update(nome);
        hash.update(item.type === "chunk" ? item.code : item.source);
      }
      for (const nome of arquivos.slice(1, 5)) hash.update(readFileSync(`public/${nome}`));
      const versao = hash.digest("hex").slice(0, 10);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const CACHE = "misogi-${versao}";
// ignoreVary: o cabeçalho "Vary: Origin" do servidor faria o navegador ignorar o que está guardado.
const ARQUIVOS = ${JSON.stringify(arquivos)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    const velhos = nomes.filter((k) => k.startsWith("misogi-") && k !== CACHE);
    await Promise.all(velhos.map((k) => caches.delete(k)));
    await self.clients.claim();
    // Versões antigas do app não sabem se trocar: a página delas recarrega daqui, uma única vez.
    if (velhos.length > 0 && !nomes.includes("atualiza-sozinho"))
      for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
  })());
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    // Abre do aparelho na hora, mesmo com sinal fraco. A versão nova vale na abertura seguinte.
    e.respondWith(caches.match("./", { ignoreVary: true }).then((r) => r || fetch(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)));
});
// O push chega vazio. O texto do dia já está no aparelho, deixado pelo app na última abertura.
// Todo push precisa mostrar algo: o iPhone tira a permissão de quem recebe em silêncio.
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    let recado = { titulo: "Misogi", corpo: "Um passo pequeno hoje já conta." };
    let qual = "dia";
    try {
      const d = new Date();
      const dia = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
      const gaveta = await caches.open("lembrete");
      const avisos = (await (await gaveta.match("./avisos")).json()).sort((a, b) => (a.hora < b.hora ? -1 : 1));
      // São dois avisos e o push é vazio: vale o último horário que já passou, com um minuto de folga.
      const agora = new Date(d.getTime() + 60000).toTimeString().slice(0, 5);
      let aviso = avisos.filter((a) => a.hora <= agora).at(-1) || avisos.at(-1);
      const teste = await (await gaveta.match("./teste"))?.json();
      await gaveta.delete("./teste");
      if (teste && Date.now() < teste.ate) aviso = avisos.find((a) => a.qual === teste.qual) || aviso;
      qual = aviso.qual;
      recado = aviso.recados[dia] || Object.values(aviso.recados)[0] || recado;
    } catch {}
    await self.registration.showNotification(recado.titulo, { body: recado.corpo, icon: "icone-192.png", tag: "misogi-" + qual });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then(([aberto]) => (aberto ? aberto.focus() : self.clients.openWindow("./"))),
  );
});
`,
      });
    },
  };
}

export default defineConfig({ base: "./", plugins: [preact(), offline()] });
