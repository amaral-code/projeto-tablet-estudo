#!/usr/bin/env bash
# Roda os 3 projetos. Sem argumento usa dados de amostra (gerados na hora);
# com "kaggle" usa os CSVs reais baixados por scripts/baixar_kaggle.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${1:-amostra}" = "kaggle" ]; then
  BASE=data/kaggle
else
  BASE=data/amostra
  python3 scripts/gerar_amostra.py "$BASE"
fi

# Saída de cada projeto também vai para resultados/<modo>/ (para consultar depois)
SAIDA="resultados/${1:-amostra}"
mkdir -p "$SAIDA"
for p in "01-olist-ecommerce olist" "02-online-retail-ii online_retail" "03-netflix-titles netflix"; do
  set -- $p
  scripts/rodar_projeto.sh "$1" "$BASE/$2" | tee "$SAIDA/$1.txt"
done
