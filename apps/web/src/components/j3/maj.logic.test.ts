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
    expect(vueMaj(null, null)).toBeNull();
    expect(vueMaj(base, null)).toBeNull();
    expect(vueMaj({ ...base, derniere: null }, null)).toBeNull();
  });

  it("propose la nouvelle version, sauf si elle a été repoussée", () => {
    const etat = { ...base, derniere: "0.1.18" };
    expect(vueMaj(etat, null)?.action?.commande).toBe("appliquer");
    expect(vueMaj(etat, "disponible:0.1.18")).toBeNull();
  });

  it("suit la préparation, puis propose de redémarrer", () => {
    const etat = { ...base, derniere: "0.1.18", version: "0.1.18" };
    expect(vueMaj({ ...etat, etat: "en-cours" }, null)?.action).toBeUndefined();
    expect(vueMaj({ ...etat, etat: "pret" }, null)?.action?.commande).toBe("installer");
    expect(vueMaj({ ...etat, etat: "echec", message: "x" }, null)?.genre).toBe("echec");
  });

  it("oublie l'état d'une version déjà installée", () => {
    expect(vueMaj({ ...base, version: "0.1.17", etat: "echec" }, null)).toBeNull();
  });
});
