import { describe, expect, test } from 'vitest';
import { type Bells, bellsStep } from '../game/bells';
import { answerIn, type Blaster, blasterStep, goalOf, newWave } from '../game/blaster';
import { carefulMove } from '../game/careful';
import { type ForgeEvent, forgeStep, MOST_LOADED, missing, newForge } from '../game/forge';
import { climbOf, marsStep, newClimb } from '../game/heights';
import { worldsStep } from '../game/laps';
import { allFused, type MissionEvent, missionStep, newMission, pilots } from '../game/mission';
import { seededRandom } from '../game/random';
import { beatOf, meetingBeat } from '../game/rhythm';
import { type Way, ways } from '../game/sandbox';
import { fits, signalStep } from '../game/sounds';
import { newVisit } from '../game/visit';
import { newLadder } from '../learning/ladder';
import { everyBellLine, flyToBells, linesForBells, listen } from './bellLines';
import { blasterLevels } from './blasterLevels';
import {
  askAboutWave,
  everyBlasterLine,
  lineAboutSlip,
  lineBetween,
  linesForBlaster,
  startBlaster,
} from './blasterLines';
import { everyDeckLine } from './deckLines';
import { levelsOf } from './forgeLevels';
import { askAbout, everyLapLine, flyToWorlds, linesForWorlds } from './lapLines';
import { crew, type Line, type Speaker } from './line';
import {
  aloud,
  countOf,
  earthLine,
  everyLine,
  factFor,
  flyIn,
  harder,
  lineAbout,
  linesFor,
  linesSoon,
  moonLines,
  offer,
  petLines,
  pictureComing,
  pictureGone,
  pinnedOn,
  placeLines,
  togetherFact,
} from './lines';
import { askAboutClimb, everyMarsLine, flyToMars, linesForMars } from './marsLines';
import { orion } from './orion';
import {
  askAboutCall,
  everySignalLine,
  flyToPod,
  linesForPod,
  listenToPod,
  MOON_KM,
  nameOf,
} from './signalLines';
import { bodyNames } from './solarSystem';
import {
  aboutBody,
  askNext,
  everySunLine,
  linesAfter,
  linesAfterChange,
  linesForSun,
  question,
} from './sunLines';

test('every line has its own id and its own words', () => {
  expect(new Set(everyLine.map((line) => line.id)).size).toBe(everyLine.length);
  expect(new Set(everyLine.map((line) => line.text)).size).toBe(everyLine.length);
});

test('the Sun notices when a star falls in', () => {
  const said = (isStar: boolean) => linesAfter('fell', ['fell'], isStar).map(({ id }) => id);
  expect(said(false)).toEqual(['sun-fell-again']);
  expect(said(true)).toEqual(['sun-star-fell']);
});

test('each star of the atlas is named as it is put there, then the stars are counted', () => {
  const open = (woken: number, placed: number) =>
    linesFor({ ...newMission(1), woken, placed, atlasOpen: true }).map(({ text }) => text);
  expect(open(2, 1)).toEqual([
    'This is Rigel. It shines blue-white, because it is much hotter than our Sun.',
    'You have woken 2 stars. Orion needs 5 more.',
  ]);
  expect(open(1, 1)).toEqual(['You have woken 1 star. Orion needs 6 more.']);
  // Two stars woken before anyone looked are both named.
  expect(open(3, 1)).toHaveLength(3);
  expect(open(7, 6)[0]).toMatch(/^This is Saiph/);
  // Once Orion is whole there is nothing new to put in.
  expect(open(9, 7)).toEqual(open(7, 7));
});

test('numbers and signs are read out in words', () => {
  expect(aloud({ who: 'nova', id: '', text: 'We already have 28. Match 16 + 16.' })).toBe(
    'We already have twenty-eight. Match sixteen plus sixteen.',
  );
  expect(aloud({ who: 'nova', id: '', text: '88 and 165 and 200.' })).toBe(
    'Eighty-eight and one hundred and sixty-five and two hundred.',
  );
  expect(everyLine.map(aloud).join()).not.toMatch(/[\d+]|undefined/);
});

test('Hayes hears what to add, and then the whole number sentence', () => {
  const about = (goal: number[], had: number, added: number) => {
    let forge = newForge({ goal, start: Array(had).fill(1), pieces: [1], places: false });
    const asked = lineAbout(forge).text;
    for (let i = 0; i < added; i++) forge = forgeStep(forge, { type: 'add', piece: 1 });
    return [asked, lineAbout(forgeStep(forge, { type: 'fuse' })).text];
  };
  expect(about([3, 2], 0, 5)).toEqual(['Put 3 and 2 in the star. Then fuse.', '3 and 2 make 5!']);
  expect(about([10], 6, 4)).toEqual(['There are 6 already. Make it 10.', '6 and 4 make 10!']);
  expect(about([14], 10, 3)[1]).toBe('1 more to go.');
  expect(about([4], 0, 4)[1]).toBe('4! The star feels warmer.');
});

test('lines for much harder levels wait until a boy is near them', () => {
  const at = (hayes: number, grant: number, woken = 0) =>
    linesSoon({
      ladders: { hayes: { ...newLadder, level: hayes }, grant: { ...newLadder, level: grant } },
      woken,
    }).map((line) => line.id);
  const [first, top] = [at(0, 0), at(8, 6, 7)];
  // What is only said away from the star waits until they fly there.
  const away = Object.values(placeLines).flat();
  expect(top).toEqual(everyLine.filter((line) => !away.includes(line)).map((line) => line.id));
  for (const line of away) expect(top).not.toContain(line.id);
  expect(first).toContain('call');
  expect(first).toContain('put-5');
  expect(first).not.toContain('from-10-make-14');
  expect(at(5, 0)).not.toContain('from-10-make-14');
  expect(at(6, 0)).toContain('from-10-make-14');
  // What is said of a star comes while the one before it still shines.
  for (let woken = 0; woken < 9; woken++) {
    const soon = at(0, 0, woken);
    const next = Math.min(woken + 1, orion.length);
    const mission = { ...newMission(1), woken: next, atlasOpen: true };
    for (const { id } of [...linesFor(mission), countOf(next)]) expect(soon).toContain(id);
  }
  expect(first).not.toContain('star-rigel');
  expect(first).not.toContain('atlas-whole');
  // Whatever level they are at, what they may need in the next two problems is on its way.
  for (let level = 0; level < 9; level++) {
    const soon = new Set(at(level, Math.min(level, 6)));
    for (const { goals, pieces, places } of levelsOf('counting').slice(0, level + 3)) {
      for (const goal of goals) {
        expect(soon).toContain(lineAbout(newForge({ ...goal, pieces, places })).id);
      }
    }
  }
});

/** Children press anything, so press anything, and see that there is always a line for it. */
test('whatever the boys do, the crew has a line for it', () => {
  const known = new Map(everyLine.map((line) => [line.id, line.text]));
  const heard = new Set<string>();
  // Gathered up and checked once, because checking each of so many lines is slow.
  const wrong = new Map<string, string>();
  const hear = (lines: (Line | undefined)[]) => {
    for (const line of lines) {
      if (!line) continue;
      heard.add(line.id);
      if (known.get(line.id) !== line.text) wrong.set(line.id, line.text);
    }
  };
  for (let seed = 0; seed < 240; seed++) {
    const random = seededRandom(seed);
    const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
    // Some games are careful, so the harder levels are reached; others are wild.
    const careful = seed % 2 === 0;
    let mission = newMission(seed);
    // Some are on a later visit, with nobody, one brother or both already back from the star.
    if (seed % 3 === 0) {
      const flown = pilots.filter(() => random() < 0.5);
      const at = (levels: number) => ({ ...newLadder, level: Math.floor(random() * levels) });
      const ladders = {
        hayes: at(levelsOf('counting').length),
        grant: at(levelsOf('nuclei').length),
      };
      const woken = Math.floor(random() * 9);
      mission = missionStep(mission, { type: 'resume', ladders, flown, woken });
    }
    hear(linesFor(mission));
    for (let turn = 0; turn < 500; turn++) {
      const inside = pilots.filter((one) => mission.forges[one]?.outcome !== 'fused');
      const pilot = pick(inside.length > 0 ? inside : pilots);
      const forge = mission.forges[pilot];
      const outside: MissionEvent[] = [
        { type: 'touchEgg' },
        { type: 'pin', pilot },
        { type: 'openAtlas' },
        { type: 'closeAtlas' },
        { type: 'choose', pilot },
      ];
      let event = pick(outside);
      if (allFused(mission)) event = { type: 'next' };
      else if (forge) {
        // Children also press Fuse too soon, and try pieces that do not fit.
        const slip = random() < (careful ? 0.05 : 0.9);
        const guess: ForgeEvent =
          random() < 0.3 ? { type: 'fuse' } : { type: 'add', piece: pick(forge.problem.pieces) };
        event = { ...(slip ? guess : carefulMove(forge)), pilot };
      }
      mission = missionStep(mission, event);
      const after = mission.forges[pilot];
      hear([...linesFor(mission), ...(after ? [lineAbout(after), factFor(after)] : [])]);
    }
  }
  // Some children press Fuse before anything else, whatever the problem.
  for (const { goals, pieces, places } of [...levelsOf('counting'), ...levelsOf('nuclei')]) {
    for (const goal of goals) {
      hear([lineAbout(forgeStep(newForge({ ...goal, pieces, places }), { type: 'fuse' }))]);
      // Others come to the right number with fewer pieces than were asked for.
      if (!goal.slots || goal.slots.same) continue;
      let forge = newForge({ ...goal, pieces, places });
      const free = { ...forge.problem, slots: undefined };
      for (let i = 0; missing(forge) > 0 && i < MOST_LOADED; i++) {
        forge = forgeStep(forge, carefulMove({ ...forge, problem: free }));
      }
      if (forge.loaded.length < goal.slots.count)
        hear([lineAbout(forgeStep(forge, { type: 'fuse' }))]);
    }
  }
  expect([...wrong]).toEqual([]);
  // And hardly anything is recorded that is never heard. The app itself says these few.
  const byApp = [
    ...everyDeckLine,
    ...Object.values(moonLines),
    earthLine,
    ...Object.values(petLines).flat(),
    ...flyIn.hayes,
    ...flyIn.grant,
    offer,
    harder,
    ...Object.values(pinnedOn),
    togetherFact,
    pictureComing,
    pictureGone,
    ...everyBellLine,
    ...everyLapLine,
    ...everyMarsLine,
    ...everySignalLine,
    ...everySunLine,
    ...everyBlasterLine,
  ].map((line) => line.id);
  const never = everyLine.filter(({ id }) => !heard.has(id) && !byApp.includes(id));
  expect(never.map((line) => line.id)).toEqual([]);
});

test('whatever the boys do at Nova Blaster, the crew has a line for it', () => {
  const heard = new Set<Line>([
    ...Object.values(startBlaster),
    lineBetween(1),
    lineBetween(2),
  ] as Line[]);
  // Each kind of sum there is, at any level.
  for (const problem of blasterLevels.hayes.flat()) heard.add(askAboutWave(newWave(problem, 1)));
  for (let seed = 0; seed < 40; seed++) {
    const random = seededRandom(seed);
    const pilot = pilots[seed % 2] ?? 'hayes';
    let game: Blaster = blasterStep(newVisit(seed), { type: 'visit' });
    if (seed % 4 > 1) {
      const at = { ...newLadder, level: 6 };
      game = blasterStep(game, {
        type: 'resume',
        ladders: { hayes: at, grant: at },
        flights: seed,
      });
    }
    for (let turn = 0; turn < 600; turn++) {
      for (const line of linesForBlaster(game)) heard.add(line);
      const { puzzle, stage } = game;
      if (stage !== 'playing' || !puzzle) {
        game = blasterStep(game, { type: 'choose', pilot });
        continue;
      }
      const slip = lineAboutSlip(puzzle);
      if (slip) heard.add(slip);
      if (puzzle.outcome === 'right') game = blasterStep(game, { type: 'next' });
      else {
        const answer = answerIn(puzzle.rocks, puzzle.problem, goalOf(puzzle)) ?? [];
        const from = random() < 0.8 ? answer : puzzle.rocks;
        const id = from[Math.floor(random() * from.length)]?.id ?? 0;
        game = blasterStep(game, { type: 'touch', id });
      }
    }
  }
  expect(new Set([...heard].map(({ id }) => id))).toEqual(
    new Set(everyBlasterLine.map(({ id }) => id)),
  );
});

test('whatever the boys do at Jupiter, the crew has a line for it', () => {
  const heard = new Set<Line>([listen, ...Object.values(flyToBells)]);
  const hear = (bells: Bells) => {
    for (const line of linesForBells(bells)) heard.add(line);
  };
  for (let seed = 0; seed < 60; seed++) {
    const random = seededRandom(seed);
    let bells = bellsStep(newVisit(seed), { type: 'visit' });
    hear(bells);
    for (let turn = 0; turn < 200; turn++) {
      const pilot = pilots[turn % 2] ?? 'hayes';
      const bell = Math.floor(random() * 3);
      const type = random() < 0.4 ? 'send' : 'hang';
      if (bells.stage !== 'playing') bells = bellsStep(bells, { type: 'choose', pilot });
      else if (bells.puzzle?.outcome === 'right') bells = bellsStep(bells, { type: 'next' });
      else bells = bellsStep(bells, type === 'send' ? { type } : { type, bell });
      hear(bells);
    }
  }
  // Every line recorded can be heard, and nothing else is said.
  expect(new Set([...heard].map(({ id }) => id))).toEqual(
    new Set(everyBellLine.map(({ id }) => id)),
  );
});

test('whatever the boys do at TRAPPIST-1, the crew has a line for it', () => {
  const heard = new Set<Line>(Object.values(flyToWorlds));
  for (let seed = 0; seed < 60; seed++) {
    const random = seededRandom(seed);
    let worlds = worldsStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 300; turn++) {
      for (const line of linesForWorlds(worlds)) heard.add(line);
      const { puzzle, stage } = worlds;
      const pilot = pilots[turn % 2] ?? 'grant';
      if (stage !== 'playing' || !puzzle) worlds = worldsStep(worlds, { type: 'choose', pilot });
      else if (puzzle.outcome === 'right') worlds = worldsStep(worlds, { type: 'next' });
      else {
        for (const line of askAbout(puzzle, true)) heard.add(line);
        // Mostly the answer, but he stops halfway in one puzzle of six and goes too far in another.
        const slip = puzzle.misses === 0 ? [0.5, 2][worlds.seed % 6] : undefined;
        const goal = meetingBeat(puzzle.problem) * (slip ?? 1);
        const world = puzzle.problem.every.findIndex((_, i) => beatOf(puzzle, i) < goal);
        const send = world < 0 || random() < 0.1;
        worlds = worldsStep(worlds, send ? { type: 'send' } : { type: 'lap', world });
        const over = worlds.puzzle?.problem.every.findIndex(
          (_, i) => worlds.puzzle && beatOf(worlds.puzzle, i) > meetingBeat(puzzle.problem),
        );
        if (over !== undefined && over >= 0 && random() < 0.5) {
          for (const line of linesForWorlds(worlds)) heard.add(line);
          worlds = worldsStep(worlds, { type: 'takeBack', world: over });
        }
      }
    }
  }
  expect(new Set([...heard].map(({ id }) => id))).toEqual(
    new Set(everyLapLine.map(({ id }) => id)),
  );
});

test('whatever the boys do at Mars, the crew has a line for it', () => {
  const heard = new Set<Line>(Object.values(flyToMars));
  for (let seed = 0; seed < 60; seed++) {
    const random = seededRandom(seed);
    let mars = marsStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 500; turn++) {
      for (const line of linesForMars(mars)) heard.add(line);
      const { puzzle, stage } = mars;
      const pilot = pilots[turn % 2] ?? 'grant';
      if (stage !== 'playing' || !puzzle) mars = marsStep(mars, { type: 'choose', pilot });
      else if (puzzle.outcome === 'right') mars = marsStep(mars, { type: 'next' });
      else {
        for (const line of askAboutClimb(puzzle, true)) heard.add(line);
        // Mostly the answer, but at times he stops one short or goes one too far.
        const { from, to } = puzzle.problem;
        const slip = puzzle.misses === 0 ? ([1, -1][mars.seed % 6] ?? 0) : 0;
        const left = to - from + slip - climbOf(puzzle);
        const send = left === 0 || random() < 0.1;
        mars = marsStep(mars, send ? { type: 'send' } : { type: 'climb', by: left > 0 ? 1 : -1 });
      }
    }
  }
  expect(new Set([...heard].map(({ id }) => id))).toEqual(
    new Set(everyMarsLine.map(({ id }) => id)),
  );
});

test('at Mars he is told to stop at the gold number only while he can see the ruler', () => {
  const asked = (shown: boolean) =>
    askAboutClimb(newClimb({ place: 'elysium', from: 2, to: 4, shown }), true).map(({ id }) => id);
  expect(asked(true)).toEqual(['mars-hops']);
  expect(asked(false)).toEqual(['mars-far']);
});

test('whatever the boys do at the lost pod, the crew has a line for it', () => {
  const heard = new Set<Line>([listenToPod, ...Object.values(flyToPod)]);
  for (let seed = 0; seed < 60; seed++) {
    const random = seededRandom(seed);
    let signal = signalStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 300; turn++) {
      for (const line of linesForPod(signal)) heard.add(line);
      const { puzzle, stage } = signal;
      const pilot = pilots[seed % 2] ?? 'grant';
      if (stage !== 'playing' || !puzzle) signal = signalStep(signal, { type: 'choose', pilot });
      else if (puzzle.outcome === 'right') signal = signalStep(signal, { type: 'next' });
      else {
        const { problem, picked } = puzzle;
        for (const line of askAboutCall(puzzle, true)) heard.add(line);
        for (const word of [problem.word, ...problem.choices]) heard.add(nameOf(word));
        // Mostly the answer, but at times any of them.
        const word = problem.choices.find((one) =>
          random() < 0.1 ? one !== picked : fits(problem, one),
        );
        const send = picked || !word || random() < 0.1;
        signal = signalStep(signal, send ? { type: 'send' } : { type: 'pick', word });
      }
    }
  }
  expect(new Set([...heard].map(({ id }) => id))).toEqual(
    new Set(everySignalLine.map(({ id }) => id)),
  );
});

test('a radio call takes a little more than one second to the Moon', () => {
  // The speed of light in km/s, which is exact.
  const seconds = MOON_KM / 299_792.458;
  expect(seconds).toBeGreaterThan(1.2);
  expect(seconds).toBeLessThan(1.35);
});

test('whatever happens at our Sun, the crew has a line for it', () => {
  // The words fit on one line, above which there are buttons.
  for (const { text } of everySunLine) expect(text.length, text).toBeLessThan(73);
  for (const name of bodyNames) expect(aboutBody(name)?.text, name).toContain(name);
  const known = new Set(everySunLine);
  for (const found of [[], ['fell'], ['fell', 'around'], [...ways]] as Way[][]) {
    const said = [...linesForSun(found, false), ...linesForSun(found, true), ...askNext(found)];
    for (const type of [...ways, 'crash', 'lost'] as const) {
      for (const isStar of [false, true]) said.push(...linesAfter(type, found, isStar));
    }
    for (const line of said) expect(known).toContain(line);
  }
  // After a discovery comes the next question, and after all three they are free.
  expect(linesAfter('around', ['fell']).map(({ id }) => id)).toEqual([
    'sun-around',
    'sun-ask-away',
  ]);
  expect(linesAfter('away', ['fell', 'around']).at(-1)?.id).toBe('sun-free');
});

const scriptOf = (who: Speaker) =>
  Object.fromEntries(
    everyLine.filter((line) => line.who === who).map((line) => [line.id, aloud(line)]),
  );
const recordings = import.meta.glob<Record<string, string>>('../../art/voices/*-recorded.json', {
  eager: true,
  import: 'default',
});
const files = Object.keys(import.meta.glob('../../public/audio/*/*.m4a'));

describe.each(crew)('%s', (who) => {
  /** The list the recording script reads. After changing a line: pnpm check:unit -u */
  test('has an up-to-date recording list', async () => {
    await expect(`${JSON.stringify(scriptOf(who), null, 2)}\n`).toMatchFileSnapshot(
      `../../art/voices/${who}-lines.json`,
    );
  });

  /** After changing a line: uv run art/voices/record.py <who> */
  test('has recorded every line, in the words it has now', () => {
    expect(recordings[`../../art/voices/${who}-recorded.json`]).toEqual(scriptOf(who));
    const mine = files.filter((file) => file.includes(`/${who}/`));
    expect(mine.map((file) => file.replace(/^.*\/(.*)\.m4a$/, '$1')).sort()).toEqual(
      Object.keys(scriptOf(who)).sort(),
    );
  });
});

test('after a change the professor says what this one does, and not more', () => {
  const said = (...what: Parameters<typeof linesAfterChange>) => linesAfterChange(...what).id;
  expect(said('Sun', 'gone', 0, true)).toBe('sun-gone');
  expect(said('Sun', 'heavier', 2, false)).toBe('sun-heavier');
  expect(said('Sun', 'lighter', 0.5, false)).toBe('sun-lighter');
  expect(said('Jupiter', 'gone', 0, false)).toBe('sun-planet-gone');
  expect(said('Jupiter', 'heavier', 8 / 1047, false)).toBe('sun-same-path');
  expect(said('Jupiter', 'heavier', 128 / 1047, false)).toBe('sun-pulls-back');
  // "The Sun does most of the pulling" would be wrong when there is none.
  expect(said('Jupiter', 'gone', 0, true)).toBe('sun-gone');
});

test('the screen always says whether these are the real planets, or what was changed', () => {
  expect(question([], 0)).toBe('The real planets');
  expect(question([], 2)).toBe('What if something new flew in?');
  expect(question([{ name: 'Sun', times: 0 }], 0)).toBe('What if there were no Sun?');
  expect(question([{ name: 'Moon', times: 0.5 }], 0)).toBe('What if the Moon were half as heavy?');
  expect(question([{ name: 'Sun', times: 2 }], 0)).toBe('What if the Sun were twice as heavy?');
  const both = [
    { name: 'Sun', times: 2 },
    { name: 'Jupiter', times: 1024 },
  ];
  expect(question(both, 1)).toBe('What if Jupiter were 1,024 times as heavy?');
});
