import { mSource } from "gt-react";
import { describe, expect, it } from "vite-plus/test";

import { plusRecente, vueMaj, type EtatMaj } from "./maj.logic";

const base: EtatMaj = { installee: "0.1.17", derniere: "0.1.17", etat: "repos" };

describe("maj.logic", () => {
  it("compare les versions par nombre, pas par texte", () => {
    expect(plusRecente("0.1.18", "0.1.9")).toBe(true);
    expect(plusRecente("0.1.17", "0.1.17")).toBe(false);
    expect(plusRecente("0.1.9", "0.2.0")).toBe(false);
  });

  it("ne montre rien quand l'app est à jour ou que GitHub ne répond pas", () => {
    expect(vueMaj(null, mSource)).toBeNull();
    expect(vueMaj(base, mSource)).toBeNull();
    expect(vueMaj({ ...base, derniere: null }, mSource)).toBeNull();
  });

  it("propose la nouvelle version", () => {
    const etat = { ...base, derniere: "0.1.18" };
    expect(vueMaj(etat, mSource)?.action?.commande).toBe("appliquer");
  });

  it("suit la préparation, puis propose de redémarrer", () => {
    const etat = { ...base, derniere: "0.1.18", version: "0.1.18" };
    expect(vueMaj({ ...etat, etat: "en-cours" }, mSource)?.action).toBeUndefined();
    expect(vueMaj({ ...etat, etat: "pret" }, mSource)?.action?.commande).toBe("installer");
    expect(vueMaj({ ...etat, etat: "echec", message: "x" }, mSource)?.genre).toBe("echec");
  });

  it("oublie l'état d'une version déjà installée", () => {
    expect(vueMaj({ ...base, version: "0.1.17", etat: "echec" }, mSource)).toBeNull();
  });
});
