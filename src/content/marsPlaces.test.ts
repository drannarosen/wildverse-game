import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { climbOf, heightsStep, newClimb, RULERS } from '../game/heights';
import { heightLevels } from './marsLevels';
import { flagSpot, type MarsPlace, marsPlaces, placeNames, readGround } from './marsPlaces';

const file = readFileSync(new URL('../scene/mars/mars-heights.bin', import.meta.url));
const ground = (place: MarsPlace) => readGround(new Uint8Array(file).buffer, place);

/** How high the ground is on the line of flags, in km. */
function heightAt(place: MarsPlace, along: number) {
  const { columns, rows, left, right, front, back } = place;
  const x = ((along + left) / (left + right)) * (columns - 1);
  const y = (back / (front + back)) * (rows - 1);
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const all = ground(place);
  const h = (row: number, column: number) => (all[row * columns + column] ?? Number.NaN) / 1000;
  const across = (row: number) => h(row, i) + (h(row, i + 1) - h(row, i)) * (x - i);
  return across(j) + (across(j + 1) - across(j)) * (y - j);
}

test('every flag stands where the ground really is that high', () => {
  for (const name of placeNames) {
    const place = marsPlaces[name];
    for (let height = place.low; height <= place.high; height++) {
      const off = heightAt(place, flagSpot(place, height)) - height;
      // The game's own ground has a dot every 2 km or so, on slopes that rise 1 km in as little as 5.
      expect(Math.abs(off), `${name} ${height}`).toBeLessThan(0.25);
    }
  }
});

test('between two flags nothing is higher than the higher flag', () => {
  for (const name of placeNames) {
    const place = marsPlaces[name];
    const deep = flagSpot(place, place.low);
    for (let height = place.low + 1; height <= place.high; height++) {
      const spot = flagSpot(place, height);
      for (let part = 0; part < 1; part += 0.02) {
        const there = heightAt(place, deep + (spot - deep) * part);
        expect(there, `${name} below ${height}`).toBeLessThan(height + 0.25);
      }
    }
  }
});

test('the heights are those that are published for these places', () => {
  const highest = (name: (typeof placeNames)[number]) =>
    ground(marsPlaces[name]).reduce((a, b) => Math.max(a, b)) / 1000;
  const lowest = ground(marsPlaces.hellas).reduce((a, b) => Math.min(a, b)) / 1000;
  // https://en.wikipedia.org/wiki/Olympus_Mons , /Elysium_Mons and /Areography
  expect(highest('olympus')).toBeCloseTo(21.287, 0);
  expect(Math.abs(highest('elysium') - 14.1)).toBeLessThan(0.3);
  expect(Math.abs(lowest - -8.2)).toBeLessThan(0.05);
  // The professor says so. Everest is 8,849 m high: https://en.wikipedia.org/wiki/Mount_Everest
  expect(highest('olympus') / 8.849).toBeGreaterThan(2);
});

test('every flag of every level is on its ruler, with room to go too far', () => {
  for (const problem of heightLevels.hayes.flat()) {
    const { place, from, to } = problem;
    const name = JSON.stringify(problem);
    const { low, high } = marsPlaces[place];
    expect(from, name).not.toBe(to);
    for (const height of [from, to]) {
      expect(height, name).toBeGreaterThanOrEqual(low);
      expect(height, name).toBeLessThanOrEqual(high);
      expect(height + 1, name).toBeLessThanOrEqual(RULERS[place].high);
    }
    // It can be done with the arrows he has.
    let climb = newClimb(problem);
    while (climbOf(climb) !== to - from) {
      const before = climbOf(climb);
      climb = heightsStep(climb, { type: 'climb', by: to > from + before ? 1 : -1 });
      expect(climbOf(climb), name).not.toBe(before);
    }
  }
});

test('levels grow harder in order: up, down, without the ruler, and below zero', () => {
  const { hayes, grant } = heightLevels;
  const own = hayes.slice(0, hayes.length - grant.length);
  expect(hayes.slice(own.length)).toEqual(grant);
  for (const level of hayes) expect(level.length).toBeGreaterThan(2);
  expect(own[0]?.every(({ from, to, shown }) => shown && to > from && to <= 5)).toBe(true);
  expect(own[2]?.every(({ from, to }) => to < from)).toBe(true);
  for (const { from, to } of own.flat()) expect(Math.min(from, to)).toBeGreaterThanOrEqual(0);
  // The first numbers below zero come with a ruler to see them on.
  const below = grant.findIndex((level) => level.some(({ from, to }) => Math.min(from, to) < 0));
  expect(grant[below]?.every(({ shown }) => shown)).toBe(true);
});
