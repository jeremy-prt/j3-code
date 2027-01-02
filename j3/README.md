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

The app checks for new J3 Code changes, published on [jeremy-prt/j3-code](https://github.com/jeremy-prt/j3-code), and for new stable versions of T3 Code. It shows a notification at the top right, J3 Code first: its changes often include the new T3 Code version already.

1. **Apply** runs `mise-a-jour.sh preparer-j3` or `preparer`: it merges in a working copy, Claude resolves conflicts using `A-GARDER.md`, then it builds and tests. You can keep using the app.
2. **Restart** closes the app, installs the new version, reopens it and pushes the branch to GitHub.

If it fails, neither the repository nor the app changes. The log is in `~/.j3-code/maj.log`. The previous app stays in `~/Library/Caches/j3-code/precedente`: rename it to `J3 Code.app` to put it back.

The app is signed with a certificate created on your Mac (`~/.j3-code/signature.keychain-db`). Keep it: macOS would ask for its permissions again with a new one.

## Uninstall

Move the app, `~/.j3-code`, `~/Library/Caches/j3-code` and `~/Library/Application Support/j3-code` to the Trash.
