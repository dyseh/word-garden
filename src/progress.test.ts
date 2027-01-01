import { describe, expect, it } from "vitest";
import {
  answerGame,
  newGame,
  parseWords,
  practiceMissed,
  restartGame,
  roundStats,
  validGame,
} from "./game";
import {
  addGarden,
  addProfile,
  emptyFamily,
  lifetimePlants,
  updateGarden,
  updateProfile,
  validFamily,
} from "./family";
import { original, validLook } from "./rewards";

describe("harvest results", () => {
  it("distinguishes misses, wrong attempts, helped answers and clean first tries", () => {
    let g = {
      ...newGame(parseWords("dog,cat,fish"), "Garden"),
      queue: [0, 1, 2],
    };
    for (const [answer, helped] of [
      ["dug", false],
      ["cat", true],
      ["fish", false],
      ["dig", true],
      ["cat", false],
      ["dog", false],
    ] as const)
      g = answerGame(g, answer, helped).game;
    expect(g.attempts).toBe(6);
    expect(validGame(g)).toBe(true);
    expect(roundStats(JSON.parse(JSON.stringify(g)))).toEqual({
      first: 1,
      missed: 1,
      wrong: 2,
      assisted: 1,
      review: [
        { word: g.words[0], tries: 3, wrong: 2, assisted: 0 },
        { word: g.words[1], tries: 2, wrong: 0, assisted: 1 },
      ],
    });
    expect(roundStats(restartGame(g))?.review).toEqual([]);
    const review = practiceMissed(g);
    expect(review.words).toEqual([g.words[0]]);
    expect(review.attempts).toBe(0);
    expect(restartGame(review).harvest).toEqual(g);
    expect(validGame(JSON.parse(JSON.stringify(review)))).toBe(true);
    expect(validGame({ ...review, words: [g.words[1]] })).toBe(false);
    expect(practiceMissed(review)).toBe(review);
    expect(validGame({ ...g, records: [{ wrong: -1, assisted: 1 }] })).toBe(
      false,
    );
    expect(validGame({ ...g, attempts: 7 })).toBe(false);
  });
  it("narrows repeated reviews without nesting rounds or recounting the full harvest", () => {
    let full = {
      ...newGame(parseWords("cat | A cat slept.\ndog,bird"), "Pets"),
      queue: [0, 1, 2],
    };
    for (const answer of ["cot", "dig", "bird", "cat", "dog"])
      full = answerGame(full, answer, false).game;
    let family = addGarden(
      addProfile(emptyFamily(), "Ada", "fox", "a"),
      "a",
      full,
      "id",
    );
    let review = { ...practiceMissed(full), queue: [0, 1] };
    family = updateGarden(family, "id", review);
    for (const answer of ["cot", "dog", "cat"]) {
      review = answerGame(review, answer, false).game;
      family = updateGarden(family, "id", review);
    }
    const retry = practiceMissed(review);
    expect(retry.words).toEqual([{ text: "cat", sentence: "A cat slept." }]);
    expect(retry.harvest).toBe(full);
    expect(validGame(retry)).toBe(true);
    expect(validGame({ ...retry, harvest: review })).toBe(false);
    family = updateGarden(family, "id", retry);
    const clean = answerGame(retry, "cat", false).game;
    expect(practiceMissed(clean)).toBe(clean);
    family = updateGarden(family, "id", clean);
    expect(family.profiles[0].plants).toBe(6);
    family = updateGarden(family, "id", full);
    expect(family.profiles[0].plants).toBe(6);
    expect(roundStats(full)?.missed).toBe(2);
  });
  it("leaves unknown history out of older saved rounds", () => {
    const old = {
      ...newGame(parseWords("rose"), "Old"),
      attempts: 1,
      records: undefined,
    };
    expect(validGame(old)).toBe(true);
    const done = answerGame(old, "rose", false).game;
    expect(practiceMissed(done)).toBe(done);
    expect(roundStats(answerGame(old, "rose", false).game)).toBeNull();
    expect(
      roundStats(answerGame({ ...old, attempts: 0 }, "rose", false).game)
        ?.first,
    ).toBe(1);
  });
});
describe("farm rewards", () => {
  it("credits previous plants, awards only earned corrections, and preserves the look through restart and rename", () => {
    let f = addProfile(
      addProfile(emptyFamily(), "Ada", "fox", "a"),
      "Bea",
      "cat",
      "b",
    );
    let g = { ...newGame(parseWords("cat,dog"), "Pets"), queue: [0, 1] };
    g = answerGame(g, "cat", false).game;
    f = addGarden(f, "a", g, "id");
    expect(lifetimePlants(f, f.profiles[0])).toBe(1);
    for (const [answer, helped, count] of [
      ["dig", false, 1],
      ["dog", true, 1],
      ["dog", false, 2],
    ] as const) {
      g = answerGame(g, answer, helped).game;
      f = updateGarden(f, "id", g);
      expect(f.profiles[0].plants).toBe(count);
    }
    f.profiles[0].look = { ...original, outfit: 1 };
    f = updateGarden(f, "id", restartGame(g));
    f = updateProfile(f, "a", "Ann", "bunny");
    expect(f.profiles[0].look?.outfit).toBe(1);
    expect(f.profiles[0].plants).toBe(2);
    expect(lifetimePlants(f, f.profiles[1])).toBe(0);
    expect(validFamily(JSON.parse(JSON.stringify(f)))).toBe(true);
    expect(validLook({ ...original, hat: 3 }, 49)).toBe(false);
    expect(validLook({ ...original, hat: 3 }, 50)).toBe(true);
    expect(validLook({ ...original, home: 123 }, 500)).toBe(false);
  });
});
