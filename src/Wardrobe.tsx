import { useEffect, useRef, useState } from "react";
import { Farm, Animal } from "./Farm";
import Picnic, { Hearts } from "./Picnic";
import ProfileAvatar from "./ProfileAvatar";
import type { Profile } from "./family";
import {
  animals,
  collection,
  original,
  rewards,
  slots,
  type Look,
} from "./rewards";
import "./wardrobe.css";

const labels = { hat: "Hats", outfit: "Clothes", home: "Home", decor: "Yard" };
export default function Wardrobe({
  profile,
  plants,
  save,
  close,
  share,
  chooseBuddy,
  startAtPicnic,
}: {
  profile: Profile;
  plants: number;
  save: (look: Look) => void;
  close: () => void;
  share: (animal: number) => void;
  chooseBuddy: (animal?: number) => void;
  startAtPicnic: boolean;
}) {
  const [look, setLook] = useState(profile.look ?? original);
  const [picnic, setPicnic] = useState<number | null>(
    startAtPicnic && plants ? (profile.buddy ?? 0) : null,
  );
  const [slot, setSlot] = useState<keyof Look>("hat");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [picnic]);
  const next = rewards.find((item) => item.at > plants);
  return (
    <dialog
      ref={dialog}
      className="wardrobe"
      onCancel={close}
      aria-labelledby="wardrobe-title"
    >
      {picnic !== null ? (
        <Picnic
          plants={plants}
          initialAnimal={picnic}
          hearts={profile.hearts}
          look={look}
          share={share}
          buddy={profile.buddy}
          chooseBuddy={chooseBuddy}
          leave={() => setPicnic(null)}
        />
      ) : (
        <>
          <h2 id="wardrobe-title">{profile.name}’s farm</h2>
          <div className="farm-preview">
            <Farm plants={plants} look={look} />
            <ProfileAvatar avatar={profile.avatar} size={126} look={look} />
          </div>
          <p className="farm-earned">
            <strong>
              {plants} {plants === 1 ? "plant" : "plants"} grown
            </strong>{" "}
            · {next ? `${next.name} at ${next.at}` : "All rewards unlocked!"}
          </p>
          {plants > 0 ? (
            <button
              className="button button-full picnic-invite"
              onClick={() => setPicnic(profile.buddy ?? 0)}
            >
              <Animal index={profile.buddy ?? 0} size={36} /> Play Farm Picnic
            </button>
          ) : (
            <p className="farm-earned">Grow a plant to play Farm Picnic.</p>
          )}
          <div className="farm-tabs" role="group" aria-label="Customize">
            {slots.map((key) => (
              <button
                key={key}
                className="text-button"
                aria-pressed={slot === key}
                onClick={() => setSlot(key)}
              >
                {labels[key]}
              </button>
            ))}
          </div>
          <div className="farm-options" role="group" aria-label={labels[slot]}>
            {collection[slot].map((item, i) => (
              <button
                key={item.name}
                className="button button-light"
                disabled={plants < item.at}
                aria-pressed={look[slot] === i}
                onClick={() => setLook({ ...look, [slot]: i })}
              >
                {item.name}
                {plants < item.at && <small>{item.at} plants</small>}
              </button>
            ))}
          </div>
          <details>
            <summary>
              Farm animals · {animals.filter((a) => plants >= a.at).length} of{" "}
              {animals.length}
            </summary>
            {animals.map((a, i) => (
              <div className="animal-row" key={a.name}>
                <Animal index={i} size={40} />
                {a.name}
                {plants >= Math.max(1, a.at) ? (
                  <>
                    <Hearts count={profile.hearts?.[i] ?? 0} />
                    <button
                      className="text-button"
                      aria-label={`Feed the ${a.name.toLowerCase()}`}
                      onClick={() => setPicnic(i)}
                    >
                      Feed
                    </button>
                  </>
                ) : (
                  <span>{a.at ? a.at + " plants" : "On your farm"}</span>
                )}
              </div>
            ))}
          </details>
          <div className="form-actions">
            <button className="text-button" onClick={close}>
              Cancel
            </button>
            <button
              className="button button-primary"
              onClick={() => save(look)}
            >
              Save my farm
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
