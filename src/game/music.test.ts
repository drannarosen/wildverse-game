import { expect, test } from 'vitest';
import { carefulMove } from './careful';
import { allFused, missionStep, newMission, type PilotId, pilots } from './mission';
import { layerNames, layersOf } from './music';

test.each([
  ['hayes', 'grant'],
  ['grant', 'hayes'],
] as const)('every success adds one layer to the song: %s flies first', (...order) => {
  let mission = newMission(3);
  const heard = [layersOf(mission)];
  const listen = () => {
    const now = layersOf(mission);
    if (now.length !== heard.at(-1)?.length) heard.push(now);
  };
  const solve = (pilot: PilotId) => {
    for (;;) {
      const forge = mission.forges[pilot];
      if (!forge || forge.outcome === 'fused') return;
      mission = missionStep(mission, { ...carefulMove(forge), pilot });
      listen();
    }
  };
  for (const pilot of order) {
    mission = missionStep(mission, { type: 'choose', pilot });
    while (mission.stage === 'forge') {
      solve(pilot);
      mission = missionStep(mission, { type: 'next' });
      listen();
    }
  }
  pilots.forEach(solve);
  expect(allFused(mission)).toBe(true);
  expect(heard).toEqual(layerNames.map((_, i) => layerNames.slice(0, i + 1)));
  mission = missionStep(mission, { type: 'next' });
  expect(layersOf(mission)).toEqual(layerNames);

  // A new star is asleep again.
  mission = missionStep(mission, { type: 'touchEgg' });
  for (const pilot of pilots) mission = missionStep(mission, { type: 'pin', pilot });
  mission = missionStep(mission, { type: 'choose', pilot: order[0] });
  expect(layersOf(mission)).toEqual(['deep']);
});
