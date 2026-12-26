# Onde a equipe parou

O dono pediu para parar e testar. A versão jogável é a do `src/` deste ramo. O que está nesta pasta **ainda não entrou no jogo**.

| Arquivo | Missão | Estado |
|---|---|---|
| `5-chao.patch` | Chão realista (areia, terra, duna, neve, gelo, caverna, água) | Compila e abre. Falta: conferir uma partida inteira, desempenho (cerca de um terço dos quadros por segundo no teste sem placa de vídeo) e o território azul, que parece um lago |
| `3-botoes.patch` | Placar de recursos, dicas e controle | Compila. Falta a parte do placar e testar |
| `4-mundo.patch` | Biomas, cavernas, chefes, animais secretos, civilizações | No meio. Os tipos compilam; o resto não foi testado |

Para retomar uma missão: `git apply em-andamento/<arquivo>` em cima do commit `dd99f0e` (a partir da raiz do repositório, `git apply domina70/em-andamento/<arquivo>`).

O estúdio de arte 3D já está em `tools/bake/`: `kit.py` (câmera, luz, materiais, escultura, pelo), `beasts.py` (animais), `people.py` (pessoas) e dois modelos, `lobo` e `heroi_egito`. Ambiente: `uv venv /opt/bake --python 3.13` e `uv pip install --python /opt/bake/bin/python bpy pillow numpy scipy scikit-image`. Falta: `pack.py`, o carregador de sprites no jogo, e conferir a última mudança de postura das mãos do herói.

Defeitos conhecidos, ainda sem correção:

1. O caminho dos bots não desvia de construções (`src/sim/path.ts`).
2. Herói de bot aparece no mapa sem a etiqueta BOT; no placar e na tela final ela aparece.
3. Não há atalho de teclado para pausar no computador.

Oito funções de `tools/qa/testador.cjs` ficaram sem resultado porque a rodada foi interrompida (recorde salvo, salvamento corrompido, girar a tela, telas deitada e pequena, vitrine longa, partida só de bots). Rode com `--only <nome>`.
