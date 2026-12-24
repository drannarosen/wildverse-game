import type { PilotId } from '../game/mission';
import type { Call, Signal } from '../game/sounds';
import { type Line, say } from './line';
import { type Part, type Word, words } from './words';

/** What the crew says at the lost pod. */
const opening = [
  say(
    'signal-call',
    'A lost pod is calling. There is an egg inside, and it wants something. Darcy?',
  ),
  say('signal-confess', 'I fixed its radio. Now it says only one word.', 'darcy'),
  say(
    'signal-who',
    'This job needs good ears. Pilots, bring a grown-up. Four ears are better than two.',
  ),
];
const again = say('signal-again', 'Another word from the pod. Who will listen?');

export const flyToPod: Record<PilotId, Line> = {
  hayes: say('signal-hayes', 'Pilot Hayes. Ears up.'),
  grant: say('signal-grant', 'Pilot Grant. Ears up.'),
};

export const listenToPod = say('signal-listen', 'Listen to the pod.');

/** What the words of a puzzle have in common, with a pair that is in none of them. */
const teach: Record<Part, Line> = {
  rhyme: say('signal-teach-rhyme', 'Cat and mat rhyme. They sound the same at the end.'),
  first: say(
    'signal-teach-first',
    'Cat and kite start with the same sound. Say them slowly, and listen.',
  ),
  last: say(
    'signal-teach-last',
    'Cat and kite end with the same sound. Say them slowly, and listen.',
  ),
  middle: say(
    'signal-teach-middle',
    'Cat and bag have the same sound in the middle. Say them slowly, and listen.',
  ),
};
const how = say('signal-how', 'Touch a thing to hear its name. Then touch the pod to send it.');
const ask: Record<Part, Line> = {
  rhyme: say('signal-rhyme', 'Which one rhymes with it?'),
  first: say('signal-first', 'Which one starts with the same sound?'),
  last: say('signal-last', 'Which one ends with the same sound?'),
  middle: say('signal-middle', 'Which one has the same sound in the middle?'),
};
const missed: Record<Part, Line> = {
  rhyme: say('signal-no-rhyme', 'Those two do not rhyme. Listen to how they end.'),
  first: say('signal-no-first', 'Those two start with different sounds.'),
  last: say('signal-no-last', 'Those two end with different sounds.'),
  middle: say('signal-no-middle', 'Those two have different sounds in the middle.'),
};
const right = [
  say('signal-right', 'That is the one. Look, the egg is glowing.'),
  say('signal-right-again', 'You heard it. My own ears could do no better.'),
  say('signal-likes', 'It likes it! It likes it! What will it be when it hatches?', 'sophie'),
];

/** From the Earth to the Moon on average, in km: https://science.nasa.gov/moon/facts/ */
export const MOON_KM = 384_400;

/**
 * One for each flight, in turn. Sound and radio: https://science.nasa.gov/ems/02_anatomy/ . The
 * time to the Moon is checked in lines.test.ts.
 */
const facts = [
  say(
    'signal-silent',
    'Sound cannot travel through empty space. It needs something to travel through, like air.',
    'professor',
  ),
  say(
    'signal-light',
    'Radio can cross empty space, because radio is a kind of light. So ships talk by radio.',
    'professor',
  ),
  say(
    'signal-moon',
    'A radio call from Earth takes a little more than one second to reach the Moon.',
    'professor',
  ),
];

/** Each thing's name, always in the same voice, so that only the words differ. */
const names = Object.fromEntries(
  words.map((word) => [
    word,
    say(`word-${word}`, `${word.slice(0, 1).toUpperCase()}${word.slice(1)}.`, 'professor'),
  ]),
) as Record<Word, Line>;
export const nameOf = (word: Word): Line => names[word];
/** The thing whose name is being said. */
export const wordIn = (line: Line | null): Word | null =>
  words.find((word) => names[word].id === line?.id) ?? null;

/** What he is told: how it works in his first puzzle, or whenever he asks to hear it again. */
export const askAboutCall = ({ problem: { part } }: Call, explain: boolean): Line[] =>
  explain ? [teach[part], how, ask[part]] : [ask[part]];

/** How this answer went, or what is asked. */
export function lineAboutCall({ problem, outcome }: Call, round: number): Line {
  switch (outcome) {
    case 'right':
      return right[round] ?? again;
    case 'other':
      return missed[problem.part];
    case 'choosing':
    case 'again':
      return ask[problem.part];
  }
}

/** What the crew has to say about this moment, in order. */
export function linesForPod({ stage, puzzle, round, flights }: Signal): Line[] {
  if (stage === 'playing' && puzzle) return [lineAboutCall(puzzle, round)];
  if (stage === 'shining') return [facts[(flights - 1) % facts.length] ?? again, again];
  return flights > 0 ? [again] : opening;
}

export const everySignalLine: Line[] = [
  ...opening,
  again,
  flyToPod.hayes,
  flyToPod.grant,
  listenToPod,
  ...Object.values(teach),
  how,
  ...Object.values(ask),
  ...Object.values(missed),
  ...right,
  ...facts,
  ...Object.values(names),
];
