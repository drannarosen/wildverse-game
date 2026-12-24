import { describe, expect, test } from 'vitest';
import {
  beatOf,
  bellsAround,
  type LapsProblem,
  lapsStep,
  meetingBeat,
  newLaps,
  newRing,
  type RingProblem,
  ringStep,
  showsBeats,
} from './rhythm';

describe('the ring of bells', () => {
  // A B B A _ _
  const problem: RingProblem = { unit: [0, 1, 1], places: 6, empty: [4, 5], bells: [0, 1] };
  const hang = (...bells: number[]) =>
    bells.reduce((ring, bell) => ringStep(ring, { type: 'hang', bell }), newRing(problem));

  test('each bell goes to the next empty place', () => {
    expect(bellsAround(newRing(problem))).toEqual([0, 1, 1, 0, null, null]);
    expect(bellsAround(hang(1))).toEqual([0, 1, 1, 0, 1, null]);
    expect(bellsAround(hang(1, 0))).toEqual([0, 1, 1, 0, 1, 0]);
  });

  test('a bell that is not on offer, or has no place left, changes nothing', () => {
    expect(hang(2)).toEqual(newRing(problem));
    expect(hang(1, 1, 1)).toEqual(hang(1, 1));
  });

  test('sending the moon round plays the pattern, if it is whole', () => {
    expect(ringStep(hang(1, 1), { type: 'send' })).toMatchObject({ outcome: 'right', misses: 0 });
  });

  test('wrong bells are named, then fall off, and right ones stay', () => {
    const sent = ringStep(hang(1, 0), { type: 'send' });
    expect(sent).toMatchObject({ outcome: 'wrong', wrong: [5], misses: 1 });
    expect(bellsAround(ringStep(sent, { type: 'settle' }))).toEqual([0, 1, 1, 0, 1, null]);
    // A child never has to wait for that: the next touch does it too.
    expect(ringStep(ringStep(sent, { type: 'hang', bell: 1 }), { type: 'send' }).outcome).toBe(
      'right',
    );
  });

  test('a place left empty is a gap in the tune, not a miss, and nothing falls', () => {
    const sent = ringStep(hang(1), { type: 'send' });
    expect(sent).toMatchObject({ outcome: 'gaps', wrong: [], misses: 0 });
    expect(bellsAround(ringStep(sent, { type: 'settle' }))).toEqual([0, 1, 1, 0, 1, null]);
  });

  test('a bell can be taken back, but not one that was there', () => {
    expect(bellsAround(ringStep(hang(0, 1), { type: 'takeBack', place: 4 }))).toEqual([
      0,
      1,
      1,
      0,
      null,
      1,
    ]);
    expect(ringStep(hang(0), { type: 'takeBack', place: 0 })).toEqual(hang(0));
  });

  test('nothing changes once it is right', () => {
    const right = ringStep(hang(1, 1), { type: 'send' });
    expect(ringStep(right, { type: 'takeBack', place: 4 })).toBe(right);
  });
});

describe('laps', () => {
  const pair: LapsProblem = { every: [3, 4], shown: false };
  const give = (problem: LapsProblem, ...laps: number[]) =>
    laps.reduce(
      (state, count, world) =>
        Array.from({ length: count }).reduce<typeof state>(
          (now) => lapsStep(now, { type: 'lap', world }),
          state,
        ),
      newLaps(problem),
    );
  const send = (problem: LapsProblem, ...laps: number[]) =>
    lapsStep(give(problem, ...laps), { type: 'send' });

  test('the beat they first share is the least common multiple', () => {
    expect(meetingBeat(pair)).toBe(12);
    expect(meetingBeat({ every: [4, 6], shown: true })).toBe(12);
    expect(meetingBeat({ every: [2, 4], shown: true })).toBe(4);
    expect(meetingBeat({ every: [2, 3, 4], shown: true })).toBe(12);
    expect(meetingBeat({ every: [3, 4], meeting: 2, shown: true })).toBe(24);
    expect(meetingBeat({ every: [3], beat: 15, shown: true })).toBe(15);
  });

  test('each world rings on the last beat of its laps', () => {
    const state = give(pair, 2, 1);
    expect([beatOf(state, 0), beatOf(state, 1)]).toEqual([6, 4]);
  });

  test('all ringing together on the right beat is right', () => {
    expect(send(pair, 4, 3)).toMatchObject({ outcome: 'right', misses: 0 });
    expect(send({ every: [3], beat: 15, shown: false }, 5).outcome).toBe('right');
  });

  test('a miss says what was heard', () => {
    expect(send(pair, 4, 2)).toMatchObject({ outcome: 'apart', misses: 1 });
    // They do ring together, but had already done so before.
    expect(send({ every: [2, 4], shown: true }, 4, 2).outcome).toBe('late');
    expect(send({ every: [2, 3], meeting: 2, shown: true }, 3, 2).outcome).toBe('early');
    expect(send({ every: [3], beat: 15, shown: true }, 4).outcome).toBe('early');
    expect(send({ every: [3], beat: 15, shown: true }, 6).outcome).toBe('late');
  });

  test('sending them while one has no laps is trying it out, not a miss', () => {
    expect(send(pair, 4, 0)).toMatchObject({ outcome: 'still', misses: 0, laps: [4, 0] });
    expect(send(pair, 0, 0)).toMatchObject({ outcome: 'still', misses: 0 });
  });

  test('laps stay after a miss, so he can mend them', () => {
    const missed = send(pair, 4, 2);
    const mended = lapsStep(missed, { type: 'lap', world: 1 });
    expect(mended).toMatchObject({ laps: [4, 3], outcome: 'choosing' });
    expect(lapsStep(mended, { type: 'takeBack', world: 0 }).laps).toEqual([3, 3]);
    expect(lapsStep(newLaps(pair), { type: 'takeBack', world: 0 }).laps).toEqual([0, 0]);
  });

  test('no lap goes past the end of the line of beats', () => {
    expect(give(pair, 20, 20).laps).toEqual([8, 6]);
  });

  test('two misses bring out the line of beats, whatever the level', () => {
    const once = send(pair, 1, 1);
    expect(showsBeats(once)).toBe(false);
    expect(showsBeats(lapsStep(once, { type: 'send' }))).toBe(true);
  });
});
