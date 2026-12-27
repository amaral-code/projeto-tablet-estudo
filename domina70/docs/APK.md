# APK de teste

Serve para testar em celular de verdade. Não é publicação: não passa por loja, não precisa de conta e a assinatura é a de teste, que o próprio Android gera. O pacote para a Google Play é outro: `npm run loja`, em `docs/LOJA.md`.

**O que já foi conferido:** a assinatura, as permissões (internet e vibração) e o jogo de dentro do arquivo, que abre e joga no navegador sem erro e sem pedir nada para fora. **O que não foi:** abrir em um Android. O virtual aceitou a instalação, mas nunca terminou de ligar sem aceleração. O primeiro celular é o teste de verdade.

## Instalar

1. No celular Android, abra a conversa ou o lugar onde está o arquivo **terraboom-teste.apk** e toque nele para baixar.
2. Toque em **Abrir** na notificação do download. Se ela sumiu, abra o aplicativo **Arquivos** (ou **Meus arquivos**), entre em **Downloads** e toque no arquivo.
3. O Android avisa que não pode instalar aplicativos dessa fonte. Toque em **Configurações**, ligue **Permitir desta fonte** e volte.
4. Toque em **Instalar**. Se o **Play Protect** perguntar, toque em **Mais detalhes** e depois em **Instalar mesmo assim**. O aviso aparece porque o jogo ainda não está em loja nenhuma.
5. Abra **Terraboom (teste)**.
6. Terminou de instalar? Volte na mesma configuração e desligue a permissão da fonte.

Para tirar: segure o ícone e toque em **Desinstalar**. Isso apaga o progresso daquele celular.

**O Android vai exigir desenvolvedor identificado.** Desde 30/09/2026 isso já vale no Brasil para as lojas que aderiram; instalar o arquivo direto, como aqui, ainda funciona. Em 2027 a regra deve valer para mais casos. Publicar pela Google Play já resolve, porque ela registra o aplicativo. [Página oficial](https://developer.android.com/developer-verification), lida em 27/12/2026.

iPhone não instala APK. Nele, por enquanto, o teste é pelo link no navegador.

## O que observar

Anote o modelo do celular e quanta memória ele tem (Configurações, Sobre o telefone). Depois jogue três partidas seguidas.

| O que olhar | Está bom | Me avise se |
|---|---|---|
| Abrir | menu em até 4 segundos | demorar mais, ou aparecer tela branca |
| Tocar em jogar | anda em até 3 segundos | demorar mais |
| Andar com a tela cheia de gente | liso, sem soquinhos | engasgar; diga em que minuto |
| Qualidade em Opções | dá para jogar em Baixa, e Alta é mais bonita | a imagem mudar sozinha toda hora |
| Bater na casa, torre e muralha **com som no alto-falante** | ouve cada golpe, a rachadura e a queda | algum golpe ficar mudo ou virar chiado |
| Vibração | curta, no golpe e na queda | não vibrar, ou incomodar |
| Base | dá para andar entre os terrenos sem gastar sem querer | pagar algo que não quis |
| Bateria | olhe a porcentagem antes e depois de 15 minutos | cair mais de 6 pontos |
| Calor | morno | queimar a mão |
| Botão voltar | pausa a partida | fechar o jogo |
| Sair no meio e voltar | "Continuar" do mesmo ponto | a partida sumir |
| Tela de entrar | "Jogar sem conta" entra direto; as outras duas dizem "ainda não ligado" | ela voltar toda vez |
| Loja: comprar um personagem, uma roupa e um item | aparecem na partida e continuam lá ao abrir de novo | sumir, ou cobrar duas vezes |
| Placa do desastre e do chefe | dá para saber para onde ir sem abrir o mapa | ela tapar algo importante |
| Terceira partida | igual à primeira | ficar mais lenta |

## Gerar de novo

`npm run apk`, com Node 24 ou mais novo (exigência do Capacitor 9; o resto do projeto roda no 22), o SDK do Android 36 instalado e `ANDROID_HOME` apontando para ele. O arquivo sai em `android/app/build/outputs/apk/release/app-release.apk`: enxuto e fechado como o da loja, mas ainda com a assinatura de teste. O nome é "Terraboom (teste)" e o identificador, `app.domina80.teste`, é diferente do da loja: os dois podem ficar no mesmo celular.

Os ícones saem de `node tools/loja-arte.mjs icones`.
