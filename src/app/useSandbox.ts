import { useEffect, useMemo, useRef, useState } from 'react';
import { chime, fanfare, notYet } from '../audio/chime';
import { nowSaying, speak } from '../audio/voice';
import type { Line } from '../content/line';
import { offer } from '../content/lines';
import { AU, DAY, gmOf } from '../content/solarSystem';
import {
  aboutBody,
  askNext,
  full,
  letGo,
  linesAfter,
  linesAfterChange,
  linesForSun,
  oneThing,
  putBack,
  remarks,
  today,
  whatIf,
} from '../content/sunLines';
import {
  ALL_OUT,
  type Body,
  buttonsAfter,
  type Change,
  type Changed,
  change,
  type Event,
  escaping,
  isWay,
  MOST_THROWN,
  newSandbox,
  pass,
  type Sandbox,
  sampleThrow,
  type Thing,
  throwWorld,
  type Way,
} from '../game/sandbox';
import { loadThrows, saveThrows } from '../save/settings';
import type { Layout, Spot } from '../scene/layout';
import type { Flash, Ghost } from '../scene/SunScene';
import {
  daysPerSecond,
  drawnSize,
  type Hand,
  nearSun,
  placesOf,
  scaleOf,
  speedOf,
  toPlane,
  toScreen,
  views,
} from '../scene/space';

const AFTER_BELLS = 0.4;
/** A quiet spell this long means a child may be unsure what to do. */
const NUDGE_AFTER = 8000;
/** A finger lands on something this close to it, and has pulled once it has moved this far. */
const REACH = 0.055;
const PULLED = 0.045;
/** The paths of this many that are gone are kept, to compare the next throw with. */
const KEPT_PATHS = 2;
/** Seconds to move most of the way to another view. */
const ZOOM_SECONDS = 0.35;
/** Seconds to look for himself at what a change does, before anyone explains it. */
const LOOK_FIRST = 5;

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

/** The professor's sandbox: lets time pass, and turns touches into throws. */
export function useSandbox({ space }: Layout, saying: Line | null, calm: boolean) {
  const [open, setOpen] = useState(false);
  const [there, setThere] = useState(false);
  const [view, setView] = useState(0);
  const [paused, setPaused] = useState(false);
  const [thing, setThing] = useState<Thing>('world');
  const [found, setFound] = useState<Way[]>([]);
  const [visits, setVisits] = useState(0);
  const [nudged, setNudged] = useState(false);
  const [falls, setFalls] = useState(0);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const first = useMemo(() => newSandbox(Date.now()), []);
  /** Which bodies there are. Where they are changes in every frame, and is read from `now`. */
  const [bodies, setBodies] = useState(first.bodies);
  const now = useRef<Sandbox>(first);
  const scale = useRef(scaleOf(space, 0));
  /** The world that is being thrown. Time stands still for it. */
  const hand = useRef<Hand | null>(null);
  const [holding, setHolding] = useState(false);
  /** The Sun or the planet that he is about to change. Time stands still for it too. */
  const [chosen, setChosen] = useState<{ id: number; name: string } | null>(null);
  const [changed, setChanged] = useState<Changed[]>([]);
  /** The real paths, kept to compare with, once something was changed. */
  const [real, setReal] = useState<Ghost[]>([]);
  /** What was said about the last change. It stays on the screen. */
  const [explained, setExplained] = useState<Line[]>([]);
  /** What to say about the last change, and how long to wait for it. */
  const toExplain = useRef<{ lines: Line[]; wait: number } | null>(null);
  const press = useRef<{ id: number; from: 'dark' | 'world' | 'beyond' } | null>(null);
  const said = useRef(new Set<Line>());
  /** How many throws they have seen through, and which ones since the planets were put back. */
  const [seen, setSeen] = useState(loadThrows);
  const ended = useRef(new Set<number>());
  /** The one thrown last, which is the one to talk about. */
  const latest = useRef(-1);

  const thrown = bodies.filter((body) => body.thrown).length;
  const once = (line: Line) => {
    if (said.current.has(line)) return [];
    said.current.add(line);
    return [line];
  };

  const buttons = buttonsAfter(seen, thrown);
  /** One has come to an end, or gone out of view, and the next buttons come. */
  const end = (id: number) => {
    if (ended.current.has(id) || seen >= ALL_OUT) return;
    ended.current.add(id);
    chime(8, 0.12, 0.5);
    setSeen((n) => Math.min(n + 1, ALL_OUT));
  };
  useEffect(() => saveThrows(seen), [seen]);

  const drop = () => {
    hand.current = null;
    press.current = null;
    setHolding(false);
  };
  const begin = () => {
    now.current = newSandbox(Date.now());
    ended.current.clear();
    setBodies(now.current.bodies);
    setGhosts([]);
    setFlash(null);
    setPaused(false);
    setChosen(null);
    setChanged([]);
    setReal([]);
    setExplained([]);
    toExplain.current = null;
    drop();
  };

  /** Say and show what happened. */
  const tell = (events: Event[]) => {
    let known = found;
    for (const event of events) {
      const { type, body } = event;
      const mine = body.id === latest.current;
      if (body.thrown) end(body.id);
      if (type === 'fell') setFalls((n) => n + 1);
      if (type === 'fell' || type === 'crash') {
        // The Moon has no path of its own, but what it became part of has.
        const path = body.path.length > 0 ? body.path : (event.into?.path ?? []);
        const [x = 0, y = 0, z = 0] = type === 'fell' ? [] : path.slice(-3);
        setFlash({
          id: body.id,
          at: [x, y, z],
          big: body.name === 'star',
        });
      }
      if (body.thrown && type !== 'around') {
        const { id, name, path } = body;
        setGhosts((all) =>
          [...all.filter((one) => one.id !== id), { id, name, path }].slice(-KEPT_PATHS),
        );
      }
      const discovery = isWay(type) && !known.includes(type);
      if (discovery) fanfare();
      else if (type === 'around') chime(4 + (body.id % 5), 0.16);
      else if (type !== 'away') notYet();
      // What is new is always said. The rest only about the last throw, and not over others.
      if (discovery || ((mine || type === 'lost') && !nowSaying())) {
        speak(linesAfter(type, known, body.name === 'star', changed.length > 0), AFTER_BELLS);
      }
      if (discovery) known = [...known, type];
    }
    if (known !== found) setFound(known);
  };

  /** Let this much real time pass. The scene calls it before it draws each frame. */
  const tick = (seconds: number) => {
    const wanted = scaleOf(space, view);
    const nearer = Math.log(wanted / scale.current);
    if (calm || Math.abs(nearer) < 0.001) scale.current = wanted;
    else scale.current *= Math.exp(nearer * (1 - Math.exp(-seconds / ZOOM_SECONDS)));
    if (hand.current || chosen || paused || (calm && !there)) return;
    // The planets wait where they are today, for the ship and for the professor to say so.
    const untouched = thrown === 0 && changed.length === 0;
    if (open && (!there || (untouched && nowSaying() === today))) return;
    const { after, events } = pass(now.current, seconds * daysPerSecond(scale.current) * DAY);
    const before = now.current.bodies;
    now.current = after;
    if (after.bodies.length !== before.length) setBodies(after.bodies);
    if (!there) return;
    // Whoever has left hears no more of it.
    if (events.length > 0 && open) tell(events);
    const { current: explain } = toExplain;
    if (explain) explain.wait -= seconds;
    if (explain && explain.wait < 0 && !nowSaying()) {
      toExplain.current = null;
      speak(explain.lines);
      setExplained(explain.lines);
    }

    // Beyond what can be seen, on a long lap that will bring it back.
    const last = after.bodies.findIndex(({ id }) => id === latest.current);
    if (last < 0 || view === views.length - 1 || said.current.has(remarks.high)) return;
    const { position } = after.system;
    const far = Math.hypot(
      (position[3 * last] ?? 0) - (position[0] ?? 0),
      (position[3 * last + 1] ?? 0) - (position[1] ?? 0),
    );
    const beyond = far / AU > 1.4 * views[view as 0 | 1].reach;
    if (beyond && !nowSaying() && !escaping(after.system, last)) {
      end(latest.current);
      speak(once(remarks.high));
    }
  };

  /** Throw what is in the hand. The speed is in km/s, along the planets' plane. */
  const release = (speed: Spot) => {
    const { current } = hand;
    if (!current) return;
    const cm = ({ x, y }: Spot, by: number) => ({ x: x * by, y: y * by });
    const next = throwWorld(now.current, current.thing, cm(current.at, AU), cm(speed, 1e5));
    latest.current = now.current.next;
    now.current = next;
    setBodies(next.bodies);
    setPaused(false);
    drop();
    const quick = Math.hypot(speed.x, speed.y);
    chime(Math.min(Math.round(quick / 8), 9), 0.2);
    if (current.thing === 'star') speak(once(remarks.star), AFTER_BELLS);
    else if (quick > 0) speak(once(remarks.number), AFTER_BELLS);
  };

  /** What is under this spot, if it is large enough to see. */
  const under = (spot: Spot): Body | undefined => {
    const places = placesOf(now.current).map(({ shown }) => toScreen(space, scale.current, shown));
    const [sun] = places;
    if (!sun) return;
    const near = now.current.bodies.flatMap((body, i) => {
      const place = places[i];
      if (!place || body.thrown || body.gone || (body.name === 'Moon' && view > 0)) return [];
      const hidden = i > 0 && !now.current.bodies[0]?.gone;
      const lost = hidden && nearSun(apart(place, sun), scale.current) < 0.3;
      const away = apart(place, spot) - (i === 0 ? drawnSize(body.radius, true, scale.current) : 0);
      return lost || away > REACH ? [] : [{ body, away: i === 0 ? Math.max(away, 0.02) : away }];
    });
    return near.sort((a, b) => a.away - b.away)[0]?.body;
  };

  /** He has guessed, and now he watches. */
  const letTimeGo = () => {
    chime(4, 0.16);
    setChosen(null);
    setPaused(false);
  };
  /** Make the chosen one heavier or lighter, or take it away. */
  const changeIt = (how: Change) => {
    if (!chosen) return;
    const before = now.current;
    const after = change(before, chosen.id, how);
    if (after === before) {
      notYet();
      speak([whatIf.limit], AFTER_BELLS);
      return;
    }
    if (before.changed.length === 0 && real.length === 0) {
      setReal(
        before.bodies.flatMap(({ id, name, path, thrown: new_ }) =>
          new_ ? [] : [{ id, name, path }],
        ),
      );
    }
    now.current = after;
    setBodies(after.bodies);
    setChanged(after.changed);
    const suns = (from: Sandbox) =>
      (from.system.gm[from.bodies.findIndex(({ id }) => id === chosen.id)] ?? 0) / gmOf('Sun');
    toExplain.current = {
      lines: [
        linesAfterChange(chosen.name, how, suns(after), after.bodies[0]?.gone === true),
        ...(how === 'heavier' && suns(after) > 0.5 ? once(oneThing) : []),
      ],
      wait: LOOK_FIRST,
    };
    // Within a doubling of the Sun, on either side, is as near as doubling can bring it.
    const reached = suns(before) < Math.SQRT1_2 && suns(after) >= Math.SQRT1_2;
    if (how === 'heavier' && chosen.name !== 'Sun' && reached) {
      fanfare();
      speak([whatIf.asHeavy], AFTER_BELLS);
      return;
    }
    // Each doubling sounds deeper than the last.
    const times = after.changed.find(({ name }) => name === chosen.name)?.times ?? 1;
    if (how === 'gone') notYet();
    else chime(Math.min(Math.max(6 - Math.round(Math.log2(times)), 0), 9), 0.2);
    const first = [...once(whatIf.magic), ...once(whatIf.guess)];
    // Once it is gone, there is nothing more to hear about it.
    if (first.length === 0 && how === 'gone') first.push(whatIf.goOn);
    if (first.length > 0) speak(first, AFTER_BELLS);
  };

  const touch = {
    /** A finger lands. */
    down: (id: number, spot: Spot) => {
      setNudged(false);
      if (press.current) return chime(0, 0.07);
      const { current } = hand;
      if (current) {
        const place = toScreen(space, scale.current, { ...current.at, z: 0 });
        const on = apart(place, spot) < REACH;
        press.current = { id, from: on ? 'world' : 'beyond' };
        if (!on) current.to = toPlane(space, scale.current, spot);
        chime(on ? 1 : 3, 0.12);
        return;
      }
      const body = under(spot);
      if (body && body.id !== chosen?.id) {
        chime(5, 0.14);
        if (buttons.change) {
          setChosen({ id: body.id, name: body.name });
          setExplained([]);
        }
        const line = aboutBody(body.name);
        const more = buttons.change ? once(whatIf.ask) : [];
        const size = body.name === 'Sun' || more.length > 0 ? [] : once(remarks.size);
        if (line) speak([line, ...more, ...size], AFTER_BELLS);
        return;
      }
      if (chosen) return letTimeGo();
      if (now.current.bodies.filter((one) => one.thrown).length >= MOST_THROWN) {
        notYet();
        speak([full], AFTER_BELLS);
        return;
      }
      press.current = { id, from: 'dark' };
      hand.current = { thing, at: toPlane(space, scale.current, spot), to: null };
      setHolding(true);
      chime(2, 0.16);
    },
    /** It moves, and pulls the arrow with it. */
    move: (id: number, spot: Spot) => {
      const { current } = hand;
      if (!current || press.current?.id !== id) return;
      const place = toScreen(space, scale.current, { ...current.at, z: 0 });
      const pulled = press.current.from === 'beyond' || apart(place, spot) > PULLED;
      current.to = pulled ? toPlane(space, scale.current, spot) : null;
    },
    /** It lifts. A touch on a world that waits lets it go, and one beside it throws it there. */
    up: (id: number) => {
      const { current } = hand;
      if (!current || press.current?.id !== id) return;
      const { from } = press.current;
      press.current = null;
      if (current.to) release(speedOf(current, scale.current));
      else if (from === 'world') release({ x: 0, y: 0 });
    },
    /** The device took the touch away. */
    cancel: () => {
      press.current = null;
      if (hand.current) hand.current.to = null;
    },
    /** From a keyboard: let one go, send the next around, and the one after that away. */
    key: () => {
      if (chosen) return letTimeGo();
      if (thrown >= MOST_THROWN) return speak([full]);
      const { at, speed } = sampleThrow(now.current.next - first.next);
      hand.current = { thing, at: { x: at.x / AU, y: at.y / AU }, to: null };
      release({ x: speed.x / 1e5, y: speed.y / 1e5 });
    },
  };

  /** The ship comes and goes, or the picture was lost, and the finger on it with it. */
  const arrive = (now: boolean) => {
    if (!now) touch.cancel();
    setThere(now);
  };

  const usual = explained.length > 0 ? explained : linesForSun(found, visits > 1);
  const lines = chosen ? [whatIf.ask, whatIf.goOn] : usual;
  const quiet = open && there && !saying && !nudged;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each throw starts the wait again.
  useEffect(() => {
    if (!quiet) return;
    const timer = setTimeout(() => {
      setNudged(true);
      speak([offer, ...(chosen ? [whatIf.goOn] : holding ? [letGo] : askNext(found))]);
    }, NUDGE_AFTER);
    return () => clearTimeout(timer);
  }, [quiet, found, holding, thrown, chosen, changed]);

  return {
    open,
    there,
    setThere: arrive,
    view,
    paused: paused || chosen !== null,
    thing,
    /** The three ways to change the chosen one come in place of what there is to throw. */
    buttons: chosen ? { ...buttons, things: [] } : buttons,
    chosen,
    changed,
    real,
    changeIt,
    found,
    falls,
    flash,
    ghosts,
    bodies,
    now,
    scale,
    hand,
    holding,
    thrown,
    /** How many throws they have seen to their end, on any day. */
    seen,
    touch,
    tick,
    lines,
    visit: () => {
      begin();
      setOpen(true);
      setView(0);
      setVisits(visits + 1);
      chime(5);
      speak(linesForSun(found, visits > 0), AFTER_BELLS);
    },
    leave: () => {
      chime(2);
      setOpen(false);
      setView(0);
      setPaused(false);
      setChosen(null);
      drop();
    },
    repeat: () => speak(thrown > 0 && !chosen ? askNext(found) : lines),
    choose: (one: Thing) => {
      chime({ world: 5, giant: 2, star: 7 }[one], 0.16);
      setThing(one);
      if (hand.current) hand.current.thing = one;
    },
    look: (by: 1 | -1) => {
      const next = Math.min(Math.max(view + by, 0), views.length - 1);
      if (next === view) return notYet();
      chime(by > 0 ? 1 : 4, 0.16);
      setView(next);
      if (next === views.length - 1) speak(once(remarks.outer), AFTER_BELLS);
    },
    pause: () => {
      if (chosen) return letTimeGo();
      chime(paused ? 4 : 1, 0.16);
      setPaused(!paused);
    },
    putBack: () => {
      chime(3);
      begin();
      speak([putBack, ...askNext(found)], AFTER_BELLS);
    },
  };
}
export type SandboxPlay = ReturnType<typeof useSandbox>;
