import { useEffect, useReducer, useRef, useState } from 'react';
import { chime, fanfare, notYet } from '../audio/chime';
import { nowSaying, speak, whenQuiet } from '../audio/voice';
import type { Line } from '../content/line';
import { harder, offer } from '../content/lines';
import { type PilotId, ROUNDS } from '../game/mission';
import type { Seen } from '../game/progress';
import {
  type Flight,
  newVisit,
  type Visit,
  type VisitEvent,
  type VisitProgress,
} from '../game/visit';
import type { Attempt } from '../learning/attempt';
import { stamp } from '../save/attempts';

/** Let the notes of an answer be heard before anyone speaks, in seconds. */
const AFTER_BELLS = 0.4;
/** How long wrong bells take to fall, and the least time a solved puzzle stays, in milliseconds. */
const FALL = 900;
const SHOW_WHOLE = 1500;
/** A quiet spell this long means a child may be unsure what to touch. */
const NUDGE_AFTER = 8000;

const nothing = () => {};

/** Everything that makes one place sound and speak differently from another. */
export type Game<S extends { outcome: string }, E> = {
  step: (visit: Visit<S>, event: E | VisitEvent) => Visit<S>;
  /** What the crew has to say about this moment, in order. */
  lines: (visit: Visit<S>) => Line[];
  flyTo: Record<PilotId, Line>;
  /** Said before the puzzle is played to him once, if he is to hear it first. */
  listen?: Line;
  /**
   * What he has to do. `explain` is when an idea is new in this flight, and when he asks to hear it
   * again. An explanation begins with its idea.
   */
  ask: (puzzle: S, explain: boolean) => Line[];
  about: (puzzle: S, round: number) => Line;
  tryAt: (visit: Visit<S>, seen: Seen) => Attempt | undefined;
  /**
   * Play the puzzle's bells, or with `sent` his answer to it. It says how long that takes at least,
   * and gives a way to stop. If somebody is still speaking after that, it is not over.
   */
  play: (puzzle: S, sent: boolean) => { seconds: number; hush: () => void };
  /** The sound of a touch that is not a send. */
  touch: (event: E, before: S | null, after: S | null) => void;
};

/** A visit to a place away from the star: its rules, its sounds, and what happens after what. */
export function useVisit<S extends { outcome: string }, E extends { type: string }>(
  game: Game<S, E>,
  saying: Line | null,
  save: (attempt: Attempt) => void,
) {
  const [visit, dispatch] = useReducer(game.step, undefined, () => newVisit(Date.now()));
  const [there, setThere] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [nudge, setNudge] = useState(false);
  const clock = useRef({ since: 0, hinted: false });
  /** The idea of the last puzzle in this flight. */
  const idea = useRef<string | undefined>(undefined);
  /** Calls off whatever is still to come, because a child never has to wait. */
  const callOff = useRef(nothing);
  const { stage, puzzle, round } = visit;
  const solved = puzzle?.outcome === 'right';

  const stop = () => {
    callOff.current();
    callOff.current = nothing;
    setFlight(null);
  };

  const goRound = (now: S, sent: boolean, then: () => void) => {
    const { seconds, hush } = game.play(now, sent);
    setFlight({ start: performance.now(), sent });
    let quiet = nothing;
    const timer = setTimeout(() => {
      quiet = whenQuiet(() => {
        callOff.current = nothing;
        setFlight(null);
        then();
      });
    }, seconds * 1000);
    callOff.current = () => {
      hush();
      clearTimeout(timer);
      quiet();
    };
  };

  /** Tell him what to do. If the puzzle has something to hear, he hears it first. */
  const pose = (now: S, before: Line[] = [], explain = true) => {
    stop();
    const question = game.ask(now, explain);
    if (!game.listen) return speak([...before, ...question]);
    speak([...before, game.listen]);
    callOff.current = whenQuiet(() => goRound(now, false, () => speak(question)));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round is a new puzzle.
  useEffect(() => {
    if (stage !== 'playing' || !there || !puzzle) return;
    // The picture was lost after the right answer, and is back. Perhaps he never heard about it.
    if (solved) return speak([game.about(puzzle, round)]);
    clock.current = { since: performance.now(), hinted: false };
    // "Something harder" may still be on its way.
    // He may go from an old problem, or an easier one, to something he has not met today.
    const now = game.ask(puzzle, true)[0]?.id;
    const fresh = round === 0 || now !== idea.current;
    idea.current = now;
    callOff.current = whenQuiet(() => pose(puzzle, [], fresh));
    return () => stop();
  }, [stage, round, visit.pilot, there]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: any touch ends the hint.
  useEffect(() => setNudge(false), [visit]);

  // After a quiet spell Darcy offers to help, and he is told once more.
  // biome-ignore lint/correctness/useExhaustiveDependencies: any change starts the wait again.
  useEffect(() => {
    if (nudge || flight || saying || !there || solved) return;
    if (stage === 'away') return;
    const timer = setTimeout(() => {
      setNudge(true);
      // Between flights the badges call, and he hears once more that somebody must choose.
      if (stage !== 'playing' || !puzzle) return speak(game.lines(visit).slice(-1));
      clock.current.hinted = true;
      pose(puzzle, [offer]);
    }, NUDGE_AFTER);
    return () => clearTimeout(timer);
  }, [visit, flight, saying, nudge, there]);

  // A solved puzzle stays to be looked at, and then makes way for the next one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each solved puzzle goes on once.
  useEffect(() => {
    if (stage !== 'playing' || !solved || flight || !there) return;
    let quiet = nothing;
    const timer = setTimeout(() => {
      quiet = whenQuiet(() => dispatch({ type: 'next' }));
    }, SHOW_WHOLE);
    return () => {
      clearTimeout(timer);
      quiet();
    };
  }, [stage, round, solved, flight, there]);

  /** The flight is over, and everyone has heard how it went. */
  const answer = (now: S, climbed: boolean) => {
    const line = game.about(now, round);
    if (now.outcome === 'right') {
      fanfare();
      speak(climbed ? [line, harder] : [line], AFTER_BELLS);
      return;
    }
    // He may ask to hear it again as often as he likes, and that is no mistake.
    if (now.outcome !== 'again') notYet();
    speak([line], AFTER_BELLS);
  };

  // Bells that broke the pattern fall off once Io is back.
  const falling = puzzle?.outcome === 'wrong' && !flight;
  useEffect(() => {
    if (!falling) return;
    const timer = setTimeout(() => dispatch({ type: 'settle' } as unknown as E), FALL);
    return () => clearTimeout(timer);
  }, [falling]);

  /** Every touch is answered at once, here, because browsers only allow sound from a touch. */
  const send = (sent: E | VisitEvent) => {
    const after = game.step(visit, sent);
    // The compiler cannot see that a puzzle's own events have other names than these.
    const event = sent as VisitEvent | { type: 'send' };
    // What he must hear first makes way for his touch. An explanation can go on while he works.
    if (game.listen || flight || !['lap', 'climb', 'takeBack'].includes(event.type)) stop();
    switch (event.type) {
      case 'visit':
        chime(5);
        speak(game.lines(after), AFTER_BELLS);
        break;
      case 'leave':
        chime(2);
        break;
      case 'choose':
        fanfare();
        speak([game.flyTo[event.pilot]], AFTER_BELLS);
        break;
      case 'next':
      case 'resume':
        break;
      case 'send': {
        const { since, hinted } = clock.current;
        const now = performance.now();
        const attempt = game.tryAt(visit, { ...stamp(), hinted, ms: Math.round(now - since) });
        if (attempt) {
          clock.current.since = now;
          save(attempt);
        }
        speak([]);
        const { puzzle: going, pilot } = after;
        if (!going || !pilot) break;
        const climbed =
          after.ladders[pilot].level > visit.ladders[pilot].level && round < ROUNDS - 1;
        goRound(going, true, () => answer(going, climbed));
        break;
      }
      default:
        if (game.listen && nowSaying()) speak([]);
        game.touch(sent as E, puzzle, after.puzzle);
    }
    dispatch(sent);
  };

  /** Set out with a pilot who has already said who he is, so nobody has to ask. */
  const board = (pilot: PilotId) => {
    const waiting = game.step(visit, { type: 'visit' });
    chime(5);
    // The last line asks who will fly.
    speak([...game.lines(waiting).slice(0, -1), game.flyTo[pilot]], AFTER_BELLS);
    dispatch({ type: 'visit' });
    dispatch({ type: 'choose', pilot });
  };

  // The last puzzle is solved, and the professor has something to tell.
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when it begins.
  useEffect(() => {
    if (stage === 'shining') speak(game.lines(visit));
  }, [stage]);

  return {
    visit,
    flight,
    nudge,
    there,
    setThere,
    send,
    board,
    lines: game.lines(visit),
    resume: (progress: VisitProgress) => dispatch({ type: 'resume', ...progress }),
    /** The radio: hear what to do once more. */
    repeat: () => {
      if (stage === 'playing' && puzzle && there && !solved) pose(puzzle);
      else speak(game.lines(visit));
    },
  };
}
