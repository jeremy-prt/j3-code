import { describe, expect, it } from "vite-plus/test";

import { DUREE_MIN_MS, suivreActivite } from "./activiteLisible.logic";

const recue = (cle: string, delaiPasse: boolean, portee = "groupe") => ({
  portee,
  cle,
  contenu: cle,
  delaiPasse,
});
const debut = suivreActivite(null, recue("lire", false), () => 0);

describe("suivreActivite", () => {
  it("garde l'outil affiché tant que sa seconde n'est pas passée", () => {
    expect(debut.jusqua).toBe(DUREE_MIN_MS);
    expect(suivreActivite(debut, recue("chercher", false), () => 200)).toBe(debut);
  });

  it("passe directement au plus récent, avec le précédent à faire sortir", () => {
    const suivante = suivreActivite(debut, recue("modifier", true), () => 1_000);
    expect(suivante).toMatchObject({ cle: "modifier", precedente: { cle: "lire" }, jusqua: 2_000 });
    expect(suivreActivite(suivante, recue("modifier", true), () => 2_000).precedente).toBeNull();
  });

  it("met à jour le texte du même outil sans le relancer", () => {
    const fini = { ...recue("lire", false), contenu: "lu" };
    const apres = suivreActivite(debut, fini, () => 200);
    expect(apres).toEqual({ ...debut, contenu: "lu" });
    expect(suivreActivite(apres, fini, () => 300)).toBe(apres);
  });

  it("n'attend pas quand on change de fil ou de groupe", () => {
    const autre = suivreActivite(debut, recue("chercher", false, "autre"), () => 200);
    expect(autre).toMatchObject({ cle: "chercher", precedente: null });
  });
});
