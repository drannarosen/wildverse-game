import { type Layout, MACHINE } from '../scene/layout';
import { Touch } from './Controls';

/** Nova Blaster as it stands at Nova Station: an arcade machine with the ears of a cat. */
export function Machine({ layout, onPress }: { layout: Layout; onPress: () => void }) {
  return (
    <Touch
      className="crew"
      spot={layout.machine}
      size={MACHINE}
      label="Play Nova Blaster"
      onPress={onPress}
    >
      <svg className="cabinet" viewBox="0 0 400 400" aria-hidden="true">
        <defs>
          <linearGradient id="machine-side" x1="0" x2="1">
            <stop stopColor="#8a6bff" />
            <stop offset="1" stopColor="#5536c9" />
          </linearGradient>
          <radialGradient id="machine-screen">
            <stop stopColor="#1f2a6b" />
            <stop offset="1" stopColor="#070616" />
          </radialGradient>
        </defs>
        <g stroke="#1c1038" strokeWidth="11" strokeLinejoin="round">
          <path d="M92 74 L84 6 L146 44 Z M308 74 L316 6 L254 44 Z" fill="#8a6bff" />
          <path
            d="M84 92 Q84 40 136 40 H264 Q316 40 316 92 V230 L334 268 V372 Q334 390 316 390 H84 Q66 390 66 372 V268 L84 230 Z"
            fill="url(#machine-side)"
          />
          <rect x="104" y="58" width="192" height="44" rx="14" fill="#ffd24a" />
          <rect x="104" y="116" width="192" height="116" rx="18" fill="url(#machine-screen)" />
          <path d="M92 252 H308 L322 300 H78 Z" fill="#2c1a66" />
        </g>
        <text x="200" y="91">
          BLASTER
        </text>
        <g className="lines">
          <path d="M200 206 L150 162 M200 206 L250 164" stroke="#ffd24a" />
          <g stroke="#3a2c3f" strokeWidth="5">
            <path d="M136 184 l-15 -13 3 -21 19 -13 22 5 11 17 -9 21 -16 8 Z" fill="#b9a596" />
            <path d="M238 186 l-14 -14 5 -20 20 -11 20 7 9 18 -10 19 -16 6 Z" fill="#a8968c" />
          </g>
        </g>
        <path
          d="M178 230 V204 L184 190 L192 200 H208 L216 190 L222 204 V230 Z"
          fill="#8a6bff"
          stroke="#1c1038"
          strokeWidth="5"
        />
        <text className="small" x="150" y="172">
          7
        </text>
        <text className="small" x="251" y="174">
          3
        </text>
        <g stroke="#1c1038" strokeWidth="8" strokeLinejoin="round">
          <path d="M142 284 V258" strokeWidth="13" />
          <circle cx="142" cy="250" r="16" fill="#ff6f6a" />
          <circle cx="222" cy="276" r="13" fill="#ffd24a" />
          <circle cx="264" cy="276" r="13" fill="#4fe3c8" />
          <rect x="168" y="322" width="64" height="40" rx="10" fill="#3b2492" />
          <path d="M188 342 H212" />
        </g>
      </svg>
    </Touch>
  );
}
