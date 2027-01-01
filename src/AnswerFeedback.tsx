import { alignSpelling, type Alignment } from "./spellingFeedback";
import { Crop, cropName } from "./ProfileAvatar";
import { MissMark } from "./Garden";
import { Animal } from "./Farm";

export function Celebration({ children }: { children: React.ReactNode }) {
  return (
    <div className="celebration">
      {children}
      {Array.from({ length: 6 }, (_, i) => (
        <i
          key={i}
          aria-hidden="true"
          style={{ transform: `rotate(${i * 60}deg)` }}
        />
      ))}
    </div>
  );
}

function tip(changes: Alignment[]) {
  if (
    changes.length === 2 &&
    changes.every((part) => part.kind === "replace")
  ) {
    const [a, b] = changes;
    if (a.actual === b.expected && b.actual === a.expected)
      return `Swap “${a.actual}” and “${b.actual}”.`;
  }
  if (changes.length !== 1)
    return "Read the correct spelling, then try it from memory.";
  const { kind, actual, expected } = changes[0];
  const typed = actual === " " ? "the space" : `“${actual}”`;
  if (kind === "extra") return `Leave out ${typed}.`;
  if (kind === "missing") return `Add “${expected}” in the gap.`;
  return `Change ${typed} to “${expected}”.`;
}

export default function AnswerFeedback({
  word,
  answer,
  correct,
  earned,
  grown,
  total,
  lastWord = false,
  corrected = false,
  buddy,
}: {
  word: string;
  answer: string;
  correct: boolean;
  earned: boolean;
  grown: number;
  total: number;
  lastWord?: boolean;
  corrected?: boolean;
  buddy?: number;
}) {
  if (correct) {
    const praise = [
      "You got it!",
      "Spot on!",
      "Great spelling!",
      "You nailed it!",
    ];
    return (
      <>
        {earned && (
          <Celebration>
            {buddy === undefined ? (
              <Crop index={grown - 1} size={84} />
            ) : (
              <span className="buddy-cheer">
                <Animal index={buddy} size={92} />
                <Crop index={grown - 1} size={44} />
              </span>
            )}
          </Celebration>
        )}
        <h2>
          {earned
            ? corrected
              ? "You came back and got it!"
              : praise[(grown - 1) % praise.length]
            : "You spelled it right!"}
        </h2>
        <div className="correct-word">{word}</div>
        <p>
          {earned
            ? `You grew ${cropName(grown - 1)}! ${grown} of ${total} grown.`
            : "That was a practice try. Spell it again without a peek to grow your plant."}
        </p>
      </>
    );
  }
  const letters = alignSpelling(word, answer, true);
  const changes = letters.filter((part) => part.kind !== "match");
  return (
    <>
      <h2>
        <MissMark /> Not quite right
      </h2>
      <p>
        You typed <strong>{answer}</strong>
      </p>
      <div
        className={
          letters.length > 7 ? "letter-comparison compact" : "letter-comparison"
        }
        aria-hidden="true"
      >
        {letters.map(({ actual, expected, kind }, i) => (
          <span className="letter-pair" data-kind={kind} key={i}>
            <span>{actual === " " ? "␣" : actual || "·"}</span>
            <b>{expected || "·"}</b>
          </span>
        ))}
      </div>
      <p className="correction">
        Correct spelling <strong>{word}</strong>
      </p>
      <p>{tip(changes)}</p>
      <p className="retry-note">
        {lastWord
          ? "One word left. Try it again on your own."
          : "We’ll ask this word again later."}
      </p>
    </>
  );
}
