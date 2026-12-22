import analise as a
import numpy as np
import pytest


@pytest.fixture(scope="module")
def df():
    return a.carregar()


@pytest.fixture(scope="module")
def modelo(df):
    return a.ajustar(df)


def test_preco_pago_e_preco_menos_desconto(df):
    assert df["SalePriceMM"].to_numpy() == pytest.approx(df["PriceMM"] - df["DiscMM"], abs=0.006)
    assert df["segmento"].notna().all()


def test_sinais_economicos(modelo):
    assert modelo.params["preco_mm"] < 0 < modelo.params["preco_ch"]
    assert modelo.params["lealdade_ch"] < 0


def test_logit_reproduz_a_participacao_observada(modelo, df):
    assert a.participacao(modelo, df).mean() == pytest.approx(df["comprou_mm"].mean(), abs=1e-6)


def test_margem_minima_empata_a_promocao():
    s0, s1, d = 0.40, 0.50, 0.20
    m = a.margem_minima(s0, s1, d)
    assert s0 * m == pytest.approx(s1 * (m - d))
    assert s1 * (m + 0.1 - d) > s0 * (m + 0.1)


def test_desconto_maior_ganha_mais_participacao(modelo, df):
    ganhos = [a.participacao(modelo, df, d).mean() for d in (0, *a.DESCONTOS)]
    assert (np.diff(ganhos) > 0).all()


def test_validacao_temporal_supera_baseline(df):
    v = a.validar_no_tempo(df)
    completo = v["preço + lealdade + loja"]["log_loss"]
    assert (
        completo < v["só preço + loja"]["log_loss"] < v["participação média do treino"]["log_loss"]
    )
