#!/usr/bin/env bash
# Fabrique J3 Code et l'installe dans /Applications, à côté du T3 Code officiel s'il existe.
# Les données vivent dans ~/.j3-code. Les réglages et le thème déjà en place sont gardés.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/commun.sh"
stop() { echo "ERROR: $*" >&2; exit 1; }

[[ "$(uname -s)" == Darwin ]] || stop "J3 Code only builds on a Mac"
command -v node >/dev/null || stop "Node.js 22 or newer is required"
(( $(node -p 'process.versions.node.split(".")[0]') >= 22 )) || stop "Node.js 22 or newer is required, found $(node -v)"
! app_ouverte || stop "quit J3 Code, then run this again"

cd "$J3_DEPOT"
echo "1/4 dependencies"
installer_dependances --frozen-lockfile
echo "2/4 interface"
node j3/verifier.mjs
pnpm --filter @t3tools/web build
echo "3/4 app"
prete="$J3_CACHE/installation"
mkdir -p "$prete"
j3/fabriquer-app.sh "$(cat j3/BASE)" "$prete"
! app_ouverte || stop "quit J3 Code, then run this again"
poser_app "$prete/J3 Code.app"
rm -rf "${prete:?}/J3 Code.app"

echo "4/4 theme and settings"
u="$J3_DONNEES/userdata"
mkdir -p "$u/themes"
[[ -e "$u/themes/j3.json" ]] || j3/theme.sh
[[ -e "$u/settings.json" ]] ||
  sed "s/__NOW__/$(date -u +%Y-%m-%dT%H:%M:%S.000Z)/g" j3/settings/settings.json > "$u/settings.json"
[[ -e "$u/client-settings.json" ]] || cp j3/settings/client-settings.json "$u/client-settings.json"
# L'app charge l'interface depuis ce dossier : la refabriquer suffit pour voir une modif.
node -e '
  const fs = require("node:fs"), [fichier, directory] = process.argv.slice(1);
  const reglages = fs.existsSync(fichier) ? JSON.parse(fs.readFileSync(fichier, "utf8")) : {};
  fs.writeFileSync(fichier, JSON.stringify({ ...reglages, customFrontend: { directory } }, null, 2));
' "$u/desktop-settings.json" "$J3_DEPOT/apps/web/dist"
echo "Installed: $J3_APP"
