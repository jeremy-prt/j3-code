#!/usr/bin/env bash
# Mise à jour de J3 Code, lancée par la notification de l'app.
#   mise-a-jour.sh preparer <version>    fusionne une version de T3 Code, fabrique et teste dans une copie de travail
#   mise-a-jour.sh preparer-j3 <commit>  pareil avec les nouveautés publiées de J3 Code
#   mise-a-jour.sh installer             attend la fermeture de l'app, la remplace et la rouvre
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
source=t3
mkdir -p "$J3_CACHE" "$prete"

suivre() {
  ETAT="$1" MESSAGE="$2" VERSION="$version" SOURCE="$source" PID="$$" COMMIT="${3:-}" node -e '
    const { ETAT: etat, MESSAGE: message, VERSION: version, SOURCE: source, PID, COMMIT: commit } = process.env;
    const fs = require("node:fs"), f = process.argv[1];
    fs.writeFileSync(f + ".tmp", JSON.stringify({ etat, message, version, source, pid: Number(PID), commit }));
    fs.renameSync(f + ".tmp", f);
  ' "$suivi"
  echo "[$(date '+%F %T')] $1: $2"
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

# Les modifs listées dans A-GARDER.md à ce commit, par leur description.
modifs_listees() { git show "$1:j3/A-GARDER.md" | grep '^| .*`.*`' | cut -d'|' -f2 | sed 's/^ *//; s/ *$//' | sort -u; }

# Ce qui a été ajouté d'un côté ou de l'autre doit survivre. T3 Code n'a pas de liste : toute la nôtre reste.
modifs_gardees() {
  local arrivee="$1" commun perdues
  local -x LC_ALL=C
  commun="$(git merge-base j3 "$arrivee")"
  perdues="$(
    comm -23 \
      <(comm -23 <({ modifs_listees j3; modifs_listees "$arrivee"; } 2>/dev/null | sort -u) <(modifs_listees "$commun" 2>/dev/null)) \
      <(grep '^| .*`.*`' j3/A-GARDER.md | cut -d'|' -f2 | sed 's/^ *//; s/ *$//' | sort -u)
  )"
  [[ -z "$perdues" ]] || { echo "missing from A-GARDER.md: $perdues"; return 1; }
}

# Deux ajouts à la fin de la liste sont toujours en conflit : on garde les deux, sans doublon.
# Une ligne changée ou retirée d'un seul côté l'est aussi dans le résultat.
unir_liste() {
  local liste=j3/A-GARDER.md dossier
  dossier="$(mktemp -d "${TMPDIR:-/tmp}/j3-liste.XXXXXX")"
  git show ":1:$liste" > "$dossier/base" && git show ":2:$liste" > "$dossier/nous" && git show ":3:$liste" > "$dossier/eux" &&
    git merge-file -p --union "$dossier/nous" "$dossier/base" "$dossier/eux" > "$dossier/union" &&
    awk '
      function net(ligne) { gsub(/ +/, " ", ligne); return ligne }
      FNR == 1 { fichier++ }
      fichier < 4 { present[fichier, net($0)] = 1; next }
      /^\| .*`.*`/ {
        ligne = net($0)
        if (vues[ligne]++) next
        if ((1, ligne) in present && !((2, ligne) in present && (3, ligne) in present)) next
      }
      { print }
    ' "$dossier/base" "$dossier/nous" "$dossier/eux" "$dossier/union" > "$liste" &&
    git add "$liste"
  rm -rf "${dossier:?}"
}

preparer() {
  version="${1:?missing version}"
  local cible nom base tag journal="$J3_CACHE/verification.log"
  if [[ "$source" == j3 ]]; then
    [[ "$version" =~ ^[0-9a-f]{40}$ ]] || { echo "invalid commit" >&2; exit 1; }
    cible="$version" nom="la dernière version publiée de J3 Code"
  else
    [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid version" >&2; exit 1; }
    cible="v$version" nom="T3 Code v$version"
  fi
  trap 'suivre echec "unexpected stop, see ~/.j3-code/maj.log"' EXIT
  if [[ "$source" == j3 ]]; then suivre en-cours "fetching J3 Code"; else suivre en-cours "fetching T3 Code"; fi

  cd "$J3_DEPOT"
  [[ "$(git branch --show-current)" == j3 ]] || echec "the j3-code folder is not on the j3 branch"
  [[ -z "$(git status --porcelain --untracked-files=no)" ]] || echec "there are uncommitted changes in the j3-code folder"
  base="$(cat j3/BASE)"
  if [[ "$source" == j3 ]]; then
    git fetch -q --no-tags "$J3_ORIGINE" j3 && git merge-base --is-ancestor "$cible" FETCH_HEAD ||
      echec "could not fetch J3 Code"
  else
    git fetch -q upstream "refs/tags/$cible:refs/tags/$cible" || echec "could not fetch T3 Code"
  fi
  if [[ -e "$chantier" ]]; then git worktree remove --force "$chantier"; fi
  git worktree prune
  git worktree add -q --detach "$chantier" j3
  cd "$chantier"

  suivre en-cours "merging the code"
  # Sans modif à soi, on reprend les commits de J3 Code tels quels.
  if [[ "$source" == j3 ]] && git merge -q --ff-only "$cible" 2>/dev/null; then
    :
  elif ! git merge -q --no-ff --no-commit "$cible"; then
    if git diff --name-only --diff-filter=U | grep -qx pnpm-lock.yaml; then
      git checkout -q --theirs pnpm-lock.yaml && git add pnpm-lock.yaml
    fi
    if [[ "$source" == j3 ]]; then
      if git diff --name-only --diff-filter=U | grep -qx j3/A-GARDER.md; then unir_liste || true; fi
      if git diff --name-only --diff-filter=U | grep -qx j3/BASE; then
        # Chacun a déjà pris une version de T3 Code : la plus récente contient l'autre.
        { git show :2:j3/BASE; git show :3:j3/BASE; } | sort -V | tail -1 > j3/BASE
        git add j3/BASE
      fi
    fi
    # Les icônes sont des images : la nôtre gagne toujours.
    git diff --name-only --diff-filter=U -- apps/web/public | while read -r image; do
      git checkout -q --ours -- "$image" && git add -- "$image"
    done
    if [[ -n "$(git diff --name-only --diff-filter=U)" ]]; then
      suivre en-cours "resolving conflicts"
      demander_a_claude "Tu es dans $chantier, au milieu d'une fusion git de $nom dans la branche j3 de J3 Code. \
Règle chaque conflit en gardant à la fois les nouveautés qui arrivent et les modifs de cette branche. \
Lis d'abord j3/A-GARDER.md : tout ce qui y figure doit survivre. Si un composant a été déplacé ou réécrit, reporte la modif au nouvel endroit \
et mets à jour le fichier et le repère dans j3/A-GARDER.md, sans jamais retirer une ligne. \
Fais git add des fichiers réglés, vérifie avec node j3/verifier.mjs, et ne committe pas."
    fi
    [[ -z "$(git diff --name-only --diff-filter=U)" ]] || echec "Claude could not resolve every conflict"
    ! git grep -nE '^(<<<<<<<|>>>>>>>) ' -- apps packages j3 >/dev/null || echec "conflict markers are left in the code"
  fi
  if [[ "$source" == j3 ]]; then
    tag="$(cat j3/BASE)"
    [[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || echec "the T3 Code version of this update is not valid"
  else
    tag="$cible"
    echo "$tag" > j3/BASE
  fi

  suivre en-cours "installing dependencies"
  installer_dependances --no-frozen-lockfile || echec "could not install the dependencies"

  suivre en-cours "building and testing"
  if ! verifier >"$journal" 2>&1; then
    suivre en-cours "fixing the build"
    demander_a_claude "Tu es dans $chantier : J3 Code vient de recevoir $nom, et le contrôle échoue. \
Lis le journal $journal et j3/A-GARDER.md. Corrige la cause avec le plus petit changement qui garde les nouveautés reçues et toutes les modifs de J3 Code. \
Ne désactive aucun test, ne retire aucune ligne de j3/A-GARDER.md, ne committe pas. Vérifie avec node j3/verifier.mjs et pnpm --filter @t3tools/web build."
    verifier >"$journal" 2>&1 || echec "the new version does not build, see ~/Library/Caches/j3-code/verification.log"
  fi
  modifs_gardees "$cible" || echec "a customization to keep is missing from the list"

  suivre en-cours "building the app"
  J3_DEPOT_FINAL="$J3_DEPOT" j3/fabriquer-app.sh "$tag" "$prete" || echec "could not build the app"
  git add -A
  # Une fusion se termine même si elle n'apporte rien de neuf : sinon elle serait proposée sans fin.
  if [[ -e "$(git rev-parse --git-path MERGE_HEAD)" ]] || ! git diff --cached --quiet; then
    if [[ "$source" == j3 ]]; then
      git commit -q --no-verify -m "deps: nouveautés de J3 Code (${cible:0:10})"
    else
      git commit -q --no-verify -m "deps: mise à jour de T3 Code $base → $tag"
    fi
  fi
  trap - EXIT
  suivre pret "ready" "$(git rev-parse HEAD)"
}

# Les thèmes retouchés dans l'app : la mise à jour les laisse tels quels.
themes_retouches() {
  local depot actifs="$J3_DONNEES/userdata/themes" ident="$J3_DONNEES/userdata/environment-id"
  for depot in "$J3_DEPOT"/j3/themes/*.json; do
    node -e '
      const fs = require("node:fs"), { isDeepStrictEqual } = require("node:util");
      const [depot, actif, ident] = process.argv.slice(1);
      if (!fs.existsSync(actif)) process.exit(0);
      const id = fs.existsSync(ident) ? fs.readFileSync(ident, "utf8").trim() : "";
      const attendu = fs.readFileSync(depot, "utf8").replaceAll("__LOCAL_ENVIRONMENT_ID__", id);
      process.exit(isDeepStrictEqual(JSON.parse(attendu), JSON.parse(fs.readFileSync(actif, "utf8"))) ? 0 : 1);
    ' "$depot" "$actifs/$(basename "$depot")" "$ident" 2>/dev/null || basename "$depot" .json
  done
}

installer() {
  [[ "$(lire etat)" == pret ]] || { echo "no update is ready" >&2; exit 1; }
  version="$(lire version)"
  source="$(lire source)"
  local commit retouches depot nom; commit="$(lire commit)"
  for _ in $(seq 120); do app_ouverte || break; sleep 1; done
  ! app_ouverte || echec "J3 Code stayed open"
  trap 'open "$J3_APP"' EXIT

  cd "$J3_DEPOT"
  retouches=" $(themes_retouches | tr '\n' ' ') "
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
  for depot in "$J3_DEPOT"/j3/themes/*.json; do
    nom="$(basename "$depot" .json)"
    [[ "$retouches" == *" $nom "* ]] || "$J3_DEPOT/j3/theme.sh" "$nom" || echo "could not update the $nom theme"
  done
  suivre repos "installed"
  trap - EXIT
  open "$J3_APP"

  git worktree remove --force "$chantier" || true
  installer_dependances --frozen-lockfile || echo "dependencies need to be installed again"
  git push -q origin j3 || echo "could not push to GitHub, run git push to retry"
}

case "${1:-}" in
  preparer) preparer "${2:-}" ;;
  preparer-j3) source=j3; preparer "${2:-}" ;;
  installer) installer ;;
  *) echo "usage: mise-a-jour.sh preparer <version> | preparer-j3 <commit> | installer" >&2; exit 2 ;;
esac
