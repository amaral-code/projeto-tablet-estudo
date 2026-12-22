import analise as a
import numpy as np
import pandas as pd
import pytest


@pytest.fixture(scope="module")
def df():
    return a.carregar()


def test_corte_de_pd_equivale_a_lucro_esperado_positivo(df):
    p = np.random.default_rng(0).random(len(df))
    m = a.margem_contrato(df)
    esperado = (1 - p) * m - p * a.LGD
    assert (a.aprovar(p, df) == (esperado > 0)).all()


def test_decisao_perfeita_so_lucra(df):
    aprovados = a.aprovar(df["mau"].to_numpy(float), df)
    assert (aprovados == (df["mau"] == 0)).all()


def test_woe_segue_o_risco_e_trata_ausente_e_novidade():
    x = pd.DataFrame({"c": ["a"] * 100 + ["b"] * 100 + [None] * 100})
    y = np.r_[np.repeat([1, 0], [10, 90]), np.repeat([1, 0], [90, 10]), np.repeat([1, 0], [50, 50])]
    w = a.WoE(categoricas=["c"]).fit(x, y)
    bom, ruim, ausente, novo = w.transform(pd.DataFrame({"c": ["a", "b", None, "z"]}))[:, 0]
    assert bom > ausente > ruim
    assert novo == 0


def test_woe_numerico_poe_ausente_em_faixa_propria():
    x = pd.DataFrame({"n": [*range(100), *[np.nan] * 50]})
    w = a.WoE(numericas=["n"]).fit(x, np.r_[np.tile([0, 1], 50), np.ones(50)])
    assert "ausente" in w.mapas_["n"].index
    assert w.transform(pd.DataFrame({"n": [np.nan]}))[0, 0] < 0


@pytest.mark.parametrize("tipo", ["scorecard", "boosting"])
def test_modelos_nao_recebem_atributos_sensiveis(df, tipo):
    x = a.preparar(df)
    assert not {"Age", "Marital", "Status", "mau"} & set(x.columns)
    p = a.criar_modelo(tipo).fit(x, df["mau"]).predict_proba(x)[:, 1]
    assert ((p >= 0) & (p <= 1)).all()


def test_scorecard_generaliza_e_e_calibrado(df):
    p = a.pd_fora_da_amostra(df, "scorecard", repeticoes=1)
    r = a.avaliar(p, df)
    assert r["auc"] > 0.80
    assert p.mean() == pytest.approx(df["mau"].mean(), abs=0.01)
