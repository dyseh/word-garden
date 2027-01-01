import { getMany, set } from "idb-keyval";
import { coreDictionary } from "./coreDictionary";
import { schoolWords } from "./schoolWords";
import { containsWord, simpleText } from "./clueFilter.mjs";
import {
  MissingClue,
  lookupDictionary,
  validHelp,
  helpKey,
  type DictionaryChoice,
  type ApprovedHelp,
} from "./dictionary";

export type Clue = Pick<ApprovedHelp, "definition" | "sentence"> &
  Partial<Pick<ApprovedHelp, "source" | "license" | "licenseUrl">>;
type Lexicon = Record<string, [string, string, string]>;
let lexicon: Promise<Lexicon> | undefined;

function localData() {
  return (lexicon ??= fetch(import.meta.env.BASE_URL + "word-clues.json")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json() as Promise<Lexicon>;
    })
    .catch(() => {
      lexicon = undefined;
      return {} as Lexicon;
    }));
}

export function builtIn(word: string) {
  return Object.hasOwn(coreDictionary, word)
    ? coreDictionary[word]
    : schoolWords.get(word);
}

export function localClue(word: string, data: Lexicon): Clue {
  const known = builtIn(word);
  if (known) return known;
  const entry = Object.hasOwn(data, word) ? data[word] : undefined;
  const [definition = "", example = "", pos = ""] = entry ?? [];
  // Never invent a meaning or present an inflected form as the answer.
  const sentence =
    example ||
    (pos === "noun" && definition.match(/^(A |An |The )/i)
      ? "Can you find the " + word + " in the picture?"
      : "I found the word “" + word + "” in our story.");
  return { definition, sentence };
}

export function chooseOnline(
  word: string,
  choices: DictionaryChoice[],
): Clue | undefined {
  const eligible = choices.filter(
    (c) =>
      simpleText(c.definition) &&
      !containsWord(c.definition, word) &&
      (!c.sentence || simpleText(c.sentence)),
  );
  const pair = eligible.find((c) => containsWord(c.sentence, word));
  const choice = pair ?? eligible[0];
  if (!choice) return;
  return { ...choice, sentence: pair?.sentence ?? "" };
}

const cacheKey = (w: string) => "garden-auto-v1:" + w;
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });

export async function prepareClues(
  words: string[],
  online: boolean,
  signal: AbortSignal,
  publish: (data: Map<string, Clue>) => void,
  priority: () => string | undefined,
) {
  const unique = [...new Set(words)];
  const [data, cache] = await Promise.all([
    localData(),
    getMany(unique.flatMap((w) => [helpKey(w), cacheKey(w)])).catch(() => []),
  ]);
  if (signal.aborted) return;
  const ready = new Map<string, Clue>();
  const pending = new Set<string>();
  unique.forEach((w, i) => {
    const manual = cache[2 * i],
      saved = cache[2 * i + 1];
    const local = localClue(w, data);
    if (!builtIn(w) && validHelp(saved, w))
      ready.set(w, { ...saved, sentence: saved.sentence || local.sentence });
    else {
      ready.set(w, local);
      if (
        online &&
        !builtIn(w) &&
        !(validHelp(manual, w) && manual.definition && manual.sentence) &&
        !(saved?.retryAfter > Date.now())
      )
        pending.add(w);
    }
  });
  publish(new Map(ready));
  let failures = 0;
  const tried = new Set<string>();
  while (pending.size && !signal.aborted && navigator.onLine !== false) {
    const current = priority();
    const w =
      current && pending.has(current) && !tried.has(current)
        ? current
        : pending.values().next().value!;
    pending.delete(w);
    const controller = new AbortController();
    const stop = () => controller.abort();
    signal.addEventListener("abort", stop, { once: true });
    const timer = setTimeout(stop, 8000);
    try {
      const result = chooseOnline(
        w,
        await lookupDictionary(w, controller.signal),
      );
      if (signal.aborted) return;
      if (result) {
        ready.set(w, {
          ...result,
          sentence: result.sentence || ready.get(w)!.sentence,
        });
        publish(new Map(ready));
        await set(cacheKey(w), { ...result, version: 1, word: w }).catch(
          () => {},
        );
      } else
        await set(cacheKey(w), { retryAfter: Date.now() + 86400000 }).catch(
          () => {},
        );
      failures = 0;
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof MissingClue) {
        failures = 0;
        await set(cacheKey(w), { retryAfter: Date.now() + 86400000 }).catch(
          () => {},
        );
      } else {
        if (!tried.has(w)) pending.add(w);
        tried.add(w);
        failures++;
        if (failures >= 5) return;
      }
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    }
    if (pending.size && !signal.aborted)
      await wait(
        failures ? Math.min(60000, 2000 * 2 ** Math.min(failures, 5)) : 400,
        signal,
      );
  }
}
