#!/usr/bin/env bash
# L'app T3 Code officielle, qui se met à jour seule, avec l'interface de ce dépôt.
#   frontend.sh installer | maj | retirer
# Variables pour essayer à part : voir j3/README.md.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
stop() { echo "ERROR: $*" >&2; exit 1; }
suivre() { echo "[$(date '+%F %T')] $2"; }
echec() { stop "$1"; }

# Un terminal ouvert dans J3 Code hérite de son T3CODE_HOME : ce n'est pas le dossier de l'app officielle.
donnees="${T3CODE_HOME:-$HOME/.t3}"
[[ "${donnees%/}" != "${J3_DONNEES%/}" ]] || donnees="$HOME/.t3"
[[ "$donnees" == /* ]] || stop "T3CODE_HOME must be an absolute path"
fabrique="$J3_DEPOT/apps/web/dist"
dist="${J3_DIST:-$fabrique}"
[[ "$dist" == /* ]] || stop "J3_DIST must be an absolute path"
verrou="$J3_CACHE/frontend.lock"
chantier="$J3_CACHE/chantier-frontend"
avant="$J3_CACHE/frontend-avant"

# Remplace les dépendances, la fabrication et les tests, pour essayer le reste sans attendre.
if [[ -n "${J3_FABRICATION:-}" ]]; then
  installer_dependances() { :; }
  fabriquer_interface() { "$J3_FABRICATION"; }
  verifier_interface() { node j3/verifier.mjs && fabriquer_interface; }
else
  fabriquer_interface() { pnpm --filter @t3tools/web build; }
fi

# Par `ps` et non `pgrep`, qui ne voit pas l'app quand ce script est lancé depuis elle.
officielle_ouverte() {
  ps -axww -o comm= | awk '/\/T3 Code[^\/]*\.app\/Contents\/MacOS\// { vue = 1 } END { exit !vue }'
}
exiger_fermee() { ! officielle_ouverte || stop "quit T3 Code, then run this again"; }

trouver_app() {
  app="${T3_APP:-}"
  if [[ -z "$app" ]]; then
    local candidates=(/Applications/"T3 Code"*.app)
    (( ${#candidates[@]} == 1 )) || stop "several T3 Code apps found, choose one with T3_APP: ${candidates[*]}"
    app="${candidates[0]}"
  fi
  local plist="$app/Contents/Info.plist"
  [[ -f "$plist" ]] || stop "the official T3 Code app was not found, install it from https://t3.codes or set T3_APP"
  [[ "$(plutil -extract CFBundleIdentifier raw -o - "$plist")" == com.t3tools.* ]] ||
    stop "$app is not the official T3 Code app"
  version="$(plutil -extract CFBundleShortVersionString raw -o - "$plist")"
  [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z]+(\.[0-9A-Za-z]+)*)?$ ]] ||
    stop "cannot read the version of $app: $version"
}

verrouiller() {
  mkdir -p "$J3_CACHE"
  shlock -f "$verrou" -p $$ || stop "another frontend.sh is already running"
  trap 'rm -f "$verrou"' EXIT
  # Un signal seul ne déclenche pas EXIT, donc pas le ménage.
  trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM
}

# index.html arrive en dernier : l'app recharge quand il change, tout le reste doit déjà être là.
publier() {
  local source="$1" cible="$2" fichier
  [[ -f "$source/index.html" ]] || return 1
  mkdir -p "$cible" || return 1
  for fichier in "$source"/* "$source"/.[!.]*; do
    [[ ! -e "$fichier" || "$fichier" == "$source/index.html" ]] || cp -R "$fichier" "$cible/" || return 1
  done
  cp "$source/index.html" "$cible/.index.html.j3" && mv -f "$cible/.index.html.j3" "$cible/index.html" || return 1
  (cd "$cible" && find . -type f -print0) | while IFS= read -r -d '' fichier; do
    [[ -e "$source/$fichier" ]] || rm -f "${cible:?}/$fichier"
  done
  find "$cible" -mindepth 1 -type d -empty -delete
}

installer() {
  [[ "$(uname -s)" == Darwin ]] || stop "this only works on a Mac"
  command -v node >/dev/null || stop "Node.js 22 or newer is required"
  trouver_app
  exiger_fermee
  verrouiller
  cd "$J3_DEPOT"
  local base; base="$(cat j3/BASE)"
  [[ "$base" == "v$version" ]] ||
    echo "WARNING: T3 Code is v$version but this interface is made for $base, run j3/frontend.sh maj afterwards" >&2

  echo "1/3 dependencies"
  installer_dependances --frozen-lockfile
  echo "2/3 interface"
  node j3/verifier.mjs
  # La même version que le serveur de l'app : sinon l'interface signale un écart.
  export APP_VERSION="${base#v}"
  fabriquer_interface
  [[ "$dist" -ef "$fabrique" ]] || publier "$fabrique" "$dist" || stop "could not copy the interface to $dist"
  [[ -f "$dist/index.html" ]] || stop "the interface is missing from $dist"
  echo "3/3 theme and settings"
  exiger_fermee
  # L'app refuse un dossier enregistré qui n'est pas son chemin réel.
  node j3/frontend-reglages.mjs installer "$donnees/userdata" "$(cd "$dist" && pwd -P)"
  echo "Installed: open $app"
}

maj() {
  trouver_app
  cd "$J3_DEPOT"
  # Globales : terminer() les lit encore quand la fonction est finie.
  tag="v$version" etape=preparation
  local base commit
  base="$(cat j3/BASE)"
  if [[ "$base" == "$tag" ]]; then
    [[ -f "$dist/index.html" ]] || stop "the interface is not built yet, run j3/frontend.sh installer"
    echo "Already up to date: $tag"
    return
  fi
  verrouiller
  branche="$(git branch --show-current)"
  [[ -n "$branche" ]] || stop "the repository is not on a branch"
  propre() { [[ -z "$(git status --porcelain --untracked-files=no)" ]]; }
  propre || stop "there are uncommitted changes in $J3_DEPOT"
  depart="$(git rev-parse HEAD)"

  terminer() {
    local code=$?
    trap - EXIT
    # Interrompu pendant les tests, la sortie va encore dans le journal.
    exec 2>&3
    cd "$J3_DEPOT"
    if [[ "$etape" == publication ]]; then
      # --keep garde les modifs faites entre-temps.
      git reset -q --keep "$depart" || echo "could not move $branche back to $depart" >&2
      if [[ -f "$avant/index.html" ]]; then
        publier "$avant" "$dist" || echo "the previous interface is saved in $avant" >&2
      fi
    fi
    if [[ -e "$chantier" ]]; then
      git -C "$chantier" diff --name-only --diff-filter=U 2>/dev/null | sed 's/^/  conflict: /' >&2 || true
      git worktree remove --force "$chantier" || true
    fi
    rm -f "$verrou"
    [[ "$etape" == finie ]] || echo "Update to $tag failed, the branch and the interface are unchanged" >&2
    exit "$code"
  }
  exec 3>&2
  trap terminer EXIT

  suivre en-cours "updating $base to $tag"
  git rev-parse -q --verify "refs/tags/$tag" >/dev/null ||
    git fetch -q --no-tags "$(git remote get-url upstream 2>/dev/null || echo https://github.com/pingdotgg/t3code.git)" \
      "refs/tags/$tag:refs/tags/$tag" || stop "could not fetch T3 Code $tag"
  ! git merge-base --is-ancestor "$tag" HEAD ||
    stop "this interface ($base) is newer than the installed app ($tag), update T3 Code first"

  export APP_VERSION="$version"
  fusionner_version "$tag" "$depart" "$chantier" "$J3_CACHE/verification-frontend.log"
  # Une fusion refusée par git ne laisse aucun conflit : sans ce contrôle, elle passerait pour réussie.
  git rev-parse -q --verify MERGE_HEAD >/dev/null || stop "git could not merge $tag"
  [[ -f apps/web/dist/index.html ]] || stop "the build did not produce an interface"
  git add -A
  git commit -q --no-verify -m "deps: mise à jour de T3 Code $base → $tag"
  commit="$(git rev-parse HEAD)"

  cd "$J3_DEPOT"
  rm -rf "${avant:?}"
  if [[ -f "$dist/index.html" ]]; then cp -R "$dist" "$avant"; fi
  propre && [[ "$(git branch --show-current)" == "$branche" && "$(git rev-parse HEAD)" == "$depart" ]] ||
    stop "the repository changed during the update"
  git merge -q --ff-only "$commit" || stop "could not move $branche forward"
  etape=publication
  publier "$chantier/apps/web/dist" "$dist" || stop "could not replace the interface"
  etape=finie
  installer_dependances --frozen-lockfile || echo "dependencies need to be installed again" >&2
  echo "Updated: $base to $tag, the window reloads by itself. Nothing was pushed."
}

retirer() {
  exiger_fermee
  verrouiller
  node "$J3_DEPOT/j3/frontend-reglages.mjs" retirer "$donnees/userdata"
}

case "${1:-}" in
  installer) installer ;;
  maj) maj ;;
  retirer) retirer ;;
  *) echo "usage: frontend.sh installer | maj | retirer" >&2; exit 2 ;;
esac
