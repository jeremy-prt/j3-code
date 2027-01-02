# Réglages partagés par les scripts de j3/. À charger avec `source`.
J3_DEPOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
J3_APP="${J3_APP:-/Applications/J3 Code.app}"
J3_DONNEES="${J3_DONNEES:-$HOME/.j3-code}"
J3_CACHE="${J3_CACHE:-$HOME/Library/Caches/j3-code}"
J3_CLAUDE="${J3_CLAUDE:-claude}"

# Lancé depuis l'app, le PATH est réduit au système : on retrouve node, pnpm et claude ici.
nvm_bin="$(ls -d "$HOME"/.nvm/versions/node/v*/bin 2>/dev/null | sort -V | tail -1 || true)"
export PATH="${nvm_bin:+$nvm_bin:}$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
# Sans ça, Corepack attend un « y » que personne ne voit.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true

# Un pnpm trop vieux ne sait pas basculer seul sur la version du projet : Corepack la fournit.
corepack="$(command -v corepack || ls -d "$HOME"/.nvm/versions/node/v*/bin/corepack 2>/dev/null | sort -V | tail -1 || true)"
if [[ -n "$corepack" ]]; then
  mkdir -p "$J3_CACHE/outils"
  [[ -x "$J3_CACHE/outils/pnpm" ]] || "$corepack" enable --install-directory "$J3_CACHE/outils" pnpm
  export PATH="$J3_CACHE/outils:$PATH"
fi

app_ouverte() { pgrep -f "$J3_APP/Contents/MacOS/" >/dev/null; }

installer_dependances() {
  pnpm install --filter . --filter "@t3tools/web..." --filter "@t3tools/oxlint-plugin-t3code..." "$@"
}

# Remplace l'app installée. La précédente est gardée sans « .app », pour que macOS n'en voie qu'une.
poser_app() {
  local source="$1" precedente="$J3_CACHE/precedente"
  mkdir -p "$precedente" "$(dirname "$J3_APP")"
  if [[ -e "$J3_APP" ]]; then
    rm -rf "${precedente:?}/J3 Code"
    mv "$J3_APP" "$precedente/J3 Code"
  fi
  if ! ditto "$source" "$J3_APP"; then
    [[ ! -e "$J3_APP" ]] || rm -rf "${J3_APP:?}"
    [[ ! -e "$precedente/J3 Code" ]] || mv "$precedente/J3 Code" "$J3_APP"
    return 1
  fi
  # L'app garde la date du zip de T3 : sans touch ni relance du Dock, l'ancien logo reste affiché.
  touch "$J3_APP"
  local icone=Contents/Resources/icon.icns
  cmp -s "$J3_APP/$icone" "$precedente/J3 Code/$icone" || killall Dock 2>/dev/null || true
}

# Signature propre à ce Mac et stable d'une version à l'autre : avec une signature jetable, macOS
# redemanderait le mot de passe du trousseau à chaque mise à jour. Trousseau à part, donc aucune question.
signer_app() {
  local trousseau="$J3_DONNEES/signature.keychain-db" passe=j3-code tmp identite
  if [[ ! -f "$trousseau" ]]; then
    tmp="$(mktemp -d "${TMPDIR:-/tmp}/j3-signature.XXXXXX")"
    mkdir -p "$J3_DONNEES"
    printf '%s\n' '[req]' 'distinguished_name=dn' 'x509_extensions=v3' 'prompt=no' '[dn]' 'CN=J3 Code Dev' \
      '[v3]' 'basicConstraints=critical,CA:false' 'keyUsage=critical,digitalSignature' \
      'extendedKeyUsage=critical,codeSigning' > "$tmp/conf"
    /usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -config "$tmp/conf" \
      -keyout "$tmp/cle.pem" -out "$tmp/cert.pem" 2>/dev/null
    /usr/bin/openssl pkcs12 -export -name "J3 Code Dev" -inkey "$tmp/cle.pem" -in "$tmp/cert.pem" \
      -out "$tmp/id.p12" -passout "pass:$passe"
    security create-keychain -p "$passe" "$trousseau"
    security unlock-keychain -p "$passe" "$trousseau"
    security import "$tmp/id.p12" -k "$trousseau" -P "$passe" -T /usr/bin/codesign >/dev/null
    security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$passe" "$trousseau" >/dev/null 2>&1
    rm -rf "${tmp:?}"
    chmod 600 "$trousseau"
  fi
  security unlock-keychain -p "$passe" "$trousseau"
  identite="$(security find-identity -p codesigning "$trousseau" | awk '/J3 Code Dev/ { print $2; exit }')"
  [[ -n "$identite" ]] || return 1
  codesign --force --deep --keychain "$trousseau" --sign "$identite" "$1"
}

# Claude ne peut que lire, éditer la copie de travail, et lancer git en lecture, git add et pnpm.
demander_a_claude() {
  command -v "$J3_CLAUDE" >/dev/null || return 1
  "$J3_CLAUDE" -p "$1" --model opus --permission-mode acceptEdits \
    --allowedTools "Read" "Edit" "Write" "Grep" "Glob" "Bash(git status:*)" "Bash(git diff:*)" \
    "Bash(git log:*)" "Bash(git show:*)" "Bash(git add:*)" "Bash(pnpm --filter @t3tools/web:*)" \
    "Bash(node j3/verifier.mjs)" </dev/null || true
}

verifier_interface() {
  node j3/verifier.mjs &&
    pnpm --filter @t3tools/web build &&
    (cd apps/web && pnpm exec vp test run --project unit src/components/j3 \
      src/components/chat/MessagesTimeline.logic.test.ts src/components/sidebar)
}

# Fusionne une version de T3 Code dans une copie de travail, puis la vérifie, sans committer.
# Le script appelant fournit suivre() et echec() ; à la fin, le dossier courant est la copie.
fusionner_version() {
  local tag="$1" branche="$2" chantier="$3" journal="$4" base
  base="$(cat j3/BASE)"
  if [[ -e "$chantier" ]]; then git worktree remove --force "$chantier"; fi
  git worktree prune
  git worktree add -q --detach "$chantier" "$branche"
  cd "$chantier"

  suivre en-cours "merging the code"
  if ! git merge -q --no-ff --no-commit "$tag"; then
    if git diff --name-only --diff-filter=U | grep -qx pnpm-lock.yaml; then
      git checkout -q --theirs pnpm-lock.yaml && git add pnpm-lock.yaml
    fi
    # Les icônes sont des images : la nôtre gagne toujours.
    # Liste lue d'abord en entier : dans un tube, git diff tient encore le verrou de l'index.
    local images image; images="$(git diff --name-only --diff-filter=U -- apps/web/public)"
    while read -r image; do
      [[ -z "$image" ]] || { git checkout -q --ours -- "$image" && git add -- "$image"; }
    done <<<"$images"
    if [[ -n "$(git diff --name-only --diff-filter=U)" ]]; then
      suivre en-cours "resolving conflicts"
      demander_a_claude "Tu es dans $chantier, au milieu d'une fusion git de T3 Code $tag dans la branche $branche de J3 Code. \
Règle chaque conflit en gardant à la fois les nouveautés de T3 et les modifs de J3 Code. \
Lis d'abord j3/A-GARDER.md : tout ce qui y figure doit survivre. Si T3 a déplacé ou réécrit un composant, reporte la modif au nouvel endroit \
et mets à jour le fichier et le repère dans j3/A-GARDER.md, sans jamais retirer une ligne. \
Fais git add des fichiers réglés, vérifie avec node j3/verifier.mjs, et ne committe pas."
    fi
    [[ -z "$(git diff --name-only --diff-filter=U)" ]] || echec "Claude could not resolve every conflict"
    ! git grep -nE '^(<<<<<<<|>>>>>>>) ' -- apps packages j3 >/dev/null || echec "conflict markers are left in the code"
  fi
  local attendues; attendues="$(git show "$branche:j3/A-GARDER.md" | grep -c '^| .*`.*`')"
  echo "$tag" > j3/BASE

  suivre en-cours "installing dependencies"
  installer_dependances --no-frozen-lockfile || echec "could not install the dependencies"

  suivre en-cours "building and testing"
  if ! verifier_interface >"$journal" 2>&1; then
    suivre en-cours "fixing the build"
    demander_a_claude "Tu es dans $chantier : J3 Code vient de passer de T3 Code $base à $tag, et le contrôle échoue. \
Lis le journal $journal et j3/A-GARDER.md. Corrige la cause avec le plus petit changement qui garde les nouveautés de T3 et toutes les modifs de J3 Code. \
Ne désactive aucun test, ne retire aucune ligne de j3/A-GARDER.md, ne committe pas. Vérifie avec node j3/verifier.mjs et pnpm --filter @t3tools/web build."
    verifier_interface >"$journal" 2>&1 || echec "the new version does not build, see ${journal/#$HOME/~}"
  fi
  (( $(grep -c '^| .*`.*`' j3/A-GARDER.md) >= attendues )) || echec "a customization to keep is missing from the list"
}
