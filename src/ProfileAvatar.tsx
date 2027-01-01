import type { Look } from "./rewards";
import type { AvatarId } from "./family";

// Each portrait uses the same 20-pixel grid and dark ink.
const portraits = {
  fox: (
    <>
      <path d="M2 2h3v1h2v2h6V3h2V2h3v9h1v3h-2v1h-2v1h-2v1H7v-1H5v-1H3v-1H1v-3h1z" />
      <path fill="#ed8943" d="M3 3h2v1h1v2h8V4h1V3h2v9H3z" />
      <path
        fill="#fff5da"
        d="M3 5h1v1h1v2H3zm14 0h-1v1h-1v2h2zM2 11h4v1h2v1h4v-1h2v-1h4v2h-2v1h-2v1h-2v1H8v-1H6v-1H4v-1H2z"
      />
      <path d="M9 12h2v2H9z" />
    </>
  ),
  bunny: (
    <>
      <path d="M4 1h3v1h1v5h4V2h1V1h3v1h1v7h1v6h-1v1h-2v1H5v-1H3v-1H2V9h1V2h1z" />
      <path
        fill="#fff9e9"
        d="M4 2h3v6h6V2h3v8h1v4h-1v1h-2v1H6v-1H4v-1H3v-4h1z"
      />
      <path
        fill="#efa690"
        d="M5 3h1v5H5zm9 0h1v5h-1zM4 13h2v1H4zm10 0h2v1h-2z"
      />
      <path d="M9 13h2v1H9z" />
    </>
  ),
  cat: (
    <>
      <path d="M2 3h3v1h1v1h1v1h6V5h1V4h1V3h3v12h-2v1h-2v1H6v-1H4v-1H2z" />
      <path
        fill="#a5abc0"
        d="M3 4h2v1h1v2h8V5h1V4h2v10h-2v1h-2v1H7v-1H5v-1H3z"
      />
      <path fill="#fff4db" d="M9 10h2v2h2v3h-1v1H8v-1H7v-3h2z" />
      <path d="M9 13h2v1H9zM1 12h4v1H1zm14 0h4v1h-4z" />
    </>
  ),
  frog: (
    <>
      <path d="M4 4h4v1h1v2h2V5h1V4h4v1h1v1h1v4h1v5h-2v1h-2v1H5v-1H3v-1H1v-5h1V6h1V5h1z" />
      <path
        fill="#9ac85d"
        d="M4 5h4v3h4V5h4v1h1v5h1v3h-2v1h-2v1H6v-1H4v-1H2v-3h1V6h1z"
      />
      <path fill="#fff8dc" d="M4 6h4v4H4zm8 0h4v4h-4z" />
      <path d="M6 12h1v1h6v-1h1v2H6z" />
    </>
  ),
  bear: (
    <>
      <path d="M3 4h4v1h6V4h4v1h1v4h-1v1h1v5h-2v1h-2v1H6v-1H4v-1H2v-5h1V9H2V5h1z" />
      <path
        fill="#bf8959"
        d="M3 5h3v1h8V5h3v3h-2v2h2v4h-2v1h-2v1H7v-1H5v-1H3v-4h2V8H3z"
      />
      <path fill="#f9d79e" d="M8 11h4v1h1v3h-1v1H8v-1H7v-3h1z" />
      <path d="M9 12h2v2H9z" />
    </>
  ),
  owl: (
    <>
      <path d="M2 3h2v1h2v1h8V4h2V3h2v11h-1v2h-2v1H5v-1H3v-2H2z" />
      <path fill="#b17954" d="M3 5h2v1h10V5h2v9h-1v1h-2v1H6v-1H4v-1H3z" />
      <path
        fill="#fff3d4"
        d="M5 7h3v1h1v1h2V8h1V7h3v1h1v1h1v3h-1v1h-1v1h-3v-1H8v1H5v-1H4v-1H3V9h1V8h1z"
      />
      <path fill="#efaf37" d="M9 12h2v3H9z" />
    </>
  ),
  bee: (
    <>
      <path d="M5 2h2v2h1v2h4V4h1V2h2v2h-1v3h2v1h1v2h2v5h-3v1h-2v1H6v-1H4v-1H1v-5h2V8h1V7h2V4H5z" />
      <path
        fill="#ffca4e"
        d="M6 7h8v1h2v2h1v3h-2v1h-2v1H7v-1H5v-1H3v-3h1V8h2zM7 16h6v1H7z"
      />
      <path d="M9 12h2v1H9z" />
      <path fill="#ecae75" d="M5 12h2v1H5zm8 0h2v1h-2z" />
    </>
  ),
  penguin: (
    <>
      <path d="M7 3h6v1h2v1h1v2h1v6h1v3h-3v1H5v-1H2v-3h1V7h1V5h1V4h2z" />
      <path
        fill="#fff8e6"
        d="M6 7h2v1h1v1h2V8h1V7h2v1h1v4h1v2h-1v1h-1v1H6v-1H5v-1H4v-2h1V8h1z"
      />
      <path fill="#ef9a39" d="M8 12h4v2H8z" />
    </>
  ),
};

export default function ProfileAvatar({
  avatar,
  size = 72,
  look,
}: {
  avatar: AvatarId;
  look?: Look;
  size?: number;
}) {
  const eyeY = avatar === "frog" ? 7 : avatar === "bunny" ? 11 : 10;
  return (
    <svg
      className="sprite"
      aria-hidden="true"
      viewBox={look ? "-6 -5 32 32" : "0 0 20 20"}
      width={size}
      fill="#33362e"
      shapeRendering="crispEdges"
    >
      {look && (
        <g>
          <path d="M4 15h12v2h2v5h-2v4h-5v-2H9v2H4v-4H2v-5h2z" />
          <path
            fill={["#619944", "#648bc8", "#f9b73f", "#cb6185"][look.outfit]}
            d="M5 16h10v2h2v3h-2v2H5v-2H3v-3h2z"
          />
          {look.outfit === 1 && (
            <>
              <path fill="#ffdb88" d="M3 17h3v4H3zm11 0h3v4h-3z" />
              <path fill="#294d8a" d="M8 19h4v3H8z" />
            </>
          )}
          {look.outfit === 2 && (
            <path fill="#955b31" d="M9 17h1v6H9zm2 1h1v1h-1zm0 2h1v1h-1z" />
          )}
          {look.outfit === 3 && (
            <path fill="#fff5d6" d="M3 18h14v1H3zm2 3h10v1H5z" />
          )}
        </g>
      )}
      {portraits[avatar]}
      <path transform={`translate(0 ${eyeY})`} d="M6 0h1v2H6zm7 0h1v2h-1z" />
      {look?.hat === 1 && (
        <g fill="#f9c552">
          <path fill="#80502e" d="M4 -1h12v5h4v3H0V4h4z" />
          <path d="M5 0h10v3H5zM1 5h18v1H1z" />
          <path fill="#d85436" d="M5 3h10v2H5z" />
        </g>
      )}
      {look?.hat === 2 && (
        <g>
          <path fill="#9e354d" d="M3 2h2V0h10v2h2v2h4v2H3z" />
          <path fill="#ea6d75" d="M4 2h2V1h8v1h2v2H4z" />
          <path fill="#42744e" d="M9 0v-3h2v1h3v1h-3v1z" />
        </g>
      )}
      {look?.hat === 3 && (
        <g>
          <path fill="#bb7731" d="M3 -2h2l3 3 2-5 2 5 3-3h2v8H3z" />
          <path fill="#ffd54e" d="M4 -1l4 4 2-5 2 5 4-4v6H4z" />
          <path fill="#d24c41" d="M9 2h2v2H9z" />
        </g>
      )}
    </svg>
  );
}

const crops = [
  {
    name: "a carrot",
    art: (
      <>
        <path
          fill="#dd672e"
          d="M2 14h1v-3h1V9h1V7h2V5h4v1h1v1h1v4h-2v1H9v1H7v1H5v1H2z"
        />
        <path fill="#ff9c3d" d="M3 12h1V9h1V7h2V6h3v1h1v3H9v1H7v1H5v1H3z" />
        <path fill="#b64e22" d="M5 8h2v1H5zm3 2h2v1H8z" />
        <path fill="#548842" d="M9 5V2h2v2h1V1h2v3h-1v1h3v2h-4V5z" />
      </>
    ),
  },
  {
    name: "a tomato",
    art: (
      <>
        <path
          fill="#c64733"
          d="M4 4h8v1h2v2h1v5h-2v2h-2v1H5v-1H3v-2H1V7h1V5h2z"
        />
        <path fill="#f3674a" d="M4 5h8v1h1v5h-2v2H5v-1H3v-2H2V7h2z" />
        <path fill="#ffb98b" d="M4 7h2v1H4z" />
        <path fill="#477337" d="M4 3h3V1h2v3h3v1h-2v2H9V6H7v1H5V6h1V5H4z" />
      </>
    ),
  },
  {
    name: "an ear of corn",
    art: (
      <>
        <path fill="#e5a126" d="M6 1h4v1h1v2h1v8H4V4h1V2h1z" />
        <path
          fill="#ffdc62"
          d="M6 2h4v1H6zM5 4h2v2H5zm3 0h2v2H8zM5 7h2v2H5zm3 0h2v2H8z"
        />
        <path
          fill="#4f7e39"
          d="M2 6h2v1h2v2h2v2h1V9h2V7h3v5h-2v2h-2v1H6v-1H4v-2H2z"
        />
        <path fill="#92b84e" d="M2 6h2v1h2v2h2v2h1v3H7v-2H5v-2H3V9H2z" />
      </>
    ),
  },
  {
    name: "a strawberry",
    art: (
      <>
        <path
          fill="#d54443"
          d="M4 4h8v1h2v5h-1v2h-2v2H9v1H7v-1H5v-2H3v-2H2V5h2z"
        />
        <path fill="#f56358" d="M4 5h8v5h-2v2H6v-1H4v-1H3V7h1z" />
        <path fill="#fff1a5" d="M5 7h1v2H5zm5 0h1v2h-1zm-3 3h1v2H7z" />
        <path fill="#507d37" d="M4 2h2v1h1V1h2v2h3v2H9v2H7V5H4z" />
      </>
    ),
  },
  {
    name: "blueberries",
    art: (
      <>
        <path fill="#598443" d="M3 1h4v1h2v2h1V3h4v2h-2v1H6V5H4z" />
        <path
          fill="#424b86"
          d="M4 5h4v1h1V5h4v1h2v5h-2v1h-2v2H9v1H6v-1H4v-2H2v-2H1V7h1V6h2z"
        />
        <path
          fill="#7887cd"
          d="M3 6h4v3H5v1H2V7h1zm7 0h3v1h1v3h-3V9h-1zm-4 4h3v3H6z"
        />
      </>
    ),
  },
  {
    name: "a pumpkin",
    art: (
      <>
        <path fill="#53733a" d="M5 1h3v1h1v4H7V3H5z" />
        <path fill="#c45b26" d="M3 5h3V4h4v1h3v1h2v6h-2v2H3v-2H1V6h2z" />
        <path
          fill="#f78f33"
          d="M3 6h2v6H2V7h1zm4-1h2v8H6V6h1zm4 1h2v1h1v5h-3z"
        />
      </>
    ),
  },
  {
    name: "an eggplant",
    art: (
      <>
        <path
          fill="#603e7f"
          d="M8 4h5v6h-2v2H9v2H7v1H3v-1H1V9h1V8h2V7h2V6h2z"
        />
        <path fill="#9564ae" d="M8 5h3v3H9v2H7v2H2V9h2V8h2V7h2z" />
        <path fill="#527637" d="M12 1h2v2h-1v1h1v3h-2V6h-2V5H7V4h1V3h4z" />
      </>
    ),
  },
  {
    name: "a sunflower",
    art: (
      <>
        <path
          fill="#4b793b"
          d="M7 8h2v4h2v-2h3v3h-2v1H9v1H7v-2H4v-1H2V9h3v1h2z"
        />
        <path fill="#f2b339" d="M7 0h2v2h3v2h2v3h-2v2H9v2H7V9H4V7H2V4h2V2h3z" />
        <path fill="#69432b" d="M6 3h4v1h1v3h-1v1H6V7H5V4h1z" />
      </>
    ),
  },
];

export function cropName(index: number) {
  return crops[index % crops.length].name;
}

export function Crop({
  index,
  size = "100%",
}: {
  index: number;
  size?: number | string;
}) {
  return (
    <svg
      className="sprite"
      width={size}
      aria-hidden="true"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
    >
      {crops[index % crops.length].art}
    </svg>
  );
}

export function Sprout() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      shapeRendering="crispEdges"
    >
      <path
        fill="#264823"
        d="M10 10h4v13h-4zM1 2h9v2h3v3h1v8H6v-2H3v-3H1zM14 6h3V4h7v8h-2v2h-3v2h-6V8h1z"
      />
      <path
        fill="#6DB333"
        d="M3 4h6v2h3v7H7v-2H5V9H3zM16 8h2V6h4v5h-3v2h-4zM12 15h1v6h-1z"
      />
      <path fill="#d4f657" d="M3 4h6v2H3zM9 6h2v2H9zM17 8h2V6h3v2h-3v2h-2z" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Sprout />
      Word<span>Garden</span>
    </span>
  );
}
