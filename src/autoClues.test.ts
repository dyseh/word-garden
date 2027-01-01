import { it, expect, vi, afterEach } from "vitest";
import { builtIn, chooseOnline, localClue, prepareClues } from "./autoClues";
import { hideTarget } from "./dictionary";
import { getMany, set } from "idb-keyval";
vi.mock("idb-keyval", () => ({ getMany: vi.fn(), set: vi.fn() }));
const choice = {
  definition: "A small part of a plant.",
  sentence: "We found a seed.",
  source: "https://en.wiktionary.org/wiki/seed",
  license: "CC BY-SA 3.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  partOfSpeech: "noun",
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("keeps child-friendly choices and rejects flagged definitions, examples and wrong forms", () => {
  expect(chooseOnline("seed", [choice])).toMatchObject(choice);
  expect(
    chooseOnline("seed", [{ ...choice, definition: "Offensive slang." }]),
  ).toBeUndefined();
  expect(
    chooseOnline("seed", [
      { ...choice, sentence: "A violent example about a seed." },
    ]),
  ).toBeUndefined();
  expect(
    chooseOnline("seed", [{ ...choice, sentence: "They grew seedlings." }])
      ?.sentence,
  ).toBe("");
  expect(
    chooseOnline("seed", [{ ...choice, definition: "A seed." }]),
  ).toBeUndefined();
});
it("uses the original school clues and offers a masked sentence even for unknown words", () => {
  expect(builtIn("cat")?.definition).toContain("whiskers");
  expect(localClue("cat", { cat: ["Other.", "", "noun"] })).toEqual(
    builtIn("cat"),
  );
  const clue = localClue("flibber", {});
  expect(clue.definition).toBe("");
  expect(hideTarget(clue.sentence, "flibber")).toContain("[word]");
});
it("fills 500 offline words and contacts the API only for missing, opted-in clues", async () => {
  const words = Array.from(
    { length: 500 },
    (_, i) =>
      "word" + String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26)),
  );
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("{}"))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            sourceUrls: [choice.source],
            license: { name: choice.license, url: choice.licenseUrl },
            meanings: [
              {
                definitions: [
                  {
                    definition: "A fruit with green flesh.",
                    example: "We ate a kiwi.",
                  },
                ],
              },
            ],
          },
        ]),
      ),
    );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("navigator", { onLine: true });
  vi.mocked(getMany).mockResolvedValue([]);
  vi.mocked(set).mockResolvedValue(undefined);
  const cb = vi.fn();
  await prepareClues(
    words,
    false,
    new AbortController().signal,
    cb,
    () => words[0],
  );
  expect(cb.mock.calls[0][0].size).toBe(500);
  expect(fetch).toHaveBeenCalledTimes(1);
  const saved = { ...choice, version: 1, word: "lime" };
  vi.mocked(getMany).mockResolvedValue([
    undefined,
    undefined,
    saved,
    undefined,
    undefined,
    undefined,
  ]);
  await prepareClues(
    ["cat", "lime", "kiwi", "kiwi"],
    true,
    new AbortController().signal,
    cb,
    () => "kiwi",
  );
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toContain("/en/kiwi");
  expect(set).toHaveBeenCalledWith(
    "garden-auto-v1:kiwi",
    expect.objectContaining({ sentence: "We ate a kiwi." }),
  );
});
