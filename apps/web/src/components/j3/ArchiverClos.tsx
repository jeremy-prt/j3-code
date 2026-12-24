// oxlint-disable t3code/no-untranslated-copy -- J3 n'existe qu'en français
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useState } from "react";

import { useThreadActions } from "../../hooks/useThreadActions";
import { readLocalApi } from "../../localApi";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { archiverTout, messageEchec, questionArchivage } from "./archiverClos.logic";

/** Range d'un coup dans les archives tous les fils de la section « Clos ». */
export function ArchiverClos({ fils }: { readonly fils: ReadonlyArray<EnvironmentThreadShell> }) {
  const { archiveThread } = useThreadActions();
  const [enCours, setEnCours] = useState(false);
  if (fils.length === 0) return null;

  const archiver = async () => {
    const accord = await readLocalApi()?.dialogs.confirm(questionArchivage(fils.length));
    if (!accord) return;
    setEnCours(true);
    const echecs = await archiverTout(fils, async (fil) => {
      const resultat = await archiveThread(scopeThreadRef(fil.environmentId, fil.id));
      return resultat._tag !== "Failure";
    }).finally(() => setEnCours(false));
    if (echecs > 0)
      toastManager.add(stackedThreadToast({ type: "error", title: messageEchec(echecs) }));
  };

  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => void archiver()}
      className="absolute inset-y-1 right-14 flex cursor-pointer items-center rounded-md px-1.5 text-xs text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 disabled:cursor-default disabled:opacity-60"
    >
      {enCours ? "Archivage…" : "Tout archiver"}
    </button>
  );
}
