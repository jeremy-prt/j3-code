#!/usr/bin/env bash
# Mise à jour de J3 Code vers une nouvelle version de T3 Code, lancée par la notification de l'app.
#   mise-a-jour.sh preparer <version>   fusionne, fabrique et teste dans une copie de travail
#   mise-a-jour.sh installer            attend la fermeture de l'app, la remplace et la rouvre
# Rien ne touche le dépôt ni l'app installée avant « installer ».
set -euo pipefail

# La fusion et l'installation réécrivent ce dossier : on s'exécute depuis une copie.
if [[ -z "${J3_SOURCE:-}" ]]; then
  J3_SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
  copie="$(mktemp "${TMPDIR:-/tmp}/j3-maj.XXXXXX")"
  cp "${BASH_SOURCE[0]}" "$copie"
  J3_SOURCE="$J3_SOURCE" exec bash "$copie" "$@"
fi
source "$J3_SOURCE/commun.sh"
unset J3_SOURCE

suivi="$J3_DONNEES/maj.json"
chantier="$J3_CACHE/chantier"
prete="$J3_CACHE/prete"
version=""
mkdir -p "$J3_CACHE" "$prete"

suivre() {
  ETAT="$1" MESSAGE="$2" VERSION="$version" PID="$$" COMMIT="${3:-}" node -e '
    const { ETAT: etat, MESSAGE: message, VERSION: version, PID, COMMIT: commit } = process.env;
    const fs = require("node:fs"), f = process.argv[1];
    fs.writeFileSync(f + ".tmp", JSON.stringify({ etat, message, version, pid: Number(PID), commit }));
    fs.renameSync(f + ".tmp", f);
  ' "$suivi"
  echo "[$(date '+%F %T')] $1: $2"
}
echec() { trap - EXIT; suivre echec "$1"; exit 1; }
lire() { node -p 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))[process.argv[2]] ?? ""' "$suivi" "$1"; }

preparer() {
  version="${1:?missing version}"
  [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid version" >&2; exit 1; }
  local tag="v$version" base journal="$J3_CACHE/verification.log"
  trap 'suivre echec "unexpected stop, see ~/.j3-code/maj.log"' EXIT
  suivre en-cours "fetching T3 Code"

  cd "$J3_DEPOT"
  [[ "$(git branch --show-current)" == j3 ]] || echec "the j3-code folder is not on the j3 branch"
  [[ -z "$(git status --porcelain --untracked-files=no)" ]] || echec "there are uncommitted changes in the j3-code folder"
  base="$(cat j3/BASE)"
  git fetch -q upstream "refs/tags/$tag:refs/tags/$tag" || echec "could not fetch T3 Code"
  fusionner_version "$tag" j3 "$chantier" "$journal"

  suivre en-cours "building the app"
  J3_DEPOT_FINAL="$J3_DEPOT" j3/fabriquer-app.sh "$tag" "$prete" || echec "could not build the app"
  git add -A
  git diff --cached --quiet ||
    git commit -q --no-verify -m "deps: mise à jour de T3 Code $base → $tag"
  trap - EXIT
  suivre pret "ready" "$(git rev-parse HEAD)"
}

installer() {
  [[ "$(lire etat)" == pret ]] || { echo "no update is ready" >&2; exit 1; }
  version="$(lire version)"
  local commit; commit="$(lire commit)"
  for _ in $(seq 120); do app_ouverte || break; sleep 1; done
  ! app_ouverte || echec "J3 Code stayed open"
  trap 'open "$J3_APP"' EXIT

  cd "$J3_DEPOT"
  if ! { [[ -z "$(git status --porcelain --untracked-files=no)" && "$(git branch --show-current)" == j3 ]] &&
    git merge -q --ff-only "$commit"; }; then
    suivre echec "the j3-code folder changed during the update"
    exit 1
  fi
  if ! poser_app "$prete/J3 Code.app"; then
    suivre echec "could not copy the app"
    exit 1
  fi
  rm -rf "${J3_DEPOT:?}/apps/web/dist"
  cp -R "$chantier/apps/web/dist" "$J3_DEPOT/apps/web/dist"
  rm -rf "${prete:?}/J3 Code.app"
  suivre repos "installed"
  trap - EXIT
  open "$J3_APP"

  git worktree remove --force "$chantier" || true
  installer_dependances --frozen-lockfile || echo "dependencies need to be installed again"
  git push -q origin j3 || echo "could not push to GitHub, run git push to retry"
}

case "${1:-}" in
  preparer) preparer "${2:-}" ;;
  installer) installer ;;
  *) echo "usage: mise-a-jour.sh preparer <version> | installer" >&2; exit 2 ;;
esac
