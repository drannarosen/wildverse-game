import { firstVisit } from '../save/ahead';
import { fetchKept } from '../save/kept';

/**
 * Fetching sounds ahead, a few at a time. Asking for all 150 at once made Safari's engine hang
 * in about one of fifty reloads, if the page was reloaded while they were still coming.
 */
const AT_ONCE = 4;

type Sound = { arrives: Promise<ArrayBuffer>; begin: () => void };
const sounds = new Map<string, Sound>();
let waiting: Sound[] = [];
let coming = 0;
let mayAskAhead = firstVisit === null;
firstVisit?.then(() => {
  mayAskAhead = true;
  next();
});

/** The sound stored under this name. One that is needed `now` does not wait its turn. */
export function soundFile(name: string, now = false): Promise<ArrayBuffer> {
  const sound = sounds.get(name) ?? ask(name);
  if (now) sound.begin();
  else next();
  return sound.arrives;
}

function next(): void {
  while (mayAskAhead && coming < AT_ONCE && waiting.length > 0) waiting[0]?.begin();
}

function ask(name: string): Sound {
  let begin = () => {};
  const turn = new Promise<void>((resolve) => {
    begin = () => {
      if (!waiting.includes(sound)) return;
      waiting = waiting.filter((other) => other !== sound);
      coming += 1;
      resolve();
    };
  });
  const arrives = turn
    .then(() => get(name))
    .finally(() => {
      coming -= 1;
      next();
    });
  // Try again next time if the network failed.
  arrives.catch(() => sounds.delete(name));
  const sound = { arrives, begin };
  sounds.set(name, sound);
  waiting.push(sound);
  return sound;
}

async function get(name: string): Promise<ArrayBuffer> {
  const answer = await fetchKept(`${import.meta.env.BASE_URL}audio/${name}.m4a`);
  if (!answer.ok) throw new Error(`No sound called ${name}`);
  return answer.arrayBuffer();
}
