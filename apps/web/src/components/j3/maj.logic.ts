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

export function vueMaj(e: EtatMaj | null): VueMaj | null {
  if (!e) return null;
  // Un état laissé par une version déjà installée ne concerne plus personne.
  const utile = e.version !== undefined && plusRecente(e.version, e.installee);
  if (utile && e.etat === "en-cours") {
    return {
      cle: `en-cours:${e.version}`,
      genre: "en-cours",
      titre: `Mise à jour vers ${e.version}`,
      texte: `En cours : ${e.message ?? "préparation"}. Tu peux continuer à travailler.`,
    };
  }
  if (utile && e.etat === "pret") {
    return {
      cle: `pret:${e.version}`,
      genre: "pret",
      titre: `J3 Code ${e.version} est prêt`,
      texte: "Tes modifs sont gardées. Redémarre pour l'installer.",
      action: { libelle: "Redémarrer", commande: "installer" },
    };
  }
  if (utile && e.etat === "echec") {
    return {
      cle: `echec:${e.version}:${e.message ?? ""}`,
      genre: "echec",
      titre: `Mise à jour vers ${e.version} ratée`,
      texte: `Cause : ${e.message ?? "erreur inconnue"}. Ton app n'a pas changé.`,
      action: { libelle: "Réessayer", commande: "appliquer" },
    };
  }
  if (e.derniere && plusRecente(e.derniere, e.installee)) {
    return {
      cle: `disponible:${e.derniere}`,
      genre: "disponible",
      titre: `T3 Code ${e.derniere} est sorti`,
      texte: "Appliquer la mise à jour à J3 Code ? Tes modifs sont gardées.",
      action: { libelle: "Appliquer", commande: "appliquer" },
    };
  }
  return null;
}
