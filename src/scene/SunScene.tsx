import { useFrame } from '@react-three/fiber';
import { type ReactNode, type RefObject, useMemo, useRef, useState } from 'react';
import { type Group, type Mesh, Vector4 } from 'three';
import { AU } from '../content/solarSystem';
import type { Body, Changed, Sandbox, Thing } from '../game/sandbox';
import { Glow } from './Glow';
import { Label } from './Label';
import { at, type Layout } from './layout';
import { Pulse } from './Pulse';
import { Shock } from './Shock';
import { SolarPlanet } from './SolarPlanet';
import { Star } from './Star';
import { drawnSize, type Hand, nearSun, placesOf, type Space, speedOf, toScreen } from './space';
import { Trail } from './Trail';

const colors: Record<string, string> = {
  Mercury: '#b9a794',
  Venus: '#f1d59a',
  Earth: '#6fb4ff',
  Mars: '#f0824e',
  Jupiter: '#e8bd92',
  Saturn: '#ecd49a',
  Uranus: '#9fe6e6',
  Neptune: '#86cdf5',
  Pluto: '#c9a68a',
};
/** For what is thrown, in turn, so that each can be told from the last. */
const tints = ['#8df0b2', '#ff9de0', '#ffd97a', '#b9a2ff', '#7fe3f4', '#ff9d7a'];
const tintOf = ({ id, name }: Pick<Body, 'id' | 'name'>) =>
  name === 'star' ? '#ffd9a0' : (colors[name] ?? tints[id % tints.length] ?? '#ffffff');
/** Mercury, Venus, Earth, the Moon and Mars. */
const near = ({ from }: Pick<Body, 'from'>) => from < 2 * AU;
const isStar = (name: string) => name === 'Sun' || name === 'star';
/** The radius of each thing on its button. */
const ON_BUTTON: Record<Thing, number> = { world: 0.026, giant: 0.043, star: 0.036 };
const GOLD = '#ffd97a';

/** Where two bodies met, for a ring of light. The place is in cm from the middle. */
export type Flash = { id: number; at: [number, number, number]; big: boolean };
/** The path of one that is gone. */
export type Ghost = Pick<Body, 'id' | 'name' | 'path'>;

/** What the scene needs to know. What changes in every frame is in a ref. */
export type SandboxView = {
  open: boolean;
  /** The ship is there. */
  there: boolean;
  now: RefObject<Sandbox>;
  /** Which bodies there are now. */
  bodies: Body[];
  ghosts: Ghost[];
  /** Layout units for each astronomical unit. */
  scale: RefObject<number>;
  /** The one that he is about to change. */
  chosen: { id: number } | null;
  /** Which of ours are not as heavy as they really are. */
  changed: readonly Changed[];
  /** The paths of the real planets, to compare with, once something was changed. */
  real: Ghost[];
  thing: Thing;
  /** What there is to choose from. */
  buttons: { things: readonly Thing[] };
  hand: RefObject<Hand | null>;
  holding: boolean;
  /** How many have fallen into the Sun. It wobbles at each. */
  falls: number;
  flash: Flash | null;
  /** Let this many seconds go by. */
  tick: (seconds: number) => void;
};

type Props = {
  sandbox: SandboxView;
  layout: Layout;
  /** From the camera to the Sun once there, in layout units. */
  distance: number;
  calm: boolean;
};

/** Our own Sun and planets, moved by gravity alone, in layout units. */
export function SunScene({ sandbox, layout, distance, calm }: Props) {
  const { space } = layout;
  const { bodies, now, scale, ghosts, there, falls, flash, chosen, changed, real } = sandbox;
  const drawn = useRef(new Map<number, Group>());
  const lights = useRef(new Map<number, Vector4[]>());
  /** Each body's place now, in cm from the middle, for the end of its path. */
  const places = useRef(new Map<number, [number, number, number]>());

  /** Where each is on the screen, and how large, for what is drawn beside it. */
  const beside = useRef(new Map<number, { x: number; y: number; size: number }>());

  const lightsOf = (id: number) => {
    const known = lights.current.get(id);
    if (known) return known;
    const made = [new Vector4(0, 0, 1, 1), new Vector4(0, 0, 1, 0)];
    lights.current.set(id, made);
    return made;
  };

  useFrame((_, frameSeconds) => {
    sandbox.tick(Math.min(frameSeconds, 0.05));
    const { bodies: all } = now.current;
    const spots = placesOf(now.current);
    const sun = spots[0];
    if (!sun) return;
    const sunOnScreen = toScreen(space, scale.current, sun);
    const slant = Math.sqrt(1 - space.flat ** 2);
    all.forEach((body, i) => {
      const spot = spots[i];
      const one = drawn.current.get(body.id);
      if (!spot) return;
      places.current.set(body.id, [spot.x * AU, spot.y * AU, spot.z * AU]);
      if (!one) return;
      let size = drawnSize(body.radius, isStar(body.name), scale.current);
      // From the star's sky only the Sun and its nearest planets are seen.
      if (!there && !near(body)) size = 0;
      // Seen from farther away it would run into Earth, and too fast to follow.
      if (body.name === 'Moon') size *= Math.min(Math.max(scale.current / 0.147 - 1, 0), 1);
      const { x, y, z } = toScreen(space, scale.current, spot.shown);
      if (!isStar(body.name) && !all[0]?.gone) {
        size *= nearSun(Math.hypot(x - sunOnScreen.x, y - sunOnScreen.y), scale.current);
      }
      beside.current.set(body.id, { x, y, size });
      // Drawn larger as it is farther away, so that it is seen exactly where it should be.
      const larger = (distance - z) / distance;
      one.position.set(x * larger, y * larger, z);
      one.scale.setScalar(Math.max(size * larger, 1e-5));

      // The way to the two stars that light it most. Their real light would fall off with the
      // square of the distance, far too much to show, so only their shares are kept.
      const mine = lightsOf(body.id);
      const stars = all.flatMap(({ name, gone }, j) => {
        const star = spots[j];
        if (j === i || !star || gone || !isStar(name)) return [];
        const [dx, dy, dz] = [star.x - spot.x, star.y - spot.y, star.z - spot.z];
        const far = Math.hypot(dx, dy, dz) || 1;
        const [up, front] = [dy * space.flat + dz * slant, dz * space.flat - dy * slant];
        return [{ to: [dx / far, up / far, front / far] as const, share: 1 / far ** 2 }];
      });
      stars.sort((a, b) => b.share - a.share);
      const total = stars.slice(0, 2).reduce((sum, { share }) => sum + share, 0);
      mine.forEach((light, k) => {
        const star = stars[k];
        if (star) light.set(...star.to, star.share / total);
        else light.setW(0);
      });
    });
  });

  const trail = { space, scale, distance };
  return (
    <group>
      {there &&
        real.map((ghost) => (
          <Trail
            key={ghost.id}
            {...trail}
            path={() => ghost.path}
            color={tintOf(ghost)}
            strength={0.22}
          />
        ))}
      {ghosts.map((ghost) => (
        <Trail
          key={ghost.id}
          {...trail}
          path={() => ghost.path}
          color={tintOf(ghost)}
          strength={0.4}
        />
      ))}
      {bodies.map((body) => (
        <group key={body.id}>
          {body.path.length > 0 && (there || near(body)) && (
            <Trail
              {...trail}
              path={() => now.current.bodies.find(({ id }) => id === body.id)?.path}
              head={() => places.current.get(body.id)}
              color={tintOf(body)}
              strength={body.thrown ? 1 : 0.5}
            />
          )}
          <group
            ref={(group) => {
              if (group) drawn.current.set(body.id, group);
              else drawn.current.delete(body.id);
            }}
          >
            {body.gone ? null : isStar(body.name) ? (
              <Star
                glow={1}
                hot={false}
                bounces={body.name === 'Sun' ? falls : 0}
                calm={calm}
                onTap={() => {}}
              />
            ) : (
              <SolarPlanet
                name={body.name}
                tint={tintOf(body)}
                seed={body.id}
                flat={space.flat}
                lights={lightsOf(body.id)}
              />
            )}
          </group>
        </group>
      ))}
      {there && (
        <Lifted distance={distance}>
          {bodies.map(({ id, name, gone }) => {
            const times = changed.find((one) => one.name === name)?.times;
            const mine = chosen?.id === id;
            if (!mine && times === undefined) return null;
            return (
              <Beside
                key={id}
                at={() => beside.current.get(id)}
                ring={mine ? GOLD : gone ? '#8f8aa8' : null}
                text={times ? timesText(times) : null}
              />
            );
          })}
        </Lifted>
      )}
      {there && flash && (
        <Lifted distance={distance}>
          <Burst key={`${flash.id}-${falls}`} {...{ flash, space, calm }} scale={scale} />
        </Lifted>
      )}
      {there && (
        <Lifted distance={distance}>
          <Throwing {...{ sandbox, space, calm }} />
        </Lifted>
      )}
      {there &&
        sandbox.open &&
        sandbox.buttons.things.map((thing, i) => (
          <group key={thing} position={at(layout.thing(i))}>
            <Arrive calm={calm}>
              <Glow size={0.2} color="#8fa6ff" strength={thing === sandbox.thing ? 0.4 : 0.12} />
              <mesh raycast={() => null}>
                <ringGeometry args={[thing === sandbox.thing ? 0.066 : 0.0685, 0.0715, 96]} />
                <meshBasicMaterial
                  color={thing === sandbox.thing ? GOLD : '#8f8aa8'}
                  toneMapped={false}
                />
              </mesh>
              <group scale={ON_BUTTON[thing]}>
                <Sample {...{ thing, calm }} flat={space.flat} />
              </group>
            </Arrive>
          </group>
        ))}
    </group>
  );
}

const timesText = (times: number) =>
  ({ 0.5: '½', 0.25: '¼', 0.125: '⅛' })[times] ?? `×${times.toLocaleString('en-US')}`;

type BesideProps = {
  at: () => { x: number; y: number; size: number } | undefined;
  /** The color of a ring around it. */
  ring: string | null;
  /** What to write under it. */
  text: string | null;
};

/** What is drawn around a body and under it. It goes where the body goes. */
function Beside({ at: where, ring, text }: BesideProps) {
  const group = useRef<Group>(null);
  const circle = useRef<Mesh>(null);
  const label = useRef<Group>(null);
  useFrame(() => {
    const now = where();
    if (!now || !group.current) return;
    group.current.position.set(now.x, now.y, 0);
    const wide = Math.max(now.size, 0.004) + 0.018;
    circle.current?.scale.setScalar(wide);
    label.current?.position.set(0, -wide - 0.024, 0);
  });
  return (
    <group ref={group}>
      {ring && (
        <mesh ref={circle} raycast={() => null} renderOrder={4}>
          <ringGeometry args={[0.93, 1, 96]} />
          <meshBasicMaterial color={ring} depthTest={false} transparent toneMapped={false} />
        </mesh>
      )}
      <group ref={label}>{text && <Label text={text} size={0.052} color={GOLD} />}</group>
    </group>
  );
}

/** Seconds for a new button to grow into its place. */
const ARRIVE = 0.6;

/** What is new grows into its place, and a little past it. */
function Arrive({ calm, children }: { calm: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  const seconds = useRef(calm ? ARRIVE : 0);
  useFrame((_, frame) => {
    seconds.current = Math.min(seconds.current + Math.min(frame, 0.05), ARRIVE);
    const left = 1 - seconds.current / ARRIVE;
    group.current?.scale.setScalar(Math.max(1 - left ** 3 + 0.5 * left ** 2 * (1 - left), 1e-3));
  });
  return (
    <group ref={group} scale={calm ? 1 : 1e-3}>
      {children}
    </group>
  );
}

/** Nearer to us than everything else, and yet seen in the same place. */
function Lifted({ distance, children }: { distance: number; children: ReactNode }) {
  const up = 0.15;
  return (
    <group position-z={up} scale={(distance - up) / distance}>
      {children}
    </group>
  );
}

/** From the upper left and in front. */
const lamp = [new Vector4(-0.55, 0.5, 0.67, 1), new Vector4(0, 0, 1, 0)];

function Sample({ thing, flat, calm }: { thing: Thing; flat: number; calm: boolean }) {
  if (thing === 'star')
    return <Star glow={1} hot={false} bounces={0} calm={calm} onTap={() => {}} />;
  return (
    <SolarPlanet
      name={thing}
      tint={thing === 'world' ? '#8df0b2' : '#ffb98a'}
      seed={3}
      flat={flat}
      lights={lamp}
    />
  );
}

type ThrowingProps = { sandbox: SandboxView; space: Space; calm: boolean };

/** The world in his hand, and the arrow that shows which way and how fast it will go. */
function Throwing({ sandbox: { hand, scale, holding, now }, space, calm }: ThrowingProps) {
  const world = useRef<Group>(null);
  const arrow = useRef<Group>(null);
  const shaft = useRef<Mesh>(null);
  const tip = useRef<Mesh>(null);
  const number = useRef<Group>(null);
  const [quick, setQuick] = useState(0);
  const [thing, setThing] = useState<Thing>('world');

  useFrame(() => {
    const { current } = hand;
    if (!world.current || !arrow.current || !shaft.current || !tip.current || !number.current) {
      return;
    }
    world.current.visible = current !== null;
    arrow.current.visible = Boolean(current?.to);
    if (!current) return;
    if (current.thing !== thing) setThing(current.thing);
    const from = toScreen(space, scale.current, { ...current.at, z: 0 });
    world.current.position.set(from.x, from.y, 0);
    if (!current.to) return;
    const to = toScreen(space, scale.current, { ...current.to, z: 0 });
    const long = Math.max(Math.hypot(to.x - from.x, to.y - from.y), 0.001);
    arrow.current.position.set(from.x, from.y, 0);
    arrow.current.rotation.z = Math.atan2(to.y - from.y, to.x - from.x);
    const head = Math.min(0.03, long * 0.5);
    shaft.current.position.x = (long - head) / 2;
    shaft.current.scale.x = Math.max(long - head, 0.001);
    tip.current.position.x = long - head;
    tip.current.scale.setScalar(head);
    const outward = (long + 0.05) / long;
    number.current.position.set(
      from.x + (to.x - from.x) * outward,
      from.y + (to.y - from.y) * outward + 0.01,
      0,
    );
    const speed = speedOf(current, scale.current);
    const rounded = Math.round(Math.hypot(speed.x, speed.y));
    if (rounded !== quick) setQuick(rounded);
  });

  const seed = now.current.next;
  const tint = tintOf({ id: seed, name: thing });
  return (
    <group>
      <group ref={world} visible={false}>
        <Pulse on={holding}>
          <Glow size={0.16} color={tint} strength={0.5} />
          <group scale={thing === 'star' ? 0.034 : thing === 'giant' ? 0.032 : 0.02}>
            {thing === 'star' ? (
              <Star glow={1} hot={false} bounces={0} calm={calm} onTap={() => {}} />
            ) : (
              <SolarPlanet name={thing} tint={tint} seed={seed} flat={space.flat} lights={lamp} />
            )}
          </group>
        </Pulse>
      </group>
      <group ref={arrow} visible={false}>
        <mesh ref={shaft} raycast={() => null} renderOrder={4}>
          <planeGeometry args={[1, 0.007]} />
          <meshBasicMaterial color={GOLD} depthTest={false} transparent toneMapped={false} />
        </mesh>
        <mesh ref={tip} raycast={() => null} renderOrder={4}>
          <circleGeometry args={[1, 3]} />
          <meshBasicMaterial color={GOLD} depthTest={false} transparent toneMapped={false} />
        </mesh>
      </group>
      <group ref={number}>
        {holding && hand.current?.to && <Label text={String(quick)} size={0.06} color={GOLD} />}
      </group>
    </group>
  );
}

type BurstProps = { flash: Flash; space: Space; scale: SandboxView['scale']; calm: boolean };

/** Light goes out from where two bodies met. */
function Burst({ flash, space, scale, calm }: BurstProps) {
  const group = useRef<Group>(null);
  const place = useMemo(
    () => ({ x: flash.at[0] / AU, y: flash.at[1] / AU, z: flash.at[2] / AU }),
    [flash],
  );
  useFrame(() => {
    const { x, y } = toScreen(space, scale.current, place);
    group.current?.position.set(x, y, 0);
  });
  return (
    <group ref={group}>
      <Shock size={flash.big ? 1.2 : 0.5} color="#ffb35e" seconds={1.5} calm={calm} />
    </group>
  );
}
