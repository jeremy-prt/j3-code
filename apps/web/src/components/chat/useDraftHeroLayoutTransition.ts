import { useStableCallback } from "../../hooks/useStableCallback";
import { useLayoutEffect, useRef } from "react";
import {
  DRAFT_HERO_TRANSITION_ANIMATION_ID,
  DRAFT_HERO_TRANSITION_EASING,
} from "./draftHeroTransition";

export const DUREE_ACCUEIL_MS = 380;

/** « Nouvelle conversation » remonte tout l'écran : la zone de saisie part de sa place d'avant. */
let derniereSaisie: { cadre: DOMRect; accueil: boolean; quand: number } | null = null;

function saisieDeConversationQuittee(): DOMRect | null {
  const derniere = derniereSaisie;
  if (!derniere || derniere.accueil || performance.now() - derniere.quand > 500) return null;
  return derniere.cadre;
}

/** Le titre d'accueil disparaît au même rendu que l'envoi : une copie s'efface à sa place. */
function effacerTitre(titre: { element: HTMLElement; cadre: DOMRect }) {
  const copie = titre.element.cloneNode(true) as HTMLElement;
  const { top, left, width } = titre.cadre;
  copie.ariaHidden = "true";
  copie.inert = true;
  copie.classList.remove("accueil-titre");
  copie.style.cssText = `position:fixed;top:${top}px;left:${left}px;width:${width}px;pointer-events:none`;
  document.body.append(copie);
  const sortie = copie.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(-6px)" },
    ],
    { duration: 160, easing: "ease-in", fill: "forwards" },
  );
  const retirer = () => copie.remove();
  sortie.finished.then(retirer, retirer);
}

export function useDraftHeroLayoutTransition(
  isDraftHeroState: boolean,
  animationsActive: boolean,
  animationDurationMs: number,
) {
  const transitionGroupRef = useRef<HTMLDivElement | null>(null);
  const composerAnchorRef = useRef<HTMLDivElement | null>(null);
  const previousStateRef = useRef<boolean | null>(null);
  const previousComposerRectRef = useRef<DOMRect | null>(null);
  const animationRef = useRef<Animation | null>(null);
  const titreRef = useRef<{ element: HTMLElement; cadre: DOMRect } | null>(null);
  const captureComposerRect = useStableCallback(() => {
    const titre = transitionGroupRef.current?.querySelector<HTMLElement>("[data-accueil-titre]");
    titreRef.current = titre ? { element: titre, cadre: titre.getBoundingClientRect() } : null;
    previousComposerRectRef.current = composerAnchorRef.current?.getBoundingClientRect() ?? null;
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- measures the committed composer rect and starts a FLIP Web Animation before paint
  useLayoutEffect(() => {
    const transitionGroup = transitionGroupRef.current;
    const nextComposerRect = composerAnchorRef.current?.getBoundingClientRect() ?? null;
    const cadreQuitte =
      previousStateRef.current === null && isDraftHeroState ? saisieDeConversationQuittee() : null;
    const stateChanged =
      previousStateRef.current === null
        ? cadreQuitte !== null
        : previousStateRef.current !== isDraftHeroState;
    const mobileComposerTransitionActive =
      typeof document !== "undefined" &&
      document.documentElement.dataset.mobileComposerRouteTransition === "true";

    animationRef.current?.cancel();
    animationRef.current = null;
    const previousComposerRect = previousComposerRectRef.current ?? cadreQuitte;
    if (
      stateChanged &&
      animationsActive &&
      !mobileComposerTransitionActive &&
      transitionGroup &&
      previousComposerRect &&
      nextComposerRect &&
      typeof transitionGroup.animate === "function"
    ) {
      const translateX = previousComposerRect.left - nextComposerRect.left;
      const translateY = previousComposerRect.top - nextComposerRect.top;
      if (Math.abs(translateX) >= 0.5 || Math.abs(translateY) >= 0.5) {
        const animation = transitionGroup.animate(
          [
            { transform: `translate3d(${translateX}px, ${translateY}px, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: animationDurationMs,
            easing: DRAFT_HERO_TRANSITION_EASING,
          },
        );
        animation.id = DRAFT_HERO_TRANSITION_ANIMATION_ID;
        animationRef.current = animation;
        void animation.finished
          .catch(() => undefined)
          .then(() => {
            if (animationRef.current === animation) animationRef.current = null;
          });
      }
    }
    if (stateChanged && animationsActive && !isDraftHeroState && titreRef.current) {
      effacerTitre(titreRef.current);
      // Sinon le panneau surgit d'un bloc et coupe la zone de saisie en plein mouvement.
      document
        .querySelector("[data-thread-details-panel]")
        ?.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: animationDurationMs,
          easing: "ease-out",
        });
    }
    titreRef.current = null;
    previousStateRef.current = isDraftHeroState;
    previousComposerRectRef.current = nextComposerRect;
  }, [animationDurationMs, animationsActive, isDraftHeroState]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the composer position for the screen that replaces this one
  useLayoutEffect(
    () => () => {
      const cadre = composerAnchorRef.current?.getBoundingClientRect();
      derniereSaisie = cadre
        ? { cadre, accueil: previousStateRef.current === true, quand: performance.now() }
        : null;
    },
    [],
  );

  return { transitionGroupRef, composerAnchorRef, captureComposerRect } as const;
}
