import { describe, expect, it } from "vite-plus/test";
import { flightKeyframe } from "./imageFlight";

describe("flightKeyframe", () => {
  it("superpose le centre de l'image à une vignette carrée et rogne les bords", () => {
    expect(
      flightKeyframe(
        { x: 100, y: 100, width: 800, height: 400 },
        { x: 0, y: 500, width: 40, height: 40 },
        8,
      ),
    ).toEqual({
      transform: "translate(-480px, 220px) scale(0.1)",
      clipPath: "inset(0px 200px round 80px)",
    });
  });
});
