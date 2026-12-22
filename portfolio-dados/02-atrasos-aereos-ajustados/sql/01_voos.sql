-- Uma linha por voo programado, com a definição de falha usada no estudo:
-- cancelado/desviado OU chegada com mais de 15 minutos de atraso (critério próximo ao do DOT).
create or replace view voos as
select
    row_number() over (order by month, day, sched_dep_time, carrier, flight, origin) as id_voo,
    make_date(2013, month, day)                             as data,
    carrier, tailnum, origin, dest, origin || '-' || dest   as rota,
    hour                                                    as hora,
    sched_dep_time, dep_delay, arr_delay, distance,
    arr_delay is null                                       as sem_chegada,
    (arr_delay is null or arr_delay > 15)::int              as falha
from read_parquet($caminho);
