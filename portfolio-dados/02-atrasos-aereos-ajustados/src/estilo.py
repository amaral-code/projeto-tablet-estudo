"""Estilo único dos gráficos do projeto (fundo claro, grade discreta, texto neutro)."""

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

AZUL, LARANJA, VERDE = "#257de0", "#f47230", "#00b894"
CINZA, CINZA_CLARO = "#8a8a8a", "#d4d4d4"
TEXTO, TEXTO_2 = "#191919", "#666666"

plt.rcParams.update(
    {
        "figure.facecolor": "white",
        "savefig.dpi": 200,
        "font.size": 10,
        "text.color": TEXTO,
        "axes.edgecolor": CINZA_CLARO,
        "axes.labelcolor": TEXTO_2,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "axes.axisbelow": True,
        "grid.color": "#ececec",
        "grid.linewidth": 0.8,
        "xtick.color": TEXTO_2,
        "ytick.color": TEXTO_2,
        "lines.linewidth": 2,
        "legend.frameon": False,
    }
)


def titulo(ax, principal, detalhe=""):
    """Título com a conclusão e, abaixo, o que está sendo medido."""
    ax.set_title(principal, loc="left", fontsize=12, fontweight="bold", pad=26 if detalhe else 10)
    if detalhe:
        ax.text(0, 1.03, detalhe, transform=ax.transAxes, fontsize=9, color=TEXTO_2)


def salvar(fig, caminho):
    fig.savefig(caminho, bbox_inches="tight")
    plt.close(fig)
