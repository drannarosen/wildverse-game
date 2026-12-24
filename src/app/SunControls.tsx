import { type PointerEvent, type ReactNode, useEffect, useState } from 'react';
import { question } from '../content/sunLines';
import { type Change, MOST_THROWN, ways } from '../game/sandbox';
import { CORNER, type Layout, PIECE } from '../scene/layout';
import { views } from '../scene/space';
import { Back, spotStyle, Touch } from './Controls';
import type { SandboxPlay } from './useSandbox';

type Props = { layout: Layout; sandbox: SandboxPlay; onLeave: () => void };

const thingNames = { world: 'a world', giant: 'a giant', star: 'a star' };

/** The three buttons that change the Sun or a planet, from left to right. */
const changes: { how: Change; label: string; picture: ReactNode }[] = [
  {
    how: 'lighter',
    label: 'half as heavy',
    picture: (
      <>
        <circle className="faint" r="21" />
        <path className="solid" d="M 0 -21 A 21 21 0 0 0 0 21 Z" />
      </>
    ),
  },
  {
    how: 'heavier',
    label: 'twice as heavy',
    picture: (
      <>
        <circle className="solid" cx="-17" r="15" />
        <circle className="solid" cx="17" r="15" />
      </>
    ),
  },
  { how: 'gone', label: 'vanish', picture: <circle className="nothing" r="21" /> },
];

/** The sky to throw into, and the buttons of the professor's sandbox. */
export function SunControls({ layout, sandbox, onLeave }: Props) {
  const { touch, view, paused, thing, found, buttons, chosen, bodies } = sandbox;
  if (!sandbox.open || !sandbox.there) return null;
  /** Where a touch is, in the layout's own units. */
  const spotOf = ({ clientX, clientY, currentTarget }: PointerEvent<HTMLElement>) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const unit = Math.min(height / layout.height, width / layout.width);
    return { x: (clientX - left - width / 2) / unit, y: (top + height / 2 - clientY) / unit };
  };
  return (
    <>
      <button
        type="button"
        className="field"
        aria-label="Throw something"
        onPointerDown={(event) => {
          // Keep following this finger, even over the other buttons.
          event.currentTarget.setPointerCapture(event.pointerId);
          touch.down(event.pointerId, spotOf(event));
        }}
        onPointerMove={(event) => touch.move(event.pointerId, spotOf(event))}
        onPointerUp={(event) => touch.up(event.pointerId)}
        onPointerCancel={touch.cancel}
        onClick={(event) => event.detail === 0 && touch.key()}
      />
      <Clock layout={layout} sandbox={sandbox} />
      <div
        className="unseen"
        role="img"
        aria-label={`Found: ${found.join(', ') || 'nothing yet'}`}
      />
      <Back spot={layout.leave} label="Back to Nova Station" onPress={onLeave} />
      {buttons.things.map((one, i) => (
        <Touch
          key={one}
          spot={layout.thing(i)}
          size={PIECE}
          label={`Throw ${thingNames[one]}${one === thing ? ', chosen' : ''}`}
          onPress={() => sandbox.choose(one)}
        />
      ))}
      {chosen &&
        bodies.some(({ id, gone }) => id === chosen.id && !gone) &&
        changes.map(({ how, label, picture }, i) => (
          <Icon
            key={how}
            spot={layout.thing(i)}
            size={PIECE}
            label={`Make it ${label}`}
            onPress={() => sandbox.changeIt(how)}
          >
            {picture}
          </Icon>
        ))}
      {buttons.look && (
        <>
          <Icon
            spot={layout.farther}
            label="Look from farther away"
            dim={view === views.length - 1}
            onPress={() => sandbox.look(1)}
          >
            {/* Orbits drawn small, and drawn large. */}
            <ellipse className="orbit" rx="11" ry="6" />
            <ellipse className="orbit" rx="21" ry="12" />
            <ellipse className="orbit" rx="31" ry="18" />
            <circle className="dot" r="3.5" />
          </Icon>
          <Icon
            spot={layout.nearer}
            label="Look from closer"
            dim={view === 0}
            onPress={() => sandbox.look(-1)}
          >
            <ellipse className="orbit" rx="29" ry="17" />
            <circle className="dot" r="10" />
            <circle className="dot" cx="26" cy="7" r="5" />
          </Icon>
        </>
      )}
      {buttons.pause && (
        <Icon
          spot={layout.pause}
          label={paused ? 'Let time go on' : 'Stop time'}
          wanted={chosen !== null}
          onPress={sandbox.pause}
        >
          {paused ? (
            <path className="solid" d="M -11 -18 L 19 0 L -11 18 Z" />
          ) : (
            <path d="M -9 -16 V 16 M 9 -16 V 16" />
          )}
        </Icon>
      )}
      {buttons.putBack && (
        <Icon
          spot={layout.putBack}
          label="Put the planets back"
          wanted={sandbox.thrown >= MOST_THROWN}
          onPress={sandbox.putBack}
        >
          <path d="M -17 -9 A 20 20 0 1 1 -19 8 M -20 -24 L -18 -8 L -2 -10" />
        </Icon>
      )}
      {ways.map((way, i) => (
        <svg
          key={way}
          className="found"
          data-found={found.includes(way)}
          style={spotStyle(layout.found(i), 0.085)}
          viewBox="-50 -50 100 100"
          aria-hidden="true"
        >
          <circle className="sun" r={way === 'fell' ? 15 : 9} />
          {way === 'fell' && <path d="M 42 -34 L 21 -17 M 23 -32 L 20 -16 L 36 -13" />}
          {way === 'around' && <path d="M 30 -22 A 37 37 0 1 1 8 -36 M -4 -46 L 9 -36 L -3 -26" />}
          {way === 'away' && <path d="M -36 26 Q -8 34 38 -30 M 19 -32 L 39 -32 L 39 -12" />}
        </svg>
      ))}
    </>
  );
}

type IconProps = {
  spot: { x: number; y: number };
  label: string;
  dim?: boolean;
  size?: number;
  /** It calls, because it is the way on. */
  wanted?: boolean;
  onPress: () => void;
  children: ReactNode;
};

/** A round button with a picture. It grows into its place when it is new. */
function Icon(props: IconProps) {
  const { spot, label, size = CORNER, dim = false, wanted = false, onPress, children } = props;
  return (
    <Touch
      className="icon"
      data-dim={dim}
      data-wanted={wanted}
      spot={spot}
      size={size}
      label={label}
      onPress={onPress}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="disc" r="46" />
        {children}
      </svg>
    </Touch>
  );
}

const month = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The date in the sandbox. Seen from far away the months go by too fast to read. */
function Clock({
  layout,
  sandbox: { now, view, changed, thrown },
}: {
  layout: Layout;
  sandbox: SandboxPlay;
}) {
  const [text, setText] = useState('');
  useEffect(() => {
    const read = () => {
      const at = new Date(Date.UTC(2027, 0, 1) + now.current.time * 1000);
      setText(view === 0 ? month.format(at) : String(at.getUTCFullYear()));
    };
    read();
    const timer = setInterval(read, 100);
    return () => clearInterval(timer);
  }, [now, view]);
  return (
    <p
      className="date"
      style={{ ...spotStyle(layout.date, 0), width: undefined, height: undefined }}
    >
      <b>{text}</b>
      <em data-real={changed.length === 0 && thrown === 0}>{question(changed, thrown)}</em>
      <span>Real gravity. Sizes not to scale.</span>
    </p>
  );
}
