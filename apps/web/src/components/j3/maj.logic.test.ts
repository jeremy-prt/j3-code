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

  it("propose les nouveautés de J3 Code avant celles de T3 Code", () => {
    const etat = { ...base, derniere: "0.1.18", nouveautes: "abc" };
    const premiere = vueMaj(etat, mSource)!;
    expect(premiere.action).toMatchObject({ commande: "appliquer", source: "j3" });
    const suivante = vueMaj(etat, mSource, (cle) => cle === premiere.cle);
    expect(suivante?.action).toMatchObject({ commande: "appliquer", source: "t3" });
  });

  it("suit une mise à jour de J3 Code, dont la version est un commit", () => {
    const etat: EtatMaj = { ...base, source: "j3", version: "abc", nouveautes: "abc" };
    expect(vueMaj({ ...etat, etat: "en-cours", nouveautes: null }, mSource)?.genre).toBe(
      "en-cours",
    );
    expect(vueMaj({ ...etat, etat: "pret" }, mSource)?.action?.commande).toBe("installer");
  });

  it("garde T3 Code accessible quand une mise à jour de J3 Code échoue", () => {
    const etat: EtatMaj = {
      ...base,
      derniere: "0.1.18",
      nouveautes: "abc",
      source: "j3",
      version: "abc",
      etat: "echec",
    };
    const echec = vueMaj(etat, mSource)!;
    expect(echec).toMatchObject({ genre: "echec", action: { source: "j3" } });
    const suivante = vueMaj(etat, mSource, (cle) => cle === echec.cle);
    expect(suivante?.action?.source).toBe("t3");
  });

  it("oublie l'état d'une version déjà installée", () => {
    expect(vueMaj({ ...base, version: "0.1.17", etat: "echec" }, mSource)).toBeNull();
  });
});
