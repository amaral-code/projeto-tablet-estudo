# Respostas dos formulários da Google Play

Valem para a versão gerada por `npm run loja`, conferidas no código em 27/12/2026. A tela da Google pode usar outras palavras: responda pelo sentido. **Se o jogo ganhar anúncio, conta, ranking, contagem ou compra, estas respostas deixam de valer** e precisam mudar antes de enviar a versão nova.

Origem das regras: as páginas de `support.google.com` não abriram nesta sessão. O que se diz delas veio do resumo que a busca mostrou, em 27/12/2026. Os links estão aqui para você conferir na hora.

## 1. Política de privacidade

Cole o endereço público da página. O texto pronto está em `politica-de-privacidade.html`. A Google pede a política mesmo de quem não recolhe nada, na ficha e dentro do aplicativo. No jogo ela já está: tela inicial, Opções, Privacidade. [Regra](https://support.google.com/googleplay/android-developer/answer/10144311)

## 2. Anúncios

| Pergunta | Resposta | Onde se confere |
|---|---|---|
| O app tem anúncios? | **Não** | `src/services/ads.ts`: na versão da loja vale `NoAds`; não há peça de anúncio no projeto |

## 3. Acesso ao app

**Todas as funções estão disponíveis sem acesso especial.** Não há senha, conta nem código.

## 4. Classificação indicativa (IARC)

O questionário vale para o Brasil (ClassInd) e para os outros países. [Regra](https://support.google.com/googleplay/android-developer/answer/9859655)

Categoria: **Jogo**. E-mail: o de contato.

| Assunto | Resposta | Por quê |
|---|---|---|
| Violência | **Sim**, de desenho animado | herói, soldados e bichos trocam golpes de espada, flecha e magia |
| Sangue, feridas ou corpos | **Não** | quem perde some numa nuvem ou se rende |
| Violência contra pessoas realistas | **Não** | todos são bonecos de cartoon |
| Violência contra animais | **Sim**, se perguntarem | dá para caçar bichos e dinossauros; também somem sem sangue |
| Susto ou terror | **Não** | chefes e desastres têm aviso e visual de desenho |
| Sexo, nudez ou insinuação | **Não** | |
| Palavrão ou ofensa | **Não** | os apelidos dos rivais vêm de uma lista nossa |
| Álcool, cigarro ou droga | **Não** | há poções e elixires de fantasia |
| Aposta com dinheiro | **Não** | |
| Aposta simulada (cassino, cartas, caça-níquel) | **Não**, mas leia a nota | a roda da sorte não tem aposta |
| Compra dentro do app | **Não** | só se usa ouro ganho jogando |
| Item sorteado pago com dinheiro | **Não** | |
| Pessoas conversam ou trocam conteúdo | **Não** | os rivais são do computador |
| Mostra o lugar da pessoa para outras | **Não** | |

**Nota da roda da sorte.** Uma roda gira até 3 vezes por partida, de graça. Toda volta dá um prêmio que só vale naquela partida, e a chance aparece antes. Ninguém aposta nem paga. Se o formulário perguntar sobre roda ou sorteio, conte exatamente isso: esconder é pior do que uma idade um pouco maior.

A idade final quem dá é o questionário. Não prometa "Livre" antes de ver o resultado.

## 5. Público-alvo e conteúdo

[Regra](https://support.google.com/googleplay/android-developer/answer/9867159)

| Pergunta | Sugestão | Por quê |
|---|---|---|
| Idades | **13 a 15, 16 a 17 e 18 ou mais** | marcar menos de 13 liga a política para famílias, com regras a mais para anúncio e dados no futuro |
| A página pode atrair crianças sem querer? | **Sim** | o visual é de cartoon e colorido; é a resposta honesta |

A Google pode discordar da idade escolhida se achar que a arte chama crianças. [Política para famílias](https://support.google.com/googleplay/android-developer/answer/9893335). Se ela pedir, a versão de hoje ajuda: não tem anúncio, dado recolhido, compra nem conversa.

**Para o advogado:** a escolha da idade e o ECA Digital (Lei 15.211/2025), que proíbe caixa de recompensa em jogo para menores. A nossa roda é grátis e fica dentro da partida, mas quem diz se isso basta é ele. Não consegui abrir o texto da lei; a proibição veio de resumos de [Machado Meyer](https://www.machadomeyer.com.br/images/ebooks/Factsheet_ECA_Digital.pdf) e [Conjur](https://www.conjur.com.br/2025-out-22/impactos-do-eca-digital-no-segmento-de-jogos-eletronicos/), lidos em 27/12/2026.

## 6. Segurança dos dados

"Recolher", para a Google, é tirar o dado do aparelho. O que fica só no celular não conta. [Regra](https://support.google.com/googleplay/android-developer/answer/10787469)

| Pergunta | Resposta |
|---|---|
| O app recolhe ou compartilha algum dos tipos de dado da lista? | **Não** |
| O resto do formulário | não aparece depois desse "Não" |

Onde se confere:

- `tools/loja.mjs` fecha o pacote sem endereço de servidor, então a contagem anônima e a conta não têm para onde enviar.
- `npm run loja:testar` joga a versão da loja e acusa se a tela de conta ou de anúncio aparecer.
- `android/app/src/main/AndroidManifest.xml` desliga a estatística que o componente de tela do Android mandaria.
- Progresso, opções e partida guardada usam só a memória do aparelho (`src/services/storage.ts`).

## 7. Permissões

| Permissão | Para quê |
|---|---|
| Internet | o componente do Android que mostra o jogo costuma precisar dela para abrir; nada é enviado |
| Vibração | tremer nos golpes; dá para desligar |

Nenhuma das duas pede explicação no formulário nem abre pergunta para quem joga.

## 8. Outras declarações

| Pergunta | Resposta |
|---|---|
| Usa o ID de publicidade? | **Não** |
| App de governo, notícias, saúde ou finanças? | **Não** |
| Conteúdo feito por usuários? | **Não** |
| Permite criar conta? | **Não**, então não precisa de página para apagar conta |

## 9. Categoria e contato

- **Tipo:** jogo. **Categoria:** Estratégia. Segunda opção: Casual, se os testes mostrarem que quem chega espera algo mais leve.
- **Marcadores:** escolha na lista da loja os mais próximos de estratégia, conquista, casual, um jogador e sem internet.
- **E-mail:** obrigatório e público. Crie um só para o jogo, sem o seu nome.
- **Site e telefone:** opcionais. Deixe o telefone vazio.

## Palavras que as pessoas procuram

Já entram nos textos, de forma natural. Não repita em lista na descrição: a Google recusa. São palpites nossos, sem medida de busca.

- **Português:** conquistar território, dominar o mapa, jogo de estratégia, jogo sem internet, dinossauro, dragão, domar animais, tsunami, castelo, império.
- **Inglês:** conquer territory, take over the map, strategy game, offline game, dinosaur, dragon, tame animals, tsunami, castle, empire.
