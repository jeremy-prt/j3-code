import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ThreadStructureRuntime } from "@t3tools/client-runtime/state/shell";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { useStableCallback } from "../../hooks/useStableCallback";
import { readThreadShell, useThreadStructureValue } from "../../state/entities";
import { threadEnvironment } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { vcsEnvironment } from "../../state/vcs";
import { isWorktreeChangeBlocked } from "../BranchToolbar.logic";
import { selectAjoutsWorktree, trouverWorktreeAgent } from "./worktreeAgent.logic";

const REGLES_MAX = 100;

interface SuiviWorktree {
  /** Worktree où travaille l'agent, par fil, tant que le moteur ne l'a pas encore enregistré. */
  readonly affiches: Readonly<Record<string, string>>;
  /** Worktrees déjà rattachés, ou écartés en choisissant une autre branche : revenir en arrière doit tenir. */
  readonly regles: ReadonlyArray<string>;
}

const useSuivi = create<SuiviWorktree>()(
  persist((): SuiviWorktree => ({ affiches: {}, regles: [] }), {
    name: "j3:suivi-worktree",
    partialize: ({ regles }) => ({ regles }),
  }),
);

function afficher(fil: string, chemin: string | null) {
  const { affiches } = useSuivi.getState();
  if ((affiches[fil] ?? null) === chemin) return;
  const { [fil]: _ancien, ...autres } = affiches;
  useSuivi.setState({ affiches: chemin === null ? autres : { ...autres, [fil]: chemin } });
}

const cleRegle = (fil: string, chemin: string) => `${fil}|${chemin}`;

function regler(fil: string, chemin: string) {
  const { regles } = useSuivi.getState();
  useSuivi.setState({ regles: [...regles, cleRegle(fil, chemin)].slice(-REGLES_MAX) });
}

/** Une branche choisie à la main l'emporte sur le worktree suivi. */
export function arreterSuiviWorktree(threadRef: ScopedThreadRef) {
  const fil = scopedThreadKey(threadRef);
  const chemin = useSuivi.getState().affiches[fil];
  if (chemin === undefined) return;
  regler(fil, chemin);
  afficher(fil, null);
}

export function useWorktreeAffiche(threadRef: ScopedThreadRef): string | null {
  const fil = scopedThreadKey(threadRef);
  return useSuivi((etat) => etat.affiches[fil] ?? null);
}

/**
 * Suit le worktree que l'agent crée au terminal : affiché aussitôt, puis enregistré dans le fil
 * dès la fin du tour, car le moteur refuse de changer de dossier pendant qu'un agent travaille.
 */
export function useSuiviWorktree(input: {
  readonly threadRef: ScopedThreadRef;
  /** `null` : rien à suivre (brouillon, fil déjà dans un worktree, droits manquants). */
  readonly detailRef: ScopedThreadRef | null;
  readonly projectCwd: string | null;
  readonly runtime: ThreadStructureRuntime | null;
}): void {
  const { threadRef, detailRef, projectCwd, runtime } = input;
  const { environmentId, threadId } = threadRef;
  const fil = scopedThreadKey(threadRef);
  const ajouts = useThreadStructureValue(detailRef, selectAjoutsWorktree);
  const lireRefs = useAtomCommand(vcsEnvironment.readRefs, { reportFailure: false });
  const modifierFil = useOrchestrationCommand(threadEnvironment.updateMetadata, {
    reportFailure: false,
  });
  const tourEnCours = isWorktreeChangeBlocked({
    runtime,
    currentWorktreePath: null,
    nextWorktreePath: "",
  });

  const suivre = useStableCallback(async (enregistrer: boolean, perime: () => boolean) => {
    if (projectCwd === null) return;
    const lecture = await lireRefs({
      environmentId,
      input: { cwd: projectCwd, refKind: "local", refresh: true, limit: 200 },
    });
    if (perime() || lecture._tag !== "Success") return;
    const { regles } = useSuivi.getState();
    const worktree = trouverWorktreeAgent({
      ajouts,
      refs: lecture.value.refs,
      projectCwd,
      ecarte: (chemin) => regles.includes(cleRegle(fil, chemin)),
    });
    afficher(fil, worktree?.chemin ?? null);
    if (worktree === null || !enregistrer) return;
    if (readThreadShell(threadRef)?.worktreePath !== null) return;
    // Un refus (message en file déjà reparti, tâche de fond) se rejoue à la fin du tour suivant.
    const resultat = await modifierFil({
      environmentId,
      input: { threadId, branch: worktree.branche, worktreePath: worktree.chemin },
    });
    if (resultat._tag === "Success") regler(fil, worktree.chemin);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- le terminal crée et supprime des worktrees sans prévenir : on relit Git à chaque nouvelle commande et à chaque fin de tour
  useEffect(() => {
    if (ajouts === "") {
      afficher(fil, null);
      return;
    }
    let perime = false;
    void suivre(!tourEnCours, () => perime);
    return () => {
      perime = true;
    };
  }, [ajouts, fil, suivre, tourEnCours]);
}
