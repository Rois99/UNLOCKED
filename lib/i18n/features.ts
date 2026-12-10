/**
 * Text for the features built from the pilot spec after the redesign:
 * places, privacy, invite links, periods and pauses, my week, goals, proof
 * videos. Merged into the main dictionaries; `he` must have exactly the keys of `en`.
 */

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const featuresEn = {
  today2: {
    place:      'Training at',
    change:     'Change',
    short:      'Short version',
    move:       'Move to another day',
  },
  attempt2: {
    gap:        (day: string) => `One attempt per exercise every two weeks, so you keep training instead of resting for records. Next possible day: ${day}.`,
  },
};

export const featuresHe: typeof featuresEn = {
  today2: {
    place:      'מתאמן ב',
    change:     'שינוי',
    short:      'גרסה קצרה',
    move:       'הזזה ליום אחר',
  },
  attempt2: {
    gap:        (day: string) => `ניסיון אחד לתרגיל כל שבועיים, כדי להמשיך להתאמן ולא רק לנוח לקראת שיא. היום הקרוב האפשרי: ${day}.`,
  },
};

export { plural };
