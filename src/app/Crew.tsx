import { useRef } from 'react';
import { chime } from '../audio/chime';
import type { Line } from '../content/line';
import { petLines } from '../content/lines';
import { type Layout, PET } from '../scene/layout';
import { Touch } from './Controls';
import { Pet } from './Pet';
import type { PetName } from './petArt';
import { cast } from './Radio';

const pets: PetName[] = ['sophie', 'nova', 'darcy'];

type Props = {
  layout: Layout;
  saying: Line | null;
  /** What there is to do, which Nova says to every touch. */
  toDo: Line;
  onTouch: (lines: Line[]) => void;
};

/**
 * The pets on the deck, their home. Each has something to say to a touch, one thing after another.
 * Nova is in command: she says what to do, at first alone and then after a word of her own.
 */
export function Crew({ layout, saying, toDo, onTouch }: Props) {
  const touched = useRef<Record<PetName, number>>({ nova: 0, sophie: 0, darcy: 0 });
  return pets.map((name, i) => (
    <Touch
      key={name}
      className="crew"
      spot={layout.station.pets(i)}
      size={PET}
      label={cast[name].name}
      onPress={() => {
        chime(2 + i);
        const lines: (Line | undefined)[] =
          name === 'nova' ? [undefined, ...petLines.nova] : petLines[name];
        const line = lines[touched.current[name]++ % lines.length];
        onTouch([...(line ? [line] : []), ...(name === 'nova' ? [toDo] : [])]);
      }}
    >
      <Pet name={name} view="whole" talking={saying?.who === name} />
    </Touch>
  ));
}
