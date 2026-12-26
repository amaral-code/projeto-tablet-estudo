# Decisões

Uma linha de contexto, uma de escolha. A mais nova em cima dentro de cada seção.

## Projeto

- **Onde mora o código.** O repositório aberto nesta sessão é o do app de estudo. O jogo ficou isolado em `domina70/`, sem tocar em nada do app, e sai de lá com histórico por `git subtree split --prefix=domina70`.
- **Versões, conferidas em 26/12/2026.** Phaser 4.3.0, Vite 8.4.6, TypeScript 7.1.2, Vitest 5.1.2: as estáveis mais recentes. Playwright ficou em 1.63.0 porque é a versão que casa com o navegador já instalado no ambiente.
- **Capacitor, AdMob, RevenueCat, métricas e Sentry** só entram na fase 3 ou 4, quando houver o que testar. Instalar antes só envelhece dependência.

- **Painel em `admin/`, com pacotes próprios.** React e servidor nunca entram no jogo. As duas partes só dividem o contrato `src/services/events.ts`. O porquê de cada escolha está em `ADMIN_PLAN.md`.
- **O jogo pergunta antes de contar** e não usa identificador nenhum. Sem `VITE_COLETOR_URL`, nem pergunta nem envia.

## Regras do jogo

- **Cada casa nasce no centro de uma região** (campo, deserto, neve, selva, vulcão), com fronteira torta. Lago inteiro é água, gelo ou lava, nunca misturado; na regra tudo isso só impede a passagem.
- **Um gigante por região**, longe das casas. Vale muito, também pode ser domado e custa quatro vezes mais comida.
- **O poder do herói é a única ação que não nasce do movimento.** O comando é `{ dx, dy, tool, power }`, igual para pessoa e bot. Um toque, um efeito, recarga de 15 a 28 segundos.
- **Casa firme no começo.** O dano em construção começa pela metade, chega ao normal aos 8 minutos e quadruplica até os 16. É o que segura a partida entre 10 e 20 minutos.
- **Primeiras partidas fáceis:** o bot decide devagar e só ataca a pessoa quando está bem mais forte. Não ganha nem perde recurso.
- **Loja vende aparência e variedade.** Ouro vem de jogar. O bônus de velocidade dos anúncios é de 8% e só vale contra bots; quando houver partida entre pessoas, ele fica de fora.
- **Anúncio é demonstração**, escrito na tela. A troca por AdMob acontece atrás de `services/ads.ts`.

- **Tudo nasce do movimento.** Construir, recrutar, caçar e domar são lugares onde o herói fica parado. Assim o jogo inteiro cabe em um dedo, e o comando de cada império é só um vetor.
- **Postos em lugares marcados.** O mapa traz os terrenos prontos, a cerca de 7 células um do outro. A pessoa vê para onde crescer, o bot não precisa inventar posição e o mapa fica legível.
- **Posto só toma célula neutra.** Para tomar terra alheia é preciso derrubar o posto. A fronteira só muda quando algo visível acontece.
- **Célula liberada vai para o posto mais próximo que a alcança**, ou fica neutra. Sem isso sobrariam buracos que ninguém consegue tomar.
- **Pedra vira torre.** A torre aguenta mais, atira e também recruta, então serve de base avançada. Muros ficam para a fase 2.
- **Soldado ajuda a coletar** quando não há inimigo perto. O exército acelera a economia e ninguém precisa voltar a cortar árvore sozinho aos 5 minutos.
- **Lobo domado não morre.** Desmaia e volta ao trono. O pedido diz "aliado até o fim da partida", e perder um lobo com nome seria a pior sensação do jogo. O soldado some de vez.
- **Lobo de império eliminado volta a ser selvagem** e pode ser domado de novo.
- **Lobo selvagem só revida.** Ninguém perde a primeira partida para um animal.
- **Metade do território do trono caído**: os postos mais próximos do trono passam para o vencedor até completar exatamente metade das células. O resto fica neutro.

## Técnica

- **Simulação a 30 passos por segundo**, com posições interpoladas na tela. Metade do custo de 60, com o mesmo aspecto.
- **Sem seno, cosseno ou potência nas regras.** O resultado desses varia entre navegadores e quebraria a repetição exata no servidor da fase 5.
- **Território desenhado na placa de vídeo.** Uma textura de 1 pixel por célula guarda dono, dono anterior e avanço da onda. Só as células que mudam são reescritas, e a borda sai lisa em qualquer zoom.
- **Placar em HTML por cima do jogo.** Texto nítido, acessível e fácil de traduzir.
