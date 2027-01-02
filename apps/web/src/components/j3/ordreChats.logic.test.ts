import { describe, expect, it } from "vite-plus/test";

import {
  type Bloc,
  blocsContigus,
  deplacerBloc,
  fusionnerOrdre,
  rangerChats,
  regrouperBlocs,
} from "./ordreChats.logic";

const seuls = (...cles: string[]): Bloc[] => cles.map((cle) => [cle]);

describe("rangerChats", () => {
  const ranger = (chats: string[], ordre?: string[]) => rangerChats(chats, ordre, (chat) => chat);

  it("garde l'ordre reçu tant que rien n'a été rangé", () => {
    expect(ranger(["a", "b"])).toEqual(["a", "b"]);
  });

  it("suit l'ordre choisi et met les nouveaux chats devant", () => {
    expect(ranger(["n2", "a", "n1", "b", "c"], ["c", "a", "b"])).toEqual([
      "n2",
      "n1",
      "c",
      "a",
      "b",
    ]);
  });
});

it("regroupe un chat et ses sous-chats à la place du premier", () => {
  const famille = ["p", "e1", "e2"];
  expect(
    regrouperBlocs(["a", "e1", "b", "p"], (cle) => (famille.includes(cle) ? famille : undefined)),
  ).toEqual([["a"], ["p", "e1"], ["b"]]);
});

describe("deplacerBloc", () => {
  const blocs = seuls("a", "b", "c");
  const [a, b, c] = blocs as [Bloc, Bloc, Bloc];

  it("monte, descend et passe en tête", () => {
    expect(deplacerBloc(blocs, a, c)?.flat()).toEqual(["b", "c", "a"]);
    expect(deplacerBloc(blocs, c, a)?.flat()).toEqual(["a", "c", "b"]);
    expect(deplacerBloc(blocs, c, null)?.flat()).toEqual(["c", "a", "b"]);
  });

  it("ne rend rien quand le chat retombe à sa place", () => {
    expect(deplacerBloc(blocs, b, a)).toBeNull();
    expect(deplacerBloc(blocs, a, null)).toBeNull();
  });
});

it("ne propose pas de place à côté du chat ouvert resté sous des chats masqués", () => {
  const blocs = seuls("a", "b", "masque", "ouvert");
  const affiche = (bloc: Bloc) => bloc[0] !== "masque";
  expect(blocsContigus(blocs, blocs[0]!, affiche).flat()).toEqual(["b"]);
  expect(blocsContigus(blocs, blocs[3]!, affiche).flat()).toEqual(["a", "b"]);
});

describe("fusionnerOrdre", () => {
  it("garde la place d'un chat absent, après son voisin", () => {
    expect(fusionnerOrdre(["x", "a", "clos", "b"], ["b", "a"])).toEqual(["x", "b", "a", "clos"]);
  });

  it("reste borné sans perdre un chat affiché", () => {
    const anciens = Array.from({ length: 600 }, (_, index) => `v${index}`);
    const ordre = fusionnerOrdre(anciens, ["a", "b"]);
    expect(ordre).toHaveLength(500);
    expect(ordre).toEqual(expect.arrayContaining(["a", "b"]));
  });
});
