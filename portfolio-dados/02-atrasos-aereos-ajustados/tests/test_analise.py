import analise as a
import numpy as np
import pandas as pd
import pytest


@pytest.fixture(scope="module")
def con():
    return a.conectar()


def test_nenhum_voo_se_perde(con):
    assert con.execute("select count(*), count(distinct id_voo) from voos").fetchone() == (
        336776,
        336776,
    )


def test_falha_inclui_voo_sem_chegada(con):
    q = "select min(falha), count(*) from voos where sem_chegada"
    assert con.execute(q).fetchone() == (1, 9430)


def test_ranking_cobre_todos_os_voos(con):
    r = a.consultar(con, "02_ranking_bruto.sql")
    assert r["voos"].sum() == 336776
    assert len(r) == 16


def test_propagacao_so_usa_voo_com_saida_anterior(con):
    pernas = a.consultar(con, "03_propagacao.sql")
    assert 0 < len(pernas) < 336776
    assert pernas["saida_anterior_da_aeronave"].nunique() == 4


def test_ajuste_corrige_confusao_por_rota():
    """X e Y são iguais, mas X voa quase só na rota ruim: o ajuste deve igualá-las."""
    rng = np.random.default_rng(0)
    n = 40_000
    rota = rng.integers(0, 2, n)
    cia = np.where(rng.random(n) < np.where(rota == 1, 0.9, 0.1), "X", "Y")
    v = pd.DataFrame(
        {
            "carrier": cia,
            "rota": rota,
            "data": rng.integers(0, 100, n),
            "hora": rng.integers(0, 5, n),
            "falha": (rng.random(n) < np.where(rota == 1, 0.4, 0.1)).astype(int),
        }
    )
    bruta = v.groupby("carrier")["falha"].mean()
    r = a.taxa_ajustada(v).set_index("carrier")["ajustada_pct"]
    assert bruta["X"] - bruta["Y"] > 0.2
    assert r["X"] == pytest.approx(r["Y"], abs=1.5)


def test_ajuste_equivale_a_regressao_com_dummies():
    rng = np.random.default_rng(1)
    n = 600
    v = pd.DataFrame(
        {
            "carrier": rng.choice(list("ABC"), n),
            "rota": rng.integers(0, 4, n),
            "data": rng.integers(0, 10, n),
            "hora": rng.integers(0, 3, n),
            "falha": rng.integers(0, 2, n),
        }
    )
    x = pd.get_dummies(v[["carrier", "rota", "data", "hora"]].astype(str)).to_numpy(float)
    beta = np.linalg.lstsq(x, v["falha"], rcond=None)[0][:3]
    r = a.taxa_ajustada(v)["ajustada_pct"].to_numpy() / 100
    assert np.diff(r) == pytest.approx(np.diff(beta), abs=1e-6)
