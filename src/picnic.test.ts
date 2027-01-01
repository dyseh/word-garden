import { describe, it, expect } from "vitest";
import {
  addGarden,
  addProfile,
  emptyFamily,
  sharePicnic,
  updateGarden,
  validFamily,
} from "./family";
import { answerGame, newGame, parseWords, restartGame } from "./game";
import { animals, snackOrder, snacks } from "./rewards";
import { decodeCloud, encodeCloud } from "./cloudSave";

describe("Farm Picnic", () => {
  it("grows from two to four snacks without double taps", () => {
    for (const hearts of [0, 1, 2, 3]) {
      const order = snackOrder(hearts, () => 0.99);
      expect(order.length).toBe(Math.min(hearts + 2, 4));
      order.forEach((crop, i) => {
        expect(snacks.some((s) => s.crop === crop)).toBe(true);
        expect(crop).not.toBe(order[i - 1]);
      });
    }
  });
  it("unlocks with a correction, saves hearts per gardener and keeps spelling results unchanged", () => {
    let g = newGame(parseWords("berry"), "Snacks");
    let f = addGarden(
      addProfile(
        addProfile(emptyFamily(), "Ada", "fox", "a"),
        "Ben",
        "frog",
        "b",
      ),
      "a",
      g,
      "g",
    );
    g = answerGame(g, "bery", false).game;
    f = updateGarden(f, "g", g);
    expect(sharePicnic(f, "a", 0)).toBe(f);
    g = answerGame(g, "berry", false).game;
    f = updateGarden(f, "g", g);
    expect(sharePicnic(f, "a", 1)).toBe(f);
    for (let i = 0; i < 3; i++) f = sharePicnic(f, "a", 0);
    expect(sharePicnic(f, "a", 0)).toBe(f);
    f.profiles[0].buddy = 1;
    expect(validFamily(f)).toBe(false);
    f.profiles[0].buddy = 0;
    expect(validFamily(f)).toBe(true);
    expect(f.profiles[0].hearts).toEqual([3, 0, 0, 0, 0, 0]);
    expect(f.profiles[1].hearts).toBeUndefined();
    expect(f.gardens[0].game).toEqual(g);
    expect(f.profiles[0].plants).toBe(1);
    f = updateGarden(f, "g", restartGame(g));
    expect(
      decodeCloud(encodeCloud({ family: f, revision: 0, pending: true })).family
        .profiles[0].hearts?.[0],
    ).toBe(3);
  });
  it("only accepts hearts on unlocked animals", () => {
    const f = addProfile(emptyFamily(), "Ada", "fox", "a");
    f.profiles[0].plants = 60;
    for (let i = 0; i < animals.length; i++)
      expect(validFamily(sharePicnic(f, "a", i))).toBe(true);
    for (const hearts of [
      [],
      [4, 0, 0, 0, 0, 0],
      [0, 0, -1, 0, 0, 0],
      [0, 2.5, 0, 0, 0, 0],
    ]) {
      f.profiles[0].hearts = hearts;
      expect(validFamily(f)).toBe(false);
    }
    f.profiles[0].hearts = [0, 0, 0, 0, 0, 1];
    f.profiles[0].plants = 59;
    expect(validFamily(f)).toBe(false);
  });
});
