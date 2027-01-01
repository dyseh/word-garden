export const MAX_WORDS = 500;
export const MAX_LIST_LENGTH = MAX_WORDS * 300;
export type Word = { text: string; sentence: string };
export type WordRecord = { wrong: number; assisted: number };
export type Game = {
  version: 1;
  title: string;
  words: Word[];
  queue: number[];
  shuffled?: boolean;
  grown: number[];
  // Older saves have no record of misses. Only unearned words can be marked.
  missed?: number[];
  records?: WordRecord[];
  // Only a missed-word review holds a completed, full-list round.
  harvest?: Game;
  attempts: number;
  round: number;
};
export const normalize = (s: string) =>
  s.normalize("NFC").trim().toLocaleLowerCase("en-US").replace(/[’‘]/g, "'");
export function parseWords(input: string): Word[] {
  const seen = new Set<string>();
  const rows = input
    .split(/\r?\n/)
    .flatMap((line) => (line.includes("|") ? [line] : line.split(",")))
    .map((row) => row.trim())
    .filter(Boolean);
  const words: Word[] = [];
  for (const row of rows) {
    const [raw, ...context] = row.split("|");
    const text = normalize(raw);
    if (!/^[a-z]+(?:['-][a-z]+)*$/.test(text) || text.length > 40)
      throw new Error(
        `“${raw.trim().slice(0, 40)}” needs checking. Use English words, with hyphens or apostrophes if needed.`,
      );
    const sentence = context.join("|").trim();
    if (sentence.length > 250)
      throw new Error("Keep each example sentence under 250 characters.");
    if (!seen.has(text)) {
      if (words.length >= MAX_WORDS)
        throw new Error(
          `Add up to ${MAX_WORDS} different words. Use another garden for the rest.`,
        );
      words.push({ text, sentence });
      seen.add(text);
    }
  }
  if (!words.length)
    throw new Error("Add at least one word to plant your garden.");
  return words;
}
// Shuffle indices once, not the word records. This keeps retries, clues and
// saved progress pointing at the right words, even after a reload.
export function shuffleQueue(game: Game, random = Math.random): Game {
  const queue = game.queue.slice();
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return { ...game, queue, shuffled: true };
}
export function newGame(words: Word[], title: string, round = 1): Game {
  return shuffleQueue({
    version: 1,
    title: title.trim().slice(0, 60) || "My garden",
    words,
    queue: words.map((_, i) => i),
    grown: [],
    missed: [],
    records: words.map(() => ({ wrong: 0, assisted: 0 })),
    attempts: 0,
    round,
  });
}
/** Start the current round over while keeping this garden's identity and words. */
export function restartGame(game: Game): Game {
  const fresh = newGame(game.words, game.title, game.round);
  return game.harvest ? { ...fresh, harvest: game.harvest } : fresh;
}
export function missedWords(game: Game): Word[] {
  if (game.queue.length || !game.records) return [];
  const records = game.records;
  return game.words.filter((_, i) => records[i].wrong > 0);
}
export function practiceMissed(game: Game): Game {
  const words = missedWords(game);
  if (!words.length) return game;
  return {
    ...newGame(words, game.title, game.round),
    harvest: game.harvest ?? game,
  };
}
export function answerGame(
  game: Game,
  answer: string,
  helped: boolean,
): { game: Game; correct: boolean; earned: boolean } {
  const index = game.queue[0];
  if (index === undefined) return { game, correct: false, earned: false };
  const correct = normalize(answer) === normalize(game.words[index].text);
  const earned = correct && !helped;
  const queue = game.queue.slice(1);
  if (!earned) queue.push(index);
  const missed = new Set(game.missed);
  if (earned) missed.delete(index);
  else if (!correct) missed.add(index);
  // An earned answer already lives in grown. All other submissions fall
  // into exactly one bucket, including guided retries after a correction.
  const records = game.records?.slice() ?? (game.attempts === 0
    ? game.words.map(() => ({wrong: 0, assisted: 0})) : undefined);
  if (records && !earned) {
    const key = correct ? "assisted" : "wrong";
    records[index] = {...records[index], [key]: records[index][key] + 1};
  }
  return {
    correct,
    earned,
    game: {
      ...game,
      queue,
      missed: [...missed],
      records,
      grown: earned ? [...game.grown, index] : game.grown,
      attempts: game.attempts + 1,
    },
  };
}
/** Bring a missed word back without counting another attempt or changing rewards. */
export function retryWord(game: Game, index: number): Game {
  if (!game.queue.includes(index) || game.queue[0] === index) return game;
  return {
    ...game,
    queue: [index, ...game.queue.filter((id) => id !== index)],
  };
}

export function validGame(value: unknown): value is Game {
  if (!value || typeof value !== "object") return false;
  const g = value as Game;
  if (
    g.version !== 1 ||
    typeof g.title !== "string" ||
    g.title.length > 60 ||
    !Array.isArray(g.words) ||
    g.words.length < 1 ||
    g.words.length > MAX_WORDS ||
    (g.shuffled !== undefined && typeof g.shuffled !== "boolean")
  )
    return false;
  if (
    !g.words.every(
      (w) =>
        w &&
        typeof w.text === "string" &&
        /^[a-z]+(?:['-][a-z]+)*$/.test(w.text) &&
        w.text.length <= 40 &&
        typeof w.sentence === "string" &&
        w.sentence.length <= 250,
    )
  )
    return false;
  if (new Set(g.words.map((w) => w.text)).size !== g.words.length) return false;
  if (g.harvest !== undefined) {
    if (!g.harvest || g.harvest.harvest !== undefined || !validGame(g.harvest))
      return false;
    const eligible = new Map(missedWords(g.harvest).map(w => [w.text, w.sentence]));
    if (!g.words.every(w => eligible.get(w.text) === w.sentence)) return false;
  }
  if (!Array.isArray(g.queue) || !Array.isArray(g.grown)) return false;
  if (g.missed !== undefined) {
    const pending = new Set(g.queue);
    if (
      !Array.isArray(g.missed) ||
      g.missed.length > pending.size ||
      new Set(g.missed).size !== g.missed.length ||
      !g.missed.every((id) => pending.has(id))
    )
      return false;
  }
  const ids = [...g.queue, ...g.grown];
  if (g.records !== undefined) {
    if (!Array.isArray(g.records) || g.records.length !== g.words.length ||
      !g.records.every(r => r && Number.isSafeInteger(r.wrong) && r.wrong >= 0 &&
        Number.isSafeInteger(r.assisted) && r.assisted >= 0) ||
      g.records.reduce((sum, r) => sum + r.wrong + r.assisted, g.grown.length) !== g.attempts)
      return false;
  }
  return (
    ids.length === g.words.length &&
    new Set(ids).size === ids.length &&
    ids.every((i) => Number.isInteger(i) && i >= 0 && i < g.words.length) &&
    Number.isSafeInteger(g.attempts) &&
    g.attempts >= 0 &&
    Number.isSafeInteger(g.round) &&
    g.round >= 1
  );
}
export function roundStats(game: Game) {
  if (!game.records) return null;
  const grown = new Set(game.grown);
  const words = game.records.map(({wrong, assisted}, id) => ({
    word: game.words[id], wrong, assisted, tries: wrong + assisted + Number(grown.has(id)),
  }));
  return {
    first: words.filter(w => w.tries === 1 && !w.wrong && !w.assisted).length,
    missed: words.filter(w => w.wrong > 0).length,
    wrong: words.reduce((n, w) => n + w.wrong, 0),
    assisted: words.reduce((n, w) => n + w.assisted, 0),
    review: words.filter(w => w.wrong || w.assisted).sort((a,b) => b.wrong - a.wrong || b.tries - a.tries),
  };
}
export const demo = newGame(
  parseWords(
    "sun | The sun warms our garden.\nseed | Plant a seed in the soil.\nleaf | A leaf grows on the stem.\ncarrot | The rabbit likes a carrot.\napple | Pick an apple from the tree.\ngarden | We grow food in our garden.",
  ),
  "The first little harvest",
);
