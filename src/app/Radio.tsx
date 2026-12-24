import type { CSSProperties } from 'react';
import type { Line, Speaker } from '../content/line';
import { CORNER, type Spot } from '../scene/layout';
import { Touch } from './Controls';
import { Pet } from './Pet';
import { isPet, petSky } from './petArt';

/** Everyone has a name for the captions and a colour for the radio's glow. */
export const cast: Record<Speaker, { name: string; color: string }> = {
  nova: { name: 'Commander Nova', color: '#c9b6ff' },
  sophie: { name: 'Captain Sophie', color: '#ff9d7a' },
  darcy: { name: 'Lieutenant Darcy', color: '#7fe3d4' },
  professor: { name: 'Professor Anna', color: '#ffd77a' },
};

type Props = {
  spot: Spot;
  saying: Line | null;
  /** Whose face is in it. Nobody's while the pets are there themselves. */
  face: Speaker | null;
  onPress: () => void;
};

/**
 * The ship's radio: it shows who is on it, glows while someone talks, and a touch makes them say it
 * again. There is no drawing of the professor, who has only the sign of the radio.
 */
export function Radio({ spot, saying, face, onPress }: Props) {
  const { color } = cast[saying?.who ?? face ?? 'nova'];
  const pet = face !== null && isPet(face) ? face : null;
  return (
    <Touch
      className="radio"
      spot={spot}
      size={CORNER}
      style={{ '--voice': color } as CSSProperties}
      label="Hear it again"
      data-saying={saying?.id ?? ''}
      onPress={onPress}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="disc" r="46" style={pet ? { fill: petSky(pet)[1] } : undefined} />
        {pet ? (
          <path className="wave" d="M 49 10 A 50 50 0 0 1 35 36 M -49 10 A 50 50 0 0 0 -35 36" />
        ) : (
          <>
            <circle className="heart" r="8" />
            <path
              className="wave"
              d="M 16 -15 A 22 22 0 0 1 16 15 M -16 -15 A 22 22 0 0 0 -16 15"
            />
            <path
              className="wave"
              d="M 25 -24 A 35 35 0 0 1 25 24 M -25 -24 A 35 35 0 0 0 -25 24"
            />
          </>
        )}
      </svg>
      {/* The key makes each one pop up in place of the last. */}
      {pet && <Pet key={pet} name={pet} view="face" talking={saying?.who === pet} />}
    </Touch>
  );
}
