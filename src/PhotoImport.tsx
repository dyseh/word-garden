import { useEffect, useRef, useState } from "react";
import {
  MAX_OCR_CANDIDATES,
  photoAdditions,
  type OcrCandidate,
} from "./ocrWords";
import { drawPage, readPage, whole, type Page } from "./photoReader";
import "./photoImport.css";

export default function PhotoImport({
  list,
  onAdd,
}: {
  list: string;
  onAdd: (words: string[]) => void;
}) {
  const [pages, setPages] = useState<Page[]>([]);
  const [index, setIndex] = useState(0);
  const page = pages[index];
  const crop = page?.crop ?? whole;
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [candidates, setCandidates] = useState<OcrCandidate[] | null>(null);
  const [raw, setRaw] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const batch = useRef<AbortController | null>(null);
  const file = page?.file,
    rotation = page?.rotation;
  useEffect(() => () => batch.current?.abort(), []);
  useEffect(() => {
    setPreviewError("");
    if (!file || candidates) {
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    drawPage({ file, rotation, crop: whole }, true)
      .then((source) => {
        const canvas = preview.current;
        if (!current || !canvas) return;
        canvas.width = source.width;
        canvas.height = source.height;
        canvas.getContext("2d")!.drawImage(source, 0, 0);
      })
      .catch((e) => {
        if (current)
          setPreviewError(
            e instanceof Error ? e.message : "Could not open photo.",
          );
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [file, rotation, candidates]);

  function changePage(change: Partial<Page>) {
    setPages(pages.map((p, i) => (i === index ? { ...p, ...change } : p)));
  }
  function setCrop(next: Page["crop"] | ((c: Page["crop"]) => Page["crop"])) {
    changePage({ crop: typeof next === "function" ? next(crop) : next });
  }
  function resetReview() {
    setStatus("");
    setError("");
    setConfirmed(false);
    setCandidates(null);
    setRaw("");
  }
  function select(files: FileList | null) {
    if (!files?.length) return;
    const added = Array.from(files, (file) => ({
      file,
      rotation: 0,
      crop: whole,
    }));
    resetReview();
    setPages([...pages, ...added]);
    setIndex(pages.length);
  }
  function remove() {
    resetReview();
    setPages(pages.filter((_, i) => i !== index));
    setIndex(Math.max(0, Math.min(index, pages.length - 2)));
  }
  function stop() {
    batch.current?.abort();
    setBusy(false);
    setStatus("Stopped. Your photos and typed words are unchanged.");
  }
  async function recognize() {
    const controller = new AbortController();
    const { signal } = controller;
    batch.current = controller;
    resetReview();
    setProgress(0);
    setBusy(true);
    const results = new Map<string, OcrCandidate>();
    const detected: string[] = [];
    const warnings: string[] = [];
    let worker: Worker | undefined;
    try {
      for (const [i, p] of pages.entries()) {
        const label = `Photo ${i + 1}`;
        setStatus(`Reading photo ${i + 1} of ${pages.length}…`);
        setProgress(i / pages.length);
        try {
          const source = await drawPage(p);
          if (signal.aborted) return;
          worker ??= new Worker(new URL("./ocr.worker.ts", import.meta.url), {
            type: "module",
          });
          const scan = await readPage(source, worker, signal, (part) =>
            setProgress((i + part) / pages.length),
          );
          if (signal.aborted) return;
          detected.push(
            pages.length > 1 ? `${label}\n${scan.text}` : scan.text,
          );
          if (!scan.candidates.length)
            warnings.push(
              `${label}: no words found. Check the crop or use a clearer photo.`,
            );
          else if (scan.confidence !== null && scan.confidence < 70)
            warnings.push(`${label}: check for blurry words.`);
          if (scan.candidates.length === MAX_OCR_CANDIDATES)
            warnings.push(
              `${label}: only the first ${MAX_OCR_CANDIDATES} results are shown.`,
            );
          for (const row of scan.candidates) {
            const key = row.text.toLowerCase();
            if (results.has(key)) continue;
            if (results.size >= MAX_OCR_CANDIDATES) {
              warnings.push(
                `${label}: review limited to ${MAX_OCR_CANDIDATES} different words. Scan fewer photos at once.`,
              );
              break;
            }
            results.set(key, row);
          }
        } catch (e) {
          if (signal.aborted) return;
          worker?.terminate();
          worker = undefined;
          warnings.push(
            `${label}: ${e instanceof Error ? e.message : "Could not read."}`,
          );
        }
      }
      setRaw(detected.join("\n\n"));
      setCandidates([...results.values()]);
      setStatus(
        `Read ${pages.length} ${pages.length === 1 ? "photo" : "photos"}. Found ${results.size} ${results.size === 1 ? "word" : "different words"}.`,
      );
      setError(warnings.join(" "));
    } finally {
      worker?.terminate();
      if (!signal.aborted) setBusy(false);
    }
  }

  function update(i: number, change: Partial<OcrCandidate>) {
    setCandidates(
      (rows) =>
        rows?.map((row, j) => (i === j ? { ...row, ...change } : row)) ?? null,
    );
    setConfirmed(false);
  }

  let additions: string[] = [];
  let selectionError = "";
  if (candidates?.length) {
    try {
      additions = photoAdditions(list, candidates);
    } catch (e) {
      selectionError =
        e instanceof Error ? e.message : "Check the selected words.";
    }
  }
  function add() {
    onAdd(additions);
    resetReview();
    setPages([]);
    setIndex(0);
    setStatus(
      `${additions.length} ${additions.length === 1 ? "word" : "words"} added to your list.`,
    );
  }
  function point(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)),
    };
  }
  const selected = candidates?.filter((c) => c.selected).length ?? 0;
  return (
    <section className="photo-import" aria-labelledby="photo-heading">
      <div className="photo-title">
        <h3 id="photo-heading">Add photos</h3>
        <span className="photo-local">On device</span>
      </div>
      <p className="field-help">
        Choose one or more printed lists. Photos stay on this device.
      </p>
      {window.GardenReader && (
        <details className="reader-info">
          <summary>About Google ML Kit</summary>
          <p className="field-help">
            Text recognition works offline. ML Kit sends usage and performance
            metrics to Google, not your photos or recognized text.
          </p>
        </details>
      )}
      <input
        ref={fileInput}
        id="word-photo"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          select(e.target.files);
          e.target.value = "";
        }}
      />
      {!page && (
        <button
          type="button"
          className="button button-light button-full"
          onClick={() => fileInput.current?.click()}
        >
          Choose photos
        </button>
      )}
      {page && !candidates && (
        <>
          {pages.length > 1 && (
            <div className="photo-nav">
              <button
                type="button"
                className="text-button"
                disabled={busy || !index}
                onClick={() => setIndex(index - 1)}
              >
                Previous
              </button>
              <strong aria-live="polite">
                Photo {index + 1} of {pages.length}
              </strong>
              <button
                type="button"
                className="text-button"
                disabled={busy || index === pages.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                Next
              </button>
            </div>
          )}
          {loading && <p role="status">Opening photo…</p>}
          {previewError && (
            <p role="alert" className="notice">
              {previewError}
            </p>
          )}
          <div
            className="photo-preview"
            hidden={loading || !!previewError}
            onPointerDown={(e) => {
              if (busy || loading) return;
              pointer.current = point(e);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!pointer.current || busy) return;
              const p = point(e),
                a = pointer.current;
              setCrop({
                left: Math.min(a.x, p.x),
                right: Math.max(a.x, p.x),
                top: Math.min(a.y, p.y),
                bottom: Math.max(a.y, p.y),
              });
            }}
            onPointerUp={() => {
              pointer.current = null;
            }}
            onPointerCancel={() => {
              pointer.current = null;
            }}
          >
            <canvas
              ref={preview}
              aria-label="Photo preview. Drag around the words, or use the crop sliders below."
            />
            <div
              className="crop-overlay"
              style={{
                left: `${crop.left}%`,
                top: `${crop.top}%`,
                width: `${crop.right - crop.left}%`,
                height: `${crop.bottom - crop.top}%`,
              }}
            />
          </div>

          <div className="photo-actions">
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              Add more
            </button>
            <button
              type="button"
              className="text-button"
              disabled={busy || !!previewError}
              onClick={() =>
                changePage({
                  rotation: (page.rotation + 90) % 360,
                  crop: whole,
                })
              }
            >
              Rotate 90°
            </button>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={remove}
            >
              Remove photo
            </button>
          </div>
          <details className="crop-controls">
            <summary>Crop this photo</summary>
            <p className="field-help">
              Drag around the words or use the sliders.
            </p>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => setCrop(whole)}
            >
              Use whole photo
            </button>
            {(["left", "top", "right", "bottom"] as const).map((edge) => (
              <label key={edge}>
                {edge[0].toUpperCase() + edge.slice(1)} edge{" "}
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={busy}
                  value={crop[edge]}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setCrop((c) => ({
                      ...c,
                      [edge]:
                        edge === "left"
                          ? Math.min(value, c.right - 1)
                          : edge === "top"
                            ? Math.min(value, c.bottom - 1)
                            : edge === "right"
                              ? Math.max(value, c.left + 1)
                              : Math.max(value, c.top + 1),
                    }));
                  }}
                />
              </label>
            ))}
          </details>
          {busy ? (
            <>
              <progress
                aria-label="Photo recognition progress"
                max={1}
                value={progress}
              />
              <button
                type="button"
                className="button button-light button-full"
                onClick={stop}
              >
                Stop reading
              </button>
            </>
          ) : (
            <button
              type="button"
              className="button button-primary button-full"
              disabled={loading || (!!previewError && pages.length === 1)}
              onClick={() => void recognize()}
            >
              {pages.length === 1
                ? "Find my words"
                : `Scan all ${pages.length} photos`}
            </button>
          )}
        </>
      )}
      <p className="field-help" role="status">
        {status}
      </p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {candidates && (
        <div className="ocr-review">
          <h3>Check your words</h3>
          <p className="field-help">
            Repeated words count once. Uncheck unwanted words. Headings and
            unfamiliar spellings start unchecked.
          </p>
          <div className="ocr-candidates">
            {candidates.map((candidate, i) => (
              <div
                className={`ocr-row ${candidate.needsReview ? "needs-review" : ""}`}
                key={i}
              >
                <input
                  type="checkbox"
                  aria-label={`Include word ${i + 1}`}
                  checked={candidate.selected}
                  onChange={(e) => update(i, { selected: e.target.checked })}
                />
                <input
                  aria-label={`Detected word ${i + 1}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                  value={candidate.text}
                  maxLength={40}
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(e) => update(i, { text: e.target.value })}
                />
                {candidate.needsReview && (
                  <span title="May be a heading or number, or may have been read wrong">
                    Check
                  </span>
                )}
              </div>
            ))}
          </div>
          <details>
            <summary>Show original detected text</summary>
            <pre>{raw}</pre>
          </details>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I checked these spellings
          </label>
          {selectionError && (
            <p className="notice" role="alert">
              {selectionError}
            </p>
          )}
          {!!selected && !selectionError && !additions.length && (
            <p>These words are already on your list.</p>
          )}
          <button
            type="button"
            disabled={!confirmed || !additions.length || !!selectionError}
            className="button button-primary button-full"
            onClick={add}
          >
            Add {additions.length} new{" "}
            {additions.length === 1 ? "word" : "words"}
          </button>
          <div className="photo-actions">
            <button type="button" className="text-button" onClick={resetReview}>
              Adjust photos and try again
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                resetReview();
                setPages([]);
                setIndex(0);
              }}
            >
              Clear photos
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
