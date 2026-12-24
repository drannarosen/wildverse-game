# Lesson 9: things made of distance

**The idea.** The spoon, the sock and the ice cream in the pod game were never modeled by hand, and they are not photographs. Each is a short
formula that answers one question: from this point in space, how far is it to the nearest surface?

**A ball is one line.** The distance to a ball is the distance to its middle, minus its radius. Take the smaller of two distances and
you have both shapes. Take the larger, and you have only where they overlap. Blend them softly, and a handle grows out of a spoon.

**Finding the surface.** A ray leaves the camera. The formula says that nothing is nearer than, say, 3 cm, so the ray can safely go 3 cm. Then it asks
again. It takes smaller and smaller steps until it touches.

**Light, backwards.** From there the ray bounces on, as light would, until it reaches the lamp. Each pixel does this 800 times with small random
changes, and the average is the picture. This is a Monte Carlo calculation of radiative transfer, the kind you know from dusty clouds, with one
dish of ice cream in place of the cloud. The noise falls as one over the square root of the number of rays.

**Baked, like the mountain.** This takes a second or more for each picture, too slow for a game that draws 60 a second. So it is done once, on the Mac,
and the iPad shows the result.

**The learning is in the wrong answers.** Beside "sun" and "bun" there may be a sock. It starts like "sun", so only a boy who listens to the end
will pass it by. A good wrong answer tells you what he was listening to.

## Where it lives

| Idea | File |
|---|---|
| the shapes and what they are made of | `art/things/things.mjs` |
| following the light | `art/things/shader.mjs` |
| the words and their sounds | `src/content/words.ts` |
| which words meet in a puzzle | `src/content/soundLevels.ts` |

## Try it

Give Hayes more puzzles. In `src/content/soundLevels.ts`, `VARIETY = 3` says how often each pair that fits is asked, among other wrong answers each time. Make it 6 and
run `pnpm check:unit`: all is well. Then make it 0 and see which tests notice.
