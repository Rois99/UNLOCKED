/** Text for Today's workout card: slide to start before, the closed-day card after. `he` must have exactly the keys of `en`. */

export const todayCardEn = {
  todayCard: {
    slide:       'Start workout',
    slideResume: 'Resume workout',
    slideAria:   'Slide to open the workout',
    opened:      'Unlocked! Let’s go',
    demo:        (name: string) => `Demo: ${name}`,
    doneKick:    'Day closed',
    doneTitle:   'Today’s workout is done',
    chipWeek:    (n: number, m: number) => `${n} of ${m} this week`,
    chipRecord:  (name: string) => `New best: ${name}`,
    chipSets:    (n: number) => (n === 1 ? '1 set' : `${n} sets`),
    extra:       'Got more in you? Extra workout',
  },
};

export const todayCardHe: typeof todayCardEn = {
  todayCard: {
    slide:       'מתחילים אימון',
    slideResume: 'ממשיכים באימון',
    slideAria:   'החלק כדי לפתוח את האימון',
    opened:      'נפתח! נכנסים לאימון',
    demo:        (name) => `הדמיה: ${name}`,
    doneKick:    'סגרת את היום',
    doneTitle:   'האימון של היום הושלם',
    chipWeek:    (n, m) => `${n} מתוך ${m} השבוע`,
    chipRecord:  (name) => `שיא חדש ב${name}`,
    chipSets:    (n) => (n === 1 ? 'סט אחד' : `${n} סטים`),
    extra:       'יש כוח? אימון נוסף',
  },
};
