# Vídeos do TikTok

Gravam o jogo de verdade, quadro a quadro, em 1080x1920, com os sons e a música do jogo em arquivo. As cenas são arrumadas (lugar, chefe, vida) e as regras correm dali em diante.

    npx vite --port 5203 --strictPort
    node tools/tiktok/rec.cjs b-kraken 15   # rascunho: um quadro a cada 15
    node tools/tiktok/rec.cjs b-kraken      # final (precisa do Playwright)
    bash tools/tiktok/monta.sh              # junta trechos, música e volume (precisa do ffmpeg)

`cenas.js` tem as cenas e os textos; `t-0` a `t-4` são só a música. Quadros em `out/tiktok-q`, vídeos em `out/tiktok-en`.
Texto entre 96 e 220 px do alto e nada importante abaixo de 620 px: é onde o TikTok põe os botões e a legenda.
Nomes de chefe e desastre iguais aos do jogo em inglês (`src/i18n/names.ts`).

## O vídeo de 30 segundos

`geral.js` tem as cenas (`z-01` a `z-13` e `m-2`), sem texto; `letras.cjs pt` e `letras.cjs en` fazem a camada de texto; `geral.sh` junta tudo em `out/tiktok-en/terraboom-30s-pt.mp4` e `-en.mp4`. A música é a cena `t-9`.
No desfile dos bichos o campo é esvaziado para todos aparecerem; os bichos e o desenho são os do jogo.
