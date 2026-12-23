# Ce que J3 Code doit garder

Relu à chaque mise à jour de T3 Code, par Claude et par `node j3/verifier.mjs`.
Une ligne par modif : ce qu'elle fait, le fichier, et un texte exact qui prouve qu'elle est encore là.
Ajouter une ligne à chaque nouvelle modif d'interface. Le moteur de T3 n'est jamais modifié.

| Modif                                                          | Fichier                                                   | Repère                                 |
| -------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------- |
| Zone de message compacte, sur une ligne                        | `apps/web/src/components/chat/ChatComposer.tsx`           | `data-simple-composer`                 |
| Modèle, effort et permissions sous la zone de message          | `apps/web/src/components/ChatView.tsx`                    | `composerControlsHost`                 |
| Bandeau glissé sous la zone de message                         | `apps/web/src/index.css`                                  | `.composer-context-tray`               |
| Environnement et branche regroupés à gauche                    | `apps/web/src/components/BranchToolbar.tsx`               | `min-w-0 flex-initial justify-end`     |
| Bouton d'envoi en flèche retour                                | `apps/web/src/components/chat/ComposerPrimaryActions.tsx` | `ArrowElbowDownLeftIcon size={17}`     |
| Sous-chats rangés en arbre sous leur parent                    | `apps/web/src/components/Sidebar.tsx`                     | `useSubchatTree(groupOutlines`         |
| Archiver au survol d'un chat                                   | `apps/web/src/components/sidebar/SidebarThreadRow.tsx`    | `archiveButtonCompact`                 |
| Raccourci pour archiver le chat ouvert                         | `apps/web/src/components/Sidebar.tsx`                     | `handleArchiveShortcut`                |
| Nuage sur les chats d'une autre machine                        | `apps/web/src/components/sidebar/SidebarThreadRow.tsx`    | `remoteIcon`                           |
| Projets vides masqués                                          | `apps/web/src/components/Sidebar.tsx`                     | `useHideEmptyProjects()`               |
| Un seul bouton de nouveau fil quand un seul projet est affiché | `apps/web/src/components/Sidebar.tsx`                     | `singleScopedProject ? undefined`      |
| « Partir de zéro » au lieu de « Aucun projet »                 | `apps/web/src/i18n/translations/fr.json`                  | `"6a34c0d17c259cc9": "Partir de zéro"` |
| Limites affichées en pourcentage utilisé                       | `j3/settings/client-settings.json`                        | `"usageLimitsShowUsed": true`          |
| Icônes Phosphor                                                | `apps/web/vite.config.ts`                                 | `t3-interface-icons`                   |
| Images lues affichées dans la conversation                     | `apps/web/src/components/chat/MessagesTimeline.logic.ts`  | `const hiddenWork =`                   |
| Nom J3 Code dans la barre latérale                             | `apps/web/src/components/sidebar/SidebarChrome.tsx`       | `{"J3"}`                               |
| Notification de mise à jour de T3, en toast                    | `apps/web/src/routes/__root.tsx`                          | `<MajToast />`                         |
| « Plus tard » à la place de la croix sur ce toast              | `apps/web/src/components/ui/toast.tsx`                    | `hideCloseButton`                      |
| Pas d'écran de connexion T3 Connect au premier lancement       | `apps/web/src/routes/welcome.tsx`                         | `<DesktopSignInStep enabled={false}>`  |
| Pas de demande d'étoile GitHub                                 | `apps/web/src/components/chat/useComposerSend.ts`         | `J3: no GitHub star prompt`            |
| Icônes J3 au démarrage et dans les favoris                     | `apps/web/index.html`                                     | `src="/apple-touch-icon.png"`          |
