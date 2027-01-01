import { createWorker, OEM, PSM } from "tesseract.js";
import { extractOcrCandidates } from "./ocrWords";
import { isEnglishWord } from "./ocrDictionary";

// One worker per batch. Android supplies text from ML Kit. Browsers reuse a
// single local English recognizer for all the pages, with no remote API.
let engine: Awaited<ReturnType<typeof createWorker>> | undefined;
async function recognize(blob: Blob) {
  if (!engine) {
    const base = new URL(
      `${import.meta.env.BASE_URL}ocr/`,
      self.location.origin,
    ).href;
    engine = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: base + "worker.min.js",
      corePath: base,
      langPath: base,
      gzip: true,
      logger: (m) => {
        if (m.status === "recognizing text")
          self.postMessage({ type: "progress", progress: m.progress });
      },
    });
    await engine.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      preserve_interword_spaces: "1",
    });
  }
  // Deskew photographed lists. If sparse layout detection struggles,
  // retry the crop as a single text block and keep the more confident pass.
  const scan = async () =>
    (await engine!.recognize(blob, { rotateAuto: true }, { text: true })).data;
  const first = await scan();
  if (first.text.trim() && first.confidence >= 70) return first;
  await engine.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  try {
    const second = await scan();
    return second.text.trim() &&
      (!first.text.trim() || second.confidence > first.confidence)
      ? second
      : first;
  } finally {
    await engine.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
  }
}

self.onmessage = async ({
  data,
}: MessageEvent<{ blob: Blob } | { text: string }>) => {
  try {
    const { text, confidence } =
      "text" in data
        ? { text: data.text, confidence: null }
        : await recognize(data.blob);
    self.postMessage({
      type: "result",
      text,
      confidence,
      candidates: extractOcrCandidates(text, isEnglishWord),
    });
  } catch {
    await engine?.terminate();
    engine = undefined;
    self.postMessage({
      type: "error",
      message: "Could not read the words. Try a clearer picture.",
    });
  }
};
