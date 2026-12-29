# Privacidade: rascunho

Rascunho técnico para o advogado revisar antes das lojas. Descreve o que o programa faz hoje.

## Versão da Google Play

- **Não envia nada.** `npm run loja` fecha o pacote sem endereço de servidor: a contagem anônima e a conta, descritas abaixo, ficam desligadas. Não há anúncio nem compra.
- **O texto público** está em `loja/politica-de-privacidade.html`, em português e inglês, com nome, data e contato por preencher. Um resumo dele aparece no jogo, em Opções, Privacidade.
- **As respostas dos formulários** estão em `loja/formularios.md`.
- **Ligou contagem, conta, ranking ou anúncio na versão da loja?** Mude antes a política, o resumo dentro do jogo e a segurança dos dados.

O resto desta página vale para a versão web de teste, quando os servidores forem ligados.

## Contagem anônima

- **Só com permissão.** Antes do "Pode", o jogo não envia nada. Dá para desligar na pausa, e o que estava guardado no aparelho é apagado.
- **O que vai:** abrir, jogar e sair; duração e resultado da partida; bichos caçados ou domados; relíquias oferecidas, escolhidas e o resultado com elas; o que foi visto na loja; erros; versão do jogo; tipo de aparelho (Android, iPhone ou computador).
- **O que o servidor acrescenta:** a sigla do país, tirada da conexão.
- **O que não vai nem fica guardado:** nome, e-mail, telefone, local preciso, IP, número do aparelho, ID de publicidade ou qualquer número que ligue uma visita à outra.
- **No aparelho:** a resposta à pergunta, o dia da primeira visita, o da última e até 100 eventos esperando internet.
- **Prazo:** 90 dias para os eventos; as somas por dia ficam.
- **Crianças:** o jogo não pergunta a idade e trata todo mundo pela regra mais protetora.
- **Quem processa:** Cloudflare. Nenhum dado é vendido ou usado para anúncio.

## Conta (opcional, ainda não está no ar)

- **Só para quem quer.** Dá para jogar sempre sem conta, e nesse caso nada desta parte sai do aparelho.
- **O que a pessoa fornece:** o e-mail, ou a conta do Google. O e-mail é usado na hora para mandar o código e não fica guardado.
- **O que o servidor guarda:** uma marca embaralhada do e-mail ou da conta do Google, que não volta a ser e-mail; o dia em que a conta foi criada; ouro, heróis, roupas e marcas do jogo; e a marca das entradas abertas, por até 180 dias.
- **O que não guarda:** e-mail legível, nome, foto, senha, IP ou aparelho.
- **Apagar:** pelo próprio jogo, na hora.
- **Quem processa:** Cloudflare (servidor), Resend (envio do código; ela costuma manter por um tempo o registro do que enviou, com o endereço: conferir o prazo ao contratar) e Google (só para quem escolhe entrar por ele).
- **Separação:** a contagem anônima não sabe se a pessoa tem conta, e a conta não guarda a contagem.

## Nick e amigos (só quando o servidor online está ligado)

- **O que o servidor guarda:** o nick, o herói e a roupa escolhidos, quem é amigo ou bloqueado, os pedidos, o grupo do momento, a hora da última visita e uma marca embaralhada da chave do aparelho, que é sorteada e não diz nada dele.
- **Quem vê:** os amigos aceitos veem o nick, o herói e se a pessoa está no jogo. Quem tem o nick de alguém consegue mandar um pedido. Não há conversa.
- **Apagar:** em Amigos, "Apagar meu nick e amigos", na hora. Nick sem visita por 400 dias também é apagado.

## Nome no jogo e partida entre pessoas

- **O nome é escolhido pela pessoa** e fica no aparelho; com o servidor online ligado, também nele. O jogo sugere um apelido e pede que não se use o nome completo.
- **Só sai do aparelho na partida entre pessoas:** o servidor repassa para quem está na mesma mesa e não guarda.
- **Filtro** no aparelho, no servidor e em quem recebe: só letra latina e número, até 12, sem palavrão em português, inglês e espanhol, sem telefone, sem fingir ser da equipe. Nenhum filtro pega tudo.
- **Antes da loja:** nome escrito por pessoas é conteúdo de usuário nas regras da Google Play e da App Store. Falta um jeito de denunciar e esconder um nome, e a política precisa citar isto.

Para decidir com o advogado: base legal, contato do responsável, idade mínima, ECA Digital e os formulários da Google Play e da App Store.
