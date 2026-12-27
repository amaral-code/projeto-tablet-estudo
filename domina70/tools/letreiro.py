"""Nome do jogo em traço, para a tela de carregar: ela aparece antes de a letra do jogo chegar.

Rode quando o nome mudar e cole o resultado nos dois <path> de letra do letreiro em index.html.
    pip install fonttools brotli
    python3 tools/letreiro.py Terra boom
"""
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

SIZE = 100

font = TTFont(Path(__file__).parent.parent / 'src/ui/fonts/lalezar.woff2')
glyphs, names = font.getGlyphSet(), font.getBestCmap()
k = SIZE / font['head'].unitsPerEm
# Cada palavra começa em 0: quem centraliza é a página, com a largura escrita embaixo.
for word in sys.argv[1:]:
    out, x = [], 0
    for ch in word:
        name = names[ord(ch)]
        pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
        glyphs[name].draw(TransformPen(pen, (k, 0, 0, -k, x, 0)))
        out.append(pen.getCommands())
        x += font['hmtx'][name][0] * k
    print(''.join(out), '\nlargura:', round(x), '\n')
