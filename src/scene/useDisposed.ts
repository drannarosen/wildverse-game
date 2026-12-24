import { useEffect } from 'react';

/** The graphics chip keeps what we make by hand until told that it is no longer needed. */
export const useDisposed = (thing: { dispose: () => void }) =>
  useEffect(() => () => thing.dispose(), [thing]);
