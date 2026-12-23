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

export function vueMaj(etat: EtatMaj | null, masquee: string | null): VueMaj | null {
  const vue = vueBrute(etat);
  return vue && vue.cle === masquee ? null : vue;
}

function vueBrute(e: EtatMaj | null): VueMaj | null {
  if (!e) return null;
  // Un état laissé par une version déjà installée ne concerne plus personne.
  const utile = e.version !== undefined && plusRecente(e.version, e.installee);
  if (utile && e.etat === "en-cours") {
    return {
      cle: `en-cours:${e.version}`,
      genre: "en-cours",
      texte: `Mise à jour ${e.version} : ${e.message ?? "préparation"}`,
    };
  }
  if (utile && e.etat === "pret") {
    return {
      cle: `pret:${e.version}`,
      genre: "pret",
      texte: `J3 Code ${e.version} est prêt, avec tes modifs.`,
      action: { libelle: "Redémarrer", commande: "installer" },
    };
  }
  if (utile && e.etat === "echec") {
    return {
      cle: `echec:${e.version}:${e.message ?? ""}`,
      genre: "echec",
      texte: `Mise à jour ${e.version} ratée : ${e.message ?? "erreur inconnue"}. Ton app n'a pas changé.`,
      action: { libelle: "Réessayer", commande: "appliquer" },
    };
  }
  if (e.derniere && plusRecente(e.derniere, e.installee)) {
    return {
      cle: `disponible:${e.derniere}`,
      genre: "disponible",
      texte: `T3 Code ${e.derniere} est sorti. L'appliquer à J3 Code ?`,
      action: { libelle: "Appliquer", commande: "appliquer" },
    };
  }
  return null;
}
