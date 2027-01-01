import { useEffect, useRef, useState } from "react";
import { get, set, entries, setMany } from "idb-keyval";
import App from "./App";
import ListEditor from "./ListEditor";
import {
  copyList,
  matchesList,
  removeArchivedGarden,
  reviseList,
} from "./gardenLists";
import { setPronunciation } from "./pronunciationRules";
import { accountKey, canSignIn, watchAccount, type Account } from "./firebase";
import { FamilySync } from "./familySync";
import FamilyAccount from "./FamilyAccount";
import Garden from "./Garden";
import Wardrobe from "./Wardrobe";
import { original } from "./rewards";
import ProfileAvatar, { Crop, Wordmark } from "./ProfileAvatar";
import { useNaturalVoice } from "./useNaturalVoice";
import { demo, newGame, validGame, type Game } from "./game";
import {
  AVATARS,
  lifetimePlants,
  FAMILY_KEY,
  emptyFamily,
  validFamily,
  migrateLegacy,
  addProfile,
  updateProfile,
  removeProfile,
  addGarden,
  updateGarden,
  setArchived,
  sharePicnic,
  type AvatarId,
  type Family,
} from "./family";
import { helpKey, validHelp, type ApprovedHelp } from "./dictionary";
import {
  NAVIGATION_KEY,
  practiceKey,
  recoverPractice,
  readSession,
  writeSession,
  recoverNavigation,
} from "./sessionRecovery";
import "./family.css";
import { cancelDeviceSpeech, download } from "./device";

let writes: Promise<unknown> = Promise.resolve();
const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export default function FamilyApp() {
  const [account, setAccount] = useState<Account | null | undefined>(
    canSignIn ? undefined : null,
  );
  useEffect(() => watchAccount(setAccount), []);
  if (account === undefined)
    return <main className="family-shell picker">Opening your gardens…</main>;
  return <FamilySession key={account?.uid ?? "guest"} account={account} />;
}
function FamilySession({ account }: { account: Account | null }) {
  const sync = useRef<FamilySync | null>(null);
  const prefix = account ? accountKey(account.uid) + ":" : "";
  const navigationKey = prefix + NAVIGATION_KEY;
  const [wardrobe, setWardrobe] = useState<"farm" | "picnic" | null>(null);
  const [family, setFamily] = useState<Family>(emptyFamily),
    [loaded, setLoaded] = useState(false),
    [fatal, setFatal] = useState(""),
    [error, setError] = useState(""),
    [saved, setSaved] = useState("Loading…");
  const [profileId, setProfileId] = useState<string | null>(null),
    [gardenId, setGardenId] = useState<string | null>(null),
    [creating, setCreating] = useState(false),
    [archived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<string | null | undefined>(undefined),
    [name, setName] = useState(""),
    [avatar, setAvatar] = useState<AvatarId>("fox"),
    [dialogError, setDialogError] = useState("");
  const [backupBusy, setBackupBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [listAction, setListAction] = useState<{
    id: string;
    copying: boolean;
  } | null>(null);
  const naturalVoice = useNaturalVoice();
  const dialog = useRef<HTMLDialogElement>(null),
    backupInput = useRef<HTMLInputElement>(null);
  const latest = useRef(family);
  latest.current = family;
  const revision = useRef(0);
  const owner = useRef<string | null>(null);
  const profile = family.profiles.find((p) => p.id === profileId),
    selected = family.gardens.find(
      (g) => g.id === gardenId && g.profileId === profileId,
    );
  owner.current = selected?.id ?? null;
  useEffect(() => {
    let alive = true;
    const cloud = account ? new FamilySync(account.uid, setSaved) : null;
    sync.current = cloud;
    const flush = () => void writes.catch(() => {}).then(() => cloud?.flush());
    const hide = () => {
      if (document.hidden) flush();
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", hide);
    (async () => {
      try {
        await writes.catch(() => {});
        if (!alive) return;
        let value = cloud ? await cloud.open() : await get(FAMILY_KEY);
        if (!cloud && value === undefined) {
          const legacy = await get("word-garden-v1");
          if (legacy !== undefined) {
            value = migrateLegacy(legacy);
            if (!value)
              throw new Error(
                "Your old garden could not be read. Nothing has been overwritten.",
              );
            setNotice(
              "Your old garden is in Gardener 1. You can change the name and picture.",
            );
          } else value = emptyFamily();
          await set(FAMILY_KEY, value);
        }
        if (!validFamily(value))
          throw new Error(
            "Saved profiles could not be read. Nothing has been overwritten. Restore a family backup below.",
          );
        if (alive) {
          setFamily(value);
          const navigation = recoverNavigation(
            readSession(navigationKey),
            value,
          );
          setProfileId(navigation.profileId);
          setGardenId(navigation.gardenId);
          setCreating(navigation.creating);
          setShowArchived(navigation.archived);
          if (!cloud) setSaved("Saved on this device");
        }
      } catch (e) {
        if (alive)
          setFatal(
            e instanceof Error
              ? e.message
              : "Could not open saved profiles. Try reloading this page.",
          );
      } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => {
      alive = false;
      cloud?.close();
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [account?.uid, navigationKey]);
  useEffect(() => {
    if (loaded && !fatal)
      writeSession(navigationKey, { profileId, gardenId, creating, archived });
  }, [loaded, fatal, profileId, gardenId, creating, archived, navigationKey]);
  useEffect(() => {
    if (!gardenId && !creating)
      window.scrollTo({ top: 0, behavior: "instant" });
  }, [profileId, gardenId, creating, archived]);
  useEffect(() => {
    if (editing !== undefined) dialog.current?.showModal();
  }, [editing]);
  function commit(next: Family, syncNow = false) {
    if (!validFamily(next))
      throw new Error("These changes could not be saved.");
    latest.current = next;
    setFamily(next);
    revision.current++;
    const current = revision.current;
    setSaved("Saving…");
    const cloud = sync.current;
    writes = writes
      .catch(() => {})
      .then(async () => {
        if (!cloud) return set(FAMILY_KEY, next);
        await cloud.change(next);
        const game = next.gardens.find((g) => g.id === owner.current)?.game;
        if (syncNow || !game?.queue.length) void cloud.flush();
      });
    void writes
      .then(() => {
        if (revision.current === current) {
          if (!cloud) setSaved("Saved on this device");
          setError("");
        }
      })
      .catch(() => {
        if (revision.current === current) {
          setSaved("Not saved");
          setError(
            "This browser could not save your changes. Export a family backup before closing it.",
          );
        }
      });
    return writes;
  }
  function leave() {
    void writes.catch(() => {}).then(() => sync.current?.flush());
    naturalVoice.cancel();
    cancelDeviceSpeech();
    owner.current = null;
    setGardenId(null);
    setCreating(false);
  }
  function chooseProfile(pid: string) {
    setQuery("");
    setNotice("");
    leave();
    setProfileId(pid);
    setShowArchived(false);
    setError("");
  }
  function picker() {
    setQuery("");
    setNotice("");
    leave();
    setProfileId(null);
    setShowArchived(false);
  }
  function editProfile(pid: string | null) {
    const p = family.profiles.find((p) => p.id === pid);
    setName(p?.name ?? "");
    setAvatar(p?.avatar ?? "fox");
    setDialogError("");
    setEditing(pid);
  }
  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (!name.trim()) throw new Error("Add a nickname.");
      const pid = editing ?? id();
      commit(
        editing
          ? updateProfile(latest.current, pid, name.trim(), avatar)
          : addProfile(latest.current, name.trim(), avatar, pid),
      );
      setEditing(undefined);
      chooseProfile(pid);
    } catch (e) {
      setDialogError(
        e instanceof Error ? e.message : "Could not save this gardener.",
      );
    }
  }
  function createGarden(game: Game) {
    if (!profile) return;
    const gid = id();
    const previousSessionId = creating ? `new-${profile.id}` : selected?.id;
    commit(addGarden(latest.current, profile.id, game, gid));
    setQuery("");
    setNotice("");
    setShowArchived(false);
    if (previousSessionId)
      writeSession(practiceKey(prefix + previousSessionId), null);
    setCreating(false);
    setGardenId(gid);
  }
  function changeGame(gid: string, game: Game) {
    if (owner.current !== gid) return;
    try {
      commit(updateGarden(latest.current, gid, game));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this garden.");
    }
  }
  function saveList(title: string, words: Game["words"], destination?: string) {
    if (!editingList) return;
    const { game, id: gid } = editingList;
    if (destination) {
      const gardener = family.profiles.find((p) => p.id === destination);
      if (!gardener) throw new Error("Choose a gardener.");
      commit(copyList(latest.current, words, destination, title, id()));
      setNotice(`Copied “${title}” to ${gardener.name}’s gardens.`);
    } else {
      const revised = game.harvest
        ? { ...game, title }
        : reviseList(game, words, title);
      commit(updateGarden(latest.current, gid, revised));
      const key = practiceKey(prefix + gid);
      const session = recoverPractice(readSession(key), false);
      const peeked =
        session.helpedWord === null
          ? undefined
          : game.words[session.helpedWord];
      const index = revised.words.findIndex((w) => w.text === peeked?.text);
      writeSession(key, { ...session, helpedWord: index < 0 ? null : index });
      setNotice(`Updated “${title}”.`);
    }
    setQuery("");
  }
  function deleteGarden(gid: string) {
    const garden = owned.find((g) => g.id === gid && g.archived);
    if (
      !garden ||
      !window.confirm(
        `Permanently delete “${garden.game.title}” and its progress for ${profile?.name}? Rewards stay. This can’t be undone. Export a backup first if you want to keep it.`,
      )
    )
      return;
    commit(removeArchivedGarden(latest.current, gid));
    writeSession(practiceKey(prefix + gid), null);
    setQuery("");
    setNotice("Garden deleted. Your farm rewards are safe.");
  }
  async function exportFamily() {
    setBackupBusy(true);
    try {
      const help = (await entries())
        .filter(
          ([k, v]) =>
            typeof k === "string" &&
            k.startsWith("word-garden-word-help-v1:") &&
            validHelp(v, (v as ApprovedHelp).word),
        )
        .map(([, v]) => v);
      download(
        {
          format: "word-garden-family",
          version: 1,
          family: latest.current,
          wordHelp: help,
        },
        "word-garden-family.json",
      );
    } catch {
      download(
        {
          format: "word-garden-family",
          version: 1,
          family: latest.current,
          wordHelp: [],
        },
        "word-garden-family.json",
      );
      setError(
        "Gardens were exported, but saved word help could not be included.",
      );
    } finally {
      setBackupBusy(false);
    }
  }
  async function restore(file?: File) {
    if (!file) return;
    setBackupBusy(true);
    setError("");
    try {
      if (file.size > 50000000) throw new Error("Choose a backup under 50 MB.");
      const value: unknown = JSON.parse(await file.text());
      if (validGame(value)) {
        if (!profile)
          throw new Error(
            "Choose a gardener first, then import this garden backup.",
          );
        createGarden(value);
        return;
      }
      const envelope = value as {
        format?: string;
        version?: number;
        family?: unknown;
        wordHelp?: unknown;
      };
      let restored: Family;
      let help: ApprovedHelp[] = [];
      if (validFamily(value)) restored = value;
      else {
        if (
          envelope?.format !== "word-garden-family" ||
          envelope.version !== 1 ||
          !validFamily(envelope.family) ||
          !Array.isArray(envelope.wordHelp) ||
          envelope.wordHelp.length > 10000
        )
          throw new Error("This is not a valid family backup.");
        restored = envelope.family;
        help = envelope.wordHelp;
        if (
          !help.every(
            (v) => v && typeof v.word === "string" && validHelp(v, v.word),
          )
        )
          throw new Error("The word help in this backup is invalid.");
      }
      if (
        !window.confirm(
          `Replace all gardeners and gardens ${account ? "in this family account" : "on this device"} with this backup? Export your current family first if you want to keep it.`,
        )
      )
        return;
      leave();
      await writes.catch(() => {});
      const cloud = sync.current;
      await setMany([
        ...(!cloud ? [[FAMILY_KEY, restored] as [string, Family]] : []),
        ...help.map((h) => [helpKey(h.word), h] as [string, ApprovedHelp]),
      ]);
      if (cloud) await cloud.change(restored);
      revision.current++;
      latest.current = restored;
      setFamily(restored);
      setFatal("");
      setProfileId(null);
      if (!cloud) setSaved("Saved on this device");
      setNotice("Family backup restored.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the backup.");
    } finally {
      setBackupBusy(false);
      if (backupInput.current) backupInput.current.value = "";
    }
  }
  const plants = profile ? lifetimePlants(family, profile) : 0;
  const owned = family.gardens.filter((g) => g.profileId === profileId),
    editingList = owned.find((g) => g.id === listAction?.id),
    collection = owned.filter((g) => g.archived === archived),
    visible = collection.filter((g) => matchesList(g.game, query));
  return (
    <>
      {(selected || creating) && profile ? (
        <App
          key={creating ? `new-${profile.id}` : selected!.id}
          sessionId={prefix + (creating ? `new-${profile.id}` : selected!.id)}
          game={selected?.game ?? demo}
          onGameChange={(game) => {
            if (selected) changeGame(selected.id, game);
          }}
          onCreateGarden={createGarden}
          profile={profile}
          plants={plants}
          onCustomize={() => setWardrobe("farm")}
          onPicnic={() => setWardrobe("picnic")}
          onSwitch={picker}
          onBack={leave}
          initialEditor={creating}
          saved={saved}
          storageError={error}
          naturalVoice={naturalVoice}
          pronunciations={family.pronunciations}
          signedIn={!!account}
          onPronunciation={async (word, sound) => {
            await commit(setPronunciation(latest.current, word, sound), true);
          }}
        />
      ) : (
        <main
          className={
            profile ? "family-shell collection" : "family-shell picker"
          }
        >
          <header className="family-header">
            <button
              type="button"
              className="family-brand"
              onClick={picker}
              aria-label="Word Garden home"
            >
              <Wordmark />
            </button>
            {profile && (
              <button
                className="button button-light button-small"
                onClick={picker}
              >
                Switch gardener
              </button>
            )}
          </header>
          {!loaded ? (
            <div className="family-empty">
              <h1>Opening your gardens…</h1>
            </div>
          ) : (
            <>
              {fatal && (
                <p className="family-error" role="alert">
                  {fatal}
                </p>
              )}
              {error && (
                <p className="family-error" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="family-status" role="status">
                  {notice}
                </p>
              )}
              {!fatal && !profile ? (
                <>
                  <section className="family-intro">
                    {!family.profiles.length && (
                      <div className="welcoming-crew">
                        <ProfileAvatar avatar="bunny" size={82} />
                        <ProfileAvatar avatar="fox" size={100} />
                        <ProfileAvatar avatar="frog" size={82} />
                      </div>
                    )}
                    <h1>Who’s ready to spell?</h1>
                    <p>
                      {family.profiles.length
                        ? "Choose your gardener to play."
                        : "Spell words and watch your garden grow."}
                    </p>
                    <section className="profile-grid" aria-label="Gardeners">
                      {family.profiles.map((p) => {
                        const gardens = family.gardens.filter(
                          (g) => g.profileId === p.id && !g.archived,
                        );
                        return (
                          <button
                            type="button"
                            className="profile-card"
                            key={p.id}
                            onClick={() => chooseProfile(p.id)}
                            aria-label={`Open ${p.name}'s gardens`}
                          >
                            <ProfileAvatar
                              avatar={p.avatar}
                              look={p.look ?? original}
                              size={104}
                            />
                            <h2 className="profile-card-name">{p.name}</h2>
                            <p className="profile-card-tagline">
                              {gardens.length}{" "}
                              {gardens.length === 1 ? "garden" : "gardens"}
                            </p>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className={
                          family.profiles.length
                            ? "profile-card profile-add"
                            : "button button-primary first-gardener"
                        }
                        disabled={family.profiles.length >= 30}
                        onClick={() => editProfile(null)}
                      >
                        <span className="profile-plus" aria-hidden="true">
                          +
                        </span>
                        <strong>Add a gardener</strong>
                      </button>
                    </section>
                  </section>
                </>
              ) : !fatal && profile ? (
                <>
                  <section className="family-toolbar">
                    <div className="family-person">
                      <ProfileAvatar
                        avatar={profile.avatar}
                        look={profile.look ?? original}
                        size={88}
                      />
                      <div>
                        <h1>{profile.name}’s gardens</h1>
                        <p>
                          {plants
                            ? `${plants} ${plants === 1 ? "plant" : "plants"} grown so far`
                            : "Grow plants to unlock farm rewards."}
                        </p>
                      </div>
                    </div>
                    <div className="family-actions">
                      <button
                        className="button button-light"
                        onClick={() => setWardrobe("farm")}
                      >
                        My farm
                      </button>
                      <button
                        className="button button-primary"
                        onClick={() => {
                          leave();
                          setCreating(true);
                        }}
                      >
                        New garden
                      </button>
                    </div>
                  </section>
                  <div className="family-subnav">
                    <button
                      className="text-button"
                      onClick={() => editProfile(profile.id)}
                    >
                      Edit name & picture
                    </button>
                    <button
                      className="text-button"
                      onClick={() => {
                        setQuery("");
                        setNotice("");
                        setShowArchived((v) => !v);
                      }}
                    >
                      {archived
                        ? "Show my gardens"
                        : `Saved away (${owned.filter((g) => g.archived).length})`}
                    </button>
                  </div>
                  {collection.length > 0 && (
                    <div className="garden-search">
                      <label className="sr-only" htmlFor="garden-search">
                        Find a garden or spelling word
                      </label>
                      <input
                        id="garden-search"
                        type="search"
                        placeholder="Find a garden or spelling word"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setNotice("");
                        }}
                      />
                      {query && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setQuery("");
                            document.getElementById("garden-search")?.focus();
                          }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                  {editingList && listAction && (
                    <ListEditor
                      garden={editingList}
                      profiles={family.profiles}
                      copying={listAction.copying}
                      onClose={() => setListAction(null)}
                      onSave={saveList}
                    />
                  )}
                  {collection.length > 0 && !visible.length ? (
                    <p role="status" className="family-empty">
                      No matching gardens. Try another word or clear the search.
                    </p>
                  ) : !visible.length ? (
                    <section className="family-empty">
                      <div className="crop-line">
                        <Crop index={0} size={64} />
                        <Crop index={7} size={80} />
                        <Crop index={3} size={64} />
                      </div>
                      <h2>
                        {archived
                          ? "No gardens saved away."
                          : "Your first garden starts here."}
                      </h2>
                      <p>
                        {archived
                          ? "You can save older gardens away without deleting them."
                          : "Add your school words or try a practice list."}
                      </p>
                      {!archived && (
                        <div className="family-actions">
                          <button
                            className="button button-primary"
                            onClick={() => setCreating(true)}
                          >
                            Add my words
                          </button>
                          <button
                            className="button button-light"
                            onClick={() =>
                              createGarden(newGame(demo.words, demo.title))
                            }
                          >
                            Try a practice garden
                          </button>
                        </div>
                      )}
                    </section>
                  ) : (
                    <section
                      className="family-gardens"
                      aria-label="Saved gardens"
                    >
                      {visible.map((g) => (
                        <article className="family-garden-card" key={g.id}>
                          <div className="family-garden-scene">
                            <Garden
                              total={g.game.words.length}
                              grown={g.game.grown}
                              missed={g.game.missed}
                              plants={plants}
                              look={profile.look}
                            />
                          </div>
                          <div className="family-garden-body">
                            <h2>{g.game.title}</h2>
                            <p>
                              {g.game.grown.length} of {g.game.words.length}{" "}
                              {g.game.words.length === 1 ? "word" : "words"}{" "}
                              grown ·{" "}
                              {g.game.harvest
                                ? "Missed words"
                                : `Round ${g.game.round}`}
                              {!!g.game.missed?.length &&
                                ` · ${g.game.missed.length} to retry`}
                            </p>
                            <button
                              className="button button-primary"
                              onClick={() => {
                                setNotice("");
                                setGardenId(g.id);
                                setCreating(false);
                              }}
                            >
                              {g.game.queue.length === 0
                                ? "View garden"
                                : g.game.attempts
                                  ? "Continue"
                                  : "Start spelling"}
                            </button>
                            <div
                              className={
                                g.archived
                                  ? "family-card-actions archived-actions"
                                  : "family-card-actions"
                              }
                            >
                              <button
                                className="text-button"
                                onClick={() =>
                                  setListAction({ id: g.id, copying: false })
                                }
                              >
                                Edit list
                              </button>
                              <button
                                className="text-button"
                                onClick={() =>
                                  setListAction({ id: g.id, copying: true })
                                }
                              >
                                Copy list
                              </button>
                              <button
                                className="text-button"
                                onClick={() => {
                                  setQuery("");
                                  setNotice("");
                                  commit(
                                    setArchived(
                                      latest.current,
                                      g.id,
                                      !g.archived,
                                    ),
                                  );
                                }}
                              >
                                {g.archived ? "Bring back" : "Save away"}
                              </button>
                              {g.archived && (
                                <button
                                  className="text-button family-delete"
                                  onClick={() => deleteGarden(g.id)}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      ))}
                    </section>
                  )}
                </>
              ) : null}
              <footer className="family-footer">
                {canSignIn && (
                  <FamilyAccount
                    account={account}
                    saved={saved}
                    fatal={!!fatal}
                    beforeLogout={async () => {
                      await writes.catch(() => {});
                      await sync.current?.flush();
                    }}
                    resolve={async (useCloud) => {
                      await writes;
                      const value = await sync.current!.resolve(useCloud);
                      if (useCloud) {
                        picker();
                        setFamily(value);
                        latest.current = value;
                      }
                    }}
                  />
                )}
                <details>
                  <summary>Grown-up tools</summary>
                  <p className="field-help">
                    {account
                      ? "Gardens sync to your family account."
                      : "Gardens stay on this device while signed out."}{" "}
                    Anyone using this device can open the visible profiles.
                    Voice settings and word help are shared on this device.
                  </p>
                  <div className="family-actions">
                    <button
                      type="button"
                      className="button button-light"
                      disabled={backupBusy || !!fatal}
                      onClick={() => void exportFamily()}
                    >
                      Export family backup
                    </button>
                    <button
                      type="button"
                      className="button button-light"
                      disabled={backupBusy || (!!account && !!fatal)}
                      onClick={() => backupInput.current?.click()}
                    >
                      Import backup
                    </button>
                    {profile && (
                      <button
                        type="button"
                        className="text-button family-delete"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete ${profile.name} and all ${owned.length} of their gardens? This cannot be undone. Export a family backup first if you want to keep them.`,
                            )
                          ) {
                            commit(removeProfile(latest.current, profile.id));
                            picker();
                          }
                        }}
                      >
                        Delete {profile.name}’s profile
                      </button>
                    )}
                  </div>
                  <input
                    hidden
                    ref={backupInput}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void restore(e.target.files?.[0])}
                  />
                </details>
                {!fatal && <span role="status">{saved}</span>}
              </footer>
            </>
          )}
        </main>
      )}
      {wardrobe && profile && (
        <Wardrobe
          profile={profile}
          plants={plants}
          startAtPicnic={wardrobe === "picnic"}
          chooseBuddy={(buddy) => {
            const family = latest.current;
            commit({
              ...family,
              profiles: family.profiles.map((p) =>
                p.id === profile.id ? { ...p, buddy } : p,
              ),
            });
          }}
          share={(index) => {
            const next = sharePicnic(latest.current, profile.id, index);
            if (next !== latest.current) commit(next);
          }}
          close={() => setWardrobe(null)}
          save={(look) => {
            const family = latest.current;
            commit({
              ...family,
              profiles: family.profiles.map((p) =>
                p.id === profile.id
                  ? { ...p, plants: lifetimePlants(family, p), look }
                  : p,
              ),
            });
            setWardrobe(null);
          }}
        />
      )}
      {editing !== undefined && (
        <dialog
          ref={dialog}
          className="family-dialog"
          aria-labelledby="profile-title"
          onCancel={() => setEditing(undefined)}
        >
          <form onSubmit={saveProfile}>
            <h2 id="profile-title">
              {editing ? "Edit your gardener" : "Make your gardener"}
            </h2>
            <label htmlFor="profile-name">Nickname</label>
            <input
              autoFocus
              id="profile-name"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What should we call you?"
              autoComplete="off"
            />
            <fieldset className="avatar-fieldset">
              <legend>Choose your picture</legend>
              <div className="avatar-grid">
                {AVATARS.map((value) => (
                  <button
                    type="button"
                    className="avatar-grid-button"
                    aria-label={value}
                    aria-pressed={avatar === value}
                    key={value}
                    onClick={() => setAvatar(value)}
                  >
                    <ProfileAvatar avatar={value} size={64} />
                    <span>{value}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {dialogError && (
              <p className="family-error" role="alert">
                {dialogError}
              </p>
            )}
            <div className="family-actions">
              <button
                type="button"
                className="button button-light"
                onClick={() => setEditing(undefined)}
              >
                Cancel
              </button>
              <button className="button button-primary" type="submit">
                Save gardener
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
