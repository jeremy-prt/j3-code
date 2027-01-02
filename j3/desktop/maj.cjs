// Pont entre la notification de mise à jour et mise-a-jour.sh. Suivi dans $T3CODE_HOME/maj.json.
const { app, ipcMain } = require("electron");
const { execFile, spawn } = require("node:child_process");
const fs = require("node:fs");
const { join } = require("node:path");

const { depot } = require("./j3-config.json");
const SCRIPT = join(depot, "j3/mise-a-jour.sh");
const ETAT = join(process.env.T3CODE_HOME, "maj.json");
const JOURNAL = join(process.env.T3CODE_HOME, "maj.log");
const DERNIERE_T3 = "https://api.github.com/repos/pingdotgg/t3code/releases/latest";
const DERNIER_J3 = "https://api.github.com/repos/jeremy-prt/j3-code/commits/j3";
const DELAI_MS = 3 * 60 * 60_000;

// Lancée du Dock, l'app n'a que le PATH du système : on y ajoute le git de Homebrew.
const PATH_GIT = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin";

const autorise = ({ senderFrame, sender }) =>
  senderFrame && senderFrame === sender.mainFrame && senderFrame.url.startsWith("t3code://app/");

const vivant = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

function lireEtat() {
  try {
    const suivi = JSON.parse(fs.readFileSync(ETAT, "utf8"));
    suivi.source = suivi.source === "j3" ? "j3" : "t3";
    if (suivi.etat === "en-cours" && !vivant(suivi.pid))
      return { ...suivi, etat: "echec", message: "the update was interrupted" };
    return suivi;
  } catch {
    return { etat: "repos" };
  }
}

/** Interroge GitHub au plus toutes les 3 heures. `extraire` rend `null` si la réponse ne convient pas. */
function surveiller(adresse, accept, extraire) {
  let connue = null;
  let lueA = 0;
  return async () => {
    if (Date.now() - lueA < DELAI_MS) return connue;
    try {
      const reponse = await fetch(adresse, {
        headers: { accept },
        signal: AbortSignal.timeout(10_000),
      });
      const valeur = reponse.ok ? extraire(await reponse.text()) : null;
      if (valeur !== null) [connue, lueA] = [valeur, Date.now()];
    } catch {
      // Hors ligne : on garde la dernière réponse connue.
    }
    return connue;
  };
}

const derniereVersion = surveiller(
  DERNIERE_T3,
  "application/vnd.github+json",
  (texte) => /^v(\d+\.\d+\.\d+)$/.exec(JSON.parse(texte).tag_name)?.[1] ?? null,
);
const dernierCommit = surveiller(
  DERNIER_J3,
  "application/vnd.github.sha",
  (texte) => /^[0-9a-f]{40}$/.exec(texte.trim())?.[0] ?? null,
);

/** Ce commit est-il déjà dans le dépôt ? Sans réponse de git, on répond oui, pour ne rien proposer à tort. */
function dejaPris(commit) {
  return new Promise((rendre) => {
    execFile(
      "git",
      ["-C", depot, "merge-base", "--is-ancestor", commit, "j3"],
      // Un commit inconnu ici est forcément nouveau : inutile d'aller le chercher.
      { env: { HOME: process.env.HOME, PATH: PATH_GIT, GIT_NO_LAZY_FETCH: "1" }, timeout: 20_000 },
      (erreur) => rendre(!erreur || typeof erreur.code !== "number"),
    );
  });
}

async function lire() {
  const installee = app.getVersion();
  let etat = lireEtat();
  const [derniere, commit] = await Promise.all([derniereVersion(), dernierCommit()]);
  // Pendant une préparation, lue toutes les 2 secondes, rien d'autre ne se propose.
  if (etat.etat === "en-cours") return { ...etat, installee, derniere, nouveautes: null };
  if (etat.source === "j3" && etat.version && (await dejaPris(etat.version)))
    etat = { etat: "repos" };
  const nouveautes = commit !== null && !(await dejaPris(commit)) ? commit : null;
  return { ...etat, installee, derniere, nouveautes };
}

function lancer(...args) {
  const journal = fs.openSync(JOURNAL, "a");
  // Détaché : la préparation continue si on quitte l'app, et l'installation attend sa fermeture.
  const enfant = spawn("/bin/bash", [SCRIPT, ...args], {
    detached: true,
    stdio: ["ignore", journal, journal],
    cwd: depot,
    env: {
      HOME: process.env.HOME,
      USER: process.env.USER,
      LANG: "en_US.UTF-8",
      PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
      ...(process.env.SSH_AUTH_SOCK ? { SSH_AUTH_SOCK: process.env.SSH_AUTH_SOCK } : {}),
    },
  });
  enfant.on("error", () => {});
  enfant.unref();
  return enfant.pid;
}

ipcMain.handle("j3-maj-lire", (event) => (autorise(event) ? lire() : null));

ipcMain.handle("j3-maj-appliquer", async (event, demande) => {
  if (!autorise(event)) return null;
  const source = demande === "j3" ? "j3" : "t3";
  const version = await (source === "j3" ? dernierCommit() : derniereVersion());
  if (version && lireEtat().etat !== "en-cours") {
    const pid = lancer(source === "j3" ? "preparer-j3" : "preparer", version);
    fs.writeFileSync(
      ETAT,
      JSON.stringify({ etat: "en-cours", version, source, message: "starting", pid: pid ?? 0 }),
    );
  }
  return lire();
});

ipcMain.handle("j3-maj-installer", async (event) => {
  if (!autorise(event)) return null;
  if (lireEtat().etat === "pret") {
    lancer("installer");
    app.quit();
  }
  return lire();
});
