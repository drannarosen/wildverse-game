import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, Suspense, useEffect, useRef, useState } from 'react';
import { type Group, Vector4 } from 'three';
import type { Destination } from '../content/destinations';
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
import { framed, leaving } from './leaving';
import { MarsScene } from './MarsScene';
import { SignalScene } from './SignalScene';
import { Sky } from './Sky';
import { Star } from './Star';
import { type SandboxView, SunScene } from './SunScene';
import { TrappistScene } from './TrappistScene';

/** Where the camera waits outside the star, and its field of view in degrees. */
export const OUTSIDE = 7;
export const FIELD_OF_VIEW = 40;
const DIVE_SECONDS = 2.6;
const ATLAS_SECONDS = 2.8;
const TRIP_SECONDS = 3.4;
/** How large the star is as the ship sets out for it, beside its size once the ship is there. */
const STAR_FAR = 0.03;
/** The same for every other place, beside what its distance does. */
const PLACE_FAR = 0.1;
/** From Nova Station to the places it can fly to. Nearer than any star of the sky. */
const FAR = 20;
/** The star's radius once it is in the atlas, in layout units. */
const IN_ATLAS = 0.005;

/** Stars hotter than this look blue-white to the eye, in kelvin. */
const BLUE_ABOVE = 10_000;

const placeNames = ['jupiter', 'trappist', 'mars', 'signal', 'sun'] as const;
export type PlaceName = Exclude<Destination, 'star'>;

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
  /** How far the ship has left the deck of Nova Station behind, from 0 to 1. */
  onLeaving: (out: number) => void;
  onStarThere: (there: boolean) => void;
  /** Earth is on the screen for the first time. */
  onEarth: () => void;
  onThere: (place: PlaceName, there: boolean) => void;
  onArrive: (inside: boolean) => void;
  onStar: () => void;
  onEmpty: () => void;
  /** The bell he touched last, and when, by the clock of `performance.now()`. */
  rung: RefObject<Rung>;
};

export function World({
  mission,
  bounces,
  calm,
  arrived,
  nudge,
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
  onLeaving,
  onStarThere,
  onEarth,
  onThere,
  onArrive,
  onStar,
  onEmpty,
  rung,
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
  /** The picture of the sky: where its middle is on the screen and how large it is, in halves of it. */
  const frame = useRef(new Vector4(0, 0, 1, 1));
  const home = useRef(new Vector4(0, 0, 1, 1));
  const out = useRef(-1);
  const places = {
    jupiter: useRef<Group>(null),
    trappist: useRef<Group>(null),
    mars: useRef<Group>(null),
    signal: useRef<Group>(null),
    sun: useRef<Group>(null),
  };
  /** Every place comes into view in the middle of the station's window. */
  const { window: glass } = layout.station;
  const aim = (middle: Spot) => aimed(glass, middle, (PLACE_FAR * OUTSIDE) / FAR);
  const seen = {
    jupiter: aim(layout.orbit.middle),
    trappist: aim(layout.system.middle),
    mars: aim(layout.globe),
    signal: aim(layout.pod),
    sun: aim(layout.space.middle),
  };

  useFrame((_, seconds) => {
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
      radius * smaller * ((IN_ATLAS * unit) / radius) ** away.current * Math.max(1 - flown, 0.001);
    star.current.scale.setScalar(size);
    // In its place, the atlas draws it like the other six.
    star.current.visible = away.current < 1 && dock.current < 1;
    star.current.position.set(
      spot.x * moved + glass.x * aside,
      spot.y * moved + glass.y * aside,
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
    for (const name of placeNames) {
      const group = places[name].current;
      if (!group) continue;
      group.position.set(...placeOf(seen[name]));
      // Only the one they fly to is drawn. At the station it is a globe on the star table.
      group.scale.setScalar(unit * (PLACE_FAR + (1 - PLACE_FAR) * flown));
      group.visible = name === to.current && trip.current > 0;
    }
    // The deck is left behind through its window, and the sky in it comes to fill the screen.
    const now = leaving(Math.max(trip.current, 1 - dock.current), calm);
    const [across, up] = [aspect * (screenHeight / unit), screenHeight / unit];
    framed(home.current, layout.station, 0, across, up);
    framed(frame.current, layout.station, now, across, up);
    if (now !== out.current) onLeaving(now);
    out.current = now;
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
        <Earth {...{ gone, frame, home, moonTrue }} onReady={onEarth} />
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
          <Prepared />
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
          <Prepared />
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
          <Prepared />
        </Suspense>
      </group>
      <group ref={places.sun}>
        <SunScene {...{ sandbox, layout, calm }} distance={OUTSIDE / unit} />
      </group>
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
          onTap={onEmpty}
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

/**
 * The places are not drawn until somebody flies there. Their programs are made ready beforehand, or the
 * picture would stop just as the ship sets out.
 */
function Prepared() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    // If the picture is lost meanwhile, there is nothing to prepare.
    gl.compileAsync(scene, camera).catch(() => undefined);
  }, [gl, scene, camera]);
  return null;
}
