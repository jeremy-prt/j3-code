import { describe, expect, it } from "vite-plus/test";

import { archiverTout, messageEchec, questionArchivage } from "./archiverClos.logic";

describe("archiverTout", () => {
  it("archive chaque fil, dans l'ordre", async () => {
    const vus: string[] = [];
    const echecs = await archiverTout(["a", "b", "c"], async (fil) => {
      vus.push(fil);
      return true;
    });
    expect(vus).toEqual(["a", "b", "c"]);
    expect(echecs).toBe(0);
  });

  it("continue après un refus ou une erreur et les compte", async () => {
    const vus: string[] = [];
    const echecs = await archiverTout(["a", "b", "c"], async (fil) => {
      vus.push(fil);
      if (fil === "a") return false;
      if (fil === "b") throw new Error("coupure");
      return true;
    });
    expect(vus).toEqual(["a", "b", "c"]);
    expect(echecs).toBe(2);
  });
});

it("accorde les messages", () => {
  expect(questionArchivage(1)).toContain("le fil clos");
  expect(questionArchivage(4)).toContain("les 4 fils clos");
  expect(messageEchec(1)).toBe("1 fil n'a pas pu être archivé");
  expect(messageEchec(2)).toBe("2 fils n'ont pas pu être archivés");
});
