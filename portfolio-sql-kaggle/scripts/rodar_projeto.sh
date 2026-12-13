#!/usr/bin/env bash
# Roda o pipeline de um projeto de ponta a ponta:
#   01_raw_schema.sql -> carga dos CSVs (carga.txt) -> 02_*.sql, 03_*.sql ...
#
# Uso:  scripts/rodar_projeto.sh <pasta_do_projeto> <pasta_com_os_csvs>
# Ex.:  scripts/rodar_projeto.sh 01-olist-ecommerce data/kaggle/olist
#
# Conexão: variáveis padrão do libpq (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE).
set -euo pipefail

PROJ=${1:?informe a pasta do projeto}
DADOS=${2:?informe a pasta com os CSVs}
PSQL=(psql -X -q -v ON_ERROR_STOP=1 --pset=pager=off)
export PGOPTIONS="${PGOPTIONS:--c client_min_messages=warning}"   # esconde NOTICE de DROP IF EXISTS

[ -f "$PROJ/carga.txt" ] || { echo "faltou $PROJ/carga.txt" >&2; exit 1; }

echo "==> [$PROJ] camada raw"
"${PSQL[@]}" -f "$PROJ/sql/01_raw_schema.sql"

echo "==> [$PROJ] carga dos CSVs de $DADOS"
# carga.txt: <tabela_raw> <arquivo.csv> [encoding]   (linhas com # são comentário)
while read -r tabela arquivo encoding; do
  [[ -z "${tabela:-}" || "$tabela" == \#* ]] && continue
  [ -f "$DADOS/$arquivo" ] || { echo "arquivo não encontrado: $DADOS/$arquivo" >&2; exit 1; }
  # COPY FROM STDIN: funciona com servidor remoto e não precisa de superusuário.
  "${PSQL[@]}" -c "COPY $tabela FROM STDIN WITH (FORMAT csv, HEADER true, ENCODING '${encoding:-UTF8}')" < "$DADOS/$arquivo"
  printf '    %-45s %10s linhas\n' "$tabela" "$("${PSQL[@]}" -tAc "SELECT count(*) FROM $tabela")"
done < "$PROJ/carga.txt"

for f in "$PROJ"/sql/0[2-9]_*.sql; do
  echo "==> [$PROJ] $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
echo "==> [$PROJ] ok"
