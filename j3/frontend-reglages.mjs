// Pose ou retire les réglages de J3 dans le dossier de données de l'app T3 Code officielle.
//   frontend-reglages.mjs installer <userdata> <interface>
//   frontend-reglages.mjs retirer <userdata>
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const ici = NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
const [commande, userdata, directory] = process.argv.slice(2);
if (!userdata || !(commande === "retirer" || (commande === "installer" && directory)))
  throw new Error(
    "usage: frontend-reglages.mjs installer <userdata> <interface> | retirer <userdata>",
  );

const maintenant = new Date().toISOString();
const sauvegardes = NodePath.join(
  userdata,
  "..",
  "j3-sauvegardes",
  maintenant.replace(/[:.]/g, "-"),
);
const lire = (chemin) =>
  NodeFS.existsSync(chemin) ? NodeFS.readFileSync(chemin, "utf8") : undefined;
const estObjet = (valeur) =>
  typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);

function lireReglages(nom) {
  const texte = lire(NodePath.join(userdata, nom))?.replaceAll("\0", "").trim();
  if (!texte) return {};
  let document;
  try {
    document = JSON.parse(texte);
  } catch {
    // Le message de JSON.parse cite le fichier, qui peut contenir un secret.
  }
  if (estObjet(document)) return document;
  console.error(`ERROR: ${NodePath.join(userdata, nom)} is not valid JSON, nothing was changed`);
  process.exit(1);
}

const ecritures = [];
function prevoir(nom, contenu) {
  if (lire(NodePath.join(userdata, nom)) !== contenu) ecritures.push([nom, contenu]);
}
function prevoirReglages(nom, avant, apres) {
  if (JSON.stringify(avant) !== JSON.stringify(apres))
    prevoir(nom, `${JSON.stringify(apres, null, 2)}\n`);
}

function ecrireTout() {
  for (const [nom, contenu] of ecritures) {
    const chemin = NodePath.join(userdata, nom);
    const existe = NodeFS.existsSync(chemin);
    const cible = existe ? NodeFS.realpathSync(chemin) : chemin;
    const mode = existe ? NodeFS.statSync(cible).mode & 0o777 : 0o600;
    if (existe) {
      const copie = NodePath.join(sauvegardes, nom);
      NodeFS.mkdirSync(NodePath.dirname(copie), { recursive: true, mode: 0o700 });
      NodeFS.copyFileSync(cible, copie);
    }
    NodeFS.mkdirSync(NodePath.dirname(cible), { recursive: true, mode: 0o700 });
    NodeFS.writeFileSync(`${cible}.j3`, contenu, { mode });
    NodeFS.renameSync(`${cible}.j3`, cible);
    console.log(`${nom}: ${existe ? "updated" : "created"}`);
  }
  if (NodeFS.existsSync(sauvegardes))
    console.log(`Previous files: ${NodePath.resolve(sauvegardes)}`);
}

/** Ajoute les clés absentes. Une préférence et sa date (« SetAt ») vont ensemble. */
function completer(actuels, voulus) {
  const resultat = { ...actuels };
  for (const [cle, valeur] of Object.entries(voulus)) {
    const nom = cle.replace(/SetAt$/, "");
    if (!Object.hasOwn(actuels, nom) && !Object.hasOwn(actuels, `${nom}SetAt`))
      resultat[cle] = valeur;
  }
  return resultat;
}
const modele = (nom) =>
  JSON.parse(
    NodeFS.readFileSync(NodePath.join(ici, "settings", nom), "utf8").replaceAll(
      "__NOW__",
      maintenant,
    ),
  );

const THEME = "j3-mat";

/** Le thème verre sur un fond uni : la fenêtre officielle ne laisse pas voir le bureau. */
function themeOpaque(verre) {
  const fond = "html, body { background: transparent !important; }";
  const { css, ...reste } = JSON.parse(verre.replaceAll("j3-verre", THEME));
  if (css.split(fond).length !== 2)
    throw new Error("j3-verre.json: the window background rule was not found");
  // Ce gris, sous la teinte du thème, redonne la barre latérale du verre devant un bureau sombre.
  const opaque = css.replace(fond, "html, body { background: #252525 !important; }");
  return `${JSON.stringify({ ...reste, name: "J3 Mat", css: opaque }, null, 2)}\n`;
}

const bureau = lireReglages("desktop-settings.json");

if (commande === "retirer") {
  if (!Object.hasOwn(bureau, "customFrontend")) {
    console.log("No custom interface is set, nothing to do");
    process.exit(0);
  }
  const { customFrontend, ...reste } = bureau;
  prevoirReglages("desktop-settings.json", bureau, reste);
  ecrireTout();
  console.log(
    `Removed: ${customFrontend?.directory ?? customFrontend?.server ?? "custom interface"}`,
  );
  process.exit(0);
}

const serveur = lireReglages("settings.json");
const client = lireReglages("client-settings.json");
const voulusServeur = { ...modele("settings.json"), defaultTheme: THEME };
// Le mode sombre va avec le thème J3 : il ne s'impose pas à un thème choisi avant.
if (Object.hasOwn(serveur, "defaultTheme") || Object.hasOwn(serveur, "defaultThemeSetAt")) {
  delete voulusServeur.defaultAppearance;
  delete voulusServeur.defaultAppearanceSetAt;
}
const serveurComplet = completer(serveur, voulusServeur);
prevoirReglages("settings.json", serveur, serveurComplet);

const voulus = modele("client-settings.json");
const clientActuel = estObjet(client.settings) ? client.settings : client;
const clientComplet = completer(clientActuel, voulus);
prevoirReglages(
  "client-settings.json",
  client,
  client.settings === clientActuel ? { ...client, settings: clientComplet } : clientComplet,
);

// Le thème masque l'icône du Mac local, il lui faut donc l'identifiant de cette machine.
let identifiant = lire(NodePath.join(userdata, "environment-id"))?.trim();
if (!identifiant) {
  identifiant = NodeCrypto.randomUUID();
  prevoir("environment-id", identifiant);
}
const theme = themeOpaque(
  NodeFS.readFileSync(NodePath.join(ici, "themes", "j3-verre.json"), "utf8"),
);
prevoir(
  NodePath.join("themes", `${THEME}.json`),
  theme.replaceAll("__LOCAL_ENVIRONMENT_ID__", identifiant),
);

prevoirReglages("desktop-settings.json", bureau, { ...bureau, customFrontend: { directory } });
ecrireTout();

const gardes = Object.keys(voulus).filter(
  (cle) => JSON.stringify(clientComplet[cle]) !== JSON.stringify(voulus[cle]),
);
if (gardes.length > 0) console.log(`Your own settings were kept: ${gardes.join(", ")}`);
if (serveurComplet.defaultTheme !== THEME)
  console.log("Your default theme was kept: choose J3 Mat in Settings > Appearance");
