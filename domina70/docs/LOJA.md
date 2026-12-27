# Colocar o jogo na Google Play

Passo a passo na ordem certa. Dá para fazer sem saber programar, menos o passo 4, que roda dois comandos no computador (ou peça ao Claude).

**O que já está pronto**, na pasta `loja/`:

| Arquivo | Para quê |
|---|---|
| `icone-512.png` | ícone da página |
| `destaque-1024x500.jpg` | imagem larga do alto da página |
| `pt-BR/` e `en-US/` | textos e 8 capturas em cada idioma |
| `politica-de-privacidade.html` | política nos dois idiomas; falta preencher e revisar |
| `formularios.md` | o que responder em cada formulário |
| `testadores.md` | convite, instruções e perguntas para os 12 testadores |
| `nomes.md` | nomes pesquisados e o recomendado |
| `web/` | ícone da aba e imagem de link da versão web |

**Quanto custa**

| O quê | Valor | Obrigatório? |
|---|---|---|
| Conta de desenvolvedor na Google Play | US$ 25, uma vez só | sim |
| Página da política de privacidade | R$ 0, no Google Sites | sim |
| Advogado para revisar a política e a idade | a combinar | recomendado |
| Marca no INPI | R$ 440 com desconto ou R$ 880, por classe | recomendado |

**Quanto demora:** conte pelo menos quatro semanas. São 14 dias de teste que não dá para encurtar, mais a conferência da conta, a revisão da Google e os consertos.

> **Origem das regras.** As páginas de `developer.android.com` foram abertas e lidas em 27/12/2026. As de `support.google.com` não abriram nesta sessão: o que se diz delas vem do resumo da busca, no mesmo dia, e está marcado com (busca). Abra o link antes de cada passo.

## Passo 1. Decidir o nome e o identificador

Faça isto primeiro, porque uma parte é para sempre.

1. Leia `loja/nomes.md` e escolha o nome. Ele pode mudar depois, mas mudar cansa quem já conhece.
2. Veja se concorda com o identificador `app.conquistadeilhas.jogo`. **Depois do primeiro envio ele nunca mais muda.** Ele não usa o nome do jogo, de propósito, e só aparece no endereço da página.
3. Os dois ficam num lugar só: `loja/identidade.json`.

## Passo 2. Criar a conta (US$ 25)

1. Crie uma conta Google só para o jogo, com verificação em duas etapas.
2. Abra [play.google.com/console](https://play.google.com/console/signup) e escolha conta **pessoal** ou de **empresa**.
   - Pessoal: mais simples, mas exige os 12 testadores por 14 dias.
   - Empresa: a regra dos 12 testadores fala só de contas pessoais (busca), mas esta pede empresa aberta e um [número D-U-N-S](https://support.google.com/googleplay/android-developer/answer/13628312), que pode levar 30 dias (busca).
3. Pague os US$ 25 com cartão que não seja pré-pago (busca). [Regra](https://support.google.com/googleplay/android-developer/answer/6112435)
4. Mande o documento e confirme o celular Android pelo aplicativo do Play Console, se pedir (busca).
5. No nome público de desenvolvedor, use um nome de estúdio. Ele aparece na loja. Veja também que outros dados seus a Google vai mostrar antes de confirmar.

## Passo 3. Publicar a política de privacidade (R$ 0)

1. Mande `loja/politica-de-privacidade.html` ao advogado, junto com `loja/formularios.md`.
2. Preencha os trechos em amarelo: data, responsável e e-mail de contato. Apague o aviso de rascunho.
3. Abra [sites.google.com](https://sites.google.com), crie um site em branco, cole o texto e publique para qualquer pessoa ver.
4. Copie o endereço e escreva em `loja/identidade.json`, em `politica`. O e-mail vai em `contato`. Os dois passam a aparecer dentro do jogo, em Opções, Privacidade.

A página precisa ficar aberta, sem senha, e não pode ser PDF (busca). [Regra](https://support.google.com/googleplay/android-developer/answer/10144311)

## Passo 4. Gerar o pacote

Precisa do projeto, do Node, do Java e do SDK do Android 36.

1. **Uma vez só:** `npm run loja:chave`. Cria a chave que prova que as próximas versões são suas, em `chave-da-loja`, na sua pasta pessoal. Ela fica **fora do projeto**.
2. **Guarde a pasta `chave-da-loja` em dois lugares**, como um pendrive e um cofre de senhas. Nunca mande por mensagem.
3. **A cada versão:** `npm run loja`. Confere tudo e termina dizendo onde ficou o arquivo `.aab`.

Se a chave não estiver lá, o comando para e explica. Ele também recusa uma chave dentro do projeto.

O número de cada envio sai da versão em `package.json` (0.11.0 vira 1100). A Google recusa número repetido, então aumente a versão antes de cada envio, mesmo em teste.

## Passo 5. Criar o jogo no Play Console

1. **Criar app:** nome, idioma padrão Português (Brasil), Jogo, Sem custo financeiro. **Um app gratuito não pode virar pago depois** [(busca)](https://support.google.com/googleplay/android-developer/answer/6334373); vender itens dentro dele continua possível.
2. Em **Conteúdo do app**, responda tudo com `loja/formularios.md` ao lado.
3. Em **Página do app principal**, cole os textos e suba as imagens de `loja/pt-BR`. Em **Gerenciar traduções**, acrescente Inglês (Estados Unidos) com as de `loja/en-US`.
4. Em **Configurações da loja**, categoria Estratégia e o e-mail de contato.
5. Aceite a **Assinatura de apps do Google Play**. Com ela, a chave final fica com a Google, e a sua serve só para enviar.

Tamanhos conferidos: ícone de 512 x 512 [(lido)](https://developer.android.com/distribute/google-play/resources/icon-design-specifications); destaque de 1024 x 500 e capturas de 1080 x 1920 [(busca)](https://support.google.com/googleplay/android-developer/answer/9866151).

## Passo 6. Testar

1. **Teste interno**, primeiro: suba o `.aab`, coloque só o seu e-mail e instale pelo link. Passe a tabela "O que observar" de `docs/APK.md`. **O jogo nunca abriu num Android de verdade até hoje**: este é o passo que mais pode trazer surpresa.
2. Olhe o **relatório de pré-lançamento** do Play Console: a Google abre o jogo em vários aparelhos e mostra as falhas.
3. **Teste fechado:** crie a lista de e-mails e siga `loja/testadores.md`. São 12 pessoas ou mais, por 14 dias seguidos (busca). [Regra](https://support.google.com/googleplay/android-developer/answer/14151465)

## Passo 7. Publicar

1. No painel, toque em **Solicitar acesso à produção** e responda com as anotações do teste. A resposta costuma vir em até 7 dias (busca).
2. Com o acesso liberado, crie a versão de produção com o último `.aab`.
3. Comece por uma parte das pessoas, se a loja oferecer lançamento em etapas, e olhe as falhas por dois dias antes de abrir para todos.

## Passo 8. Depois

- Olhe **Android vitals** toda semana: falhas e travamentos fazem a loja mostrar menos o jogo.
- Responda às avaliações, principalmente as ruins.
- Versão nova: aumente a versão, `npm run loja`, teste interno, produção.

## Se a chave sumir

Com a Assinatura de apps do Google Play ligada (passo 5), dá para continuar: no Play Console, peça a **redefinição da chave de upload**, rode `npm run loja:chave` de novo em outra pasta e envie o certificado novo. A Google confere o pedido antes de liberar. Sem essa assinatura ligada, não há conserto, e o jogo teria de recomeçar como outro aplicativo. [Regra (lida em 27/12/2026)](https://developer.android.com/studio/publish/app-signing)

## O que já foi conferido para a Google

| Exigência | Situação |
|---|---|
| Mirar o Android 16 (API 36), obrigatório para app novo desde 31/08/2026 [(lido)](https://developer.android.com/google/play/requirements/target-sdk) | cumprido |
| Pacote `.aab` assinado | gerado e assinado com uma chave de teste, já apagável |
| Ícone em camadas e de uma cor só [(lido)](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) | cumprido |
| Permissões | só internet e vibração, nenhuma pergunta à pessoa |
| Política de privacidade dentro do jogo | em Opções, Privacidade |
| Celular Android de verdade | **não testado** |

## Para quem mexe no código

- `VITE_LOJA=1` liga a versão da loja (`STORE`, em `src/config/store.ts`): sem anúncio, sem tela de conta, com a política dentro do jogo. A arma do herói e a roda da sorte continuam, de graça, com os mesmos limites. `npm run loja:testar` joga as duas versões e compara.
- `npm run loja` sempre fecha o pacote sem endereço de servidor. **Ligar anúncio, conta, ranking, contagem ou compra muda a política, a segurança dos dados, a classificação e os textos.** Atualize `loja/` antes.
- Imagens: `node tools/loja-arte.mjs icones`, `destaque` ou `capturas`. As capturas são o jogo de verdade, na mesma semente; mudou o visual, gere de novo.
- `tests/unit/loja.test.ts` acusa quando a página promete um número que o jogo não tem mais.
- O APK de teste (`npm run apk`) continua com outro identificador, então os dois podem ficar no mesmo celular.
- O progresso não passa para um celular novo, porque a cópia automática do Android está desligada (`allowBackup`). Ligar é grátis, mas muda a política de privacidade.
