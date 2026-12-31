// Adapte le dossier dist-electron officiel à J3 Code.
// Chaque retouche vérifie son repère : si T3 change, la fabrication échoue au lieu de passer en silence.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const [dossier, depot] = process.argv.slice(2);
if (!dossier || !depot) throw new Error("usage: patch-desktop.mjs <dist-electron> <repository>");
const ponts = NodePath.join(NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)), "desktop");

function retoucher(fichier, ...changements) {
  const chemin = NodePath.join(dossier, fichier);
  let texte = NodeFS.readFileSync(chemin, "utf8");
  for (const [avant, apres] of changements) {
    const trouves = texte.split(avant).length - 1;
    if (trouves !== 1)
      throw new Error(
        `${fichier}: found ${trouves} matches instead of one for ${JSON.stringify(avant)}`,
      );
    texte = texte.replace(avant, () => apres);
  }
  NodeFS.writeFileSync(chemin, texte);
}

const debut = [
  "process.env.T3CODE_HOME = require('node:path').join(require('node:os').homedir(), '.j3-code');",
  "process.env.T3CODE_DISABLE_AUTO_UPDATE = 'true';",
  'require("./sous-chats.cjs");',
  'require("./maj.cjs");',
].join("\n");
retoucher("boot.cjs", ['require("./main.cjs");', `${debut}\nrequire("./main.cjs");`]);

for (const pont of ["sous-chats.cjs", "maj.cjs"])
  NodeFS.copyFileSync(NodePath.join(ponts, pont), NodePath.join(dossier, pont));
NodeFS.writeFileSync(NodePath.join(dossier, "j3-config.json"), JSON.stringify({ depot }));

const preload = NodePath.join(dossier, "preload.cjs");
NodeFS.writeFileSync(
  preload,
  NodeFS.readFileSync(NodePath.join(ponts, "preload-j3.cjs"), "utf8") +
    NodeFS.readFileSync(preload, "utf8"),
);

retoucher(
  "main.cjs",
  ['current: "t3code-v2"', 'current: "j3-code"'],
  [
    "yield* electronApp.setName(`${environment.branding.baseName} ${environment.branding.stageLabel}`);",
    'yield* electronApp.setName("J3 Code");',
  ],
  // Fenêtre en verre dépoli : seul un thème au fond transparent (j3-verre) laisse voir le bureau.
  [
    '...environment.platform === "darwin" ? { disableAutoHideCursor: true } : {},\n\t\t\tbackgroundColor: getInitialWindowBackgroundColor(shouldUseDarkColors),',
    '...environment.platform === "darwin" ? { disableAutoHideCursor: true } : {},\n\t\t\tvibrancy: "under-window",\n\t\t\tvisualEffectState: "active",\n\t\t\tbackgroundColor: "#00000000",',
  ],
  ["window.setBackgroundColor(getInitialWindowBackgroundColor(shouldUseDarkColors));", ""],
  [
    "backgroundColor: window.getBackgroundColor(),",
    'vibrancy: "under-window", visualEffectState: "active", backgroundColor: "#00000000",',
  ],
  // Sans taille enregistrée, la fenêtre prend presque tout l'écran, avec 36 px de marge sur un MacBook.
  // L'ancienne taille par défaut de T3 a pu être enregistrée sans avoir été choisie : elle ne compte pas.
  [
    "function resolveInitialMainWindowBounds(",
    `function tailleOuvertureJ3() {
	const { x, y, width, height } = electron.screen.getPrimaryDisplay().workArea;
	const petit = width < 1800;
	const l = petit ? width - 72 : Math.round(width * 0.88), h = petit ? height - 72 : Math.round(height * 0.9);
	return { x: x + Math.round((width - l) / 2), y: y + Math.round((height - h) / 2), width: l, height: h };
}
function tailleChoisie(b) {
	return b.width !== DEFAULT_MAIN_WINDOW_SIZE.width || b.height !== DEFAULT_MAIN_WINDOW_SIZE.height;
}
function resolveInitialMainWindowBounds(`,
  ],
  ["...initialBounds,", "...tailleChoisie(initialBounds) ? initialBounds : tailleOuvertureJ3(),"],
);
