import type { L } from '../muscles';
import { l, type Info } from './types';

type P = [L, L];
const breathPush = l('שאף בירידה, נשוף בדחיפה למעלה.', 'Breathe in on the way down, out as you push up.');
const sag: P = [l('אגן שוקע', 'Hips sagging'), l('כווץ ישבן ובטן. הגוף ישר כמו קרש.', 'Squeeze glutes and abs. The body stays straight like a board.')];
const flare: P = [l('מרפקים לצדדים ב־90°', 'Elbows flared to 90°'), l('מרפקים בזווית של כ־45° מהגוף. זה שומר על הכתף.', 'Elbows about 45° from the body. It protects the shoulder.')];
const shallow: P = [l('חצי חזרה', 'Half reps'), l('חזה עד אגרוף מהרצפה, ויישור מלא למעלה.', 'Chest to a fist above the floor, full lockout at the top.')];
const boardCue: P = [l('גוף קרש', 'Body like a board'), l('מהעקבים ועד הראש.', 'From heels to head.')];
const deepCue: P = [l('עד למטה', 'All the way'), l('חזה קרוב לרצפה בכל חזרה.', 'Chest near the floor every rep.')];
const pushCue: P = [l('דחוף את הרצפה', 'Push the floor away'), l('ויישר עד הסוף.', 'And lock out fully.')];
const muscles: Info['muscles'] = [['chest', 'primary'], ['triceps', 'secondary'], ['delts', 'secondary'], ['abs', 'stabilizer'], ['glutes', 'stabilizer']];

export const PUSH: Record<string, Info> = {
  pushup: {
    pattern: 'push',
    intro: l('התרגיל הקלאסי. חזה, יד אחורית וכתפיים, והגוף כולו עובד כדי להישאר ישר.', 'The classic. Chest, triceps and shoulders, with the whole body working to stay straight.'),
    muscles,
    steps: [
      l('ידיים מעט רחבות מהכתפיים, גוף ישר.', 'Hands slightly wider than the shoulders, body straight.'),
      l('רד לאט, מרפקים ב־45° מהגוף.', 'Lower slowly, elbows 45° from the body.'),
      l('חזה עד אגרוף מהרצפה.', 'Chest to a fist above the floor.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [sag, flare, shallow],
    cues: [boardCue, deepCue, pushCue],
    breath: breathPush,
  },
  knee_pushup: {
    pattern: 'push',
    intro: l('שכיבת סמיכה על הברכיים. אותה תנועה בדיוק, עם פחות משקל. הדרך לשכיבת סמיכה מלאה.', 'A push-up on the knees. The exact same movement with less weight. The road to a full push-up.'),
    muscles,
    steps: [
      l('ברכיים על הרצפה, ידיים מעט רחבות מהכתפיים.', 'Knees on the floor, hands slightly wider than the shoulders.'),
      l('גוף ישר מהברכיים ועד הראש.', 'Body straight from knees to head.'),
      l('רד עד שהחזה קרוב לרצפה.', 'Lower until the chest is near the floor.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [[l('אגן באוויר', 'Hips piked up'), l('האגן בקו אחד עם הברכיים והכתפיים.', 'Hips in one line with knees and shoulders.')], flare, shallow],
    cues: [[l('קו ישר', 'Straight line'), l('מהברכיים ועד הראש.', 'From knees to head.')], deepCue, pushCue],
    breath: breathPush,
  },
  incline_pushup: {
    pattern: 'push',
    intro: l('שכיבת סמיכה עם ידיים על ספסל. הגובה מוריד משקל, אז אפשר ללמוד את התנועה הנכונה.', 'A push-up with the hands on a bench. The height takes off weight so you can learn the right movement.'),
    muscles,
    steps: [
      l('ידיים על קצה הספסל, רגליים מאחור.', 'Hands on the bench edge, feet back.'),
      l('גוף ישר, ישבן מכווץ.', 'Body straight, glutes squeezed.'),
      l('רד עד שהחזה נוגע בקצה הספסל.', 'Lower until the chest touches the bench edge.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [sag, flare, shallow],
    cues: [boardCue, [l('חזה לספסל', 'Chest to bench'), l('בכל חזרה.', 'Every rep.')], pushCue],
    breath: breathPush,
  },
  wide_pushup: {
    pattern: 'push',
    intro: l('ידיים רחבות מהכתפיים. יותר חזה, פחות יד אחורית.', 'Hands wider than the shoulders. More chest, less triceps.'),
    muscles: [['chest', 'primary', l('עובד יותר מבשכיבה רגילה בגלל הידיים הרחבות.', 'Works more than in a regular push-up thanks to the wide hands.')], ['delts', 'secondary'], ['triceps', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('ידיים רחבות מהכתפיים, אצבעות קדימה.', 'Hands wider than the shoulders, fingers forward.'),
      l('גוף ישר.', 'Body straight.'),
      l('רד עד אגרוף מהרצפה, מרפקים בכ־60°.', 'Lower to a fist above the floor, elbows about 60°.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [[l('ידיים רחבות מדי', 'Hands too wide'), l('אם הכתף מרגישה לחץ, צמצם קצת.', 'If the shoulder feels pinched, bring them in.')], sag, shallow],
    cues: [boardCue, deepCue, pushCue],
    breath: breathPush,
  },
  diamond_pushup: {
    pattern: 'push',
    intro: l('ידיים צמודות מתחת לחזה, בצורת יהלום. הרבה יד אחורית, מכין למקבילים.', 'Hands together under the chest in a diamond. Lots of triceps, a prep for dips.'),
    muscles: [['triceps', 'primary', l('עובדת הכי קשה כאן, כי הידיים צמודות.', 'Works hardest here, because the hands are close.')], ['chest', 'secondary'], ['delts', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('אגודלים ואצבעות מורות נוגעים: יהלום.', 'Thumbs and index fingers touch: a diamond.'),
      l('הידיים מתחת לחזה, גוף ישר.', 'Hands under the chest, body straight.'),
      l('רד עד שהחזה קרוב לידיים.', 'Lower until the chest is near the hands.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [[l('מרפקים לצדדים', 'Elbows out'), l('מרפקים צמודים לגוף, נוסעים אחורה.', 'Elbows close to the body, travelling back.')], sag, shallow],
    cues: [[l('מרפקים צמודים', 'Elbows in'), l('לאורך כל החזרה.', 'Through the whole rep.')], boardCue, pushCue],
    breath: breathPush,
  },
  decline_pushup: {
    pattern: 'push',
    intro: l('רגליים על ספסל. יותר משקל על הידיים ויותר עבודה לכתפיים.', 'Feet on a bench. More weight on the hands and more work for the shoulders.'),
    muscles: [['chest', 'primary'], ['delts', 'secondary', l('עובדת יותר מבשכיבה רגילה, כי הגוף נוטה למטה.', 'Works more than in a regular push-up, because the body tilts down.')], ['triceps', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('רגליים על ספסל, ידיים על הרצפה.', 'Feet on a bench, hands on the floor.'),
      l('גוף ישר, בלי קשת בגב.', 'Body straight, no arch.'),
      l('רד עד אגרוף מהרצפה.', 'Lower to a fist above the floor.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [sag, flare, shallow],
    cues: [boardCue, deepCue, pushCue],
    breath: breathPush,
  },
  archer_pushup: {
    pattern: 'push',
    intro: l('ידיים רחבות, ירידה לכיוון יד אחת והשנייה ישרה. הצעד לשכיבת סמיכה ביד אחת.', 'Wide hands, lower toward one hand while the other stays straight. The step toward a one-arm push-up.'),
    muscles: [['chest', 'primary', l('הצד שיורד נושא את רוב המשקל.', 'The working side carries most of the weight.')], ['triceps', 'primary'], ['delts', 'secondary'], ['obliques', 'stabilizer'], ['abs', 'stabilizer']],
    steps: [
      l('ידיים רחבות מאוד, אצבעות מעט החוצה.', 'Very wide hands, fingers turned slightly out.'),
      l('רד לכיוון יד אחת, השנייה נשארת ישרה.', 'Lower toward one hand, the other stays straight.'),
      l('דחוף חזרה לאמצע.', 'Press back to the middle.'),
      l('עכשיו לצד השני.', 'Now the other side.'),
    ],
    mistakes: [[l('היד הישרה מתכופפת', 'Straight arm bending'), l('היא רק מאזנת. אם קשה, הקטן טווח.', 'It only balances. If it is too hard, shorten the range.')], sag],
    cues: [[l('צד אחד עובד', 'One side works'), l('השני רק מאזן.', 'The other only balances.')], boardCue, [l('לסירוגין', 'Alternate'), l('ימין, שמאל.', 'Right, left.')]],
    breath: breathPush,
  },
  pseudo_planche_pushup: {
    pattern: 'push',
    intro: l('ידיים ליד המותניים והכתפיים נוטות מעבר להן. כתף קדמית חזקה מאוד, הדרך לפלאנץ׳.', 'Hands by the waist with the shoulders leaning past them. Very strong front shoulders, the road to the planche.'),
    muscles: [['delts', 'primary', l('מחזיקה את ההטיה קדימה ודוחפת. היא המנוע כאן.', 'Holds the forward lean and pushes. It is the engine here.')], ['chest', 'secondary'], ['triceps', 'secondary'], ['abs', 'stabilizer'], ['forearms', 'stabilizer', l('פרקי הידיים עובדים קשה: חמם אותם קודם.', 'The wrists work hard: warm them up first.')]],
    steps: [
      l('ידיים ליד המותניים, אצבעות מופנות החוצה.', 'Hands by the waist, fingers turned out.'),
      l('הטה את הכתפיים קדימה מעבר לידיים.', 'Lean the shoulders forward past the hands.'),
      l('רד בלי לאבד את ההטיה.', 'Lower without losing the lean.'),
      l('דחוף ליישור מלא, הכתפיים עדיין קדימה.', 'Press to lockout, shoulders still forward.'),
    ],
    mistakes: [[l('ההטיה נעלמת', 'Losing the lean'), l('הכתפיים נשארות לפני הידיים כל הזמן.', 'The shoulders stay ahead of the hands the whole time.')], [l('פרקי ידיים קרים', 'Cold wrists'), l('חימום של דקה לפני הסט.', 'A minute of warm-up before the set.')], sag],
    cues: [[l('הטיה', 'Lean'), l('יותר הטיה, יותר קשה.', 'More lean, more challenge.')], boardCue, [l('גב עליון עגול', 'Round upper back'), l('דחוף את הרצפה למטה.', 'Push the floor down.')]],
    breath: breathPush,
  },
  plank: {
    pattern: 'plank',
    intro: l('החזקה על האמות בקו ישר אחד. בונה בטן חזקה ששומרת על הגב בכל התרגילים האחרים.', 'A hold on the forearms in one straight line. Builds a strong core that protects the back in every other exercise.'),
    muscles: [['abs', 'primary'], ['obliques', 'secondary'], ['delts', 'secondary'], ['glutes', 'stabilizer'], ['quads', 'stabilizer', l('נועלת את הברכיים.', 'Locks the knees.')]],
    steps: [
      l('אמות על הרצפה, מרפקים מתחת לכתפיים.', 'Forearms on the floor, elbows under the shoulders.'),
      l('הרם את הגוף לקו ישר על הבהונות.', 'Lift the body into a straight line on the toes.'),
      l('כווץ ישבן ובטן.', 'Squeeze glutes and abs.'),
      l('החזק ונשום עד הזמן.', 'Hold and breathe until the time.'),
    ],
    mistakes: [sag, [l('אגן גבוה', 'Hips piked'), l('אגן בקו אחד עם הכתפיים והעקבים.', 'Hips in line with shoulders and heels.')]],
    cues: [boardCue, [l('ישבן מכווץ', 'Glutes tight'), l('כל הזמן.', 'The whole time.')], [l('נשום', 'Breathe'), l('נשימות קצרות, לא לעצור.', 'Short breaths, never hold.')]],
    breath: l('נשימות קצרות מהבטן בלי לשחרר אותה.', 'Short belly breaths without letting the abs go.'),
  },
};
