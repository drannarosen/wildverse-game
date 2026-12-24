# Lesson 0: how a game draws

A film is fixed pictures played in order. A game makes each picture just before you see it, about 60 times a
second, so each one has roughly 16.7 ms. If the work takes longer, the motion stutters.

**State and drawing are separate.** The *state* is the truth: here, how awake the star is, from 0 to 5. The *scene*
only draws whatever the state says. You know this split already: the state is the simulation, and the scene is the
plotting script. It means the rules can be tested without a screen.

**Shaders** are small programs that run once for every pixel, in parallel, on the graphics chip. The star is a plain
sphere. Everything you see on it is a function of position and time, evaluated at each pixel: noise, bent by more
noise, then coloured by "heat" and darkened toward the edge.

**Juice** is the game maker's word for how much the world answers you. One tap here gives a squash, a glow and a
note. The rule underneath it is one line; most of the work is the answer.

## Where it lives

| Idea | File |
|---|---|
| the rule | `src/game/mission.ts` and `src/game/forge.ts` |
| the star's surface and corona | `src/scene/Star.tsx` |
| the notes | `src/audio/chime.ts` |
| what connects them | `src/app/App.tsx` |

## Try it

Run `pnpm dev`, open `src/scene/Star.tsx`, and find `float cells`. A few lines above it, change `vPoint * 13.0` to
`vPoint * 5.0` and save. The star changes while you watch: giant cells, like those expected on a red supergiant.
Then try `30.0`. Which looks more like a star to you?
