// Pont entre la notification de mise à jour et mise-a-jour.sh. Suivi dans $T3CODE_HOME/maj.json.
const { app, ipcMain } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const { join } = require("node:path");

const { depot } = require("./j3-config.json");
const SCRIPT = join(depot, "j3/mise-a-jour.sh");
const ETAT = join(process.env.T3CODE_HOME, "maj.json");
const JOURNAL = join(process.env.T3CODE_HOME, "maj.log");
const DERNIERE = "https://api.github.com/repos/pingdotgg/t3code/releases/latest";
const DELAI_MS = 3 * 60 * 60_000;

let cache = { derniere: null, lueA: 0 };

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
    if (suivi.etat === "en-cours" && !vivant(suivi.pid))
      return { ...suivi, etat: "echec", message: "the update was interrupted" };
    return suivi;
  } catch {
    return { etat: "repos" };
  }
}

async function derniereVersion() {
  if (Date.now() - cache.lueA < DELAI_MS) return cache.derniere;
  try {
    const reponse = await fetch(DERNIERE, { signal: AbortSignal.timeout(10_000) });
    const tag = reponse.ok ? (await reponse.json()).tag_name : "";
    if (/^v\d+\.\d+\.\d+$/.test(tag)) cache = { derniere: tag.slice(1), lueA: Date.now() };
  } catch {
    // Hors ligne : on garde la dernière réponse connue.
  }
  return cache.derniere;
}

async function lire() {
  const derniere = await derniereVersion();
  return { ...lireEtat(), installee: app.getVersion(), derniere };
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

ipcMain.handle("j3-maj-appliquer", async (event) => {
  if (!autorise(event)) return null;
  const version = await derniereVersion();
  if (version && lireEtat().etat !== "en-cours") {
    const pid = lancer("preparer", version);
    fs.writeFileSync(
      ETAT,
      JSON.stringify({ etat: "en-cours", version, message: "starting", pid: pid ?? 0 }),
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
