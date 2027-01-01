import { readFileSync, writeFileSync } from "node:fs";
import { containsWord, simpleText } from "../src/clueFilter.mjs";

const read = (name) =>
  readFileSync(
    new URL("../node_modules/wordnet-db/dict/" + name, import.meta.url),
    "utf8",
  ).split("\n");
const words = new Map();
const sentenceCase = (s) =>
  s[0].toUpperCase() + s.slice(1) + (/[.?!]$/.test(s) ? "" : ".");
for (const pos of ["noun", "verb", "adj", "adv"]) {
  const senses = new Map();
  const data = read("data." + pos);
  if (pos === "noun")
    writeFileSync(
      "public/wordnet.LICENSE",
      data
        .slice(0, 29)
        .map((line) => line.replace(/^\s*\d+ /, ""))
        .join("\n") + "\n",
    );
  for (const line of data) {
    if (!/^\d/.test(line)) continue;
    const [info, gloss] = line.split(" | ");
    if (!gloss) continue;
    const [definition, ...examples] = gloss.trim().split(/;\s*/);
    if (
      !simpleText(definition) ||
      /\b(?:slang|vulgar|offensive|derogatory)\b/i.test(gloss)
    )
      continue;
    const samples = examples
      .filter((s) => s.startsWith('"') && s.endsWith('"'))
      .map((s) => s.slice(1, -1))
      .filter(simpleText);
    senses.set(info.slice(0, 8), {
      definition: sentenceCase(definition),
      samples,
    });
  }
  // The index orders senses by frequency. Do not substitute obscure meanings
  // just to get an example. Prefer the more frequent part of speech.
  for (const line of read("index." + pos)) {
    if (!/^[a-z]/.test(line)) continue;
    const fields = line.trim().split(/\s+/);
    const word = fields[0];
    if (
      !/^[a-z]+(?:-[a-z]+)*$/.test(word) ||
      word.length > 40 ||
      !simpleText("Word " + word)
    )
      continue;
    const start = 6 + Number(fields[3]);
    const tagged = Number(fields[start - 1]) + (pos === "noun" ? 1 : 0);
    if ((words.get(word)?.tagged ?? -1) >= tagged) continue;
    for (const offset of fields.slice(start, start + 2)) {
      const sense = senses.get(offset);
      if (!sense || containsWord(sense.definition, word)) continue;
      const sample = sense.samples.find(
        (s) => s.split(" ").length >= 4 && containsWord(s, word),
      );
      const def =
        pos === "verb" && !/^to /i.test(sense.definition)
          ? "To " +
            sense.definition[0].toLowerCase() +
            sense.definition.slice(1)
          : sense.definition;
      words.set(word, {
        tagged,
        entry: [def, sample ? sentenceCase(sample) : "", pos],
      });
      break;
    }
  }
}
writeFileSync(
  "public/word-clues.json",
  JSON.stringify(
    Object.fromEntries([...words].map(([w, row]) => [w, row.entry])),
  ),
);
console.log("Prepared " + words.size + " local word clues.");
