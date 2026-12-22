"""Qual companhia falha mais em condições iguais? Voos saindo de Nova York em 2013.

SQL (DuckDB) monta as tabelas; aqui ficam o ajuste por efeitos fixos de rota,
data e hora, e o erro-padrão agrupado por dia. Rode com: python src/analise.py
"""

import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
COMPANHIAS = {
    "9E": "Endeavor", "AA": "American", "AS": "Alaska", "B6": "JetBlue", "DL": "Delta",
    "EV": "ExpressJet", "F9": "Frontier", "FL": "AirTran", "HA": "Hawaiian", "MQ": "Envoy",
    "OO": "SkyWest", "UA": "United", "US": "US Airways", "VX": "Virgin America",
    "WN": "Southwest", "YV": "Mesa",
}  # fmt: skip
MIN_VOOS = 1000


def conectar(caminho=RAIZ / "data" / "voos.parquet"):
    con = duckdb.connect()
    nomes = pd.DataFrame(COMPANHIAS.items(), columns=["carrier", "nome"])  # noqa: F841
    con.execute("create table companhias as select * from nomes")
    sql = (RAIZ / "sql" / "01_voos.sql").read_text(encoding="utf-8")
    con.execute(sql.replace("$caminho", f"'{Path(caminho).as_posix()}'"))
    return con


def consultar(con, arquivo):
    return con.execute((RAIZ / "sql" / arquivo).read_text(encoding="utf-8")).df()


def remover_efeitos(matriz, grupos, tol=1e-8, max_iter=500):
    """Projeções alternadas: tira a média de cada grupo até estabilizar (FWL)."""
    m = matriz.astype(float).copy()
    codigos = [pd.factorize(g)[0] for g in grupos]
    contagens = [np.bincount(c) for c in codigos]
    for _ in range(max_iter):
        maior = 0.0
        for c, n in zip(codigos, contagens, strict=True):
            for j in range(m.shape[1]):
                media = np.bincount(c, weights=m[:, j]) / n
                maior = max(maior, np.abs(media).max())
                m[:, j] -= media[c]
        if maior < tol:
            return m
    raise RuntimeError("Os efeitos fixos não convergiram")


def taxa_ajustada(voos, coluna="carrier", fixos=("rota", "data", "hora")):
    """Taxa de falha por categoria (ex.: companhia) com rota, dia e hora iguais.

    Regressão linear com efeitos fixos. Os coeficientes são recentrados na média
    (ponderada por voos) e somados à taxa geral, para ficarem em % legível.
    """
    cias = np.sort(voos[coluna].unique())
    codigo = np.searchsorted(cias, voos[coluna])
    d = np.eye(len(cias))[codigo]
    y = voos["falha"].to_numpy(float)
    m = remover_efeitos(np.column_stack([y, d]), [voos[f] for f in fixos])
    y_r, x_r = m[:, 0], m[:, 1:]

    # As dummies somam 1, então falta um grau de liberdade: a pseudo-inversa resolve
    # e a recentragem abaixo devolve contrastes que não dependem da referência.
    inversa = np.linalg.pinv(x_r.T @ x_r, rcond=1e-9, hermitian=True)
    beta = inversa @ (x_r.T @ y_r)
    residuo = y_r - x_r @ beta

    dia = pd.factorize(voos["data"])[0]
    g = dia.max() + 1
    escores = np.zeros((g, len(cias)))
    np.add.at(escores, dia, x_r * residuo[:, None])
    cov = inversa @ (escores.T @ escores) @ inversa * g / (g - 1)

    peso = d.mean(axis=0)
    centro = np.eye(len(cias)) - np.outer(np.ones(len(cias)), peso)
    contraste, cov = centro @ beta, centro @ cov @ centro.T
    ep = np.sqrt(np.diag(cov))
    return pd.DataFrame(
        {
            coluna: cias,
            "ajustada_pct": 100 * (y.mean() + contraste),
            "ic_inf": 100 * (y.mean() + contraste - 1.96 * ep),
            "ic_sup": 100 * (y.mean() + contraste + 1.96 * ep),
        }
    )


def executar():
    con = conectar()
    bruto = consultar(con, "02_ranking_bruto.sql")
    voos = con.execute("select carrier, rota, data, hora, falha from voos order by id_voo").df()

    # Só rotas com concorrência permitem separar "companhia" de "rota".
    cias_por_rota = voos.groupby("rota")["carrier"].transform("nunique")
    disputadas = voos[cias_por_rota >= 2]
    ajustado = taxa_ajustada(disputadas)

    tabela = bruto.merge(ajustado, on="carrier").query("voos >= @MIN_VOOS").copy()
    tabela["bruta_rotas_disputadas_pct"] = 100 * tabela["carrier"].map(
        disputadas.groupby("carrier")["falha"].mean()
    )
    disputa = disputadas.groupby("carrier").size() / voos.groupby("carrier").size()
    tabela["pct_em_rota_disputada"] = 100 * tabela["carrier"].map(disputa)
    tabela["posicao_bruta"] = tabela["bruta_rotas_disputadas_pct"].rank().astype(int)
    tabela["posicao_ajustada"] = tabela["ajustada_pct"].rank().astype(int)
    tabela = tabela.sort_values("ajustada_pct").reset_index(drop=True)

    pernas = consultar(con, "03_propagacao.sql")
    grupo = "saida_anterior_da_aeronave"
    propagacao = (
        pernas.groupby(grupo)["falha"].agg(voos="size", falha_pct=lambda f: 100 * f.mean())
    ).reset_index()
    propagacao = propagacao.merge(
        taxa_ajustada(pernas, grupo, ("carrier", "rota", "data", "hora")), on=grupo
    )
    por_hora = consultar(con, "04_por_hora.sql")
    resumo = {
        "voos": len(voos),
        "falha_geral_pct": 100 * float(voos["falha"].mean()),
        "pct_voos_em_rota_disputada": 100 * len(disputadas) / len(voos),
        "amplitude_bruta_pp": float(np.ptp(tabela["bruta_rotas_disputadas_pct"])),
        "amplitude_ajustada_pp": float(np.ptp(tabela["ajustada_pct"])),
        "propagacao": propagacao.to_dict("records"),
        "por_hora": por_hora.to_dict("records"),
    }
    return resumo, tabela, por_hora


def graficos(tabela, por_hora):
    from estilo import AZUL, CINZA, LARANJA, plt, salvar, titulo

    fig, ax = plt.subplots(figsize=(8, 5))
    y = np.arange(len(tabela))
    ax.hlines(y, tabela["ic_inf"], tabela["ic_sup"], color=AZUL, linewidth=2)
    ax.scatter(tabela["ajustada_pct"], y, color=AZUL, s=60, zorder=3, label="Ajustada (IC 95%)")
    ax.scatter(
        tabela["bruta_rotas_disputadas_pct"], y, facecolor="white", edgecolor=LARANJA,
        linewidth=2, s=50, zorder=3, label="Bruta",
    )  # fmt: skip
    ax.set_yticks(y, tabela["nome"])
    ax.invert_yaxis()
    ax.grid(axis="y", visible=False)
    ax.set_xlabel("Voos com falha (cancelado ou mais de 15 min de atraso), %")
    ax.legend(loc="upper right")
    titulo(
        ax,
        "A diferença entre companhias sobrevive à comparação justa",
        "Ajustada: mesma rota, mesmo dia e mesma hora, só rotas com concorrência",
    )
    salvar(fig, RAIZ / "reports" / "1-ranking.png")

    fig, ax = plt.subplots(figsize=(8, 4))
    ax.bar(por_hora["hora"], por_hora["falha_pct"], color=AZUL, width=0.75)
    for i in (por_hora["falha_pct"].idxmin(), por_hora["falha_pct"].idxmax()):
        linha = por_hora.loc[i]
        ax.text(linha["hora"], linha["falha_pct"] + 0.8, f"{linha['falha_pct']:.0f}%", ha="center")
    ax.axhline(0, color=CINZA, linewidth=1)
    ax.set_xticks(por_hora["hora"], [f"{int(h)}h" for h in por_hora["hora"]])
    ax.grid(axis="x", visible=False)
    ax.set_ylabel("Voos com falha, %")
    titulo(ax, "O risco de falha triplica entre a manhã e a noite", "Por hora programada de saída")
    salvar(fig, RAIZ / "reports" / "2-por-hora.png")


if __name__ == "__main__":
    resumo, tabela, por_hora = executar()
    texto = json.dumps(resumo, indent=2, ensure_ascii=False)
    (RAIZ / "reports" / "resultados.json").write_text(texto + "\n", encoding="utf-8")
    tabela.round(2).to_csv(RAIZ / "reports" / "ranking.csv", index=False)
    graficos(tabela, por_hora)
    print(texto)
    print(tabela.round(1).to_string())
