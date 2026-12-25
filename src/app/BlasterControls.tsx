import { type PointerEvent, useCallback, useRef } from 'react';
import { goalOf } from '../game/blaster';
import { pilots } from '../game/mission';
import { Blaster } from '../scene/Blaster';
import { ROCK, touchedAt } from '../scene/drift';
import { BADGE, type Layout, pilotLook } from '../scene/layout';
import { BlasterHud, Logo } from './BlasterHud';
import { Back, spotStyle, Touch } from './Controls';
import { Pet } from './Pet';
import type { BlasterGame } from './useBlaster';

/** Where the dots of a number are, as on dice, from -50 to 50. */
const DOTS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-22, 0],
    [22, 0],
  ],
  3: [
    [-24, 20],
    [24, 20],
    [0, -22],
  ],
  4: [
    [-22, -22],
    [22, -22],
    [-22, 22],
    [22, 22],
  ],
  5: [
    [-27, -27],
    [27, -27],
    [-27, 27],
    [27, 27],
    [0, 0],
  ],
};

type Props = {
  layout: Layout;
  blaster: BlasterGame;
  calm: boolean;
  /** Nova is speaking. */
  novaSpeaks: boolean;
  onLeave: () => void;
  /** This device is too slow for the picture. */
  onSlow: () => void;
};

/** Nova Blaster, over everything else: its picture, the numbers, and the buttons on it. */
export function BlasterControls({ layout, blaster, calm, novaSpeaks, onLeave, onSlow }: Props) {
  const { game, points, hint, poke, send, touchBeside, onBlast, onStep } = blaster;
  const { stage, puzzle } = game;
  const field = useRef<HTMLDivElement>(null);
  /** The picture moves each button with its rock. */
  const move = useCallback((id: number, x: number, y: number, size: number) => {
    const button = field.current?.querySelector<HTMLElement>(`[data-rock="${id}"]`);
    if (!button) return;
    button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    button.style.setProperty('--near', size.toFixed(3));
    // One that cannot be seen yet cannot be touched either.
    button.toggleAttribute('data-here', size > 0.5);
  }, []);
  const upright = layout.height > layout.width;
  const dots = puzzle?.problem.dots === true;
  const beside = ({ target, currentTarget, clientX, clientY }: PointerEvent<HTMLElement>) => {
    if (!(target instanceof Element) || target.closest('button')) return;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const unit = Math.min(height / layout.height, width / layout.width);
    const x = (clientX - left - width / 2) / unit;
    const y = (top + height / 2 - clientY) / unit;
    touchBeside({ spot: { x, y }, what: touchedAt({ x, y }, layout, stage === 'playing') });
  };

  return (
    <div
      className="arcade"
      ref={field}
      onPointerDown={beside}
      data-answered={poke?.what}
      data-goal={puzzle ? goalOf(puzzle) : ''}
      data-shots={puzzle?.done ?? ''}
      data-points={points}
    >
      <Blaster
        {...{ game, layout, calm, hint, poke, onBlast, onStep, onSlow }}
        onMove={move}
        onRefused={onLeave}
      />
      {stage === 'playing' && puzzle && (
        <>
          <div
            className="unseen"
            role="img"
            aria-label={`Make ${goalOf(puzzle)}. ${puzzle.problem.goals.length - puzzle.done} to go.`}
          />
          {puzzle.outcome !== 'right' &&
            puzzle.rocks.map(({ id, n }) => (
              <Touch
                // Ids begin again with each wave.
                key={`${game.seed}-${id}`}
                className="rock"
                spot={{ x: 0, y: 0 }}
                size={ROCK}
                label={n < 0 ? `Take away ${-n}` : `${n}`}
                aria-pressed={puzzle.chain.includes(id)}
                data-rock={id}
                data-minus={n < 0}
                data-long={`${Math.abs(n)}`.length > 1 || n < 0}
                onPress={() => send({ type: 'touch', id })}
              >
                <span className="number">
                  {dots ? (
                    <svg className="dots" viewBox="-50 -50 100 100" aria-hidden="true">
                      {DOTS[n]?.map(([x, y]) => (
                        <circle key={`${x} ${y}`} cx={x} cy={y} r="13" />
                      ))}
                    </svg>
                  ) : n < 0 ? (
                    `−${-n}`
                  ) : (
                    n
                  )}
                </span>
              </Touch>
            ))}
          <BlasterHud wave={puzzle} layout={layout} points={points} />
        </>
      )}
      {stage !== 'playing' && (
        <>
          <Logo
            spot={{ x: upright ? 0 : 0.09, y: upright ? 0.41 : 0.335 }}
            width={upright ? 0.86 : 0.56}
          />
          <div
            className="touch aboard"
            style={spotStyle({ x: 0, y: upright ? -0.098 : -0.142 }, upright ? 0.224 : 0.2)}
            aria-hidden="true"
          >
            <Pet name="nova" view="face" talking={novaSpeaks} />
          </div>
          {pilots.map((one) => (
            <Touch
              key={one}
              className="start"
              spot={layout.badges[one]}
              size={BADGE}
              label={`Play Nova Blaster as ${pilotLook[one].name}`}
              onPress={() => send({ type: 'choose', pilot: one })}
            >
              <svg
                viewBox="-50 -50 100 100"
                aria-hidden="true"
                style={{ stroke: pilotLook[one].color }}
              >
                <circle className="disc" r="44" />
                <path d="M -9 -31 L 14 -19 L -9 -7 Z" style={{ fill: pilotLook[one].color }} />
                <text y="22" style={{ fill: pilotLook[one].color }}>
                  {pilotLook[one].name}
                </text>
              </svg>
            </Touch>
          ))}
        </>
      )}
      <Back spot={layout.leave} label="Back to Nova Station" onPress={onLeave} />
    </div>
  );
}
