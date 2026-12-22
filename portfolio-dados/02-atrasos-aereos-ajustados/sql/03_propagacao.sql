-- Efeito dominó: a mesma aeronave saindo de Nova York mais de uma vez no dia.
-- Uma linha por voo, classificada pelo atraso da saída anterior da aeronave.
with pernas as (
    select
        *,
        lag(dep_delay) over w                               as atraso_saida_anterior,
        lag(sched_dep_time) over w                          as saida_anterior
    from voos
    where tailnum is not null
    window w as (partition by tailnum, data order by sched_dep_time, id_voo)
)
select
    case
        when atraso_saida_anterior <= 0  then '1. no horário'
        when atraso_saida_anterior <= 15 then '2. 1 a 15 min'
        when atraso_saida_anterior <= 60 then '3. 16 a 60 min'
        else                                  '4. mais de 60 min'
    end                                                     as saida_anterior_da_aeronave,
    carrier, rota, data, hora, falha
from pernas
where atraso_saida_anterior is not null
  and sched_dep_time > saida_anterior
order by id_voo;
