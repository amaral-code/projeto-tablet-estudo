# Conta do jogador

Pedido de 26/12/2026: entrar com o Google, com e-mail confirmado ou sem e-mail.

## Como funciona

| Entrada | O que a pessoa faz |
|---|---|
| Google | toca no botão do Google e escolhe a conta |
| E-mail | digita o e-mail, recebe 6 números e digita no jogo. Sem senha |
| Sem conta | um toque. Vale para jogar contra o computador. Tudo fica no aparelho, e dá para criar a conta depois sem perder nada |

A tela aparece uma vez, na primeira abertura, e começa pelo **nome no jogo**, que já vem com uma sugestão. Depois fica na placa com o nome, no canto de cima do menu.

- **Online pede conta.** Com o servidor de contas ligado, tocar em Online sem conta abre esta tela, e quem entra segue direto para a partida. A trava é do aparelho: o servidor do online ainda não confere a conta. **Enquanto o servidor de contas não existir, o online continua aberto só com o nome**; senão ninguém jogaria.
- **O nome não vai para a conta.** Fica no aparelho. As regras dele estão em `src/config/names.ts`.

- **Para que serve:** guardar ouro, heróis, roupas e marcas, e trazer tudo de volta em outro celular.
- **Dois celulares na mesma conta:** soma-se só o que mudou desde a última vez em que os dois eram iguais. Ouro não some nem conta duas vezes, mesmo se a internet cair no meio. É testado com três aparelhos e falhas sorteadas.
- **Sair:** só com tudo guardado. O aparelho volta ao começo.
- **Apagar a conta:** some do servidor na hora. O que está no aparelho continua nele.
- **Servidor fora do ar:** o jogo segue normal e envia depois.

## Conta de quem é dono do jogo

Tudo liberado: ouro sem fim, todos os heróis, secretos e roupas, Passe da Tempestade e pé ligeiro (+8% contra o computador). É uma camada por cima: o ouro e as peças ganhos de verdade continuam guardados como eram. No online não muda a força de ninguém, porque lá os bônus já ficam desligados.

- **Pela conta:** o segredo `DONOS` do servidor (`wrangler secret put DONOS`) tem o e-mail da pessoa. Só o servidor diz quem é dono; o endereço não aparece no código. Qualquer outra conta segue com o que ganhou.
- **Enquanto não há servidor de contas:** `npm run apk:dono` monta um aplicativo só para essa pessoa. **Não repasse esse arquivo:** quem instalar também tem tudo. Nas outras versões esse trecho nem é compilado, e `npm run loja` o desliga.

## Por que assim

- **Jogar contra o computador sem conta é sempre possível.** Cadastro obrigatório afasta quem só quer jogar, e a App Store recusa jogo que exige conta sem precisar dela.
- **Código no lugar de senha.** Não há senha para vazar, esquecer ou repetir de outro site, e o e-mail já fica confirmado.
- **O e-mail não é guardado.** O banco tem só uma marca embaralhada com uma chave secreta (HMAC), que reconhece a pessoa mas não vira e-mail de novo. Também não guarda nome, foto nem IP. No aparelho fica o e-mail com o meio tapado.
- **Servidor e banco separados do painel.** O painel continua sem saber quem é ninguém.
- **Limites:** um código por minuto e cinco por hora para cada e-mail, três pedidos por minuto por endereço de internet, cinco tentativas por código, 10 minutos de validade, teto de e-mails por dia (um terço reservado para quem já tem conta), dez aparelhos por conta.

## Onde está

| Pasta | O quê |
|---|---|
| `conta/server/` | servidor (Cloudflare Worker) |
| `src/services/account.ts`, `progress.ts`, `google.ts` | lado do jogo e regra de juntar progresso |
| `src/ui/account.ts` | a tela |

```bash
cd conta
npm install
npm run check                    # tipos e testes do servidor e dos aparelhos
npm run game && npm run test:e2e # a tela no navegador, com Google e correio simulados
npm run local                    # servidor na máquina; o código do e-mail aparece no terminal
```

## Situação

**Pronto e testado aqui, com Google e correio simulados. Nada está no ar.** O link e o APK de teste mostram a tela com as duas entradas marcadas como "ainda não ligado". Sem essa marca de teste e sem servidor, o jogo nem fala em conta.

### O que depende da pessoa dona do jogo

1. **Cloudflare:** a mesma conta que falta para o painel. Tem plano grátis.
2. **Google Cloud:** criar o projeto e o código público do jogo ("ID do cliente"). Grátis. Pede um endereço com a política de privacidade.
3. **Um domínio** para o e-mail do código sair com o nome do jogo. É pago, por ano. **Não comprar sem combinar.**
4. **Resend,** o serviço que manda o e-mail. Tem plano grátis com limite por dia; conferir o limite na hora de criar.
5. **Advogado:** `PRIVACY.md` mudou. Decidir a idade mínima e a autorização dos responsáveis (LGPD e ECA Digital).

### O que falta fazer no código, quando isso existir

- **Google dentro do aplicativo.** O Google recusa a própria tela dentro de aplicativo que embrulha página. O APK precisa do botão nativo, que só dá para fazer e testar com o código do item 2. Até lá, no aplicativo aparecem só e-mail e sem conta.
- **iPhone:** quem oferece Google precisa oferecer também uma opção como "Entrar com a Apple".
- **Google Play:** pede uma página na internet para apagar a conta, além do botão no jogo.
- **Compras com dinheiro:** hoje o servidor aceita o ouro que o aparelho diz ter. Antes de vender ouro, isso precisa ser conferido no servidor.
