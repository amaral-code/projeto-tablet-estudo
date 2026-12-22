-- Ranking como normalmente é publicado, ao lado da métrica que ignora cancelamentos.
select
    c.nome,
    v.carrier,
    count(*)                                                as voos,
    100 * avg(falha)                                        as falha_pct,
    100 * avg(sem_chegada::int)                             as sem_chegada_pct,
    100 * avg(falha) filter (where not sem_chegada)         as atraso_so_realizados_pct,
    median(arr_delay)                                       as atraso_mediano_min,
    rank() over (order by avg(falha))                       as posicao_bruta
from voos v
join companhias c using (carrier)
group by all
order by falha_pct;
