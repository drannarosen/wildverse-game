import { soundLevels } from '../content/soundLevels';
import { alike, type Part, type Word } from '../content/words';
import type { Attempt, SoundTry } from '../learning/attempt';
import { ROUNDS } from './mission';
import type { Seen } from './progress';
import { type Rules, type Visit, type VisitEvent, visitProgress, visitStep } from './visit';

/**
 * The rules of Signal Decoder. Somebody lost calls one word over the radio, and hears only an answer
 * that sounds like it in the part that is asked for. He listens to each thing and sends one.
 */
export type SoundProblem = {
  part: Part;
  word: Word;
  /** What he can send. Exactly one of them fits. */
  choices: Word[];
};

export type Call = {
  problem: SoundProblem;
  picked: Word | null;
  /** What he sent and did not fit. It is not there to be sent again. */
  tried: Word[];
  /** `again` is with nothing picked: he wants to hear the pod again. */
  outcome: 'choosing' | 'again' | 'other' | 'right';
  misses: number;
};

export type CallEvent = { type: 'pick'; word: Word } | { type: 'send' };

export const newCall = (problem: SoundProblem): Call => ({
  problem,
  ...{ picked: null, tried: [], outcome: 'choosing', misses: 0 },
});

export const fits = ({ word, part }: SoundProblem, choice: Word) => alike(word, choice, part);

export function soundsStep(state: Call, event: CallEvent): Call {
  const { problem, picked, tried, misses } = state;
  if (state.outcome === 'right') return state;
  if (event.type === 'pick') {
    const there = problem.choices.includes(event.word) && !tried.includes(event.word);
    return there ? { ...state, picked: event.word, outcome: 'choosing' } : state;
  }
  // With nothing picked he is only trying it out, which is never a miss.
  if (!picked) return { ...state, outcome: 'again' };
  if (fits(problem, picked)) return { ...state, outcome: 'right' };
  return {
    ...state,
    picked: null,
    ...{ tried: [...tried, picked], outcome: 'other', misses: misses + 1 },
  };
}

/** The lost pod, where each puzzle is one call. */
export type Signal = Visit<Call>;
export type SignalEvent = CallEvent | VisitEvent;

const rules: Rules<SoundProblem, Call, CallEvent> = {
  levels: soundLevels,
  begin: newCall,
  step: soundsStep,
};
export const signalStep = (signal: Signal, event: SignalEvent): Signal =>
  visitStep(rules, signal, event);

/** What to save when an answer is sent. Nothing, while nothing is picked. */
export function soundTryAt(signal: Signal, seen: Seen): SoundTry | undefined {
  const { pilot, round, level, puzzle: before } = signal;
  if (!pilot || !before?.picked || before.outcome === 'right') return undefined;
  const { outcome } = soundsStep(before, { type: 'send' });
  return {
    ...seen,
    pilot,
    skill: 'sounds',
    level,
    ...before.problem,
    answer: before.picked,
    misses: before.misses,
    finished: outcome === 'right' && round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const soundTryRight = (one: SoundTry) => fits(one, one.answer);

export const soundProgressFrom = (attempts: Attempt[]) =>
  visitProgress(
    soundLevels,
    attempts.filter((attempt) => attempt.skill === 'sounds').filter(soundTryRight),
  );
