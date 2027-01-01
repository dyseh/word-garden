import { roundStats, type Game } from "./game";
import { Crop } from "./ProfileAvatar";
import "./harvest.css";

export default function Harvest({ game }: { game: Game }) {
  const stats = roundStats(game);
  return (
    <>
      <dl className="round-stats" aria-label="Round results">
        {stats && (
          <>
            <div>
              <dt>Right on the first try</dt>
              <dd>
                {stats.first} of {game.words.length}
              </dd>
            </div>
            <div>
              <dt>Words missed</dt>
              <dd>{stats.missed}</dd>
            </div>
            <div>
              <dt>Wrong answers</dt>
              <dd>{stats.wrong}</dd>
            </div>
            <div>
              <dt>Right with help</dt>
              <dd>{stats.assisted}</dd>
            </div>
          </>
        )}
        <div>
          <dt>Total tries</dt>
          <dd>{game.attempts}</dd>
        </div>
      </dl>
      {!stats ? (
        <p>
          This round started before detailed results were saved. You’ll see them
          next round.
        </p>
      ) : stats.review.length ? (
        <div className="review-words">
          <h3>Words to review</h3>
          <ol tabIndex={0} aria-label="Words to practice">
            {stats.review.map(({ word, wrong, assisted, tries }) => (
              <li key={word.text}>
                <strong>{word.text}</strong>
                <span>
                  {tries} tries · {wrong > 0 ? `${wrong} wrong` : "with help"}
                  {wrong > 0 && assisted > 0 ? ` · ${assisted} helped` : ""}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p>Every word on the first try! Ready for a new list?</p>
      )}
      <details className="all-words">
        <summary>
          {game.grown.length === 1
            ? "Word grown"
            : `All ${game.grown.length} words grown`}
        </summary>
        <div className="harvest-words" aria-label="Words you spelled">
          {game.grown.map((id, index) => (
            <span key={id}>
              <Crop index={index} size={28} />
              {game.words[id].text}
            </span>
          ))}
        </div>
      </details>
    </>
  );
}
