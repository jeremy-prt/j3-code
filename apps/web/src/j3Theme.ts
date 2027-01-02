import { EnvironmentTheme } from "@t3tools/contracts/server";
import * as Schema from "effect/Schema";

import verre from "../../../j3/themes/j3-verre.json";

const lireTheme = Schema.decodeUnknownSync(EnvironmentTheme);
const FOND_VERRE = "html, body { background: transparent !important; }";
const MACHINE_LOCALE = '[data-thread-item^="__LOCAL_ENVIRONMENT_ID__:"]';

function remplacer(css: string, avant: string, apres: string): string {
  if (css.split(avant).length !== 2) throw new Error(`j3-verre.json: rule not found: ${avant}`);
  return css.replace(avant, apres);
}

/** Le thème verre sur un fond uni : la fenêtre officielle ne laisse pas voir le bureau. */
function themeOpaque(): EnvironmentTheme {
  // Ce gris, sous la teinte du thème, redonne la barre latérale du verre devant un bureau sombre.
  const fond = "html, body { background: #252525 !important; }";
  const css = remplacer(
    remplacer(verre.css, FOND_VERRE, fond),
    MACHINE_LOCALE,
    "[data-local-thread]",
  ).replaceAll("j3-verre", "j3-mat");
  return lireTheme({ ...verre, id: "j3-mat", name: "Mat", css });
}

export const THEME_MAT = themeOpaque();
