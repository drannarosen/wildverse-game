import { type Forge, isCounting, isFull, MOST_LOADED, newForge, sum } from '../game/forge';
import { allFused, brotherOf, type Mission, pilotSkill, pilots, toPin } from '../game/mission';
import { everyBellLine } from './bellLines';
import { everyBlasterLine } from './blasterLines';
import { type Level, levelsOf } from './forgeLevels';
import { everyLapLine } from './lapLines';
import { type Line, say } from './line';
import { everyMarsLine } from './marsLines';
import { orion } from './orion';
import { nucleusOf } from './reactions';
import { everySignalLine } from './signalLines';
import { everySunLine } from './sunLines';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** At Nova Station. Sun and Moon are where JPL has them: src/physics/realSky.ts. */
export const stationLines = [
  say('station-earth', 'This is Nova Station. That is our Earth, turning below us.'),
  say('station-moon', 'And the Moon is lit just as the real one is today.', 'professor'),
  say('station-choose', 'We drew these stars and worlds close by. Touch one, and we fly there.'),
];

/** They touched the Moon, and it changes its size. */
export const moonLines = {
  true: say(
    'moon-true',
    'This is how small the Moon really looks. We draw it five times wider.',
    'professor',
  ),
  wide: say('moon-wide', 'Now it is large again, so we can see its face.', 'professor'),
};

/** They touched Earth. The Sun, and so day and night, are where JPL has them. */
export const earthLine = say(
  'station-home',
  'That is Earth, our home. Day and night are where they really are now.',
  'professor',
);

/** What each of the pets says to a touch at Nova Station, in turn. */
export const petLines = {
  sophie: [
    say('hello-sophie', 'Hi! Hi! Hi! You are my favorite pilots!', 'sophie'),
    say('chase-sophie', 'Look at all these balls! Which one shall we chase?', 'sophie'),
  ],
  nova: [
    say('hello-nova', 'You may scratch behind my ears. Gently.'),
    say('asleep-nova', 'I was not asleep. I was thinking.'),
  ],
  darcy: [
    say('hello-darcy', 'This button? I have not pressed it. Not yet.', 'darcy'),
    say('tail-darcy', 'My tail wags all by itself. I cannot stop it!', 'darcy'),
  ],
};

/** Before anyone flies. */
const opening = [
  say('call', 'This is Commander Nova. A star is going out. Darcy?'),
  say('confess', 'I pressed a button. It was a very shiny button.', 'darcy'),
  say('who-flies', 'I am not surprised. Pilots, who will fly in?'),
];

/** On a later visit. */
const welcomeBack = [
  say('back', 'Welcome back, pilots. Another star is going out. Darcy?'),
  say('other-button', 'It was a different button.', 'darcy'),
  say('who-flies', 'I am not surprised. Pilots, who will fly in?'),
];

/** When one brother has flown and the star needs the other. */
const halfway = {
  hayes: say('half-hayes', 'The star is glowing. Now it needs Pilot Hayes.'),
  grant: say('half-grant', 'The star is glowing. Now it needs Pilot Grant.'),
};

/** When both had flown before the game was closed. */
const nearly = say('nearly', 'The star is nearly awake. It needs both pilots.');

const ending = [
  say('shine', 'The star is shining again. I shall pretend I am not impressed.'),
  say('ball', 'Look! Over there! Is that a ball?', 'sophie'),
  say('egg', 'That is not a ball, Captain. That is an egg.'),
  say('press-it', 'Can I press it?', 'darcy'),
  say('touch-it', 'No, Darcy. Pilots, touch it. Gently.'),
];

/** After a boy touches the egg. */
const eggAnswers = [
  say('warm', 'It is warm. Something is moving in there!', 'professor'),
  say('guard', 'I shall guard it myself. Another star needs us. Who flies next?'),
];

/** The same, when the star they woke is not yet in the atlas. */
const eggAnswersNewStar = [
  ...eggAnswers.slice(0, 1),
  say('guard-atlas', 'I shall guard it myself. Now, your new star belongs in the atlas.'),
];

/** Their first star is awake, and each of them has earned the badge of a star pilot. */
const badges = say('badges', 'Pilots, these are for you. Touch your badge.');
/** Said as a boy pins his on. Both get the same words. */
export const pinnedOn = {
  hayes: say('pin-hayes', 'Pilot Hayes. You are a star pilot now.'),
  grant: say('pin-grant', 'Pilot Grant. You are a star pilot now.'),
};
const afterBadges = [
  say('badge-darcy', 'Do I get a badge?', 'darcy'),
  say('no-badge', 'No, Darcy. Pilots, your new star belongs in the atlas.'),
];

/** What is special about each of Orion's stars. The sources are beside the stars, in orion.ts. */
const aboutStar: Record<string, string> = {
  Betelgeuse: 'If it were our Sun, it would swallow the Earth.',
  Rigel: 'It shines blue-white, because it is much hotter than our Sun.',
  Mintaka: 'It looks like one star, but it is really five.',
  Alnilam: 'It shines brighter than a hundred thousand Suns.',
  Alnitak: 'Look, three stars in a row. That is Orion’s belt!',
  Bellatrix: 'Its name means warrior woman.',
  Saiph: 'Its name means sword.',
};
const starLines = orion.map(({ name }) =>
  say(`star-${name.toLowerCase()}`, `This is ${name}. ${aboutStar[name]}`, 'professor'),
);

/** How many stars they have, and how many more make Orion whole. */
const wokenSoFar = (n: number) =>
  say(
    `atlas-${n}`,
    `You have woken ${n} ${n === 1 ? 'star' : 'stars'}. Orion needs ${orion.length - n} more.`,
  );

/** Orion's best season: https://en.wikipedia.org/wiki/Orion_(constellation) */
const orionWhole = [
  say('atlas-whole', 'Orion the hunter is whole again. I may purr. Do not tell Darcy.'),
  say(
    'find-orion',
    'Orion is real. On a clear winter night, go outside and find him.',
    'professor',
  ),
];

/** Nova counts the stars they have woken, at Nova Station. */
export const countOf = (woken: number): Line =>
  woken < orion.length ? wokenSoFar(woken) : (orionWhole[0] as Line);

/** Is there a star of Orion still to be put in the atlas? */
export const newInAtlas = ({ woken, placed }: Mission) => placed < Math.min(woken, orion.length);

const linesForAtlas = ({ woken, placed }: Mission): Line[] => [
  ...starLines.slice(placed, woken),
  ...(woken < orion.length ? [wokenSoFar(woken)] : orionWhole),
];

/** Said during the dive. Both pilots get the same words. */
const holdOn = say('hold-on', 'Hold on to your tails!', 'sophie');
export const flyIn = {
  hayes: [say('fly-hayes', 'Pilot Hayes. Into the star we go.'), holdOn],
  grant: [say('fly-grant', 'Pilot Grant. Into the star we go.'), holdOn],
};

/** When a boy has just earned a level and another problem is coming. */
export const harder = say('harder', 'You are ready for something harder.');

/** When the device takes the 3D picture away. */
export const pictureComing = say(
  'picture-coming',
  'One moment. The picture is coming back.',
  'professor',
);
export const pictureGone = say(
  'picture-gone',
  'The picture is not coming back. Please ask a grown-up to close the game and open it again.',
  'professor',
);

/** After a quiet spell, before the problem is given once more. */
export const offer = say('offer', 'Should I press something?', 'darcy');

/** Where to find what Grant just made. Each fact was checked against its source. */
const facts: { nucleus: string; line: Line; source: string }[] = [
  {
    nucleus: 'carbon',
    line: say('fact-carbon', 'There is carbon in you, and it was made inside stars.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Stellar_nucleosynthesis',
  },
  {
    nucleus: 'oxygen',
    line: say('fact-oxygen', 'You are breathing oxygen right now. Stars made it.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Oxygen',
  },
  {
    nucleus: 'neon',
    line: say('fact-neon', 'Neon makes signs glow bright orange.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Neon_lighting',
  },
  {
    nucleus: 'magnesium',
    line: say('fact-magnesium', 'Every green leaf has magnesium in it.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Magnesium',
  },
  {
    nucleus: 'silicon',
    line: say('fact-silicon', 'Most sand has silicon in it.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Sand',
  },
  {
    nucleus: 'sulfur',
    line: say('fact-sulfur', 'Skunks use sulfur to make their terrible smell.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Sulfur',
  },
  {
    nucleus: 'argon',
    line: say('fact-argon', 'There is a little argon in every breath you take.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Argon',
  },
  {
    nucleus: 'calcium',
    line: say('fact-calcium', 'Your bones are full of calcium.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Bone',
  },
  {
    nucleus: 'titanium',
    line: say('fact-titanium', 'Some spaceships are built with titanium.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Titanium',
  },
  {
    nucleus: 'chromium',
    line: say('fact-chromium', 'Chromium keeps steel shiny.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Chromium',
  },
  {
    nucleus: 'iron',
    line: say('fact-iron', 'Your blood has iron in it too. Stars made it, long ago.', 'professor'),
    source: 'https://en.wikipedia.org/wiki/Hemoglobin',
  },
  {
    nucleus: 'nickel',
    line: say(
      'fact-nickel',
      'When the star explodes, this nickel will slowly turn into iron.',
      'professor',
    ),
    source: 'https://en.wikipedia.org/wiki/Silicon-burning_process',
  },
];

/** What the two brothers did together. Source: https://en.wikipedia.org/wiki/CNO_cycle */
export const togetherFact = say(
  'fact-together',
  'Carbon helped the hydrogen turn into helium. That is how big, bright stars shine.',
  'professor',
);

/** The professor's fact about the nucleus just made, if it is a single one. */
export function factFor({ problem, outcome }: Forge): Line | undefined {
  if (outcome !== 'fused' || isCounting(problem) || problem.goal.length > 1) return undefined;
  const name = nucleusOf(sum(problem.goal))?.name;
  return facts.find((fact) => fact.nucleus === name)?.line;
}

type Task = Pick<Forge['problem'], 'goal' | 'start' | 'slots'>;

const count = ({ goal, start }: Task) => {
  const [n, had] = [sum(goal), start.length];
  if (had) return say(`from-${had}-make-${n}`, `There are ${had} already. Make it ${n}.`);
  return say(`put-${goal.join('-and-')}`, `Put ${goal.join(' and ')} in the star. Then fuse.`);
};
const build = ({ goal, start, slots }: Task) => {
  const [had, wanted] = [start.join(' + '), goal.join(' + ')];
  const id = ['make', ...goal, ...(had ? ['from', ...start] : [])];
  const already = had ? `We already have ${had}. ` : '';
  if (slots?.same) {
    const pieces = `${slots.count} pieces that are ${slots.count > 2 ? 'all ' : ''}the same`;
    return say(
      [...id, 'alike', slots.count].join('-'),
      had
        ? `${already}Add ${pieces}, to build ${wanted}.`
        : `Build ${wanted} from ${pieces}. Then fuse.`,
    );
  }
  if (slots) {
    return say(
      [...id, 'exactly', slots.count].join('-'),
      `Build ${wanted} with exactly ${slots.count} pieces. Then fuse.`,
    );
  }
  return say(
    id.join('-'),
    `${already}${goal.length > 1 ? 'Match' : 'Build'} ${wanted}. Then fuse.`,
  );
};
const together = (hydrogens: number) =>
  say(
    `together-${hydrogens}`,
    `Both pilots! Hayes, put ${hydrogens} in the star. Grant, build 12.`,
  );
const counted = ({ goal, start }: Task) => {
  const n = sum(goal);
  const parts = start.length ? [start.length, n - start.length] : goal;
  if (parts.length === 1) return say(`counted-${n}`, `${n}! The star feels warmer.`);
  return say(`sum-${parts.join('-')}`, `${parts.join(' and ')} make ${n}!`);
};
const made = (name: string) => say(`made-${name}`, `You made ${name}!`);
const balanced = say('balanced', 'Both sides match!');
const short = (n: number) => say(`short-${n}`, `${n} more to go.`);
const over = (n: number) => say(`over-${n}`, `${n} too many. Touch a piece to take it out.`);
const gaps = say('gaps', 'The number is right, but one place is still empty.');
/** Too few particles, and no room for more: the only way on is to take a piece out. */
const full = say('full', 'Every place is full, but we need more. Touch a piece to take it out.');
const farOver = say('over-far', 'Far too many. Touch some pieces to take them out.');

/** Beyond this, how many too many stops being useful to hear. */
const MOST_COUNTED_OVER = 28;

/** What the crew has to say about this moment, in order. */
export function linesFor(mission: Mission): Line[] {
  const { stage, pilot, forges, flown, eggTouched, returning } = mission;
  if (mission.atlasOpen) return linesForAtlas(mission);
  switch (stage) {
    case 'awake':
      if (!eggTouched) return ending;
      if (toPin(mission).length > 0) return [...eggAnswers.slice(0, 1), badges];
      // Only after their first star is there a badge to be jealous of.
      if (mission.woken === 1 && newInAtlas(mission)) return afterBadges;
      return newInAtlas(mission) ? eggAnswersNewStar : eggAnswers;
    case 'sky':
      if (flown.length === pilots.length) return [nearly];
      if (flown[0]) return [halfway[brotherOf(flown[0])]];
      return returning ? welcomeBack : opening;
    case 'together': {
      if (allFused(mission)) return [togetherFact];
      // Once one brother is done, only the other one's problem matters.
      const open = Object.values(forges).filter((forge) => forge.outcome !== 'fused');
      if (open.length === 1) return open.map(lineAbout);
      return forges.hayes ? [together(sum(forges.hayes.problem.goal))] : [];
    }
    case 'forge': {
      const forge = pilot && forges[pilot];
      return forge ? [lineAbout(forge)] : [];
    }
  }
}

/** How one forge is doing, or the problem it sets. */
export function lineAbout(forge: Forge): Line {
  const { problem, outcome, off } = forge;
  switch (outcome) {
    case 'fused':
      if (isCounting(problem)) return counted(problem);
      if (problem.goal.length > 1) return balanced;
      return made(nucleusOf(sum(problem.goal))?.name ?? '');
    case 'short':
      return isFull(forge) ? full : short(off);
    case 'over':
      return off > MOST_COUNTED_OVER ? farOver : over(off);
    case 'gaps':
      return gaps;
    case 'loading':
      return isCounting(problem) ? count(problem) : build(problem);
  }
}

const upTo = (last: number, step = 1) =>
  Array.from({ length: Math.floor(last / step) }, (_, i) => (i + 1) * step);

/** Every number of particles that building with whole nuclei can leave missing. */
const shortOf = levelsOf('nuclei').flatMap(({ goals, pieces }) =>
  goals.flatMap(({ goal, start, slots }) => {
    const gap = sum(goal) - sum(start);
    if (!slots?.same) return upTo(gap, 4);
    return [gap, ...pieces.map((piece) => gap - slots.count * piece)].filter((n) => n > 0);
  }),
);

/** What each problem of a level asks, and what is said when it is done. */
const linesOfLevel = ({ goals, pieces, places }: Level): Line[] =>
  goals.flatMap((goal) => {
    const forge = newForge({ ...goal, pieces, places });
    return [lineAbout(forge), lineAbout({ ...forge, outcome: 'fused' })];
  });

/** Every line they can need. A test plays the game to confirm that none is missing. */
export const everyLine: Line[] = (() => {
  const counts = levelsOf('counting').flatMap(({ goals }) =>
    goals.map(({ goal, start }) => sum(goal) - sum(start)),
  );
  const most = Math.max(...counts);
  const lines = [
    ...stationLines,
    ...Object.values(moonLines),
    earthLine,
    ...Object.values(petLines).flat(),
    ...opening,
    ...welcomeBack,
    nearly,
    ...ending,
    offer,
    harder,
    halfway.hayes,
    halfway.grant,
    ...eggAnswers,
    ...eggAnswersNewStar,
    badges,
    ...Object.values(pinnedOn),
    ...afterBadges,
    ...starLines,
    ...orion.slice(1).map((_, i) => wokenSoFar(i + 1)),
    ...orionWhole,
    together(4),
    together(8),
    build({ goal: [12], start: [4] }),
    togetherFact,
    ...flyIn.hayes,
    ...flyIn.grant,
    ...facts.map((fact) => fact.line),
    ...everyBellLine,
    ...everyLapLine,
    ...everyMarsLine,
    ...everySignalLine,
    ...everySunLine,
    ...everyBlasterLine,
    pictureComing,
    pictureGone,
    gaps,
    full,
    farOver,
    ...levelsOf('counting').flatMap(linesOfLevel),
    ...levelsOf('nuclei').flatMap(linesOfLevel),
    // Counting goes one at a time; nuclei are all multiples of four.
    ...[...upTo(most), ...shortOf].map(short),
    ...[...upTo(MOST_LOADED - Math.min(...counts)), ...upTo(MOST_COUNTED_OVER, 4)].map(over),
  ];
  return [...new Map(lines.map((line) => [line.id, line])).values()];
})();

/** The launch check climbs one level with each problem, so this many are fetched ahead. */
const LEVELS_AHEAD = 2;

/** What is only said at each place away from the star. */
export const placeLines = {
  jupiter: everyBellLine,
  trappist: everyLapLine,
  mars: everyMarsLine,
  signal: everySignalLine,
  sun: everySunLine,
  blaster: everyBlasterLine,
};

/**
 * Every line they may soon need at the star. Those of levels and stars still far off, and of other
 * places, would only make the first visit slower.
 */
export function linesSoon({ ladders, woken }: Pick<Mission, 'ladders' | 'woken'>): Line[] {
  const idsOf = (levels: Level[]) => levels.flatMap(linesOfLevel).map((line) => line.id);
  const next = woken + 1;
  const farStars = [
    ...starLines.slice(next),
    ...orion.slice(next + 1).map((_, i) => wokenSoFar(next + 1 + i)),
    ...(next < orion.length ? orionWhole : []),
  ];
  const later = new Set([...Object.values(placeLines).flat(), ...farStars].map(({ id }) => id));
  const soon = new Set<string>();
  for (const pilot of pilots) {
    const levels = levelsOf(pilotSkill[pilot]);
    const reach = ladders[pilot].level + LEVELS_AHEAD + 1;
    for (const id of idsOf(levels.slice(0, reach))) soon.add(id);
    for (const id of idsOf(levels.slice(reach))) later.add(id);
  }
  return everyLine.filter(({ id }) => soon.has(id) || !later.has(id));
}

const SMALL =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const TENS = ['', '', ...'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')];
const inWords = (n: number): string => {
  if (n < 20) return SMALL[n] ?? '';
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${SMALL[n % 10]}` : ''}`;
  return `${SMALL[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${inWords(n % 100)}` : ''}`;
};

/** Names spelled the way they are said, from the pronunciation given in each source. */
const SAID: Record<string, string> = {
  Io: 'Eye-oh',
  TRAPPIST: 'Trappist',
  Uranus: 'Yoor-uh-nus',
  Betelgeuse: 'Beetlejuice',
  Rigel: 'Rye-jel',
  Mintaka: 'Mintuka',
  Alnilam: 'Al-nye-lam',
  Alnitak: 'Al-nye-tack',
  Saiph: 'Safe',
};

/** The line as it should be read out, with numbers and signs in words. */
export const aloud = ({ text }: Line) =>
  capital(
    text
      .replace(/[A-Z]\w+/g, (name) => SAID[name] ?? name)
      .replaceAll(' + ', ' plus ')
      .replace(/\d+/g, (digits) => `${inWords(+digits)}`),
  )
    // A sentence that begins with a number needs its capital too.
    .replace(/([.!?] )([a-z])/g, (_, end, letter) => end + letter.toUpperCase());
