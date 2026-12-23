const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const OPEN_MS = 340;
const CLOSE_MS = 240;

/** La vignette cliquée, d'où l'image s'agrandit et où elle retourne. */
export function thumbnailAt(target: EventTarget | null | undefined): HTMLImageElement | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const host = target instanceof Element ? target.closest('img, button, [role="button"]') : null;
  return host instanceof HTMLImageElement ? host : (host?.querySelector("img") ?? null);
}

export function flightKeyframe(
  image: { x: number; y: number; width: number; height: number },
  thumbnail: { x: number; y: number; width: number; height: number },
  radius: number,
) {
  const scale = Math.max(thumbnail.width / image.width, thumbnail.height / image.height);
  const x = thumbnail.x + thumbnail.width / 2 - (image.x + image.width / 2);
  const y = thumbnail.y + thumbnail.height / 2 - (image.y + image.height / 2);
  const cropX = (image.width - thumbnail.width / scale) / 2;
  const cropY = (image.height - thumbnail.height / scale) / 2;
  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    clipPath: `inset(${cropY}px ${cropX}px round ${radius / scale}px)`,
  };
}

function cornerRadius(thumbnail: HTMLElement): number {
  let element: HTMLElement | null = thumbnail;
  for (let depth = 0; element && depth < 4; depth += 1, element = element.parentElement) {
    const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
    if (radius > 0) return radius;
  }
  return 0;
}

function resolveKeyframe(image: HTMLElement, thumbnail: HTMLElement) {
  const from = image.getBoundingClientRect();
  const to = thumbnail.getBoundingClientRect();
  const offscreen = to.bottom <= 0 || to.top >= window.innerHeight;
  if (!thumbnail.isConnected || !from.width || !to.width || offscreen) return null;
  return flightKeyframe(from, to, cornerRadius(thumbnail));
}

function surroundings(image: HTMLElement) {
  const viewport = image.closest('[data-slot="dialog-viewport"]');
  return {
    chrome: [...(viewport?.querySelectorAll("[data-media-chrome]") ?? [])],
    backdrop: viewport?.parentElement?.querySelector('[data-slot="dialog-backdrop"]') ?? null,
  };
}

// Marge négative : l'ombre de l'image dépasse de son cadre.
const SETTLED = { transform: "none", clipPath: "inset(-64px -64px round 8px)" };

function flyImageIn(image: HTMLElement, thumbnail: HTMLElement): void {
  const start = resolveKeyframe(image, thumbnail);
  if (!start) return;
  image.animate([start, SETTLED], { duration: OPEN_MS, easing: EASE });
  for (const element of surroundings(image).chrome) {
    element.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 200,
      delay: 120,
      fill: "backwards",
    });
  }
}

function flyImageBack(image: HTMLElement, thumbnail: HTMLElement): boolean {
  const end = resolveKeyframe(image, thumbnail);
  if (!end) return false;
  const timing = { duration: CLOSE_MS, easing: EASE, fill: "forwards" } as const;
  image.animate([SETTLED, end], timing);
  const { chrome, backdrop } = surroundings(image);
  for (const element of chrome) element.animate([{ opacity: 0 }], { ...timing, duration: 80 });
  backdrop?.animate([{ opacity: 0 }], timing);
  return true;
}

export function createImageFlight(thumbnail: HTMLElement) {
  let image: HTMLElement | null = null;
  let leaving = false;
  return {
    arrive(shown: HTMLElement) {
      if (!image) flyImageIn(shown, thumbnail);
      image = shown;
    },
    /** Fermeture immédiate si l'image ou sa vignette n'est plus affichée. */
    leave(onDone: () => void) {
      if (leaving) return;
      if (!image?.isConnected || !flyImageBack(image, thumbnail)) {
        onDone();
        return;
      }
      leaving = true;
      window.setTimeout(onDone, CLOSE_MS);
    },
  };
}
