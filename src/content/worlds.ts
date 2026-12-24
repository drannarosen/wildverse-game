/**
 * The real worlds of Orbit Rhythm.
 *
 * Jupiter's three inner large moons keep time with each other: for each lap of Ganymede, Europa
 * makes two and Io four. The three never line up on one side, so the game never says they do.
 * Laps: https://en.wikipedia.org/wiki/Io_(moon), .../Europa_(moon), .../Ganymede_(moon)
 * Never all in line: https://en.wikipedia.org/wiki/Orbital_resonance
 */
export const jupiterMoons = [
  { name: 'Io', days: 1.769 },
  { name: 'Europa', days: 3.551181 },
  { name: 'Ganymede', days: 7.15455296 },
];

/**
 * Four of the seven planets of the star TRAPPIST-1. Their laps are close to 2, 3, 4 and 6 beats
 * of about three days. Two simplifications, which the professor says: the real beats differ by
 * up to 3%, and in the game the planets start together.
 *
 * `radius` is in Earths. `note` is a step of the scale in chime.ts, and the pitches stand to each
 * other as the real planets do: a planet that goes round twice as often sounds an octave higher.
 * Nobody knows what these planets look like, so the colours are ours.
 * Laps and sizes: https://en.wikipedia.org/wiki/TRAPPIST-1
 */
export const trappist = [
  { name: 'e', days: 6.101013, radius: 0.92, beats: 2, note: 8, color: '#62c7f0' },
  { name: 'f', days: 9.20754, radius: 1.045, beats: 3, note: 5, color: '#f2b35c' },
  { name: 'g', days: 12.352446, radius: 1.129, beats: 4, note: 3, color: '#f08fa6' },
  { name: 'h', days: 18.772866, radius: 0.775, beats: 6, note: 0, color: '#b7a8ff' },
];
export type World = (typeof trappist)[number];

/** The other three, nearest to the star. They have no part in the game, and are only looked at. */
export const trappistInner = [
  { name: 'b', days: 1.510826, radius: 1.116, color: '#a8775c' },
  { name: 'c', days: 2.421937, radius: 1.097, color: '#c9a27e' },
  { name: 'd', days: 4.049219, radius: 0.788, color: '#9fb3a0' },
];

/** The planet that takes this many beats. */
export const worldFor = (beats: number) => trappist.find((world) => world.beats === beats) as World;

/** One beat in days, as the average of the four. */
export const BEAT_DAYS =
  trappist.reduce((sum, { days, beats }) => sum + days / beats, 0) / trappist.length;

/** The size of an orbit beside the widest one, by Kepler's third law: size³ goes as time². */
export const orbitSize = (days: number) =>
  (days / Math.max(...trappist.map((world) => world.days))) ** (2 / 3);
