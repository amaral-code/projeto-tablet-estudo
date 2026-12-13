#!/usr/bin/env bash
# Baixa os datasets REAIS do Kaggle para data/kaggle/.
# Requer: pip install kaggle  +  ~/.kaggle/kaggle.json (Kaggle > Settings > API > Create New Token)
set -euo pipefail
DEST=${1:-data/kaggle}

baixar() {  # <dataset> <subpasta>
  echo "==> $1"
  kaggle datasets download -d "$1" -p "$DEST/$2" --unzip --quiet
}

baixar olistbr/brazilian-ecommerce      olist
baixar mashlakov/online-retail-ii-uci   online_retail
baixar shivamb/netflix-shows            netflix
ls -lh "$DEST"/*
