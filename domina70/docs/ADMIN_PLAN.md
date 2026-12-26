# Central de comando: plano

Painel privado do jogo, em `admin/`. Site separado: nada dele entra no pacote do jogo. O jogo só envia eventos.

## Estado

| Etapa | Entrega | Estado |
|---|---|---|
| 1. Base | acesso protegido, eventos, Início, lista ao vivo, avisos | pronta e testada na máquina; falta a sua conta para ir ao ar (`ADMIN_SETUP.md`) |
| 2. Bugs e atualizações | agrupamento completo, ambiente de teste, publicar, 5% / 25% / 100%, voltar versão | a fazer, só quando você pedir |
| 3. Dinheiro | anúncios, compras, custos, orçamento, loja | a fazer |
| 4. Crescimento | retorno, campanhas, configurações ao vivo, testes A/B, avaliações | a fazer |

## Desenho

```
jogo ──eventos──► coletor (público) ──► banco D1 ◄── painel (privado) ◄── Cloudflare Access ◄── você
                       └────── "tem aviso novo" ──────►  │ push / Telegram ──► seu celular
```

São dois programas no servidor, de propósito:

- **Coletor**, público. Só sabe receber evento. Não tem chave nenhuma e não lê dado de volta.
- **Painel**, privado. O endereço inteiro fica atrás do Cloudflare Access. Além disso, o próprio programa confere a assinatura e o e-mail em **cada** pedido, até de imagem. Se o Access for desligado por engano, ninguém entra. Se faltar configuração, ninguém entra.

## Decisões

- **Nenhum identificador, para ninguém.** O jogo não pergunta a idade, então toda idade é desconhecida, e a regra para esse caso é "só contagens". O próprio jogo sabe se é a primeira visita do dia e há quantos dias a pessoa chegou, e manda só essa resposta. Dá para medir retorno sem saber quem voltou.
- **Nada sai antes do "Pode".** A primeira tela pergunta, com dois botões do mesmo tamanho. Quem recusa ou não responde não envia nada, e dá para mudar de ideia na pausa. Consequência: os números contam só quem aceitou, e o painel diz isso.
- **Jogando agora** vem de um sinal a cada 2 minutos, sem dado nenhum dentro. O servidor só soma quantos sinais chegaram nos últimos 2 minutos.
- **O relógio do aparelho não manda.** O jogo informa há quanto tempo o evento aconteceu; o servidor calcula a hora.
- **Repetido não conta.** Cada evento leva um número sorteado só dele. Reenvio do mesmo número é ignorado pelo banco, na mesma operação que soma.
- **Contagens prontas por dia.** O painel lê somas, não varre eventos. É o que mantém a conta grátis.
- **Aviso vai para uma fila no banco** antes de sair. Se o envio falhar, a rotina de 5 em 5 minutos tenta de novo, até 3 vezes; depois tenta o Telegram.
- **Compra nunca vem do jogo.** O evento de compra do jogo serve só para o funil. Venda de verdade vai entrar pelo RevenueCat na etapa 3. Até lá, Dinheiro mostra "Não conectado".
- **Sem Sentry na etapa 1.** O evento `error` já traz o básico. Na etapa 2 comparo com o Sentry para não coletar a mesma coisa duas vezes.
- **Modo exemplo** vive só na tela do painel. Não passa pelo servidor nem pelo banco, e a etiqueta "Exemplo" fica visível o tempo todo.

## O que é guardado

| Dado | Por quanto tempo |
|---|---|
| Nome do evento, sigla do país, plataforma, versão e detalhes da partida | 90 dias |
| Somas por dia | sem prazo: não apontam para ninguém |
| Erro: texto sem e-mail, endereço ou número longo | enquanto o bug existir |

Não é guardado: IP, nome, e-mail, telefone, local preciso, ID de publicidade, ID de aparelho ou de sessão. O IP é usado na memória para frear abuso e não é gravado; os registros do coletor ficam desligados.

## Custo por mês

Conta com 2 visitas, 13 eventos e 20 minutos de jogo por pessoa, por dia. Cada evento custa 3 escritas no banco e cada sinal, 1.

| Jogadores por dia | Pedidos por dia | Escritas por dia | Custo |
|---|---|---|---|
| 100 | 1.800 | 5.000 | US$ 0 |
| 1.000 | 18.000 | 50.000 | US$ 0 |
| 10.000 | 180.000 | 500.000 | US$ 5 (plano pago do Workers) |

O plano grátis para em 100 mil pedidos ou 100 mil escritas por dia: perto de **2.000 jogadores por dia** é hora de passar para o pago. Quando o limite do dia estoura, o jogo continua normal e a contagem para. O Access é grátis até 50 pessoas. Um domínio próprio custa em torno de US$ 10 por ano e é recomendado antes do lançamento.

Preços e limites consultados em 26/12/2026: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/limits/), [Access](https://www.cloudflare.com/plans/sase-zero-trust.md).

## O que ainda não dá para afirmar

- País certo e bloqueio de estranhos **no ar**: testados na máquina com país e login simulados. O teste real precisa da conta.
- Push no aparelho de verdade: a criptografia passa no exemplo oficial da norma e a notificação aparece no navegador de teste. Entrega no seu celular só depois de publicado.
- Se a segunda etapa própria do Access está no plano grátis: a documentação não diz. Conferir na hora de configurar.
- Política de privacidade e texto do pedido precisam da leitura de um advogado antes das lojas.
