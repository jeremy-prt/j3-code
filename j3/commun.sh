# Réglages partagés par les scripts de j3/. À charger avec `source`.
J3_DEPOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
J3_APP="${J3_APP:-/Applications/J3 Code.app}"
J3_DONNEES="${J3_DONNEES:-$HOME/.j3-code}"
J3_CACHE="${J3_CACHE:-$HOME/Library/Caches/j3-code}"
# Le dépôt qui publie J3 Code : « origin » peut être le fork de quelqu'un d'autre.
J3_ORIGINE="${J3_ORIGINE:-https://github.com/jeremy-prt/j3-code.git}"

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
