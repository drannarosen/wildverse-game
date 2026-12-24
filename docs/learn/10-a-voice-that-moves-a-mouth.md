# Lesson 10: a voice that moves a mouth

**The idea.** Nobody animated Nova's mouth. The game listens to its own loudspeaker and opens the mouth as far as the voice is loud. Every line
she will ever get is animated already.

**How loud is "now"?** A recording is a list of about 48,000 numbers a second. Take the last 1,024 of them, a fiftieth of a second, square them, take
the average and then the root. That is the root mean square, the same number you use for noise or for a velocity dispersion. It is near zero between
words and high on a vowel.

**Then make it slower.** Drawn as it is, the mouth would tremble. So in each frame it goes half of the way to where it should be. That is an
exponential filter: after four frames, a fifteenth of a second, only a sixteenth of the difference is left.

**Two ways to move things.** Tails, blinks and floating repeat for ever and depend on nothing, so they are a few lines of CSS. The mouth
depends on the sound, so code moves it. Choose the first way whenever you can: it is less to write, and the browser does it with little work.

**Small signs of life.** Each pet blinks at its own pace: 4.1, 5.3 and 6.7 seconds. If all three blinked together, they would look like one
machine. Darcy's tail never stops, and the other two wag faster when they talk.

**What it is not.** The mouth knows how loud, not which sound. "Moon" and "map" look the same. For teaching letters, a real mouth is needed.

## Where it lives

| Idea | File |
|---|---|
| how loud the voice is | `loudness` in `src/audio/voice.ts` |
| the filter | `src/app/Pet.tsx` |
| the drawings | `src/app/petArt.ts` |
| wagging, blinking, floating | `src/app/app.css` |

## Try it

In `src/app/Pet.tsx`, change `/ 2` to `/ 10` and touch Sophie. The mouth now lags behind the words like a badly dubbed film. Then try `/ 1`.
