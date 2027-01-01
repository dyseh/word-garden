import { useEffect, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import Garden, { MissMark } from "./Garden";
import PhotoImport from "./PhotoImport";
import { prepareClues, type Clue } from "./autoClues";
import WordHelp from "./WordHelp";
import { skipWord } from "./gardenLists";
import Pronunciation from "./Pronunciation";
import {
  correction,
  retrySound,
  spokenWord,
  type Pronunciations,
} from "./pronunciationRules";
import "./settings.css";
import AnswerFeedback, { Celebration } from "./AnswerFeedback";
import Harvest from "./Harvest";
import { Animal } from "./Farm";
import { original, rewards } from "./rewards";
import ProfileAvatar, { Sprout, Wordmark } from "./ProfileAvatar";
import type { Profile } from "./family";
import { chooseVoice, childFriendlyVoices } from "./voices";
import {
  cancelDeviceSpeech,
  download,
  speakDevice,
  watchVoices,
} from "./device";
import { useNaturalVoice } from "./useNaturalVoice";
import {
  SETTINGS_KEY,
  defaultVoiceSettings,
  isValidVoiceSettings,
  type VoiceSettings,
} from "./voiceSettings";
import { PAUSE_MS, promptSegments } from "./speechPrompt";
import {
  answerGame,
  MAX_WORDS,
  MAX_LIST_LENGTH,
  shuffleQueue,
  missedWords,
  practiceMissed,
  newGame,
  parseWords,
  restartGame,
  retryWord,
  validGame,
  type Game,
} from "./game";
import { createAnswerSounds } from "./answerSounds";
import {
  practiceKey,
  readSession,
  writeSession,
  recoverPractice,
} from "./sessionRecovery";

type Feedback = {
  correct: boolean;
  earned: boolean;
  word: string;
  answer: string;
  wordIndex: number;
};
type Mode = "grow" | "learn";
export default function App({
  sessionId,
  profile,
  plants,
  onCustomize,
  onPicnic,
  onSwitch,
  game,
  onGameChange,
  onCreateGarden,
  onBack,
  initialEditor = false,
  saved,
  storageError,
  naturalVoice,
  pronunciations,
  signedIn,
  onPronunciation,
}: {
  sessionId: string;
  profile: Profile;
  plants: number;
  onCustomize: () => void;
  onPicnic: () => void;
  onSwitch: () => void;
  game: Game;
  onGameChange: (game: Game) => void;
  onCreateGarden: (game: Game) => void;
  onBack: () => void;
  initialEditor?: boolean;
  saved: string;
  storageError: string;
  naturalVoice: ReturnType<typeof useNaturalVoice>;
  pronunciations?: Pronunciations;
  signedIn: boolean;
  onPronunciation: (word: string, sound: string | null) => Promise<void>;
}) {
  const setGame = onGameChange;
  const [recovered] = useState(() =>
    recoverPractice(readSession(practiceKey(sessionId)), initialEditor),
  );
  const [view, setView] = useState<"home" | "editor" | "play">(recovered.view);
  const [mode, setMode] = useState<Mode>(recovered.mode);
  const [answer, setAnswer] = useState("");
  const [answerSounds] = useState(createAnswerSounds);
  const [soundsEnabled, setSoundsEnabled] = useState(recovered.soundsEnabled);
  useEffect(() => () => answerSounds.dispose(), [answerSounds]);
  const [helped, setHelped] = useState(recovered.helpedWord === game.queue[0]);
  const [revealed, setRevealed] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const [studying, setStudying] = useState(recovered.mode === "learn");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState(recovered.title);
  const [list, setList] = useState(recovered.list);
  useEffect(() => {
    writeSession(practiceKey(sessionId), {
      view,
      mode,
      title,
      list,
      soundsEnabled,
      helpedWord: !feedback && helped ? (game.queue[0] ?? null) : null,
    });
  }, [
    sessionId,
    view,
    mode,
    title,
    list,
    soundsEnabled,
    helped,
    feedback,
    game.queue,
  ]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceId, setVoiceId] = useState("");
  const [voiceRate, setVoiceRate] = useState(0.9);
  const [speechEngine, setSpeechEngine] = useState<"device" | "kokoro">(
    "device",
  );
  const [remoteAllowed, setRemoteAllowed] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [heard, setHeard] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [onlineClues, setOnlineClues] = useState(false);
  const [clues, setClues] = useState<Map<string, Clue>>(new Map());
  const currentWord = useRef<string | undefined>(undefined);
  currentWord.current = game.words[game.queue[0]]?.text;
  const [autoPrepare, setAutoPrepare] = useState(false);
  const [settingsReady, setSettingsReady] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const savedSettings = useRef<VoiceSettings>(defaultVoiceSettings);
  const autoStarted = useRef(false);
  function applySettings(value: VoiceSettings) {
    setSpeechEngine(value.engine);
    setVoiceId(value.voiceId);
    setVoiceRate(value.rate);
    setRemoteAllowed(value.remoteAllowed);
    setAutoPrepare(value.autoPrepare);
    setOnlineClues(value.onlineClues === true);
  }
  function openSettings() {
    stopSpeech();
    applySettings(savedSettings.current);
    setSettingsMessage("");
    setPrivacy(true);
  }
  function cancelSettings() {
    if (settingsSaving) return;
    stopSpeech();
    applySettings(savedSettings.current);
    setPrivacy(false);
    setSettingsMessage("Changes cancelled.");
  }
  async function saveSettings() {
    stopSpeech();
    setSettingsSaving(true);
    const value: VoiceSettings = {
      version: 1,
      engine: speechEngine,
      voiceId,
      rate: voiceRate,
      remoteAllowed,
      autoPrepare,
      onlineClues,
    };
    try {
      await set(SETTINGS_KEY, value);
      savedSettings.current = value;
      setSettingsMessage("Settings saved.");
      setPrivacy(false);
      if (value.engine === "kokoro" && value.autoPrepare)
        void naturalVoice.load();
    } catch {
      setSettingsMessage(
        "Settings weren’t saved. Try again, or cancel to keep your old settings.",
      );
    } finally {
      setSettingsSaving(false);
    }
  }
  useEffect(() => {
    let alive = true;
    get(SETTINGS_KEY)
      .then((value) => {
        if (alive && isValidVoiceSettings(value)) {
          savedSettings.current = value;
          applySettings(value);
        }
      })
      .catch(() => {
        if (alive) setSettingsMessage("Voice settings could not be loaded.");
      })
      .finally(() => {
        if (alive) setSettingsReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (settingsReady && !autoStarted.current) {
      autoStarted.current = true;
      if (
        savedSettings.current.engine === "kokoro" &&
        savedSettings.current.autoPrepare
      )
        void naturalVoice.load();
    }
  }, [settingsReady]);

  const input = useRef<HTMLInputElement>(null);
  const speechGeneration = useRef(0);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const privacyDialog = useRef<HTMLDialogElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const practicePanel = useRef<HTMLElement>(null);
  const lastPeeked = useRef<number | null>(recovered.helpedWord);
  useEffect(() => {
    if (privacy) privacyDialog.current?.showModal();
  }, [privacy]);
  const useOnline = savedSettings.current.onlineClues === true;
  useEffect(() => {
    if (!settingsReady || initialEditor) return;
    const controller = new AbortController();
    let active = false;
    function prepare() {
      if (active || controller.signal.aborted) return;
      active = true;
      void prepareClues(
        game.words.map((w) => w.text),
        useOnline,
        controller.signal,
        setClues,
        () => currentWord.current,
      ).finally(() => {
        active = false;
      });
    }
    prepare();
    window.addEventListener("online", prepare);
    return () => {
      controller.abort();
      window.removeEventListener("online", prepare);
    };
  }, [settingsReady, initialEditor, game.words, useOnline]);
  const unlock = feedback?.earned
    ? rewards.find((item) => item.at === plants)
    : undefined;
  const nextReward = rewards.find((item) => item.at > plants);
  const complete = game.queue.length === 0;
  const missedCount = missedWords(game).length;
  const word = game.words[game.queue[0]];
  const availableVoices = childFriendlyVoices(voices, remoteAllowed);
  const voice = chooseVoice(availableVoices, voiceId);
  const isPlaying = view === "play" && (!complete || !!feedback);
  const prefetchKey = JSON.stringify(
    game.queue
      .slice(0, 3)
      .map((i) => promptSegments(spokenWord(game.words[i], pronunciations))),
  );
  useEffect(() => {
    if (
      speechEngine === "kokoro" &&
      naturalVoice.ready &&
      !privacy &&
      view !== "editor"
    )
      naturalVoice.prefetch(JSON.parse(prefetchKey));
  }, [prefetchKey, speechEngine, naturalVoice.status, privacy, view]);
  let previewCount = 0;
  let previewError = "";
  try {
    if (list.trim()) previewCount = parseWords(list).length;
  } catch (cause) {
    if (cause instanceof Error) previewError = cause.message;
  }
  useEffect(() => {
    if (!isPlaying) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const narrow = window.matchMedia("(max-width: 760px)").matches;
    if (narrow || feedback) {
      practicePanel.current?.scrollIntoView({
        block: narrow ? "start" : "nearest",
        behavior: "instant",
      });
    }
    if (feedback) continueButton.current?.focus({ preventScroll: true });
  }, [view, isPlaying, feedback, game.words]);

  useEffect(() => watchVoices(setVoices), []);
  useEffect(() => {
    if (view === "play" && !studying && !feedback) input.current?.focus();
  }, [view, studying, feedback, heard, mode]);
  useEffect(
    () => () => {
      speechGeneration.current++;
      if (speechTimer.current) clearTimeout(speechTimer.current);
      naturalVoice.cancel();
    },
    [],
  );

  function stopSpeech() {
    answerSounds.stop();
    naturalVoice.cancel();
    speechGeneration.current++;
    if (speechTimer.current) clearTimeout(speechTimer.current);
    cancelDeviceSpeech();
    setSpeaking(false);
  }
  function sayWord(
    target = word,
    rate = voiceRate,
    preview = false,
    helperText?: string,
    retry = false,
  ) {
    if (!target) return;
    stopSpeech();
    setSpeechError("");
    const generation = speechGeneration.current;
    const alternative = retry ? retrySound(target, pronunciations) : undefined;
    const segments = helperText
      ? [
          spokenWord({ ...target, sentence: helperText }, pronunciations)
            .sentence,
        ]
      : retry
        ? speechEngine === "device"
          ? [`The word is ${alternative ?? target.text}.`]
          : promptSegments({ text: alternative ?? target.text, sentence: "" })
        : promptSegments(preview ? target : spokenWord(target, pronunciations));
    if (speechEngine === "kokoro") {
      setSpeaking(true);
      void naturalVoice
        .play(
          segments,
          () => {
            if (generation === speechGeneration.current && !preview)
              setHeard(true);
          },
          retry && !alternative,
        )
        .then(() => {
          if (generation === speechGeneration.current) setSpeaking(false);
        })
        .catch((e) => {
          if (
            generation !== speechGeneration.current ||
            e?.message === "Cancelled"
          )
            return;
          setSpeaking(false);
          setSpeechError(
            "The natural voice didn’t play. Try again or pick Device voice in settings.",
          );
        });
      return;
    }
    if (!voice) {
      setSpeechError(
        "No voice is ready. Ask a grown-up for help, or try Look & remember.",
      );
      return;
    }
    setSpeaking(true);
    const speakPart = (index: number) => {
      if (generation !== speechGeneration.current) return;
      if (index >= segments.length) {
        setSpeaking(false);
        return;
      }
      const start = () => {
        if (generation !== speechGeneration.current) return;
        if (speechTimer.current) clearTimeout(speechTimer.current);
        if (index === 0 && !preview) setHeard(true);
      };
      const end = () => {
        if (generation !== speechGeneration.current) return;
        if (speechTimer.current) clearTimeout(speechTimer.current);
        if (index + 1 === segments.length) setSpeaking(false);
        else
          speechTimer.current = setTimeout(
            () => speakPart(index + 1),
            PAUSE_MS,
          );
      };
      const error = () => {
        if (generation !== speechGeneration.current) return;
        stopSpeech();
        setSpeechError(
          "The voice didn’t play. Try again or practice without sound.",
        );
      };
      speechTimer.current = setTimeout(() => {
        if (generation !== speechGeneration.current) return;
        stopSpeech();
        setSpeechError(
          "No sound? Try another voice or practice without sound.",
        );
      }, 6000);
      speakDevice(segments[index], voice, rate, remoteAllowed, {
        start,
        end,
        error,
      });
    };
    speakPart(0);
  }
  function resetPrompt(nextMode: Mode) {
    setDeferred(false);
    setAnswer("");
    setHelped(lastPeeked.current === game.queue[0]);
    setRevealed(false);
    setFeedback(null);
    setStudying(nextMode === "learn");
    setHeard(false);
    setError("");
    setSpeechError("");
  }
  function start(nextMode: Mode) {
    const round =
      game.shuffled || lastPeeked.current !== null ? game : shuffleQueue(game);
    if (round !== game) setGame(round);
    setSettingsMessage("");
    setMode(nextMode);
    resetPrompt(nextMode);
    setView("play");
    if (nextMode === "grow") sayWord(round.words[round.queue[0]]);
    else stopSpeech();
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !word ||
      feedback ||
      !answer.trim() ||
      studying ||
      (mode === "grow" && !heard)
    )
      return;
    stopSpeech();
    const result = answerGame(game, answer, helped);
    if (soundsEnabled) void answerSounds.play(result.correct);
    setFeedback({
      wordIndex: game.queue[0],
      correct: result.correct,
      earned: result.earned,
      word: word.text,
      answer: answer.trim(),
    });
    lastPeeked.current = null;
    setGame(result.game);
  }
  function backToPracticeOptions() {
    stopSpeech();
    setView("home");
    setFeedback(null);
  }
  function switchRound(nextGame: Game) {
    stopSpeech();
    lastPeeked.current = null;
    resetPrompt("grow");
    setGame(nextGame);
    setMode("grow");
    setView("home");
    setSettingsMessage("");
  }
  function backToHarvest() {
    if (!game.harvest) return;
    if (
      !complete &&
      game.attempts &&
      !window.confirm(
        "Leave this review? Your review progress will clear, but your full harvest and rewards will stay saved.",
      )
    )
      return;
    switchRound({ ...game.harvest, title: game.title });
  }
  function restartGarden() {
    const progress = game.grown.length
      ? `${game.grown.length} grown ${game.grown.length === 1 ? "plant" : "plants"}`
      : `${game.attempts} practice ${game.attempts === 1 ? "answer" : "answers"}`;
    if (
      !window.confirm(
        game.harvest
          ? "Restart this review? Your full harvest will stay saved."
          : `Restart “${game.title}”? This clears ${progress} from round ${game.round}. Your word list and garden name will stay the same.`,
      )
    )
      return;
    switchRound(restartGame(game));
    applySettings(savedSettings.current);
    setPrivacy(false);
    setSettingsMessage(
      game.harvest
        ? "Review restarted."
        : "Garden restarted. All words are ready to practice again.",
    );
  }
  function next() {
    stopSpeech();
    resetPrompt(mode);
    if (!complete && mode === "grow") sayWord();
  }
  function tryLater() {
    if (helped || game.queue.length < 2) return;
    const round = skipWord(game);
    stopSpeech();
    resetPrompt(mode);
    setGame(round);
    setDeferred(true);
    if (mode === "grow") sayWord(round.words[round.queue[0]]);
  }
  function tryAgain() {
    if (!feedback || feedback.correct) return;
    const missedWord = game.words[feedback.wordIndex];
    stopSpeech();
    setGame(retryWord(game, feedback.wordIndex));
    resetPrompt(mode);
    // The correction has been shown: keep the existing assisted-answer rule.
    lastPeeked.current = feedback.wordIndex;
    setHelped(true);
    setStudying(false);
    if (mode === "grow") sayWord(missedWord);
  }
  function edit() {
    stopSpeech();
    setError("");
    setTitle("");
    setList("");
    setView("editor");
  }
  function plant(e: React.FormEvent) {
    e.preventDefault();
    try {
      const words = parseWords(list);
      lastPeeked.current = null;
      onCreateGarden(newGame(words, title));
      setTitle("");
      setList("");
      setView("home");
      setError("");
      setFeedback(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check your word list.");
    }
  }
  function backup() {
    download(game, "word-garden-backup.json");
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1_000_000)
        throw new Error("Choose a Word Garden backup under 1 MB.");
      const value: unknown = JSON.parse(await file.text());
      if (!validGame(value))
        throw new Error("This is not a valid Word Garden backup.");
      if (!window.confirm("Add this backup as a new garden for this child?"))
        return;
      stopSpeech();
      onCreateGarden(value);
      setView("home");
      setFeedback(null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read backup.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div
      className={`app-shell ${isPlaying ? "is-playing" : ""} ${complete && !feedback ? "is-complete" : ""}`}
    >
      <a className="sr-only skip-link" href="#main">
        Skip to the garden
      </a>
      <header className="site-header">
        <button
          className="family-brand"
          onClick={initialEditor ? onBack : backToPracticeOptions}
          aria-label="Word Garden home"
        >
          <Wordmark />
        </button>
        <nav className="header-actions" aria-label="Current gardener">
          <button
            className="switch-profile"
            onClick={onSwitch}
            aria-label="Switch gardener"
            title="Switch gardener"
          >
            <ProfileAvatar
              avatar={profile.avatar}
              look={profile.look ?? original}
              size={36}
            />
            <span>{profile.name}</span>
          </button>
          <button className="button button-light button-small" onClick={onBack}>
            My gardens
          </button>
          <button
            className="button button-small button-light"
            disabled={!settingsReady}
            onClick={openSettings}
          >
            For grown-ups
          </button>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {!privacy && settingsMessage && (
          <p className="settings-toast" role="status">
            {settingsMessage}
          </p>
        )}
        {!privacy && speechEngine === "kokoro" && (
          <div className="voice-readiness" role="status">
            {naturalVoice.status === "loading"
              ? naturalVoice.message
              : naturalVoice.ready
                ? naturalVoice.preparing
                  ? "Getting the next words ready…"
                  : `Voice ready · ${naturalVoice.preparedCount} recordings ready`
                : "Load the natural voice to hear words."}
            {!naturalVoice.ready && naturalVoice.status !== "loading" && (
              <button
                type="button"
                className="text-button"
                onClick={() => void naturalVoice.load()}
              >
                Load voice
              </button>
            )}
          </div>
        )}
        {storageError && (
          <div className="notice" role="alert">
            {storageError} <button onClick={backup}>Export backup</button>
          </div>
        )}
        {error && view !== "editor" && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        {view === "editor" ? (
          <section className="editor-layout">
            <div className="panel editor-intro">
              <h1>Plant a new garden</h1>
              <p>Each word you add starts as a little sprout.</p>
              <Garden
                total={previewCount || 6}
                plants={plants}
                look={profile.look}
              />
            </div>
            <form className="panel editor-panel" onSubmit={plant}>
              <label htmlFor="garden-name">Garden name</label>
              <input
                id="garden-name"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Maya’s weekly words"
              />
              <PhotoImport
                list={list}
                onAdd={(words) =>
                  setList((current) =>
                    [current.trim(), ...words].filter(Boolean).join("\n"),
                  )
                }
              />
              <label htmlFor="word-list">Your spelling words</label>
              <p className="field-help" id="list-help">
                Add up to {MAX_WORDS} words. Put each word on a new line, or use
                commas.
              </p>
              <textarea
                id="word-list"
                value={list}
                onChange={(e) => setList(e.target.value)}
                rows={5}
                maxLength={MAX_LIST_LENGTH}
                aria-describedby="list-help"
                placeholder={
                  "sun\nflower\napple\nthere | Put the basket over there."
                }
              />
              <div className="word-preview" aria-live="polite">
                {previewCount
                  ? `${previewCount} ${previewCount === 1 ? "word" : "words"} ready to plant`
                  : previewError || "Type words or add photos above."}
              </div>
              <details className="context-help">
                <summary>Words that sound alike?</summary>
                <p>
                  Add a sentence after a | character, like{" "}
                  <strong>pear | I ate a ripe pear.</strong> The voice reads it
                  aloud without showing the spelling.
                </p>
              </details>
              <p className="field-help">
                Word clues are added automatically.{" "}
                {useOnline
                  ? "Online dictionary is on."
                  : "For online examples, turn on automatic lookups in For grown-ups."}
              </p>
              {error && (
                <p className="notice" role="alert">
                  {error}
                </p>
              )}
              <p className="field-help">
                This adds a new garden. Your other gardens stay saved.
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-light"
                  onClick={() => {
                    if (initialEditor) onBack();
                    else setView("home");
                    setError("");
                  }}
                >
                  Cancel
                </button>
                <button className="button button-primary" type="submit">
                  Plant my garden
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
            <div className="session-bar">
              <h1>{game.title}</h1>
              {isPlaying ? (
                <button
                  className="button button-light button-small"
                  onClick={backToPracticeOptions}
                >
                  Pause practice
                </button>
              ) : (
                <button
                  className="button button-light button-small"
                  onClick={edit}
                >
                  New word list
                </button>
              )}
            </div>
            <div className="play-layout">
              <section className="garden-panel panel" aria-label="Your garden">
                <Garden
                  total={game.words.length}
                  grown={game.grown}
                  missed={game.missed}
                  look={profile.look}
                  plants={plants}
                  celebrating={feedback?.earned}
                />
                <div className="garden-bottom">
                  <div className="growth-label">
                    <Sprout />
                    <strong>
                      {game.grown.length} of {game.words.length}{" "}
                      {game.words.length === 1 ? "word" : "words"} grown
                    </strong>
                    <span>
                      {game.harvest ? "Review" : `Round ${game.round}`}
                    </span>
                  </div>
                  {!!game.missed?.length && (
                    <div className="retry-count" role="status">
                      <MissMark />
                      {game.missed.length}{" "}
                      {game.missed.length === 1 ? "word" : "words"} to retry
                    </div>
                  )}
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label="Words grown"
                    aria-valuenow={game.grown.length}
                    aria-valuemin={0}
                    aria-valuemax={game.words.length}
                  >
                    <div
                      style={{
                        transform: `scaleX(${game.grown.length / game.words.length})`,
                      }}
                    />
                  </div>
                </div>
              </section>
              <section
                ref={practicePanel}
                className="panel practice-panel"
                aria-label="Spelling practice"
              >
                <div className="practice-tools">
                  <span className="practice-mode">
                    {isPlaying
                      ? mode === "grow"
                        ? "Listen & spell"
                        : "Look & remember"
                      : complete
                        ? "My harvest"
                        : "Practice options"}
                  </span>
                  {isPlaying && (
                    <span className="mobile-growth">
                      {game.grown.length} of {game.words.length} grown
                    </span>
                  )}
                  <button
                    type="button"
                    className="text-button"
                    aria-pressed={soundsEnabled}
                    onClick={() => {
                      answerSounds.stop();
                      setSoundsEnabled(!soundsEnabled);
                    }}
                  >
                    Answer sounds: {soundsEnabled ? "on" : "off"}
                  </button>
                </div>
                {feedback ? (
                  <div
                    className={
                      feedback.correct ? "feedback success" : "feedback guiding"
                    }
                  >
                    {feedback.correct && !feedback.earned && (
                      <ProfileAvatar
                        avatar={profile.avatar}
                        look={profile.look ?? original}
                        size={64}
                      />
                    )}
                    <div id="answer-feedback">
                      <AnswerFeedback
                        {...feedback}
                        corrected={!!game.records?.[feedback.wordIndex]?.wrong}
                        buddy={profile.buddy}
                        lastWord={
                          game.queue.length === 1 &&
                          game.queue[0] === feedback.wordIndex
                        }
                        grown={game.grown.length}
                        total={game.words.length}
                      />
                    </div>
                    {unlock && (
                      <p className="farm-unlock" role="status">
                        You unlocked: {unlock.name}!
                      </p>
                    )}
                    <button
                      className="button button-primary button-full"
                      ref={continueButton}
                      aria-describedby="answer-feedback"
                      onClick={next}
                    >
                      {complete
                        ? "See my harvest"
                        : game.queue.length === 1 &&
                            game.queue[0] === feedback.wordIndex
                          ? "Try on my own"
                          : "Next word"}
                    </button>
                    {!feedback.correct && game.queue.length > 1 && (
                      <button className="text-button" onClick={tryAgain}>
                        Practice this word now
                      </button>
                    )}
                  </div>
                ) : complete ? (
                  <div className="complete-state">
                    <Celebration>
                      <ProfileAvatar
                        avatar={profile.avatar}
                        look={profile.look ?? original}
                        size={96}
                      />
                    </Celebration>
                    <h2>
                      {game.harvest
                        ? "Review complete!"
                        : "Your garden is full!"}
                    </h2>
                    <p>
                      You grew{" "}
                      {game.words.length === 1
                        ? "your plant"
                        : `all ${game.words.length} plants`}
                      , {profile.name}!
                    </p>
                    <Harvest game={game} />
                    {missedCount > 0 && (
                      <button
                        className="button button-primary button-full"
                        onClick={() => switchRound(practiceMissed(game))}
                      >
                        Practice {missedCount} missed{" "}
                        {missedCount === 1 ? "word" : "words"}
                      </button>
                    )}
                    <button
                      className={`button button-full ${missedCount ? "button-light" : "button-primary"}`}
                      onClick={
                        game.harvest
                          ? backToHarvest
                          : () =>
                              switchRound(
                                newGame(game.words, game.title, game.round + 1),
                              )
                      }
                    >
                      {game.harvest
                        ? "Back to full harvest"
                        : missedCount
                          ? "Practice all words"
                          : "Practice again"}
                    </button>
                    <button
                      className="button button-full picnic-invite"
                      onClick={onPicnic}
                    >
                      <Animal index={profile.buddy ?? 0} size={36} />
                      Play Farm Picnic
                    </button>
                    <button className="text-button" onClick={onCustomize}>
                      My farm
                    </button>
                    <button className="text-button" onClick={onBack}>
                      My gardens
                    </button>
                  </div>
                ) : view === "home" ? (
                  <div className="start-state">
                    <ProfileAvatar
                      avatar={profile.avatar}
                      look={profile.look ?? original}
                      size={88}
                    />
                    <h2>
                      {game.harvest
                        ? "Practice missed words"
                        : game.attempts
                          ? "Ready to keep growing?"
                          : "Ready to spell?"}
                    </h2>
                    <p>
                      {game.queue.length === 1
                        ? "One word"
                        : `${game.queue.length} words`}{" "}
                      left to grow. Listen to a word or look at it first, then
                      spell it on your own.
                    </p>
                    <button
                      className="button button-primary button-full"
                      onClick={() => start("grow")}
                    >
                      {game.attempts ? "Keep practicing" : "Listen & spell"}
                    </button>
                    <button
                      className="button button-light button-full"
                      onClick={() => start("learn")}
                    >
                      Look & remember
                    </button>
                    {game.harvest && (
                      <button className="text-button" onClick={backToHarvest}>
                        Back to full harvest
                      </button>
                    )}
                    <button
                      className="text-button farm-link"
                      onClick={onCustomize}
                    >
                      My farm{" "}
                      {nextReward &&
                        `· ${nextReward.at - plants} more to unlock ${nextReward.name}`}
                    </button>
                  </div>
                ) : (
                  <div className="active-practice">
                    {deferred && (
                      <p role="status" key={word.text} className="field-help">
                        We’ll come back to that word. No try counted.
                      </p>
                    )}
                    <h2>
                      {mode === "learn" && studying
                        ? "Look at the word."
                        : "Type the word."}
                    </h2>
                    <p>
                      {helped
                        ? "Practice try · You’ll spell this word again on your own."
                        : mode === "grow"
                          ? "Listen, then type what you hear."
                          : studying
                            ? "Look at each letter. Then hide the word and try."
                            : "Type the word you just saw."}
                    </p>
                    {mode === "grow" && (
                      <button
                        className={`listen-button ${speaking ? "is-speaking" : ""}`}
                        disabled={naturalVoice.status === "generating"}
                        onClick={() => sayWord()}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="30"
                          height="30"
                          aria-hidden="true"
                        >
                          <path
                            d="M3 9v6h4l5 4V5L7 9H3zM16 8q5 4 0 8M19 4q9 8 0 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          />
                        </svg>
                        <span>
                          {naturalVoice.status === "generating"
                            ? "Getting the word ready…"
                            : speaking
                              ? "Speaking…"
                              : "Hear again"}
                        </span>
                      </button>
                    )}
                    {mode === "grow" && (
                      <div className="practice-shortcuts">
                        <Pronunciation
                          key={word.text}
                          word={word.text}
                          saved={correction(word.text, pronunciations)}
                          signedIn={signedIn}
                          busy={naturalVoice.status === "generating"}
                          speechError={speechError}
                          onStop={stopSpeech}
                          onRetry={() =>
                            sayWord(word, 0.8, false, undefined, true)
                          }
                          onPreview={(text) =>
                            sayWord({ text, sentence: "" }, voiceRate, true)
                          }
                          onReveal={() => {
                            lastPeeked.current = game.queue[0];
                            setHelped(true);
                          }}
                          onSave={(sound) => onPronunciation(word.text, sound)}
                        />
                        {speechEngine === "device" && (
                          <button
                            type="button"
                            className="text-button"
                            disabled={naturalVoice.status === "generating"}
                            onClick={() => sayWord(word, 0.7)}
                          >
                            Hear it slowly
                          </button>
                        )}
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            openSettings();
                          }}
                        >
                          Voice settings
                        </button>
                      </div>
                    )}
                    <WordHelp
                      key={word.text}
                      word={word}
                      clue={clues.get(word.text)}
                      disabled={naturalVoice.status === "generating"}
                      onStop={stopSpeech}
                      onSpeak={(text) => sayWord(word, voiceRate, true, text)}
                      onReveal={() => {
                        lastPeeked.current = game.queue[0];
                        setHelped(true);
                      }}
                    />
                    {mode === "learn" && studying ? (
                      <>
                        <div className="study-word">{word.text}</div>
                        <button
                          className="button button-primary button-full"
                          onClick={() => setStudying(false)}
                        >
                          Hide word & try
                        </button>
                      </>
                    ) : (
                      <form onSubmit={submit}>
                        <label htmlFor="spelling-answer">Your spelling</label>
                        <input
                          ref={input}
                          id="spelling-answer"
                          value={answer}
                          onChange={(e) => setAnswer(e.target.value)}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          maxLength={60}
                          placeholder="Type the word…"
                          disabled={mode === "grow" && !heard}
                        />
                        <button
                          className="button button-primary button-full"
                          disabled={
                            !answer.trim() || (mode === "grow" && !heard)
                          }
                          type="submit"
                        >
                          Check spelling
                        </button>
                        <button
                          className="text-button peek-button"
                          type="button"
                          onClick={() => {
                            lastPeeked.current = game.queue[0];
                            setHelped(true);
                            setRevealed(!revealed);
                          }}
                        >
                          {revealed ? "Hide the word" : "Need a peek?"}
                        </button>
                        {revealed && (
                          <div className="peek-word">
                            {word.text}
                            <small>You’ll try again without looking.</small>
                          </div>
                        )}
                      </form>
                    )}
                    {game.queue.length > 1 && !helped && (
                      <button
                        type="button"
                        className="text-button try-later"
                        onClick={tryLater}
                      >
                        Try later
                      </button>
                    )}
                    {mode === "grow" && (
                      <>
                        {speechError && (
                          <p className="notice" role="alert">
                            {speechError}
                          </p>
                        )}
                        <button
                          className="text-button"
                          onClick={() => start("learn")}
                        >
                          Practice without sound
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>
      <footer>
        <span className="save-status" role="status">
          {saved}
        </span>
        {view !== "editor" && (
          <button className="text-button" onClick={backup}>
            Export backup
          </button>
        )}
      </footer>
      {privacy && (
        <dialog
          ref={privacyDialog}
          className="privacy-dialog"
          aria-labelledby="privacy-title"
          onCancel={(e) => {
            e.preventDefault();
            cancelSettings();
          }}
        >
          <h2 id="privacy-title">Grown-up corner</h2>
          <p className="field-help">
            Save changes to keep your settings. Cancel keeps your old settings.
            Trying a voice or downloading it happens right away. Cancel won’t
            delete downloaded files.
          </p>
          {settingsMessage && <p role="status">{settingsMessage}</p>}
          <fieldset disabled={settingsSaving} className="settings-fieldset">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={onlineClues}
                onChange={(e) => setOnlineClues(e.target.checked)}
              />
              Look up word clues automatically online
            </label>
            <p className="field-help">
              Allow dictionaryapi.dev to receive words missing from our starter
              set, one by one, plus your IP address. This applies to every
              garden you open on this device. We filter general dictionary
              results, but some may not suit children. Offline clues work either
              way.
            </p>
            {view !== "editor" && (
              <details className="garden-settings">
                <summary>
                  {game.harvest ? "Restart this review" : "Restart this garden"}
                </summary>
                <p className="field-help">
                  {game.harvest
                    ? "Practice the same missed words from the beginning. Your full harvest stays saved."
                    : `Clear the plants and answers from round ${game.round}, then practice the same word list from the beginning. The garden name and words stay saved.`}
                </p>
                <button
                  type="button"
                  className="button button-light button-full restart-garden-button"
                  disabled={!game.attempts && !game.grown.length}
                  onClick={restartGarden}
                >
                  {game.harvest ? "Restart review" : "Restart garden"}
                </button>
                {!game.attempts && !game.grown.length && (
                  <p className="field-help">This garden has not started yet.</p>
                )}
              </details>
            )}
            <details>
              <summary>Restore a garden backup</summary>
              <label htmlFor="restore-garden">
                Choose a Word Garden backup
              </label>
              <input
                id="restore-garden"
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void restore(e.target.files?.[0])}
              />
            </details>
            <div className="voice-settings">
              <label htmlFor="speech-engine">Voice type</label>
              <select
                id="speech-engine"
                value={speechEngine}
                onChange={(e) => {
                  stopSpeech();
                  setSpeechEngine(e.target.value as "device" | "kokoro");
                  setHeard(false);
                  setSpeechError("");
                }}
              >
                <option value="device">Device voice · no extra download</option>
                <option value="kokoro">Natural voice · Kokoro</option>
              </select>
              <p className="field-help">
                The voice says the word, pauses, reads your example sentence,
                then pauses and repeats the word. Each pause is 0.9 seconds.
                Without a sentence, it says the word twice.
              </p>
              {speechEngine === "kokoro" ? (
                <section
                  className="natural-voice-settings"
                  aria-label="Natural voice setup"
                >
                  <strong>Kokoro · Heart voice · US English</strong>
                  <p className="field-help">
                    This voice runs on your device. First use downloads about 92
                    MB plus extra voice files from Hugging Face and other file
                    hosts. Your practice words stay on this device when making
                    speech.
                  </p>
                  <p className="field-help">
                    Saved voice files are reused, but loading still takes a
                    moment. If your device removes the files, they’ll download
                    again. Device voice needs no model download.
                  </p>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={autoPrepare}
                      onChange={(e) => setAutoPrepare(e.target.checked)}
                    />
                    Load this voice when I open the app
                  </label>
                  <p className="field-help">
                    Reuses saved voice files and downloads any that are missing.
                    Gets up to three upcoming words ready on this device.
                  </p>
                  <p role="status">
                    {naturalVoice.message ||
                      (naturalVoice.ready
                        ? "Voice ready."
                        : "Voice not loaded yet.")}
                  </p>
                  {naturalVoice.status === "loading" ? (
                    <>
                      <progress aria-label="Preparing natural voice" />
                      <button
                        type="button"
                        className="button button-light button-full"
                        onClick={() => naturalVoice.cancelDownload()}
                      >
                        Cancel download
                      </button>
                    </>
                  ) : !naturalVoice.ready ? (
                    <button
                      type="button"
                      className="button button-primary button-full"
                      onClick={() => {
                        stopSpeech();
                        void naturalVoice.load();
                      }}
                    >
                      Load natural voice
                    </button>
                  ) : null}
                  {(naturalVoice.status === "generating" ||
                    naturalVoice.status === "playing") && (
                    <button
                      type="button"
                      className="button button-light button-full"
                      onClick={stopSpeech}
                    >
                      Stop voice
                    </button>
                  )}
                </section>
              ) : (
                <>
                  <label htmlFor="voice-select">Reading voice</label>
                  <select
                    id="voice-select"
                    value={voice?.voiceURI ?? ""}
                    onChange={(e) => {
                      stopSpeech();
                      setVoiceId(e.target.value);
                      setHeard(false);
                    }}
                  >
                    {!availableVoices.length && (
                      <option value="">No on-device English voice found</option>
                    )}
                    {availableVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name}
                        {v.localService ? " · on device" : " · online"}
                      </option>
                    ))}
                  </select>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={remoteAllowed}
                      onChange={(e) => {
                        stopSpeech();
                        setRemoteAllowed(e.target.checked);
                        setHeard(false);
                      }}
                    />
                    Allow online voices (grown-up choice)
                  </label>
                  <p className="field-help">
                    Online voices may send words and sentences to your speech
                    provider.
                  </p>
                </>
              )}
              {speechEngine === "device" ? (
                <>
                  {" "}
                  <label htmlFor="voice-rate">Reading speed</label>
                  <select
                    id="voice-rate"
                    value={voiceRate}
                    onChange={(e) => {
                      stopSpeech();
                      setVoiceRate(Number(e.target.value));
                    }}
                  >
                    <option value={0.7}>Slower</option>
                    <option value={0.9}>Steady</option>
                    <option value={1}>Normal</option>
                  </select>
                </>
              ) : (
                <p className="field-help">
                  Kokoro uses normal speed to keep words clear. It still pauses
                  between parts.
                </p>
              )}
              <button
                type="button"
                className="button button-light button-full"
                disabled={speechEngine === "kokoro" && !naturalVoice.ready}
                onClick={() =>
                  sayWord(
                    {
                      text: "sunshine",
                      sentence: "The sunshine helps our garden grow.",
                    },
                    voiceRate,
                    true,
                  )
                }
              >
                Try this voice
              </button>
              {speechError && (
                <p className="notice" role="alert">
                  {speechError}
                </p>
              )}
            </div>

            <p>
              Gardens save on this device. If you sign in, gardeners, word
              lists, practice results, pronunciation corrections and rewards
              also save to your family account. Photos aren’t uploaded.
              {window.GardenReader &&
                " Google ML Kit sends usage and performance metrics to Google."}
            </p>
            <p>
              Sentence and definition edits stay on this device and aren’t
              included in garden backups. Clearing local data can erase your
              work. Export a backup to keep your garden or move it to another
              device.
            </p>
            <p>
              Device voice uses available English voices. Kokoro downloads voice
              files and makes speech on your device. Online voices need your
              permission and may send practice text to their provider. Younger
              children may need help reading the instructions.
            </p>
            <p>
              In Look & remember, children see a word before spelling it. In
              Listen & spell, they hear it. A full garden means they finished a
              round, not that they’ll remember every word later.
            </p>
            <p>This is a test version. It hasn’t been released publicly.</p>
            <div className="form-actions">
              <button
                type="button"
                className="button button-light"
                onClick={cancelSettings}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => void saveSettings()}
              >
                {settingsSaving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </fieldset>
        </dialog>
      )}
    </div>
  );
}
