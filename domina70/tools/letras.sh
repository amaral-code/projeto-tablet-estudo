#!/bin/sh
# Corta as duas letras do jogo para o que ele escreve: português e inglês e espanhol, com os pesos usados em `style.css`.
# Só é preciso rodar de novo se entrar outra língua ou outro peso. Precisa de `pip install fonttools brotli`.
# O nome, o autor e a licença (SIL OFL 1.1) continuam gravados dentro de cada arquivo.
set -e
cd "$(dirname "$0")/.."
CARTAZ=node_modules/@fontsource/lalezar/files/lalezar-latin-400-normal.woff2
TEXTO=node_modules/@fontsource-variable/cairo/files/cairo-latin-wght-normal.woff2
SINAIS="U+20-7E,U+A0-FF,U+2013,U+2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+2212"
TMP=$(mktemp -d)
fonttools varLib.instancer "$TEXTO" wght=600:800 -o "$TMP/cairo.ttf" -q
for par in "$CARTAZ lalezar" "$TMP/cairo.ttf cairo"; do
  set -- $par
  pyftsubset "$1" --unicodes="$SINAIS" --layout-features=kern,mark,ccmp,locl,tnum --no-hinting --desubroutinize \
    --name-IDs=0,1,2,3,4,5,6,13,14 --flavor=woff2 --output-file="src/ui/fonts/$2.woff2"
done
rm -r "$TMP"
ls -l src/ui/fonts
