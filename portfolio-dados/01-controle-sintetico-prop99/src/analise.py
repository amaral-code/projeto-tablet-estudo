"""Efeito da Proposition 99 (Califórnia, jan/1989) no consumo de cigarros.

Controle sintético com três testes de robustez: placebo no espaço, placebo no
tempo e retirada de um doador por vez. Rode com: python src/analise.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize

RAIZ = Path(__file__).resolve().parents[1]
CALIFORNIA, ANO_LEI, ANO_INICIAL = "CA", 1989, 1970

# O painel de Baltagi numera os 51 estados (com DC) em ordem alfabética do nome.
UFS = (
    "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT "
    "NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY"
).split()

# Fora do grupo de controle, seguindo Abadie, Diamond e Hainmueller (2010): estados
# com programa antitabaco próprio ou aumento grande de imposto, e DC.
EXCLUIDOS = {"AZ", "MA", "FL", "MD", "MI", "NJ", "NY", "WA", "DC"}


def carregar(caminho=RAIZ / "data" / "cigar.csv"):
    df = pd.read_csv(caminho)
    df["uf"] = df["state"].map(lambda codigo: UFS[codigo - 1])
    df["year"] += 1900
    return df


def painel(df, coluna="sales", inicio=ANO_INICIAL):
    """Matriz ano x estado."""
    largo = df.pivot(index="year", columns="uf", values=coluna)
    return largo.loc[largo.index >= inicio]


def pesos_sinteticos(alvo, doadores):
    """Pesos >= 0 com soma 1 que minimizam o erro quadrático no pré-tratamento."""
    n = doadores.shape[1]
    escala = np.std(alvo) or 1.0
    y, x = alvo / escala, doadores / escala

    resultado = minimize(
        lambda w: np.mean((y - x @ w) ** 2),
        np.full(n, 1 / n),
        jac=lambda w: -2 * x.T @ (y - x @ w) / len(y),
        bounds=[(0, 1)] * n,
        constraints={"type": "eq", "fun": lambda w: w.sum() - 1, "jac": lambda w: np.ones(n)},
        method="SLSQP",
        options={"maxiter": 2000, "ftol": 1e-12},
    )
    if not resultado.success:
        raise RuntimeError(f"Otimização não convergiu: {resultado.message}")
    pesos = np.clip(resultado.x, 0, None)
    return pesos / pesos.sum()


def controle_sintetico(largo, tratado, doadores, ano_lei=ANO_LEI):
    pre = largo.index < ano_lei
    w = pesos_sinteticos(largo.loc[pre, tratado].to_numpy(), largo.loc[pre, doadores].to_numpy())
    sintetico = largo[doadores] @ w
    gap = largo[tratado] - sintetico
    rmspe_pre = float(np.sqrt((gap[pre] ** 2).mean()))
    rmspe_pos = float(np.sqrt((gap[~pre] ** 2).mean()))
    return {
        "pesos": pd.Series(w, index=doadores).sort_values(ascending=False),
        "sintetico": sintetico,
        "gap": gap,
        "rmspe_pre": rmspe_pre,
        "razao": rmspe_pos / rmspe_pre,
        "efeito": float(gap[~pre].mean()),
    }


def placebo_espaco(largo, doadores):
    """Finge que cada doador recebeu a lei. A Califórnia nunca entra como doadora."""
    return {uf: controle_sintetico(largo, uf, [d for d in doadores if d != uf]) for uf in doadores}


def valor_p(razao_tratado, razoes_placebo):
    """Teste de permutação: posição da Califórnia entre todas as razões RMSPE pós/pré."""
    razoes = np.asarray(razoes_placebo)
    return float((1 + (razoes >= razao_tratado).sum()) / (1 + len(razoes)))


def diferenca_em_diferencas(largo, tratado, doadores, ano_lei=ANO_LEI):
    pre = largo.index < ano_lei
    controle = largo[doadores].mean(axis=1)
    delta_tratado = largo.loc[~pre, tratado].mean() - largo.loc[pre, tratado].mean()
    return float(delta_tratado - (controle[~pre].mean() - controle[pre].mean()))


def executar():
    df = carregar()
    largo = painel(df)
    doadores = [uf for uf in largo.columns if uf not in EXCLUIDOS | {CALIFORNIA}]
    todos = [uf for uf in largo.columns if uf != CALIFORNIA]

    base = controle_sintetico(largo, CALIFORNIA, doadores)
    placebos = placebo_espaco(largo, doadores)
    ativos = base["pesos"][base["pesos"] > 0.01]
    sem_um = {
        uf: controle_sintetico(largo, CALIFORNIA, [d for d in doadores if d != uf])["efeito"]
        for uf in ativos.index
    }
    # Placebo no tempo: lei falsa em 1983, usando só anos anteriores à lei verdadeira.
    falso = controle_sintetico(largo.loc[largo.index < ANO_LEI], CALIFORNIA, doadores, ano_lei=1983)

    pop = painel(df, "pop")[CALIFORNIA]
    pos = base["gap"].index >= ANO_LEI
    macos_mi = float(-(base["gap"][pos] * pop[pos]).sum() / 1000)  # pop está em milhares

    resumo = {
        "n_doadores": len(doadores),
        "rmspe_pre": base["rmspe_pre"],
        "efeito_medio_1989_1992": base["efeito"],
        "efeito_relativo_pct": 100 * base["efeito"] / float(base["sintetico"][pos].mean()),
        "efeito_1992": float(base["gap"].iloc[-1]),
        "macos_evitados_milhoes": macos_mi,
        "razao_rmspe": base["razao"],
        "valor_p_placebo": valor_p(base["razao"], [p["razao"] for p in placebos.values()]),
        "placebos_com_razao_maior": sorted(
            uf for uf, p in placebos.items() if p["razao"] >= base["razao"]
        ),
        "did_simples": diferenca_em_diferencas(largo, CALIFORNIA, doadores),
        "efeito_com_todos_os_estados": controle_sintetico(largo, CALIFORNIA, todos)["efeito"],
        "efeito_pre_desde_1963": controle_sintetico(painel(df, inicio=1963), CALIFORNIA, doadores)[
            "efeito"
        ],
        "faixa_sem_um_doador": [min(sem_um.values()), max(sem_um.values())],
        "placebo_no_tempo_1983": falso["efeito"],
        "pesos": ativos.round(3).to_dict(),
        "gap_por_ano": {int(a): float(v) for a, v in base["gap"][pos].items()},
    }
    return resumo, largo, base, placebos


def graficos(largo, base, placebos, resumo):
    from estilo import AZUL, CINZA, CINZA_CLARO, LARANJA, TEXTO_2, plt, salvar, titulo

    fig, ax = plt.subplots(figsize=(8, 4.6))
    ax.plot(largo.index, largo[CALIFORNIA], color=AZUL)
    ax.plot(largo.index, base["sintetico"], color=LARANJA, linestyle="--")
    ax.axvline(ANO_LEI - 0.5, color=CINZA, linewidth=1)
    ax.text(ANO_LEI - 0.7, 128, "Prop 99", ha="right", color=TEXTO_2)
    ax.text(1992.2, largo[CALIFORNIA].iloc[-1], "Califórnia", va="center")
    ax.text(1992.2, base["sintetico"].iloc[-1], "Sintética", va="center")
    ax.set_ylim(0, 140)
    ax.set_ylabel("Maços por habitante por ano")
    titulo(
        ax,
        f"Consumo ficou {abs(resumo['efeito_relativo_pct']):.0f}% abaixo do esperado sem a lei",
        "Califórnia real e Califórnia sintética, 1970 a 1992",
    )
    salvar(fig, RAIZ / "reports" / "1-real-vs-sintetica.png")

    fig, ax = plt.subplots(figsize=(8, 4.6))
    mostrados = {u: p for u, p in placebos.items() if p["rmspe_pre"] <= 3 * base["rmspe_pre"]}
    for p in mostrados.values():
        ax.plot(p["gap"].index, p["gap"], color=CINZA_CLARO, linewidth=1)
    ax.plot(base["gap"].index, base["gap"], color=AZUL, linewidth=2.5)
    ax.axhline(0, color=CINZA, linewidth=1)
    ax.axvline(ANO_LEI - 0.5, color=CINZA, linewidth=1)
    ax.text(1992.2, base["gap"].iloc[-1], "Califórnia", va="center")
    ax.set_ylabel("Diferença para o sintético (maços por hab.)")
    titulo(
        ax,
        "A queda da Califórnia comparada com leis que não existiram",
        f"Cinza: {len(mostrados)} estados placebo com ajuste pré-lei aceitável "
        "(erro até 3x o da Califórnia)",
    )
    salvar(fig, RAIZ / "reports" / "2-placebos.png")


if __name__ == "__main__":
    resumo, *partes = executar()
    texto = json.dumps(resumo, indent=2, ensure_ascii=False)
    (RAIZ / "reports" / "resultados.json").write_text(texto + "\n", encoding="utf-8")
    graficos(*partes, resumo)
    print(texto)
