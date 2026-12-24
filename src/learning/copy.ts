import { z } from 'zod';
import { attemptSchema } from './attempt';

/** Raise this whenever an older game could no longer read a copy. */
const VERSION = 1;

/** A stored try, just as it is kept. */
export type Row = { id: string } & Record<string, unknown>;

const copySchema = z.object({
  game: z.literal('wildverse'),
  version: z.number().int().positive(),
  tries: z.array(z.unknown()),
});

/** Everything that has been saved, as the words of a file. */
export const makeCopy = (tries: Row[]): string =>
  JSON.stringify({ game: 'wildverse', version: VERSION, tries });

/** What a file holds. `unread` tries are of a kind that this version of the game does not know. */
export type Copy =
  { is: 'ours'; tries: Row[]; unread: number } | { is: 'newer' } | { is: 'something else' };

export function readCopy(words: string): Copy {
  let read: unknown;
  try {
    read = JSON.parse(words);
  } catch {
    return { is: 'something else' };
  }
  const copy = copySchema.safeParse(read);
  if (!copy.success) return { is: 'something else' };
  if (copy.data.version > VERSION) return { is: 'newer' };
  // Each is kept as it came, so that nothing a newer game has added to it is lost.
  const tries = copy.data.tries.filter((one): one is Row => attemptSchema.safeParse(one).success);
  return { is: 'ours', tries, unread: copy.data.tries.length - tries.length };
}
