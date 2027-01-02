import { create } from "zustand";
import { persist } from "zustand/middleware";

import { type Bloc, blocsContigus, deplacerBloc, fusionnerOrdre } from "./ordreChats.logic";

/** Marge autour des chats d'un projet où le dépôt compte encore. */
const MARGE_PX = 10;

interface OrdreChats {
  /** Par projet, ses chats dans l'ordre choisi à la main. Un projet absent suit le dernier message. */
  readonly ordres: Readonly<Record<string, ReadonlyArray<string>>>;
}

const useOrdre = create<OrdreChats>()(
  persist((): OrdreChats => ({ ordres: {} }), { name: "j3:ordre-chats" }),
);

export const useOrdresChats = () => useOrdre((etat) => etat.ordres);

export const chatsRangesALaMain = (projet: string) => projet in useOrdre.getState().ordres;

export function oublierOrdreChats(projet: string) {
  const { [projet]: _ancien, ...ordres } = useOrdre.getState().ordres;
  useOrdre.setState({ ordres });
}

export interface DossierRangeable {
  readonly projet: string;
  readonly blocs: ReadonlyArray<Bloc>;
}

export interface DepotChat {
  readonly projet: string;
  /** L'ordre obtenu, ou `null` si le chat retombe à sa place. */
  readonly ordre: ReadonlyArray<string> | null;
  /** Où tracer le trait, en coordonnées de la fenêtre. */
  readonly trait: { readonly x: number; readonly y: number; readonly largeur: number };
}

/** Où le chat `cle` tomberait dans son propre projet. `null` hors de ses chats. */
export function trouverDepotChat(input: {
  readonly liste: HTMLElement;
  readonly y: number;
  readonly cle: string;
  readonly dossiers: ReadonlyArray<DossierRangeable>;
}): DepotChat | null {
  const { liste, y, cle, dossiers } = input;
  const dossier = dossiers.find(({ blocs }) => blocs.some((bloc) => bloc.includes(cle)));
  const deplace = dossier?.blocs.find((bloc) => bloc.includes(cle));
  if (!dossier || !deplace) return null;

  const cadres = new Map<string, DOMRect>();
  for (const ligne of liste.querySelectorAll<HTMLElement>("li[data-thread-item]")) {
    cadres.set(ligne.dataset.threadItem ?? "", ligne.getBoundingClientRect());
  }
  const cadreDe = (bloc: Bloc) => {
    const lignes = bloc.flatMap((membre) => cadres.get(membre) ?? []);
    if (lignes.length === 0) return null;
    return {
      haut: Math.min(...lignes.map((ligne) => ligne.top)),
      bas: Math.max(...lignes.map((ligne) => ligne.bottom)),
      x: lignes[0]!.left,
      largeur: lignes[0]!.width,
    };
  };

  const voisins = blocsContigus(dossier.blocs, deplace, (bloc) => cadreDe(bloc) !== null).map(
    (bloc) => ({ bloc, cadre: cadreDe(bloc)! }),
  );
  const premier = voisins[0];
  const dernier = voisins.at(-1);
  const propre = cadreDe(deplace);
  if (!premier || !dernier || !propre) return null;
  if (y < Math.min(premier.cadre.haut, propre.haut) - MARGE_PX) return null;
  if (y > Math.max(dernier.cadre.bas, propre.bas) + MARGE_PX) return null;

  const dessus = voisins.findLast(({ cadre }) => y >= (cadre.haut + cadre.bas) / 2);
  const suite = deplacerBloc(dossier.blocs, deplace, dessus?.bloc ?? null);
  return {
    projet: dossier.projet,
    ordre: suite?.flat() ?? null,
    trait: {
      x: premier.cadre.x,
      y: dessus ? dessus.cadre.bas : premier.cadre.haut,
      largeur: premier.cadre.largeur,
    },
  };
}

export function enregistrerDepotChat({ projet, ordre }: DepotChat) {
  if (ordre === null) return;
  const { ordres } = useOrdre.getState();
  useOrdre.setState({
    ordres: { ...ordres, [projet]: fusionnerOrdre(ordres[projet] ?? [], ordre) },
  });
}

let trait: HTMLElement | null = null;

/** Trace le trait de dépôt. Posé sur la page : les lignes coupent tout ce qui dépasse d'elles. */
export function montrerDepotChat(depot: DepotChat | null) {
  if (depot === null || depot.ordre === null) {
    trait?.remove();
    trait = null;
    return;
  }
  if (trait === null) {
    trait = document.createElement("div");
    trait.className = "j3-depot-chat";
    trait.setAttribute("aria-hidden", "true");
    document.body.append(trait);
  }
  const { x, y, largeur } = depot.trait;
  trait.style.transform = `translate(${x}px, ${y - 1}px)`;
  trait.style.width = `${largeur}px`;
}
