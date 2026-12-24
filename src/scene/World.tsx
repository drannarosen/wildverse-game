import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, Suspense, useRef, useState } from 'react';
import type { Group } from 'three';
import { orion } from '../content/orion';
import type { Word } from '../content/words';
import type { Bells } from '../game/bells';
import type { Mars } from '../game/heights';
import type { Worlds } from '../game/laps';
import { glowOf, type Mission, type PilotId, pilots, starOutside, toPin } from '../game/mission';
import type { Signal } from '../game/sounds';
import type { Flight } from '../game/visit';
import { Atlas } from './Atlas';
import { atlasSpot, slid } from './atlasLayout';
import { Badge } from './Badge';
import { Core, INSIDE } from './Core';
import { Earth } from './Earth';
import { Egg } from './Egg';
import { JupiterScene, type Rung } from './JupiterScene';
import { aimed, layoutFor, type Spot, unitOf } from './layout';
import { MarsScene } from './MarsScene';
import { SignalScene } from './SignalScene';
import { Sky } from './Sky';
import { SmallOrion } from './SmallOrion';
import { Star } from './Star';
import { type SandboxView, SunScene } from './SunScene';
import { TrappistScene } from './TrappistScene';

/** Where the camera waits outside the star, and its field of view in degrees. */
export const OUTSIDE = 7;
export const FIELD_OF_VIEW = 40;
const DIVE_SECONDS = 2.6;
const ATLAS_SECONDS = 2.8;
const TRIP_SECONDS = 3.4;
/** How long each place at Nova Station swells to say "come here". */
const CALL_SECONDS = 1.1;
/** How large the star is drawn from Nova Station, beside its size once the ship is there. */
const STAR_FAR = 0.26;
/** From the ship to the places it can fly to. Nearer than any star of the sky. */
const FAR = 20;
/** The star's radius once it is in the atlas, in layout units. */
const IN_ATLAS = 0.005;

/** Stars hotter than this look blue-white to the eye, in kelvin. */
const BLUE_ABOVE = 10_000;

const placeNames = ['jupiter', 'trappist', 'mars', 'signal', 'sun'] as const;
export type PlaceName = (typeof placeNames)[number];
/** How much smaller still each is drawn while far off, to fit the star's sky. */
const FAR_SIZE: Record<PlaceName, number> = {
  jupiter: 1,
  trappist: 1,
  mars: 0.6,
  signal: 0.8,
  sun: 0.42,
};

/** Start and stop gently. */
const eased = (p: number) => p * p * p * (p * (p * 6 - 15) + 10);
/** The same for a trip, but sooner under way: a touch must be seen to have worked. */
const sailed = (p: number) => p * p * (3 - 2 * p);

/** A place away from the star, and what is happening there. */
type Place<V> = {
  visit: V;
  flight: Flight | null;
  nudge: boolean;
  /** The ship is there, and the trip there or back is over. */
  there: boolean;
};

type Props = {
  mission: Mission;
  bounces: number;
  calm: boolean;
  arrived: boolean;
  nudge: boolean;
  /** Nobody has touched anything at Nova Station for a while, so the places call him one by one. */
  inviting: boolean;
  jupiter: Place<Bells>;
  trappist: Place<Worlds>;
  mars: Place<Mars>;
  signal: Place<Signal>;
  /** The thing whose name is being said. */
  named: Word | null;
  sandbox: SandboxView;
  /** The ship is at Nova Station, over Earth, or on its way there. Every trip starts and ends here. */
  docked: boolean;
  /** Draw our Moon as large as it really looks from there. */
  moonTrue: boolean;
  /** Their badges have come, and wait to be pinned on. */
  awardsOut: boolean;
  /** The ship has come to the star, and is still outside it. */
  atStar: boolean;
  onStarThere: (there: boolean) => void;
  /** Earth is on the screen for the first time. */
  onEarth: () => void;
  onThere: (place: PlaceName, there: boolean) => void;
  onArrive: (inside: boolean) => void;
  onStar: () => void;
  /** `below` is a touch on Earth, if it is there. */
  onEmpty: (below: boolean) => void;
  /** When their stars were last counted at the station, by the same clock. */
  counted: RefObject<number>;
  /** The bell he touched last, and when, by the clock of `performance.now()`. */
  rung: RefObject<Rung>;
};

export function World({
  mission,
  bounces,
  calm,
  arrived,
  nudge,
  inviting,
  jupiter,
  trappist,
  mars,
  signal,
  named,
  sandbox,
  docked,
  moonTrue,
  awardsOut,
  atStar,
  onStarThere,
  onEarth,
  onThere,
  onArrive,
  onStar,
  onEmpty,
  rung,
  counted,
}: Props) {
  const aspect = useThree(({ size }) => size.width / size.height);
  const screenHeight = 2 * OUTSIDE * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const radius = screenHeight * Math.min(aspect, 1) * 0.27;
  const diving = mission.stage === 'forge' || mission.stage === 'together';
  const progress = useRef(0);
  const unit = screenHeight * unitOf(aspect);
  const layout = layoutFor(aspect);
  const here = starOutside(mission);
  const star = useRef<Group>(null);
  /** How far the view has pulled back from the star to the atlas: evenly in time, and eased. */
  const pull = useRef(0);
  const away = useRef(0);
  const [settled, setSettled] = useState(false);
  const bound: PlaceName | null =
    jupiter.visit.stage !== 'away'
      ? 'jupiter'
      : trappist.visit.stage !== 'away'
        ? 'trappist'
        : mars.visit.stage !== 'away'
          ? 'mars'
          : signal.visit.stage !== 'away'
            ? 'signal'
            : sandbox.open
              ? 'sun'
              : null;
  /** Where the ship is flying to, or coming back from. */
  const to = useRef<PlaceName>('jupiter');
  /** How far it has flown there from the star: evenly in time. */
  const trip = useRef(0);
  /** How near the ship is to Nova Station on the way between it and the star: evenly in time. */
  const dock = useRef(1);
  /** The ship has turned this much away from Earth. */
  const gone = useRef(0);
  /** The invented stars around the sleeping star make way for the real ones, by this much. */
  const skyAway = useRef(1);
  const sky = useRef<Group>(null);
  const calling = useRef(0);
  /** How much larger this one is while it calls. Each has its turn: the star, then the others. */
  const swell = (turn: number) => {
    const since =
      (calling.current - turn * CALL_SECONDS) % ((placeNames.length + 1) * CALL_SECONDS);
    const part = since / CALL_SECONDS;
    return part > 0 && part < 1 ? 1 + 0.22 * Math.sin(Math.PI * part) ** 2 : 1;
  };
  const places = {
    jupiter: useRef<Group>(null),
    trappist: useRef<Group>(null),
    mars: useRef<Group>(null),
    signal: useRef<Group>(null),
    sun: useRef<Group>(null),
  };
  const smallOrion = useRef<Group>(null);
  /** How much smaller each looks from the station than there, and the middle of what it draws. */
  const seen = {
    jupiter: aimed(layout.jupiter, layout.orbit.middle, OUTSIDE / FAR),
    trappist: aimed(layout.trappist, layout.system.middle, OUTSIDE / FAR),
    mars: aimed(layout.mars, layout.globe, (FAR_SIZE.mars * OUTSIDE) / FAR),
    signal: aimed(layout.signal, layout.pod, (FAR_SIZE.signal * OUTSIDE) / FAR),
    sun: aimed(layout.sun, layout.space.middle, (FAR_SIZE.sun * OUTSIDE) / FAR),
  };

  useFrame((_, seconds) => {
    calling.current = inviting ? calling.current + Math.min(seconds, 0.05) : 0;
    const goal = mission.atlasOpen ? 1 : 0;
    if (pull.current !== goal) {
      const step = calm ? 1 : Math.min(seconds, 0.05) / ATLAS_SECONDS;
      pull.current = goal ? Math.min(pull.current + step, 1) : Math.max(pull.current - step, 0);
      away.current = eased(pull.current);
    }
    if (settled !== (pull.current === 1)) setSettled(pull.current === 1);
    if (!star.current) return;
    // The star shrinks by equal ratios while the sky around it does, so the two move as one.
    const spot = atlasSpot(here, mission.woken);
    const moved = slid(away.current) * unit;
    const dockGoal = docked ? 1 : 0;
    const sailing = dock.current !== dockGoal;
    if (sailing) {
      const step = calm ? 1 : Math.min(seconds, 0.05) / TRIP_SECONDS;
      dock.current = docked ? Math.min(dock.current + step, 1) : Math.max(dock.current - step, 0);
    }
    const far = sailed(dock.current);
    const flown = sailed(trip.current);
    // On the way to the star it grows by equal ratios too, and comes to the middle meanwhile.
    const smaller = STAR_FAR ** far;
    const aside = ((1 - smaller) / (1 - STAR_FAR)) * unit;
    const size =
      radius *
      smaller *
      ((IN_ATLAS * unit) / radius) ** away.current *
      Math.max(1 - flown, 0.001) *
      swell(0);
    star.current.scale.setScalar(size);
    // In its place, the atlas draws it like the other six.
    star.current.visible = away.current < 1 && flown < 1;
    star.current.position.set(
      spot.x * moved + layout.star.x * aside,
      spot.y * moved + layout.star.y * aside,
      0,
    );
    gone.current = Math.min(1.5 * Math.max(1 - far, flown), 1);
    skyAway.current = Math.max(away.current, far * (1 - flown));
    if (sailing && dock.current === dockGoal) onStarThere(!docked);
  });

  useFrame(({ camera }, seconds) => {
    const goal = diving ? 1 : 0;
    const flying = progress.current !== goal;
    if (flying) {
      const step = calm ? 1 : Math.min(seconds, 0.05) / DIVE_SECONDS;
      progress.current = diving
        ? Math.min(progress.current + step, 1)
        : Math.max(progress.current - step, 0);
    }
    // Shrinking the distance by equal ratios makes the fall into the star feel even. It is set
    // in every frame, because turning an iPad changes the size of the star around the camera.
    camera.position.z = OUTSIDE * ((INSIDE * radius) / OUTSIDE) ** eased(progress.current);
    if (flying && progress.current === goal) onArrive(diving);
  });

  // Past the star and on to a place that really is there, far behind it and to one side.
  useFrame(({ camera }, seconds) => {
    const goal = bound ? 1 : 0;
    if (bound) to.current = bound;
    const flying = trip.current !== goal;
    if (flying) {
      const step = calm ? 1 : Math.min(seconds, 0.05) / TRIP_SECONDS;
      trip.current = goal ? Math.min(trip.current + step, 1) : Math.max(trip.current - step, 0);
    }
    const placeOf = ({ x, y }: Spot) =>
      [x * unit * (FAR / OUTSIDE), y * unit * (FAR / OUTSIDE), OUTSIDE - FAR] as const;
    const place = placeOf(seen[to.current]);
    const flown = sailed(trip.current);
    camera.position.set(place[0] * flown, place[1] * flown, camera.position.z + place[2] * flown);
    // The stars are so far away that they come along.
    sky.current?.position.set(place[0] * flown, place[1] * flown, place[2] * flown);
    for (const [i, name] of placeNames.entries()) {
      const group = places[name].current;
      if (!group) continue;
      group.position.set(...placeOf(seen[name]));
      // They are seen from Nova Station, not from the star, and make way for each other.
      const near = name === to.current ? flown : 0;
      const fits = FAR_SIZE[name] + (1 - FAR_SIZE[name]) * near;
      const size = fits * sailed(dock.current) * (name === to.current ? 1 : 1 - flown);
      group.scale.setScalar(unit * Math.max(size, 0.001) * swell(i + 1));
      group.visible = size > 0.01;
    }
    // Orion is only seen from the station, so he makes way for every trip.
    const shown = sailed(dock.current) * (1 - flown);
    smallOrion.current?.position.set(...placeOf(layout.orion));
    smallOrion.current?.scale.setScalar(unit * (FAR / OUTSIDE) * Math.max(shown, 0.001));
    if (smallOrion.current) smallOrion.current.visible = shown > 0.01;
    if (flying && trip.current === goal) onThere(to.current, bound !== null);
  });

  const glow = glowOf(mission);
  // After one brother has flown, the star is waiting for the other.
  const { stage, flown } = mission;
  const wants = (pilot: PilotId) =>
    nudge ||
    (stage === 'sky' &&
      flown.length > 0 &&
      (flown.length === pilots.length || !flown.includes(pilot)));

  return (
    <>
      <color attach="background" args={['#04030a']} />
      {/* The rest does not wait for its maps. */}
      <Suspense fallback={null}>
        <Earth gone={gone} moonTrue={moonTrue} onReady={onEarth} />
      </Suspense>
      <group ref={sky}>
        <Sky calm={calm} away={skyAway} onTap={onEmpty} />
      </group>
      <group ref={places.jupiter}>
        {/* The rest of the sky does not wait for its picture. */}
        <Suspense fallback={null}>
          <JupiterScene
            {...{ layout, calm }}
            pinned={mission.pinned}
            bells={jupiter.visit}
            flight={jupiter.flight}
            there={jupiter.there}
            nudge={jupiter.nudge}
            rung={rung}
            distance={OUTSIDE / unit}
          />
        </Suspense>
      </group>
      <group ref={places.trappist}>
        <TrappistScene
          {...{ layout, calm }}
          pinned={mission.pinned}
          worlds={trappist.visit}
          flight={trappist.flight}
          there={trappist.there}
          nudge={trappist.nudge}
        />
      </group>
      <group ref={places.mars}>
        {/* Nor for this one. */}
        <Suspense fallback={null}>
          <MarsScene
            {...{ layout, calm }}
            pinned={mission.pinned}
            mars={mars.visit}
            flight={mars.flight}
            there={mars.there}
            nudge={mars.nudge}
            distance={OUTSIDE / unit}
          />
        </Suspense>
      </group>
      <group ref={places.signal}>
        <Suspense fallback={null}>
          <SignalScene
            {...{ layout, named, calm }}
            pinned={mission.pinned}
            signal={signal.visit}
            flight={signal.flight}
            there={signal.there}
            nudge={signal.nudge}
          />
        </Suspense>
      </group>
      <group ref={places.sun}>
        <SunScene {...{ sandbox, layout, calm }} distance={OUTSIDE / unit} />
      </group>
      {mission.woken > 0 && (
        <group ref={smallOrion} visible={false}>
          <SmallOrion {...{ counted, calm }} woken={mission.woken} />
        </group>
      )}
      <group ref={star} scale={radius}>
        <Star
          glow={glow}
          hot={(orion[here]?.temperature ?? 0) > BLUE_ABOVE}
          bounces={bounces}
          calm={calm}
          onTap={onStar}
        />
        <Core
          mission={mission}
          arrived={arrived}
          nudge={nudge}
          glow={glow}
          calm={calm}
          onTap={() => onEmpty(false)}
        />
      </group>
      <group scale={unit}>
        <Atlas {...{ here, away, settled, calm }} woken={mission.woken} title={layout.atlasTitle} />
      </group>
      {atStar && !diving && !arrived && !mission.atlasOpen && (
        <group scale={unit}>
          {/* The egg comes first, alone in its light, and after their first star their badges. */}
          {(stage !== 'awake' || mission.eggTouched) &&
            pilots
              .filter((pilot) => awardsOut || !toPin(mission).includes(pilot))
              .map((pilot) => (
                <Badge
                  key={pilot}
                  {...{ pilot, layout, calm }}
                  wanted={wants(pilot)}
                  pinned={mission.pinned.includes(pilot)}
                  waiting={toPin(mission).includes(pilot)}
                />
              ))}
          {mission.stage === 'awake' && (
            <Egg spot={layout.egg} touched={mission.eggTouched} wanted={nudge} calm={calm} />
          )}
        </group>
      )}
    </>
  );
}
