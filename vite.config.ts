import { createHash } from "node:crypto";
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
      const versao = hash.digest("hex").slice(0, 10);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const CACHE = "misogi-${versao}";
const ARQUIVOS = ${JSON.stringify(arquivos)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("misogi-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("./")));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
`,
      });
    },
  };
}

export default defineConfig({ base: "./", plugins: [preact(), offline()] });
