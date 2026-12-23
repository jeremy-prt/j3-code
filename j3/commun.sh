# Réglages partagés par les scripts de j3/. À charger avec `source`.
J3_DEPOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
J3_APP="${J3_APP:-/Applications/J3 Code.app}"
J3_DONNEES="${J3_DONNEES:-$HOME/.j3-code}"
J3_CACHE="${J3_CACHE:-$HOME/Library/Caches/j3-code}"

# Lancé depuis l'app, le PATH est réduit au système : on retrouve node, pnpm et claude ici.
nvm_bin="$(ls -d "$HOME"/.nvm/versions/node/v*/bin 2>/dev/null | sort -V | tail -1 || true)"
export PATH="${nvm_bin:+$nvm_bin:}$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
# Sans ça, Corepack attend un « y » que personne ne voit.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 CI=true

app_ouverte() { pgrep -f "$J3_APP/Contents/MacOS/" >/dev/null; }

installer_dependances() {
  pnpm install --filter . --filter "@t3tools/web..." --filter "@t3tools/oxlint-plugin-t3code..." "$@"
}

# Remplace l'app installée. La précédente est gardée dans le cache.
poser_app() {
  local source="$1" precedente="$J3_CACHE/precedente"
  mkdir -p "$precedente" "$(dirname "$J3_APP")"
  if [[ -e "$J3_APP" ]]; then
    rm -rf "${precedente:?}/J3 Code.app"
    mv "$J3_APP" "$precedente/J3 Code.app"
  fi
  if ! ditto "$source" "$J3_APP"; then
    [[ ! -e "$J3_APP" ]] || mv "$J3_APP" "$J3_CACHE/copie-ratee-$(date +%s).app"
    [[ ! -e "$precedente/J3 Code.app" ]] || mv "$precedente/J3 Code.app" "$J3_APP"
    return 1
  fi
}
