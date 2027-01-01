import { useRef, useState } from "react";
import { normalize } from "./game";
import { validSound } from "./pronunciationRules";

export default function Pronunciation({
  word,
  saved,
  signedIn,
  busy,
  speechError,
  onStop,
  onRetry,
  onPreview,
  onReveal,
  onSave,
}: {
  word: string;
  saved?: string;
  signedIn: boolean;
  busy: boolean;
  speechError: string;
  onStop: () => void;
  onRetry: () => void;
  onPreview: (sound: string) => void;
  onReveal: () => void;
  onSave: (sound: string | null) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tried, setTried] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const sound = normalize(draft);
  const valid = validSound(sound);

  function edit() {
    onStop();
    onReveal();
    setError("");
    setDraft(saved ?? "");
    dialog.current?.showModal();
  }
  function close() {
    onStop();
    dialog.current?.close();
  }
  async function save(value: string | null) {
    setSaving(true);
    setError("");
    try {
      await onSave(value);
      setMessage(
        value ? "Pronunciation updated." : "Default pronunciation restored.",
      );
      close();
    } catch {
      setError("Couldn’t save the pronunciation. Try again before leaving.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setTried(true);
          setMessage("");
          onRetry();
        }}
      >
        Sounds wrong?
      </button>
      {tried && (
        <div className="pronunciation-retry">
          <span role="status">{message || "Still sounds wrong?"}</span>{" "}
          <button type="button" className="text-button" onClick={edit}>
            Grown-up: fix pronunciation
          </button>
        </div>
      )}
      <dialog
        className="privacy-dialog pronunciation-dialog"
        ref={dialog}
        aria-labelledby="pronunciation-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!saving) close();
        }}
      >
        <h2 id="pronunciation-title">How to say “{word}”</h2>
        <p>
          Type what the word sounds like. For example, try “red” for “read” in
          “I read it yesterday.” The spelling stays the same.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (valid && !saving) void save(sound);
          }}
        >
          <label htmlFor="sounds-like">Sounds like</label>
          <input
            id="sounds-like"
            value={draft}
            maxLength={60}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={saving}
            aria-invalid={!!sound && !valid}
            onChange={(event) => setDraft(event.target.value)}
          />
          {sound && !valid && (
            <p className="field-help" role="alert">
              Use letters with single spaces, hyphens or apostrophes between
              them.
            </p>
          )}
          <div className="pronunciation-options">
            <button
              type="button"
              className="text-button"
              disabled={busy || saving || !valid}
              onClick={() => onPreview(sound)}
            >
              {busy ? "Preparing…" : "Hear preview"}
            </button>
            {saved && (
              <button
                type="button"
                className="text-button"
                disabled={saving}
                onClick={() => void save(null)}
              >
                Restore default
              </button>
            )}
          </div>
          <p className="field-help">
            {signedIn
              ? "This change syncs to all gardens in your family account."
              : "This change applies to all gardens on this device only."}{" "}
            Seeing the word makes this a practice try.
          </p>
          {(error || speechError) && (
            <p className="notice" role="alert">
              {error || speechError}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button button-light"
              disabled={saving}
              onClick={close}
            >
              Cancel
            </button>
            <button
              className="button button-primary"
              disabled={saving || !valid}
            >
              {saving ? "Saving…" : "Save pronunciation"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
