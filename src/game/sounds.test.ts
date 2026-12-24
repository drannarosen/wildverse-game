import { expect, test } from 'vitest';
import { soundLevels } from '../content/soundLevels';
import { attemptSchema } from '../learning/attempt';
import { ROUNDS } from './mission';
import {
  type Call,
  fits,
  newCall,
  type Signal,
  type SoundProblem,
  signalStep,
  soundProgressFrom,
  soundsStep,
  soundTryAt,
} from './sounds';
import { newVisit } from './visit';

const problem: SoundProblem = { part: 'rhyme', word: 'moon', choices: ['mug', 'spoon', 'key'] };
const send = (call: Call) => soundsStep(call, { type: 'send' });
const pick = (call: Call, word: Call['picked']) =>
  word ? soundsStep(call, { type: 'pick', word }) : call;

test('he may listen to all of them, and only what he sends counts', () => {
  let call = newCall(problem);
  for (const word of problem.choices) call = pick(call, word);
  expect(call).toMatchObject({ picked: 'key', outcome: 'choosing', misses: 0 });
  expect(send(pick(call, 'spoon'))).toMatchObject({ outcome: 'right', misses: 0 });
});

test('sending nothing is no mistake', () => {
  expect(send(newCall(problem))).toMatchObject({ outcome: 'again', misses: 0 });
});

test('what does not fit is gone, so he always comes to the answer', () => {
  let call = send(pick(newCall(problem), 'mug'));
  expect(call).toMatchObject({ outcome: 'other', tried: ['mug'], picked: null, misses: 1 });
  expect(pick(call, 'mug')).toBe(call);
  call = send(pick(call, 'key'));
  call = send(pick(call, 'spoon'));
  expect(call).toMatchObject({ outcome: 'right', misses: 2 });
  expect(pick(call, 'key')).toBe(call);
});

test('a flight is three calls, and its record gives the same levels back', () => {
  let signal: Signal = signalStep(newVisit(3), { type: 'visit' });
  signal = signalStep(signal, { type: 'choose', pilot: 'grant' });
  const saved = [];
  for (let round = 0; round < ROUNDS; round++) {
    const { problem } = signal.puzzle ?? {};
    const word = problem?.choices.find((choice) => fits(problem, choice));
    if (!word) throw new Error('no answer');
    expect(soundTryAt(signal, { id: 'x', at: 'x', hinted: false, ms: 1 })).toBeUndefined();
    signal = signalStep(signal, { type: 'pick', word });
    const at = `2026-12-23T10:00:0${round}.000Z`;
    saved.push(attemptSchema.parse(soundTryAt(signal, { id: at, at, hinted: false, ms: 1 })));
    signal = signalStep(signal, { type: 'send' });
    signal = signalStep(signal, { type: 'next' });
  }
  expect(signal).toMatchObject({ stage: 'shining', flights: 1 });
  expect(saved.at(-1)?.finished).toBe('flight');
  expect(soundProgressFrom(saved)).toEqual({ ladders: signal.ladders, flights: 1 });
  expect(signal.ladders.grant.level).toBe(3);
});

test("Hayes comes to every level of Grant's in time", () => {
  for (const level of soundLevels.grant) expect(soundLevels.hayes).toContain(level);
});
