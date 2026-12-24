import { type Bulge, system } from '../physics/gravity';
import data from './solarSystem.json' with { type: 'json' };

/**
 * The real solar system at the start of 2027, and where it is one, five and ten years later.
 * Places and speeds are NASA JPL's, from its DE441 ephemeris, in km and km/s from the balance
 * point of the whole solar system: https://ssd.jpl.nasa.gov/horizons/
 * G times mass, in km³/s², is from DE440: https://ssd.jpl.nasa.gov/astro_par.html
 * Mars and everything beyond it stand for the planet together with its moons.
 */
export const solarSystem = data;

export const DAY = 24 * 60 * 60;
/** The Sun's distance from Earth, in cm: https://ssd.jpl.nasa.gov/astro_par.html */
export const AU = 1.495978707e13;

/**
 * The radius of a ball as large as each, in km. The planets and Pluto are from
 * https://ssd.jpl.nasa.gov/planets/phys_par.html , the Moon from
 * https://ssd.jpl.nasa.gov/sats/phys_par/ , and the Sun from
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html
 */
const radii: Record<string, number> = {
  Sun: 695_700,
  Mercury: 2439.4,
  Venus: 6051.8,
  Earth: 6371.0084,
  Moon: 1737.4,
  Mars: 3389.5,
  Jupiter: 69_911,
  Saturn: 58_232,
  Uranus: 25_362,
  Neptune: 24_622,
  Pluto: 1188.3,
};
/** In cm. */
export const radiusOf = (name: string) => (radii[name] ?? Number.NaN) * 1e5;
/** G times mass, in cm³/s². */
export const gmOf = (name: string) =>
  (data.bodies.find((body) => body.name === name)?.gm ?? Number.NaN) * 1e15;
export const bodyNames = data.bodies.map(({ name }) => name);

/** Seconds from the start of the data to this moment. NASA's clock runs 69 seconds ahead of ours. */
export const sinceStart = (at: number) => (at - Date.parse(`${data.start}Z`)) / 1000 + 69;

const cm = (km: number[]) => km.map((x) => x * 1e5) as [number, number, number];

/** A direction in the sky, in degrees, turned to where the plane of Earth's orbit is level. */
function pole(rightAscension: number, declination: number): Bulge['pole'] {
  const radians = Math.PI / 180;
  // How far Earth leans, for the year 2000: https://ssd.jpl.nasa.gov/astro_par.html
  const lean = (84381.448 / 3600) * radians;
  const [ra, dec] = [rightAscension * radians, declination * radians];
  const [x, y, z] = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  return [x, Math.cos(lean) * y + Math.sin(lean) * z, Math.cos(lean) * z - Math.sin(lean) * y];
}

/**
 * J2, and the radius in cm that goes with it, from tables 9 and 10 of JPL's report on DE430:
 * https://ipnpr.jpl.nasa.gov/progress_report/42-196/196C.pdf . That report gives the Sun's axis a
 * right ascension of 268.13 degrees, with two digits swapped: the Sun would lean by only 2.8
 * degrees. With 286.13 it leans by 7.25, as it does. The other planets' bulges move only their
 * own moons, which are not here.
 */
const bulges: Record<string, { j2: number; radius: number; pole: Bulge['pole'] }> = {
  Sun: { j2: 2.110608853272684e-7, radius: 6.96e10, pole: pole(286.13, 63.87) },
  Earth: { j2: 0.00108262545, radius: 6.3781363e8, pole: pole(0, 90) },
};

/** Ready to move, in centimetres and seconds. */
export const realStart = () =>
  system(
    data.bodies.map(({ name, gm, position, velocity }) => {
      const { j2, radius, pole: axis } = bulges[name] ?? {};
      return {
        gm: gm * 1e15,
        position: cm(position),
        velocity: cm(velocity),
        bulge:
          j2 && radius && axis ? { strength: j2 * gm * 1e15 * radius ** 2, pole: axis } : undefined,
      };
    }),
  );
