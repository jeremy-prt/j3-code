import { useState, type ReactNode } from "react";

import { useDeadlinePassed } from "../../hooks/useDeadline";
import { suivreActivite } from "./activiteLisible.logic";

/** L'outil en cours reste lisible une seconde, puis monte et laisse la place au suivant. */
export function ActiviteLisible({
  portee,
  cle,
  children,
}: {
  portee: string;
  cle: string;
  children: ReactNode;
}) {
  const [etat, setEtat] = useState(() =>
    suivreActivite<ReactNode>(
      null,
      { portee, cle, contenu: children, delaiPasse: false },
      Date.now,
    ),
  );
  const delaiPasse = useDeadlinePassed(etat.jusqua);
  const affichee = suivreActivite(etat, { portee, cle, contenu: children, delaiPasse }, Date.now);
  if (affichee !== etat) setEtat(affichee);
  const { precedente } = affichee;
  return (
    <div data-mouvement="outil" className="relative w-full min-w-0 overflow-clip">
      {precedente ? (
        <div
          key={`sort:${precedente.cle}`}
          aria-hidden
          className="activite-sort absolute inset-x-0 top-0 motion-reduce:hidden"
        >
          {precedente.contenu}
        </div>
      ) : null}
      <div key={affichee.cle} className={precedente ? "activite-entre" : undefined}>
        {affichee.contenu}
      </div>
    </div>
  );
}
