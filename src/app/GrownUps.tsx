import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { chime } from '../audio/chime';
import { type PilotId, pilots } from '../game/mission';
import { reportOn } from '../game/report';
import { makeCopy, type Row, readCopy } from '../learning/copy';
import { addRows, everyRow, keepSave } from '../save/attempts';
import { GROWN_UPS, pilotLook, type Spot } from '../scene/layout';
import { spotStyle } from './Controls';

/** Long enough that a boy who touches everything does not come in. */
const HOLD = 3000;

/** The way in for grown-ups: the only thing in the game that has to be held. */
export function GrownUpsButton({ spot, onOpen }: { spot: Spot; onOpen: () => void }) {
  const [holding, setHolding] = useState(false);
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(onOpen, HOLD);
    return () => clearTimeout(timer);
  }, [holding, onOpen]);
  const letGo = () => setHolding(false);
  return (
    <button
      type="button"
      className="grown-ups"
      data-holding={holding}
      style={{ ...spotStyle(spot, GROWN_UPS), height: undefined }}
      onPointerDown={() => {
        chime(0, 0.07);
        setHolding(true);
      }}
      onPointerUp={letGo}
      onPointerLeave={letGo}
      onPointerCancel={letGo}
      // A keyboard or a screen reader cannot hold.
      onClick={({ detail }) => detail === 0 && onOpen()}
    >
      Grown-ups
      <small>hold for 3 seconds</small>
    </button>
  );
}

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const tries = (n: number) => count(n, 'try', 'tries');

/** On an iPad the file goes through its own sheet, to Files or by AirDrop. Elsewhere it is downloaded. */
const byFinger = window.matchMedia('(pointer: coarse)');

async function give(file: File): Promise<string> {
  if (byFinger.matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'The copy has been handed over.';
    } catch (problem) {
      if (problem instanceof DOMException && problem.name === 'AbortError') return '';
      throw problem;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // The browser reads it after this, so it must not go at once.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return `Look for ${file.name} in the downloads.`;
}

/** What one boy has done here. Closed at first, so that nobody reads the two side by side. */
function Boy({ pilot, rows }: { pilot: PilotId; rows: Row[] }) {
  const reports = useMemo(() => reportOn(pilot, rows), [pilot, rows]);
  const { name } = pilotLook[pilot];
  if (reports.length === 0) return <p>{name} has not finished a problem yet.</p>;
  // One thing to do, about what he found hard. If nothing was, about what he played last.
  const together = (reports.find(({ hard }) => hard) ?? reports[0])?.together;
  return (
    <details>
      <summary>{name}</summary>
      {reports.map(({ skill, place, about, easy, now, finding, last, hard }) => (
        <section key={skill}>
          <h3>
            {place}: {about}
          </h3>
          <ul>
            {easy && <li>He can {easy}.</li>}
            <li>
              {finding ? 'The game is still finding his level. Next: ' : 'He is learning to '}
              {now}.
            </li>
            <li>
              Right at the first try: {last.right} of his last {last.of}.
              {hard && ` This took him longer: ${hard}.`}
            </li>
          </ul>
        </section>
      ))}
      <h3>Away from the screen</h3>
      <p>{together}</p>
    </details>
  );
}

type Props = {
  woken: number;
  /** `changed` when tries have come in, and the game has to begin again to know them. */
  onClose: (changed: boolean) => void;
};

/** Where a grown-up sees how each boy is doing, and moves their progress. Nothing here can lose any. */
export function GrownUps({ woken, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[]>();
  const [said, setSaid] = useState('');
  const [changed, setChanged] = useState(false);

  const fail = (problem: unknown) => {
    console.warn('The save could not be read or written.', problem);
    setSaid('This device did not allow it. Nothing has changed.');
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as it opens.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    everyRow().then(setRows).catch(fail);
  }, []);

  const save = () => {
    if (!rows) return;
    const today = new Date().toLocaleDateString('sv-SE');
    const file = new File([makeCopy(rows)], `wildverse-${today}.json`, {
      type: 'application/json',
    });
    give(file).then(setSaid).catch(fail);
  };

  const bring = async ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
    const file = currentTarget.files?.[0];
    if (!file) return;
    try {
      const copy = readCopy(await file.text());
      // The same file can be chosen again.
      currentTarget.value = '';
      if (copy.is === 'something else') return setSaid('That file is not a copy from Wildverse.');
      if (copy.is === 'newer') {
        return setSaid('That copy is from a newer Wildverse. Update this one first.');
      }
      const added = await addRows(copy.tries);
      if (added > 0) {
        setChanged(true);
        void keepSave().catch(() => undefined);
      }
      setRows(await everyRow());
      const already = copy.tries.length - added;
      setSaid(
        [
          added > 0 ? `${tries(added)} came in.` : 'Nothing new came in.',
          already > 0 && `${tries(already)} ${already === 1 ? 'was' : 'were'} here already.`,
          copy.unread > 0 &&
            `${tries(copy.unread)} could not be read. Update this Wildverse, and bring the copy in again.`,
        ]
          .filter(Boolean)
          .join(' '),
      );
    } catch (problem) {
      fail(problem);
    }
  };

  const last = rows?.map(({ at }) => String(at)).sort()[rows.length - 1];
  return (
    <dialog
      ref={dialog}
      className="for-grown-ups"
      aria-labelledby="for-grown-ups"
      onClose={() => onClose(changed)}
    >
      <h1 id="for-grown-ups">For grown-ups</h1>
      <p>
        Their progress stays on this device and is sent nowhere.
        {rows && (
          <>
            {' '}
            Here now: <b>{tries(rows.length)}</b>
            {last && `, the last on ${day.format(new Date(last))}`}
            {!changed && woken > 0 && `, and ${count(woken, 'star', 'stars')} woken`}.
          </>
        )}
      </p>
      {rows && rows.length > 0 && (
        <>
          <h2>How they are doing</h2>
          {pilots.map((pilot) => (
            <Boy key={pilot} pilot={pilot} rows={rows} />
          ))}
          <p>
            <small>
              This is what each did in the game, not all that he knows. They are not the same age,
              and their games are not equally hard.
            </small>
          </p>
        </>
      )}
      <h2>When the lost pod calls</h2>
      <p>
        The game of rhymes and sounds is made for one of you beside him. Say both words with him,
        slowly, and ask what he hears. He can touch anything to hear its name as often as he likes.
      </p>
      <h2>To move it to another device</h2>
      <ol>
        <li>Here, save a copy. It is one small file.</li>
        <li>Send the file to the other device.</li>
        <li>There, open this page and bring the copy in. It joins what is there.</li>
      </ol>
      <div className="choices">
        <button type="button" disabled={!rows?.length} onClick={save}>
          Save a copy
        </button>
        <label>
          Bring a copy in
          <input type="file" accept=".json,application/json" onChange={bring} />
        </label>
      </div>
      <p className="said" role="status">
        {said}
      </p>
      <p>
        <small>
          The file holds the boys’ first names, their answers, and when they played. Keep it in the
          family.
        </small>
      </p>
      <button type="button" className="done" onClick={() => dialog.current?.close()}>
        Back to the game
      </button>
    </dialog>
  );
}
