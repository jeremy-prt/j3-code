import { isMacPlatform } from "@t3tools/shared/keybindings";

export const LIBELLE_COMMANDE_DROITE = "⌘ droite";

export const commandeDroiteDisponible = () => isMacPlatform(navigator.platform);

export const estCommandeDroiteSeule = (event: KeyboardEvent) =>
  commandeDroiteDisponible() &&
  event.code === "MetaRight" &&
  !event.repeat &&
  !event.shiftKey &&
  !event.ctrlKey &&
  !event.altKey;

/** Suit un appui jusqu'au relâchement : `combinee` si une autre touche ou un clic s'y ajoute. */
export function suivreCommandeDroite(
  view: Window,
  actions: { combinee?: () => void; relachee?: () => void; fenetreQuittee?: () => void },
) {
  const fin = new AbortController();
  const options = { capture: true, signal: fin.signal };
  const finir = (action?: () => void) => {
    fin.abort();
    action?.();
  };
  view.addEventListener(
    "keydown",
    (event) => {
      if (event.code !== "MetaRight") finir(actions.combinee);
    },
    options,
  );
  view.addEventListener("pointerdown", () => finir(actions.combinee), options);
  view.addEventListener(
    "keyup",
    (event) => {
      if (event.code === "MetaRight") finir(actions.relachee);
    },
    options,
  );
  view.addEventListener("blur", () => finir(actions.fenetreQuittee), options);
}
