// Embute o `dist/` num único Worker. Dispensa o envio separado de arquivos,
// que não funciona quando a credencial do Cloudflare é injetada por um proxy.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const TIPOS = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  png: "image/png",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};

// Formato do `_headers`: um caminho por bloco, com os cabeçalhos indentados.
const regras = [];
for (const linha of readFileSync("dist/_headers", "utf8").split("\n").filter(Boolean)) {
  if (!/^\s/.test(linha)) regras.push({ caminho: linha.trim(), cabecalhos: {} });
  else {
    const corte = linha.indexOf(":");
    regras.at(-1).cabecalhos[linha.slice(0, corte).trim()] = linha.slice(corte + 1).trim();
  }
}

const arquivos = {};
for (const item of readdirSync("dist", { recursive: true, withFileTypes: true })) {
  if (!item.isFile() || item.name === "_headers") continue;
  const local = `${item.parentPath}/${item.name}`;
  const caminho = local.replace(/^dist/, "");
  const tipo = TIPOS[item.name.split(".").pop()];
  if (!tipo) throw new Error(`Tipo de arquivo sem cabeçalho definido: ${local}`);
  const cabecalhos = {
    "Content-Type": tipo,
    "Cache-Control": caminho.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
  };
  for (const regra of regras) {
    if (regra.caminho === "/*" || regra.caminho === caminho) Object.assign(cabecalhos, regra.cabecalhos);
  }
  arquivos[caminho] = { cabecalhos, corpo: readFileSync(local).toString("base64") };
}

mkdirSync("build/worker", { recursive: true });
writeFileSync(
  "build/worker/index.js",
  `const arquivos = ${JSON.stringify(arquivos)};
export default {
  async fetch(pedido) {
    if (pedido.method !== "GET" && pedido.method !== "HEAD") return new Response(null, { status: 405 });
    const { pathname } = new URL(pedido.url);
    const arquivo = Object.hasOwn(arquivos, pathname) ? arquivos[pathname] : pathname === "/" && arquivos["/index.html"];
    if (!arquivo) return new Response("Não encontrado", { status: 404 });
    const corpo = pedido.method === "HEAD" ? null : Uint8Array.from(atob(arquivo.corpo), (c) => c.charCodeAt(0));
    return new Response(corpo, { headers: arquivo.cabecalhos });
  },
};
`,
);
console.log(`${Object.keys(arquivos).length} arquivos em build/worker/index.js`);
