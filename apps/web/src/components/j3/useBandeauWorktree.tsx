// oxlint-disable t3code/no-untranslated-copy -- J3 n'existe qu'en français
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { ThreadStructureRuntime } from "@t3tools/client-runtime/state/shell";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { VcsRef } from "@t3tools/contracts/git";
import * as Schema from "effect/Schema";
import { FolderGit2Icon } from "lucide-react";
import { useEffect, useState } from "react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useStableCallback } from "../../hooks/useStableCallback";
import { readThreadShell, useThreadStructureValue } from "../../state/entities";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { vcsEnvironment } from "../../state/vcs";
import { isWorktreeChangeBlocked } from "../BranchToolbar.logic";
import type { ComposerBannerStackItem } from "../chat/ComposerBannerStack";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { stackedThreadToast, toastManager } from "../ui/toast";
import { selectAjoutsWorktree, trouverWorktreeAgent } from "./worktreeAgent.logic";

const Ignores = Schema.Array(Schema.String);
const AUCUN: typeof Ignores.Type = [];
const IGNORES_MAX = 100;

const echec = (description?: string) =>
  toastManager.add(
    stackedThreadToast({ type: "error", title: "Rattachement impossible", description }),
  );

/** Propose de rattacher le fil au worktree que son agent a créé au terminal, hors de T3. */
export function useBandeauWorktree(input: {
  readonly threadRef: ScopedThreadRef;
  /** `null` : rien à surveiller (brouillon, fil déjà dans un worktree, droits manquants). */
  readonly detailRef: ScopedThreadRef | null;
  readonly projectCwd: string | null;
  readonly runtime: ThreadStructureRuntime | null;
}): ComposerBannerStackItem | null {
  const { threadRef, detailRef, projectCwd, runtime } = input;
  const { environmentId, threadId } = threadRef;
  const ajouts = useThreadStructureValue(detailRef, selectAjoutsWorktree);
  const lireRefs = useAtomCommand(vcsEnvironment.readRefs, { reportFailure: false });
  const modifierFil = useOrchestrationCommand(threadEnvironment.updateMetadata, {
    reportFailure: false,
  });
  const [ignores, setIgnores] = useLocalStorage("j3:worktrees-ignores", AUCUN, Ignores);
  const [lecture, setLecture] = useState<{ cle: string; refs: ReadonlyArray<VcsRef> } | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);

  const cle = JSON.stringify([scopedThreadKey(threadRef), projectCwd, ajouts]);
  const tourEnCours = isWorktreeChangeBlocked({
    runtime,
    currentWorktreePath: null,
    nextWorktreePath: "",
  });

  const relire = useStableCallback(async () => {
    if (projectCwd === null) return null;
    const resultat = await lireRefs({
      environmentId,
      input: { cwd: projectCwd, refKind: "local", refresh: true, limit: 200 },
    });
    return resultat._tag === "Success" ? resultat.value.refs : null;
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- le terminal crée et supprime des worktrees sans prévenir : on relit Git à chaque fin de tour
  useEffect(() => {
    if (ajouts === "" || tourEnCours) return;
    let perime = false;
    void relire().then((refs) => {
      if (!perime && refs !== null) setLecture({ cle, refs });
    });
    return () => {
      perime = true;
    };
  }, [ajouts, cle, relire, tourEnCours]);

  if (projectCwd === null || lecture === null || lecture.cle !== cle) return null;
  const worktree = trouverWorktreeAgent({ ajouts, refs: lecture.refs, projectCwd });
  if (worktree === null) return null;
  const id = `${threadId}:${worktree.chemin}`;
  if (ignores.includes(id)) return null;
  const ignorer = () => setIgnores((liste) => [...liste, id].slice(-IGNORES_MAX));

  const rattacher = async () => {
    const refs = await relire();
    if (refs === null) return void echec("Git ne répond pas. Réessaie.");
    setLecture({ cle, refs });
    const confirme = trouverWorktreeAgent({ ajouts, refs, projectCwd });
    if (confirme?.chemin !== worktree.chemin) return void echec("Ce worktree n'existe plus.");
    if (readThreadShell(threadRef)?.worktreePath !== null) return;
    const resultat = await modifierFil({
      environmentId,
      input: { threadId, branch: confirme.branche, worktreePath: confirme.chemin },
    });
    // Un retour ultérieur au dossier principal est un choix : ne pas reproposer ce worktree.
    if (resultat._tag === "Success") ignorer();
    else if (!isAtomCommandInterrupted(resultat))
      echec(thrownErrorMessage(squashAtomCommandFailure(resultat)) ?? undefined);
  };

  return {
    id: `worktree-agent:${id}`,
    variant: "info",
    icon: <FolderGit2Icon />,
    title: (
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="shrink-0 font-normal text-muted-foreground">
          L'agent a créé un worktree
        </span>
        <SharedTooltipTrigger
          render={
            <code className="min-w-0 truncate font-medium text-foreground">{worktree.branche}</code>
          }
          label={worktree.chemin}
        />
      </span>
    ),
    actions: (
      <Button
        size="xs"
        variant="ghost"
        disabled={tourEnCours || enCours === id}
        onClick={() => {
          setEnCours(id);
          void rattacher().finally(() => setEnCours(null));
        }}
      >
        {tourEnCours ? "Rattacher à la fin du tour" : "Rattacher ce chat"}
      </Button>
    ),
    dismissLabel: "Ignorer ce worktree",
    onDismiss: ignorer,
  };
}
