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

type Props = { layout: Layout; saying: Line | null; onTouch: (line: Line) => void };

/** The pets at Nova Station, their home. Each has something to say to a touch, one thing after another. */
export function Crew({ layout, saying, onTouch }: Props) {
  const touched = useRef<Record<PetName, number>>({ nova: 0, sophie: 0, darcy: 0 });
  return pets.map((name, i) => (
    <Touch
      key={name}
      className="crew"
      spot={layout.pets(i)}
      size={PET}
      label={cast[name].name}
      onPress={() => {
        chime(2 + i);
        const lines = petLines[name];
        const line = lines[touched.current[name]++ % lines.length];
        if (line) onTouch(line);
      }}
    >
      <Pet name={name} view="whole" talking={saying?.who === name} />
    </Touch>
  ));
}
