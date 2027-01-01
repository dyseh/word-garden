import type { OcrCandidate } from "./ocrWords";

export type Page = {
  file: File;
  rotation: number;
  crop: { left: number; top: number; right: number; bottom: number };
};
export const whole = { left: 0, top: 0, right: 100, bottom: 100 };

export async function drawPage(page: Page, preview = false) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(page.file.type))
    throw new Error("Choose a JPG, PNG or WebP photo.");
  if (page.file.size > 20 * 1024 * 1024)
    throw new Error("Choose a photo smaller than 20 MB.");
  const bitmap = await createImageBitmap(page.file, {
    imageOrientation: "from-image",
  });
  try {
    if (bitmap.width * bitmap.height > 40000000)
      throw new Error("Resize this photo below 40 megapixels.");
    const swap = page.rotation % 180 !== 0;
    const width = swap ? bitmap.height : bitmap.width;
    const height = swap ? bitmap.width : bitmap.height;
    const { left, top, right, bottom } = preview ? whole : page.crop;
    const w = (width * (right - left)) / 100;
    const h = (height * (bottom - top)) / 100;
    if (Math.min(w, h) < 20)
      throw new Error("Select a larger area around the words.");
    // Scale the cropped region, not the entire page, so small print stays legible.
    const scale = Math.min(
      preview ? 1 : 2,
      (preview ? 900 : 2400) / Math.max(w, h),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.translate(width * (0.5 - left / 100), height * (0.5 - top / 100));
    ctx.rotate((page.rotation * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    return canvas;
  } finally {
    bitmap.close();
  }
}

export type Scan = {
  text: string;
  confidence: number | null;
  candidates: OcrCandidate[];
};
let request = 0;
export function readPage(
  canvas: HTMLCanvasElement,
  worker: Worker,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  return new Promise<Scan>((resolve, reject) => {
    if (signal.aborted) return reject(new Error("Stopped"));
    const id = String(++request);
    const timer = window.setTimeout(
      () => fail("Reading took too long. Try a tighter crop."),
      120000,
    );
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("gardenread", receive);
      signal.removeEventListener("abort", abort);
      worker.onmessage = worker.onerror = null;
    }
    function fail(message: string) {
      cleanup();
      reject(new Error(message));
    }
    function abort() {
      fail("Stopped");
    }
    function receive(event: Event) {
      const data = (event as CustomEvent).detail;
      if (data.id !== id) return;
      if (typeof data.text !== "string")
        return fail("Could not read this photo.");
      worker.postMessage({ text: data.text });
    }
    signal.addEventListener("abort", abort);
    worker.onerror = () => fail("Could not start the photo reader.");
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") progress(data.progress);
      else if (data.type === "error") fail(data.message);
      else {
        cleanup();
        resolve(data);
      }
    };
    try {
      if (window.GardenReader) {
        window.addEventListener("gardenread", receive);
        window.GardenReader.read(
          id,
          canvas.toDataURL("image/jpeg", 0.96).split(",")[1],
        );
      } else {
        canvas.toBlob((blob) => {
          if (signal.aborted) return;
          if (blob) worker.postMessage({ blob });
          else fail("Could not prepare the photo.");
        }, "image/png");
      }
    } catch {
      fail("Could not open the text reader.");
    }
  });
}
