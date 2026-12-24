import { type Attempt, attemptSchema } from '../learning/attempt';
import type { Row } from '../learning/copy';

/**
 * Every try, kept in this browser on this device and sent nowhere. Tries are only ever added,
 * never changed, so nothing the game does later can spoil what is already saved.
 */
const NAME = 'wildverse';
/** Raise this, and add a step to `upgrade`, whenever what is stored changes shape. */
const VERSION = 1;
const STORE = 'attempts';

/** The time in the newest id, in milliseconds, and how many letters of an id tell the time. */
let latest = 0;
const TIME = 24;

const answered = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

function upgrade(db: IDBDatabase, from: number): void {
  if (from < 1) db.createObjectStore(STORE, { keyPath: 'id' });
}

let opened: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = ({ oldVersion }) => upgrade(request.result, oldVersion);
    request.onsuccess = () => {
      const db = request.result;
      // Let go when a newer version of the game opens in another tab, or the browser closes it.
      db.onversionchange = () => {
        db.close();
        opened = undefined;
      };
      db.onclose = () => {
        opened = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
  // A failed opening may work next time, so do not remember it.
  opened.catch(() => {
    opened = undefined;
  });
  return opened;
}

/** Every try so far, oldest first. One that cannot be read stays stored, and is reported. */
export async function loadAttempts(): Promise<Attempt[]> {
  const db = await open();
  const rows = await answered(db.transaction(STORE).objectStore(STORE).getAll());
  // The rows come in order of id, so the last one is the newest.
  const last = rows.at(-1);
  if (last) latest = Math.max(latest, Date.parse(String(last.id).slice(0, TIME)) || 0);
  return rows.flatMap((row) => {
    const read = attemptSchema.safeParse(row);
    if (read.success) return [read.data];
    console.warn('A saved try could not be read, so it was left out.', row, read.error);
    return [];
  });
}

async function write(tries: Attempt[]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const change = db.transaction(STORE, 'readwrite');
    // The same try twice is still one try.
    for (const one of tries) change.objectStore(STORE).put(one);
    change.oncomplete = () => resolve();
    change.onabort = () => reject(change.error);
  });
}

/** Tries that are not stored yet, oldest first. */
let unsaved: Attempt[] = [];

/** Resolves once the try is safely stored. One that fails is kept, and goes with the next. */
export async function saveAttempt(attempt: Attempt): Promise<void> {
  unsaved.push(attempt);
  const now = [...unsaved];
  await write(now).catch(() => {
    // The browser may have closed the connection without a word, so use a new one.
    opened = undefined;
    return write(now);
  });
  unsaved = unsaved.filter((one) => !now.includes(one));
}

/** Everything stored, just as it is, and what is still waiting to be. */
export async function everyRow(): Promise<Row[]> {
  const db = await open();
  const rows: Row[] = await answered(db.transaction(STORE).objectStore(STORE).getAll());
  const stored = new Set(rows.map(({ id }) => id));
  return [...rows, ...unsaved.filter(({ id }) => !stored.has(id))];
}

/** Add tries from another device, all of them or none. It says how many were not here yet. */
export async function addRows(rows: Row[]): Promise<number> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const change = db.transaction(STORE, 'readwrite');
    const store = change.objectStore(STORE);
    let added = 0;
    const known = store.getAllKeys();
    known.onsuccess = () => {
      // What is here already is never changed.
      const here = new Set<unknown>(known.result);
      for (const row of rows) {
        if (here.has(row.id)) continue;
        here.add(row.id);
        store.add(row);
        added++;
      }
    };
    change.oncomplete = () => resolve(added);
    change.onabort = () => reject(change.error);
  });
}

let asked = false;

/** Ask the browser, once a visit, not to clear the save when space runs short. It may refuse. */
export async function keepSave(): Promise<void> {
  if (asked) return;
  asked = true;
  // Missing on a plain http address, such as the one used on the home Wi-Fi.
  await navigator.storage?.persist?.();
}

/** When a try happened, and an id that sorts in the order of the tries and never repeats on two devices. */
export function stamp(): Pick<Attempt, 'id' | 'at'> {
  const now = Date.now();
  // The device's clock may have been set back. The next try is still the next one.
  latest = Math.max(now, latest + 1);
  const letters = [...crypto.getRandomValues(new Uint8Array(8))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return { id: `${new Date(latest).toISOString()}-${letters}`, at: new Date(now).toISOString() };
}
