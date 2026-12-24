import * as Schema from "effect/Schema";

import type { ComposerCommandItem } from "../chat/ComposerCommandMenu";

/** Nombre d'utilisations et date de la dernière, par nom de skill. */
export const UsageSkills = Schema.Record(
  Schema.String,
  Schema.Struct({ fois: Schema.Number, dernier: Schema.Number }),
);
export type UsageSkills = typeof UsageSkills.Type;

export const CLE_USAGE_SKILLS = "j3:skills-utilises";

const DEPART = Date.UTC(2026, 11, 24);
/** Ordre de départ, le temps que J3 apprenne : il s'efface dès que d'autres skills servent plus. */
export const USAGE_DE_DEPART: UsageSkills = {
  "j-ship": { fois: 5, dernier: DEPART },
  "j-resume": { fois: 4, dernier: DEPART },
  "j-subagent": { fois: 3, dernier: DEPART },
  "j-review": { fois: 2, dernier: DEPART },
  "j-commit": { fois: 1, dernier: DEPART },
};

export type SectionSlash = "skills" | "commandes";

export const ID_RETOUR = "menu:retour";
const SKILLS_EN_TETE = 5;
const COMMANDES_EN_TETE = new Set(["model", "clear", "compact", "usage"]);
const SEMAINE = 7 * 24 * 3600 * 1000;

export function noterSkill(usage: UsageSkills, nom: string, maintenant: number): UsageSkills {
  return { ...usage, [nom]: { fois: (usage[nom]?.fois ?? 0) + 1, dernier: maintenant } };
}

function score(usage: UsageSkills, nom: string, maintenant: number): number {
  const u = usage[nom];
  if (!u) return 0;
  return u.fois * Math.max(0.5 ** ((maintenant - u.dernier) / SEMAINE), 0.1);
}

function nomDe(item: ComposerCommandItem): string {
  if (item.type === "skill") return item.skill.name;
  if (item.type === "provider-slash-command") return item.command.name;
  return item.type === "slash-command" ? item.command : "";
}

function entree(section: SectionSlash | null, id: string, label: string): ComposerCommandItem {
  return { id, type: "menu-section", section, label, description: "" };
}

/**
 * Le menu « / » vide : les skills les plus utilisés et quelques commandes, le reste derrière
 * « Tous les skills » et « Toutes les commandes ». Dès qu'on tape, la recherche porte sur tout.
 */
export function rangerMenuSlash(
  items: ReadonlyArray<ComposerCommandItem>,
  usage: UsageSkills,
  section: SectionSlash | null,
  maintenant: number,
): ComposerCommandItem[] {
  // Tant que le dossier n'est pas lu, Claude annonce ses skills comme de simples commandes.
  const sansSkills = !items.some((item) => item.type === "skill");
  const estSkill = (item: ComposerCommandItem) =>
    item.type === "skill" ||
    (sansSkills &&
      item.type === "provider-slash-command" &&
      usage[item.command.name] !== undefined);
  // Un skill de plug-in porte le nom du plug-in : « anthropic-skills:docx ».
  const venuDAilleurs = (item: ComposerCommandItem) => Number(nomDe(item).includes(":"));

  const skills = items
    .filter(estSkill)
    .toSorted(
      (a, b) =>
        score(usage, nomDe(b), maintenant) - score(usage, nomDe(a), maintenant) ||
        venuDAilleurs(a) - venuDAilleurs(b) ||
        nomDe(a).localeCompare(nomDe(b)),
    );
  // « /model » existe chez J3 et chez Claude : la première entrée suffit.
  const noms = new Set<string>();
  const commandes = items.filter((item) => {
    if (estSkill(item) || noms.has(nomDe(item))) return false;
    noms.add(nomDe(item));
    return true;
  });

  if (section === "skills" && skills.length > 0) {
    return [entree(null, ID_RETOUR, "Tous les skills"), ...skills];
  }
  if (section === "commandes" && commandes.length > 0) {
    return [entree(null, ID_RETOUR, "Toutes les commandes"), ...commandes];
  }
  const commandesEnTete = commandes.filter((item) => COMMANDES_EN_TETE.has(nomDe(item)));
  return [
    ...skills.slice(0, SKILLS_EN_TETE),
    ...(skills.length > SKILLS_EN_TETE ? [entree("skills", "menu:skills", "Tous les skills")] : []),
    ...commandesEnTete,
    ...(commandes.length > commandesEnTete.length
      ? [entree("commandes", "menu:commandes", "Toutes les commandes")]
      : []),
  ];
}
