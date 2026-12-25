import { type CSSProperties, type PointerEvent, type RefObject, useState } from 'react';
import { chime } from '../audio/chime';
import type { Destination } from '../content/destinations';
import type { Line } from '../content/line';
import type { PilotId } from '../game/mission';
import {
  EARTH_EDGE,
  GLOBE,
  HOME_EGG,
  type Layout,
  MACHINE,
  MOON,
  moonIn,
  pilotLook,
  type Spot,
  tall,
} from '../scene/layout';
import { spotStyle, Touch } from './Controls';
import { Crew } from './Crew';
import eggPicture from './deck/egg.webp';
import roomTall from './deck/room-tall.webp';
import roomWide from './deck/room-wide.webp';
import { GrownUpsButton } from './GrownUps';
import { Pilots } from './Pilots';
import { StarTable } from './StarTable';
import { useKeptPictures } from './useKeptPictures';
import { WallOrion } from './WallOrion';

/** A wheel of cheese has this many pieces, and one comes home with each finished game. */
const PIECES = 6;

type Props = {
  layout: Layout;
  /** Moved by the 3D scene as the ship leaves through the window: see World. */
  deck: RefObject<HTMLDivElement | null>;
  /** The ship is here, and not on its way. */
  home: boolean;
  /** Nova Blaster is open over it, so nothing of it need be drawn. */
  covered: boolean;
  saying: Line | null;
  pilot: PilotId | null;
  pinned: PilotId[];
  pick: Destination;
  calling: boolean;
  /** What Nova says when she is asked. */
  toDo: Line;
  moonTrue: boolean;
  /** What they brought home: stars and an egg together, and cheese each for himself. */
  woken: number;
  counted: number;
  cheese: number;
  onFly: (to: Destination) => void;
  onPlay: () => void;
  onChoose: (pilot: PilotId) => void;
  onMoon: () => void;
  onCount: () => void;
  onEgg: () => void;
  onSay: (lines: Line[]) => void;
  /** A touch on nothing in particular, or on Earth. */
  onBeside: (earth: boolean) => void;
  onGrownUps: () => void;
};

/**
 * The deck of Nova Station. Through its window is what is really there now, drawn by the 3D scene
 * behind it. Where they can fly is on the star table. The room is one picture, and the table is drawn a
 * second time over the pets, who sit behind it.
 */
export function Station(props: Props) {
  const { layout, deck, home, pilot, woken } = props;
  const { station } = layout;
  const { room, table, window: glass, sky } = station;
  const [spark, setSpark] = useState<(Spot & { key: number }) | null>(null);
  const address = layout === tall ? roomTall : roomWide;
  const here = useKeptPictures([address, eggPicture]);
  const picture = here(address);

  const touchBeside = ({ clientX, clientY, currentTarget }: PointerEvent<HTMLElement>) => {
    const { width, height } = currentTarget.getBoundingClientRect();
    const unit = Math.min(height / layout.height, width / layout.width);
    const spot = { x: (clientX - width / 2) / unit, y: (height / 2 - clientY) / unit };
    setSpark({ ...spot, key: performance.now() });
    chime(7, 0.07);
    const below = spot.y < sky.y - EARTH_EDGE * sky.height && spot.y > glass.y - glass.up;
    props.onBeside(below && Math.abs(spot.x - glass.x) < glass.across);
  };

  return (
    <div
      ref={deck}
      className="deck"
      data-home={home}
      data-covered={props.covered}
      inert={!home}
      style={
        {
          '--room-wide': room.width,
          '--room-high': room.height,
          transformOrigin: `calc(50% + var(--unit) * ${glass.x}) calc(50% - var(--unit) * ${glass.y})`,
          '--pilot': pilot ? pilotLook[pilot].color : 'transparent',
        } as CSSProperties
      }
    >
      <div className="room" onPointerDown={touchBeside}>
        <img src={picture} alt="" draggable={false} />
        {/* The light falls on the room, and never on the real Earth in the window. */}
        <div
          className="aura"
          data-on={pilot !== null && picture !== undefined}
          style={picture ? { maskImage: `url(${picture})` } : undefined}
        />
      </div>
      {spark && (
        <i key={spark.key} className="spark" style={spotStyle(spark, GLOBE)} aria-hidden="true" />
      )}
      {woken > 0 && (
        <>
          <WallOrion
            spot={station.orion}
            woken={woken}
            counted={props.counted}
            onPress={props.onCount}
          />
          <Touch
            className="home-egg"
            spot={station.egg}
            size={HOME_EGG}
            label="Your egg"
            onPress={props.onEgg}
          >
            <img
              src={here(eggPicture)}
              alt=""
              draggable={false}
              style={{ height: `${(100 * station.egg.drawn) / HOME_EGG}%` }}
            />
          </Touch>
        </>
      )}
      <Touch
        spot={moonIn(sky)}
        size={MOON}
        label={props.moonTrue ? 'Make the Moon large' : 'See the real size of the Moon'}
        onPress={props.onMoon}
      />
      <Crew {...{ layout }} saying={props.saying} toDo={props.toDo} onTouch={props.onSay} />
      <img
        className="table"
        src={picture}
        alt=""
        draggable={false}
        style={{
          clipPath: `ellipse(${(100 * table.across) / room.width}% ${(100 * table.up) / room.height}% at 50% ${50 - (100 * table.y) / room.height}%)`,
        }}
      />
      <Touch
        spot={station.machine}
        size={MACHINE}
        label="Play Nova Blaster"
        onPress={props.onPlay}
      />
      {props.cheese > 0 && <Cheese spot={station.cheese} pieces={props.cheese} />}
      <StarTable {...{ layout }} pick={props.pick} calling={props.calling} onFly={props.onFly} />
      <Pilots {...{ layout, pilot }} pinned={props.pinned} onChoose={props.onChoose} />
      <GrownUpsButton spot={station.grownUps} onOpen={props.onGrownUps} />
    </div>
  );
}

/** What he won at Nova Blaster, on top of the machine: a wheel that fills up, piece by piece. */
function Cheese({ spot, pieces }: { spot: Spot; pieces: number }) {
  const have = Math.min(pieces, PIECES);
  const rim = (i: number) => {
    const turn = (2 * Math.PI * i) / PIECES - Math.PI / 2;
    return `${(44 * Math.cos(turn)).toFixed(1)} ${(44 * Math.sin(turn)).toFixed(1)}`;
  };
  return (
    <svg
      className="home-cheese"
      style={spotStyle(spot, 0.066)}
      viewBox="-50 -50 100 100"
      role="img"
      aria-label={`${have} of ${PIECES} pieces of cheese`}
    >
      <circle r="44" />
      {Array.from({ length: have }, (_, i) => (
        <path key={rim(i)} d={`M0 0 L${rim(i)} A44 44 0 0 1 ${rim(i + 1)}Z`} />
      ))}
    </svg>
  );
}
