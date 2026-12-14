// A small sandbar with a palm tree and a driftwood log, drawn in the units of the island stage (800 × 360).
const leaves = [-172, -142, -104, -58, -22, 12];

export default function IslandArt() {
  return (
    <svg className="island-art" viewBox="0 0 800 360" aria-hidden="true">
      <defs>
        <linearGradient id="island-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e2b6" />
          <stop offset="1" stopColor="#d9b277" />
        </linearGradient>
        <linearGradient id="island-leaf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4f7b52" />
          <stop offset="1" stopColor="#79a46a" />
        </linearGradient>
      </defs>
      <ellipse cx="400" cy="322" rx="396" ry="40" fill="#2f674b40" />
      <ellipse cx="400" cy="316" rx="384" ry="38" fill="#f8f3dcb3" />
      <path
        d="M22 314C62 252 172 214 302 206C424 198 562 206 662 238C734 260 772 290 780 314C700 348 560 356 400 356C240 356 96 348 22 314Z"
        fill="url(#island-sand)"
      />
      <path d="M70 300C150 288 250 296 330 306M470 312C560 300 650 296 730 302" stroke="#c99f66" strokeWidth="2" fill="none" opacity=".5" />

      <g className="island-palm">
        <path d="M618 262C612 188 596 118 566 52" stroke="#7f5a3e" strokeWidth="17" strokeLinecap="round" fill="none" />
        <path d="M618 262C612 188 596 118 566 52" stroke="#a37a55" strokeWidth="11" strokeDasharray="4 12" fill="none" />
        <g transform="translate(566 52)">
          {leaves.map((angle) => (
            <path key={angle} d="M0 0Q58 -36 132 4Q64 -10 0 8Z" fill="url(#island-leaf)" stroke="#3f6644" strokeWidth="1.5"
              transform={`rotate(${angle})`} />
          ))}
          <circle cx="-6" cy="12" r="8" fill="#6d4a31" />
          <circle cx="9" cy="14" r="7.5" fill="#7c5638" />
        </g>
      </g>
      <ellipse cx="626" cy="266" rx="38" ry="7" fill="#b88d5a" opacity=".45" />

      <path d="M98 296c6-16 6-26 2-34M106 296c4-12 10-18 18-22M112 296c-2-10-10-16-18-18" stroke="#6f9a5f" strokeWidth="3"
        strokeLinecap="round" fill="none" />
      <path d="M690 306c5-12 4-20 0-26M697 306c4-10 9-14 15-16" stroke="#6f9a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="170" cy="318" rx="9" ry="5" fill="#f3d2c8" stroke="#d6a08f" strokeWidth="1.5" />
      <ellipse cx="584" cy="330" rx="7" ry="4" fill="#fbe6d6" stroke="#d6a08f" strokeWidth="1.5" />

      <ellipse cx="400" cy="276" rx="164" ry="9" fill="#a37d4e" opacity=".35" />
      <rect x="246" y="238" width="308" height="34" rx="17" fill="#8c6143" />
      <path d="M266 248h96M300 260h120M430 250h92" stroke="#6e4a33" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="548" cy="255" rx="10" ry="17" fill="#d1a476" stroke="#8c6143" strokeWidth="2" />
      <ellipse cx="548" cy="255" rx="4.5" ry="8" fill="none" stroke="#a87c56" strokeWidth="1.5" />
    </svg>
  );
}
