#!/usr/bin/env bash
# Applique j3/themes/j3.json à l'app ouverte, sans rien refabriquer.
#   theme.sh --reprendre   fait l'inverse : ramène dans le dépôt un thème modifié depuis l'app
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
depot="$J3_DEPOT/j3/themes/j3.json"
actif="$J3_DONNEES/userdata/themes/j3.json"
ident="$J3_DONNEES/userdata/environment-id"

mkdir -p "$(dirname "$actif")"
# Le thème masque l'icône du Mac local, il lui faut donc l'identifiant de cette machine.
[[ -s "$ident" ]] || uuidgen | tr '[:upper:]' '[:lower:]' | tr -d '\n' > "$ident"
id="$(tr -d '[:space:]' < "$ident")"

if [[ "${1:-}" == --reprendre ]]; then
  sed "s/$id/__LOCAL_ENVIRONMENT_ID__/g" "$actif" > "$depot.tmp" && mv "$depot.tmp" "$depot"
  echo "Thème de l'app repris dans le dépôt"
else
  node -e 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))' "$depot"
  sed "s/__LOCAL_ENVIRONMENT_ID__/$id/g" "$depot" > "$actif.tmp" && mv "$actif.tmp" "$actif"
  echo "Thème appliqué"
fi
