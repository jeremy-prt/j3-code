import { expect, it } from "vite-plus/test";

import { titreMiseAJour } from "./majTitre.logic";

it("nomme une ou deux mises à jour, puis reste général", () => {
  expect(titreMiseAJour(["Claude Code"])).toBe("Mettre à jour Claude Code ?");
  expect(titreMiseAJour(["T3 Code", "Claude Code"])).toBe("Mettre à jour T3 Code et Claude Code ?");
  expect(titreMiseAJour(["T3 Code", "Claude Code", "Codex"])).toBe("Installer les mises à jour ?");
});
