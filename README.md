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

O comando testa, compila, junta tudo num único Worker (`publicar/worker.mjs`) e publica.

## Lembrete diário

Quem liga o lembrete no app recebe uma notificação por dia, só se ainda houver algo em aberto no dia: misogi, hábitos, metas do dia e, no último dia de um período, as metas dele. Cada aparelho tem um Durable Object com o próprio despertador (`servidor/index.ts`). O push sai vazio e o texto (`src/encorajar.ts`) é montado no aparelho. O servidor guarda o endereço de notificação, o horário, o fuso e o último dia completo. Desligar apaga tudo.

## Onde está cada coisa

| Arquivo | O que tem |
| --- | --- |
| `src/dominio.ts` | As regras, sem tela e sem relógio: corrente, mínimo viável, períodos, validação dos dados |
| `src/armazem.ts` | Gravação no aparelho |
| `src/personagens.tsx` | Os quatro personagens e os desenhos das aventuras, em SVG |
| `servidor/` | O Worker: entrega o app e manda o lembrete |
| `src/telas/` | Hoje, Metas, Misogi, Aventuras e a montagem do ano |
| `docs/spec.md` | O que o app faz e os critérios de sucesso |
| `docs/visual.md` | Cores, tipografia e referências do Mobbin |

Desafio, hábitos e metas ficam só no aparelho. Em Misogi, "Cópia de segurança dos dados" salva e restaura um arquivo.
