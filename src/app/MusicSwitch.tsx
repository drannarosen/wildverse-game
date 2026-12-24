import { type MusicChoice, nextMusic } from '../game/music';
import { CORNER, type Spot } from '../scene/layout';
import { Touch } from './Controls';

const says: Record<MusicChoice, string> = {
  full: 'Music is on',
  soft: 'Music is soft',
  off: 'Music is off',
};

type Props = { spot: Spot; choice: MusicChoice; onChoose: (choice: MusicChoice) => void };

/** Turns the music down and off, and never the voices, which tell a child what to do. */
export function MusicSwitch({ spot, choice, onChoose }: Props) {
  return (
    <Touch
      className="music"
      spot={spot}
      size={CORNER}
      label={says[choice]}
      data-choice={choice}
      onPress={() => onChoose(nextMusic(choice))}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="disc" r="46" />
        <g className="note" transform={choice === 'off' ? undefined : 'translate(-10 0)'}>
          <path d="M -9 17 V -19 L 13 -24 V 12" />
          <ellipse cx="-15" cy="18" rx="7" ry="5.5" />
          <ellipse cx="7" cy="13" rx="7" ry="5.5" />
        </g>
        {choice !== 'off' && <path d="M 17 -11 A 16 16 0 0 1 17 11" />}
        {choice === 'full' && <path d="M 25 -20 A 28 28 0 0 1 25 20" />}
        {choice === 'off' && <path className="slash" d="M -25 27 L 25 -27" />}
      </svg>
    </Touch>
  );
}
