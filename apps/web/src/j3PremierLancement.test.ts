import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import { describe, expect, it } from "vite-plus/test";

import { avecAllure } from "./j3PremierLancement";
import { getThemeDefinition, MAT_THEME } from "./themePalette";

describe("avecAllure", () => {
  it("applies the J3 look to untouched settings", () => {
    const resultat = avecAllure(DEFAULT_CLIENT_SETTINGS);
    expect(resultat.boringSidebarEnabled).toBe(true);
    expect(resultat.panelAnimationDurationMs).toBe(0);
    expect(resultat.threadDetailsItems.branch).toBe(false);
  });

  it("keeps the settings the user already changed", () => {
    const threadDetailsItems = { branch: true };
    const resultat = avecAllure({
      ...DEFAULT_CLIENT_SETTINGS,
      panelAnimationDurationMs: 300,
      threadDetailsItems,
    });
    expect(resultat.panelAnimationDurationMs).toBe(300);
    expect(resultat.threadDetailsItems).toEqual(threadDetailsItems);
  });
});

describe("MAT_THEME", () => {
  it("is built in, opaque and free of machine placeholders", () => {
    expect(getThemeDefinition("j3-mat")).toBe(MAT_THEME);
    expect(MAT_THEME.label).toBe("Mat");
    expect(MAT_THEME.css).not.toContain("__LOCAL_ENVIRONMENT_ID__");
    expect(MAT_THEME.css).toContain("html, body { background: #252525 !important; }");
  });
});
