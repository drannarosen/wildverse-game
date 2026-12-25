import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { chained, goalOf, type Wave } from '../game/blaster';
import { HIT, HOME, SUM } from '../scene/blaster/times';
import { type Layout, PLATE, type Spot } from '../scene/layout';

const at = ({ x, y }: Spot): CSSProperties => ({
  left: `calc(50% + var(--unit) * ${x})`,
  top: `calc(50% - var(--unit) * ${y})`,
});

/** Points run up to where they are, so that he sees them grow. */
function useRunning(points: number): number {
  const [shown, setShown] = useState(points);
  useEffect(() => {
    if (shown === points) return;
    // After the hit; and back to nothing at once, for a new game.
    const wait = shown === 0 || points < shown ? 30 : 16;
    const timer = setTimeout(
      () => setShown(points < shown ? points : Math.min(points, shown + 10)),
      wait,
    );
    return () => clearTimeout(timer);
  }, [shown, points]);
  return shown;
}

/** What he has joined so far, or the last sum for a while, with its result. */
function Sum({ wave, spot, gold }: { wave: Wave; spot: Spot; gold: number | undefined }) {
  const { problem, last, outcome } = wave;
  const joined = chained(wave);
  /** The last sum has been shown for long enough. */
  const [over, setOver] = useState<typeof last>(last);
  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setOver(last), SUM * 1000);
    return () => clearTimeout(timer);
  }, [last]);

  const done = last && last !== over && joined.length === 0 ? last : null;
  if (outcome === 'right' && !done) return null;
  const numbers = (done?.rocks ?? joined).map(({ n }) => n);
  const places = done ? 0 : Math.max((problem.slots ?? numbers.length + 1) - numbers.length, 0);
  const plates = [...numbers, ...Array<null>(places).fill(null)];
  const sign = problem.op === 'add' ? '+' : '×';
  // Before an empty plate that may be filled by adding or taking away, no sign is right yet.
  const either = problem.deck.some((n) => n < 0);
  const signBefore = (n: number | null, i: number) =>
    n !== null && n < 0 ? '−' : i === 0 || (n === null && either) ? null : sign;
  const went = done ? (done.total === done.goal && outcome !== 'under' ? 'hit' : 'slip') : 'on';
  return (
    <div className="hud sum" style={at(spot)} data-went={went} data-many={plates.length > 2}>
      {plates.map((n, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a plate is its place in the sum.
        <span key={`${i} ${n}`} style={{ display: 'contents' }}>
          {signBefore(n, i) && <span>{signBefore(n, i)}</span>}
          <span className="plate" data-empty={n === null} data-minus={n !== null && n < 0}>
            {n === null ? '' : Math.abs(n)}
          </span>
        </span>
      ))}
      <span className={done ? undefined : 'gold'}>
        = {`${done ? done.total : gold}`.replace('-', '−')}
      </span>
    </div>
  );
}

/** The numbers around the ship: the gold one on its screen, the sum, the points and the cheese. */
export function BlasterHud({ wave, layout, points }: Props) {
  const { gun, ship, sum, points: score } = layout.blaster;
  const goal = goalOf(wave);
  const shown = useRunning(points);
  const first = useRef(wave.problem);
  const [seen, setSeen] = useState(goal);
  // The old gold number stays until the saucer is hit.
  useEffect(() => {
    if (first.current !== wave.problem) {
      first.current = wave.problem;
      setSeen(goal);
      return;
    }
    const timer = setTimeout(() => setSeen(goal), HIT * 1000);
    return () => clearTimeout(timer);
  }, [goal, wave.problem]);
  const gold = wave.outcome === 'right' ? wave.last?.goal : seen;
  const count = wave.problem.goals.length;
  return (
    <div aria-hidden="true" style={{ '--home': `${HOME}s`, '--plate': PLATE } as CSSProperties}>
      <div
        className="hud gold-number"
        style={{ ...at(gun), '--ship': ship } as CSSProperties}
        data-long={`${gold}`.length > 1}
      >
        <b key={`${wave.done} ${gold}`} data-next={wave.done > 0}>
          {gold}
        </b>
      </div>
      <Sum wave={wave} spot={sum} gold={gold} />
      <div className="hud points" style={at(score)}>
        <span>{shown}</span>
        <span className="kept">
          {Array.from({ length: count }, (_, i) => (
            <svg
              // biome-ignore lint/suspicious/noArrayIndexKey: they never change places.
              key={`${i} ${i < wave.done}`}
              className="cheese"
              aria-hidden="true"
              viewBox="-55 -42 110 80"
              data-have={i < wave.done}
            >
              <path d="M-48 8 L30 -32 Q46 -24 48 8 Z M-48 8 V32 H48 V8 Z" />
            </svg>
          ))}
        </span>
      </div>
    </div>
  );
}
type Props = { wave: Wave; layout: Layout; points: number };

/** Letters as one pen would write them, on a sheet 10 high. */
const letters: Record<string, [width: number, path: string]> = {
  A: [6.4, 'M0 10 L3.2 0 L6.4 10 M1.2 6.4 H5.2'],
  B: [
    6,
    'M0 0 V10 H3.4 C5 10 6 9 6 7.3 S5 4.8 3.4 4.8 H0 M3.2 4.8 C4.7 4.8 5.5 3.8 5.5 2.4 S4.7 0 3.2 0 H0',
  ],
  E: [5, 'M5 0 H0 V10 H5 M0 4.8 H4.2'],
  L: [4.8, 'M0 0 V10 H4.8'],
  N: [6, 'M0 10 V0 L6 10 V0'],
  O: [6.4, 'M3.2 0 C1 0 0 2 0 5 S1 10 3.2 10 S6.4 8 6.4 5 S5.4 0 3.2 0 Z'],
  R: [6, 'M0 10 V0 H3.4 C5 0 6 1 6 2.6 S5 5.2 3.4 5.2 H0 M3 5.2 L6 10'],
  S: [
    6,
    'M5.8 1.8 C5.3 0.7 4.3 0 3 0 C1.4 0 0.3 0.9 0.3 2.4 C0.3 5.6 6 4 6 7.4 C6 9 4.8 10 3 10 C1.5 10 0.4 9.3 0 8',
  ],
  T: [6, 'M0 0 H6 M3 0 V10'],
  V: [6.4, 'M0 0 L3.2 10 L6.4 0'],
};
const GAP = 3.1;
const wordWidth = (word: string) =>
  [...word].reduce((sum, letter) => sum + (letters[letter]?.[0] ?? 0) + GAP, -GAP);
const written = (word: string, y: number) => {
  let x = -wordWidth(word) / 2;
  return [...word].map((letter, i) => {
    const [width, path] = letters[letter] ?? [0, ''];
    const here = x;
    x += width + GAP;
    // biome-ignore lint/suspicious/noArrayIndexKey: the letters of a name stay where they are.
    return <path key={i} transform={`translate(${here} ${y})`} d={path} />;
  });
};

/** The name of the game, in chrome and neon. */
export function Logo({ spot, width }: { spot: Spot; width: number }) {
  const name = (
    <>
      {written('NOVA', -12.4)}
      {written('BLASTER', 2.4)}
    </>
  );
  return (
    <svg
      className="logo"
      viewBox="-33 -16 66 32"
      style={{ ...at(spot), width: `calc(var(--unit) * ${width})` }}
      role="img"
      aria-label="Nova Blaster"
    >
      <defs>
        <linearGradient id="logo-gold" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="10">
          <stop stopColor="#fff6cf" />
          <stop offset="0.46" stopColor="#ffc93a" />
          <stop offset="0.5" stopColor="#e0561f" />
          <stop offset="1" stopColor="#ff9ad6" />
        </linearGradient>
      </defs>
      <g transform="skewX(-7)">
        <g stroke="#ff4fa3" strokeWidth="4.3">
          {name}
        </g>
        <g stroke="#1a0b3d" strokeWidth="3.5">
          {name}
        </g>
        <g stroke="url(#logo-gold)" strokeWidth="2.3">
          {name}
        </g>
      </g>
    </svg>
  );
}
