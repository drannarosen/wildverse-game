# Lesson 5: a universe in a loop

The simulator has no animation in it. Nobody drew an ellipse and told Earth to follow it. Each time the screen is
drawn, the game adds up the pull between every pair of bodies, moves them all a little, and draws where they are.
The ellipses come out by themselves, and so does everything a boy does to them.

**A game loop with a real clock.** Drawing happens about 60 times a second, but nature does not care when we look.
So the picture asks for "a third of a day, please", and the physics takes as many steps as it needs to be right.
When something passes close to the Sun they are short, and otherwise long. If a tablet cannot keep up, time runs slower. The
answer never gets worse.

**What is a choice, and what is not.** The masses and the law of gravity are not ours to choose. How large to draw
a planet, how fast time runs and what the camera follows are. Keeping those two lists apart is most of the design, and the
screen says which is which: "Real gravity. Sizes not to scale."

**A sandbox still needs a goal.** With nothing to find, a child throws ten things and leaves. With orders to
follow, it is homework. Here three small pictures wait to be lit, and nobody says how. That is the
whole tutorial.

**What if?** Once the rules are right, a new question costs almost nothing. Touch the Sun, halve it, and let time go on: no new
physics was written for that. The loop is the same, with one number changed. Try it twice, though. A planet at distance $r$ on an orbit of mean distance $a$
has, after the Sun is halved, the energy $\frac{GM}{2}\left(\frac{1}{r}-\frac{1}{a}\right)$ per gram. So it is lost if it happens to be nearer than usual, and stays if it is
farther. In January we lose Earth. In July we keep it.

## Where it lives

| Idea | File |
|---|---|
| gravity, and how long each step is | `src/physics/gravity.ts` |
| when two bodies touch | `src/physics/contact.ts` |
| throwing, and what counts as falling, circling or leaving | `src/game/sandbox.ts` |
| sizes, speeds of time and the slant of the view | `src/scene/space.ts` |
| what a finger does | `src/app/useSandbox.ts` |

## Try it

Break the inverse-square law. Run `pnpm dev`, open `src/physics/gravity.ts`, and change the first

`const cubed = squared * distance;`

to

`const cubed = squared * distance * (distance / 1.495978707e13) ** 0.1;`

Gravity now falls as $r^{-2.1}$, and is unchanged at Earth's distance from the Sun. Fly to the Sun and watch Mercury for
five laps. Before you look: which way will its ellipse turn, and by how much each lap?

For a nearly circular orbit in a force $\propto r^{-n}$, the closest point comes back after
$360^\circ/\sqrt{3-n}$. For $n = 2.1$ that is $379.5^\circ$, so the ellipse turns forward by about $19.5^\circ$ each lap. Put the line back
afterwards; `pnpm check:unit` fails until you do.
