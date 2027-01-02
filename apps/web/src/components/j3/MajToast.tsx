import { msg, useMessages } from "gt-react";
import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";

import type { MessageResolver } from "~/i18n/messages";
import { toastManager } from "../ui/toast";
import { vueMaj, type EtatMaj, type SourceMaj, type VueMaj } from "./maj.logic";

declare global {
  interface Window {
    j3Maj?: {
      lire: () => Promise<EtatMaj | null>;
      appliquer: (source?: SourceMaj) => Promise<EtatMaj | null>;
      installer: (source?: SourceMaj) => Promise<EtatMaj | null>;
    };
  }
}

const VEILLE_MS = 30 * 60_000;
const SUIVI_MS = 2_000;
const TYPES = { "en-cours": "loading", pret: "success", echec: "error" } as const;

/** Suit les mises à jour de J3 Code et de T3 Code, et tient à jour un seul toast, en haut à droite. */
export function MajToast() {
  const m = useMessages();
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
  useEffect(() => afficher(vueMaj(etat, m, estFermee), setEtat, m), [etat, m]);

  return null;
}

let toast: { id: string; cle: string } | null = null;
// « Plus tard » vaut pour 24 h, ou jusqu'au prochain lancement ou changement d'état.
const RAPPEL_MS = 24 * 60 * 60_000;
const fermees = new Map<string, number>();
const estFermee = (cle: string) => Date.now() - (fermees.get(cle) ?? 0) < RAPPEL_MS;

function afficher(vue: VueMaj | null, setEtat: (etat: EtatMaj | null) => void, m: MessageResolver) {
  if (!vue) {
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
          onClick: () =>
            void window.j3Maj?.[action.commande](action.source).then(setEtat, () => undefined),
        }
      : undefined,
    data: {
      actionLayout: "stacked-end" as const,
      ...(genre === "disponible"
        ? { leadingIcon: <DownloadIcon aria-hidden className="size-4" /> }
        : {}),
      ...(action
        ? {
            hideCloseButton: true,
            secondaryActionProps: { children: m(msg("Later")), onClick: () => fermer(cle) },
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
      fermees.set(toast.cle, Date.now());
      toast = null;
    },
  });
  if (id) toast = { id, cle };
}

function fermer(cle: string) {
  fermees.set(cle, Date.now());
  if (toast) toastManager.close(toast.id);
}
