import { useState } from 'react';

/**
 * Without its graphics chip a computer takes a second or more for one picture. Nothing the game
 * can leave out makes up for that, so a grown-up is told what to do about it.
 */
export function SlowNote() {
  const [read, setRead] = useState(false);
  if (read) return null;
  return (
    <div className="slow-note" role="status">
      <p>
        <b>For a grown-up.</b> This device draws the pictures too slowly to play, most likely
        because its browser does not use the graphics chip. Turn on graphics acceleration in the
        browser's settings, or try another browser, and open Wildverse again.
      </p>
      <button type="button" onClick={() => setRead(true)}>
        Close
      </button>
    </div>
  );
}
