import { it, expect } from "vitest";
import { dictionary } from "cmu-pronouncing-dictionary";
import { wordPhones, toPhones } from "./kokoroDictionary";
import { validFamily, emptyFamily } from "./family";
import { decodeCloud, encodeCloud } from "./cloudSave";
import {
  spokenWord,
  retrySound,
  setPronunciation,
  validSound,
  correction,
} from "./pronunciationRules";

it("maps every CMU phone to Kokoro's English vocabulary", () => {
  const entries = Object.values(dictionary);
  expect(entries.length).toBeGreaterThan(130000);
  expect(entries.filter((e) => !toPhones(e))).toEqual([]);
  expect(wordPhones("seed")).toBe("sˈid");
  expect(wordPhones("garden")).toBe("ɡˈɑɹdən");
  expect(wordPhones("polish")).toBe("pˈɑlɪʃ");
  expect(wordPhones("read")).toBe("ɹˈid");
  expect(wordPhones("read", true)).toBe("ɹˈɛd");
  expect(wordPhones("seed", true)).toBeUndefined();
  expect(wordPhones("zazzle-fizz")).toBeUndefined();
});

it.each([
  ["read", "I read yesterday.", "red", "reed"],
  ["read", "I read every week.", "reed", "red"],
  ["wind", "Wind the clock.", "wined", "wind"],
  ["wind", "The wind blew.", "wind", "wined"],
  ["lead", "The lead pipe broke.", "led", "leed"],
])("uses sentence context for %s in %s", (text, sentence, spoken, retry) => {
  const word = { text, sentence };
  expect(spokenWord(word).text).toBe(spoken);
  expect(retrySound(word)).toBe(retry);
});

it("syncs a family override, leaves spelling and other words alone and supports reset", () => {
  const family = emptyFamily();
  const word = { text: "read", sentence: "Read it. A reader can reread it." };
  const edited = setPronunciation(family, "Read", " Red ");
  const saved = decodeCloud(
    encodeCloud({ family: edited, pending: true, revision: 0 }),
  ).family;
  expect(spokenWord(word, saved.pronunciations)).toEqual({
    text: "red",
    sentence: "red it. A reader can reread it.",
  });
  expect(word.text).toBe("read");
  expect(family.pronunciations).toBeUndefined();
  expect(setPronunciation(saved, "read", null).pronunciations).toEqual({});
  expect(correction("constructor", {})).toBeUndefined();
  expect(validFamily(family)).toBe(true);
});

it("rejects malformed saves and invalid respellings", () => {
  for (const pronunciations of [
    [],
    null,
    { "": "hi" },
    { a: 42 },
    { read: "red." },
    { seed: "a".repeat(61) },
  ])
    expect(validFamily({ ...emptyFamily(), pronunciations })).toBe(false);
  expect(validSound("sew oh")).toBe(true);
});
