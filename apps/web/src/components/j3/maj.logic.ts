import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

/** Ce que mise-a-jour.sh et maj.cjs écrivent dans maj.json : `m` retrouve la traduction par le texte. */
export const MESSAGES_MAJ = [
  msg("starting"),
  msg("fetching T3 Code"),
  msg("merging the code"),
  msg("resolving conflicts"),
  msg("installing dependencies"),
  msg("building and testing"),
  msg("fixing the build"),
  msg("building the app"),
  msg("the update was interrupted"),
  msg("unexpected stop, see ~/.j3-code/maj.log"),
  msg("the j3-code folder is not on the j3 branch"),
  msg("there are uncommitted changes in the j3-code folder"),
  msg("could not fetch T3 Code"),
  msg("Claude could not resolve every conflict"),
  msg("conflict markers are left in the code"),
  msg("could not install the dependencies"),
  msg("the new version does not build, see ~/Library/Caches/j3-code/verification.log"),
  msg("a customization to keep is missing from the list"),
  msg("could not build the app"),
  msg("J3 Code stayed open"),
  msg("the j3-code folder changed during the update"),
  msg("could not copy the app"),
];

export type EtatMaj = {
  installee: string;
  derniere: string | null;
  etat: "repos" | "en-cours" | "pret" | "echec";
  version?: string;
  message?: string;
};

export type VueMaj = {
  cle: string;
  genre: "disponible" | "en-cours" | "pret" | "echec";
  titre: string;
  texte: string;
  action?: { libelle: string; commande: "appliquer" | "installer" };
};

export function plusRecente(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    const ecart = (x?.[i] ?? 0) - (y?.[i] ?? 0);
    if (ecart !== 0) return ecart > 0;
  }
  return false;
}

export function vueMaj(e: EtatMaj | null, m: MessageResolver): VueMaj | null {
  if (!e) return null;
  const { installee: installed, version, derniere: latest } = e;
  // Un état laissé par une version déjà installée ne concerne plus personne.
  const utile = e.version !== undefined && plusRecente(e.version, e.installee);
  if (utile && e.etat === "en-cours") {
    return {
      cle: `en-cours:${e.version}`,
      genre: "en-cours",
      titre: m(msg`Updating to T3 Code ${{ version }}`),
      texte: m(msg`Applying it to J3 Code: ${{ step: m(e.message ?? msg("starting")) }}.`),
    };
  }
  if (utile && e.etat === "pret") {
    return {
      cle: `pret:${e.version}`,
      genre: "pret",
      titre: m(msg`T3 Code ${{ version }} is ready`),
      texte: m(msg("Restart J3 Code to finish installing.")),
      action: { libelle: m(msg("Restart")), commande: "installer" },
    };
  }
  if (utile && e.etat === "echec") {
    return {
      cle: `echec:${e.version}:${e.message ?? ""}`,
      genre: "echec",
      titre: m(msg`Could not update to T3 Code ${{ version }}`),
      texte: m(
        msg`J3 Code stays on version ${{ installed }}. Cause: ${{ cause: m(e.message ?? msg("unknown error")) }}.`,
      ),
      action: { libelle: m(msg("Retry")), commande: "appliquer" },
    };
  }
  if (e.derniere && plusRecente(e.derniere, e.installee)) {
    return {
      cle: `disponible:${e.derniere}`,
      genre: "disponible",
      titre: m(msg("New T3 Code version")),
      texte: m(msg`Version ${{ latest }} can be applied to J3 Code.`),
      action: { libelle: m(msg("Apply")), commande: "appliquer" },
    };
  }
  return null;
}
