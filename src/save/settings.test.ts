import { afterEach, expect, test, vi } from 'vitest';
import { musicChoices, nextMusic } from '../game/music';
import { loadMusicChoice, loadThrows, saveMusicChoice, saveThrows } from './settings';

afterEach(() => vi.unstubAllGlobals());

const storage = (start: Record<string, string> = {}) => {
  const kept = new Map(Object.entries(start));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
};

test('each touch turns the music down a step, then back up to full', () => {
  expect(musicChoices.map(nextMusic)).toEqual(['soft', 'off', 'full']);
});

test('the choice is remembered', () => {
  storage();
  expect(loadMusicChoice()).toBe('full');
  for (const choice of musicChoices) {
    saveMusicChoice(choice);
    expect(loadMusicChoice()).toBe(choice);
  }
});

test('anything unreadable means full', () => {
  storage({ 'wildverse-music': 'banana' });
  expect(loadMusicChoice()).toBe('full');
});

test('how many throws they have seen is remembered, and nonsense means none', () => {
  storage();
  expect(loadThrows()).toBe(0);
  saveThrows(3);
  expect(loadThrows()).toBe(3);
  for (const odd of ['banana', '-2', '1.5', '', 'Infinity']) {
    storage({ 'wildverse-throws': odd });
    expect(loadThrows(), odd).toBe(0);
  }
});

test('without storage the switch still works, and forgets', () => {
  const refuse = () => {
    throw new Error('not allowed');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
  expect(loadMusicChoice()).toBe('full');
  expect(() => saveMusicChoice('off')).not.toThrow();
  expect(loadThrows()).toBe(0);
  expect(() => saveThrows(2)).not.toThrow();
});
