"""Quem aprovar? Política de crédito por lucro esperado, com scorecard auditável.

Compara scorecard WoE + regressão logística com gradient boosting, em validação
cruzada repetida, e mede o preço de não usar idade e estado civil.
Rode com: python src/analise.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline

RAIZ = Path(__file__).resolve().parents[1]
NUMERICAS = ["Seniority", "Time", "Expenses", "Income", "Assets", "Debt", "Amount", "Price"]
CATEGORICAS = ["Home", "Records", "Job"]
SENSIVEIS_NUM, SENSIVEIS_CAT = ["Age"], ["Marital"]

# Premissas econômicas (não estão na base). Ver sensibilidade no README.
MARGEM_ANUAL, LGD = 0.12, 0.55


def carregar(caminho=RAIZ / "data" / "credit_data.csv"):
    df = pd.read_csv(caminho)
    df["mau"] = (df["Status"] == "bad").astype(int)
    df["entrada_pct"] = 1 - df["Amount"] / df["Price"]
    df["parcela_renda"] = (df["Amount"] / df["Time"]) / df["Income"]
    return df


class WoE(BaseEstimator, TransformerMixin):
    """Troca cada faixa pelo peso da evidência: ln(% de bons / % de maus).

    Ausente é uma faixa própria, porque não informar renda também é informação.
    """

    def __init__(self, numericas=(), categoricas=(), faixas=5, suavizacao=0.5):
        self.numericas = numericas
        self.categoricas = categoricas
        self.faixas = faixas
        self.suavizacao = suavizacao

    def _faixa(self, x, coluna):
        if coluna in self.cortes_:
            numero = np.searchsorted(self.cortes_[coluna], x[coluna], side="left")
            faixa = pd.Series(numero, index=x.index).astype(str)
            return faixa.where(x[coluna].notna(), "ausente")
        return x[coluna].astype(object).where(x[coluna].notna(), "ausente")

    def fit(self, x, y):
        y = pd.Series(np.asarray(y), index=x.index)
        quantis = np.linspace(0, 1, self.faixas + 1)[1:-1]
        self.cortes_ = {c: np.unique(x[c].quantile(quantis)) for c in self.numericas}
        self.mapas_, self.iv_ = {}, {}
        a = self.suavizacao
        for c in [*self.numericas, *self.categoricas]:
            f = self._faixa(x, c)
            maus, total = y.groupby(f).sum(), y.groupby(f).size()
            bons = total - maus
            k = len(total)
            p_bom = (bons + a) / (bons.sum() + a * k)
            p_mau = (maus + a) / (maus.sum() + a * k)
            self.mapas_[c] = np.log(p_bom / p_mau)
            self.iv_[c] = float(((p_bom - p_mau) * self.mapas_[c]).sum())
        return self

    def transform(self, x):
        colunas = [*self.numericas, *self.categoricas]
        # Categoria nunca vista no treino recebe 0: evidência neutra.
        return np.column_stack(
            [self._faixa(x, c).map(self.mapas_[c]).fillna(0).to_numpy(float) for c in colunas]
        )


def colunas(sensiveis):
    num = [*NUMERICAS, "entrada_pct", "parcela_renda"] + (SENSIVEIS_NUM if sensiveis else [])
    return num, CATEGORICAS + (SENSIVEIS_CAT if sensiveis else [])


def criar_modelo(tipo, sensiveis=False):
    num, cat = colunas(sensiveis)
    if tipo == "scorecard":
        return make_pipeline(WoE(num, cat), LogisticRegression(max_iter=1000))
    return HistGradientBoostingClassifier(
        max_iter=150, learning_rate=0.05, max_leaf_nodes=8, min_samples_leaf=40,
        l2_regularization=1.0, categorical_features="from_dtype", random_state=0,
    )  # fmt: skip


def preparar(df, sensiveis=False):
    num, cat = colunas(sensiveis)
    x = df[num + cat].copy()
    x[cat] = x[cat].astype("category")
    return x


def pd_fora_da_amostra(df, tipo, sensiveis=False, repeticoes=5):
    """Probabilidade de mau para cada cliente, sempre prevista sem ver o cliente."""
    x, y = preparar(df, sensiveis), df["mau"].to_numpy()
    saida = np.zeros((repeticoes, len(df)))
    for r in range(repeticoes):
        for tr, te in StratifiedKFold(5, shuffle=True, random_state=r).split(x, y):
            m = criar_modelo(tipo, sensiveis).fit(x.iloc[tr], y[tr])
            saida[r, te] = m.predict_proba(x.iloc[te])[:, 1]
    return saida


def margem_contrato(df, margem_anual=MARGEM_ANUAL):
    """Margem total por real emprestado: saldo médio de metade do valor no prazo."""
    return margem_anual * df["Time"].to_numpy() / 12 / 2


def lucro_se_aprovar(df, margem_anual=MARGEM_ANUAL, lgd=LGD):
    m, valor = margem_contrato(df, margem_anual), df["Amount"].to_numpy()
    return np.where(df["mau"] == 1, -lgd * valor, m * valor)


def aprovar(prob_mau, df, margem_anual=MARGEM_ANUAL, lgd=LGD):
    """Aprova quando o lucro esperado é positivo: PD < margem / (margem + LGD).

    O corte sai das premissas econômicas, não de busca nos dados, então não há
    ajuste do limite na amostra em que o lucro é medido.
    """
    m = margem_contrato(df, margem_anual)
    return prob_mau < m / (m + lgd)


def avaliar(probs, df, **economia):
    y, lucro = df["mau"].to_numpy(), lucro_se_aprovar(df, **economia)
    ap = np.array([aprovar(p, df, **economia) for p in probs])
    return {
        "auc": float(np.mean([roc_auc_score(y, p) for p in probs])),
        "brier": float(np.mean([brier_score_loss(y, p) for p in probs])),
        "aprovacao_pct": float(100 * ap.mean()),
        "inadimplencia_aprovados_pct": float(100 * np.mean([y[a].mean() for a in ap])),
        "lucro_por_1000_pedidos": float(1000 * np.mean([(lucro * a).mean() for a in ap])),
    }


def ic_diferenca_lucro(df, probs_a, probs_b, n=2000, semente=0):
    """IC 95% (bootstrap de clientes) de lucro(a) - lucro(b) por mil pedidos."""
    lucro = lucro_se_aprovar(df)
    a = np.mean([aprovar(p, df) for p in probs_a], axis=0) * lucro
    b = lucro if probs_b is None else np.mean([aprovar(p, df) for p in probs_b], axis=0) * lucro
    d = a - b
    i = np.random.default_rng(semente).integers(0, len(d), (n, len(d)))
    return [float(1000 * d.mean()), *map(float, np.quantile(1000 * d[i].mean(1), [0.025, 0.975]))]


def aprovacao_por_idade(df, probs):
    """Bons pagadores aprovados por faixa etária: onde a política erra contra quem paga."""
    faixa = pd.cut(df["Age"], [17, 25, 35, 50, 100], labels=["18-25", "26-35", "36-50", "51+"])
    ap = np.mean([aprovar(p, df) for p in probs], axis=0)
    t = pd.DataFrame({"faixa": faixa, "aprovado": ap, "mau": df["mau"]})
    g = t.groupby("faixa", observed=True)
    return pd.DataFrame(
        {
            "clientes": g.size(),
            "maus_pct": 100 * g["mau"].mean(),
            "aprovacao_pct": 100 * g["aprovado"].mean(),
            "bons_aprovados_pct": 100
            * t[t["mau"] == 0].groupby("faixa", observed=True)["aprovado"].mean(),
        }
    ).round(1)


def graficos(df, probs, resumo):
    from estilo import AZUL, CINZA, LARANJA, plt, salvar, titulo

    lucro, m = lucro_se_aprovar(df), margem_contrato(df)
    fig, ax = plt.subplots(figsize=(8, 4.6))
    for nome, cor, estilo in (("scorecard", AZUL, "-"), ("boosting", LARANJA, "--")):
        p = probs[nome].mean(axis=0)
        # Ordena pelo retorno esperado por real e aprova do melhor para o pior.
        ordem = np.argsort(-((1 - p) * m - p * LGD))
        curva = np.cumsum(lucro[ordem]) / len(df)
        x = 100 * np.arange(1, len(df) + 1) / len(df)
        ax.plot(x, curva, color=cor, linestyle=estilo, label=nome.capitalize())
    ax.axhline(0, color=CINZA, linewidth=1)
    ax.set_xlabel("Pedidos aprovados, do melhor para o pior, %")
    ax.set_ylabel("Lucro por pedido recebido")
    ax.legend(loc="lower left")
    titulo(
        ax,
        "Aprovar todo mundo destrói o lucro",
        f"Margem de {MARGEM_ANUAL:.0%} ao ano e perda de {LGD:.0%} no calote (premissas)",
    )
    salvar(fig, RAIZ / "reports" / "1-curva-de-lucro.png")

    fig, ax = plt.subplots(figsize=(5.6, 5))
    ax.plot([0, 1], [0, 1], color=CINZA, linewidth=1)
    for nome, cor, marca in (("scorecard", AZUL, "o"), ("boosting", LARANJA, "s")):
        p = probs[nome].mean(axis=0)
        g = pd.DataFrame({"p": p, "y": df["mau"]}).groupby(pd.qcut(p, 10)).mean()
        ax.plot(g["p"], g["y"], color=cor, marker=marca, label=nome.capitalize())
    ax.set(xlabel="Probabilidade prevista de mau", ylabel="Proporção real de maus",
           xlim=(0, 0.9), ylim=(0, 0.9))  # fmt: skip
    ax.legend(loc="upper left")
    titulo(ax, "As probabilidades são confiáveis", "Decis de risco, fora da amostra")
    salvar(fig, RAIZ / "reports" / "2-calibracao.png")


def executar():
    df = carregar()
    probs = {t: pd_fora_da_amostra(df, t) for t in ("scorecard", "boosting")}
    com_sensiveis = pd_fora_da_amostra(df, "scorecard", sensiveis=True)
    lucro = lucro_se_aprovar(df)

    num, cat = colunas(False)
    iv = WoE(num, cat).fit(df, df["mau"]).iv_
    sensibilidade = {}
    for margem in (0.08, 0.12, 0.18):
        for lgd in (0.40, 0.55, 0.70):
            e = {"margem_anual": margem, "lgd": lgd}
            r = avaliar(probs["scorecard"], df, **e)
            sensibilidade[f"margem {margem:.0%}, LGD {lgd:.0%}"] = {
                "aprovacao_pct": round(r["aprovacao_pct"], 1),
                "lucro": round(r["lucro_por_1000_pedidos"]),
                "lucro_aprovando_todos": round(1000 * lucro_se_aprovar(df, **e).mean()),
            }
    resumo = {
        "clientes": len(df),
        "maus_pct": 100 * float(df["mau"].mean()),
        "aprovar_todos_lucro_por_1000": 1000 * float(lucro.mean()),
        "scorecard": avaliar(probs["scorecard"], df),
        "boosting": avaliar(probs["boosting"], df),
        "scorecard_com_idade_e_estado_civil": avaliar(com_sensiveis, df),
        "ganho_scorecard_vs_aprovar_todos_ic95": ic_diferenca_lucro(df, probs["scorecard"], None),
        "ganho_boosting_vs_scorecard_ic95": ic_diferenca_lucro(
            df, probs["boosting"], probs["scorecard"]
        ),
        "ganho_de_usar_sensiveis_ic95": ic_diferenca_lucro(df, com_sensiveis, probs["scorecard"]),
        "por_idade": aprovacao_por_idade(df, probs["scorecard"]).to_dict("index"),
        "valor_da_informacao": dict(sorted(iv.items(), key=lambda kv: -kv[1])),
        "sensibilidade": sensibilidade,
    }
    return resumo, df, probs


if __name__ == "__main__":
    resumo, df, probs = executar()
    texto = json.dumps(resumo, indent=2, ensure_ascii=False)
    (RAIZ / "reports" / "resultados.json").write_text(texto + "\n", encoding="utf-8")
    graficos(df, probs, resumo)
    print(texto)
