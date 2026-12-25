import { DEFAULT_RESOLVED_KEYBINDINGS } from "@t3tools/shared/keybindings";
import { expect, it, vi } from "vite-plus/test";
import { render } from "../../../test/render";
import { useDictationShortcut } from "../../speech/useDictationShortcut";

type Speech = Parameters<typeof useDictationShortcut>[0]["speech"];

function Sonde({ speech }: { speech: Speech }) {
  useDictationShortcut({
    keybindings: DEFAULT_RESOLVED_KEYBINDINGS,
    speech,
    disabled: false,
    terminalOpen: false,
    modelPickerOpen: false,
  });
  return null;
}

function surMac() {
  const pile = new DisposableStack();
  const horloge = pile.use(vi.spyOn(performance, "now").mockReturnValue(0));
  pile.use(vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel"));
  return {
    avancer: (ms: number) => void horloge.mockReturnValue(ms),
    [Symbol.dispose]: () => pile.dispose(),
  };
}

const touche = (type: "keydown" | "keyup", code: string) =>
  window.dispatchEvent(
    new KeyboardEvent(type, {
      code,
      key: code.startsWith("Meta") ? "Meta" : "c",
      metaKey: type === "keydown",
      cancelable: true,
    }),
  );

function dictee(phase: "idle" | "recording") {
  const stop = vi.fn(async () => {});
  const cancel = vi.fn();
  const start = vi.fn(async () => {});
  const speech: Speech = {
    available: true,
    state: { phase, error: null, errorAction: null } as Speech["state"],
    start,
    stop,
    cancel,
    bindRecording: () => ({ stop, cancel }),
  };
  return { speech, start, stop, cancel };
}

it("un appui court démarre et laisse la dictée tourner", async () => {
  using mac = surMac();
  const { speech, start, stop, cancel } = dictee("idle");
  await using _ecran = await render(<Sonde speech={speech} />);
  touche("keydown", "MetaRight");
  mac.avancer(100);
  touche("keyup", "MetaRight");
  await Promise.resolve();
  expect(start).toHaveBeenCalledOnce();
  expect(stop).not.toHaveBeenCalled();
  expect(cancel).not.toHaveBeenCalled();
});

it("un appui maintenu termine au relâchement", async () => {
  using mac = surMac();
  const { speech, stop } = dictee("idle");
  await using _ecran = await render(<Sonde speech={speech} />);
  touche("keydown", "MetaRight");
  mac.avancer(900);
  touche("keyup", "MetaRight");
  await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce());
});

it("un second appui termine, au relâchement seulement", async () => {
  using _mac = surMac();
  const { speech, start, stop } = dictee("recording");
  await using _ecran = await render(<Sonde speech={speech} />);
  touche("keydown", "MetaRight");
  expect(stop).not.toHaveBeenCalled();
  touche("keyup", "MetaRight");
  expect(stop).toHaveBeenCalledOnce();
  expect(start).not.toHaveBeenCalled();
});

it("Cmd+C annule le démarrage, et n'arrête pas une dictée en cours", async () => {
  using _mac = surMac();
  for (const phase of ["idle", "recording"] as const) {
    const { speech, stop, cancel } = dictee(phase);
    await using _ecran = await render(<Sonde speech={speech} />);
    touche("keydown", "MetaRight");
    touche("keydown", "KeyC");
    touche("keyup", "MetaRight");
    expect(cancel).toHaveBeenCalledTimes(phase === "idle" ? 1 : 0);
    expect(stop).not.toHaveBeenCalled();
  }
});

it("Commande gauche ne fait rien", async () => {
  using _mac = surMac();
  const { speech, start } = dictee("idle");
  await using _ecran = await render(<Sonde speech={speech} />);
  touche("keydown", "MetaLeft");
  touche("keyup", "MetaLeft");
  expect(start).not.toHaveBeenCalled();
});

it("Commande droite + Tab annule le démarrage", async () => {
  using mac = surMac();
  const { speech, cancel } = dictee("idle");
  await using _ecran = await render(<Sonde speech={speech} />);
  touche("keydown", "MetaRight");
  mac.avancer(100);
  window.dispatchEvent(new Event("blur"));
  expect(cancel).toHaveBeenCalledOnce();
});
