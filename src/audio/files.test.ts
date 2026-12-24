import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** Downloads that have begun, and a way to finish each one. */
let begun: string[];
let finish: Map<string, (ok: boolean) => void>;
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  vi.resetModules();
  begun = [];
  finish = new Map();
  vi.stubGlobal('fetch', (address: string) => {
    begun.push(address);
    return new Promise((resolve) => {
      finish.set(address, (ok) => resolve({ ok, arrayBuffer: async () => new ArrayBuffer(1) }));
    });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../save/ahead');
});

const names = (count: number) => Array.from({ length: count }, (_, i) => `nova/${i}`);

test('a few files are fetched at a time, in order, until all are here', async () => {
  const { soundFile } = await import('./files');
  const all = names(10).map((name) => soundFile(name));
  await settle();
  expect(begun).toHaveLength(4);
  finish.get('/audio/nova/0.m4a')?.(true);
  await settle();
  expect(begun).toHaveLength(5);
  expect(begun.at(-1)).toBe('/audio/nova/4.m4a');
  for (let i = 1; i < 10; i++) {
    finish.get(`/audio/nova/${i}.m4a`)?.(true);
    await settle();
  }
  expect(await Promise.all(all)).toHaveLength(10);
  expect(new Set(begun).size).toBe(10);
});

test('a line that is needed now does not wait its turn, and is fetched only once', async () => {
  const { soundFile } = await import('./files');
  const early = names(10).map((name) => soundFile(name))[9];
  const now = soundFile('nova/9', true);
  await settle();
  expect(begun.at(-1)).toBe('/audio/nova/9.m4a');
  expect(now).toBe(early);
  for (let i = 0; i < 10; i++) {
    finish.get(`/audio/nova/${i}.m4a`)?.(true);
    await settle();
  }
  expect(begun.filter((address) => address.includes('/9.'))).toHaveLength(1);
});

test('a file that fails can be asked for again, and does not block the others', async () => {
  const { soundFile } = await import('./files');
  const lost = soundFile('nova/0');
  await settle();
  finish.get('/audio/nova/0.m4a')?.(false);
  await expect(lost).rejects.toThrow('nova/0');
  soundFile('nova/0');
  await settle();
  expect(begun).toHaveLength(2);
});

test('on a first visit only what is needed now is fetched, until the helper has kept the rest', async () => {
  let ready = () => {};
  const firstVisit = new Promise<void>((resolve) => {
    ready = resolve;
  });
  vi.doMock('../save/ahead', () => ({ firstVisit }));
  const kept = new Set<string>();
  vi.stubGlobal('caches', {
    match: async (address: string) =>
      kept.has(address) ? { ok: true, arrayBuffer: async () => new ArrayBuffer(2) } : undefined,
  });
  const { soundFile } = await import('./files');
  const [first, second] = names(2).map((name) => soundFile(name));
  soundFile('nova/2', true);
  await settle();
  expect(begun).toEqual(['/audio/nova/2.m4a']);
  // The helper kept one of the two. The other is still fetched.
  kept.add('/audio/nova/0.m4a');
  ready();
  await settle();
  expect(begun).toEqual(['/audio/nova/2.m4a', '/audio/nova/1.m4a']);
  finish.get('/audio/nova/1.m4a')?.(true);
  expect((await first)?.byteLength).toBe(2);
  expect((await second)?.byteLength).toBe(1);
});
