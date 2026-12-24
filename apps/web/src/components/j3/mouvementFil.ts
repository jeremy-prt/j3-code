import { deplacementVisible } from "./mouvementFil.logic";

const COURBE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DUREE_GLISSE_MS = 260;
const DUREE_ENTREE_MS = 220;
const DUREE_SORTIE_MS = 100;
/** Une ligne nouvelle peut être montée un peu après être arrivée dans les données. */
const DELAI_MONTAGE_MS = 1_000;

interface Position {
  readonly element: HTMLElement;
  /** Ce qu'on déplace : la liste enferme chaque ligne dans une boîte qui rogne ce qui en sort. */
  readonly mobile: HTMLElement;
  /** Haut dans le contenu défilant (ou dans sa ligne, pour un bloc interne), sans l'animation. */
  readonly haut: number;
  readonly hauteur: number;
  /** Depuis le bord gauche de la zone défilante : la copie qui s'efface sort de sa colonne. */
  readonly gauche: number;
  readonly largeur: number;
}

export interface EtatFil {
  readonly anime: boolean;
  readonly ids: ReadonlySet<string>;
  readonly arrivees: ReadonlyMap<string, number>;
}

function decalageEnCours(element: HTMLElement): number {
  if (element.getAnimations().length === 0) return 0;
  const { transform } = getComputedStyle(element);
  return transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
}

function glisser(element: HTMLElement, depuis: number, delay = 0) {
  for (const animation of element.getAnimations()) {
    if (animation.id === "fil-glisse") animation.cancel();
  }
  if (Math.abs(depuis) < 0.5) return;
  element.animate([{ transform: `translateY(${depuis}px)` }, { transform: "none" }], {
    id: "fil-glisse",
    duration: DUREE_GLISSE_MS,
    delay,
    easing: COURBE,
    fill: "backwards",
  });
}

function entrer(element: HTMLElement, delay: number) {
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    id: "fil-entre",
    duration: DUREE_ENTREE_MS,
    delay,
    easing: "ease-out",
    fill: "backwards",
  });
  element.animate([{ transform: "translateY(6px)" }, { transform: "none" }], {
    id: "fil-glisse",
    duration: DUREE_ENTREE_MS,
    delay,
    easing: COURBE,
    fill: "backwards",
  });
}

/**
 * Rend fluide ce que la liste déplace d'un coup : elle positionne ses lignes en absolu, donc on
 * corrige avant l'affichage, dans la microtâche qui suit chaque rendu.
 */
export function animerFil(defilant: HTMLElement, lireEtat: () => EtatFil): () => void {
  let positions = new Map<string, Position>();
  let defilement = defilant.scrollTop;
  let hauteurContenu = defilant.scrollHeight;
  let releveDiffere: ReturnType<typeof setTimeout> | undefined;

  const relever = () => {
    const suivantes = new Map<string, Position>();
    const zone = defilant.getBoundingClientRect();
    const origine = zone.top - defilant.scrollTop;
    for (const ligne of defilant.querySelectorAll<HTMLElement>("[data-timeline-row-id]")) {
      const id = ligne.dataset.timelineRowId;
      const cadre = ligne.getBoundingClientRect();
      if (id === undefined || cadre.width === 0) continue;
      const mobile = ligne.closest<HTMLElement>('[style*="contain"]') ?? ligne;
      const haut = cadre.top - decalageEnCours(mobile);
      suivantes.set(id, {
        element: ligne,
        mobile,
        haut: haut - origine,
        hauteur: cadre.height,
        gauche: cadre.left - zone.left,
        largeur: cadre.width,
      });
      for (const bloc of ligne.querySelectorAll<HTMLElement>("[data-mouvement]")) {
        const interne = bloc.getBoundingClientRect();
        suivantes.set(`${id}\0${bloc.dataset.mouvement}`, {
          element: bloc,
          mobile: bloc,
          haut: interne.top - decalageEnCours(bloc) - cadre.top,
          hauteur: interne.height,
          gauche: interne.left - zone.left,
          largeur: interne.width,
        });
      }
    }
    return suivantes;
  };

  const laisserPartir = (position: Position) => {
    const hote = defilant.parentElement;
    if (!hote) return;
    const fantome = position.element.cloneNode(true) as HTMLElement;
    for (const noeud of [fantome, ...fantome.querySelectorAll("*")]) {
      noeud.removeAttribute("id");
      noeud.removeAttribute("data-timeline-row-id");
      noeud.removeAttribute("data-message-id");
    }
    fantome.ariaHidden = "true";
    fantome.inert = true;
    const cadre = defilant.getBoundingClientRect();
    const cadreHote = hote.getBoundingClientRect();
    const saisie = document.querySelector("[data-chat-composer-overlay]");
    const bas = Math.min(cadre.bottom, saisie?.getBoundingClientRect().top ?? cadre.bottom);
    const couche = document.createElement("div");
    couche.className = "pointer-events-none absolute overflow-clip";
    couche.style.cssText = `top:${cadre.top - cadreHote.top}px;left:0;width:${defilant.clientWidth}px;height:${Math.max(0, bas - cadre.top)}px`;
    fantome.style.cssText = `position:absolute;left:${position.gauche}px;width:${position.largeur}px;top:${position.haut - defilement}px;height:${position.hauteur}px`;
    couche.dataset.filFantome = "";
    couche.append(fantome);
    hote.append(couche);
    const sortie = fantome.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateY(-4px)" },
      ],
      { duration: DUREE_SORTIE_MS, easing: "ease-out", fill: "forwards" },
    );
    const retirer = () => couche.remove();
    sortie.finished.then(retirer, retirer);
  };

  const reprendre = () => {
    clearTimeout(releveDiffere);
    positions = relever();
    defilement = defilant.scrollTop;
    hauteurContenu = defilant.scrollHeight;
  };

  const suivre = () => {
    const etat = lireEtat();
    if (!etat.anime) {
      // Hors d'un tour, mesurer à chaque rendu ralentirait le défilement pour rien.
      clearTimeout(releveDiffere);
      releveDiffere = setTimeout(reprendre, 150);
      return;
    }
    clearTimeout(releveDiffere);
    const suivantes = relever();
    const defilementActuel = defilant.scrollTop;
    const hauteurActuelle = defilant.scrollHeight;
    const vue = defilant.clientHeight;
    const visible = (haut: number, hauteur: number, base: number) =>
      haut + hauteur > base && haut < base + vue;
    const maintenant = performance.now();

    let departs = 0;
    for (const [cle, position] of positions) {
      if (cle.includes("\0") || suivantes.has(cle) || etat.ids.has(cle)) continue;
      if (!visible(position.haut, position.hauteur, defilement)) continue;
      laisserPartir(position);
      departs += 1;
    }

    // Les entrées attendent que les lignes qu'elles poussent leur aient fait de la place.
    const entrees: HTMLElement[] = [];
    let pousse = false;
    for (const [cle, position] of suivantes) {
      const avant = positions.get(cle);
      const separateur = cle.indexOf("\0");
      if (separateur !== -1) {
        if (!positions.has(cle.slice(0, separateur))) continue;
        if (avant?.element !== position.element) entrees.push(position.mobile);
        else if (Math.abs(position.haut - avant.haut) >= 0.5) {
          pousse ||= position.haut > avant.haut;
          glisser(position.mobile, avant.haut - position.haut + decalageEnCours(avant.mobile));
        }
        continue;
      }
      if (!avant) {
        const arrivee = etat.arrivees.get(cle);
        if (arrivee !== undefined && maintenant - arrivee < DELAI_MONTAGE_MS) {
          entrees.push(position.mobile);
        }
        continue;
      }
      const deplacement = deplacementVisible({
        contenu: position.haut - avant.haut,
        defilement: defilementActuel - defilement,
        contenuRetreci: hauteurActuelle < hauteurContenu - 0.5,
      });
      if (Math.abs(deplacement) < 0.5 || Math.abs(deplacement) > vue) continue;
      if (
        !visible(avant.haut, avant.hauteur, defilement) &&
        !visible(position.haut, position.hauteur, defilementActuel)
      ) {
        continue;
      }
      pousse ||= deplacement > 0;
      // Une ligne qui remonte laisse d'abord s'effacer celles qu'elle va recouvrir.
      const delai = deplacement < 0 && departs > 0 ? 80 : 0;
      glisser(position.mobile, decalageEnCours(avant.mobile) - deplacement, delai);
    }
    const attente = pousse ? 90 : departs > 0 ? 60 : 0;
    for (const element of entrees) entrer(element, attente);
    positions = suivantes;
    defilement = defilementActuel;
    hauteurContenu = hauteurActuelle;
  };

  const surDefilement = () => {
    defilement = defilant.scrollTop;
  };
  const observateur = new MutationObserver(suivre);
  observateur.observe(defilant, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["style", "data-timeline-row-id"],
  });
  defilant.addEventListener("scroll", surDefilement, { passive: true });
  suivre();
  return () => {
    clearTimeout(releveDiffere);
    observateur.disconnect();
    defilant.removeEventListener("scroll", surDefilement);
  };
}
