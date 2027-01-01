import type { Family } from "./family";
import { normalize, type Word } from "./game";

export type Pronunciations = Record<string, string>;
export function validSound(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 60 &&
    /^[a-z]+(?:[ '-][a-z]+)*$/i.test(value)
  );
}

export function validPronunciations(value: unknown): value is Pronunciations {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([word, sound]) =>
        word.length <= 40 &&
        /^[a-z]+(?:['-][a-z]+)*$/.test(word) &&
        validSound(sound),
    )
  );
}

export function setPronunciation(
  family: Family,
  word: string,
  sound: string | null,
): Family {
  const pronunciations = { ...family.pronunciations };
  const key = normalize(word);
  if (sound === null) delete pronunciations[key];
  else pronunciations[key] = normalize(sound);
  return { ...family, pronunciations };
}

export function correction(word: string, saved?: Pronunciations) {
  return saved && Object.hasOwn(saved, word) ? saved[word] : undefined;
}

// Use a homophone only for a strong clue in the list's own sentence.
// A parent's explicit choice takes precedence, even across gardens.
function contextualSound({ text, sentence }: Word) {
  switch (text) {
    case "read":
      return /\b(yesterday|last (night|week|year)|already read|have read|had read)\b/i.test(
        sentence,
      )
        ? "red"
        : "reed";
    case "lead":
      return /\b(lead (pipe|pipes|pencil|paint|poisoning)|made of lead)\b/i.test(
        sentence,
      )
        ? "led"
        : "leed";
    case "wind":
      return /\bwind (up|the (clock|watch|string)|a (clock|watch))\b/i.test(
        sentence,
      )
        ? "wined"
        : text;
    case "tear":
      return /\btear (up|off|the paper|it|a page)\b/i.test(sentence)
        ? "tare"
        : text;
    default:
      return text;
  }
}

export function spokenWord(word: Word, saved?: Pronunciations): Word {
  const text = correction(word.text, saved) ?? contextualSound(word);
  if (text === word.text) return word;
  // Word list keys are validated lowercase letters, apostrophes and hyphens.
  const match = new RegExp("(^|[^a-z'-])" + word.text + "(?![a-z'-])", "gi");
  const sentence = word.sentence
    .replace(/[’‘]/g, "'")
    .replace(match, "$1" + text);
  return { text, sentence: sentence.length <= 260 ? sentence : word.sentence };
}

// Bypass saved overrides on retry. For known ambiguous words give both
// voice engines the opposite reading; otherwise ask Kokoro for a variant.
export function retrySound(word: Word, saved?: Pronunciations) {
  const current = spokenWord(word, saved).text;
  switch (word.text) {
    case "read":
      return current === "red" ? "reed" : "red";
    case "lead":
      return current === "led" ? "leed" : "led";
    case "wind":
      return current === "wined" ? "wind" : "wined";
    case "tear":
      return current === "tare" ? "tear" : "tare";
    default:
      return correction(word.text, saved) ? word.text : undefined;
  }
}
