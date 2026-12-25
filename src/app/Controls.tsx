import { type ComponentProps, type CSSProperties, useRef } from 'react';
import { type Forge, placesInForge } from '../game/forge';
import { type Mission, type MissionEvent, type PilotId, pilots, toPin } from '../game/mission';
import {
  AWARD,
  BADGE,
  boardFor,
  CORNER,
  EGG,
  FUSE,
  type Layout,
  LOADED,
  PIECE,
  pilotLook,
  type Spot,
} from '../scene/layout';

/**
 * The 3D scene draws everything; these clear buttons on top receive the touches. That gives
 * big, exact touch areas, and makes the whole game work from a keyboard or screen reader.
 */
export const spotStyle = ({ x, y }: Spot, size: number): CSSProperties => ({
  left: `calc(50% + var(--unit) * ${x})`,
  top: `calc(50% - var(--unit) * ${y})`,
  width: `calc(var(--unit) * ${size})`,
  height: `calc(var(--unit) * ${size})`,
});

/**
 * A press is seen even if the finger is gone before the next picture. Only the drawing is squeezed:
 * the button stays as large as it is, for a boy who touches it again at once.
 */
const PRESSED = [{ scale: 0.86 }, { scale: 1 }];
/** The soft light over a button, drawn by app.css. */
const LIT = [{ opacity: 1 }, { opacity: 0 }];
const QUICK = { duration: 320, easing: 'ease-out' };

type TouchProps = Omit<ComponentProps<'button'>, 'onPointerDown' | 'onClick' | 'type'> & {
  spot: Spot;
  size: number;
  label: string;
  onPress: () => void;
};

/**
 * Every button of the game. It acts as soon as a finger lands. A click would be too late when two
 * brothers play at once: Safari may not send one while another finger is down. Keyboards and
 * screen readers send only a click, so that works too.
 */
export function Touch({ spot, size, label, onPress, className, style, ...rest }: TouchProps) {
  const pressed = useRef(false);
  const press = ({ currentTarget }: { currentTarget: HTMLButtonElement }) => {
    currentTarget.querySelector('svg, img')?.animate(PRESSED, QUICK);
    currentTarget.animate(LIT, { ...QUICK, pseudoElement: '::after' });
    onPress();
  };
  return (
    <button
      {...rest}
      type="button"
      className={className ? `touch ${className}` : 'touch'}
      style={{ ...spotStyle(spot, size), ...style }}
      aria-label={label}
      onPointerDown={(event) => {
        pressed.current = true;
        press(event);
      }}
      onClick={(event) => {
        if (!pressed.current || event.detail === 0) press(event);
        pressed.current = false;
      }}
    />
  );
}

/** The arrow that goes back to where they came from, always in the same place. */
export function Back({ label, ...rest }: Pick<TouchProps, 'spot' | 'label' | 'onPress'>) {
  return (
    <Touch className="back" size={CORNER} label={label} {...rest}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="disc" r="46" />
        <path d="M 20 0 H -20 M -4 -17 L -21 0 L -4 17" />
      </svg>
    </Touch>
  );
}

type Send = (event: MissionEvent) => void;
type Props = {
  layout: Layout;
  mission: Mission;
  arrived: boolean;
  /** Their badges have come, and wait to be pinned on. */
  awardsOut: boolean;
  send: Send;
};

export function Controls({ layout, mission, arrived, awardsOut, send }: Props) {
  const inside = mission.stage === 'forge' || mission.stage === 'together';
  if (mission.atlasOpen) return null;
  if (!inside && !arrived) {
    const waiting = toPin(mission);
    return (
      <>
        {awardsOut &&
          waiting.map((pilot) => (
            <Touch
              key={pilot}
              className="badge"
              spot={layout.awards[pilot]}
              size={AWARD}
              label={`Pin on the badge of ${pilotLook[pilot].name}`}
              onPress={() => send({ type: 'pin', pilot })}
            />
          ))}
        {/* The egg comes first, and then any badges. */}
        {(mission.stage !== 'awake' || mission.eggTouched) &&
          waiting.length === 0 &&
          pilots.map((pilot) => (
            <Touch
              key={pilot}
              className="badge"
              spot={layout.badges[pilot]}
              size={BADGE}
              label={`Fly as ${pilotLook[pilot].name}`}
              onPress={() => send({ type: 'choose', pilot })}
            />
          ))}
        {mission.stage === 'awake' && (
          <Touch
            spot={layout.egg}
            size={EGG}
            label="Touch the egg"
            onPress={() => send({ type: 'touchEgg' })}
          />
        )}
      </>
    );
  }
  if (!inside || !arrived) return null;
  const together = mission.stage === 'together';
  const halves = pilots.map((pilot) => {
    const forge = mission.forges[pilot];
    if (!forge || forge.outcome === 'fused') return null;
    // The key starts each problem with fresh buttons.
    const key = [pilot, mission.stage, mission.round].join();
    return <ForgeControls key={key} {...{ layout, pilot, forge, together, send }} />;
  });
  const out = together ? layout.outTogether : layout.out;
  return (
    <>
      {/* Not while they look at what they have made, which goes on by itself. */}
      {halves.some(Boolean) && (
        <Back spot={out} label="Out of the star" onPress={() => send({ type: 'leave' })} />
      )}
      {halves}
    </>
  );
}

type ForgeProps = {
  layout: Layout;
  pilot: PilotId;
  forge: Forge;
  together: boolean;
  send: Send;
};

function ForgeControls({ layout, pilot, forge, together, send }: ForgeProps) {
  const { problem, loaded } = forge;
  const board = boardFor(layout, pilot, together, problem);
  const slots = placesInForge(forge);
  const label = (text: string) => (together ? `${pilotLook[pilot].name}: ${text}` : text);
  return (
    <>
      {loaded.map((piece, index) => (
        <Touch
          // biome-ignore lint/suspicious/noArrayIndexKey: a loaded piece is known by its place.
          key={index}
          spot={board.place(problem.start.length + index, slots)}
          size={LOADED}
          label={label(`Take back ${piece}`)}
          onPress={() => send({ type: 'takeBack', index, pilot })}
        />
      ))}
      {problem.pieces.map((piece, i) => (
        <Touch
          key={`add-${piece}`}
          spot={board.tray(i, problem.pieces.length)}
          size={PIECE}
          label={label(`Add ${piece}`)}
          onPress={() => send({ type: 'add', piece, pilot })}
        />
      ))}
      <Touch
        spot={board.fuse}
        size={FUSE}
        label={label('Fuse')}
        onPress={() => send({ type: 'fuse', pilot })}
      />
    </>
  );
}
