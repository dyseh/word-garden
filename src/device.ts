// The APK hosts only the packaged game. Browsers keep the normal web APIs.
declare global {
  interface Window {
    GardenReader?: { read(id: string, jpeg: string): void };
    GardenFiles?: { save(name: string, data: string): void };
    GardenSpeech?: {
      voices(): string;
      speak(
        id: string,
        text: string,
        voice: string,
        rate: number,
        online: boolean,
      ): void;
      cancel(): void;
    };
  }
}

export function download(value: unknown, name: string) {
  const json = JSON.stringify(value, null, 2);
  if (window.GardenFiles) return window.GardenFiles.save(name, json);
  const url = URL.createObjectURL(
    new Blob([json], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function watchVoices(update: (voices: SpeechSynthesisVoice[]) => void) {
  const android = window.GardenSpeech;
  const synth = window.speechSynthesis;
  const sync = () =>
    update(android ? JSON.parse(android.voices()) : (synth?.getVoices() ?? []));
  sync();
  if (android) window.addEventListener("gardenvoices", sync);
  else synth?.addEventListener("voiceschanged", sync);
  return () => {
    window.removeEventListener("gardenvoices", sync);
    if (!android) synth?.removeEventListener("voiceschanged", sync);
    cancelDeviceSpeech();
  };
}

let active:
  | { id: string; start: () => void; end: () => void; error: () => void }
  | undefined;
let sequence = 0;

function receive(event: Event) {
  const { id, status } = (event as CustomEvent).detail;
  if (!active || active.id !== id) return;
  if (status === "start") return active.start();
  const callback = status === "end" ? active.end : active.error;
  clearActive();
  callback();
}

function clearActive() {
  active = undefined;
  window.removeEventListener("gardenspeech", receive);
}

export function cancelDeviceSpeech() {
  clearActive();
  if (window.GardenSpeech) window.GardenSpeech.cancel();
  else window.speechSynthesis?.cancel();
}

export function speakDevice(
  text: string,
  voice: SpeechSynthesisVoice,
  rate: number,
  online: boolean,
  callbacks: Omit<NonNullable<typeof active>, "id">,
) {
  if (window.GardenSpeech) {
    active = { id: String(++sequence), ...callbacks };
    window.addEventListener("gardenspeech", receive);
    window.GardenSpeech.speak(active.id, text, voice.voiceURI, rate, online);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = rate;
  utterance.onstart = callbacks.start;
  utterance.onend = callbacks.end;
  utterance.onerror = callbacks.error;
  window.speechSynthesis.speak(utterance);
}
