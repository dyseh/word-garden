import { animals, original, type Look } from "./rewards";

function House({ style }: { style: number }) {
  const [wall, roof, door] = [
    ["#dd634c", "#774438", "#903d34"],
    ["#75b5cd", "#425d78", "#366884"],
    ["#f8c963", "#aa5c38", "#9b6127"],
    ["#c494ca", "#644876", "#784c70"],
  ][style];
  return (
    <g transform="translate(12 6)">
      <path fill="#9ebf71" d="M0 27h39v4H0z" />
      <path fill="#794d34" d="M26 3h5v12h-5z" />
      <path fill="#faf3d7" d="M25 2h7v3h-7z" />
      <path fill={wall} d="M3 12h30v17H3zM7 8h22v6H7zM11 5h14v5H11z" />
      <path fill={door} d="M3 27h30v2H3zM3 13h30v2H3z" />
      <path
        fill={roof}
        d="M0 12h3V9h3V6h4V3h4V1h8v2h4v3h4v3h3v3h3v3h-5v-3h-4V9h-4V6H13v3H9v3H5v3H0Z"
      />
      <path
        fill="#fff5cd"
        d="M12 29V16h12v13zM4 15h2v12H4zm26 0h2v12h-2zM15 8h6v6h-6z"
      />
      <path fill="#5c5944" d="M16 9h4v4h-4zM7 18h4v5H7zm18 0h4v5h-4z" />
      <path fill="#ffdb85" d="M7 19h3v3H7zm18 0h3v3h-3z" />
      <path fill={door} d="M13 17h10v12H13z" />
      {style === 0 ? (
        <path stroke="#ffedc3" strokeWidth="1.6" d="m13 17 10 11m-10 0 10-11" />
      ) : (
        <path fill="#ffe19a" d="M15 19h6v4h-6zm5 6h2v2h-2z" />
      )}
      {style === 2 && <path fill="#91743a" d="M6 24h5v2H6zm19 0h5v2h-5z" />}
      {style === 3 && (
        <path fill="#ffdd65" d="M16 9h4v4h-4zM1 15h2v3H1zm32 0h2v3h-2z" />
      )}
    </g>
  );
}
function Hen() {
  return (
    <g>
      <path fill="#ba7334" d="M4 10h1v4H3v-1h1zm4 0h1v4H7v-1h1z" />
      <path fill="#cd4738" d="M3 1h2V0h2v4H3zM2 6h2v3H2z" />
      <path fill="#fff9e4" d="M2 3h6v4h3V5h3v4h-2v2h-2v1H5v-1H3V7H2z" />
      <path fill="#d6d1b2" d="M6 8h5v2H6z" />
      <path fill="#593f38" d="M3 4h2v2H3z" />
      <path fill="#eaa135" d="M0 6h3v1H0z" />
    </g>
  );
}
function Lamb({ cow = false, pig = false }: { cow?: boolean; pig?: boolean }) {
  const coat = pig ? "#ffa598" : "#fff8df",
    ink = pig ? "#ae5555" : "#4b4341";
  return (
    <g>
      <path fill={ink} d="M4 10h2v5H4zm4 0h2v4H8zm6 0h2v5h-2zm4 0h2v4h-2z" />
      <path fill={coat} d="M4 4h3V2h11v1h3v2h1v6h-2v2H6v-2H4z" />
      {cow && <path fill={ink} d="M10 2h5v4h-2v2h-3zm7 7h5v2h-2v2h-3z" />}
      {pig && <path fill={ink} d="M22 6h2V4h-1V3h2v4h-3z" />}
      <path fill={ink} d="M0 2h4v2h3V2h4v3H9v5H2V5H0z" />
      <path fill={cow || pig ? coat : ink} d="M2 3h7v7H2z" />
      <path fill={cow || pig ? ink : coat} d="M3 5h1v2H3zm4 0h1v2H7z" />
      <path
        fill={pig ? "#e77c80" : cow ? "#efa096" : "#665653"}
        d="M2 8h7v3H2z"
      />
      <path fill={pig ? ink : "#4b4341"} d="M3 9h1v1H3zm4 0h1v1H7z" />
      {!pig && !cow && <path fill={coat} d="M2 1h2V0h4v1h2v3H2z" />}
    </g>
  );
}
const guests = [
  [55, 27, <Hen />],
  [
    71,
    33,
    <>
      <path fill="#f6bc38" d="M2 0h5v3h2v4H3V5H2z" />
      <path fill="#574334" d="M3 1h1v1H3z" />
      <path fill="#d77032" d="M0 3h3v1H0zm4 4h1v2H4zm3 0h1v2H7z" />
    </>,
  ],
  [122, 24, <Lamb />],
  [86, 22, <Lamb cow />],
  [
    1,
    33,
    <>
      <path fill="#317655" d="M2 0h5v5H2z" />
      <path fill="#986540" d="M3 5h6V4h4v4h-2v1H4z" />
      <path fill="#ffc14b" d="M0 3h3v1H0z" />
      <path fill="#fff" d="M3 1h1v1H3zm0 4h5v1H3z" />
    </>,
  ],
  [
    107,
    33,
    <g transform="scale(.68)">
      <Lamb pig />
    </g>,
  ],
] as const;

const frames = [
  "-4 -4 22 22",
  "-4 -4 17 17",
  "-2 -6 26 26",
  "-2 -6 26 26",
  "-4 -6 21 21",
  "-2 -5 21 21",
];

export function Animal({ index, size = 44 }: { index: number; size?: number }) {
  return (
    <svg
      className="sprite animal"
      aria-hidden="true"
      viewBox={frames[index]}
      width={size}
      shapeRendering="crispEdges"
    >
      {guests[index][2]}
    </svg>
  );
}

export function Farm({
  plants = 0,
  look = original,
  visiting,
}: {
  plants?: number;
  look?: Look;
  visiting?: number;
}) {
  return (
    <svg
      className="horizon"
      viewBox="0 0 160 44"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        fill="#ffce66"
        d="M125 4h8v2h3v3h2v8h-2v3h-3v2h-8v-2h-3v-3h-2V9h2V6h3z"
      />
      <path
        fill="#fffef6"
        d="M51 12h4V9h4V6h10v3h5v2h5v3H51zm45-5h4V4h7v2h5v3H96z"
      />
      <path
        fill="#a4c7a0"
        d="M0 23h11v-4h25v4h11v2h8v-3h9v-3h10v-2h18v2h10v3h9v3h11v-3h17v-4h21v26H0z"
      />
      <path
        fill="#85af81"
        d="M0 22h8v2h6v3h9v2h19v2h46v-2h11v-2h14v2h10v2h23v-3h7v-2h7v18H0z"
      />
      <path
        fill="#cedfa1"
        d="M0 31h21v2h20v-2h17v-2h38v2h15v2h20v-2h29v14H0z"
      />
      {[0, 141].map((x) => (
        <g key={x} transform={`translate(${x} 12)`}>
          <path fill="#875438" d="M8 12h4v11H8z" />
          <path fill="#418052" d="M3 5h3V2h9v3h3v4h2v7h-3v2H3v-2H0V8h3z" />
          <path fill="#75a944" d="M3 5h3V2h8v3h2v7h-4v2H3z" />
          <path fill="#ffd984" d="M4 8h2v2H4zm9 3h2v2h-2zM9 5h2v2H9z" />
        </g>
      ))}
      <path fill="#bd8e59" d="M45 26h100v2H45zm0 4h100v2H45z" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} fill="#ffe5ad" d={`M${46 + i * 10} 24h3v10h-3z`} />
      ))}
      <House style={look.home} />
      {guests.map(
        ([x, y, art], i) =>
          visiting !== i &&
          plants >= animals[i].at && (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className={i === 0 ? "farm-hen" : undefined}>{art}</g>
            </g>
          ),
      )}
      {[7, 50, 81, 149].map((x, i) => (
        <g key={x} transform={`translate(${x} ${39 + (i % 2) * 3})`}>
          <path fill="#6f9842" d="M0 0h2v-3h1v3h2v1H0z" />
          {look.decor === 1 && (
            <>
              <path fill="#fff" d="M0-4h5v3H0zM1-5h3v5H1z" />
              <path fill="#eba939" d="M2-3h1v1H2z" />
            </>
          )}
          {look.decor === 2 && (
            <>
              <path fill="#fff5dc" d="M1-4h3v5H1z" />
              <path fill="#db5243" d="M-1-4h2v-2h3v2h2v3h-7z" />
              <path fill="#fff" d="M1-4h1v1H1zm3 1h1v1H4z" />
            </>
          )}
          {look.decor === 3 && (
            <>
              <path fill="#52804a" d="M2-7h1v7H2z" />
              <path fill="#ffc32d" d="M-1-9h7v5h-7zM0-10h5v7H0z" />
              <path fill="#8d5527" d="M1-8h3v3H1z" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
