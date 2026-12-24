// oxlint-disable t3code/no-untranslated-copy -- J3 n'existe qu'en français
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { ArchiveIcon } from "lucide-react";
import { useState } from "react";

import { useThreadActions } from "../../hooks/useThreadActions";
import { readLocalApi } from "../../localApi";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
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
    <SharedTooltipTrigger
      side="top"
      label="Tout archiver"
      render={
        <button
          type="button"
          aria-label="Tout archiver"
          aria-busy={enCours}
          disabled={enCours}
          onClick={() => void archiver()}
          className="absolute inset-y-1 right-11 flex w-6 cursor-pointer items-center justify-center rounded-md text-sidebar-muted-foreground transition-colors hover:bg-foreground/12 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring active:bg-foreground/20 disabled:cursor-default disabled:opacity-60"
        />
      }
    >
      <ArchiveIcon aria-hidden className="size-3.5" />
    </SharedTooltipTrigger>
  );
}
