import { useEffect, useRef, useState } from "react";
import { type Profile, type SavedGarden } from "./family";
import { MAX_LIST_LENGTH, MAX_WORDS, parseWords, type Word } from "./game";
import { listText } from "./gardenLists";

export default function ListEditor({
  garden,
  profiles,
  copying,
  onClose,
  onSave,
}: {
  garden: SavedGarden;
  profiles: Profile[];
  copying: boolean;
  onClose: () => void;
  onSave: (title: string, words: Word[], destination?: string) => void;
}) {
  const { game } = garden;
  const source = game.harvest ?? game;
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(
    copying ? game.title.slice(0, 53) + " (copy)" : game.title,
  );
  const [list, setList] = useState(() => listText(source.words));
  const [destination, setDestination] = useState(garden.profileId);
  const [error, setError] = useState("");
  const locked = !copying && !!game.harvest;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  let words: Word[] = [];
  let problem = "";
  try {
    words = parseWords(list);
  } catch (e) {
    problem = e instanceof Error ? e.message : "Check the word list.";
  }
  const kept = new Set(words.map((w) => w.text));
  const removed =
    !copying && !problem ? source.words.filter((w) => !kept.has(w.text)) : [];
  function close() {
    dialog.current?.close();
    onClose();
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Add a garden name.");
    if (problem) return;
    if (
      removed.length &&
      !window.confirm(
        `Remove ${removed.length === 1 ? "this word" : "these " + removed.length + " words"} from “${game.title}”? Their round results will be removed too. Earned rewards stay.`,
      )
    )
      return;
    try {
      onSave(title.trim(), words, copying ? destination : undefined);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the list.");
    }
  }
  return (
    <dialog
      ref={dialog}
      className="family-dialog list-editor"
      aria-labelledby="list-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <form onSubmit={save}>
        <h2 id="list-title">{copying ? "Copy word list" : "Edit word list"}</h2>
        <p>
          {copying
            ? "The new garden starts with the full list and no scores. The original stays the same."
            : locked
              ? "You can rename this garden now. To change the words, go back to the full harvest or make a copy."
              : "Keep your progress on unchanged words. New words start as sprouts."}
        </p>
        {copying && (
          <>
            <label htmlFor="copy-to">Copy to</label>
            <select
              id="copy-to"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.id === garden.profileId ? " (current gardener)" : ""}
                </option>
              ))}
            </select>
          </>
        )}
        <label htmlFor="list-name">Garden name</label>
        <input
          id="list-name"
          value={title}
          maxLength={60}
          onChange={(e) => {
            setTitle(e.target.value);
            setError("");
          }}
        />
        <label htmlFor="edit-words">Spelling words</label>
        {!locked && (
          <p className="field-help" id="edit-help">
            One per line, with an optional sentence: pear | I ate a pear.
          </p>
        )}
        <textarea
          id="edit-words"
          rows={6}
          readOnly={locked}
          maxLength={MAX_LIST_LENGTH}
          value={list}
          aria-invalid={!!problem}
          aria-describedby={locked ? "edit-count" : "edit-help edit-count"}
          onChange={(e) => {
            setList(e.target.value);
            setError("");
          }}
        />
        <p className="field-help" role="status" id="edit-count">
          {problem || `${words.length} of ${MAX_WORDS} unique words`}
        </p>
        {!!removed.length && (
          <p className="notice" role="status">
            Removing{" "}
            {removed
              .slice(0, 4)
              .map((w) => w.text)
              .join(", ")}
            {removed.length > 4 && ` and ${removed.length - 4} more`}. Their
            round results will be removed too.
          </p>
        )}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button button-light" onClick={close}>
            Cancel
          </button>
          <button className="button button-primary" disabled={!!problem}>
            {copying ? "Create copy" : "Save list"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
