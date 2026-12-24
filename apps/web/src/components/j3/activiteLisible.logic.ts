export const DUREE_MIN_MS = 1_000;

interface Ligne<A> {
  readonly cle: string;
  readonly contenu: A;
}

export interface ActiviteAffichee<A> extends Ligne<A> {
  /** Un changement de portée (autre fil, autre groupe d'outils) s'affiche sans attendre. */
  readonly portee: string;
  readonly jusqua: number;
  readonly precedente: Ligne<A> | null;
}

/** Garde chaque activité à l'écran au moins une seconde, puis passe à la plus récente. */
export function suivreActivite<A>(
  affichee: ActiviteAffichee<A> | null,
  recue: Ligne<A> & { readonly portee: string; readonly delaiPasse: boolean },
  maintenant: () => number,
): ActiviteAffichee<A> {
  const { cle, contenu, portee, delaiPasse } = recue;
  if (affichee?.portee !== portee) {
    return { portee, cle, contenu, jusqua: maintenant() + DUREE_MIN_MS, precedente: null };
  }
  if (affichee.cle === cle) {
    const precedente = delaiPasse ? null : affichee.precedente;
    return affichee.contenu === contenu && affichee.precedente === precedente
      ? affichee
      : { ...affichee, contenu, precedente };
  }
  if (!delaiPasse) return affichee;
  return {
    portee,
    cle,
    contenu,
    jusqua: maintenant() + DUREE_MIN_MS,
    precedente: { cle: affichee.cle, contenu: affichee.contenu },
  };
}
