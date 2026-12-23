# J3 Code

Ma version personnelle et **non officielle** de [T3 Code](https://github.com/pingdotgg/t3code), l'app open source qui pilote Claude Code et Codex avec ses propres abonnements. Même moteur, mon interface. Ce projet n'est ni affilié à T3 Tools, Inc., ni approuvé ou maintenu par eux.

## Ce qui change

- Barre latérale compacte : une ligne par chat, statut en icône, archive au survol, projets vides masqués.
- Sous-chats rangés en arbre sous le chat qui les a créés.
- Zone de message sur une ligne, avec le modèle, l'effort et les permissions juste en dessous.
- Thème sombre, icônes Phosphor, images lues affichées dans la conversation.
- Plus de demande d'étoile GitHub ni d'écran de connexion au premier lancement.
- Notification quand une version de T3 Code sort, avec un bouton pour l'appliquer sans perdre ces modifs.

## Installer

Il faut un Mac, Node.js 22 ou plus, pnpm, Git, et Claude Code ou Codex déjà connecté.

```bash
git clone --filter=blob:none https://github.com/jeremy-prt/j3-code.git
cd j3-code && git remote add upstream https://github.com/pingdotgg/t3code.git
j3/installer.sh
```

L'app s'installe à côté de T3 Code, avec ses propres données dans `~/.j3-code`. Pour la modifier et la mettre à jour : [j3/README.md](../j3/README.md).

## Licence

Code sous licence [MIT](../LICENSE), Copyright (c) 2026 T3 Tools Inc. « T3 Code » est une marque de T3 Tools, Inc.
