# Especificação

## O que o app faz

1. **Misogi:** um desafio por ano, com total e unidade (30 livros, 800 km, 10 etapas). Avanços são somados e comparados com o ritmo do ano. Além disso, um check por dia, separado dos hábitos, com o ano inteiro em 365 riscos. É o centro de Hoje: a pessoa escreve o passo do dia, e cumprir o passo marca o dia. Com o dia já marcado, o que ela escreve é o que fez. A aba Misogi guarda esses passos como um diário.
2. **Quatro hábitos:** um por trimestre. O hábito novo se soma aos anteriores. Cada um tem meta do dia, mínimo viável, dias da semana, data de início e uma área: misogi ou outra. Marcar um hábito do misogi, mesmo no mínimo, marca também o dia dele. Nas outras áreas, conta só na obra da área.
3. **Mínimo viável:** mantém a corrente e aparece separado do completo em todas as visões.
4. **Seis mini-aventuras:** uma por bimestre.
5. **Metas** por mês, trimestre, semestre e ano, com o mapa de dias do período. São livres, sem precisar de ligação com o misogi, e ficam guardadas ao sair do campo. Cada uma pode ter uma área: misogi, profissional, pessoal, saúde ou financeiro. Metas de trimestre, semestre e ano recebem um check por mês, e cada área mostra os meses lado a lado. Cada meta aparece só no seu período, sem se misturar com as dos outros. Uma meta não é cobrada antes de ser escrita nem depois de concluída.

   **Metas em dias:** qualquer meta pode ser quebrada no pedaço de hoje, e aí ninguém precisa inventar o assunto do dia. O app lê o texto da meta e sugere a divisão; a pessoa confere e pendura em Hoje. São quatro jeitos: juntar um total (dinheiro, quilômetros, páginas), tantos dias no período, tempo por dia e passos em ordem, em que o próximo aparece sozinho. O pedaço é o que falta dividido pelos dias combinados que ainda cabem. Um dia em branco não vira dívida: vai para o próximo dia livre da semana e, se ela acabar, o resto se redistribui. Na meta de tantos dias, o app calcula o ritmo e mostra as folgas. A semana cumprida descansa até domingo. Marcar o pedaço soma na meta, dá o avanço do mês, conta na obra da área e, no misogi, marca o dia. Chegar ao total conclui a meta; no fim dos passos, a pessoa diz se acabou ou escreve os próximos. A seta da placa abre "Do dia até a meta", com hoje, a semana, o mês e o período, um dentro do outro, e deixa anotar um valor diferente.

6. **Lembrete diário:** opcional, no horário escolhido, só se algo do dia estiver em aberto (misogi, hábitos, metas do dia, pedaços de metas que o dia pede e, no último dia de um período, as metas dele), no máximo um por dia. O texto nomeia o que falta e é montado no aparelho. Os textos encorajam, mudam a cada dia e nunca cobram. Um plano tem um aviso próprio, de manhã, com a missão do dia e o andamento. Ele liga e desliga à parte, só toca entre o primeiro e o último dia do plano e, ligado, tira o plano do lembrete diário. A opção fica sempre à vista em Misogi e diz o que falta quando não pode ser ligada.
7. **Hoje é o portal:** uma tela só, sem rolar. O misogi fica no alto; metas do dia, missão do plano e hábitos são placas que se marcam com um toque. A viga troca entre hoje, mês, trimestre, semestre e ano, sem misturar períodos. O que não cabe na altura aparece em "Ver mais". Tocar na data abre os últimos dias para corrigir. No chão, a turma fala o recado do dia e uma área por minuto mostra a obra (cada marca vale uma peça, 12 por obra) e onde atuar em seguida.
8. **Versão nova:** o app procura ao voltar para a frente e troca sozinho, sem interromper quem escreve.
9. **Plano com o Claude:** opcional. Um plano com semanas, metas por período e rotina entra pelo endereço dele, sem digitar nada. Ele tem página própria em Metas, separada das metas da pessoa: um mês por vez, com título e objetivo, uma aba por semana, a rotina de cada dia e o que fecha o mês. Um dia pode ter uma missão própria, com links: ela é o check do dia, e a rotina aparece abaixo como o que vem depois. Em Hoje, uma placa só traz a missão ou a rotina do dia, e abre uma folha com os pontos, as entregas da semana e o que dá para compensar. Um plano pode trazer um jogo: cada missão vale pontos, a semana passa ao chegar no mínimo, uma missão cumprida depois vale o mesmo e devolve a vida gasta, a sequência de dias aguenta algumas faltas por fase (as vidas) e a meta "chefão" libera o prêmio que a pessoa escolheu. Na página do plano, a turma sobe a semana, um degrau por missão, com o chefão no alto, e fala conforme o que acontece. Pontos, sequência e vidas são calculados dos checks; os prêmios ficam só no aparelho. Os checks vão para o servidor e as mudanças do Claude vêm ao abrir o app. Repetir não duplica, as metas da pessoa nunca mudam e tirar o plano o apaga do app e do servidor.

## Critérios de sucesso

Provados por `npm test`:

- o mínimo viável mantém a corrente; um dia combinado sem marca quebra;
- dia de descanso não conta nem quebra; hoje em aberto não quebra nem reduz a constância;
- nenhum dia é cobrado antes do início do hábito nem fora do ano;
- mês, trimestre, semestre e ano cobrem os 365 dias sem sobra nem falta;
- o check do misogi não mexe nos hábitos, e dados gravados antes dele abrem sem perda;
- dados ilegíveis geram erro, nunca um ano em branco;
- a gravação termina sempre no estado mais novo;
- quem cumpre o combinado vê o mesmo pedaço todo dia e chega ao total no fim do período;
- o pedaço não muda depois de marcado, e um dia em branco só redistribui o que falta;
- uma meta quebrada com dados estragados perde só a divisão, nunca a meta;
- o que foi marcado sem internet ou durante a sincronia não se perde.

Provados no navegador, em tamanho de iPhone:

- montar o ano, marcar o dia, recarregar e a marca continuar lá;
- nenhuma tela passa da largura;
- Hoje cabe na altura do iPhone, do menor ao maior, com o dia vazio ou cheio;
- o app abre sem internet depois da primeira visita.

## Fora desta versão

Widgets e sincronização do que não é do plano.
