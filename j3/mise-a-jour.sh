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
  echo "[$(date '+%F %T')] $1 : $2"
}
echec() { trap - EXIT; suivre echec "$1"; exit 1; }
lire() { node -p 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))[process.argv[2]] ?? ""' "$suivi" "$1"; }

# Claude ne peut que lire, éditer la copie de travail, et lancer git en lecture, git add et pnpm.
demander_a_claude() {
  command -v claude >/dev/null || return 1
  claude -p "$1" --model opus --permission-mode acceptEdits \
    --allowedTools "Read" "Edit" "Write" "Grep" "Glob" "Bash(git status:*)" "Bash(git diff:*)" \
    "Bash(git log:*)" "Bash(git show:*)" "Bash(git add:*)" "Bash(pnpm --filter @t3tools/web:*)" \
    "Bash(node j3/verifier.mjs)" </dev/null || true
}

verifier() {
  node j3/verifier.mjs &&
    pnpm --filter @t3tools/web build &&
    (cd apps/web && pnpm exec vp test run --project unit src/components/j3 \
      src/components/chat/MessagesTimeline.logic.test.ts src/components/sidebar)
}

preparer() {
  version="${1:?version manquante}"
  [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "version invalide" >&2; exit 1; }
  local tag="v$version" base journal="$J3_CACHE/verification.log"
  trap 'suivre echec "arrêt imprévu, détail dans ~/.j3-code/maj.log"' EXIT
  suivre en-cours "récupération de T3"

  cd "$J3_DEPOT"
  [[ "$(git branch --show-current)" == j3 ]] || echec "le dossier j3-code n'est pas sur la branche j3"
  [[ -z "$(git status --porcelain --untracked-files=no)" ]] || echec "des modifs ne sont pas enregistrées (commit) dans le dossier j3-code"
  base="$(cat j3/BASE)"
  git fetch -q upstream "refs/tags/$tag:refs/tags/$tag" || echec "impossible de récupérer T3 $version"
  if [[ -e "$chantier" ]]; then git worktree remove --force "$chantier"; fi
  git worktree prune
  git worktree add -q --detach "$chantier" j3
  cd "$chantier"

  suivre en-cours "fusion avec tes modifs"
  if ! git merge -q --no-ff --no-commit "$tag"; then
    if git diff --name-only --diff-filter=U | grep -qx pnpm-lock.yaml; then
      git checkout -q --theirs pnpm-lock.yaml && git add pnpm-lock.yaml
    fi
    # Les icônes sont des images : la nôtre gagne toujours.
    git diff --name-only --diff-filter=U -- apps/web/public | while read -r image; do
      git checkout -q --ours -- "$image" && git add -- "$image"
    done
    if [[ -n "$(git diff --name-only --diff-filter=U)" ]]; then
      suivre en-cours "Claude règle les conflits"
      demander_a_claude "Tu es dans $chantier, au milieu d'une fusion git de T3 Code $tag dans la branche j3 de J3 Code. \
Règle chaque conflit en gardant à la fois les nouveautés de T3 et les modifs de J3 Code. \
Lis d'abord j3/A-GARDER.md : tout ce qui y figure doit survivre. Si T3 a déplacé ou réécrit un composant, reporte la modif au nouvel endroit \
et mets à jour le fichier et le repère dans j3/A-GARDER.md, sans jamais retirer une ligne. \
Fais git add des fichiers réglés, vérifie avec node j3/verifier.mjs, et ne committe pas."
    fi
    [[ -z "$(git diff --name-only --diff-filter=U)" ]] || echec "Claude n'a pas pu régler tous les conflits"
    ! git grep -nE '^(<<<<<<<|>>>>>>>) ' -- apps packages j3 >/dev/null || echec "il reste des marques de conflit"
  fi
  local attendues; attendues="$(git show j3:j3/A-GARDER.md | grep -cE '^\| .+ \| `.+` \| `.+` \|$')"
  echo "$tag" > j3/BASE

  suivre en-cours "dépendances"
  installer_dependances --no-frozen-lockfile || echec "installation des dépendances"

  suivre en-cours "fabrication et tests"
  if ! verifier >"$journal" 2>&1; then
    suivre en-cours "Claude corrige la fabrication"
    demander_a_claude "Tu es dans $chantier : J3 Code vient de passer de T3 Code $base à $tag, et le contrôle échoue. \
Lis le journal $journal et j3/A-GARDER.md. Corrige la cause avec le plus petit changement qui garde les nouveautés de T3 et toutes les modifs de J3 Code. \
Ne désactive aucun test, ne retire aucune ligne de j3/A-GARDER.md, ne committe pas. Vérifie avec node j3/verifier.mjs et pnpm --filter @t3tools/web build."
    verifier >"$journal" 2>&1 || echec "la nouvelle version ne se fabrique pas, détail dans ~/Library/Caches/j3-code/verification.log"
  fi
  (( $(grep -cE '^\| .+ \| `.+` \| `.+` \|$' j3/A-GARDER.md) >= attendues )) || echec "une modif à garder a disparu de la liste"

  suivre en-cours "fabrication de l'app"
  J3_DEPOT_FINAL="$J3_DEPOT" j3/fabriquer-app.sh "$tag" "$prete" || echec "fabrication de l'app"
  git add -A
  git commit -q --no-verify --allow-empty -m "deps: mise à jour de T3 Code $base → $tag"
  trap - EXIT
  suivre pret "prête" "$(git rev-parse HEAD)"
}

installer() {
  [[ "$(lire etat)" == pret ]] || { echo "aucune mise à jour prête" >&2; exit 1; }
  version="$(lire version)"
  local commit; commit="$(lire commit)"
  for _ in $(seq 120); do app_ouverte || break; sleep 1; done
  ! app_ouverte || echec "J3 Code est resté ouvert"
  trap 'open "$J3_APP"' EXIT

  cd "$J3_DEPOT"
  if ! { [[ -z "$(git status --porcelain --untracked-files=no)" && "$(git branch --show-current)" == j3 ]] &&
    git merge -q --ff-only "$commit"; }; then
    suivre echec "tu as fait des modifs entre-temps, relance pour les inclure"
    exit 1
  fi
  if ! poser_app "$prete/J3 Code.app"; then
    suivre echec "copie de l'app"
    exit 1
  fi
  rm -rf "${J3_DEPOT:?}/apps/web/dist"
  cp -R "$chantier/apps/web/dist" "$J3_DEPOT/apps/web/dist"
  rm -rf "${prete:?}/J3 Code.app"
  suivre repos "installée"
  trap - EXIT
  open "$J3_APP"

  git worktree remove --force "$chantier" || true
  installer_dependances --frozen-lockfile || echo "dépendances à réinstaller"
  git push -q origin j3 || echo "envoi sur GitHub raté, à refaire avec git push"
}

case "${1:-}" in
  preparer) preparer "${2:-}" ;;
  installer) installer ;;
  *) echo "usage : mise-a-jour.sh preparer <version> | installer" >&2; exit 2 ;;
esac
