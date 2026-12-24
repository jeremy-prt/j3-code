import { ProviderDriverKind } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import type { ComposerCommandItem } from "../chat/ComposerCommandMenu";
import { noterSkill, rangerMenuSlash, USAGE_DE_DEPART } from "./menuSlash.logic";

const provider = ProviderDriverKind.make("claudeAgent");
const MAINTENANT = Date.UTC(2026, 11, 25);
const JOUR = 24 * 3600 * 1000;

const skill = (name: string): ComposerCommandItem => ({
  id: `skill:${name}`,
  type: "skill",
  provider,
  skill: { name, path: `/skills/${name}/SKILL.md`, enabled: true, scope: "user" },
  label: `/${name}`,
  description: "",
});
const commande = (name: string): ComposerCommandItem => ({
  id: `commande:${name}`,
  type: "provider-slash-command",
  provider,
  command: { name },
  label: `/${name}`,
  description: "",
});
const labels = (items: ReadonlyArray<ComposerCommandItem>) => items.map((item) => item.label);

const SKILLS = ["anthropic-skills:docx", "j-apex", "j-commit", "j-resume", "j-review", "j-ship"];
const ITEMS = [commande("goal"), commande("compact"), ...[...SKILLS, "j-subagent"].map(skill)];

describe("rangerMenuSlash", () => {
  it("montre les skills les plus utilisés, puis les commandes courantes", () => {
    expect(labels(rangerMenuSlash(ITEMS, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/j-ship",
      "/j-resume",
      "/j-subagent",
      "/j-review",
      "/j-commit",
      "Tous les skills",
      "/compact",
      "Toutes les commandes",
    ]);
  });

  it("range tous les skills, ceux des plug-ins en dernier", () => {
    const tous = labels(rangerMenuSlash(ITEMS, USAGE_DE_DEPART, "skills", MAINTENANT));
    expect(tous[0]).toBe("Tous les skills");
    expect(tous).toHaveLength(8);
    expect(tous.slice(-2)).toEqual(["/j-apex", "/anthropic-skills:docx"]);
  });

  it("ouvre toutes les commandes sans les skills", () => {
    expect(labels(rangerMenuSlash(ITEMS, USAGE_DE_DEPART, "commandes", MAINTENANT))).toEqual([
      "Toutes les commandes",
      "/goal",
      "/compact",
    ]);
  });

  it("reconnaît les skills annoncés comme des commandes avant la lecture du dossier", () => {
    const items = ["goal", "j-ship", "j-resume"].map(commande);
    expect(labels(rangerMenuSlash(items, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/j-ship",
      "/j-resume",
      "Toutes les commandes",
    ]);
  });

  it("fait passer un skill souvent choisi devant un ancien favori", () => {
    let usage = USAGE_DE_DEPART;
    const plusTard = MAINTENANT + 30 * JOUR;
    for (let i = 0; i < 2; i++) usage = noterSkill(usage, "j-apex", plusTard);
    expect(labels(rangerMenuSlash(ITEMS, usage, null, plusTard))[0]).toBe("/j-apex");
  });

  it("ne montre qu'une fois une commande que J3 et Claude ont tous les deux", () => {
    const items = [commande("model"), commande("model"), commande("goal")];
    expect(labels(rangerMenuSlash(items, USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/model",
      "Toutes les commandes",
    ]);
  });

  it("n'ajoute aucune entrée quand rien n'est caché", () => {
    expect(labels(rangerMenuSlash([skill("j-ship")], USAGE_DE_DEPART, null, MAINTENANT))).toEqual([
      "/j-ship",
    ]);
  });
});
