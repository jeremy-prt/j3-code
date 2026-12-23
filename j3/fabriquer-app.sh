#!/usr/bin/env bash
# Fabrique « J3 Code.app » : l'app officielle de T3 (moteur inchangé) avec l'interface de ce dépôt.
# Usage : j3/fabriquer-app.sh <version, ex. v0.1.17> <dossier de sortie>
# J3_DEPOT_FINAL : dépôt que l'app utilisera pour ses mises à jour, si on fabrique depuis une copie.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/commun.sh"

tag="${1:?version manquante}"
sortie="${2:?dossier de sortie manquant}"
version="${tag#v}"
nom="J3 Code"
ici="$J3_DEPOT/j3"
client="$J3_DEPOT/apps/web/dist"
[[ -f "$client/index.html" ]] || { echo "interface absente, la fabriquer d'abord" >&2; exit 1; }

travail="$(mktemp -d "${TMPDIR:-/tmp}/j3-app.XXXXXX")"
trap 'rm -rf "${travail:?}"' EXIT
arch="$(uname -m)"
[[ "$arch" == arm64 ]] || arch=x64

echo "téléchargement de T3 Code $tag"
curl -fsSL --retry 3 -o "$travail/app.zip" \
  "https://github.com/pingdotgg/t3code/releases/download/$tag/T3-Code-$version-$arch.zip"
ditto -x -k "$travail/app.zip" "$travail/officielle"
officielle="$(find "$travail/officielle" -maxdepth 1 -name '*.app' | head -1)"
[[ -n "$officielle" ]] || { echo "aucune app dans l'archive" >&2; exit 1; }
codesign --verify --deep --strict -R='anchor apple generic and certificate leaf[subject.OU] = "ARK85ZXQ4Z"' "$officielle" ||
  { echo "l'app téléchargée n'est pas signée par T3 Tools" >&2; exit 1; }

app="$travail/$nom.app"
mv "$officielle" "$app"
res="$app/Contents/Resources"
plist="$app/Contents/Info.plist"
ecrire() { /usr/libexec/PlistBuddy -c "Set :$2 $3" "$1"; }

npx -y @electron/asar@4 extract "$res/app.asar" "$res/app"
rm -rf "${res:?}/app.asar" "${res:?}/app.asar.unpacked" "${res:?}/app-update.yml"
node "$ici/patch-desktop.mjs" "$res/app/apps/desktop/dist-electron" "${J3_DEPOT_FINAL:-$J3_DEPOT}"
# Nom interne : il donne à J3 Code sa propre entrée dans le trousseau, séparée de celle de T3 Code.
node -e '
  const fs = require("node:fs"), f = process.argv[1], p = JSON.parse(fs.readFileSync(f, "utf8"));
  fs.writeFileSync(f, JSON.stringify({ ...p, productName: "J3 Code" }, null, 2));
' "$res/app/package.json"
rm -rf "${res:?}/app/apps/server/dist/client"
cp -R "$client" "$res/app/apps/server/dist/client"
cp "$ici/icone/j3.icns" "$res/icon.icns"
# L'icône du Dock est reposée au lancement depuis ce dossier.
cp "$ici/icone/j3.icns" "$res/app/apps/desktop/prod-resources/icon.icns"
cp "$J3_DEPOT/apps/web/public/icon-512x512.png" "$res/app/apps/desktop/prod-resources/icon.png"

# Electron retrouve ses processus auxiliaires par le nom de l'app : tout se renomme ensemble.
ancien="$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$plist")"
mv "$app/Contents/MacOS/$ancien" "$app/Contents/MacOS/$nom"
for aide in "$app/Contents/Frameworks/$ancien Helper"*.app; do
  suffixe="$(basename "$aide" .app)"; suffixe="${suffixe#"$ancien Helper"}"
  mv "$aide/Contents/MacOS/$ancien Helper$suffixe" "$aide/Contents/MacOS/$nom Helper$suffixe"
  ecrire "$aide/Contents/Info.plist" CFBundleExecutable "$nom Helper$suffixe"
  ecrire "$aide/Contents/Info.plist" CFBundleDisplayName "$nom Helper$suffixe"
  genre="$(tr -d ' ()' <<<"$suffixe")"
  ecrire "$aide/Contents/Info.plist" CFBundleIdentifier "dev.jeremy-prt.j3code.helper${genre:+.$genre}"
  mv "$aide" "$app/Contents/Frameworks/$nom Helper$suffixe.app"
done
ecrire "$plist" CFBundleExecutable "$nom"
ecrire "$plist" CFBundleName "$nom"
ecrire "$plist" CFBundleDisplayName "$nom"
ecrire "$plist" CFBundleIdentifier dev.jeremy-prt.j3code
/usr/libexec/PlistBuddy -c "Delete :ElectronAsarIntegrity" "$plist" 2>/dev/null || true

xattr -cr "$app"
signer_app "$app" 2>/dev/null || { echo "signature impossible" >&2; exit 1; }
codesign --verify --deep "$app"
obtenue="$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$plist")"
[[ "$obtenue" == "$version" ]] || { echo "version $obtenue au lieu de $version" >&2; exit 1; }

mkdir -p "$sortie"
rm -rf "${sortie:?}/J3 Code.app"
mv "$app" "$sortie/J3 Code.app"
echo "fabriquée : $sortie/J3 Code.app ($version)"
