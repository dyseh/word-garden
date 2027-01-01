import { addGarden, lifetimePlants, type Family } from "./family";
import { newGame, normalize, type Game, type Word } from "./game";

export function matchesList(game: Game, query: string) {
  const term = normalize(query);
  return (
    !term ||
    normalize(game.title).includes(term) ||
    (game.harvest ?? game).words.some((word) => word.text.includes(term))
  );
}

export function listText(words: Word[]) {
  return words
    .map(({ text, sentence }) => (sentence ? text + " | " + sentence : text))
    .join("\n");
}

// Match by spelling, not by position. A changed example is still the same
// word. Only new spellings are shuffled; existing retries keep their order.
export function reviseList(game: Game, words: Word[], title: string): Game {
  if (game.harvest)
    throw new Error("Go back to the full harvest before changing the list.");
  const old = new Map(game.words.map((word, i) => [word.text, i]));
  const indices = new Map(words.map((word, i) => [word.text, i]));
  const remap = (ids: number[]) =>
    ids.flatMap((id) => indices.get(game.words[id].text) ?? []);
  const fresh = newGame(words, title, game.round);
  const grown = remap(game.grown);
  const records =
    game.records &&
    words.map(({ text }) => {
      const index = old.get(text);
      return index === undefined
        ? { wrong: 0, assisted: 0 }
        : game.records![index];
    });
  return {
    ...fresh,
    grown,
    queue: [
      ...remap(game.queue),
      ...fresh.queue.filter((i) => !old.has(words[i].text)),
    ],
    missed: remap(game.missed ?? []),
    records,
    // Older gardens have only a round total. Do not invent per-word stats.
    attempts: records
      ? records.reduce((n, r) => n + r.wrong + r.assisted, grown.length)
      : game.attempts,
  };
}

export function copyList(
  family: Family,
  words: Word[],
  to: string,
  title: string,
  id: string,
) {
  return addGarden(family, to, newGame(words, title), id);
}

export function removeArchivedGarden(family: Family, id: string): Family {
  const garden = family.gardens.find((g) => g.id === id);
  if (!garden?.archived)
    throw new Error("Only gardens saved away can be deleted.");
  return {
    ...family,
    // Older profiles may still derive their lifetime total from the gardens.
    profiles: family.profiles.map((p) =>
      p.id === garden.profileId
        ? { ...p, plants: lifetimePlants(family, p) }
        : p,
    ),
    gardens: family.gardens.filter((g) => g.id !== id),
  };
}

export function skipWord(game: Game): Game {
  if (game.queue.length < 2) return game;
  return { ...game, queue: [...game.queue.slice(1), game.queue[0]] };
}
