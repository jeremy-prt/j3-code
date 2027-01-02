# Change and update J3 Code

The `j3` branch is T3 Code at the version written in `BASE`, plus the J3 Code interface. The app keeps the official engine: only the interface and a few edits in `patch-desktop.mjs` change.

## Make a change

| Change                                                    | What to do                                                                 | When you see it              |
| --------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------- |
| Colors, sizes, spacing, hiding an element                 | Edit the theme in `j3/themes` (colors and `css` field), then `j3/theme.sh` | Right away                   |
| Moving or adding an element, changing how something works | Edit `apps/web/src`, then `pnpm --filter @t3tools/web build`               | The window reloads by itself |
| Files in `j3/desktop`, `patch-desktop.mjs`, the icon      | Quit J3 Code, then `j3/installer.sh`                                       | When you reopen the app      |

- Add every interface change you want to keep to [A-GARDER.md](A-GARDER.md) (in French). `node j3/verifier.mjs` checks the list.
- Write interface text in English in the code, with `gt` or `msg`, then run `gt generate` in `apps/web`, format the catalogs with `pnpm exec vp fmt` and translate the new keys in `fr.json`. See [14_i18n.md](../docs/internals/14_i18n.md).
- Check the files you changed with `pnpm exec effect-tsgo vp check <files>`: `vp run check` fails here because the whole repository is not installed.
- Browser tests: Playwright does not find the Chromium version it expects. In `apps/web`, set `PLAYWRIGHT_BROWSERS_PATH=<temporary folder>`, run `pnpm exec playwright install --only-shell chromium`, then run the tests with the same variable.
- Two themes: `j3` (default) and `j3-verre` (J3 Glass: frosted glass, the desktop shows blurred behind the window). Switch between them in Settings > Appearance.
- Better terminal (suggestions, Tab menu, colors): load `j3/terminal.zsh` at the end of your `.zshrc`. It does nothing outside the J3 terminal.
- `j3/theme.sh --reprendre` copies a theme you edited in the app's settings back here.
- Finish with a commit: an update refuses to start while there are uncommitted changes.
- Keep changes small and out of T3's own files when you can: fewer conflicts later.

## Update

The app checks for new stable versions of T3 Code and shows a notification at the top right.

1. **Apply** runs `mise-a-jour.sh preparer`: it merges in a working copy, Claude resolves conflicts using `A-GARDER.md`, then it builds and tests. You can keep using the app.
2. **Restart** closes the app, installs the new version, reopens it and pushes the branch to GitHub.

If it fails, neither the repository nor the app changes. The log is in `~/.j3-code/maj.log`. The previous app stays in `~/Library/Caches/j3-code/precedente`: rename it to `J3 Code.app` to put it back.

The app is signed with a certificate created on your Mac (`~/.j3-code/signature.keychain-db`). Keep it: macOS would ask for its permissions again with a new one.

## Interface dans l'app officielle

L'app T3 Code officielle se met à jour seule et charge l'interface de ce dépôt (branche `frontend-custom`).

| Commande                   | Effet                                                                         | T3 Code |
| -------------------------- | ----------------------------------------------------------------------------- | ------- |
| `j3/frontend.sh installer` | Construit l'interface, pose le thème et les réglages J3, branche l'app dessus | Fermée  |
| `j3/frontend.sh maj`       | Fusionne la version de l'app installée, teste, puis remplace l'interface      | Ouverte |
| `j3/frontend.sh retirer`   | Revient à l'interface d'origine (ou **View > Restore Bundled Frontend**)      | Fermée  |

- `installer` n'ajoute que les réglages absents. Les fichiers modifiés sont d'abord copiés dans `~/.t3/j3-sauvegardes`.
- Si `maj` échoue, la branche et l'interface ne changent pas. Journal : `~/Library/Caches/j3-code/verification-frontend.log`. Rien n'est poussé.
- Le thème « Mat » est choisi d'office, sauf si un thème par défaut existe déjà. C'est `j3-verre` sur un fond uni, fabriqué par l'interface elle-même : une seule source à modifier.

| Variable pour essayer à part | Rôle                                                      |
| ---------------------------- | --------------------------------------------------------- |
| `T3_APP`                     | App officielle à utiliser                                 |
| `T3CODE_HOME`                | Dossier de données, `~/.t3` sinon                         |
| `J3_DIST`                    | Dossier où poser l'interface, `apps/web/dist` sinon       |
| `J3_CACHE`                   | Copie de travail, journal et verrou                       |
| `J3_FABRICATION`             | Script qui remplace dépendances, construction et tests    |
| `J3_CLAUDE`                  | Commande qui règle les conflits, `false` pour s'en passer |

### Publier une nouvelle version

Après chaque version de T3 Code reprise avec `maj`, l'interface partagée sur t3extensions.com se republie :

```sh
VITE_HTTP_URL= VITE_WS_URL= T3CODE_WEB_SOURCEMAP=0 APP_VERSION=X.Y.Z pnpm --filter @t3tools/web build
npx t3extensions@latest init ./apps/web/dist --name j3 --branch frontend-custom --tag j3-frontend-X.Y.Z --t3-version X.Y.Z …
```

Reprendre titre, textes et captures (`t3/media`) de `t3/j3.json`, toujours avec un `--tag` neuf (`…-X.Y.Z-2` pour une correction) et `--github jeremy-prt --repo https://github.com/jeremy-prt/j3-code`, puis committer et pousser `t3/j3.json`.

Pour essayer `maj` sans toucher la vraie branche, la lancer depuis un clone du dépôt avec `J3_CACHE` à part.

## Uninstall

Move the app, `~/.j3-code`, `~/Library/Caches/j3-code` and `~/Library/Application Support/j3-code` to the Trash.
