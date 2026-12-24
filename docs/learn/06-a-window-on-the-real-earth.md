# Lesson 6: a window on the real Earth

**The idea.** The view from Nova Station is not a picture. It is worked out, dot by dot, from where the Sun, the Moon and Earth
are at this second. If you open the game at sunset, sunset is on the screen, somewhere.

**Knowing where things are.** JPL publishes the paths of the planets as thousands of short polynomials. The game carries the few it needs:
the Sun, the Moon and the wobble of Earth's axis, for 20 years, in 180 KB. Reading a position means adding up about ten terms.
The hard part is not the sum. It is saying *whose* view, *whose* clock, and how long the light took to arrive.

**Following the light backwards.** A camera collects light that arrives. We ask it the other way round: for each dot on the screen,
where did this light come from? The program walks along that line in 48 steps. At each one it adds the sunlight that the air
turns towards us, and takes away what the air removes. The blue edge of Earth, the red clouds at sunset and the
purple dusk are not painted. They come out of one rule: air scatters blue light more than red.

**A budget for time.** A new picture is due every 16.7 thousandths of a second. This one needs 13 on a strong laptop, and far more
on an iPad. The usual cure is to do less. Ours is to ask how fast the answer changes: from the station,
the nearest ground moves by about one dot in 3 seconds. So there is time. Each frame works out one strip of 60, and the screen shows the last
picture that was finished. The Moon and the stars are cheap, so they are drawn every time.

**When the data is wrong.** A dark straight line crossed the Himalaya in the first live view. Nature rarely draws straight lines, so
we suspected the camera. The satellite sees Earth in strips, and two of them met there. The lines come back every 25.38 degrees,
which is how far Earth turns in one orbit of the satellite, 101.5 minutes. That is how we knew.

## Where it lives

| Idea | File |
|---|---|
| where the Sun and Moon are, and which way Earth is turned | `src/physics/realSky.ts` |
| how much light the air lets through | `src/physics/air.ts` |
| where the station goes for the best view | `src/scene/station.ts` |
| following the light | `src/scene/earthShader.ts` |
| strips, and mixing the pictures | `src/scene/Earth.tsx` |

## Try it

Give Earth more air. Run `pnpm dev`, open `src/scene/earthShader.ts`, and change

`vec3 air = BLUE * exp(-height / 8.0);`

to

`vec3 air = BLUE * exp(-height / 16.0);`

The 8 is how many km you climb before the air is $e$ times thinner. Before you look: will the blue edge get thicker, brighter, or both?
And what happens to the red at sunset? Put it back afterwards. No test will remind you, because this one is about looks.
