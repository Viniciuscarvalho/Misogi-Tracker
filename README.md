# Misogi Tracker

App pessoal para viver um Misogi por ano: um desafio anual, um hábito novo por trimestre com mínimo viável e uma
mini-aventura a cada dois meses. É um web app que se instala na Tela de Início do iPhone e abre sem internet.

## Como rodar

```sh
npm install
npm run dev
```

## Pronto quer dizer

```sh
sh factory/check.sh --area tudo
```

O projeto usa a fábrica [Salt](https://github.com/Viniciuscarvalho/Salt). Veja [factory/README.md](factory/README.md).

## Publicar

O app fica em https://misogi-tracker.viniciuscarvalho789.workers.dev. Com a credencial do Cloudflare em `CLOUDFLARE_API_TOKEN` e a conta em `CLOUDFLARE_ACCOUNT_ID`:

```sh
npm run publicar
```

O comando testa, compila, junta tudo num único Worker (`publicar/worker.mjs`) e publica. Os dados continuam só no aparelho.

## Onde está cada coisa

| Arquivo | O que tem |
| --- | --- |
| `src/dominio.ts` | As regras, sem tela e sem relógio: corrente, mínimo viável, períodos, validação dos dados |
| `src/armazem.ts` | Gravação no aparelho |
| `src/personagens.tsx` | Os quatro personagens e os desenhos das aventuras, em SVG |
| `src/telas/` | Hoje, Metas, Misogi, Aventuras e a montagem do ano |
| `docs/spec.md` | O que o app faz e os critérios de sucesso |
| `docs/visual.md` | Cores, tipografia e referências do Mobbin |

Os dados ficam só no aparelho. Em Misogi, "Cópia de segurança dos dados" salva e restaura um arquivo.
