import { describe, it, expect } from "vitest";
import {
  parseWords,
  newGame,
  answerGame,
  validGame,
  normalize,
  retryWord,
  restartGame,
  shuffleQueue,
} from "./game";
describe("word lists", () => {
  it("preserves commas in example sentences", () =>
    expect(parseWords("apple | First, pick an apple.\nleaf,sun")).toEqual([
      { text: "apple", sentence: "First, pick an apple." },
      { text: "leaf", sentence: "" },
      { text: "sun", sentence: "" },
    ]));
  it("normalizes and deduplicates", () =>
    expect(parseWords(" Sun, sun\n leaf ")).toEqual([
      { text: "sun", sentence: "" },
      { text: "leaf", sentence: "" },
    ]));
  it("preserves example sentences", () =>
    expect(parseWords("pear | I ate a pear.")[0].sentence).toBe(
      "I ate a pear.",
    ));
  it("accepts apostrophes and hyphens", () =>
    expect(parseWords("can’t\nmother-in-law")).toHaveLength(2));
  it.each(["", "!!!", "two words", "123", "a".repeat(41)])(
    "rejects invalid entry %s",
    (input) => expect(() => parseWords(input)).toThrow(),
  );
  it("bounds lists and context", () => {
    const words = Array.from(
      { length: 500 },
      (_, i) =>
        "word" + String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26)),
    );
    let g = newGame(parseWords([...words, words[0]].join(",")), "Big garden");
    expect(g.words).toHaveLength(500);
    expect(validGame(g)).toBe(true);
    expect(new Set(g.queue).size).toBe(500);
    for (let i = 0; i < 500; i++)
      g = answerGame(g, g.words[g.queue[0]].text, false).game;
    expect(g.grown).toHaveLength(500);
    expect(validGame(g)).toBe(true);
    expect(() => parseWords([...words, "extra"].join(","))).toThrow(/500/);
    expect(() => parseWords("sun | " + "x".repeat(251))).toThrow();
  });
  it("normalizes answers", () => expect(normalize(" CAN’T ")).toBe("can't"));
});
describe("garden progression", () => {
  const game = () => ({
    ...newGame(parseWords("sun,leaf,apple"), "My garden"),
    queue: [0, 1, 2],
  });
  it("shuffles remaining prompts once without mutating the word list", () => {
    const original = game();
    const shuffled = shuffleQueue(original, () => 0);
    expect(original.queue).toEqual([0, 1, 2]);
    expect(shuffled.queue).toEqual([1, 2, 0]);
    expect(shuffled.words).toBe(original.words);
    const next = answerGame(shuffled, "leaf", false).game;
    expect(shuffleQueue(next, () => 0).queue).toEqual([0, 2]);
    expect(shuffleQueue(next).grown).toEqual([1]);
  });
  it("earns one plant for an independent correct answer", () => {
    const r = answerGame(game(), " SUN ", false);
    expect(r.earned).toBe(true);
    expect(r.game.grown).toEqual([0]);
    expect(r.game.queue).toEqual([1, 2]);
    expect(validGame(r.game)).toBe(true);
  });
  it("requeues mistakes without losing earned plants", () => {
    const first = answerGame(game(), "sun", false).game;
    const result = answerGame(first, "leef", false);
    expect(result.game.queue).toEqual([2, 1]);
    expect(result.game.grown).toEqual([0]);
    expect(result.game.missed).toEqual([1]);
  });
  it("keeps each missed plot until its own correction, even after a reload", () => {
    let g = answerGame(game(), "son", false).game;
    g = answerGame(g, "lef", false).game;
    g = answerGame(g, "apple", false).game;
    expect(g.queue).toEqual([0, 1]);
    expect(g.missed).toEqual([0, 1]);
    const restored = JSON.parse(JSON.stringify(g));
    expect(validGame(restored)).toBe(true);
    g = answerGame(restored, "son", false).game;
    expect(g.missed).toEqual([0, 1]);
    g = answerGame(g, "leaf", false).game;
    expect(g.missed).toEqual([0]);
    expect(g.grown).toEqual([2, 1]);
    g = answerGame(g, "sun", false).game;
    expect(g.missed).toEqual([]);
    expect(g.queue).toEqual([]);
    expect(validGame(g)).toBe(true);
  });
  it("does not clear a miss after guided practice or add a mark for just a peek", () => {
    const missed = answerGame(game(), "son", false).game;
    const practiced = answerGame(retryWord(missed, 0), "sun", true).game;
    expect(practiced.missed).toEqual([0]);
    expect(practiced.queue).toEqual([1, 2, 0]);
    expect(answerGame(practiced, "leaf", true).game.missed).toEqual([0]);
    expect(restartGame(practiced).missed).toEqual([]);
  });
  it("accepts old gardens and rejects invalid miss markers", () => {
    const legacy = { ...game(), missed: undefined };
    expect(validGame(legacy)).toBe(true);
    expect(answerGame(legacy, "son", false).game.missed).toEqual([0]);
    const g = answerGame(legacy, "sun", false).game;
    for (const missed of [null, "1", [0], [1, 1], [3], [-1]]) {
      expect(validGame({ ...g, missed })).toBe(false);
    }
  });
  it("does not reward hinted answers", () => {
    const r = answerGame(game(), "sun", true);
    expect(r.correct).toBe(true);
    expect(r.earned).toBe(false);
    expect(r.game.queue).toEqual([1, 2, 0]);
  });
  it("completes and cannot double award", () => {
    let g = game();
    for (const word of ["sun", "leaf", "apple"])
      g = answerGame(g, word, false).game;
    expect(g.queue).toEqual([]);
    expect(g.grown).toHaveLength(3);
    expect(answerGame(g, "apple", false).game).toBe(g);
  });
  it("keeps a single wrong word playable", () => {
    const g = newGame(parseWords("sun"), "One");
    expect(answerGame(g, "son", false).game.queue).toEqual([0]);
  });
  it("rejects corrupted backups", () => {
    expect(validGame({ ...game(), queue: [0, 0, 2] })).toBe(false);
    expect(validGame({ ...game(), attempts: -1 })).toBe(false);
    expect(
      validGame({ ...game(), words: [{ text: "<script>", sentence: "" }] }),
    ).toBe(false);
    expect(validGame(null)).toBe(false);
  });
  it("restarts the current round without changing the garden", () => {
    const original = { ...game(), round: 4 };
    const progressed = answerGame(original, "sun", false).game;
    const restarted = restartGame(progressed);

    expect({ ...restarted, queue: [...restarted.queue].sort() }).toEqual({
      ...original,
      queue: [0, 1, 2],
      grown: [],
      attempts: 0,
    });
    expect(restarted.words).toBe(progressed.words);
    expect(validGame(restarted)).toBe(true);
  });
});

describe("retryWord", () => {
  const game = () => ({
    ...newGame(parseWords("sun,leaf,apple"), "My garden"),
    queue: [0, 1, 2],
  });

  it("reorders word to front without duplicate", () => {
    let g = game();
    g = answerGame(g, "sun", false).game;
    g = answerGame(g, "xyz", false).game;
    // After sun correct: queue [1, 2], grown [0]
    // After xyz wrong (leaf is current): queue [2, 1], grown [0]
    const result = retryWord(g, 1);
    expect(result.queue).toEqual([1, 2]);
  });

  it("does not change attempt count", () => {
    let g = game();
    g = answerGame(g, "sun", false).game;
    const attempts = g.attempts;
    const result = retryWord(g, 1);
    expect(result.attempts).toBe(attempts);
  });

  it("does not change reward/grown list", () => {
    let g = game();
    g = answerGame(g, "sun", false).game;
    const grown = g.grown;
    const result = retryWord(g, 1);
    expect(result.grown).toEqual(grown);
  });

  it("is no-op for absent word", () => {
    const g = game();
    // Only indices 0, 1, 2 exist. Retry 5 should be no-op.
    const result = retryWord(g, 5);
    expect(result).toBe(g);
  });

  it("is no-op for grown/completed word", () => {
    let g = game();
    g = answerGame(g, "sun", false).game;
    // sun (0) is now grown
    const result = retryWord(g, 0);
    expect(result).toBe(g);
  });

  it("is no-op for current word (already at front)", () => {
    const g = game();
    // sun (0) is the current word
    const result = retryWord(g, 0);
    expect(result).toBe(g);
  });

  it("handles retry then correct progression", () => {
    let g = game();
    // Play through: sun correct, leaf wrong, apple wrong
    g = answerGame(g, "sun", false).game;
    g = answerGame(g, "leaff", false).game;
    g = answerGame(g, "apples", false).game;
    // After sun correct: queue [1, 2, 0], grown [0]
    // After leaf wrong: queue [2, 1, 0], grown [0]
    // After apple wrong: queue [1, 0, 2], grown [0]

    // Retry word 2 (apple)
    g = retryWord(g, 2);
    expect(g.queue[0]).toBe(2); // apple is now first

    // Now answer apple correctly
    const result = answerGame(g, "apple", false);
    expect(result.earned).toBe(true);
    expect(result.game.grown).toContain(2);
  });
});
