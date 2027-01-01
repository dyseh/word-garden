import { dictionary } from "cmu-pronouncing-dictionary";

// CMU ARPAbet -> Kokoro's American English tokenizer. Stress precedes the
// vowel; the single-character diphthongs are Kokoro's own vocabulary.
const symbols: Record<string, string> = {
  AA: "ɑ",
  AE: "æ",
  AH: "ʌ",
  AO: "ɔ",
  AW: "W",
  AY: "I",
  EH: "ɛ",
  ER: "ɜɹ",
  EY: "A",
  IH: "ɪ",
  IY: "i",
  OW: "O",
  OY: "Y",
  UH: "ʊ",
  UW: "u",
  B: "b",
  CH: "ʧ",
  D: "d",
  DH: "ð",
  F: "f",
  G: "ɡ",
  HH: "h",
  JH: "ʤ",
  K: "k",
  L: "l",
  M: "m",
  N: "n",
  NG: "ŋ",
  P: "p",
  R: "ɹ",
  S: "s",
  SH: "ʃ",
  T: "t",
  TH: "θ",
  V: "v",
  W: "w",
  Y: "j",
  Z: "z",
  ZH: "ʒ",
};

export function toPhones(entry: string) {
  let result = "";
  for (const token of entry.split("#")[0].trim().split(/\s+/)) {
    const symbol = symbols[token.replace(/[012]$/, "")];
    if (!symbol) return;
    if (token.endsWith("1")) result += "ˈ";
    if (token.endsWith("2")) result += "ˌ";
    result += token === "AH0" ? "ə" : token === "ER0" ? "əɹ" : symbol;
  }
  return result;
}

// CMU entry order isn't always the usual standalone reading.
const preferSecond = new Set([
  "read",
  "lead",
  "wind",
  "tear",
  "live",
  "sow",
  "wound",
  "record",
]);
export function wordPhones(text: string, alternate = false) {
  const word = text.toLowerCase();
  if (!Object.hasOwn(dictionary, word)) return;
  const options = [dictionary[word]];
  for (let n = 2; Object.hasOwn(dictionary, word + "(" + n + ")"); n++)
    options.push(dictionary[word + "(" + n + ")"]);
  const preferred = preferSecond.has(word)
    ? options[1]
    : (options.find((entry) => entry.includes("1")) ?? options[0]);
  const normal = toPhones(preferred ?? options[0]);
  if (!alternate) return normal;
  return options.map(toPhones).find((phones) => phones && phones !== normal);
}
