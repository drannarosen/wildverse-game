# Lesson 11: light that spills over

**The idea.** A screen cannot show anything brighter than white. A film of an explosion looks bright anyway, because the light spills over its edges. So
Nova Blaster is drawn twice: first with the true brightness, and then for the screen.

**More than white.** Most pictures keep each colour as a number from 0 to 1. This one keeps numbers like 2.3, as a CCD keeps counts far above the sky. The
fire is 2.3, a laser 3.4, and a rock in sunlight about 1.

**Bloom.** Everything above 1 is copied, made half as large, and blurred. That is done five times, each time smaller, and all of it is added back. You know this
shape: a narrow core with wide wings, like the point spread function of a telescope. We put in on purpose what observers try to take out.

**Back to the screen.** At the end a curve squeezes all brightness into 0 to 1. Dark tones hardly change, and bright ones are pressed together, as an asinh stretch
does for a galaxy.

**A rock is made of three sizes.** The large lumps and craters are real shape, 14,000 triangles. The pits are only painted slopes: the light is worked out as if
the ground were tilted there. The dust is colour. Turn a rock edge-on, and you see that its outline is smoother than its face.

**What it costs.** Nearly everything here is paid by the pixel. So if a device is too slow, the game draws fewer pixels, and not fewer rocks.

## Where it lives

| Idea | File |
|---|---|
| the order: draw, spill, squeeze | the constructor of `src/scene/blaster/picture.ts` |
| rocks, and their pits | `src/scene/blaster/rocks.ts` |
| fire, sparks and pieces | `src/scene/blaster/blast.ts` |
| fewer pixels when it is slow | `src/scene/blaster/sharpness.ts` |
| the rules, with no drawing at all | `src/game/blaster.ts` |

## Try it

In `src/scene/blaster/picture.ts`, find `new UnrealBloomPass(new Vector2(1, 1), 0.3, 0.45, 1)`. The 0.3 is how much light spills over. Make it 1.5 and fire once.
Then make it 0, and see how flat the same explosion looks.
