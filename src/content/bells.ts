/**
 * Three bells. Each differs in size, colour, bands and note, so nobody has to hear, or to see
 * colour, to tell them apart. As with real bells, the bigger it is, the lower it rings.
 */
export const bellKinds = [
  { name: 'small', size: 0.082, bands: 1, color: '#ffc65c', note: 7 },
  { name: 'big', size: 0.128, bands: 3, color: '#8fb2ee', note: 0 },
  { name: 'middle', size: 0.104, bands: 2, color: '#ff8468', note: 3 },
];
export type BellKind = (typeof bellKinds)[number];
export const bellKind = (bell: number) => bellKinds[bell] as BellKind;
