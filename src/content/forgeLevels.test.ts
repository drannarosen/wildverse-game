import { expect, test } from 'vitest';
import { carefulMove } from '../game/careful';
import { forgeStep, MOST_LOADED, newForge, sum } from '../game/forge';
import { type ForgeSkill, forgeSkills, levelsOf } from './forgeLevels';
import { nuclei, nucleusOf, reactions } from './reactions';

const every = (Object.keys(forgeSkills) as ForgeSkill[]).flatMap((skill) =>
  levelsOf(skill).flatMap((level, number) =>
    level.goals.map((goal) => ({ skill, number, ...level, ...goal })),
  ),
);

test.each(every)('$skill level $number: $goal from $start can be made', (problem) => {
  let forge = newForge(problem);
  expect(sum(problem.goal)).toBeGreaterThan(sum(problem.start));
  for (let i = 0; i <= MOST_LOADED && forge.outcome !== 'fused'; i++) {
    forge = forgeStep(forge, carefulMove(forge));
  }
  expect(forge).toMatchObject({ outcome: 'fused', misses: 0 });
});

test('counting past ten starts from a ten, and a part already there is never the whole', () => {
  for (const { goal, start } of every.filter((p) => p.skill === 'counting')) {
    expect(start.every((piece) => piece === 1)).toBe(true);
    if (sum(goal) > 10) expect(start).toHaveLength(10);
  }
});

test('equal groups have one answer, and an exact number of pieces is never the only try', () => {
  for (const { goal, start, slots, pieces } of every) {
    if (!slots) continue;
    const gap = sum(goal) - sum(start);
    const answers = pieces.filter((piece) => piece * slots.count === gap);
    if (slots.same) expect(answers).toHaveLength(1);
    // Fewest and most that fit, so the count must be thought about and not just reached.
    else expect(gap).toBeGreaterThan(Math.min(...pieces) * slots.count);
    // Nova says "one place is still empty", so the right number never leaves two empty.
    if (!slots.same) expect(gap).toBeGreaterThan(Math.max(...pieces) * (slots.count - 2));
  }
});

test('every nucleus in the nuclei levels is a real one', () => {
  for (const { goal, start, pieces } of every.filter((p) => p.skill === 'nuclei')) {
    for (const n of [...goal, ...start, ...pieces]) expect(nucleusOf(n), `${n}`).toBeDefined();
  }
});

test('every two-sided goal is a reaction with a source', () => {
  const real = reactions.map((r) => r.from.map((id) => nuclei[id].particles).join('+'));
  for (const { goal } of every.filter((p) => p.skill === 'nuclei' && p.goal.length > 1)) {
    expect(real).toContain(goal.join('+'));
  }
});
