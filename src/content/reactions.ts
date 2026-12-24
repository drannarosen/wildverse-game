import { z } from 'zod';

/**
 * Real nuclei and fusion reactions for Star Forge. `particles` is the mass number A (protons
 * plus neutrons), the number a child adds. `protons` is the charge number Z.
 */
export const nuclei = {
  'hydrogen-1': { name: 'hydrogen', particles: 1, protons: 1 },
  'helium-4': { name: 'helium', particles: 4, protons: 2 },
  'carbon-12': { name: 'carbon', particles: 12, protons: 6 },
  'oxygen-16': { name: 'oxygen', particles: 16, protons: 8 },
  'neon-20': { name: 'neon', particles: 20, protons: 10 },
  'magnesium-24': { name: 'magnesium', particles: 24, protons: 12 },
  'silicon-28': { name: 'silicon', particles: 28, protons: 14 },
  'sulfur-32': { name: 'sulfur', particles: 32, protons: 16 },
  'argon-36': { name: 'argon', particles: 36, protons: 18 },
  'calcium-40': { name: 'calcium', particles: 40, protons: 20 },
  'titanium-44': { name: 'titanium', particles: 44, protons: 22 },
  'chromium-48': { name: 'chromium', particles: 48, protons: 24 },
  'iron-52': { name: 'iron', particles: 52, protons: 26 },
  'nickel-56': { name: 'nickel', particles: 56, protons: 28 },
} as const;

export type NucleusId = keyof typeof nuclei;

/** The nucleus with this many particles, if Star Forge has one. */
export const nucleusOf = (particles: number) =>
  Object.values(nuclei).find((nucleus) => nucleus.particles === particles);

const nucleusId = z.enum(Object.keys(nuclei) as [NucleusId, ...NucleusId[]]);

const reactionSchema = z.object({
  id: z.string().min(1),
  from: z.array(nucleusId).min(2),
  to: z.array(nucleusId).min(1),
  source: z.url(),
});

export type Reaction = z.infer<typeof reactionSchema>;

/**
 * A massive star near its end adds helium after helium to silicon, up to nickel. It stops there
 * because light in so hot a star breaks nuclei apart as fast as they grow.
 */
const ALPHA_PROCESS = 'https://en.wikipedia.org/wiki/Alpha_process';
const laterRungs = [
  'silicon-28',
  'sulfur-32',
  'argon-36',
  'calcium-40',
  'titanium-44',
  'chromium-48',
  'iron-52',
  'nickel-56',
] as const;

const HELIUM_LADDER = 'https://en.wikipedia.org/wiki/Stellar_nucleosynthesis';

/** Only reactions checked against a source belong here. */
export const reactions: Reaction[] = z.array(reactionSchema).parse([
  {
    id: 'triple-alpha',
    from: ['helium-4', 'helium-4', 'helium-4'],
    to: ['carbon-12'],
    source: 'https://en.wikipedia.org/wiki/Triple-alpha_process',
  },
  { id: 'to-oxygen', from: ['carbon-12', 'helium-4'], to: ['oxygen-16'], source: HELIUM_LADDER },
  { id: 'to-neon', from: ['oxygen-16', 'helium-4'], to: ['neon-20'], source: HELIUM_LADDER },
  {
    id: 'to-magnesium',
    from: ['neon-20', 'helium-4'],
    to: ['magnesium-24'],
    source: HELIUM_LADDER,
  },
  {
    id: 'to-silicon',
    from: ['magnesium-24', 'helium-4'],
    to: ['silicon-28'],
    source: HELIUM_LADDER,
  },
  {
    id: 'carbon-burning',
    from: ['carbon-12', 'carbon-12'],
    to: ['neon-20', 'helium-4'],
    source: 'https://en.wikipedia.org/wiki/Carbon-burning_process',
  },
  {
    // One of several outcomes: about a third of oxygen pairs end this way.
    id: 'oxygen-burning',
    from: ['oxygen-16', 'oxygen-16'],
    to: ['silicon-28', 'helium-4'],
    source: 'https://en.wikipedia.org/wiki/Oxygen-burning_process',
  },
  ...laterRungs.slice(1).map((to, i) => ({
    id: `to-${nuclei[to].name}`,
    from: [laterRungs[i], 'helium-4'],
    to: [to],
    source: ALPHA_PROCESS,
  })),
]);
