"""Quantas bicicletas deixar prontas a cada hora? Previsão a serviço da decisão.

Problema do jornaleiro: faltar bicicleta custa mais do que sobrar, então o alvo
certo é um quantil da demanda, não a média. Rode com: python src/analise.py
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from joblib import Parallel, delayed
from sklearn.ensemble import HistGradientBoostingRegressor

RAIZ = Path(__file__).resolve().parents[1]
CUSTO_FALTA, CUSTO_SOBRA = 4.0, 1.0
# Sem dia do ano: todo dia de teste seria inédito e árvore não extrapola.
CALENDARIO = ["hr", "weekday", "workingday", "holiday"]
HISTORICO = ["lag_24h", "lag_168h", "media_4sem", "media_7d"]
CLIMA = ["temp", "hum", "windspeed", "chuva"]
MESES_TESTE = range(7, 13)
BASE, REGRA = "Média das últimas 4 semanas", "Maior das últimas 4 semanas"


def carregar(caminho=RAIZ / "data" / "bikeshare.csv"):
    df = pd.read_csv(caminho)
    df["ts"] = (
        pd.Timestamp("2011-01-01")
        + pd.to_timedelta(df["day"] - 1, unit="D")
        + pd.to_timedelta(df["hr"], unit="h")
    )
    df["chuva"] = df["weathersit"].isin(["light rain/snow", "heavy rain/snow"]).astype(int)
    return df.rename(columns={"bikers": "demanda", "day": "dia_ano"}).sort_values("ts")


def criar_variaveis(df):
    """Só informação com 24 h ou mais de idade: a decisão é tomada na véspera."""
    # Há horas ausentes no arquivo; a grade completa evita que um lag de linhas
    # vire, sem aviso, um lag de tempo diferente.
    grade = pd.date_range(df["ts"].min(), df["ts"].max(), freq="h")
    serie = df.set_index("ts")["demanda"].reindex(grade)
    hist = pd.DataFrame(index=grade)
    hist["lag_24h"] = serie.shift(24)
    hist["lag_168h"] = serie.shift(168)
    semanas = pd.concat([serie.shift(168 * k) for k in range(1, 5)], axis=1)
    hist["media_4sem"], hist["max_4sem"] = semanas.mean(axis=1), semanas.max(axis=1)
    hist["media_7d"] = serie.shift(24).rolling(168, min_periods=100).mean()
    return df.merge(hist, left_on="ts", right_index=True, how="left").reset_index(drop=True)


def custo(demanda, oferta, falta=CUSTO_FALTA, sobra=CUSTO_SOBRA):
    d, q = np.asarray(demanda, float), np.asarray(oferta, float)
    return falta * np.maximum(d - q, 0) + sobra * np.maximum(q - d, 0)


def quantil_otimo(falta=CUSTO_FALTA, sobra=CUSTO_SOBRA):
    return falta / (falta + sobra)


def modelo(perda, quantil=None):
    return HistGradientBoostingRegressor(
        loss=perda, quantile=quantil, max_iter=250, learning_rate=0.05,
        min_samples_leaf=30, random_state=0,
    )  # fmt: skip


def politicas_do_mes(treino, teste, quantil):
    """Cada política devolve a quantidade de bicicletas para cada hora do teste."""
    x = CALENDARIO + HISTORICO
    saida = {}

    saida[BASE] = teste["media_4sem"]
    saida[REGRA] = teste["max_4sem"]
    media = modelo("squared_error").fit(treino[x], treino["demanda"])
    saida["Modelo da média"] = media.predict(teste[x])

    # Calibração: últimos 28 dias do treino ficam fora do ajuste do quantil e
    # servem para medir quanto o quantil previsto precisa subir ou descer.
    corte = treino["ts"].max() - pd.Timedelta(days=28)
    ajuste, calibra = treino[treino["ts"] <= corte], treino[treino["ts"] > corte]

    media_aj = modelo("squared_error").fit(ajuste[x], ajuste["demanda"])
    folga = np.quantile(calibra["demanda"] - media_aj.predict(calibra[x]), quantil)
    saida["Média + folga fixa"] = media.predict(teste[x]) + folga

    direto = modelo("quantile", quantil).fit(treino[x], treino["demanda"])
    saida["Quantil"] = direto.predict(teste[x])

    q_aj = modelo("quantile", quantil).fit(ajuste[x], ajuste["demanda"])
    previsto = np.maximum(q_aj.predict(calibra[x]), 1)
    fator = np.quantile(calibra["demanda"] / previsto, quantil)
    saida["Quantil recalibrado"] = direto.predict(teste[x]) * fator

    # Teto teórico: usa o clima observado na hora, que na véspera ninguém conhece.
    teto = modelo("quantile", quantil).fit(treino[x + CLIMA], treino["demanda"])
    saida["Quantil com clima perfeito (teto)"] = teto.predict(teste[x + CLIMA])
    return {nome: np.round(np.maximum(v, 0)) for nome, v in saida.items()}


def separar(df, mes):
    """Origem móvel: o treino termina na véspera do primeiro dia do mês de teste."""
    inicio = pd.Timestamp(2011, mes, 1)
    treino = df[(df["ts"] < inicio) & df["lag_168h"].notna()]
    return treino, df[df["ts"].dt.month == mes].dropna(subset=["media_4sem"])


def _rodar_mes(df, mes, quantil):
    treino, teste = separar(df, mes)
    colunas = {"ts": teste["ts"], "demanda": teste["demanda"]}
    return [
        pd.DataFrame({"politica": nome, **colunas, "oferta": q})
        for nome, q in politicas_do_mes(treino, teste, quantil).items()
    ]


def backtest(df, falta=CUSTO_FALTA, sobra=CUSTO_SOBRA):
    """Testa jul. a dez., um mês por processo."""
    q = quantil_otimo(falta, sobra)
    meses = Parallel(n_jobs=-1)(delayed(_rodar_mes)(df, m, q) for m in MESES_TESTE)
    r = pd.concat([parte for mes in meses for parte in mes], ignore_index=True)
    r["custo"] = custo(r["demanda"], r["oferta"], falta, sobra)
    return r


def resumir(r):
    g = r.assign(
        atendida=r["demanda"] <= r["oferta"], perdida=(r["demanda"] - r["oferta"]).clip(lower=0)
    ).groupby("politica")
    t = pd.DataFrame(
        {
            "custo_por_hora": g["custo"].mean(),
            "horas_sem_falta_pct": 100 * g["atendida"].mean(),
            "viagens_perdidas_pct": 100 * g["perdida"].sum() / g["demanda"].sum(),
            "oferta_media": g["oferta"].mean(),
        }
    )
    base = t.loc[BASE, "custo_por_hora"]
    t["economia_vs_base_pct"] = 100 * (1 - t["custo_por_hora"] / base)
    return t.sort_values("custo_por_hora")


def ic_economia(r, a, b, n=2000, semente=0):
    """IC 95% da economia de `a` sobre `b`, reamostrando semanas inteiras."""
    p = r[r["politica"].isin([a, b])].copy()
    p["semana"] = (p["ts"] - pd.Timestamp("2011-01-01")).dt.days // 7
    s = p.pivot_table(index="semana", columns="politica", values="custo", aggfunc="sum")
    i = np.random.default_rng(semente).integers(0, len(s), (n, len(s)))
    boot = 100 * (1 - s[a].to_numpy()[i].sum(1) / s[b].to_numpy()[i].sum(1))
    ponto = 100 * (1 - s[a].sum() / s[b].sum())
    return [float(ponto), *map(float, np.quantile(boot, [0.025, 0.975]))]


def graficos(tabela, r):
    from estilo import AZUL, CINZA_CLARO, LARANJA, plt, salvar, titulo

    t = tabela.sort_values("custo_por_hora", ascending=False)
    fig, ax = plt.subplots(figsize=(8, 4))
    cores = [CINZA_CLARO if "teto" in n else AZUL for n in t.index]
    ax.barh(t.index, t["custo_por_hora"], color=cores, height=0.6)
    for i, v in enumerate(t["custo_por_hora"]):
        ax.text(v + 1, i, f"{v:.0f}", va="center")
    ax.grid(axis="y", visible=False)
    ax.set_xlabel("Custo médio por hora (sobra de 1 bicicleta = 1)")
    titulo(
        ax,
        "Mirar o quantil certo custa menos do que mirar a média",
        "Backtest de jul. a dez. de 2011, faltar custa 4x sobrar",
    )
    salvar(fig, RAIZ / "reports" / "1-custo-por-politica.png")

    semana = r[(r["ts"] >= "2011-10-10") & (r["ts"] < "2011-10-17")]
    fig, ax = plt.subplots(figsize=(9, 4))
    real = semana[semana["politica"] == "Quantil"]
    ax.step(real["ts"], real["oferta"], color=LARANJA, where="mid", label="Bicicletas prontas")
    ax.plot(real["ts"], real["demanda"], color=AZUL, label="Demanda")
    ax.set_ylabel("Bicicletas por hora")
    ax.set_ylim(0)
    ax.set_xticks(pd.date_range("2011-10-10", periods=7), [f"{d}/10" for d in range(10, 17)])
    ax.legend(loc="upper right", ncols=2, bbox_to_anchor=(1, 1.12))
    titulo(ax, "Uma semana da política de quantil", "10 a 16 de outubro de 2011")
    salvar(fig, RAIZ / "reports" / "2-semana.png")


def executar():
    df = criar_variaveis(carregar())
    r = backtest(df)
    tabela = resumir(r)
    sensibilidade = {}
    for falta in (1.0, 2.0, 9.0):
        s = resumir(backtest(df, falta=falta))["custo_por_hora"]
        sensibilidade[f"falta custa {falta:.0f}x"] = {
            n: float(s[n]) for n in (BASE, REGRA, "Modelo da média", "Quantil")
        }
    resumo = {
        "horas_testadas": int(r["ts"].nunique()),
        "horas_ausentes_no_arquivo": 365 * 24 - len(df),
        "quantil_alvo": quantil_otimo(),
        "politicas": tabela.round(2).to_dict("index"),
        "economia_quantil_vs_base_ic95": ic_economia(r, "Quantil", BASE),
        "economia_quantil_vs_regra_ic95": ic_economia(r, "Quantil", REGRA),
        "economia_quantil_vs_media_ic95": ic_economia(r, "Quantil", "Modelo da média"),
        "economia_quantil_vs_folga_ic95": ic_economia(r, "Quantil", "Média + folga fixa"),
        "economia_recalibrado_vs_quantil_ic95": ic_economia(r, "Quantil recalibrado", "Quantil"),
        "sensibilidade_custo_por_hora": sensibilidade,
    }
    return resumo, tabela, r


if __name__ == "__main__":
    resumo, tabela, r = executar()
    texto = json.dumps(resumo, indent=2, ensure_ascii=False)
    (RAIZ / "reports" / "resultados.json").write_text(texto + "\n", encoding="utf-8")
    graficos(tabela, r)
    print(texto)
