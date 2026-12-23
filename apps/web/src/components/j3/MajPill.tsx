/* oxlint-disable t3code/no-untranslated-copy -- J3 Code n'existe qu'en français */
import { CircleCheckIcon, DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { vueMaj, type EtatMaj } from "./maj.logic";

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

const ICONES = {
  disponible: <DownloadIcon className="mt-0.5 size-3.5 shrink-0" />,
  "en-cours": <Spinner size="sm" className="mt-0.5 shrink-0" />,
  pret: <CircleCheckIcon className="mt-0.5 size-3.5 shrink-0" />,
  echec: <TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />,
} as const;

export function MajPill() {
  const [etat, setEtat] = useState<EtatMaj | null>(null);
  const [masquee, setMasquee] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const vue = vueMaj(etat, masquee);
  const enCours = etat?.etat === "en-cours";

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- suit maj.json, écrit par un script hors de React
  useEffect(() => {
    const lire = () => void window.j3Maj?.lire().then(setEtat, () => undefined);
    lire();
    const minuteur = window.setInterval(lire, enCours ? SUIVI_MS : VEILLE_MS);
    return () => window.clearInterval(minuteur);
  }, [enCours]);

  if (!vue) return null;

  const agir = () => {
    const pont = window.j3Maj;
    if (!pont || !vue.action) return;
    setEnvoi(true);
    pont[vue.action.commande]()
      .then(setEtat, () => undefined)
      .finally(() => setEnvoi(false));
  };

  return (
    <div
      role="status"
      data-j3-maj={vue.genre}
      className="mx-(--sidebar-row-content-inset) flex shrink-0 flex-col gap-2 rounded-lg bg-sidebar-control-surface px-2 py-2 text-2xs leading-4 font-medium text-sidebar-foreground"
    >
      <div className="flex min-w-0 items-start gap-2">
        {ICONES[vue.genre]}
        <span className="min-w-0 wrap-break-word">{vue.texte}</span>
      </div>
      {vue.action ? (
        <div className="flex justify-end gap-1">
          <Button size="xs" variant="ghost" onClick={() => setMasquee(vue.cle)}>
            {"Plus tard"}
          </Button>
          <Button size="xs" disabled={envoi} onClick={agir}>
            {vue.action.libelle}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
