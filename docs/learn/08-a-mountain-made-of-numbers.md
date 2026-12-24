# Lesson 8: a mountain made of numbers

**The idea.** Nobody drew Olympus Mons for the game. A spacecraft timed how long a flash of laser light took to come back from the ground, again
and again, all round the planet. The result is a table of heights. A mountain is that table with a picture laid over it.

**A net of triangles.** The graphics chip draws only triangles. Each height in the table becomes a corner, and neighbors are joined into a net.
The picture is stretched over the net like a printed cloth.

**Light that is baked in.** Shadows make a mountain look solid, and they are slow to work out. The ground and its Sun never move, so
`art/mars/mars.py` works them out once, on the Mac, and paints them into the picture. The iPad only shows it. This is called baking.

**Stretching the truth, and saying so.** Olympus Mons is 21 km high and about 600 km wide. Our piece of ground is 760 km
across. As wide as an 11-inch iPad and true to scale, its mountain would be 6 mm tall. So the game makes it 12 times taller, and Professor Anna says so. A picture may bend a fact to
show it, if it tells you which one it bent.

**The picture is the problem.** The ruler, the flag and the ground share one scale. When a boy sets 5 and the flag is 6 higher, nothing has to
tell him that he is wrong. The mountain is in the way.

## Where it lives

| Idea | File |
|---|---|
| cutting out the ground, its color and its light | `art/mars/mars.py` |
| the net of triangles, and the cut in front | `src/scene/MarsLand.tsx` |
| the rules: where the ship is at each moment | `src/game/heights.ts` |
| which heights each level asks for | `src/content/marsLevels.ts` |

## Try it

Change how far Grant flies. In `src/content/marsLevels.ts`, find his second level, under "Over the ten". `between(by, 4, 9)` says that a flight there is 4 to 9
kilometers. Make it `between(by, 2, 4)` and play: small hops over the ten. Then ask for the impossible, `between(by, 24, 30)`, run `pnpm check:unit`, and see which tests notice.
