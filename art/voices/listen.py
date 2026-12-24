"""Make one web page for listening to finished recordings and marking the ones to record again.

    python3 art/voices/listen.py private/voices/check/listen.html
    python3 art/voices/listen.py private/voices/check/again.html word-cake mars-far

With ids after the file, only those are on the page. The names come first and are hidden until they
have been heard, because a reader hears the word that is printed. Needs Node for `src/content/words.ts`.
"""

import base64
import hashlib
import json
import random
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
WHO = {
    "nova": "Commander Nova",
    "sophie": "Captain Sophie",
    "darcy": "Lieutenant Darcy",
    "professor": "Professor Anna",
}
WHAT_IF = """change magic guess go-on limit as-heavy gone heavier lighter planet-gone same-path pulls-back
one-thing drifts""".split()
BADGES = ["badges", "pin-hayes", "pin-grant", "badge-darcy", "no-badge"]
PLACES = [
    ("The lost pod", lambda i: i.startswith("signal-")),
    ("Mars", lambda i: i.startswith("mars-")),
    ("What If, at our Sun", lambda i: i.removeprefix("sun-") in WHAT_IF and i.startswith("sun-")),
    ("The badges", lambda i: i in BADGES),
    ("The pets at the station", lambda i: i.split("-")[-1] in WHO and i.split("-")[0] in ("hello", "chase", "asleep", "tail")),
    ("The hardest stars", lambda i: i == "short-52" or i.endswith("-exactly-4") or i.startswith("make-") and "-4-from-" in i and "alike" in i),
]
FAMILIES = """
import { partOf, words } from './src/content/words.ts';
const by = (part) => Object.values(Object.groupBy(words, (word) => partOf(word, part) ?? word)).filter((row) => row.length > 1);
console.log(JSON.stringify({ rhyme: by('rhyme'), first: by('first'), last: by('last') }));
"""

PAGE = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wildverse: listen and mark</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 860px; padding: 32px 20px 120px; background: #04030a; color: #f3ece4;
    font: 18px/1.5 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; }
  h1 { margin: 0; font-size: 34px; }
  h2 { margin: 44px 0 0; font-size: 26px; color: #ffb45e; }
  h3 { margin: 22px 0 6px; font-size: 18px; }
  p { color: #cbbfb3; max-width: 62ch; margin: 8px 0 14px; }
  button, input, textarea { font: inherit; color: inherit; background: #17111f; border: 2px solid #5b4a3c; border-radius: 14px; }
  button { min-height: 48px; padding: 6px 16px; cursor: pointer; }
  button:hover { border-color: #ffb45e; }
  :focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  .on { background: #ffb45e; border-color: #ffb45e; color: #1a0d02; }
  .line { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin: 8px 0; }
  .line .play { text-align: left; scroll-margin: 20px 0 100px; }
  .line small { display: block; color: #cbbfb3; }
  .line .on small { color: #1a0d02; }
  .heard .play:not(.on) { border-color: #4d8a63; }
  .again[aria-pressed=true] { background: #c8402f; border-color: #c8402f; color: #fff; }
  .line input { grid-column: 1 / -1; padding: 8px 14px; min-height: 48px; }
  .names { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 0 16px; align-items: start; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
  .marked { text-decoration: underline wavy #ff6b57; text-underline-offset: 5px; }
  textarea { width: 100%; min-height: 150px; padding: 12px 14px; }
  .bar { position: fixed; inset: auto 0 0; display: flex; gap: 14px; justify-content: center; align-items: center;
    padding: 10px 20px calc(10px + env(safe-area-inset-bottom)); background: #0d0915; border-top: 1px solid #2b2433; }
  [hidden] { display: none !important; }
</style>
<h1>Listen and mark</h1>
<p>Touch a line to hear it, and again to stop. What you have heard gets a green edge. If something is wrong, touch
“Again”, and say what if you like. Leave the good ones alone. “Play them all” goes on from where you stopped. Your marks stay in this browser.</p>
<main></main>
<h2>Your notes</h2>
<p>Copy these into our chat, and I will record the marked ones again.</p>
<textarea readonly aria-label="Your notes"></textarea>
<div class="bar"><span id="count" role="status"></span><button type="button" id="copy">Copy my notes</button></div>
<script id="data" type="application/json">@DATA@</script>
<script>
  const { lines, names, families, places } = JSON.parse(document.getElementById('data').textContent);
  const KEY = 'wildverse-listen';
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch {}
  // A recording made again is a new one: what was marked on the old one no longer counts.
  const marks = Object.fromEntries(Object.entries(lines).map(([id, line]) =>
    [id, kept[id]?.made === line.made ? kept[id] : { made: line.made, heard: false, again: false, why: '' }]));

  const make = (tag, props = {}, ...inside) => {
    const it = Object.assign(document.createElement(tag), props);
    it.append(...inside);
    return it;
  };
  const views = [];
  const notes = document.querySelector('textarea');
  function show() {
    for (const view of views) view();
    const all = Object.entries(marks);
    const again = all.filter(([, mark]) => mark.again);
    const not = all.filter(([, mark]) => !mark.heard).map(([id]) => id);
    document.getElementById('count').textContent =
      `Heard ${all.length - not.length} of ${all.length}, ${again.length} to record again`;
    notes.value = [
      `Heard ${all.length - not.length} of ${all.length}.`,
      again.length ? 'Record again:' : 'Nothing to record again.',
      ...again.map(([id, { why }]) => `- ${id}: "${lines[id].text}"${why ? ` (${why})` : ''}`),
      ...(not.length ? [`Not heard yet: ${not.join(', ')}`] : []),
    ].join('\\n');
    try { localStorage.setItem(KEY, JSON.stringify({ ...kept, ...marks })); } catch {}
  }

  const player = new Audio();
  let now = null;
  let queue = [];
  let wait = 0;
  function stop() {
    clearTimeout(wait);
    player.pause();
    now?.button.classList.remove('on');
    now = null;
  }
  function start(item) {
    stop();
    now = item;
    item.button.classList.add('on');
    item.button.scrollIntoView({ block: 'nearest' });
    player.src = `data:audio/mp4;base64,${lines[item.id].clip}`;
    player.play().catch((error) => { if (error.name !== 'AbortError') { queue = []; stop(); notes.value = `This one did not play: ${item.id} (${error.message})`; } });
  }
  player.addEventListener('ended', () => {
    marks[now.id].heard = true;
    stop();
    show();
    const next = queue.shift();
    if (next) wait = setTimeout(() => start(next), 450);
  });
  const touch = (item) => {
    const same = now === item;
    queue = [];
    stop();
    if (!same) start(item);
  };
  // What has not been heard yet comes first, so that a pause does not mean beginning again.
  const inTurn = (label, items, all = false) => make('button', { type: 'button', textContent: label, onclick: () => {
    stop();
    const left = items.filter(({ id }) => all || !marks[id].heard);
    queue = left.length ? left : [...items];
    start(queue.shift());
  } });

  function line(id, number) {
    const mark = marks[id];
    const words = make('span');
    const button = make('button', { type: 'button', className: 'play' }, words);
    if (!number) button.append(make('small', { textContent: lines[id].who }));
    const again = make('button', { type: 'button', className: 'again', textContent: 'Again' });
    const why = make('input', { type: 'text', placeholder: 'What is wrong? (if you like)', value: mark.why });
    const item = { id, button };
    button.onclick = () => touch(item);
    again.onclick = () => { mark.again = !mark.again; show(); };
    why.oninput = () => { mark.why = why.value; show(); };
    const box = make('div', { className: 'line' }, button, again, why);
    views.push(() => {
      box.classList.toggle('heard', mark.heard);
      words.textContent = number ? `${number}. ${mark.heard ? lines[id].text : '?'}` : lines[id].text;
      again.setAttribute('aria-pressed', mark.again);
      again.setAttribute('aria-label', `Record again: ${number && !mark.heard ? `number ${number}` : lines[id].text}`);
      why.hidden = !mark.again;
      why.setAttribute('aria-label', `What is wrong with ${number && !mark.heard ? `number ${number}` : lines[id].text}`);
    });
    return { box, item };
  }
  function chip(id) {
    const button = make('button', { type: 'button', textContent: lines[id].text });
    const item = { id, button };
    button.onclick = () => touch(item);
    views.push(() => button.classList.toggle('marked', marks[id].again));
    return item;
  }

  const main = document.querySelector('main');
  if (names.length) {
    const all = names.map((id, i) => line(id, i + 1));
    main.append(
      make('h2', { textContent: `The names (${names.length})` }),
      make('p', { textContent: 'These matter most. Say what you hear, and then the word appears. Was it that word, with a clear first and last sound?' }),
      inTurn('Play them all', all.map(({ item }) => item)),
      make('div', { className: 'names' }, ...all.map(({ box }) => box)),
    );
  }
  if (families.length) {
    const box = make('details', {}, make('summary', { textContent: 'The same names side by side (after you have heard them all)' }));
    for (const { title, ask, rows } of families) {
      box.append(make('h3', { textContent: title }), make('p', { textContent: ask }));
      for (const row of rows) {
        const items = row.map(chip);
        box.append(make('div', { className: 'row' }, inTurn('▶ Row', items, true), ...items.map(({ button }) => button)));
      }
    }
    main.append(box);
  }
  for (const { title, ids } of places) {
    const all = ids.map((id) => line(id));
    main.append(make('h2', { textContent: `${title} (${ids.length})` }), inTurn('Play them all', all.map(({ item }) => item)),
      ...all.map(({ box }) => box));
  }
  document.getElementById('copy').onclick = async ({ target }) => {
    try { await navigator.clipboard.writeText(notes.value); } catch { notes.focus(); notes.select(); document.execCommand('copy'); }
    target.textContent = 'Copied';
    setTimeout(() => { target.textContent = 'Copy my notes'; }, 1500);
  };
  show();
</script></html>
"""


def main(out, *only):
    lines = {}
    for who, name in WHO.items():
        for line, text in json.loads((HERE / f"{who}-lines.json").read_text()).items():
            wanted = line in only if only else line.startswith("word-") or any(fits(line) for _, fits in PLACES)
            if wanted:
                clip = base64.b64encode((ROOT / f"public/audio/{who}/{line}.m4a").read_bytes()).decode()
                said = text.rstrip(".") if line.startswith("word-") else text
                lines[line] = {"who": name, "text": said, "clip": clip, "made": hashlib.sha256(clip.encode()).hexdigest()[:12]}
    if missing := set(only) - set(lines):
        sys.exit(f"No such lines: {', '.join(sorted(missing))}")
    names = [line for line in lines if line.startswith("word-")]
    rest = [line for line in lines if line not in names]
    # In the order of the alphabet, or of their rhymes, one name would give away the next.
    random.Random(7).shuffle(names)
    by = json.loads(subprocess.run(["node", "--input-type=module", "-e", FAMILIES], cwd=ROOT, check=True,
                                   capture_output=True, text=True).stdout)
    asks = [
        ("rhyme", "Rhymes", "Do these end alike to your ear, from the vowel on?"),
        ("first", "The same first sound", "Do these start with the same sound?"),
        ("last", "The same last sound", "Can you hear the last sound of each one, and is it the same?"),
    ]
    # Side by side, the names are only useful when all of them are here.
    families = [] if only else [
        {"title": title, "ask": ask, "rows": [[f"word-{word}" for word in row] for row in by[part]]}
        for part, title, ask in asks
    ]
    places = [{"title": title, "ids": [i for i in rest if fits(i)]} for title, fits in PLACES]
    others = [i for i in rest if not any(fits(i) for _, fits in PLACES)]
    places = [p for p in [*places, {"title": "Other lines", "ids": others}] if p["ids"]]
    data = json.dumps({"lines": lines, "names": names, "families": families, "places": places}).replace("<", "\\u003c")
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(PAGE.replace("@DATA@", data))
    print(out, f"{Path(out).stat().st_size / 1e6:.1f} MB", len(lines), "recordings:",
          len(names), "names,", ", ".join(f"{len(p['ids'])} {p['title']}" for p in places))


if __name__ == "__main__":
    main(*sys.argv[1:])
