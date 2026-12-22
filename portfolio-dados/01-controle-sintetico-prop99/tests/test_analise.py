import analise as a
import numpy as np
import pandas as pd
import pytest


@pytest.fixture(scope="module")
def largo():
    return a.painel(a.carregar())


def test_codigos_dos_estados_batem_com_a_populacao():
    df = a.carregar()
    pop = df[df["year"] == 1992].set_index("uf")["pop"]
    assert list(pop.nlargest(4).index) == ["CA", "NY", "TX", "FL"]


def test_painel_completo(largo):
    assert largo.shape == (23, 46)
    assert not largo.isna().any().any()


def test_recupera_pesos_conhecidos():
    x = np.random.default_rng(0).normal(100, 10, (30, 5))
    verdade = np.array([0.6, 0.4, 0, 0, 0])
    assert a.pesos_sinteticos(x @ verdade, x) == pytest.approx(verdade, abs=1e-3)


def test_recupera_efeito_plantado():
    anos = np.arange(1970, 1993)
    x = pd.DataFrame(
        np.random.default_rng(1).normal(100, 10, (len(anos), 4)), index=anos, columns=list("ABCD")
    )
    x["T"] = 0.5 * x["A"] + 0.5 * x["B"] - 12 * (anos >= a.ANO_LEI)
    r = a.controle_sintetico(x, "T", list("ABCD"))
    assert r["efeito"] == pytest.approx(-12, abs=0.1)


def test_pesos_nao_usam_dados_posteriores_a_lei(largo):
    doadores = [u for u in largo.columns if u not in a.EXCLUIDOS | {"CA"}]
    alterado = largo.copy()
    alterado.loc[alterado.index >= a.ANO_LEI] *= 3
    antes = a.controle_sintetico(largo, "CA", doadores)["pesos"]
    depois = a.controle_sintetico(alterado, "CA", doadores)["pesos"]
    pd.testing.assert_series_equal(antes, depois)


def test_valor_p_conta_o_proprio_tratado():
    assert a.valor_p(5, [1, 2, 3]) == 0.25
    assert a.valor_p(0, [1, 2, 3]) == 1
