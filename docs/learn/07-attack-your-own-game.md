# Lesson 7: attack your own game

**The idea.** A test you write after building something tends to check that it does what you built. A *red team* asks the opposite
question: how can this go wrong, and who would notice? You play as someone who does not care how it was meant to be played.

**Four attackers.** One played like a small child: tap everything, wait too long, leave in the middle. One read the code, looking for
moments when two things happen at once. One checked every sentence of science against its source. One was a program that touched
the screen 534 times at random.

**What they found.** The worst fault was not a crash. Pressing "add" twelve times and "fuse" twice solved every counting problem
without looking at the number, because the game kindly threw out whatever was too many. It ran perfectly, all its tests passed, and it taught
nothing. Now the extra pieces stay, each with a gold ring, until he takes them out.

**Kindness can hide the lesson.** Help that finishes the work removes the reason to think. Help that shows *where* to look keeps it.
The ring says "this one is too many". It does not take it away.

**Every fault becomes a test first.** We wrote the test, watched it fail on the old game, and only then repaired. A test that
has never failed has not yet shown that it can. One of ours passed on the old game, because it looked in the wrong place, and had to be moved.

**Answer every touch.** Buttons used to act without looking pressed. A quick squeeze and a flash of light cost a few lines of code. Game makers
call this *juice*. For a child it is not decoration: it is how he knows that he was heard.

## Where it lives

| Idea | File |
|---|---|
| things that go wrong, on purpose | `tests/setbacks.spec.ts` |
| blind tapping never wins | `src/game/forge.test.ts` |
| one button for everything, with its squeeze | `src/app/Controls.tsx` |
| the light of a press | `.touch::after` in `src/app/app.css` |

## Try it

Make every button feel heavier. Run `pnpm dev`, open `src/app/Controls.tsx`, and in

`const PRESSED = [{ scale: 0.86 }, { scale: 1 }];`

change `0.86` to `0.7`. Touch a few buttons. Then try `1.15`. Which one would a small child press again just for fun?
