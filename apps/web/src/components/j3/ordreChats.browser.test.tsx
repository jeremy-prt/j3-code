import appCss from "../../index.css?inline";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { act, render } from "../../../test/render";
import { __setClientSettingsForTests, getClientSettings } from "../../hooks/useSettings";
import {
  readEnvironmentServerConfigLoaded,
  useProjects,
  useQuietThreadShells,
  useServerConfigEnvironmentIds,
} from "../../state/entities";
import { useConnectedEnvironmentIds } from "../../state/environments";
import { useEnvironmentScope } from "../../state/session";
import { makeThreadFixture } from "../../test-fixtures";
import type { Project } from "../../types";
import Sidebar from "../Sidebar";
import { SidebarProvider } from "../ui/sidebar";
import { chatsRangesALaMain, oublierOrdreChats, useOrdresChats } from "./ordreChats";

/* oxlint-disable t3code/no-mock-soup-in-tests -- comme Sidebar.browser.test.tsx : la barre entière, sans serveur */
vi.mock("../../state/entities", { spy: true });
vi.mock("../../state/environments", { spy: true });
vi.mock("../../state/session", { spy: true });
vi.mock("../sidebar/SidebarChrome", () => ({
  SidebarChromeHeader: () => null,
  SidebarChromeFooter: () => null,
}));

const environmentId = EnvironmentId.make("local");

function projet(id: string): Project {
  return {
    id: ProjectId.make(id),
    environmentId,
    title: id,
    workspaceRoot: `/projects/${id}`,
    repositoryIdentity: null,
    defaultModelSelection: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    scripts: [],
  };
}

const pointeur = (type: string, x: number, y: number, buttons: number) =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    isPrimary: true,
    pointerId: 1,
    button: 0,
    buttons,
    clientX: x,
    clientY: y,
  });

type Chat = { titre: string; projet?: string; groupe?: string };

/** La barre latérale par projet, avec ces chats du plus récent au plus ancien. */
async function monter(chats: ReadonlyArray<Chat>) {
  const pile = new AsyncDisposableStack();
  const style = document.createElement("style");
  style.textContent = appCss;
  document.head.append(style);
  pile.defer(() => style.remove());
  const reglages = getClientSettings();
  pile.defer(() => __setClientSettingsForTests(reglages));
  __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, boringSidebarEnabled: true });

  const fils = chats.map(({ titre, projet: id = "un", groupe }, index) => {
    const envoi = `2026-01-01T00:0${9 - index}:00.000Z`;
    return {
      ...makeThreadFixture({
        environmentId,
        id: ThreadId.make(`chat-${titre}`),
        projectId: ProjectId.make(id),
        title: titre,
        createdAt: envoi,
        updatedAt: envoi,
        latestUserMessageAt: envoi,
      }),
      ...(groupe ? { group: { id: "groupe", name: groupe } } : {}),
    };
  });
  vi.mocked(useProjects).mockReturnValue([projet("un"), projet("deux")]);
  vi.mocked(useQuietThreadShells).mockReturnValue(fils as never);
  vi.mocked(useServerConfigEnvironmentIds).mockReturnValue(new Set([environmentId]));
  vi.mocked(readEnvironmentServerConfigLoaded).mockReturnValue(true);
  vi.mocked(useConnectedEnvironmentIds).mockReturnValue([environmentId]);
  vi.mocked(useEnvironmentScope).mockReturnValue(true);
  pile.defer(() => {
    vi.mocked(useProjects).mockReset();
    vi.mocked(useQuietThreadShells).mockReset();
    vi.mocked(useServerConfigEnvironmentIds).mockReset();
    vi.mocked(readEnvironmentServerConfigLoaded).mockReset();
    vi.mocked(useConnectedEnvironmentIds).mockReset();
    vi.mocked(useEnvironmentScope).mockReset();
  });

  let ordres: ReturnType<typeof useOrdresChats> = {};
  function Espion() {
    ordres = useOrdresChats();
    return null;
  }
  const ecran = pile.use(
    await render(
      <SidebarProvider>
        <Espion />
        <Sidebar routeReveal={{ observedKey: null, pendingKey: null }} />
      </SidebarProvider>,
      { router: "/" },
    ),
  );
  pile.defer(() => Object.keys(ordres).forEach(oublierOrdreChats));

  const cle = (titre: string) =>
    scopedThreadKey(scopeThreadRef(environmentId, ThreadId.make(`chat-${titre}`)));
  const ligne = (titre: string) =>
    ecran.container.querySelector<HTMLElement>(`[data-sidebar-row="${cle(titre)}"]`)!;
  const affiches = () =>
    [...ecran.container.querySelectorAll<HTMLElement>("li[data-thread-item]")].map((li) =>
      li.dataset.threadItem!.split("chat-").at(-1),
    );
  const trait = () => document.querySelector(".j3-depot-chat");

  /** Glisse un chat sur un autre, à cette part de sa hauteur. Dit si le trait s'est montré. */
  const glisser = async (titre: string, cible: string, part: number, fin = "pointerup") => {
    // Les lignes glissent vers leur nouvelle place : on attend qu'elles y soient.
    await Promise.all(
      ecran.container
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    );
    const depart = ligne(titre).getBoundingClientRect();
    const arrivee = ligne(cible).getBoundingClientRect();
    const x = depart.x + 30;
    const y = arrivee.y + arrivee.height * part;
    await act(() => {
      ligne(titre).dispatchEvent(pointeur("pointerdown", x, depart.y + 8, 1));
      document.dispatchEvent(pointeur("pointermove", x, depart.y + 20, 1));
    });
    await act(() => {
      document.dispatchEvent(pointeur("pointermove", x, y, 1));
    });
    const vu = trait() !== null;
    await act(() => {
      if (fin === "Escape") {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      } else {
        document.dispatchEvent(pointeur(fin, x, y, 0));
      }
    });
    expect(trait()).toBeNull();
    return vu;
  };

  await expect.element(page.elementLocator(ligne(chats.at(-1)!.titre))).toBeInTheDocument();
  return {
    affiches,
    glisser,
    ordres: () => ordres,
    [Symbol.asyncDispose]: () => pile.disposeAsync(),
  };
}

it("range un chat à la main dans son projet, sans toucher aux autres projets", async () => {
  await using barre = await monter([
    { titre: "a" },
    { titre: "b" },
    { titre: "c" },
    { titre: "d", projet: "deux" },
  ]);
  const { affiches, glisser } = barre;
  expect(affiches()).toEqual(["a", "b", "c", "d"]);

  // Échap annule.
  expect(await glisser("a", "c", 0.9, "Escape")).toBe(true);
  expect(affiches()).toEqual(["a", "b", "c", "d"]);

  // Descendre, puis remonter en tête.
  expect(await glisser("a", "c", 0.9)).toBe(true);
  expect(affiches()).toEqual(["b", "c", "a", "d"]);
  expect(await glisser("c", "b", 0.1)).toBe(true);
  expect(affiches()).toEqual(["c", "b", "a", "d"]);

  // Sur un chat d'un autre projet, rien ne se range.
  expect(await glisser("c", "d", 0.9)).toBe(false);
  expect(affiches()).toEqual(["c", "b", "a", "d"]);

  // Gardé pour le prochain lancement, et réversible.
  expect(localStorage.getItem("j3:ordre-chats")).toContain("chat-c");
  const [range] = Object.keys(barre.ordres());
  expect(Object.keys(barre.ordres())).toHaveLength(1);
  expect(chatsRangesALaMain(range!)).toBe(true);
  await act(() => oublierOrdreChats(range!));
  expect(affiches()).toEqual(["a", "b", "c", "d"]);
});

it("déplace un chat avec ses sous-chats, jamais un sous-chat seul", async () => {
  using pile = new DisposableStack();
  window.subchatTree = {
    read: async () => ({
      environment: environmentId,
      edges: [
        { parent: "chat-p", child: "chat-e1" },
        { parent: "chat-p", child: "chat-e2" },
      ],
    }),
  };
  pile.defer(() => delete window.subchatTree);
  const groupe = "🎛 p";
  await using barre = await monter([
    { titre: "p", groupe },
    { titre: "e1", groupe },
    { titre: "e2", groupe },
    { titre: "b" },
    { titre: "c" },
  ]);
  const { affiches, glisser } = barre;
  await expect.poll(affiches).toEqual(["p", "e1", "e2", "b", "c"]);
  await expect
    .poll(() => document.querySelectorAll('li[data-thread-item][style*="padding"]').length)
    .toBe(3);

  // Un sous-chat reste sous son parent.
  expect(await glisser("e1", "c", 0.9)).toBe(false);
  expect(affiches()).toEqual(["p", "e1", "e2", "b", "c"]);

  // Le parent emmène ses sous-chats.
  expect(await glisser("p", "b", 0.9)).toBe(true);
  expect(affiches()).toEqual(["b", "p", "e1", "e2", "c"]);

  // Un autre chat passe autour du bloc, jamais dedans.
  expect(await glisser("c", "e1", 0.1)).toBe(true);
  expect(affiches()).toEqual(["b", "c", "p", "e1", "e2"]);
});
