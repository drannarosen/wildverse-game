export const crew = ['nova', 'sophie', 'darcy', 'professor'] as const;
export type Speaker = (typeof crew)[number];

/**
 * Everything the crew says. The words on the screen are the words they speak. Each line has a
 * recording, public/audio/<who>/<id>.m4a, made by art/voices/record.py.
 */
export type Line = { who: Speaker; id: string; text: string };

export const say = (id: string, text: string, who: Speaker = 'nova'): Line => ({ who, id, text });
