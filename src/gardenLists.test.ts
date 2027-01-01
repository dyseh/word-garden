import { describe, expect, it } from "vitest";
import { decodeCloud, encodeCloud } from "./cloudSave";
import {
  addGarden,
  addProfile,
  emptyFamily,
  lifetimePlants,
  setArchived,
  updateGarden,
  validFamily,
} from "./family";
import {
  answerGame,
  newGame,
  parseWords,
  practiceMissed,
  roundStats,
  validGame,
  type Game,
} from "./game";
import {
  copyList,
  listText,
  matchesList,
  removeArchivedGarden,
  reviseList,
  skipWord,
} from "./gardenLists";

function started(): Game {
  const game = {
    ...newGame(parseWords("seed,pear,sun,tree"), "Monday", 3),
    queue: [0, 1, 2, 3],
  };
  return answerGame(answerGame(game, "seed", false).game, "pair", false).game;
}

function saved() {
  const first = addProfile(emptyFamily(), "Sam", "fox", "sam");
  return addGarden(
    addProfile(first, "Mia", "bee", "mia"),
    "sam",
    started(),
    "garden",
  );
}

describe("maintaining a spelling list", () => {
  it("keeps retries, scores, round and pending order by spelling when a list changes", () => {
    const game = started();
    const revised = reviseList(
      game,
      parseWords("pear | Pick a pear.\nseed,tree,sun,bee"),
      "New",
    );
    expect(validGame(revised)).toBe(true);
    expect(revised).toMatchObject({
      queue: [3, 2, 0, 4],
      grown: [1],
      attempts: 2,
      round: 3,
      missed: [0],
    });
    expect(revised.words[0].sentence).toBe("Pick a pear.");
    expect(roundStats(revised)).toMatchObject({
      first: 1,
      missed: 1,
      wrong: 1,
    });
    expect(game.queue).toEqual([2, 3, 1]);
  });
  it("removes old results without taking back rewards", () => {
    const family = saved();
    const game = reviseList(started(), parseWords("tree,moon"), "New");
    const edited = updateGarden(family, "garden", game);
    expect(validFamily(edited)).toBe(true);
    expect(game).toMatchObject({
      grown: [],
      attempts: 0,
      missed: [],
      queue: [0, 1],
    });
    expect(lifetimePlants(edited, edited.profiles[0])).toBe(1);
  });
  it("does not invent per-word counts in legacy saves", () => {
    const result = reviseList(
      { ...started(), records: undefined },
      parseWords("seed,pear"),
      "Old",
    );
    expect(result.attempts).toBe(2);
    expect(validGame(result)).toBe(true);
    expect(roundStats(result)).toBeNull();
  });
  it("keeps completed harvest details protected in a review and searches the full list", () => {
    const game = started();
    const completed = game.queue.reduce(
      (g, id) => answerGame(g, g.words[id].text, false).game,
      game,
    );
    const review = practiceMissed(completed);
    expect(review.words).toHaveLength(1);
    expect(matchesList(review, " SEED ")).toBe(true);
    expect(matchesList(review, "mOn")).toBe(true);
    expect(matchesList(review, "sunset")).toBe(false);
    expect(() => reviseList(review, game.words, "New")).toThrow(/harvest/);
    expect(
      reviseList(completed, [...completed.words, ...parseWords("bee")], "New")
        .queue,
    ).toEqual([4]);
  });
  it("round trips 500 words with apostrophes, hyphens, commas and sentence separators", () => {
    const generated = Array.from(
      { length: 498 },
      (_, i) =>
        "test" + String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26)),
    );
    const words = parseWords(
      "can’t | I can't, really. | More.\nwell-known\n" + generated.join(","),
    );
    expect(parseWords(listText(words))).toEqual(words);
    const revised = reviseList(started(), words, "Big");
    expect(validGame(revised)).toBe(true);
    expect(revised.queue).toHaveLength(500);
    expect(matchesList(revised, "CAN’T")).toBe(true);
  });
  it("creates an independent sibling garden with no transferred results and survives sync serialization", () => {
    const family = saved();
    const next = copyList(family, started().words, "mia", "Friday", "copy");
    const cloud = decodeCloud(
      encodeCloud({ family: next, pending: true, revision: 2 }),
    ).family;
    expect(cloud.gardens[1]).toMatchObject({
      profileId: "mia",
      archived: false,
      game: { attempts: 0, round: 1, missed: [], grown: [], title: "Friday" },
    });
    expect(cloud.gardens[0]).toEqual(family.gardens[0]);
    expect(family.gardens).toHaveLength(1);
  });
  it("only deletes archived gardens and preserves legacy reward totals", () => {
    const family = saved();
    expect(() => removeArchivedGarden(family, "garden")).toThrow();
    const next = removeArchivedGarden(
      setArchived(family, "garden", true),
      "garden",
    );
    expect(next.gardens).toEqual([]);
    expect(next.profiles[0].plants).toBe(1);
    expect(validFamily(next)).toBe(true);
  });
  it("defers without changing attempts, existing misses or rewards", () => {
    const game = started();
    const deferred = skipWord(game);
    expect(deferred).toEqual({ ...game, queue: [3, 1, 2] });
    expect(skipWord(skipWord(deferred))).toEqual(game);
    const last = newGame(parseWords("seed"), "Last");
    expect(skipWord(last)).toBe(last);
  });
});
