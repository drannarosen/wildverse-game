import { useEffect, useRef, useState } from 'react';
import type { Scenery } from './blaster/picture';

type Props = Scenery & {
  /** This device will not draw it now, or has no picture yet and no internet. */
  onRefused: () => void;
};

/** The moving picture of Nova Blaster. app/BlasterControls.tsx has the buttons over the rocks. */
export function Blaster(props: Props) {
  const place = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  /** How many pictures the device has taken away. */
  const [lost, setLost] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a lost picture is replaced by a new one
  useEffect(() => {
    // A canvas cannot be drawn on again once its picture is thrown away, so each gets its own.
    const canvas = document.createElement('canvas');
    place.current?.append(canvas);
    canvas.addEventListener('webglcontextlost', () => {
      if (!left) setLost((n) => n + 1);
    });
    let left = false;
    let stop = () => {};
    const start = async () => {
      // This part of the program comes after the first visit, so that the game opens sooner.
      const { Picture } = await import('./blaster/picture');
      if (left) return;
      const picture = new Picture(canvas);
      let now = 0;
      let last = performance.now();
      let frame = 0;
      const draw = (stamp: number) => {
        frame = requestAnimationFrame(draw);
        // After a while in another app, the game goes on where it was.
        const waited = Math.max(stamp - last, 0) / 1000;
        picture.keepUp(waited, latest.current);
        const passed = Math.min(waited, 0.1);
        last = stamp;
        now += passed;
        picture.draw(latest.current, now, passed);
      };
      frame = requestAnimationFrame(draw);
      stop = () => {
        cancelAnimationFrame(frame);
        picture.dispose();
      };
    };
    start().catch(() => {
      if (!left) latest.current.onRefused();
    });
    return () => {
      left = true;
      stop();
      canvas.remove();
    };
  }, [lost]);
  return <div ref={place} className="arcade-picture" />;
}
