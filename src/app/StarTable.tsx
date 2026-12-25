import { calledOf, type Destination, destinations } from '../content/destinations';
import { GLOBE, type Layout, PICK } from '../scene/layout';
import { Touch } from './Controls';
import jupiter from './deck/globe-jupiter.webp';
import mars from './deck/globe-mars.webp';
import signal from './deck/globe-signal.webp';
import star from './deck/globe-star.webp';
import sun from './deck/globe-sun.webp';
import trappist from './deck/globe-trappist.webp';
import { useKeptPictures } from './useKeptPictures';

/** Pictures from the places themselves: see art/deck/pack.mjs. */
const globes: Record<Destination, string> = { jupiter, mars, star, signal, trappist, sun };
const addresses = Object.values(globes);

type Props = {
  layout: Layout;
  /** Nova's pick. It is larger and lit, and the others are there as well. */
  pick: Destination;
  /** A quiet spell: the pick calls. */
  calling: boolean;
  onFly: (to: Destination) => void;
};

/** Where they can fly, as globes of light over the star table. */
export function StarTable({ layout, pick, calling, onFly }: Props) {
  const here = useKeptPictures(addresses);
  return destinations.map((place, i) => {
    const { x, y } = layout.station.globe(i);
    const lift = place === pick ? layout.station.lift : 0;
    return (
      <Touch
        key={place}
        className="globe"
        spot={{ x, y: y + lift }}
        size={place === pick ? PICK : GLOBE}
        label={`Fly to ${calledOf[place]}`}
        data-pick={place === pick}
        data-calling={place === pick && calling}
        onPress={() => onFly(place)}
      >
        <img src={here(globes[place])} alt="" draggable={false} />
      </Touch>
    );
  });
}
