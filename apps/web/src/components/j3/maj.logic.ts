import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

/** Ce que mise-a-jour.sh et maj.cjs écrivent dans maj.json : `m` retrouve la traduction par le texte. */
export const MESSAGES_MAJ = [
  msg("starting"),
  msg("fetching T3 Code"),
  msg("fetching J3 Code"),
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
  msg("could not fetch J3 Code"),
  msg("the T3 Code version of this update is not valid"),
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

/** D'où vient une mise à jour : T3 Code, ou le dépôt qui publie J3 Code. */
export type SourceMaj = "t3" | "j3";

export type EtatMaj = {
  installee: string;
  derniere: string | null;
  /** Dernier commit publié de J3 Code, s'il n'est pas déjà dans le dépôt. */
  nouveautes?: string | null;
  source?: SourceMaj;
  etat: "repos" | "en-cours" | "pret" | "echec";
  version?: string;
  message?: string;
};

export type VueMaj = {
  cle: string;
  genre: "disponible" | "en-cours" | "pret" | "echec";
  titre: string;
  texte: string;
  action?: { libelle: string; commande: "appliquer" | "installer"; source?: SourceMaj };
};

export function plusRecente(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    const ecart = (x?.[i] ?? 0) - (y?.[i] ?? 0);
    if (ecart !== 0) return ecart > 0;
  }
  return false;
}

/** Les notifications possibles, la plus utile d'abord. */
function vuesMaj(e: EtatMaj, m: MessageResolver): VueMaj[] {
  const { installee: installed, version, derniere: latest } = e;
  const deJ3 = e.source === "j3";
  // Un état laissé par une version déjà installée ne concerne plus personne. maj.cjs trie ceux de J3.
  const utile = version !== undefined && (deJ3 || plusRecente(version, installed));
  if (utile && e.etat === "en-cours") {
    const step = m(e.message ?? msg("starting"));
    return [
      {
        cle: `en-cours:${version}`,
        genre: "en-cours",
        titre: deJ3 ? m(msg("Updating J3 Code")) : m(msg`Updating to T3 Code ${{ version }}`),
        texte: deJ3
          ? m(msg`Current step: ${{ step }}.`)
          : m(msg`Applying it to J3 Code: ${{ step }}.`),
      },
    ];
  }
  if (utile && e.etat === "pret") {
    return [
      {
        cle: `pret:${version}`,
        genre: "pret",
        titre: deJ3
          ? m(msg("The J3 Code update is ready"))
          : m(msg`T3 Code ${{ version }} is ready`),
        texte: m(msg("Restart J3 Code to finish installing.")),
        action: { libelle: m(msg("Restart")), commande: "installer" },
      },
    ];
  }
  const vues: VueMaj[] = [];
  if (utile && e.etat === "echec") {
    const cause = m(e.message ?? msg("unknown error"));
    vues.push({
      cle: `echec:${version}:${e.message ?? ""}`,
      genre: "echec",
      titre: deJ3
        ? m(msg("Could not update J3 Code"))
        : m(msg`Could not update to T3 Code ${{ version }}`),
      texte: deJ3
        ? m(msg`Your app has not changed. Cause: ${{ cause }}.`)
        : m(msg`J3 Code stays on version ${{ installed }}. Cause: ${{ cause }}.`),
      action: {
        libelle: m(msg("Retry")),
        commande: "appliquer",
        source: deJ3 ? "j3" : "t3",
      },
    });
  }
  // J3 Code d'abord : il contient souvent déjà la nouvelle version de T3 Code, conflits réglés.
  if (e.nouveautes && e.nouveautes !== (deJ3 && e.etat === "echec" ? version : undefined)) {
    vues.push({
      cle: `nouveautes:${e.nouveautes}`,
      genre: "disponible",
      titre: m(msg("New J3 Code update")),
      texte: m(msg("The latest J3 Code changes can be applied to your app.")),
      action: { libelle: m(msg("Apply")), commande: "appliquer", source: "j3" },
    });
  }
  if (latest && plusRecente(latest, installed) && !(utile && !deJ3 && version === latest)) {
    vues.push({
      cle: `disponible:${latest}`,
      genre: "disponible",
      titre: m(msg("New T3 Code version")),
      texte: m(msg`Version ${{ latest }} can be applied to J3 Code.`),
      action: { libelle: m(msg("Apply")), commande: "appliquer", source: "t3" },
    });
  }
  return vues;
}

/** La notification à montrer. Une notification fermée laisse sa place à la suivante. */
export function vueMaj(
  e: EtatMaj | null,
  m: MessageResolver,
  fermee: (cle: string) => boolean = () => false,
): VueMaj | null {
  return (e ? vuesMaj(e, m) : []).find(({ cle }) => !fermee(cle)) ?? null;
}
