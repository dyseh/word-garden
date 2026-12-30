import { Crop, Sprout } from "./ProfileAvatar";
import "./garden.css";

export default function Garden({
  total,
  grown,
  celebrating = false,
}: {
  total: number;
  grown: number;
  celebrating?: boolean;
}) {
  // Fit the plot to the clearing. Even a 100-word list gets one plant per word.
  const columns = Math.min(total, Math.ceil(Math.sqrt(total * 1.6)));
  const rows = Math.ceil(total / columns);
  const cell = Math.min(21, 78 / columns, 42 / rows);
  return (
    <div className="garden-scene" aria-hidden="true">
      <svg className="horizon" viewBox="0 0 160 40" shapeRendering="crispEdges">
        <path
          fill="#ffcc67"
          d="M119 6h8v1h2v2h2v2h1v8h-1v2h-2v2h-2v1h-8v-1h-2v-2h-2v-2h-1v-8h1V9h2V7h2z"
        />
        <path
          fill="#fffef6"
          d="M14 15h4v-3h4V9h10v3h5v2h5v3H14zm66-5h4V7h7v2h5v3H80z"
        />
        <path
          fill="#a4c7a0"
          d="M0 25h9v-2h11v-2h16v2h9v2h8v3h8v2h33v-2h8v-3h10v-2h11v-2h18v2h9v2h10v15H0z"
        />
        <path
          fill="#85af81"
          d="M0 22h8v2h6v3h9v2h19v2h46v-2h11v-2h14v2h10v2h23v-3h7v-2h7v14H0z"
        />
        <path
          fill="#cedfa1"
          d="M0 31h21v2h20v-2h17v-2h38v2h15v2h20v-2h29v9H0z"
        />
      </svg>
      <div
        className="plot"
        style={{
          width: `${cell * columns}%`,
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
        }}
      >
        {Array.from({ length: total }, (_, i) => (
          <div className="plant" key={i}>
            {i < grown ? (
              <span
                className={
                  celebrating && i === grown - 1 ? "ripe fresh" : "ripe"
                }
              >
                <Crop index={i} />
              </span>
            ) : (
              <Sprout />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
