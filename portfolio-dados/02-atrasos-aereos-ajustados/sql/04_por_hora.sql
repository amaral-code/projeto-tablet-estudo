select hora, count(*) as voos, 100 * avg(falha) as falha_pct
from voos
group by hora
having count(*) >= 500
order by hora;
