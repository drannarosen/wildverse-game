import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** What the helper answers each time it is asked to keep more. */
let answers: (number | null)[];
let asked: number;
/** How many files are on the device after each time. */
let kept: number[];

beforeEach(() => {
  vi.resetModules();
  asked = 0;
  vi.stubEnv('PROD', true);
  vi.stubGlobal('document', { readyState: 'complete' });
  const active = {
    postMessage: (_: string, [port]: MessagePort[]) => {
      port?.postMessage(answers[Math.min(asked, answers.length - 1)]);
      asked += 1;
    },
  };
  vi.stubGlobal('caches', {
    open: async () => ({ keys: async () => Array(kept[Math.min(asked, kept.length - 1)]) }),
  });
  vi.stubGlobal('navigator', {
    serviceWorker: { controller: active, register: async () => ({ active }) },
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test.each([
  ['the rest is kept a few files at a time, until none is left', [24, 12, 0], [9, 21, 33, 45], 3],
  ['a device that keeps nothing is asked once', [36], [9], 1],
  ['one file that never comes does not hold up the others', [null], [9, 20, 31, 31], 3],
])('%s, and then it is left in peace', async (_, given, files, times) => {
  answers = given;
  kept = files;
  const { allKept } = await import('./ahead');
  // Whoever waits for the rest is not left waiting.
  await allKept;
  expect(asked).toBe(times);
});
