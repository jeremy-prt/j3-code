// Contrôle que chaque modif listée dans A-GARDER.md est encore dans le code.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const ici = NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
const lignes = NodeFS.readFileSync(NodePath.join(ici, "A-GARDER.md"), "utf8")
  .split("\n")
  .map((ligne) => /^\| (.+?) +\| `(.+?)` +\| `(.+?)` +\|$/.exec(ligne))
  .filter((trouve) => trouve !== null);
if (lignes.length === 0) throw new Error("A-GARDER.md: no customization listed");

const perdues = lignes.filter(([, , fichier, repere]) => {
  const chemin = NodePath.join(ici, "..", fichier);
  return !NodeFS.existsSync(chemin) || !NodeFS.readFileSync(chemin, "utf8").includes(repere);
});
for (const [, quoi, fichier, repere] of perdues)
  console.error(`MISSING: ${quoi} (${fichier}, marker ${repere})`);
console.log(`${lignes.length - perdues.length}/${lignes.length} customizations in place`);
process.exit(perdues.length ? 1 : 0);
