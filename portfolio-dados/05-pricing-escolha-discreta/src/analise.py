"""Quando um desconto se paga? Escolha discreta entre duas marcas de suco.

Logit binário com teste em semanas futuras, elasticidades por nível de lealdade
e a margem mínima para a promoção dar lucro. Rode com: python src/analise.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.api as sm
from sklearn.metrics import log_loss, roc_auc_score

RAIZ = Path(__file__).resolve().parents[1]
DESCONTOS = (0.10, 0.20, 0.30, 0.40)
SEGMENTOS = ["Leal à MM", "Dividido", "Leal à CH"]


def carregar(caminho=RAIZ / "data" / "oj.csv"):
    df = pd.read_csv(caminho)
    df["comprou_mm"] = (df["Purchase"] == "MM").astype(int)
    # Lealdade à CH vai de 0 a 1 e resume as compras anteriores do domicílio.
    df["segmento"] = pd.cut(df["LoyalCH"], [-0.01, 1 / 3, 2 / 3, 1.01], labels=SEGMENTOS)
    return df


def matriz(df, lealdade=True, loja=True):
    """Preços pagos por marca; efeito fixo de loja absorve diferenças de público."""
    x = pd.DataFrame({"const": 1.0, "preco_mm": df["SalePriceMM"], "preco_ch": df["SalePriceCH"]})
    if lealdade:
        x["lealdade_ch"] = df["LoyalCH"]
    if loja:
        for s in (2, 3, 4, 7):
            x[f"loja_{s}"] = (df["StoreID"] == s).astype(float)
    return x


def ajustar(df, **opcoes):
    return sm.Logit(df["comprou_mm"], matriz(df, **opcoes)).fit(disp=0)


def participacao(modelo, df, desconto_mm=0.0, **opcoes):
    """Probabilidade de escolher MM se ela ficar `desconto_mm` mais barata."""
    novo = df.assign(SalePriceMM=df["SalePriceMM"] - desconto_mm)
    return np.asarray(modelo.predict(matriz(novo, **opcoes)))


def margem_minima(base, com_desconto, desconto):
    """Margem unitária (em US$, antes do desconto) que empata a promoção.

    Lucro sem promoção: s0 * m. Com promoção: s1 * (m - d).
    Igualando: m = d * s1 / (s1 - s0). Acima disso, a promoção dá lucro.
    """
    return desconto * com_desconto / (com_desconto - base)


def efeitos(modelo, df):
    """Mudança de participação e margem mínima, no total e por segmento."""
    s0 = participacao(modelo, df)
    linhas = []
    for d in DESCONTOS:
        s1 = participacao(modelo, df, d)
        for seg in ["Todos", *SEGMENTOS]:
            i = np.ones(len(df), bool) if seg == "Todos" else (df["segmento"] == seg).to_numpy()
            a, b = s0[i].mean(), s1[i].mean()
            linhas.append((d, seg, 100 * a, 100 * (b - a), margem_minima(a, b, d)))
    nomes = ["desconto", "segmento", "participacao_base_pct", "ganho_pp", "margem_minima"]
    return pd.DataFrame(linhas, columns=nomes)


def elasticidade_propria(modelo, df, passo=0.01):
    s0 = participacao(modelo, df).mean()
    s1 = participacao(modelo, df, passo).mean()
    return float(((s1 - s0) / s0) / (-passo / df["SalePriceMM"].mean()))


def robustez_segmento(df, desconto=0.20):
    """Ajusta um logit por segmento, sem impor a mesma sensibilidade a preço.

    Se a margem mínima por segmento viesse só da curvatura do logit único, a ordem
    dos segmentos mudaria aqui.
    """
    saida = {}
    for seg in SEGMENTOS:
        parte = df[df["segmento"] == seg]
        m = ajustar(parte, loja=False)
        a = participacao(m, parte, loja=False).mean()
        b = participacao(m, parte, desconto, loja=False).mean()
        saida[seg] = {
            "coef_preco_mm": float(m.params["preco_mm"]),
            "erro_padrao": float(m.bse["preco_mm"]),
            "ganho_pp": 100 * float(b - a),
            "margem_minima": float(margem_minima(a, b, desconto)),
        }
    return saida


def validar_no_tempo(df, fracao=0.7):
    """Treina nas primeiras semanas e testa nas últimas, comparando com baselines."""
    corte = df["WeekofPurchase"].quantile(fracao)
    tr, te = df[df["WeekofPurchase"] <= corte], df[df["WeekofPurchase"] > corte]
    y = te["comprou_mm"]
    saida = {"treino": len(tr), "teste": len(te)}
    variantes = {
        "preço + lealdade + loja": {},
        "só preço + loja": {"lealdade": False},
    }
    for nome, op in variantes.items():
        p = ajustar(tr, **op).predict(matriz(te, **op))
        saida[nome] = {"auc": float(roc_auc_score(y, p)), "log_loss": float(log_loss(y, p))}
    constante = np.full(len(te), tr["comprou_mm"].mean())
    saida["participação média do treino"] = {"auc": 0.5, "log_loss": float(log_loss(y, constante))}
    return saida


def bootstrap(df, n=500, semente=0):
    """Reamostra pares loja-semana, porque quem compra junto viu os mesmos preços."""
    rng = np.random.default_rng(semente)
    grupos = list(df.groupby(["StoreID", "WeekofPurchase"]).indices.values())
    tabelas, elasticidades = [], []
    for _ in range(n):
        sorteio = rng.integers(0, len(grupos), len(grupos))
        amostra = df.iloc[np.concatenate([grupos[i] for i in sorteio])].reset_index(drop=True)
        m = ajustar(amostra)
        tabelas.append(efeitos(m, amostra))
        elasticidades.append(elasticidade_propria(m, amostra))
    juntas = pd.concat(tabelas).groupby(["desconto", "segmento"])
    ic = pd.concat(
        [
            juntas[c].quantile(q).rename(f"{c}_{sufixo}")
            for c in ("ganho_pp", "margem_minima")
            for q, sufixo in ((0.025, "inf"), (0.975, "sup"))
        ],
        axis=1,
    )
    return ic.reset_index(), [float(v) for v in np.quantile(elasticidades, [0.025, 0.975])]


def graficos(df, modelo, tabela):
    from estilo import AZUL, CINZA, LARANJA, VERDE, plt, salvar, titulo

    cores = dict(zip(SEGMENTOS, (LARANJA, AZUL, VERDE), strict=True))
    fig, ax = plt.subplots(figsize=(8, 4.6))
    grade = np.linspace(0, 0.5, 26)
    for seg, cor in cores.items():
        i = (df["segmento"] == seg).to_numpy()
        curva = [100 * participacao(modelo, df, d)[i].mean() for d in grade]
        ax.plot(100 * grade, curva, color=cor)
        ax.text(51, curva[-1], seg, va="center")
    ax.set(xlabel="Desconto na Minute Maid, centavos de US$", ylabel="Escolhem Minute Maid, %",
           ylim=(0, 100), xlim=(0, 50))  # fmt: skip
    titulo(
        ax,
        "O desconto move quem está dividido entre as marcas",
        "Participação prevista por nível de lealdade",
    )
    salvar(fig, RAIZ / "reports" / "1-resposta-por-lealdade.png")

    t = tabela[tabela["desconto"] == 0.20].set_index("segmento").loc[["Todos", *SEGMENTOS]]
    fig, ax = plt.subplots(figsize=(8, 3.6))
    y = np.arange(len(t))
    ax.hlines(y, t["margem_minima_inf"], t["margem_minima_sup"], color=AZUL)
    ax.scatter(t["margem_minima"], y, color=AZUL, s=60, zorder=3)
    for i, v in enumerate(t["margem_minima"]):
        ax.text(v, i - 0.2, f"US$ {v:.2f}".replace(".", ","), ha="center")
    preco = df["SalePriceMM"].mean()
    ax.axvline(preco, color=CINZA, linestyle="--", linewidth=1)
    ax.text(
        preco, -0.75, f"preço médio US$ {preco:.2f} ".replace(".", ","), ha="right", color=CINZA
    )
    ax.set_yticks(y, t.index)
    ax.set_ylim(3.5, -1)
    ax.set_xlim(0)
    ax.grid(axis="y", visible=False)
    ax.set_xlabel("Margem unitária mínima para US$ 0,20 de desconto se pagar")
    titulo(ax, "Desconto geral exige margem alta", "Ponto e IC 95% (bootstrap por loja-semana)")
    salvar(fig, RAIZ / "reports" / "2-margem-minima.png")


def executar():
    df = carregar()
    modelo = ajustar(df)
    ic, ic_elasticidade = bootstrap(df)
    tabela = efeitos(modelo, df).merge(ic, on=["desconto", "segmento"])
    sem_lealdade = ajustar(df, lealdade=False)
    s0 = participacao(sem_lealdade, df, lealdade=False).mean()
    s1 = participacao(sem_lealdade, df, 0.20, lealdade=False).mean()
    resumo = {
        "compras": len(df),
        "participacao_mm_pct": 100 * float(df["comprou_mm"].mean()),
        "preco_medio_mm": float(df["SalePriceMM"].mean()),
        "coeficientes": modelo.params.round(3).to_dict(),
        "erros_padrao": modelo.bse.round(3).to_dict(),
        "elasticidade_propria_mm": elasticidade_propria(modelo, df),
        "elasticidade_ic95": ic_elasticidade,
        "robustez_logit_por_segmento_20c": robustez_segmento(df),
        "validacao_temporal": validar_no_tempo(df),
        "ganho_pp_20c_sem_controlar_lealdade": 100 * float(s1 - s0),
        "desconto_20c": tabela[tabela["desconto"] == 0.20].round(3).to_dict("records"),
        "clientes_por_segmento": {k: int(v) for k, v in df["segmento"].value_counts().items()},
    }
    return resumo, df, modelo, tabela


if __name__ == "__main__":
    resumo, df, modelo, tabela = executar()
    texto = json.dumps(resumo, indent=2, ensure_ascii=False)
    (RAIZ / "reports" / "resultados.json").write_text(texto + "\n", encoding="utf-8")
    tabela.round(3).to_csv(RAIZ / "reports" / "descontos.csv", index=False)
    graficos(df, modelo, tabela)
    print(texto)
