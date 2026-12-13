/* =============================================================================
   04 · QUALIDADE DE DADOS
   ============================================================================= */

CREATE TABLE netflix.dq_resultados (
    teste       text   PRIMARY KEY,
    severidade  text   NOT NULL CHECK (severidade IN ('erro', 'aviso')),
    falhas      bigint NOT NULL
);

INSERT INTO netflix.dq_resultados VALUES
-- Reconstrução: explodir e reagrupar o gênero deve devolver o mesmo nº de itens do texto original
('genero_explodido_confere', 'erro',
    (SELECT count(*) FROM netflix_raw.titles r
     JOIN (SELECT show_id, count(*) AS n FROM netflix.titulo_genero GROUP BY show_id) g
       ON g.show_id = btrim(r.show_id)
     WHERE g.n <> (SELECT count(DISTINCT btrim(v)) FROM string_to_table(r.listed_in, ',') v
                   WHERE btrim(v) <> ''))),

('filme_sem_duracao', 'erro',
    (SELECT count(*) FROM netflix.titulo WHERE tipo = 'Movie' AND duracao_min IS NULL)),

('serie_sem_temporadas', 'erro',
    (SELECT count(*) FROM netflix.titulo WHERE tipo = 'TV Show' AND temporadas IS NULL)),

-- Não pode entrar no catálogo antes de ser lançado
('adicionado_antes_do_lancamento', 'aviso',
    (SELECT count(*) FROM netflix.titulo WHERE extract(year FROM data_adicao) < ano_lancamento)),

('data_adicao_nao_convertida', 'aviso',
    (SELECT count(*) FROM netflix_raw.titles r
     JOIN netflix.titulo t ON t.show_id = btrim(r.show_id)
     WHERE nullif(btrim(r.date_added), '') IS NOT NULL AND t.data_adicao IS NULL)),

('rating_fora_do_dominio_original', 'aviso',
    (SELECT count(*) FROM netflix.rating WHERE faixa_etaria = 'Não classificado'
       AND rating NOT IN ('NR', 'UR', 'NAO CLASSIFICADO'))),

-- Nome que difere só por caixa/espaço = provável duplicata de pessoa
('pessoa_duplicada_por_caixa', 'aviso',
    (SELECT count(*) FROM (SELECT lower(nome) FROM netflix.pessoa GROUP BY 1 HAVING count(*) > 1) x)),

('titulo_duplicado_mesmo_ano', 'aviso',
    (SELECT count(*) FROM (SELECT lower(titulo), ano_lancamento, tipo FROM netflix.titulo
                           GROUP BY 1, 2, 3 HAVING count(*) > 1) x));

\echo '--- Resultado dos testes de qualidade ---'
SELECT teste, severidade, falhas,
       CASE WHEN falhas = 0 THEN 'ok' WHEN severidade = 'erro' THEN 'FALHOU' ELSE 'atenção' END AS status
FROM netflix.dq_resultados
ORDER BY severidade, falhas DESC, teste;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM netflix.dq_resultados WHERE severidade = 'erro' AND falhas > 0) THEN
        RAISE EXCEPTION 'Testes de qualidade falharam: %',
            (SELECT string_agg(teste || '=' || falhas, ', ')
               FROM netflix.dq_resultados WHERE severidade = 'erro' AND falhas > 0);
    END IF;
END $$;
