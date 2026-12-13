/* =============================================================================
   01 · RAW — Netflix Movies and TV Shows (Kaggle: shivamb/netflix-shows)
   -----------------------------------------------------------------------------
   ~8.800 títulos. O desafio aqui é MANIPULAÇÃO DE TEXTO: colunas com listas
   separadas por vírgula (cast, country, listed_in, director), datas por extenso
   ("September 25, 2021", às vezes com espaço na frente), duração misturando
   "min" e "Seasons", e 3 linhas em que a duração caiu na coluna rating.
   ============================================================================= */

DROP SCHEMA IF EXISTS netflix_raw CASCADE;
CREATE SCHEMA netflix_raw;

CREATE TABLE netflix_raw.titles (
    show_id       text,
    type          text,
    title         text,
    director      text,
    "cast"        text,     -- CAST é palavra reservada em SQL
    country       text,
    date_added    text,
    release_year  text,
    rating        text,
    duration      text,
    listed_in     text,
    description   text
);
