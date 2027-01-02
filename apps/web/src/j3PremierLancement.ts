import { type ClientSettings, DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import * as Equal from "effect/Equal";

import { persistClientSettingsUpdate } from "./hooks/useSettings";
import { readThemePreference, setTheme } from "./hooks/useTheme";
import { getThemeDefinition, MAT_THEME } from "./themePalette";

const CLE = "j3:premier-lancement";

/** Ce qui fait l'allure de J3. Les préférences sans rapport avec l'allure restent à l'utilisateur. */
const ALLURE = {
  boringSidebarEnabled: true,
  panelAnimationDurationMs: 0,
  usageLimitsShowUsed: true,
  threadDetailsItems: {
    machineLoad: true,
    context: true,
    usage: true,
    tasks: true,
    repositories: true,
    branch: false,
    workspace: false,
  },
} satisfies Partial<ClientSettings>;

/** Ne touche qu'aux réglages encore à leur valeur d'origine. */
export function avecAllure(actuels: ClientSettings): ClientSettings {
  const voulus = Object.entries(ALLURE).filter(([cle]) =>
    Equal.equals(
      actuels[cle as keyof ClientSettings],
      DEFAULT_CLIENT_SETTINGS[cle as keyof ClientSettings],
    ),
  );
  return { ...actuels, ...Object.fromEntries(voulus) };
}

/** Une seule fois par appareil : les choix faits ensuite dans les réglages restent. */
export async function appliquerAllureJ3(): Promise<void> {
  try {
    if (window.localStorage.getItem(CLE) !== null) return;
    await persistClientSettingsUpdate(avecAllure);
    if (getThemeDefinition(readThemePreference()) === null && !setTheme(MAT_THEME.id)) return;
    window.localStorage.setItem(CLE, new Date().toISOString());
  } catch (cause) {
    console.error("J3 look could not be applied, it will be retried at the next launch", cause);
  }
}
