import { type Skill, skillNotes } from '../content/skillNotes';
import { type Attempt, attemptSchema } from '../learning/attempt';
import { type Ladder, newLadder } from '../learning/ladder';
import { bellProgressFrom, bellTryRight } from './bells';
import { blasterProgressFrom, blasterTryRight } from './blaster';
import { sum } from './forge';
import { heightProgressFrom, heightTryRight } from './heights';
import { lapsProgressFrom, lapsTryRight } from './laps';
import { type PilotId, pilotSkill } from './mission';
import { forgeTryRight, progressFrom } from './progress';
import { meetingBeat } from './rhythm';
import { fits, soundProgressFrom, soundTryRight } from './sounds';

/** For grown-ups: how one boy is doing in one game. It says what he did, and not what he knows. */
export type SkillReport = {
  skill: Skill;
  place: string;
  about: string;
  /** What he does right, and what comes next. Nothing is easy yet at the first level. */
  easy: string | null;
  now: string;
  /** Is the game still finding his level? */
  finding: boolean;
  /** Of his last problems, how many were right at the first try. */
  last: { right: number; of: number };
  /** The last problem that took him more than one try, in words. */
  hard: string | null;
  together: string;
};

/** How many of his last problems are looked at. Two flights and a little more. */
const RECENT = 8;

const minus = (n: number) => (n < 0 ? `minus ${-n}` : `${n}`);
const list = (words: (string | number)[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** The problem of a try, as a grown-up would say it. */
export function inWords(one: Attempt): string {
  switch (one.skill) {
    case 'counting': {
      const [had, goal] = [sum(one.start), sum(one.goal)];
      if (had > 0) return `from ${had} to ${goal}`;
      return one.goal.length > 1 ? `${list(one.goal)} together` : `counting out ${goal}`;
    }
    case 'nuclei': {
      const { start, goal, slots } = one;
      const wanted = goal.join(' + ');
      const missing = slots?.same ? `${slots.count} × ?` : '?';
      if (slots && !slots.same) return `${wanted} with exactly ${slots.count} pieces`;
      return `${[...start, missing].join(' + ')} = ${wanted}`;
    }
    case 'patterns':
      return `a pattern of ${one.unit.length} bells with ${one.empty.length} missing`;
    case 'multiples': {
      const { every, beat, meeting, shown } = one;
      if (beat !== undefined) return `how many steps of ${every[0]} make ${beat}`;
      const goal = meetingBeat({ every, shown, ...(meeting !== undefined && { meeting }) });
      return `where steps of ${list(every)} ${meeting ? 'meet again' : 'first meet'}, at ${goal}`;
    }
    case 'heights':
      return `from ${minus(one.from)} to ${minus(one.to)}`;
    case 'sounds': {
      const answer = one.choices.find((choice) => fits(one, choice));
      const what = {
        ...{ rhyme: 'the rhyme', first: 'the first sound' },
        ...{ last: 'the last sound', middle: 'the middle sound' },
      };
      return `${what[one.part]} of ${one.word} and ${answer}`;
    }
    case 'totals': {
      const { op, goal, slots, rocks } = one;
      if (op === 'times') return `numbers that multiply to ${goal}`;
      const numbers = slots === 3 ? 'three numbers' : slots ? 'two numbers' : 'numbers';
      return `${numbers} that make ${goal}${rocks.some((n) => n < 0) ? ', with taking away' : ''}`;
    }
  }
}

/** Was this the try that solved the problem? */
function solved(one: Attempt): boolean {
  switch (one.skill) {
    case 'counting':
    case 'nuclei':
      return forgeTryRight(one);
    case 'patterns':
      return bellTryRight(one);
    case 'multiples':
      return lapsTryRight(one);
    case 'heights':
      return heightTryRight(one);
    case 'sounds':
      return soundTryRight(one);
    case 'totals':
      return blasterTryRight(one);
  }
}

/** What is stored on this device, for one boy: the game he played last comes first. */
export function reportOn(pilot: PilotId, rows: unknown[]): SkillReport[] {
  const all = rows.flatMap((row) => {
    const read = attemptSchema.safeParse(row);
    return read.success ? [read.data] : [];
  });
  all.sort((a, b) => (a.id < b.id ? -1 : 1));
  const forge = pilotSkill[pilot];
  const ladders: Partial<Record<Skill, Ladder>> = {
    [forge]: progressFrom(all).ladders[pilot],
    patterns: bellProgressFrom(all).ladders[pilot],
    multiples: lapsProgressFrom(all).ladders[pilot],
    heights: heightProgressFrom(all).ladders[pilot],
    sounds: soundProgressFrom(all).ladders[pilot],
    totals: blasterProgressFrom(all).ladders[pilot],
  };
  const mine = all.filter((one) => one.pilot === pilot && !('together' in one && one.together));
  const skills = [...new Set(mine.map(({ skill }) => skill).reverse())];
  return skills.flatMap((skill) => {
    const done = mine.filter((one) => one.skill === skill && solved(one));
    if (done.length === 0) return [];
    const { level, finding } = ladders[skill] ?? newLadder;
    const { place, about, levels, together } = skillNotes[skill][pilot];
    const recent = done.slice(-RECENT);
    const hard = recent.findLast(({ misses }) => misses > 0);
    return [
      {
        ...{ skill, place, about, finding },
        easy: levels[level - 1] ?? null,
        now: levels[level] ?? '',
        last: { right: recent.filter(({ misses }) => misses === 0).length, of: recent.length },
        hard: hard ? inWords(hard) : null,
        together: together.find(({ upTo }) => level <= upTo)?.idea ?? '',
      },
    ];
  });
}
