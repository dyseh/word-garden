import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AnswerFeedback from "./AnswerFeedback";
import { answerGame, newGame, parseWords } from "./game";

function feedback(word: string, answer: string, helped = false) {
  const { correct, earned, game } = answerGame(
    newGame(parseWords(word), "Test"),
    answer,
    helped,
  );
  return renderToStaticMarkup(
    <AnswerFeedback
      word={word}
      answer={answer}
      correct={correct}
      earned={earned}
      grown={game.grown.length}
      total={game.words.length}
    />,
  );
}

describe("spelling feedback", () => {
  it.each([
    ["seed", "sed", "Add “e” in the gap."],
    ["seed", "send", "Change “n” to “e”."],
    ["leaf", "leaff", "Leave out “f”."],
    ["leaf", "laef", "Swap “a” and “e”."],
    ["seed", "sand", "Read the correct spelling"],
  ])("coaches the spelling of %s after %s", (word, answer, tip) => {
    const html = feedback(word, answer);
    expect(html).toContain("Not quite right");
    expect(html).toContain("ask this word again later");
    expect(html).toContain(tip);
    expect(html).toContain(`Correct spelling <strong>${word}</strong>`);
    expect(html).not.toContain("celebration");
  });

  it("celebrates an independent spelling", () => {
    const html = feedback("seed", "SEED");
    expect(html).toContain("You grew a carrot!");
    expect(html).toContain("celebration");
  });

  it("recognizes a correct practice try without awarding a crop", () => {
    const html = feedback("seed", "seed", true);
    expect(html).toContain("You spelled it right!");
    expect(html).toContain("without a peek");
    expect(html).not.toContain("You grew");
  });
});
