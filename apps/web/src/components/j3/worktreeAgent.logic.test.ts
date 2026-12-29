import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import type { VcsRef } from "@t3tools/contracts/git";
import { describe, expect, it } from "vite-plus/test";

import { lireAjout, selectAjoutsWorktree, trouverWorktreeAgent } from "./worktreeAgent.logic";

const RACINE = "/code/dotelec";
const ref = (name: string, worktreePath: string | null, isRemote = false): VcsRef => ({
  name,
  worktreePath,
  isRemote,
  current: worktreePath === RACINE,
  isDefault: name === "main",
});
const REFS = [
  ref("en-cours", RACINE),
  ref("main", null),
  ref("fonctionnalite/sms", `${RACINE}/.claude/worktrees/sms`),
];
const trouver = (ajouts: string, refs = REFS, ecartes: ReadonlyArray<string> = []) =>
  trouverWorktreeAgent({
    ajouts,
    refs,
    projectCwd: RACINE,
    ecarte: (chemin) => ecartes.includes(chemin),
  });
const structure = (...commandes: Array<[input: string, status: string]>) =>
  ({
    turnItems: commandes.map(([input, status]) => ({ type: "command_execution", input, status })),
  }) as unknown as ThreadStructure;

describe("selectAjoutsWorktree", () => {
  it("garde les ajouts réussis, sans la suite de la commande", () => {
    expect(
      selectAjoutsWorktree(
        structure(
          ["git worktree add -b a .wt/a origin/main && git -C .wt/a status", "completed"],
          ["git -C $M worktree add \\\n  $M/.wt/b b; ls", "completed"],
          ["git worktree add .wt/c", "failed"],
          ["git worktree list", "completed"],
        ),
      ),
    ).toBe("-b a .wt/a origin/main\n$M/.wt/b b");
    expect(selectAjoutsWorktree(null)).toBe("");
  });
});

describe("lireAjout", () => {
  it.each([
    ["--no-track -b f/sms .claude/worktrees/sms origin/main", "f/sms", ".claude/worktrees/sms"],
    ["-q $M/.claude/worktrees/sms f/sms", "f/sms", ".claude/worktrees/sms"],
    ['"../mon dossier" -b f/sms 2>&1', "f/sms", "mon dossier"],
    ["$N -b f/sms", "f/sms", null],
    ["/code/dotelec-sms", null, "code/dotelec-sms"],
  ])("%s", (suite, branche, chemin) => {
    expect(lireAjout(suite)).toEqual({ branche, chemin });
  });
});

describe("trouverWorktreeAgent", () => {
  const sms = { branche: "fonctionnalite/sms", chemin: `${RACINE}/.claude/worktrees/sms` };

  it("reconnaît le worktree par sa branche ou par la fin de son chemin", () => {
    expect(trouver("-b fonctionnalite/sms $N origin/main")).toEqual(sms);
    expect(trouver("-b ancien-nom .claude/worktrees/sms origin/main")).toEqual(sms);
  });

  it("ne propose ni un worktree supprimé, ni le dossier du projet, ni un worktree d'un autre", () => {
    expect(trouver("-b supprime .claude/worktrees/supprime")).toBeNull();
    expect(trouver("../x en-cours")).toBeNull();
    expect(trouver("")).toBeNull();
  });

  it("ignore un worktree écarté et suit le suivant", () => {
    const refs = [...REFS, ref("autre", "/code/autre")];
    expect(trouver("-b fonctionnalite/sms a", REFS, [sms.chemin])).toBeNull();
    expect(trouver("-b fonctionnalite/sms a\n-b autre ../autre", refs, [sms.chemin])).toEqual({
      branche: "autre",
      chemin: "/code/autre",
    });
  });

  it("ne choisit pas entre plusieurs worktrees encore présents", () => {
    const refs = [...REFS, ref("autre", "/code/autre")];
    expect(trouver("-b fonctionnalite/sms a\n-b autre ../autre", refs)).toBeNull();
    expect(trouver("-b fonctionnalite/sms a\n-b autre ../autre")).toEqual(sms);
  });
});
