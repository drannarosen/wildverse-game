import { memo, useEffect, useRef } from 'react';
import { loudness } from '../audio/voice';
import { type PetName, petShapes } from './petArt';

/** What is seen of the pet, on its sheet of 800 by 900: all of it, or its face for the radio. */
const views = { whole: '0 40 800 820', face: '30 50 740 740' };

type Props = {
  name: PetName;
  view: keyof typeof views;
  /** The mouth moves with the voice that is heard. */
  talking: boolean;
};

/** One of the crew as a cartoon. app.css makes it blink and wag. */
export function Pet({ name, view, talking }: Props) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!talking) return;
    let open = 0;
    let frame = 0;
    const move = () => {
      // Half of the way each time, so that the mouth neither jumps nor lags behind.
      open += (loudness() - open) / 2;
      svg.current?.style.setProperty('--open', open.toFixed(2));
      frame = requestAnimationFrame(move);
    };
    move();
    return () => {
      cancelAnimationFrame(frame);
      svg.current?.style.setProperty('--open', '0');
    };
  }, [talking]);

  return (
    <svg
      ref={svg}
      className="pet"
      viewBox={views[view]}
      data-pet={name}
      data-talking={talking}
      aria-hidden="true"
    >
      <Shapes name={name} id={`${name}-${view}`} />
    </svg>
  );
}

const Shapes = memo(({ name, id }: { name: PetName; id: string }) => (
  // biome-ignore lint/security/noDangerouslySetInnerHtml: our own drawing, with nothing from outside.
  <g dangerouslySetInnerHTML={{ __html: petShapes(name, id) }} />
));
