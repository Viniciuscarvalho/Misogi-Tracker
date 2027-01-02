# Identidade visual

Base: a imagem "a turma da obra".

| Uso | Cor |
| --- | --- |
| Fundo | `#f4f2ee` |
| Campos e dia escolhido | `#ffffff` |
| Traço e texto | `#1a1a1a` |
| Destaque | `#175b45` |

## Tipografia

- **Dela Gothic One** nos títulos e números: gótica japonesa de cartaz, larga e pesada.
- **Zen Kaku Gothic New** no resto: gótica japonesa de texto, com os acentos do português.

## Ideias que seguram o visual

- **A turma cresce.** Cada trimestre traz um personagem. No chão do portal estão em cena só os hábitos do dia, e quem foi completo levanta os braços. Quem ainda não chegou é silhueta.
- **O portal é do misogi.** A etiqueta do hábito vem cheia e com o portal quando é do misogi; nas outras áreas, só contorno. Nenhum personagem usa o portal na roupa.
- **O ano é um caminho.** Trimestre, semestre e ano são trechos da mesma trilha, que sobe de janeiro até o portal. A cabeça marca hoje e as bandeiras marcam aventuras feitas.
- **Uma marca só.** Cheia é completo, meia é mínimo, ponto no centro é em parte, vazia é vazio. Muda a forma, não só a cor.
- **Cada área tem uma obra.** Portal, prédio, casa, árvore e reserva sobem peça por peça, em desenho a traço. É o gráfico do avanço: nada de porcentagem nem medalha.
- **Sem cartões.** Faixas de cor de ponta a ponta e linhas pretas separam os assuntos.

Revisado com os critérios da skill [impeccable](https://github.com/pbakaus/impeccable).

## A subida do plano

- A semana é uma escada: um degrau por missão, e a altura é o que ela vale. Verde é feito, branco é hoje, e o coração marca a falta que uma vida segurou.
- Cada fase tem alguém da turma, com a ferramenta do que se aprende nela. Quem sobe para no último degrau cumprido e só levanta os braços quando a semana passa.
- O chefão é um daruma: o primeiro olho é o voto, o segundo só é pintado quando ele é vencido. O torii continua só do misogi.
- Tocar em quem sobe, no chefão ou num degrau muda a fala do balão. Ninguém cobra: a falta é um degrau que espera.

## O portal do dia

A tela Hoje tem a altura do aparelho e não rola. Vinicius escolheu o Portal entre três direções (Portal, Canteiro e Cartaz).

- **O portal é a tela.** A tabuleta no alto é o misogi, sempre à vista. A viga troca o período. O que falta fazer são placas penduradas nela, como os pedidos de madeira dos santuários.
- **Um toque por placa.** Cumprida, ela vira e fica verde. Tracejada é convite: ainda não há o que marcar.
- **Curtas em dupla, longas na linha toda.** O texto é medido com a própria fonte (`src/varal.ts`). O que não cabe na altura vai para outra leva, com "Ver mais".
- **No chão ficam a turma e uma obra por minuto.** A turma fala o recado do dia; a obra diz onde atuar em seguida.

## A meta em pedaços

Vinicius escolheu a Fatia entre três direções (Fatia, Gancho e Falta pouco).

- **O número do dia é o título da placa.** "R$ 42" ou "25 min" em Dela, e o nome da meta logo abaixo: o dia e o porquê ficam juntos. Cumprida, a placa troca o nome pelo que a meta já andou, sem mudar de tamanho.
- **Hoje cabe na semana, que cabe no mês.** Em "Do dia até a meta", cada barra é mais larga que a de cima.
- **Falta não tem cor nem nome.** O app fala em folgas e em conta refeita, nunca em atraso ou dívida.

## Movimento

Segue as regras da impeccable: mover só para confirmar um toque, mostrar uma mudança ou dizer de onde a tela veio.

- **Momento principal:** a peça recém-ganha cai no lugar na obra da área. Abrir a tela não repete isso.
- **Toque:** o botão afunda na hora e volta mais devagar. O visto é riscado à mão.
- **Passagem:** abas, divisões e períodos entram pelo lado para onde se andou.
- **Tempo:** até 200 ms no toque, 260 ms entre telas. Nada quica.
- **Reduzir Movimento ligado no iPhone:** nada anda nem cai; cor e opacidade continuam confirmando.

## Referências do Mobbin

- [one year](https://mobbin.com/screens/31e74b69-2334-49c3-8520-14136403d068): o ano inteiro em pontos
- [Me+](https://mobbin.com/screens/7b15077c-b50b-4e63-859d-0e9dfb98f104): troca de período e números do hábito
- [Tiimo](https://mobbin.com/screens/2e03a5b5-269f-4706-97c1-14fcdae273fb): cartões brancos para o dia
- [KOHO](https://mobbin.com/screens/8ce05eb0-1666-42bb-88fb-60c1429b2d62): avanço em meta longa
- [The New Yorker](https://mobbin.com/screens/8582919c-5a14-4418-bfa7-fb459c09d79d): grade de desenhos a traço

Para o portal do dia:

- [Abode](https://mobbin.com/screens/7cc3b9ef-6e82-4345-a045-aa17ae6ceb94): blocos grandes que mostram tudo junto
- [Tiimo](https://mobbin.com/screens/ba0d1fd1-f9dd-4d60-8ad2-5b475604091a): o dia em lista, que é o que o portal evita

Para a obra das áreas:

- [Finch](https://mobbin.com/screens/9f5f5f5d-d475-403e-9aa0-902da053bc4b): cada meta cumprida aproxima a recompensa
- [QUITTR](https://mobbin.com/screens/fb252c42-80e6-4881-be55-3fc836c8c47b): uma parte acende a cada hábito
