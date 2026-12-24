# Ce que J3 Code doit garder

Relu à chaque mise à jour de T3 Code, par Claude et par `node j3/verifier.mjs`.
Une ligne par modif : ce qu'elle fait, le fichier, et un texte exact qui prouve qu'elle est encore là.
Ajouter une ligne à chaque nouvelle modif d'interface. Le moteur de T3 n'est jamais modifié.

| Modif                                                                                        | Fichier                                                       | Repère                                      |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------- |
| Zone de message compacte, sur une ligne                                                      | `apps/web/src/components/chat/ChatComposer.tsx`               | `data-simple-composer`                      |
| Texte au-dessus du « + » sur plusieurs lignes ou avec une image                              | `apps/web/src/components/chat/ChatComposer.tsx`               | `isComposerStacked`                         |
| Modèle, effort et permissions sous la zone de message                                        | `apps/web/src/components/ChatView.tsx`                        | `composerControlsHost`                      |
| Bandeau glissé sous la zone de message                                                       | `apps/web/src/index.css`                                      | `.composer-context-tray`                    |
| Environnement et branche regroupés à gauche                                                  | `apps/web/src/components/BranchToolbar.tsx`                   | `min-w-0 flex-initial justify-end`          |
| Bouton d'envoi en flèche retour                                                              | `apps/web/src/components/chat/ComposerPrimaryActions.tsx`     | `ArrowElbowDownLeftIcon size={17}`          |
| Sous-chats rangés en arbre sous leur parent                                                  | `apps/web/src/components/Sidebar.tsx`                         | `useSubchatTree(groupOutlines`              |
| Bouton « Clore » avec libellé au survol, archiver au clic droit                              | `apps/web/src/components/sidebar/SidebarThreadRow.tsx`        | `<RowActionButton`                          |
| Menu d'accès à hauteur fixe, quel que soit le mode                                           | `apps/web/src/components/chat/ComposerFooterControls.tsx`     | `Names and descriptions share one cell`     |
| Hauteur de la saisie transmise au thème (fondu)                                              | `apps/web/src/components/ChatView.tsx`                        | `--chat-composer-overlay-height`            |
| Bouton « Tout archiver » sur la section Clos                                                 | `apps/web/src/components/Sidebar.tsx`                         | `<ArchiverClos fils=`                       |
| Raccourci pour archiver le chat ouvert                                                       | `apps/web/src/components/Sidebar.tsx`                         | `handleArchiveShortcut`                     |
| Nuage sur les chats d'une autre machine                                                      | `apps/web/src/components/sidebar/SidebarThreadRow.tsx`        | `remoteIcon`                                |
| Projets vides masqués                                                                        | `apps/web/src/components/Sidebar.tsx`                         | `useHideEmptyProjects()`                    |
| Un seul bouton de nouveau fil quand un seul projet est affiché                               | `apps/web/src/components/Sidebar.tsx`                         | `singleScopedProject ? undefined`           |
| « Partir de zéro » au lieu de « Aucun projet »                                               | `apps/web/src/i18n/translations/fr.json`                      | `"6a34c0d17c259cc9": "Partir de zéro"`      |
| Limites affichées en pourcentage utilisé                                                     | `j3/settings/client-settings.json`                            | `"usageLimitsShowUsed": true`               |
| Claude en premier dans le sélecteur de modèle                                                | `apps/web/src/components/chat/ModelPickerContent.tsx`         | `claudeFirst(`                              |
| Fournisseurs non installés masqués du sélecteur                                              | `apps/web/src/providerInstances.ts`                           | `(entry.installed`                          |
| Bouton Ultracode masqué quand il est éteint                                                  | `apps/web/src/components/chat/ComposerModelEffort.tsx`        | `il faut pouvoir l'éteindre`                |
| Panneau d'environnement collé à droite, en pleine hauteur                                    | `apps/web/src/components/chat/threadDetailsCardLayout.ts`     | `DOCKED_MIN_CHAT_WIDTH`                     |
| Bordure du panneau jusqu'en haut de la fenêtre                                               | `apps/web/src/components/chat/ThreadDetailsCard.tsx`          | `--details-top`                             |
| Panneau absent de la page de démarrage, ouvert avec la conversation                          | `apps/web/src/components/ChatView.tsx`                        | `isDraftHeroState ? null : activeThreadRef` |
| Panneau sans poignées de déplacement                                                         | `apps/web/src/components/chat/ThreadDetailsBlocks.tsx`        | `BLOCKS_REORDERABLE: boolean = false`       |
| Séparateurs du panneau en retrait                                                            | `apps/web/src/components/chat/threadDetailsPanelStyles.ts`    | `THREAD_DETAILS_PANEL_DIVIDER_CLASS`        |
| Pas de « + » quand le panneau de droite est vide                                             | `apps/web/src/components/RightPanelTabs.tsx`                  | `const launcherShown =`                     |
| Croix des onglets du panneau à droite                                                        | `apps/web/src/components/RightPanelTabs.tsx`                  | `data-tab-close`                            |
| Onglets du panneau qui rétrécissent avec lui                                                 | `apps/web/src/components/RightPanelTabs.tsx`                  | `keepActiveTabVisible`                      |
| Menu des projets : « Partir de zéro » en haut                                                | `apps/web/src/components/sidebar/SidebarProjectScopeMenu.tsx` | `START_SCRATCH_SCOPE_ITEM_VALUE`            |
| Crayon pour « Partir de zéro »                                                               | `apps/web/src/components/ProjectFavicon.tsx`                  | `<SquarePenIcon`                            |
| Pas de voile sur un menu qui ne défile pas                                                   | `apps/web/src/components/VirtualizedComboboxList.tsx`         | `canScroll &&`                              |
| Pas de barre bleue sous la recherche des menus                                               | `apps/web/src/components/ui/combobox.tsx`                     | `border-b border-border/70 pb-1.5">`        |
| Charge de la machine repliable                                                               | `apps/web/src/components/chat/ThreadDetailsMachineLoad.tsx`   | `machine-load-open`                         |
| Logos d'éditeurs à la taille des autres icônes                                               | `apps/web/src/components/chat/OpenInPicker.tsx`               | `scale-85`                                  |
| Animation de réflexion fluide                                                                | `apps/web/src/index.css`                                      | `live-activity-focus 2.2s linear`           |
| Images : agrandissement fluide depuis la vignette                                            | `apps/web/src/components/chat/ExpandedImageDialog.tsx`        | `createImageFlight(`                        |
| Images : voile gris et croix au survol dans la saisie                                        | `apps/web/src/components/chat/ComposerAttachmentStrip.tsx`    | `AttachmentHoverShade`                      |
| Icônes Phosphor                                                                              | `apps/web/vite.config.ts`                                     | `t3-interface-icons`                        |
| Images lues affichées dans la conversation                                                   | `apps/web/src/components/chat/MessagesTimeline.logic.ts`      | `const hiddenWork =`                        |
| Nom J3 Code dans la barre latérale                                                           | `apps/web/src/components/sidebar/SidebarChrome.tsx`           | `{"J3"}`                                    |
| Notification de mise à jour de T3, en toast                                                  | `apps/web/src/routes/__root.tsx`                              | `<MajToast />`                              |
| « Plus tard » à la place de la croix sur ce toast                                            | `apps/web/src/components/ui/toast.tsx`                        | `hideCloseButton`                           |
| Pas d'écran de connexion T3 Connect au premier lancement                                     | `apps/web/src/routes/welcome.tsx`                             | `<DesktopSignInStep enabled={false}>`       |
| Pas de demande d'étoile GitHub                                                               | `apps/web/src/components/chat/useComposerSend.ts`             | `J3: no GitHub star prompt`                 |
| Icônes J3 au démarrage et dans les favoris                                                   | `apps/web/index.html`                                         | `src="/apple-touch-icon.png"`               |
| Contexte affiché sur 400 000, là où Claude compacte                                          | `apps/web/src/components/chat/ThreadDetailsUsage.tsx`         | `effectiveContextWindow(`                   |
| Fenêtre en verre dépoli, pour le thème J3 verre                                              | `j3/patch-desktop.mjs`                                        | `vibrancy: "under-window"`                  |
| Première ouverture presque en plein écran, avec une marge                                    | `j3/patch-desktop.mjs`                                        | `tailleOuvertureJ3`                         |
| Nom du projet en haut du chat : menu pour changer de projet, partir de zéro ou en ajouter un | `apps/web/src/components/chat/ChatHeader.tsx`                 | `<HeaderProjectPicker`                      |
| « Partir de zéro » dans le menu des projets, plus de lien au milieu de l'écran               | `apps/web/src/components/chat/DraftHeroHeadline.tsx`          | `START_SCRATCH_VALUE`                       |
| Mises à jour : logo des fournisseurs, colonne T3 Code seulement si elle sert                 | `apps/web/src/components/sidebar/UpdateEverythingDialog.tsx`  | `const showsApp =`                          |
| Mises à jour : titre qui nomme l'outil, colonne Version (actuelle → nouvelle)                | `apps/web/src/components/sidebar/UpdateEverythingDialog.tsx`  | `titreMiseAJour(updateNames)`               |
| Pas de menu sur « $ » dans la saisie : « / » ouvre déjà les skills                           | `apps/web/src/composer-logic.ts`                              | `function detectMenuTrigger`                |
| Terminal : couleurs de Brume                                                                 | `apps/web/src/components/ThreadTerminalDrawer.tsx`            | `// J3 : les couleurs de Brume.`            |
| Limites : une barre pleine largeur par ligne, sans Fable                                     | `apps/web/src/components/chat/ThreadDetailsUsage.tsx`         | `la limite propre à Fable`                  |
| Texte de la saisie sans « $ »                                                                | `apps/web/src/i18n/translations/fr.json`                      | `@ fichiers, / commandes et skills`         |
| Thème verre : menu « / » opaque, ligne choisie sans bleu                                     | `j3/themes/j3-verre.json`                                     | `[data-composer-command-drawer]::before`    |
| Terminal comme dans Brume, chargé par le `.zshrc`                                            | `j3/terminal.zsh`                                             | `TERM_PROGRAM`                              |
