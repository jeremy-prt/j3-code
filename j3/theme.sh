#!/usr/bin/env bash
# Applique les thèmes de j3/themes à l'app ouverte, sans rien refabriquer. Le choix se fait dans Réglages > Apparence.
#   theme.sh j3 j3-verre   applique seulement ces thèmes
#   theme.sh --reprendre   fait l'inverse : ramène dans le dépôt les thèmes modifiés depuis l'app
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
actifs="$J3_DONNEES/userdata/themes"
ident="$J3_DONNEES/userdata/environment-id"

sens=appliquer
if [[ "${1:-}" == --reprendre ]]; then sens=reprendre; shift; fi

mkdir -p "$actifs"
# Les thèmes masquent l'icône du Mac local, il leur faut donc l'identifiant de cette machine.
[[ -s "$ident" ]] || uuidgen | tr '[:upper:]' '[:lower:]' | tr -d '\n' > "$ident"
id="$(tr -d '[:space:]' < "$ident")"

for depot in "$J3_DEPOT"/j3/themes/*.json; do
  actif="$actifs/$(basename "$depot")"
  [[ $# == 0 || " $* " == *" $(basename "$depot" .json) "* ]] || continue
  if [[ "$sens" == reprendre ]]; then
    [[ -e "$actif" ]] || continue
    sed "s/$id/__LOCAL_ENVIRONMENT_ID__/g" "$actif" > "$depot.tmp" && mv "$depot.tmp" "$depot"
    echo "$(basename "$depot" .json): copied from the app to the repository"
  else
    node -e 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))' "$depot"
    sed "s/__LOCAL_ENVIRONMENT_ID__/$id/g" "$depot" > "$actif.tmp" && mv "$actif.tmp" "$actif"
    echo "$(basename "$depot" .json): applied"
  fi
done
