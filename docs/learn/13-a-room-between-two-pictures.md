# 13. A room between two pictures

Nova Station looks like one place. It is five layers, drawn by three different programs, and one trick that makes them move together.

## The layers

From back to front:

1. **The sky,** drawn live: Earth, the Moon and the stars, where they are now.
2. **The room,** one finished picture with a hole where the window is.
3. **The crew,** drawn as shapes, so that they can blink and talk.
4. **The table,** which is the room's picture a second time, cut to an ellipse. That is how the crew can sit behind it.
5. **The globes, the badges and the words.**

The room took about five minutes to compute. For each point we followed light backwards, from the eye into the room, bouncing from wall to wall, 720 times, and took the average.
That is a Monte Carlo integral, so its noise falls as one over the square root of the number of tries: four times the work for half the grain. A game has 0.016 seconds
for a picture, so the room is computed once, and only the sky is live.

## The trick

When a ship leaves, the room grows and slides out of sight, as if we flew through the window. But the sky is another picture, drawn by another program. If the two did not agree in
every frame, the sky would slip behind the glass.

So one number rules both: `out`, from 0 at the station to 1 outside. The 3D scene works it out, moves its own sky by it, and hands it to the page, which moves the room by it.
**One number, one owner.** The others only draw it.

The size grows as $2.5^{out}$ and not evenly. The eye compares sizes by their ratio, so equal steps must multiply, as magnitudes do.

## How we know it holds

A test takes 100 steps of the way out, on six shapes of screen, and asks each time whether the sky still reaches past the edge of the glass. The first time it did not: on an
old iPad's shape a sliver was missing, a quarter of a percent of the screen, near the end of the way out. Nobody would have seen that by looking once.

## Where it is

| What | Where |
|---|---|
| the number, the sky's frame and the room's place | `src/scene/leaving.ts` |
| the layers | `src/app/Station.tsx` |
| the room itself | `art/deck/deck.mjs` |
| Nova's pick | `src/game/nextFlight.ts` |

## Try it

In `src/scene/leaving.ts`, change `NEARER` from 2.5 to 1.2 and fly to Jupiter. The room fades before the window has left the screen, and `pnpm check:unit -t window` fails. Then put it back.
