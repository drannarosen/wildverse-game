import { type Change, type Changed, type Event, nextToFind, type Way } from '../game/sandbox';
import { type Line, say } from './line';

/** What the crew says in the professor's sandbox, at our own Sun. */
export const today = say(
  'sun-call',
  'This is our own Sun. The planets are where they really are today.',
  'professor',
);
const opening = [
  today,
  say('sun-confess', 'I only want to throw one.', 'darcy'),
  say('sun-who', 'Darcy may not. Pilots, you may.'),
];
const again = say('sun-again', 'The planets are back where they belong. Throw something.');

const ask: Record<Way, Line[]> = {
  fell: [
    say(
      'sun-ask-fall',
      'Touch the dark to make a world. Touch it again to let it go.',
      'professor',
    ),
  ],
  around: [
    say(
      'sun-ask-around',
      'Make another, and throw it. Can it go all the way around the Sun?',
      'professor',
    ),
    say('sun-how', 'Pull it and let go. Or touch where it should fly.'),
  ],
  away: [say('sun-ask-away', 'Can you throw one so fast that it never comes back?', 'professor')],
};
/** A world waits in the dark, and time stands still for it. */
export const letGo = say('sun-let-go', 'Touch your world again, and it will fly.');
const free = say(
  'sun-free',
  'You found all three ways! Now throw anything. Even a star.',
  'professor',
);

const first: Record<Way, Line> = {
  fell: say(
    'sun-fell',
    'Into the Sun! It was not going sideways fast enough to miss.',
    'professor',
  ),
  around: say(
    'sun-around',
    'All the way around! It is always falling, and it always misses the Sun.',
    'professor',
  ),
  away: say('sun-away', 'Gone for ever! The Sun could not pull it back.', 'professor'),
};
const later: Record<Way, Line> = {
  fell: say('sun-fell-again', 'Into the Sun again. The Sun did not notice.'),
  around: say('sun-around-again', 'Around it goes. That one may stay.'),
  away: say('sun-away-again', 'Gone. I did not like that one anyway.'),
};
/** The Sun does notice a star: it is as heavy as the Sun itself. */
const starFell = say(
  'sun-star-fell',
  'A star fell in! Now the Sun is twice as heavy. Watch the planets.',
  'professor',
);
const crash = say(
  'sun-crash',
  'They hit, and became one. Real worlds might break apart.',
  'professor',
);
const lost = say('sun-lost', 'You have thrown a world away. I hope nobody needed it.');

/** Said once each, when it first matters. */
export const remarks = {
  high: say(
    'sun-high',
    'It is too slow to leave, so it will come back. Look from farther away.',
    'professor',
  ),
  star: say('sun-star', 'That was a star. You threw a star. I am almost impressed.'),
  number: say(
    'sun-number',
    'The number is how many kilometers it flies in one second.',
    'professor',
  ),
  outer: say(
    'sun-outer',
    'Out here are the giants. Jupiter, Saturn, Uranus and Neptune.',
    'professor',
  ),
  size: say(
    'sun-size',
    'We drew them much too big. Really, they would look like tiny dots.',
    'professor',
  ),
};
/** Said while time stands still for the one he has touched, so that he can change it. */
export const whatIf = {
  ask: say('sun-change', 'Make it heavier, or make it lighter. Or make it vanish!'),
  magic: say('sun-magic', 'My magic changes only how heavy it is. What happens next is real.'),
  guess: say(
    'sun-guess',
    'What will happen? Make a guess. Then touch the dark, and watch.',
    'professor',
  ),
  goOn: say('sun-go-on', 'Touch the dark, and time goes on.'),
  limit: say('sun-limit', 'No. That is enough magic for one world.'),
  asHeavy: say(
    'sun-as-heavy',
    'Stop. That one is about as heavy as the Sun now. I felt it from here.',
  ),
};
/** Said once he has had time to see it for himself. */
const seen = {
  noSun: say(
    'sun-gone',
    'No Sun, so nothing pulls them around. They all fly straight on.',
    'professor',
  ),
  sunHeavier: say(
    'sun-heavier',
    'A heavier Sun pulls harder, so the planets swing in close and fast.',
    'professor',
  ),
  sunLighter: say(
    'sun-lighter',
    'A lighter Sun pulls less. Their paths grow, and some may never close.',
    'professor',
  ),
  planetGone: say(
    'sun-planet-gone',
    'Did the others notice? Hardly. The Sun does most of the pulling.',
    'professor',
  ),
  samePath: say(
    'sun-same-path',
    'It goes the same way as before! Its own weight hardly matters.',
    'professor',
  ),
  pullsBack: say(
    'sun-pulls-back',
    'It is so heavy now that it pulls the Sun around, too.',
    'professor',
  ),
};
/** A star that heavy would not look the same. Said once. */
export const oneThing = say(
  'sun-one-thing',
  'A real one would be bigger and brighter too. We changed only one thing.',
  'professor',
);
/** A planet leaves, and nothing was thrown at it. */
const drifts = say(
  'sun-drifts',
  'That one is leaving for ever. Nothing pulls it back.',
  'professor',
);

/**
 * What there is to see after this one was changed. `suns` is how many Suns it weighs now. Without
 * the Sun, that is what decides everything.
 */
export function linesAfterChange(name: string, how: Change, suns: number, sunGone: boolean): Line {
  if (sunGone) return seen.noSun;
  if (name === 'Sun') return how === 'heavier' ? seen.sunHeavier : seen.sunLighter;
  if (how === 'gone') return seen.planetGone;
  return suns >= PULLS_BACK ? seen.pullsBack : seen.samePath;
}
/** From this many Suns, a planet moves the Sun by a tenth of the way to itself. */
const PULLS_BACK = 1 / 10;

const parts: Record<number, string> = {
  2: 'twice',
  0.5: 'half',
  0.25: 'a quarter',
  0.125: 'an eighth',
};
/** The question that the sky on the screen now answers, so that nobody takes it for the real one. */
export function question(changed: readonly Changed[], thrown: number): string {
  const last = changed.at(-1);
  if (!last) return thrown > 0 ? 'What if something new flew in?' : 'The real planets';
  const { name, times } = last;
  if (times === 0) return `What if there were no ${name}?`;
  const it = name === 'Sun' || name === 'Moon' ? `the ${name}` : name;
  const much = parts[times] ?? `${times.toLocaleString('en-US')} times`;
  return `What if ${it} were ${much} as heavy?`;
}

export const full = say('sun-full', 'The sky is full. Put the planets back, and begin again.');
export const putBack = say('sun-back', 'The real planets again. As if nothing happened.');

/**
 * One for each. Checked on 2026-12-23 against NASA's facts pages:
 * https://science.nasa.gov/sun/facts/ , /mercury/facts/ , /venus/venus-facts/ , /mars/facts/ ,
 * /jupiter/jupiter-facts/ , /saturn/facts/ , /uranus/facts/ , /neptune/neptune-facts/ and
 * /dwarf-planets/pluto/facts/
 */
const about: Record<string, Line> = Object.fromEntries(
  Object.entries({
    Sun: 'This is the Sun. More than a million Earths would fit inside it.',
    Mercury: 'This is Mercury. It goes around the Sun in only 88 days.',
    Venus: 'This is Venus, the hottest planet. Its thick air traps the heat.',
    Earth: 'This is Earth. You are here!',
    Moon: 'This is the Moon. We drew it farther out, so that you can see it.',
    Mars: 'This is Mars. It is red because the iron in it has rusted.',
    Jupiter: 'This is Jupiter, the largest planet. It could hold a thousand Earths.',
    Saturn: 'This is Saturn. Its rings are pieces of ice and rock.',
    Uranus: 'This is Uranus. It spins lying on its side.',
    Neptune: 'This is Neptune. One lap around the Sun takes about 165 years.',
    Pluto: 'This is Pluto. It is a dwarf planet, smaller than our Moon.',
  }).map(([name, text]) => [name, say(`sun-is-${name.toLowerCase()}`, text, 'professor')]),
);
export const aboutBody = (name: string): Line | undefined => about[name];

/** What to try now. */
export const askNext = (found: readonly Way[]): Line[] => {
  const next = nextToFind(found);
  return next ? ask[next] : [free];
};

/** What is said on arriving. */
export const linesForSun = (found: readonly Way[], returning: boolean): Line[] => [
  ...(returning ? [again] : opening),
  ...askNext(found),
];

/** What is said about something that happened. `found` is what they had found before it. */
export function linesAfter(
  type: Event['type'],
  found: readonly Way[],
  isStar = false,
  changed = false,
): Line[] {
  if (type === 'crash') return [crash];
  if (type === 'lost') return [changed ? drifts : lost];
  const star = type === 'fell' && isStar;
  if (found.includes(type)) return [star ? starFell : later[type]];
  return [first[type], ...(star ? [starFell] : []), ...askNext([...found, type])];
}

export const everySunLine: Line[] = [
  ...opening,
  again,
  ...Object.values(ask).flat(),
  letGo,
  free,
  ...Object.values(first),
  ...Object.values(later),
  starFell,
  crash,
  lost,
  ...Object.values(remarks),
  ...Object.values(whatIf),
  ...Object.values(seen),
  oneThing,
  drifts,
  full,
  putBack,
  ...Object.values(about),
];
