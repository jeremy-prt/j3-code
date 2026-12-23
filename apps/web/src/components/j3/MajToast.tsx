import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { toastManager } from "../ui/toast";
import { vueMaj, type EtatMaj, type VueMaj } from "./maj.logic";

declare global {
  interface Window {
    j3Maj?: {
      lire: () => Promise<EtatMaj | null>;
      appliquer: () => Promise<EtatMaj | null>;
      installer: () => Promise<EtatMaj | null>;
    };
  }
}

const VEILLE_MS = 30 * 60_000;
const SUIVI_MS = 2_000;
const TYPES = { "en-cours": "loading", pret: "success", echec: "error" } as const;

/** Suit les mises à jour de T3 Code et tient à jour un seul toast, en haut à droite. */
export function MajToast() {
  const [etat, setEtat] = useState<EtatMaj | null>(null);
  const enCours = etat?.etat === "en-cours";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- suit maj.json, écrit par un script hors de React
  useEffect(() => {
    const lire = () => void window.j3Maj?.lire().then(setEtat, () => undefined);
    lire();
    const minuteur = window.setInterval(lire, enCours ? SUIVI_MS : VEILLE_MS);
    return () => window.clearInterval(minuteur);
  }, [enCours]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- toast impératif, tenu en phase avec l'état lu
  useEffect(() => afficher(vueMaj(etat), setEtat), [etat]);

  return null;
}

let toast: { id: string; cle: string } | null = null;
// « Plus tard » vaut jusqu'au prochain lancement, ou jusqu'à ce que l'état change.
const repoussees = new Set<string>();

function afficher(vue: VueMaj | null, setEtat: (etat: EtatMaj | null) => void) {
  if (!vue || repoussees.has(vue.cle)) {
    if (toast) toastManager.close(toast.id);
    toast = null;
    return;
  }
  const { cle, genre, titre, texte, action } = vue;
  const contenu = {
    type: genre === "disponible" ? undefined : TYPES[genre],
    title: titre,
    description: texte,
    timeout: 0,
    actionProps: action
      ? {
          children: action.libelle,
          onClick: () => void window.j3Maj?.[action.commande]().then(setEtat, () => undefined),
        }
      : undefined,
    data: {
      actionLayout: "stacked-end" as const,
      ...(genre === "disponible"
        ? { leadingIcon: <DownloadIcon aria-hidden className="size-4" /> }
        : {}),
      ...(action
        ? {
            // oxlint-disable-next-line t3code/no-untranslated-copy -- J3 Code n'existe qu'en français
            secondaryActionProps: { children: "Plus tard", onClick: () => fermer(cle) },
            secondaryActionVariant: "ghost" as const,
          }
        : {}),
    },
  };
  if (toast) {
    toast.cle = cle;
    toastManager.update(toast.id, contenu);
    return;
  }
  const id = toastManager.add({
    ...contenu,
    onClose: () => {
      if (toast?.id !== id) return;
      repoussees.add(toast.cle);
      toast = null;
    },
  });
  if (id) toast = { id, cle };
}

function fermer(cle: string) {
  repoussees.add(cle);
  if (toast) toastManager.close(toast.id);
}
