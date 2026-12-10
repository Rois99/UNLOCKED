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
  places: {
    title:      'Training places',
    body:       'Each place has its own equipment. Today’s workout follows the place you train at.',
    default:    'Default',
    makeDefault: 'Make default',
    remove:     'Delete',
    name:       'Name',
    add:        'Add a place',
    addTitle:   'New place',
    namePh:     'e.g. Home, the park, my parents’',
    max:        'Up to five places.',
    save:       'Save',
    noEquipment: 'No equipment',
  },
  privacy: {
    title:      'Privacy',
    body:       'You decide what others see. Everything personal starts as “only me”.',
    trainingOnly: 'Training only',
    trainingOnlyBody: 'Nobody sees anything about you, and nobody can invite you as a partner.',
    trophies:   'Trophies',
    measurements: 'Measurements (height, weight, age)',
    videos:     'Proof videos',
    live:       'Training now',
    liveBody:   'Your partner sees when you’re in the middle of a workout.',
    levels:     { everyone: 'Everyone', friends: 'Partner only', only_me: 'Only me' } as Record<string, string>,
    save:       'Save privacy',
    improveTitle: 'Help improve UNLOCKED',
    improveOn:  'You share anonymised training data (no name, email or city) to improve the plans. Thank you.',
    improveOff: 'Share anonymised training data (no name, email or city) to improve the plans. You can turn it off any time.',
    turnOn:     'Turn on',
    turnOff:    'Turn off',
  },
  frozen2: {
    releaseWarn: 'Recommended only after consulting a qualified professional: a doctor, physiotherapist or coach.',
    confirm:    'Release',
    since:      (date: string) => `since ${date}`,
  },
  proof: {
    why:        'Add the video of your attempt. It is kept privately with the trophy; only you can see it.',
    onlyYou:    'Only you can see it',
    remove:     'Delete video',
    upload: {
      pick:     'Add proof video',
      hint:     'MP4, MOV or WebM, up to 100 MB',
      uploading: 'Uploading…',
      done:     'Saved',
      errors: {
        type:   'Only MP4, MOV or WebM videos.',
        size:   'The video is over 100 MB. Trim it and try again.',
        skill:  'This trophy can’t take a video.',
        server: 'Couldn’t start the upload. Try again.',
        upload: 'The upload didn’t finish. Try again.',
      },
    },
  },
  improveAsk: {
    title:      'Help us make the plans better?',
    body:       'Share your training data without anything that identifies you (no name, email or city). It helps build better plans for everyone. You can turn it off in settings any time.',
    yes:        'Yes, share',
    no:         'Not now',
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
  places: {
    title:      'מקומות אימון',
    body:       'לכל מקום הציוד שלו. האימון של היום מותאם למקום שבו אתה מתאמן.',
    default:    'ברירת מחדל',
    makeDefault: 'קבע כברירת מחדל',
    remove:     'מחיקה',
    name:       'שם',
    add:        'הוספת מקום',
    addTitle:   'מקום חדש',
    namePh:     'למשל: בית, הפארק, אצל ההורים',
    max:        'עד חמישה מקומות.',
    save:       'שמירה',
    noEquipment: 'בלי ציוד',
  },
  privacy: {
    title:      'פרטיות',
    body:       'אתה מחליט מה אחרים רואים. כל מידע אישי מתחיל ב"רק אני".',
    trainingOnly: 'רק מתאמן',
    trainingOnlyBody: 'אף אחד לא רואה עליך כלום, ואי אפשר להזמין אותך כחבר אימון.',
    trophies:   'גביעים',
    measurements: 'מדידות (גובה, משקל, גיל)',
    videos:     'סרטוני הוכחה',
    live:       'מתאמן עכשיו',
    liveBody:   'חבר האימון רואה כשאתה באמצע אימון.',
    levels:     { everyone: 'כולם', friends: 'רק חבר האימון', only_me: 'רק אני' },
    save:       'שמירת פרטיות',
    improveTitle: 'עזרה בשיפור UNLOCKED',
    improveOn:  'אתה משתף נתוני אימון בלי פרטים מזהים (בלי שם, אימייל או עיר) לשיפור התוכניות. תודה.',
    improveOff: 'שיתוף נתוני אימון בלי פרטים מזהים (בלי שם, אימייל או עיר) לשיפור התוכניות. אפשר לכבות בכל רגע.',
    turnOn:     'הפעלה',
    turnOff:    'כיבוי',
  },
  frozen2: {
    releaseWarn: 'מומלץ לשחרר רק אחרי התייעצות עם גורם מוסמך: רופא, פיזיותרפיסט או מאמן.',
    confirm:    'שחרור',
    since:      (date: string) => `מ-${date}`,
  },
  proof: {
    why:        'הוסף את הסרטון של הניסיון. הוא נשמר באופן פרטי עם הגביע, ורק אתה יכול לראות אותו.',
    onlyYou:    'רק אתה רואה',
    remove:     'מחיקת הסרטון',
    upload: {
      pick:     'הוספת סרטון הוכחה',
      hint:     'MP4, MOV או WebM, עד 100MB',
      uploading: 'מעלה…',
      done:     'נשמר',
      errors: {
        type:   'רק סרטוני MP4, MOV או WebM.',
        size:   'הסרטון גדול מ-100MB. קצר אותו ונסה שוב.',
        skill:  'אי אפשר לצרף סרטון לגביע הזה.',
        server: 'לא הצלחנו להתחיל את ההעלאה. נסה שוב.',
        upload: 'ההעלאה לא הסתיימה. נסה שוב.',
      },
    },
  },
  improveAsk: {
    title:      'לעזור לנו לשפר את התוכניות?',
    body:       'שיתוף נתוני האימון שלך בלי שום פרט מזהה (בלי שם, אימייל או עיר). זה עוזר לבנות תוכניות טובות יותר לכולם. אפשר לכבות בהגדרות בכל רגע.',
    yes:        'כן, לשתף',
    no:         'לא עכשיו',
  },
  attempt2: {
    gap:        (day: string) => `ניסיון אחד לתרגיל כל שבועיים, כדי להמשיך להתאמן ולא רק לנוח לקראת שיא. היום הקרוב האפשרי: ${day}.`,
  },
};

export { plural };
