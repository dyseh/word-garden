import { memo } from "react";
import { Crop, Sprout } from "./ProfileAvatar";
import "./garden.css";
import { Farm } from "./Farm";
import type { Look } from "./rewards";

export function MissMark() {
  return (
    <svg
      className="miss-mark"
      viewBox="0 0 12 12"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path
        fill="currentColor"
        d="M0 0H3V2H5V4H7V2H9V0H12V3H10V5H8V7H10V9H12V12H9V10H7V8H5V10H3V12H0V9H2V7H4V5H2V3H0Z"
      />
    </svg>
  );
}

function Garden({
  total,
  grown = [],
  missed = [],
  plants,
  look,
  celebrating = false,
}: {
  total: number;
  grown?: number[];
  missed?: number[];
  plants?: number;
  look?: Look;
  celebrating?: boolean;
}) {
  // Fit the plot to the clearing. Even a 500-word list gets one plant per word.
  const columns = Math.min(total, Math.ceil(Math.sqrt(total * 1.6)));
  const rows = Math.ceil(total / columns);
  const cell = Math.min(21, 78 / columns, 42 / rows);
  // Plots belong to words; crop varieties follow the order they were earned.
  const crops = new Map(grown.map((id, rank) => [id, rank]));
  const marked = new Set(missed);
  return (
    <div className="garden-scene" aria-hidden="true">
      <Farm plants={plants} look={look} />
      <div
        className="plot"
        style={{
          width: `${cell * columns}%`,
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
        }}
      >
        {Array.from({ length: total }, (_, i) => {
          const rank = crops.get(i);
          return (
            <div className="plant" key={i}>
              {rank !== undefined ? (
                <span
                  className={
                    celebrating && rank === grown.length - 1
                      ? "ripe fresh"
                      : "ripe"
                  }
                >
                  <Crop index={rank} />
                </span>
              ) : marked.has(i) ? (
                <MissMark />
              ) : (
                <Sprout />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default memo(Garden);
