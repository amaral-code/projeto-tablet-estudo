# Segurança

Revisão feita na versão 0.8.0, lendo o código do jogo, da conta (`conta/`), do painel (`admin/`) e do Android, procurando chaves no histórico do repositório e peças com falha conhecida. Nada está no ar ainda: a conta e o painel só rodaram na máquina. Conferida de novo na 0.10.0 e na 0.11.0: zero falhas conhecidas nas peças usadas e nenhuma chave no código.

## O que já estava certo

- Nenhuma chave, senha ou certificado no código nem no histórico. `npm audit`: zero falhas conhecidas no jogo, na conta e no painel.
- A conta não guarda e-mail, nome nem IP: só marcas embaralhadas com chave secreta. Código de 6 números com 5 tentativas, validade de 10 minutos e uso único.
- O painel confere a assinatura do Cloudflare Access, o aplicativo e o e-mail em **cada** pedido, até de imagem. Faltou configuração: ninguém entra.
- O coletor recusa o que não está no contrato dos eventos, com tamanho máximo, freio por endereço e teto por dia. O sinal de "estou jogando" tem freio e teto próprios.
- Todo comando de banco usa valores separados do texto. O e-mail digitado entra na tela como texto, nunca como marcação.

## O que foi corrigido

| O quê | Por que importava | Onde |
|---|---|---|
| A página tem lista do que pode carregar e com quem pode falar | código de fora injetado não roda, e nada sai para endereço estranho | `vite.config.ts`, teste em `tests/e2e/seguranca.spec.ts` |
| Porta de teste (`?teste`) saiu do jogo final | era função escondida, que as lojas não aceitam | `src/main.ts`; os testes usam `npm run build:teste` |
| Depuração do aplicativo só na versão de teste | na versão de loja, qualquer um com um cabo abriria o jogo por dentro | `capacitor.config.json` |
| Android: sem compartilhador de arquivos, sem tráfego aberto, sem tela emprestada | portas que o jogo não usa | `AndroidManifest.xml` |
| Pedir código por e-mail tem freio próprio (3 por minuto por endereço) | uma pessoa só gastaria o teto de e-mails do dia de todo mundo | `conta/server/conta.ts`, `wrangler.jsonc` |
| Um terço dos e-mails do dia fica guardado para quem já tem conta | endereços inventados gastavam o teto e ninguém mais entrava | `conta/server/conta.ts` |
| Em produção, servidor sem os freios ligados não atende | esquecer de ligar deixava a porta aberta sem ninguém ver | `conta.ts`, `admin/server/collector.ts` |
| No máximo 10 aparelhos por conta | entrada esquecida em aparelho antigo valia para sempre | `conta/server/conta.ts` |
| Salvamento mexido à mão volta para dentro do limite | um número absurdo fazia a conta recusar todo envio dali em diante | `src/services/storage.ts` |
| Chaves de assinatura e do Google barradas no repositório | proteção contra descuido | `.gitignore` |
| Partida guardada mexida à mão é descartada, não quebra o jogo (0.9.0) | arquivo estragado prendia a pessoa numa tela morta | `src/game/snapshot.ts`, `src/ui/app.ts` |
| Código do Android enxugado e sem depuração no arquivo de teste (0.9.0) | menos peças para alguém mexer, e arquivo menor | `android/app/build.gradle` |
| Inventário com limite de 99 de cada item e nome conferido (0.10.0) | item inventado à mão não entra na partida nem na conta | `src/services/progress.ts`, `src/services/storage.ts` |

## O que é da pessoa dona do jogo

1. **O repositório é público.** Qualquer um lê e copia o código do jogo inteiro, e os dois primeiros envios mostram o e-mail de quem enviou. Tornar privado tira do ar a página que o mesmo repositório publica (o projeto do tablet), então o caminho limpo é um repositório privado só para o jogo.
2. Ligar a verificação em duas etapas no GitHub, no Google e no Cloudflare.
3. Guardar a chave de envio do aplicativo em dois lugares. Perdida, a Google troca a pedido, desde que a Assinatura de apps do Google Play esteja ligada (`docs/LOJA.md`).

## O que é preciso saber

- Quem joga pode mudar o próprio ouro no aparelho. Hoje isso só afeta a própria pessoa, porque não há partida entre pessoas nem venda. **Antes de vender ouro, passe ou pacote por dinheiro, ou de abrir partida entre pessoas, o servidor precisa conferir.** O inventário, o passe e os personagens secretos entram na mesma regra.
- No link de teste a lista da página fica desligada (`VITE_SEM_GUARDA=1`), porque quem hospeda já tem a dele.
- Quando a conta for para o ar, vale ligar o verificador gratuito de robôs do Cloudflare (Turnstile) no pedido de código.
