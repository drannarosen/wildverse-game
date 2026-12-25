import {
  type CSSProperties,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { chime, fanfare, notYet } from '../audio/chime';
import { chooseMusic, hearLayers, loadMusic } from '../audio/music';
import { loadLines, nowSaying, speak, speakNext, watchVoice } from '../audio/voice';
import { bellKind } from '../content/bells';
import type { Line } from '../content/line';
import {
  countOf,
  earthLine,
  factFor,
  flyIn,
  harder,
  lineAbout,
  linesFor,
  linesSoon,
  moonLines,
  newInAtlas,
  offer,
  pinnedOn,
  placeLines,
  stationLines,
  togetherFact,
} from '../content/lines';
import { orion } from '../content/orion';
import { wordIn } from '../content/signalLines';
import { bellProgressFrom } from '../game/bells';
import type { Forge } from '../game/forge';
import { heightProgressFrom } from '../game/heights';
import { lapsProgressFrom } from '../game/laps';
import {
  allFused,
  type MissionEvent,
  missionStep,
  newMission,
  type PilotId,
  ROUNDS,
  toPin,
} from '../game/mission';
import { layersAway, layersOf } from '../game/music';
import { attemptAt, progressFrom } from '../game/progress';
import { soundProgressFrom } from '../game/sounds';
import type { Attempt } from '../learning/attempt';
import { pictureIsUp } from '../save/ahead';
import { keepSave, loadAttempts, saveAttempt, stamp } from '../save/attempts';
import { loadMusicChoice, saveMusicChoice } from '../save/settings';
import type { Rung } from '../scene/JupiterScene';
import { FAR_ORION, FAR_PLACE, FAR_STAR, layoutFor, MOON } from '../scene/layout';
import { COUNT_SECONDS } from '../scene/SmallOrion';
import { FIELD_OF_VIEW, OUTSIDE, World } from '../scene/World';
import { AtlasButton } from './AtlasButton';
import { BellControls } from './BellControls';
import { BlasterControls } from './BlasterControls';
import { ClimbControls } from './ClimbControls';
import { Back, Controls, Touch } from './Controls';
import { Crew } from './Crew';
import { GrownUps, GrownUpsButton } from './GrownUps';
import { bellGame, heightGame, lapGame, soundGame } from './games';
import { LapControls } from './LapControls';
import { Machine } from './Machine';
import { MusicSwitch } from './MusicSwitch';
import { Picture } from './Picture';
import { cast, Radio } from './Radio';
import { SignalControls } from './SignalControls';
import { SunControls } from './SunControls';
import { useBlaster } from './useBlaster';
import { useSandbox } from './useSandbox';
import { useVisit } from './useVisit';
import { VisitControls } from './VisitControls';

/** Turning an iPad on its side changes the layout. */
const watchShape = (listener: () => void) => {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
};
const layoutNow = () => layoutFor(window.innerWidth / window.innerHeight);

const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const watchCalm = (changed: () => void) => {
  calmQuery.addEventListener('change', changed);
  return () => calmQuery.removeEventListener('change', changed);
};

/** The least time each result stays before the game moves on, in milliseconds. */
const SHOW_FUSED = 2000;
/** The shared fusion plays out more slowly, and is worth looking at. */
const SHOW_SHARED = 6000;
/** Let the bells of a right or wrong answer be heard before Nova speaks, in seconds. */
const AFTER_BELLS = 0.4;
/** The baby in the egg stirs for this long before their badges come, in milliseconds. */
const BEFORE_BADGES = 3200;
/** A quiet spell this long means a child may be unsure what to touch. */
const NUDGE_AFTER = 8000;

/** Without storage, as in some private windows, the game still plays but forgets. */
const notSaved = (error: unknown) => console.warn('Progress is not being saved.', error);
const keep = (attempt: Attempt) => saveAttempt(attempt).then(keepSave).catch(notSaved);

/** What a pilot does in each place, for the names of its buttons. */
const doingAt = {
  jupiter: 'Play bells',
  trappist: 'Count laps',
  mars: 'Land the ship',
  signal: 'Answer the pod',
};

export function App() {
  const [mission, dispatch] = useReducer(missionStep, undefined, () => newMission(Date.now()));
  const [arrived, setArrived] = useState(false);
  /** Every trip starts and ends at Nova Station, over Earth. */
  const [docked, setDocked] = useState(true);
  /** Our Moon is drawn as large as it really looks. */
  const [moonTrue, setMoonTrue] = useState(false);
  /** A grown-up is reading, and the crew keeps quiet. */
  const [forGrownUps, setForGrownUps] = useState(false);
  /** The ship has come to the star. */
  const [starThere, setStarThere] = useState(false);
  /** Their badges have come, and wait to be pinned on. */
  const [awardsOut, setAwardsOut] = useState(false);
  const [bounces, setBounces] = useState(0);
  const [nudge, setNudge] = useState(false);
  const [music, setMusic] = useState(loadMusicChoice);
  const calm = useSyncExternalStore(watchCalm, () => calmQuery.matches);
  const layout = useSyncExternalStore(watchShape, layoutNow);
  const fused = allFused(mission);
  const together = mission.stage === 'together';
  const saying = useSyncExternalStore(watchVoice, nowSaying);
  const jupiter = useVisit(bellGame, saying, keep);
  const trappist = useVisit(lapGame, saying, keep);
  const mars = useVisit(heightGame, saying, keep);
  const signal = useVisit(soundGame, saying, keep);
  const sandbox = useSandbox(layout, saying, calm);
  const blaster = useBlaster(saying, keep, music);
  const visits = { jupiter, trappist, mars, signal };
  const place = Object.values(visits).find(({ visit }) => visit.stage !== 'away');
  const elsewhere = place !== undefined || sandbox.open || blaster.open;
  const atStar = !docked && !elsewhere;
  const away = sandbox.open
    ? 'sun'
    : blaster.open
      ? 'blaster'
      : (['jupiter', 'trappist', 'mars', 'signal'] as const).find(
          (name) => visits[name].visit.stage !== 'away',
        );
  /** Not on the way back from another place either. */
  const atStation =
    docked &&
    !elsewhere &&
    !starThere &&
    !sandbox.there &&
    Object.values(visits).every(({ there }) => !there);
  const home = atStar && starThere;
  const lines = sandbox.open
    ? sandbox.lines
    : blaster.open
      ? blaster.lines
      : (place?.lines ?? (docked ? stationLines : linesFor(mission)));
  /** The ship is at the star and nobody is in it. */
  const outside = home && !arrived && (mission.stage === 'sky' || mission.stage === 'awake');
  // With the sound off, the last line stands: it says what to do.
  // Not while the bells are ringing, because that would tell how it is going to end.
  const shown = saying ?? (place?.flight ? undefined : lines.at(-1));
  const factsHeard = useRef(new Set<string>());
  const tellingFact = useRef(false);
  const called = useRef(false);
  /** When their stars were last counted at the station, and how many stars it knew of. */
  const counted = useRef(Number.NEGATIVE_INFINITY);
  const remembered = useRef(0);
  /** The bell he touched last, only to hear it. */
  const rung = useRef<Rung>({ place: -1, at: 0 });
  /** When each pilot last tried or met a new problem, and whether this one needed a hint. */
  const clock = useRef({ hayes: 0, grant: 0, hinted: false });

  // The song first, because it begins with the first touch. A line that is needed jumps ahead.
  useEffect(loadMusic, []);
  const { ladders, woken } = mission;
  useEffect(() => loadLines(linesSoon({ ladders, woken })), [ladders, woken]);
  useEffect(() => loadLines(away ? placeLines[away] : []), [away]);
  useEffect(() => {
    // The arcade machine makes its own music.
    hearLayers(blaster.open ? [] : atStar ? layersOf(mission) : layersAway);
  }, [mission, atStar, blaster.open]);
  useEffect(() => chooseMusic(music), [music]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the save is read once, at the start.
  useEffect(() => {
    loadAttempts()
      .then((saved) => {
        if (saved.length === 0) return;
        const progress = progressFrom(saved);
        remembered.current = progress.woken;
        dispatch({ type: 'resume', ...progress });
        jupiter.resume(bellProgressFrom(saved));
        trappist.resume(lapsProgressFrom(saved));
        mars.resume(heightProgressFrom(saved));
        signal.resume(soundProgressFrom(saved));
        blaster.resume(saved);
      })
      .catch(notSaved);
  }, []);

  // Nova gives each new problem once the ship has arrived, and a word when the star wakes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round is a new problem.
  useEffect(() => {
    // At the station the save may load, and nobody should hear about the star yet.
    if (docked) return;
    const now = performance.now();
    clock.current = { hayes: now, grant: now, hinted: false };
    // The first call waits for a touch, and problems wait for the ship to arrive.
    const ready = mission.stage === 'sky' ? mission.flown.length > 0 : arrived;
    if (ready || mission.stage === 'awake') speakNext(lines);
  }, [mission.stage, mission.round, arrived]);

  // After a quiet spell Darcy offers to help, so Nova says it once more.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the quiet spell sets this off.
  useEffect(() => {
    if (nudge && (mission.stage === 'forge' || together) && !fused) {
      clock.current.hinted = true;
      speakNext([offer, ...lines]);
    }
    if (nudge && (outside || atStation) && !mission.atlasOpen) speakNext(lines.slice(-1));
  }, [nudge]);

  const earned = toPin(mission).length > 0;
  useEffect(() => {
    if (!earned) return;
    const timer = setTimeout(() => setAwardsOut(true), BEFORE_BADGES);
    return () => {
      clearTimeout(timer);
      setAwardsOut(false);
    };
  }, [earned]);

  useEffect(() => {
    if (!fused) return;
    // A new nucleus stays until the professor has finished talking about it.
    let stopWatching: (() => void) | undefined;
    const timer = setTimeout(
      () => {
        const goOn = () => {
          // "Something harder" is said as the harder problem appears.
          const listening =
            tellingFact.current && ![undefined, harder.id].includes(nowSaying()?.id);
          if (!listening) dispatch({ type: 'next' });
        };
        stopWatching = watchVoice(goOn);
        goOn();
      },
      together ? SHOW_SHARED : SHOW_FUSED,
    );
    return () => {
      clearTimeout(timer);
      stopWatching?.();
    };
  }, [fused, together]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: any change starts the wait again.
  useEffect(() => {
    setNudge(false);
    if (forGrownUps) return;
    const timer = setTimeout(() => setNudge(true), NUDGE_AFTER);
    return () => clearTimeout(timer);
  }, [mission, arrived, atStation, home, forGrownUps]);

  /** What the professor adds: the shared fusion's fact, or a nucleus's the first time it is made. */
  const factAfter = (forge: Forge, shared: boolean) => {
    const fact = shared ? togetherFact : together ? undefined : factFor(forge);
    const tell = fact && (shared || !factsHeard.current.has(fact.id));
    if (tell) factsHeard.current.add(fact.id);
    tellingFact.current = Boolean(tell);
    return tell ? [fact] : [];
  };

  const save = (pilot: PilotId) => {
    const now = performance.now();
    const { hinted, [pilot]: since } = clock.current;
    const attempt = attemptAt(mission, pilot, { ...stamp(), hinted, ms: Math.round(now - since) });
    if (!attempt) return;
    clock.current[pilot] = now;
    keep(attempt);
  };

  /** Every touch is answered at once, here, because browsers only allow sound from a touch. */
  const send = (event: MissionEvent) => {
    const after = missionStep(mission, event);
    switch (event.type) {
      case 'choose':
        fanfare();
        called.current = true;
        speak(flyIn[event.pilot], AFTER_BELLS);
        break;
      case 'touchEgg':
        chime(1);
        speak(linesFor(after), AFTER_BELLS);
        break;
      case 'pin': {
        fanfare();
        const words = [
          pinnedOn[event.pilot],
          ...(toPin(after).length === 0 ? linesFor(after) : []),
        ];
        // If his brother has only just touched his own, Nova finishes with him first.
        const busy = Object.values(pinnedOn).some(({ id }) => id === nowSaying()?.id);
        busy ? speakNext(words) : speak(words, AFTER_BELLS);
        break;
      }
      case 'leave':
        chime(2);
        speak(linesFor(after).slice(-1), AFTER_BELLS);
        break;
      case 'openAtlas':
      case 'closeAtlas': {
        called.current = true;
        chime(event.type === 'openAtlas' ? 5 : 2);
        const next = linesFor(after);
        // Coming back, only what to do now is worth saying again.
        speak(event.type === 'openAtlas' ? next : next.slice(-1), AFTER_BELLS);
        break;
      }
      case 'add':
      case 'takeBack':
      case 'fuse': {
        const forge = after.forges[event.pilot];
        if (!forge) break;
        const loaded = forge.loaded.length;
        if (event.type === 'add') {
          // A forge with no room left answers too, with a softer sound.
          if (forge === mission.forges[event.pilot]) notYet();
          else chime(loaded - 1);
        } else if (event.type === 'takeBack') chime(Math.max(loaded - 1, 0), 0.1);
        else {
          save(event.pilot);
          forge.outcome === 'fused' ? fanfare() : notYet();
          const facts = factAfter(forge, together && allFused(after));
          const climbed =
            after.ladders[event.pilot].level > mission.ladders[event.pilot].level &&
            mission.round < ROUNDS - 1;
          speak([lineAbout(forge), ...facts, ...(climbed ? [harder] : [])], AFTER_BELLS);
        }
      }
    }
    dispatch(event);
  };

  const toStation = () => {
    // With a new star aboard the station speaks first, once they are there.
    if (mission.woken === remembered.current) speak(stationLines.slice(-1), AFTER_BELLS);
  };

  /** A bell and a flare for each star they have woken, and then Nova says how many. */
  const countStars = (after: Line[] = []) => {
    const stars = Math.min(mission.woken, orion.length);
    counted.current = performance.now();
    for (let i = 0; i < stars; i++) chime(i, 0.18, i * COUNT_SECONDS);
    speak([countOf(mission.woken), ...after], stars * COUNT_SECONDS + 0.2);
  };

  const homeAgain = () => {
    if (mission.woken === remembered.current) return;
    remembered.current = mission.woken;
    countStars(stationLines.slice(-1));
  };

  /** The first touch of the sky brings Nova's call, since no sound is allowed before it. */
  const callOnce = () => {
    if (called.current) return;
    called.current = true;
    speak(lines, AFTER_BELLS);
  };

  const openForGrownUps = useCallback(() => {
    speak([]);
    setForGrownUps(true);
  }, []);

  return (
    <main
      data-stage={mission.stage}
      data-at={atStation ? 'station' : home ? 'star' : 'elsewhere'}
      data-round={(blaster.open ? blaster.game : place?.visit)?.round ?? mission.round}
      data-jupiter={jupiter.visit.stage}
      data-trappist={trappist.visit.stage}
      data-mars={mars.visit.stage}
      data-signal={signal.visit.stage}
      data-sun={sandbox.open ? 'open' : 'away'}
      data-blaster={blaster.game.stage}
      data-thrown={sandbox.thrown}
      data-changed={sandbox.changed.map(({ name, times }) => `${name} ${times}`).join(', ')}
      style={
        {
          '--unit': `min(100vh / ${layout.height}, 100vw / ${layout.width})`,
          '--caption': layout.caption.alone,
          '--caption-badges': layout.caption.badges,
        } as CSSProperties
      }
    >
      <Picture
        camera={{ position: [0, 0, OUTSIDE], fov: FIELD_OF_VIEW, near: 0.02 }}
        dpr={[1, 2]}
        // Nobody sees the station behind the arcade machine, so it need not be drawn.
        frameloop={blaster.open ? 'never' : 'always'}
        onLost={() => {
          setArrived(false);
          setStarThere(false);
          for (const { setThere } of Object.values(visits)) setThere(false);
          sandbox.setThere(false);
        }}
        onRefused={(line) => speakNext([line])}
      >
        <World
          mission={mission}
          bounces={bounces}
          calm={calm}
          arrived={arrived}
          nudge={nudge}
          inviting={nudge && atStation}
          jupiter={jupiter}
          trappist={trappist}
          mars={mars}
          signal={signal}
          named={wordIn(saying)}
          sandbox={sandbox}
          docked={docked}
          moonTrue={moonTrue}
          awardsOut={awardsOut}
          atStar={home}
          onStarThere={(there) => {
            setStarThere(there);
            if (!there) homeAgain();
          }}
          onEarth={pictureIsUp}
          onThere={(name, there) => ({ ...visits, sun: sandbox })[name].setThere(there)}
          onArrive={setArrived}
          onStar={() => {
            chime(bounces % 6);
            setBounces(bounces + 1);
            callOnce();
          }}
          rung={rung}
          counted={counted}
          onEmpty={(below) => {
            chime(7, 0.07);
            if (atStation && below && called.current) speak([earthLine], AFTER_BELLS);
            callOnce();
            // An impatient touch moves on from a finished nucleus, but never skips the shared one.
            if (atStar && fused && !together) dispatch({ type: 'next' });
          }}
        />
      </Picture>
      {home && <Controls {...{ layout, mission, arrived, awardsOut, send }} />}
      {outside && !mission.atlasOpen && (
        <Back
          spot={layout.leave}
          label="Back to Nova Station"
          onPress={() => {
            chime(2);
            setDocked(true);
            toStation();
          }}
        />
      )}
      {atStation && (
        <>
          {mission.woken > 0 && (
            <Touch
              spot={layout.orion}
              size={FAR_ORION}
              label="Count your stars"
              onPress={() => {
                called.current = true;
                countStars();
              }}
            />
          )}
          <Touch
            spot={layout.moon}
            size={MOON}
            label={moonTrue ? 'Make the Moon large' : 'See the real size of the Moon'}
            onPress={() => {
              called.current = true;
              chime(moonTrue ? 3 : 6);
              setMoonTrue(!moonTrue);
              speak([moonTrue ? moonLines.wide : moonLines.true], AFTER_BELLS);
            }}
          />
          <Touch
            spot={layout.star}
            size={FAR_STAR}
            label="Fly to the star"
            onPress={() => {
              called.current = true;
              chime(5);
              setDocked(false);
              speak(linesFor(mission), AFTER_BELLS);
            }}
          />
          <Touch
            spot={layout.jupiter}
            size={FAR_PLACE}
            label="Fly to Jupiter"
            onPress={() => {
              called.current = true;
              jupiter.send({ type: 'visit' });
            }}
          />
          <Touch
            spot={layout.trappist}
            size={FAR_PLACE}
            label="Fly to TRAPPIST-1"
            onPress={() => {
              called.current = true;
              trappist.send({ type: 'visit' });
            }}
          />
          <Touch
            spot={layout.mars}
            size={FAR_PLACE}
            label="Fly to Mars"
            onPress={() => {
              called.current = true;
              mars.send({ type: 'visit' });
            }}
          />
          <Touch
            spot={layout.signal}
            size={FAR_PLACE}
            label="Fly to the lost pod"
            onPress={() => {
              called.current = true;
              signal.send({ type: 'visit' });
            }}
          />
          <Touch
            spot={layout.sun}
            size={FAR_PLACE}
            label="Fly to our Sun"
            onPress={() => {
              called.current = true;
              sandbox.visit();
            }}
          />
          <Crew
            layout={layout}
            saying={saying}
            onTouch={(line) => {
              called.current = true;
              speak([line], AFTER_BELLS);
            }}
          />
          <Machine
            layout={layout}
            onPress={() => {
              called.current = true;
              blaster.send({ type: 'visit' });
            }}
          />
          <GrownUpsButton spot={layout.grownUps} onOpen={openForGrownUps} />
        </>
      )}
      {place && (
        <VisitControls
          // The key starts each puzzle with fresh buttons.
          key={[place.visit.pilot, place.visit.stage, place.visit.round].join()}
          layout={layout}
          visit={place.visit}
          there={place.there}
          doing={away && away in doingAt ? doingAt[away as keyof typeof doingAt] : ''}
          onLeave={() => {
            place.send({ type: 'leave' });
            toStation();
          }}
          onChoose={(pilot) => place.send({ type: 'choose', pilot })}
        >
          {jupiter.visit.puzzle && (
            <BellControls
              layout={layout}
              ring={jupiter.visit.puzzle}
              send={jupiter.send}
              onHear={(bell, place) => {
                chime(bellKind(bell).note);
                rung.current = { place, at: performance.now() };
              }}
            />
          )}
          {trappist.visit.puzzle && (
            <LapControls layout={layout} laps={trappist.visit.puzzle} send={trappist.send} />
          )}
          {mars.visit.puzzle && (
            <ClimbControls layout={layout} climb={mars.visit.puzzle} send={mars.send} />
          )}
          {signal.visit.puzzle && (
            <SignalControls layout={layout} call={signal.visit.puzzle} send={signal.send} />
          )}
        </VisitControls>
      )}
      {blaster.open && (
        <BlasterControls
          layout={layout}
          blaster={blaster}
          calm={calm}
          novaSpeaks={saying?.who === 'nova'}
          onLeave={() => {
            blaster.send({ type: 'leave' });
            toStation();
          }}
        />
      )}
      <SunControls
        layout={layout}
        sandbox={sandbox}
        onLeave={() => {
          sandbox.leave();
          toStation();
        }}
      />
      {mission.woken > 0 && outside && (
        <AtlasButton
          spot={mission.atlasOpen ? layout.back : layout.atlas}
          woken={mission.woken}
          open={mission.atlasOpen}
          wanted={mission.eggTouched && !earned && newInAtlas(mission) && !mission.atlasOpen}
          onPress={() => send({ type: mission.atlasOpen ? 'closeAtlas' : 'openAtlas' })}
        />
      )}
      <Radio
        spot={layout.radio}
        saying={saying}
        face={atStation ? null : (shown?.who ?? 'nova')}
        onPress={() => {
          called.current = true;
          if (sandbox.open) sandbox.repeat();
          else if (blaster.open) blaster.repeat();
          else if (place) place.repeat();
          else speak(lines);
        }}
      />
      <MusicSwitch
        spot={layout.music}
        choice={music}
        onChoose={(choice) => {
          // One soft bell, lower for softer, so this touch is answered like every other.
          chime({ full: 4, soft: 2, off: 0 }[choice], 0.13);
          setMusic(choice);
          saveMusicChoice(choice);
        }}
      />
      {forGrownUps && (
        <GrownUps
          woken={mission.woken}
          onClose={(changed) => {
            setForGrownUps(false);
            // Everything is worked out from the save as the game begins.
            if (changed) window.location.reload();
          }}
        />
      )}
      <p className="caption" aria-live="polite">
        {shown && (
          <>
            <b style={{ color: cast[shown.who].color }}>{cast[shown.who].name}</b>
            {/* A name must not break in two at the end of a row. */}
            <span>{shown.text.replaceAll('-1', '\u20111')}</span>
          </>
        )}
      </p>
    </main>
  );
}
