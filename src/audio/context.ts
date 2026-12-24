let context: AudioContext | undefined;
let waiting: (() => void)[] = [];

/** Whoever speaks to a hidden game waits until somebody looks at it again. */
function wake(): void {
  if (context && context.state !== 'running' && !document.hidden) void context.resume();
}

/**
 * The one audio system, shared by the notes and the voices. Call it from a touch: browsers,
 * Safari above all, only allow sound that starts from one.
 */
export function sound(): AudioContext {
  if (!context) {
    // Without this, an iPad set to silent mutes the whole game. Only Safari has it.
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = 'playback';
    const made = new AudioContext();
    context = made;
    made.addEventListener('statechange', () => {
      if (made.state !== 'running') return;
      const ready = waiting;
      waiting = [];
      for (const start of ready) start();
    });
    // The song must not play on after a child has gone to another app.
    document.addEventListener('visibilitychange', () => {
      void (document.hidden ? made.suspend() : made.resume());
    });
    // A finger that lands may not be enough for a browser, or a phone call may have stopped the
    // sound. A finger that lifts always is.
    for (const type of ['pointerup', 'touchend', 'click']) {
      document.addEventListener(type, wake, true);
    }
  }
  wake();
  return context;
}

/** Do this once, as soon as a touch has switched the sound on. */
export function whenSoundIsOn(start: () => void): void {
  if (soundIsOn()) start();
  else waiting.push(start);
}

/** Has a touch switched the sound on yet? */
export const soundIsOn = () => context?.state === 'running';
