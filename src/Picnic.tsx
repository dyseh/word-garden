import { useEffect, useRef, useState } from "react";
import { Animal, Farm } from "./Farm";
import { Crop } from "./ProfileAvatar";
import { animals, maxHearts, snackOrder, snacks, type Look } from "./rewards";

export function Hearts({ count }: { count: number }) {
  return (
    <span
      className="friend-hearts"
      role="img"
      aria-label={`${count} of ${maxHearts} friendship hearts`}
    >
      {Array.from({ length: maxHearts }, (_, i) => (
        <svg
          key={i}
          width="20"
          height="18"
          viewBox="0 0 11 10"
          aria-hidden="true"
          shapeRendering="crispEdges"
        >
          <path
            fill={i < count ? "#c84644" : "#927d6a"}
            d="M1 1h1V0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1z"
          />
          <path
            fill={i < count ? "#ff7262" : "#fffefa"}
            d="M1 2h1V1h2v1h1v1h1V2h1V1h2v1h1v3H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1z"
          />
          <path fill="#fffefa" d="M2 2h2v1H3v1H2z" />
        </svg>
      ))}
    </span>
  );
}

const cheers = [
  "Cluck, cluck!",
  "Peep, peep!",
  "Baa!",
  "Moo!",
  "Quack!",
  "Oink!",
];

export default function Picnic({
  plants,
  look,
  hearts,
  share,
  leave,
  initialAnimal,
  buddy,
  chooseBuddy,
}: {
  plants: number;
  look: Look;
  hearts?: number[];
  share: (animal: number) => void;
  leave: () => void;
  initialAnimal: number;
  buddy?: number;
  chooseBuddy: (animal?: number) => void;
}) {
  const [animal, setAnimal] = useState(initialAnimal);
  const count = hearts?.[animal] ?? 0;
  const [order, setOrder] = useState(() => snackOrder(count));
  const [step, setStep] = useState(0);
  const [peek, setPeek] = useState(true);
  const [wrong, setWrong] = useState(false);
  const won = step === order.length;
  const name = animals[animal].name;
  const friends = animals.filter((a) => a.at <= plants);
  const focus = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    focus.current?.focus({ preventScroll: true });
  }, [won, peek, order]);

  function prepare(index: number) {
    setAnimal(index);
    setOrder(snackOrder(hearts?.[index] ?? 0));
    setStep(0);
    setPeek(true);
    setWrong(false);
  }

  function pick(crop: number) {
    if (peek || won) return;
    if (order[step] !== crop) {
      setWrong(true);
      return;
    }
    setWrong(false);
    setStep(step + 1);
    if (step + 1 === order.length) share(animal);
  }

  return (
    <section className="picnic">
      <h2 id="wardrobe-title">Farm Picnic</h2>
      <div className="farm-preview picnic-field">
        <Farm look={look} plants={plants} visiting={animal} />
        <div
          className={won ? "picnic-guest delighted" : "picnic-guest"}
          key={animal + "-" + step}
        >
          <Animal index={animal} size={112} />
        </div>
        <div className="guest-label">
          <strong>{name}</strong>
          <Hearts count={count} />
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h3>
          {won
            ? cheers[animal] + " Yum!"
            : peek
              ? "Remember my snacks!"
              : wrong
                ? "Try another snack!"
                : "Feed me in order!"}
        </h3>
        <p>
          {won
            ? count === maxHearts
              ? `You and the ${name.toLowerCase()} are best friends!`
              : `You earned a heart! Get three to unlock a spelling buddy.`
            : peek
              ? "Look from left to right. Take your time."
              : wrong
                ? "You can peek. Your snacks stay in place."
                : `Pick snack ${step + 1} of ${order.length}.`}
        </p>
        <ol className="snack-order" aria-label="Snack order">
          {order.map((crop, i) => (
            <li
              key={i}
              className={i < step ? "served" : ""}
              aria-current={!peek && i === step ? "step" : undefined}
            >
              {peek || i < step ? (
                <>
                  <Crop index={crop} size={38} />
                  <span className="sr-only">
                    {snacks.find((s) => s.crop === crop)?.name}
                  </span>
                </>
              ) : (
                i + 1
              )}
            </li>
          ))}
        </ol>
      </div>
      {won ? (
        <button
          ref={focus}
          className="button button-primary button-full"
          onClick={() => prepare(animal)}
        >
          Play again
        </button>
      ) : peek ? (
        <button
          ref={focus}
          className="button button-primary button-full"
          onClick={() => {
            setPeek(false);
            setWrong(false);
          }}
        >
          {step ? "Keep feeding" : "Hide snacks & play"}
        </button>
      ) : (
        <>
          <div className="snack-choices">
            {snacks.map(({ crop, name }, i) => (
              <button
                key={crop}
                ref={i === 0 ? focus : undefined}
                className="button button-light"
                onClick={() => pick(crop)}
              >
                <Crop index={crop} size={42} />
                {name}
              </button>
            ))}
          </div>
          <button className="text-button" onClick={() => setPeek(true)}>
            Peek at snacks
          </button>
        </>
      )}
      {count === maxHearts && (won || (peek && !step)) && (
        <button
          className="button button-light button-full"
          aria-pressed={buddy === animal}
          onClick={() => chooseBuddy(buddy === animal ? undefined : animal)}
        >
          {buddy === animal
            ? "Let my buddy rest"
            : `Make the ${name.toLowerCase()} my spelling buddy`}
        </button>
      )}
      {friends.length > 1 && (won || (peek && !step)) && (
        <div
          role="group"
          className="picnic-friends"
          aria-label="Choose a picnic friend"
        >
          {friends.map((friend, i) => (
            <button
              key={friend.name}
              className="text-button"
              aria-label={friend.name}
              aria-pressed={i === animal}
              onClick={() => {
                if (i !== animal) prepare(i);
              }}
            >
              <Animal index={i} size={36} />
            </button>
          ))}
        </div>
      )}
      <button className="text-button picnic-exit" onClick={leave}>
        Back to my farm
      </button>
    </section>
  );
}
