import { Canvas, type CanvasProps, useFrame } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useRef, useState } from 'react';
import type { Line } from '../content/line';
import { pictureComing, pictureGone } from '../content/lines';
import { allHere, startAgain } from '../scene/loaders';
import { Pace, TOO_SLOW } from '../scene/pace';

/** Between tries, in milliseconds: time for a busy device to find room to draw. */
const TRY_AGAIN = 1000;
/** After this many tries in a row it is probably not going to work by itself. */
const ASK_FOR_HELP = 5;

type Props = CanvasProps & {
  /** The picture was lost, and a new one is starting from outside the star. */
  onLost: () => void;
  /** There is no picture, and this is what to say about it. */
  onRefused: (line: Line) => void;
  /** It draws so slowly that nobody can play. */
  onSlow: () => void;
};

/**
 * The 3D picture. A device can take the drawing connection away at any time, or refuse it, often
 * when it is short of memory. Then a new picture replaces the old one. The game itself lives
 * outside the picture, so nothing the boys have done is lost.
 */
export function Picture({ onLost, onRefused, onSlow, children, ...canvas }: Props) {
  /** Counts pictures, so that each is a new canvas. A lost one cannot be used again. */
  const [number, setNumber] = useState(0);
  const [refused, setRefused] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only another refusal sets this off.
  useEffect(() => {
    if (refused === 0) return;
    if (refused === 1) onRefused(pictureComing);
    if (refused === ASK_FOR_HELP) onRefused(pictureGone);
    const timer = setTimeout(() => {
      startAgain();
      setNumber((n) => n + 1);
    }, TRY_AGAIN);
    return () => clearTimeout(timer);
  }, [refused]);

  return (
    <>
      <Refusal key={number} onRefused={() => setRefused((n) => n + 1)}>
        <Canvas
          {...canvas}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', () => {
              // One that has already been replaced also loses its connection, on purpose.
              if (!gl.domElement.isConnected) return;
              startAgain();
              onLost();
              setNumber((n) => n + 1);
            });
          }}
        >
          {children}
          <Watch onSlow={onSlow} />
          {refused > 0 && <Shown onShown={() => setRefused(0)} />}
        </Canvas>
      </Refusal>
      {refused > 0 && (
        <p className="no-picture" role="status">
          {(refused < ASK_FOR_HELP ? pictureComing : pictureGone).text}
        </p>
      )}
    </>
  );
}

/** Tells when a picture is drawn with everything it needs. Only then has the trouble passed. */
function Shown({ onShown }: { onShown: () => void }) {
  useFrame(() => {
    if (allHere()) onShown();
  });
  return null;
}

/** Two slow spells one after the other, so that a busy moment is not taken for a slow device. */
function Watch({ onSlow }: { onSlow: () => void }) {
  const watch = useRef({ pace: new Pace(), last: 0, slow: 0 });
  useFrame(() => {
    const { current } = watch;
    const now = performance.now();
    const seconds = (now - current.last) / 1000;
    const first = current.last === 0;
    current.last = now;
    // While it is still loading, long pictures mean nothing.
    if (first || !allHere()) return;
    const middle = current.pace.frame(seconds);
    if (middle === null) return;
    current.slow = middle > TOO_SLOW ? current.slow + 1 : 0;
    if (current.slow === 2) onSlow();
  });
  return null;
}

type RefusalProps = { children: ReactNode; onRefused: () => void };

/** Catches the error of a picture that could not start, which would otherwise end the game. */
class Refusal extends Component<RefusalProps, { refused: boolean }> {
  override state = { refused: false };
  static getDerivedStateFromError = () => ({ refused: true });
  override componentDidCatch() {
    this.props.onRefused();
  }
  override render() {
    return this.state.refused ? null : this.props.children;
  }
}
