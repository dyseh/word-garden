import { useRef, useState } from "react";
import { authenticate, logout, type Account } from "./firebase";
import { CONFLICT, SaveError } from "./cloudSave";

function message(error: unknown) {
  if (error instanceof SaveError) return error.message;
  switch ((error as { code?: string })?.code) {
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Try a longer password with letters and numbers.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait and try again.";
    case "auth/email-already-in-use":
      return "Try signing in instead, or reset your password.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Check your email and password, or reset your password.";
    default:
      return "Couldn’t reach your family account. Check your connection and try again.";
  }
}
type Mode = "login" | "register" | "reset";
const labels = {
  login: "Sign in",
  register: "Create account",
  reset: "Send reset email",
};

export default function FamilyAccount({
  account,
  saved,
  fatal,
  beforeLogout,
  resolve,
}: {
  account: Account | null;
  saved: string;
  fatal: boolean;
  beforeLogout: () => Promise<void>;
  resolve: (useCloud: boolean) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const conflict = saved === CONFLICT;
  function change(next: Mode) {
    setError("");
    setNotice("");
    setMode(next);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    void run(async () => {
      await authenticate(
        mode,
        String(fields.get("email")).trim(),
        String(fields.get("password") ?? ""),
      );
      if (mode === "reset") {
        change("login");
        setNotice(
          "If there’s an account for that email, check your inbox for a reset link.",
        );
      }
    });
  }
  function choose(useCloud: boolean) {
    if (
      !window.confirm(
        useCloud
          ? "Replace this account’s gardens on this device with the online copy? Unsynced changes will be lost."
          : "Replace the online gardens with this device’s copy? Changes from other devices will be lost.",
      )
    )
      return;
    void run(async () => {
      await resolve(useCloud);
    });
  }
  return (
    <>
      <button
        className="text-button"
        onClick={() => dialog.current?.showModal()}
      >
        {account ? "Family account" : "Family sign-in"}
      </button>
      <dialog
        ref={dialog}
        className="family-dialog account-dialog"
        aria-labelledby="account-heading"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          change("login");
          dialog.current?.querySelector("form")?.reset();
        }}
      >
        <h2 id="account-heading">
          {account
            ? "Family account"
            : mode === "register"
              ? "Create a family account"
              : mode === "reset"
                ? "Reset password"
                : "Family sign-in"}
        </h2>
        {account ? (
          <>
            <p>{account.email}</p>
            {!fatal && <p role="status">{saved}</p>}
            {conflict && (
              <>
                <p>
                  Only one copy can be kept. Export a backup in Grown-up tools
                  before choosing.
                </p>
                <button
                  disabled={busy}
                  className="button button-light button-full"
                  onClick={() => choose(true)}
                >
                  Use online gardens
                </button>
                <button
                  disabled={busy}
                  className="button button-light button-full"
                  onClick={() => choose(false)}
                >
                  Keep this device’s gardens
                </button>
              </>
            )}
            {!fatal && !conflict && (
              <p>
                Changes save automatically. Sign out on shared devices to return
                to the local gardeners.
              </p>
            )}
            <div className="family-actions">
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await beforeLogout();
                    await logout();
                  })
                }
              >
                Sign out
              </button>
              {!conflict && (
                <button
                  className="button button-light"
                  disabled={busy}
                  onClick={() => window.location.reload()}
                >
                  Reload gardens
                </button>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <p>
              {mode === "reset"
                ? "Enter the email you use for your family account."
                : "For grown-ups. Save your gardeners, word lists, pronunciations, progress and farm rewards across devices. Photos stay here."}
            </p>
            <label htmlFor="family-email">Email</label>
            <input
              id="family-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={busy}
            />
            {mode !== "reset" && (
              <>
                <label htmlFor="family-password">Password</label>
                <input
                  id="family-password"
                  key={mode}
                  name="password"
                  type="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={mode === "register" ? 8 : undefined}
                  required
                  disabled={busy}
                />
                {mode === "register" && (
                  <p className="field-help">Use at least 8 characters.</p>
                )}
              </>
            )}
            <button
              className="button button-full button-primary"
              disabled={busy}
            >
              {busy ? "Please wait…" : labels[mode]}
            </button>
            <div className="account-links">
              {mode === "login" ? (
                <>
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    onClick={() => change("register")}
                  >
                    Create account
                  </button>
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    onClick={() => change("reset")}
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  className="text-button"
                  type="button"
                  disabled={busy}
                  onClick={() => change("login")}
                >
                  Back to sign in
                </button>
              )}
            </div>
          </form>
        )}
        {error && (
          <p className="family-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <button
          className="button button-light button-full"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          {account ? "Done" : "Continue without signing in"}
        </button>
      </dialog>
    </>
  );
}
