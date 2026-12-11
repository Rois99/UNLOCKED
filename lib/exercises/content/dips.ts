import type { L } from '../muscles';
import { l, type Info } from './types';

type P = [L, L];
const breathPush = l('שאף בירידה, נשוף בדחיפה למעלה.', 'Breathe in on the way down, out as you push up.');
const breathHold = l('נשימות קצרות ורגועות. אל תעצור את הנשימה.', 'Short, calm breaths. Do not hold your breath.');
const shrugDip: P = [l('כתפיים עולות לאוזניים', 'Shoulders up by the ears'), l('דחוף את המקבילים למטה, הצוואר ארוך.', 'Push the bars down, keep the neck long.')];
const shallow: P = [l('ירידה חלקית', 'Not deep enough'), l('עד שהמרפק ב־90°. פחות מזה לא נספר.', 'Down until the elbow is at 90°. Less does not count.')];
const flare: P = [l('מרפקים נפתחים לצדדים', 'Elbows flaring out'), l('המרפקים הולכים אחורה, צמוד לגוף.', 'The elbows travel back, close to the body.')];
const downCue: P = [l('כתפיים למטה', 'Shoulders down'), l('רחוק מהאוזניים כל הזמן.', 'Away from the ears the whole time.')];
const lockCue: P = [l('נעילה למעלה', 'Lock out'), l('יישור מלא של המרפקים בכל חזרה.', 'Fully straight elbows every rep.')];

export const DIPS: Record<string, Info> = {
  dip: {
    pattern: 'dip',
    intro: l('ירידה ודחיפה על מקבילים. אחד התרגילים הכי טובים ליד אחורית, לחזה ולכתפיים.', 'Lower and press on parallel bars. One of the best exercises for triceps, chest and shoulders.'),
    muscles: [['triceps', 'primary'], ['chest', 'primary'], ['delts', 'secondary'], ['traps', 'stabilizer'], ['abs', 'stabilizer']],
    steps: [
      l('עלה לתמיכה: ידיים ישרות, כתפיים למטה.', 'Get up to support: arms straight, shoulders down.'),
      l('הטה את הגוף מעט קדימה ורד לאט.', 'Lean slightly forward and lower slowly.'),
      l('עצור כשהמרפק ב־90°.', 'Stop when the elbow reaches 90°.'),
      l('דחוף חזרה ליישור מלא.', 'Press back up to full lockout.'),
    ],
    mistakes: [shallow, shrugDip, flare],
    cues: [[l('הטיה קלה', 'Slight lean'), l('גוף מעט קדימה, רגליים מאחור.', 'Body a little forward, legs behind.')], downCue, lockCue],
    breath: breathPush,
  },
  negative_dip: {
    pattern: 'dip',
    intro: l('מתחילים למעלה ויורדים לאט במשך 4 שניות. בונה את הכוח לחזרה המלאה הראשונה.', 'Start at the top and lower for 4 seconds. Builds the strength for your first full dip.'),
    muscles: [['triceps', 'primary', l('בולמת את הירידה לאורך כל הדרך.', 'Brakes the descent all the way down.')], ['chest', 'primary'], ['delts', 'secondary'], ['traps', 'stabilizer']],
    steps: [
      l('קפוץ או עלה לתמיכה עם ידיים ישרות.', 'Jump or step into support with straight arms.'),
      l('רד לאט, ספור עד 4.', 'Lower slowly, count to 4.'),
      l('עצור כשהמרפק ב־90°.', 'Stop with the elbow at 90°.'),
      l('רגליים לרצפה, וחוזרים למעלה.', 'Feet down, and back up.'),
    ],
    mistakes: [[l('נפילה בסוף', 'Dropping at the end'), l('השליטה חשובה בדיוק בחלק התחתון.', 'Control matters most at the bottom.')], shrugDip],
    cues: [[l('4 שניות', '4 seconds'), l('ספור בקול.', 'Count out loud.')], downCue, [l('עד 90°', 'To 90°'), l('לא יותר עמוק בהתחלה.', 'No deeper at first.')]],
    breath: l('שאף למעלה, נשוף לאט לאורך כל הירידה.', 'Breathe in at the top, out slowly all the way down.'),
  },
  bench_dip: {
    pattern: 'dip',
    intro: l('מקבילים על ספסל, עם רגליים על הרצפה. גרסה קלה שבונה יד אחורית ומלמדת את התנועה.', 'Dips on a bench with the feet on the floor. An easier version that builds the triceps and teaches the movement.'),
    muscles: [['triceps', 'primary'], ['delts', 'secondary'], ['chest', 'secondary'], ['traps', 'stabilizer']],
    steps: [
      l('ידיים על קצה הספסל, אצבעות קדימה.', 'Hands on the bench edge, fingers forward.'),
      l('רגליים קדימה, ברכיים כפופות. האגן קרוב לספסל.', 'Feet forward, knees bent. Hips close to the bench.'),
      l('רד עד שהמרפק ב־90°.', 'Lower until the elbow is at 90°.'),
      l('דחוף ליישור מלא.', 'Press to full lockout.'),
    ],
    mistakes: [[l('אגן רחוק מהספסל', 'Hips drifting forward'), l('הגב כמעט נוגע בספסל לאורך כל התנועה.', 'The back nearly brushes the bench the whole time.')], shallow, shrugDip],
    cues: [[l('גב צמוד', 'Back close'), l('לספסל.', 'To the bench.')], downCue, lockCue],
    breath: breathPush,
  },
  bar_support_hold: {
    pattern: 'dip',
    intro: l('החזקה על מקבילים עם ידיים ישרות. התנוחה שכל מקבילים מתחילים ממנה.', 'A hold on parallel bars with straight arms. The position every dip starts from.'),
    muscles: [['triceps', 'primary', l('נועלת את המרפקים ישרים.', 'Locks the elbows straight.')], ['traps', 'secondary', l('דוחפים את הכתפיים למטה.', 'Push the shoulders down.')], ['delts', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('עמוד בין המקבילים, ידיים עליהם.', 'Stand between the bars, hands on them.'),
      l('קפוץ לתמיכה עם ידיים ישרות.', 'Jump to support with straight arms.'),
      l('דחוף את הכתפיים למטה, חזה פתוח.', 'Push the shoulders down, chest open.'),
      l('החזק בשקט עד הזמן.', 'Hold still until the time.'),
    ],
    mistakes: [shrugDip, [l('מרפקים לא נעולים', 'Soft elbows'), l('נעל אותם ישרים לגמרי.', 'Lock them fully straight.')]],
    cues: [downCue, [l('ידיים נעולות', 'Locked arms'), l('ישרות לגמרי.', 'Completely straight.')], [l('גוף שקט', 'Still body'), l('רגליים צמודות.', 'Legs together.')]],
    breath: breathHold,
  },
  straight_bar_dip: {
    pattern: 'dip',
    intro: l('מקבילים מעל מוט ישר אחד. קשה יותר לאיזון, והצעד החשוב לקראת מאסל־אפ.', 'A dip on top of a single straight bar. Harder to balance, and a key step toward the muscle-up.'),
    muscles: [['triceps', 'primary'], ['chest', 'primary'], ['delts', 'secondary'], ['abs', 'stabilizer', l('מחזיקה את הגוף מאוזן מעל המוט.', 'Keeps you balanced over the bar.')]],
    steps: [
      l('עלה מעל המוט, ידיים ישרות, המוט ליד האגן.', 'Get on top of the bar, arms straight, bar near the hips.'),
      l('הטה את הגוף קדימה, רגליים קצת קדימה.', 'Lean forward, legs a little in front.'),
      l('רד עד שהמוט קרוב לחזה.', 'Lower until the bar is near the chest.'),
      l('דחוף חזרה ליישור מלא.', 'Press back to full lockout.'),
    ],
    mistakes: [[l('גוף זקוף מדי', 'Too upright'), l('בלי הטיה קדימה אתה תיפול אחורה.', 'Without leaning forward you will fall back.')], shallow, flare],
    cues: [[l('הטה קדימה', 'Lean over'), l('הכתפיים לפני המוט.', 'Shoulders ahead of the bar.')], [l('רגליים קדימה', 'Legs forward'), l('מאזנות את הגוף.', 'They balance the body.')], lockCue],
    breath: breathPush,
  },
  ring_dip: {
    pattern: 'dip',
    intro: l('מקבילים על טבעות. הטבעות זזות, אז כל מייצב בכתף עובד. אחד התרגילים הקשים בדחיפה.', 'Dips on rings. The rings move, so every shoulder stabilizer works. One of the hardest pushing exercises.'),
    muscles: [['triceps', 'primary'], ['chest', 'primary'], ['delts', 'secondary'], ['traps', 'stabilizer', l('מחזיקים את הכתף יציבה כשהטבעות רוצות לזוז.', 'Hold the shoulder steady while the rings want to move.')], ['abs', 'stabilizer']],
    steps: [
      l('תמיכה על הטבעות, טבעות צמודות לגוף.', 'Support on the rings, rings close to the body.'),
      l('רד לאט, הטבעות נשארות צמודות.', 'Lower slowly, rings stay close.'),
      l('מרפקים ב־90°.', 'Elbows at 90°.'),
      l('דחוף למעלה וסובב את הטבעות החוצה.', 'Press up and turn the rings out.'),
    ],
    mistakes: [[l('טבעות נפתחות', 'Rings drifting out'), l('הצמד אותן לצלעות לאורך כל החזרה.', 'Pin them to the ribs through the rep.')], shallow, shrugDip],
    cues: [[l('טבעות צמודות', 'Rings close'), l('לגוף כל הזמן.', 'To the body the whole time.')], [l('סיבוב החוצה', 'Turn out'), l('למעלה, אגודלים החוצה.', 'At the top, thumbs out.')], downCue],
    breath: breathPush,
  },
  tuck_hold_bars: {
    pattern: 'compress',
    intro: l('תמיכה על מקבילים עם ברכיים משוכות לחזה. החזקת הדחיסה הראשונה, בדרך לישיבת L.', 'Support on the bars with the knees pulled to the chest. The first compression hold, on the way to the L-sit.'),
    muscles: [['abs', 'primary', l('מחזיקה את הברכיים למעלה מול החזה.', 'Holds the knees up in front of the chest.')], ['triceps', 'secondary'], ['delts', 'secondary'], ['traps', 'stabilizer']],
    steps: [
      l('תמיכה עם ידיים ישרות.', 'Support with straight arms.'),
      l('דחוף את הכתפיים למטה.', 'Push the shoulders down.'),
      l('משוך את הברכיים לחזה.', 'Pull the knees to the chest.'),
      l('החזק בשקט ונשום.', 'Hold still and breathe.'),
    ],
    mistakes: [shrugDip, [l('ברכיים נופלות', 'Knees dropping'), l('עדיף החזקה קצרה וגבוהה מארוכה ונמוכה.', 'A short high hold beats a long low one.')]],
    cues: [downCue, [l('ברכיים גבוהות', 'Knees high'), l('לחזה.', 'To the chest.')], [l('ידיים נעולות', 'Locked arms'), l('ישרות.', 'Straight.')]],
    breath: breathHold,
  },
  l_sit_bars: {
    pattern: 'compress',
    intro: l('תמיכה על מקבילים עם רגליים ישרות בגובה האגן. בטן, ירכיים וכתפיים עובדות יחד.', 'Support on the bars with straight legs level with the hips. Abs, thighs and shoulders all work together.'),
    muscles: [['abs', 'primary'], ['quads', 'secondary'], ['triceps', 'secondary'], ['delts', 'stabilizer'], ['traps', 'stabilizer']],
    steps: [
      l('תמיכה עם ידיים ישרות, כתפיים למטה.', 'Support with straight arms, shoulders down.'),
      l('הרם ברכיים, ואז יישר את הרגליים קדימה.', 'Lift the knees, then straighten the legs forward.'),
      l('רגליים בגובה האגן, בהונות מתוחות.', 'Legs at hip height, toes pointed.'),
      l('החזק ונשום.', 'Hold and breathe.'),
    ],
    mistakes: [[l('רגליים נופלות', 'Legs dropping'), l('כופף מעט ברכיים כדי לשמור על הגובה.', 'Bend the knees a little to keep the height.')], shrugDip],
    cues: [[l('L ישר', 'Straight L'), l('רגליים בגובה האגן.', 'Legs at hip height.')], downCue, [l('ירכיים מכווצות', 'Squeeze thighs'), l('ובהונות מתוחות.', 'And point the toes.')]],
    breath: breathHold,
  },
  bar_hip_lift: {
    pattern: 'compress',
    intro: l('מתמיכה מקופלת, הכתפיים נוטות קדימה והאגן עולה גבוה. השלב הראשון בדרך ללחיצה לעמידת ידיים.', 'From a tuck support, the shoulders lean forward and the hips rise high. The first step toward a press to handstand.'),
    muscles: [['abs', 'primary', l('מקפלת את הגוף ומרימה את האגן.', 'Folds the body and lifts the hips.')], ['delts', 'primary', l('נושאת את המשקל כשהכתפיים נוטות קדימה.', 'Carries the weight as the shoulders lean forward.')], ['triceps', 'secondary', l('הידיים נשארות ישרות לאורך כל התנועה.', 'The arms stay straight the whole time.')], ['traps', 'stabilizer']],
    steps: [
      l('תמיכה מקופלת: ברכיים לחזה, ידיים ישרות.', 'Tuck support: knees to chest, arms straight.'),
      l('הטה את הכתפיים קדימה מעל הידיים.', 'Lean the shoulders forward over the hands.'),
      l('הרם את האגן למעלה ואחורה, כמה שיותר גבוה. עצור שנייה.', 'Lift the hips up and back as high as you can. Pause one second.'),
      l('רד לאט חזרה לתמיכה.', 'Lower slowly back to support.'),
    ],
    mistakes: [[l('מרפקים מתכופפים', 'Elbows bending'), l('ידיים ישרות תמיד. הגובה בא מההטיה.', 'Arms always straight. The height comes from the lean.')], [l('קפיצה', 'Jumping it up'), l('האגן עולה לאט, בשליטה.', 'The hips rise slowly, under control.')]],
    cues: [[l('ידיים ישרות', 'Straight arms'), l('כל הזמן.', 'All the time.')], [l('כתפיים קדימה', 'Shoulders forward'), l('מעבר לידיים.', 'Past the hands.')], [l('עצור למעלה', 'Pause up top'), l('שנייה שלמה.', 'A full second.')]],
    breath: l('נשוף כשהאגן עולה, שאף בירידה.', 'Breathe out as the hips rise, in as you lower.'),
  },
  pike_pushup: {
    pattern: 'vpush',
    intro: l('שכיבת סמיכה עם אגן גבוה, הראש יורד לפני הידיים. בונה כתפיים, הדרך לשכיבת סמיכה בעמידת ידיים.', 'A push-up with the hips high, the head lowering in front of the hands. Builds shoulders, the road to the handstand push-up.'),
    muscles: [['delts', 'primary'], ['triceps', 'primary'], ['traps', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('ידיים ברוחב כתפיים, אגן גבוה, גוף כמו V הפוך.', 'Hands shoulder width, hips high, body like an upside-down V.'),
      l('כופף מרפקים, הראש יורד לנקודה לפני הידיים.', 'Bend the elbows, head lowers to a point in front of the hands.'),
      l('ראש כמעט נוגע ברצפה.', 'Head nearly touches the floor.'),
      l('דחוף חזרה ליישור.', 'Press back to straight arms.'),
    ],
    mistakes: [[l('הראש יורד בין הידיים', 'Head between the hands'), l('הראש יורד קדימה, הידיים והראש עושים משולש.', 'The head goes forward; head and hands make a triangle.')], [l('האגן יורד', 'Hips dropping'), l('האגן נשאר גבוה. אחרת זו שכיבת סמיכה רגילה.', 'Keep the hips high, or it turns into a normal push-up.')], flare],
    cues: [[l('אגן גבוה', 'Hips high'), l('V הפוך.', 'Upside-down V.')], [l('משולש', 'Triangle'), l('ראש לפני הידיים.', 'Head in front of the hands.')], lockCue],
    breath: breathPush,
  },
  elevated_pike_pushup: {
    pattern: 'vpush',
    intro: l('פייק עם רגליים על ספסל. האגן מעל הכתפיים, כמעט עמידת ידיים. יותר כתף, יותר קשה.', 'A pike push-up with the feet on a bench. Hips over the shoulders, almost a handstand. More shoulder, more challenge.'),
    muscles: [['delts', 'primary'], ['triceps', 'primary'], ['traps', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('רגליים על ספסל, ידיים על הרצפה.', 'Feet on a bench, hands on the floor.'),
      l('הבא את האגן מעל הכתפיים.', 'Bring the hips over the shoulders.'),
      l('רד: הראש לפני הידיים.', 'Lower: head in front of the hands.'),
      l('דחוף חזרה ליישור.', 'Press back to straight arms.'),
    ],
    mistakes: [[l('אגן נופל אחורה', 'Hips falling back'), l('ככל שהגוף אנכי יותר, העבודה בכתף.', 'The more vertical the body, the more the shoulder works.')], flare],
    cues: [[l('אגן מעל כתפיים', 'Hips over shoulders'), l('כמעט עמידת ידיים.', 'Almost a handstand.')], [l('משולש', 'Triangle'), l('ראש לפני הידיים.', 'Head ahead of the hands.')], lockCue],
    breath: breathPush,
  },
};
