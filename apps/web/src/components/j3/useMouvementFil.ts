import { useLayoutEffect, useRef } from "react";

import { useMediaQuery } from "../../hooks/useMediaQuery";
import { animerFil, type EtatFil } from "./mouvementFil";
import { lignesArrivees } from "./mouvementFil.logic";

/** La fin d'un tour replie ses lignes juste après que le travail s'arrête. */
const TRAINE_MS = 1_200;
const ENVOI_RECENT_MS = 5_000;

export function useMouvementFil(fil: {
  readonly defilant: HTMLElement | null;
  readonly identite: string;
  readonly lignes: ReadonlyArray<{ readonly id: string }>;
  readonly enCours: boolean;
  readonly suspendu: boolean;
  /** Date du premier message quand la conversation ne contient que lui. */
  readonly premierEnvoiLe: string | null;
}) {
  const { defilant, identite, lignes, enCours, suspendu, premierEnvoiLe } = fil;
  const reduit = useMediaQuery("(prefers-reduced-motion: reduce)");
  const suivi = useRef({
    identite: null as string | null,
    ids: new Set<string>() as ReadonlySet<string>,
    arrivees: new Map<string, number>(),
    animeJusqua: 0,
    enCours: false,
    suspendu: false,
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- records which rows just arrived, before the DOM observer of the same commit runs
  useLayoutEffect(() => {
    const etat = suivi.current;
    const maintenant = performance.now();
    const ids = lignes.map((ligne) => ligne.id);
    if (etat.identite !== identite) {
      etat.identite = identite;
      etat.ids = new Set();
      etat.arrivees.clear();
      etat.animeJusqua = 0;
    }
    const premierEnvoi =
      premierEnvoiLe !== null && Date.now() - Date.parse(premierEnvoiLe) < ENVOI_RECENT_MS;
    const arrivees = lignesArrivees(etat.ids, ids, premierEnvoi);
    for (const id of arrivees) etat.arrivees.set(id, maintenant);
    if (enCours || etat.enCours || arrivees.length > 0) etat.animeJusqua = maintenant + TRAINE_MS;
    etat.ids = new Set(ids);
    etat.enCours = enCours;
    etat.suspendu = suspendu;
  }, [enCours, identite, lignes, premierEnvoiLe, suspendu]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes the list's DOM to animate rows it moves
  useLayoutEffect(() => {
    if (!defilant || reduit) return;
    const lire = (): EtatFil => {
      const etat = suivi.current;
      return {
        anime: !etat.suspendu && (etat.enCours || performance.now() < etat.animeJusqua),
        ids: etat.ids,
        arrivees: etat.arrivees,
      };
    };
    return animerFil(defilant, lire);
  }, [defilant, reduit]);
}
