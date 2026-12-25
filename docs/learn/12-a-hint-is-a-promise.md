# 12. A hint is a promise

When a boy is stuck, Nova shows him a rock. He trusts her. For a day, she was wrong about half the time.

## What went wrong

He makes 10, and holds a 5. On the screen are 7, 3, 9 and another 5. The old hint asked "which rocks make 10?", found 7 and 3 first, and pointed at the 7.
But he already holds 5, and 5 + 7 is 12. She had led him into a slip.

The rule was right for an empty hand. Nobody had asked about a full one. **State** is everything the game must remember, and here a part of it, the rocks in his hand,
was left out of the question.

## How we found out

Not by looking. We let the computer play 1,000 waves at each of 12 levels: touch one rock at random, then ask for a hint, and see whether that rock can still lead to the number.
It could not in 48 % of them. That number says two things at once: the problem is real, and we will know when it is gone.

Then the test came first. It follows every hint to the end and counts the slips. It failed, we mended the rule, and now it counts 0.

## The same idea elsewhere

A test that plays the game is stronger than one that checks a single case, because it goes where we did not think of going. The same kind of robot plays every level to the end, and
another touches rocks blindly, to show that guessing does not climb.

## Where it is

| What | Where |
|---|---|
| the hint | `hintFor` in `src/game/blaster.ts` |
| the robot that follows it | "never cause a slip" in `src/game/blaster.test.ts` |
| when it is shown | `useBlaster.ts`, after two quiet spells |

## Try it

In `hintFor`, replace `finish(held)?.[0]` with `finish([])?.[0]`, so that Nova forgets again what he holds. Run `pnpm check:unit -t hints`.
Now she leads him into slips, or round in circles, and the test fails. Then put it back.
