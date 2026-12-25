# Modifier et mettre à jour J3 Code

La branche `j3` est T3 Code à la version écrite dans `BASE`, plus l'interface de J3 Code. L'app garde le moteur officiel : seules l'interface et quelques retouches de `patch-desktop.mjs` changent.

## Faire une modif

| Modif                                                   | Quoi faire                                                                     | Pour la voir                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------- |
| Couleurs, tailles, espacements, masquer un élément      | Éditer le thème dans `j3/themes` (couleurs et champ `css`), puis `j3/theme.sh` | Tout de suite                |
| Déplacer ou ajouter un élément, changer un comportement | Éditer `apps/web/src`, puis `pnpm --filter @t3tools/web build`                 | La fenêtre se recharge seule |
| Fichiers de `j3/desktop`, `patch-desktop.mjs`, icône    | Quitter J3 Code, puis `j3/installer.sh`                                        | À la réouverture             |

- Toute modif d'interface à conserver s'ajoute dans [A-GARDER.md](A-GARDER.md). `node j3/verifier.mjs` contrôle la liste.
- Contrôler les fichiers modifiés avec `pnpm exec effect-tsgo vp check <fichiers>` : `vp run check` échoue ici, tout le dépôt n'est pas installé.
- Tests navigateur : Playwright n'a pas la version de Chromium attendue, et Chrome n'est plus installé. Mettre `playwright({ launchOptions: { executablePath: "<chrome-headless-shell de ~/Library/Caches/ms-playwright>" } })` dans `apps/web/vite.config.ts` le temps des tests, sans le committer.
- Deux thèmes : `j3` (par défaut) et `j3-verre` (verre dépoli, le bureau se voit en flou derrière la fenêtre). On passe de l'un à l'autre dans Réglages > Apparence.
- Terminal comme dans Brume (suggestions, menu Tab, couleurs) : charger `j3/terminal.zsh` à la fin du `.zshrc`. Il ne fait rien hors du terminal de J3.
- Un thème modifié depuis les réglages de l'app se ramène ici avec `j3/theme.sh --reprendre`.
- Finir par un commit : une mise à jour refuse de démarrer s'il reste des modifs non enregistrées.
- Garder les modifs petites et hors des fichiers de T3 quand c'est possible : moins de conflits plus tard.

## Mettre à jour

L'app vérifie s'il existe une nouvelle version stable de T3 Code et affiche une notification en haut à droite.

1. **Appliquer** lance `mise-a-jour.sh preparer` : fusion dans une copie de travail, conflits réglés par Claude à partir de `A-GARDER.md`, fabrication, tests. L'app reste utilisable.
2. **Redémarrer** ferme l'app, installe la nouvelle version, la rouvre et envoie la branche sur GitHub.

En cas d'échec, ni le dépôt ni l'app ne changent. Journal : `~/.j3-code/maj.log`. L'app précédente reste dans `~/Library/Caches/j3-code/precedente` : la renommer en `J3 Code.app` pour la remettre.

L'app est signée avec un certificat créé sur ce Mac (`~/.j3-code/signature.keychain-db`). Le garder : le recréer ferait redemander les autorisations de macOS.

## Désinstaller

Mettre à la corbeille l'app, `~/.j3-code`, `~/Library/Caches/j3-code` et `~/Library/Application Support/j3-code`.
