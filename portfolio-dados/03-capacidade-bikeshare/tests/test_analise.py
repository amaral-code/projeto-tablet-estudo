import analise as a
import numpy as np
import pandas as pd
import pytest


@pytest.fixture(scope="module")
def df():
    return a.criar_variaveis(a.carregar())


def test_calendario_reconstruido_bate_com_o_arquivo(df):
    # weekday no arquivo: 0 = domingo; no pandas: 0 = segunda.
    assert ((df["ts"].dt.day_of_week + 1) % 7 == df["weekday"]).all()
    assert df["ts"].is_unique


def test_lag_e_de_tempo_e_nao_de_linha(df):
    s = df.set_index("ts")["demanda"]
    com_lag = df.dropna(subset=["lag_24h"])
    esperado = s.loc[com_lag["ts"] - pd.Timedelta(hours=24)].to_numpy()
    assert (com_lag["lag_24h"].to_numpy() == esperado).all()


def test_variaveis_nao_enxergam_as_ultimas_24h():
    bruto = a.carregar()
    t = pd.Timestamp("2011-08-10 12:00")
    mexido = bruto.copy()
    mexido.loc[mexido["ts"] > t - pd.Timedelta(hours=24), "demanda"] += 10_000
    colunas = [*a.HISTORICO, "max_4sem"]
    x, y = (a.criar_variaveis(d).set_index("ts").loc[t, colunas] for d in (bruto, mexido))
    pd.testing.assert_series_equal(x, y)


@pytest.mark.parametrize("mes", a.MESES_TESTE)
def test_treino_termina_antes_do_teste(df, mes):
    treino, teste = a.separar(df, mes)
    assert treino["ts"].max() < teste["ts"].min()


def test_custo_assimetrico():
    assert a.custo([10, 10], [8, 13]).tolist() == [8, 3]


def test_quantil_otimo_minimiza_o_custo():
    d = np.random.default_rng(0).gamma(5, 20, 50_000)
    grade = np.arange(20, 300)
    melhor = grade[np.argmin([a.custo(d, q).mean() for q in grade])]
    assert melhor == pytest.approx(np.quantile(d, a.quantil_otimo()), abs=3)
