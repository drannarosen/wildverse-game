import { type MusicChoice, musicChoices } from '../game/music';

const KEY = 'wildverse-music';

/** How loud this device's grown-ups want the music. Full until someone changes it. */
export function loadMusicChoice(): MusicChoice {
  try {
    const kept = localStorage.getItem(KEY);
    return musicChoices.find((choice) => choice === kept) ?? 'full';
  } catch {
    return 'full'; // Some private windows allow no storage.
  }
}

export function saveMusicChoice(choice: MusicChoice): void {
  try {
    localStorage.setItem(KEY, choice);
  } catch (error) {
    console.warn('The music setting is not being saved.', error);
  }
}

const THROWS = 'wildverse-throws';

/** How many throws have been seen through at our Sun, which decides the buttons that are out. */
export function loadThrows(): number {
  try {
    const kept = Number(localStorage.getItem(THROWS));
    return Number.isSafeInteger(kept) && kept > 0 ? kept : 0;
  } catch {
    return 0;
  }
}

export function saveThrows(seen: number): void {
  try {
    localStorage.setItem(THROWS, String(seen));
  } catch (error) {
    console.warn('The buttons at our Sun are not being saved.', error);
  }
}
