import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import type { VcsRef } from "@t3tools/contracts/git";

import { resolveBranchSelectionTarget } from "../BranchToolbar.logic";

const AJOUT = /\bgit\b[^\n;&|]*?\sworktree\s+add\s+([^\n;&|]+)/g;
const MOT = /"([^"]*)"|'([^']*)'|(\S+)/g;

interface AjoutWorktree {
  readonly branche: string | null;
  readonly chemin: string | null;
}

/** Les `git worktree add` réussis du fil, en texte : la valeur reste égale tant qu'il n'y en a pas d'autre. */
export function selectAjoutsWorktree(structure: ThreadStructure | null): string {
  const ajouts: string[] = [];
  for (const item of structure?.turnItems ?? []) {
    if (item.type !== "command_execution" || item.status !== "completed") continue;
    if (!item.input.includes("worktree")) continue;
    for (const [, suite] of item.input.replaceAll("\\\n", " ").matchAll(AJOUT)) {
      if (suite !== undefined) ajouts.push(suite.trim());
    }
  }
  return [...new Set(ajouts)].join("\n");
}

export function lireAjout(suite: string): AjoutWorktree {
  const mots = [...suite.matchAll(MOT)].map((mot) => mot[1] ?? mot[2] ?? mot[3] ?? "");
  const positions: string[] = [];
  let nouvelle: string | null = null;
  for (let index = 0; index < mots.length; index += 1) {
    const mot = mots[index]!;
    if (mot === "-b" || mot === "-B") nouvelle = mots[(index += 1)] ?? null;
    else if (mot === "--reason") index += 1;
    else if (!mot.startsWith("-") && !/^\d*[<>]/.test(mot)) positions.push(mot);
  }
  // Le début du chemin peut être une variable du shell ou relatif : seule la fin se compare.
  const chemin = (positions[0] ?? "").replace(/^(?:\$\{?\w+\}?|~|\.{1,2})(?:\/|$)/, "");
  const fin = chemin.replace(/^(?:\.{1,2}\/)+/, "").replace(/^\/|\/$/g, "");
  return {
    branche: nouvelle ?? positions[1] ?? null,
    chemin: fin === "" || fin.includes("$") ? null : fin,
  };
}

/**
 * Le worktree que l'agent a créé au terminal, si Git le connaît encore. Aucun s'il en reste
 * plusieurs : l'agent répartit alors du travail, et rien ne dit lequel est celui du fil.
 */
export function trouverWorktreeAgent(input: {
  readonly ajouts: string;
  readonly refs: ReadonlyArray<VcsRef>;
  readonly projectCwd: string;
  readonly ecarte: (chemin: string) => boolean;
}): { readonly branche: string; readonly chemin: string } | null {
  if (input.ajouts === "") return null;
  const ajouts = input.ajouts.split("\n").map(lireAjout);
  const trouves = input.refs.flatMap((ref) => {
    if (ref.isRemote) return [];
    const chemin = resolveBranchSelectionTarget({
      activeProjectCwd: input.projectCwd,
      activeWorktreePath: null,
      refName: ref,
    }).nextWorktreePath;
    if (chemin === null || input.ecarte(chemin)) return [];
    const cree = ajouts.some(
      (ajout) =>
        ajout.branche === ref.name ||
        (ajout.chemin !== null && chemin.endsWith(`/${ajout.chemin}`)),
    );
    return cree ? [{ branche: ref.name, chemin }] : [];
  });
  return trouves.length === 1 ? trouves[0]! : null;
}
