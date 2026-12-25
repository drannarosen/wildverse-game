import { useEffect, useReducer, useRef, useState } from 'react';
import {
  boom,
  charge,
  jingle,
  march,
  overheated,
  purr,
  squeak,
  twinkle,
  zap,
} from '../audio/blips';
import { chime } from '../audio/chime';
import { speak, speakNext, whenQuiet } from '../audio/voice';
import {
  askAboutWave,
  kindOf,
  lineAboutSlip,
  lineBetween,
  linesForBlaster,
  startBlaster,
} from '../content/blasterLines';
import type { Line } from '../content/line';
import { harder, offer } from '../content/lines';
import {
  type BlasterEvent,
  blasterProgressFrom,
  blasterStep,
  blasterTryAt,
  chained,
  goalOf,
  hintFor,
  pointsFor,
  shareOf,
  totalOf,
  type Wave,
} from '../game/blaster';
import type { PilotId } from '../game/mission';
import type { MusicChoice } from '../game/music';
import { newVisit } from '../game/visit';
import type { Attempt } from '../learning/attempt';
import { stamp } from '../save/attempts';
import type { Poke } from '../scene/blaster/picture';
import type { Touched } from '../scene/drift';

/** The last mouse goes, and the cheese comes home, before the next wave. In milliseconds. */
const SHOW_WAVE = 2400;
/** A quiet spell this long means a child may be unsure what to touch. */
const NUDGE_AFTER = 8000;
/** The words come after the first sounds, in seconds. */
const AFTER_JINGLE = 0.6;
/** He is told about his first slip at a gold number, and then about every third. */
const TOLD_EVERY = 3;
/** What answers a touch beside the rocks. */
const ANSWERS: Record<Touched, () => void> = { ship: purr, mice: squeak, sky: twinkle };
/** How loud the mice march. */
const MARCH: Record<MusicChoice, number> = { full: 1, soft: 0.35, off: 0 };

const shareNow = (wave: Wave) =>
  wave.chain.length === 0
    ? 0
    : shareOf(
        wave.problem.op,
        totalOf(
          wave.problem.op,
          chained(wave).map(({ n }) => n),
        ),
        goalOf(wave),
      );

/** Nova Blaster: its rules, its sounds, and what happens after what. */
export function useBlaster(
  saying: Line | null,
  save: (attempt: Attempt) => void,
  music: MusicChoice,
) {
  const [game, dispatch] = useReducer(blasterStep, undefined, () => newVisit(Date.now()));
  const [points, setPoints] = useState(0);
  const [poke, setPoke] = useState<Poke | null>(null);
  /** Quiet spells since he last touched a rock. The first brings words, and the next a rock. */
  const [quiet, setQuiet] = useState(0);
  const clock = useRef({ since: 0, hinted: false });
  /** The kind of sum he was last told about in this game, and the level of his last wave. */
  const told = useRef<{ kind?: string; level: number }>({ level: 0 });
  const { stage, puzzle, round, pilot, level } = game;
  const open = stage !== 'away';
  const cleared = puzzle?.outcome === 'right';

  // A new wave: what is new about it is said, and otherwise he just plays on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round is a new wave.
  useEffect(() => {
    if (stage !== 'playing' || !puzzle) return;
    clock.current = { since: performance.now(), hinted: false };
    const kind = kindOf(puzzle.problem);
    const between = lineBetween(round);
    const words = [
      ...(round > 0 && level > told.current.level ? [harder] : between ? [between] : []),
      ...(kind === told.current.kind ? [] : [askAboutWave(puzzle)]),
    ];
    told.current = { kind, level };
    speakNext(words);
  }, [stage, round, pilot]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each cleared wave goes on once.
  useEffect(() => {
    if (!cleared) return;
    let stop = () => {};
    const timer = setTimeout(() => {
      stop = whenQuiet(() => dispatch({ type: 'next' }));
    }, SHOW_WAVE);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [cleared, round]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when it begins.
  useEffect(() => {
    if (stage === 'shining') speak(linesForBlaster(game));
  }, [stage]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: any touch ends the hint.
  useEffect(() => setQuiet(0), [game]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: any change starts the wait again.
  useEffect(() => {
    if (!open || saying || cleared || quiet > 1) return;
    const timer = setTimeout(() => {
      setQuiet(quiet + 1);
      if (!puzzle || stage !== 'playing') return speak(linesForBlaster(game).slice(-1));
      clock.current.hinted = true;
      if (quiet === 0) speak([offer, askAboutWave(puzzle)]);
    }, NUDGE_AFTER);
    return () => clearTimeout(timer);
  }, [game, saying, quiet]);

  /** After a second quiet spell, the rock to touch next: one to join, or one to let go. */
  const hint = quiet < 2 || !puzzle ? null : hintFor(puzzle);

  /** Every touch is answered at once, here, because browsers only allow sound from a touch. */
  const send = (event: BlasterEvent) => {
    const after = blasterStep(game, event);
    switch (event.type) {
      case 'visit':
        jingle();
        speak(linesForBlaster(after), AFTER_JINGLE);
        break;
      case 'leave':
        chime(2);
        break;
      case 'choose': {
        jingle();
        setPoints(0);
        told.current = { level: 0 };
        speak([startBlaster[event.pilot]], AFTER_JINGLE);
        break;
      }
      case 'touch': {
        const now = after.puzzle;
        if (!puzzle || !now || now === puzzle) break;
        const { since, hinted } = clock.current;
        const at = performance.now();
        const attempt = blasterTryAt(game, event, {
          ...stamp(),
          ...{ hinted, ms: Math.round(at - since) },
        });
        const shot = now.last !== puzzle.last ? now.last : null;
        const { op } = puzzle.problem;
        charge(shareNow(puzzle), shot ? shareOf(op, shot.total, shot.goal) : shareNow(now));
        if (!attempt || !shot) break;
        clock.current = { since: at, hinted: false };
        save(attempt);
        if (now.done > puzzle.done) {
          zap(shot.rocks.length);
          setPoints(points + pointsFor(shot));
          if (now.outcome === 'right') {
            const { ladders } = after;
            const won = linesForBlaster(after);
            if (pilot && round > 1 && ladders[pilot]) speak(won, AFTER_JINGLE);
          }
          break;
        }
        overheated();
        const words = lineAboutSlip(now);
        if (words && (now.here - 1) % TOLD_EVERY === 0) speak([words], AFTER_JINGLE);
      }
    }
    dispatch(event);
  };

  /** Begin with a pilot who has already said who he is, so nobody has to ask. */
  const board = (pilot: PilotId) => {
    const waiting = blasterStep(game, { type: 'visit' });
    jingle();
    setPoints(0);
    told.current = { level: 0 };
    // The last line asks who will play.
    speak([...linesForBlaster(waiting).slice(0, -1), startBlaster[pilot]], AFTER_JINGLE);
    dispatch({ type: 'visit' });
    dispatch({ type: 'choose', pilot });
  };

  const loud = MARCH[music] * (saying ? 0.3 : 1);
  return {
    ...{ game, open, points, hint, poke, send, board },
    /** He touched something that is no rock and no button. It answers, and nothing else happens. */
    touchBeside: (one: Poke) => {
      ANSWERS[one.what]();
      setPoke(one);
    },
    lines: linesForBlaster(game),
    resume: (saved: Attempt[]) => dispatch({ type: 'resume', ...blasterProgressFrom(saved) }),
    repeat: () => speak(linesForBlaster(game)),
    onStep: (step: number) => loud > 0 && !document.hidden && march(step, loud),
    onBlast: (size: number) => !document.hidden && boom(size),
  };
}

export type BlasterGame = ReturnType<typeof useBlaster>;
