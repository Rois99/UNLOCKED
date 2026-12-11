import type { L } from '../muscles';
import { l, type Info } from './types';

type P = [L, L];
const breathSquat = l('שאף בירידה, נשוף בעלייה.', 'Breathe in on the way down, out on the way up.');
const kneesIn: P = [l('ברכיים נופלות פנימה', 'Knees caving in'), l('הברך עוקבת אחרי כף הרגל, מעל הבהונות.', 'The knee tracks over the toes.')];
const heels: P = [l('עקבים עולים', 'Heels lifting'), l('משקל על כל כף הרגל, בעיקר עקב.', 'Weight on the whole foot, mostly the heel.')];
const chestCue: P = [l('חזה למעלה', 'Chest up'), l('המבט קדימה.', 'Eyes forward.')];
const kneeCue: P = [l('ברך מעל הבהונות', 'Knee over toes'), l('לא פנימה.', 'Never caving in.')];
const heelCue: P = [l('דחוף מהעקב', 'Drive through the heel'), l('בדרך למעלה.', 'On the way up.')];

export const LEGS: Record<string, Info> = {
  bodyweight_squat: {
    pattern: 'squat',
    intro: l('הבסיס של כל אימון רגליים. ירך קדמית וישבן, עם טווח מלא ועקבים על הרצפה.', 'The base of all leg training. Quads and glutes, full range, heels down.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary'], ['abs', 'stabilizer'], ['lowback', 'stabilizer']],
    steps: [
      l('רגליים ברוחב כתפיים, בהונות מעט החוצה.', 'Feet shoulder width, toes slightly out.'),
      l('שב לאחור כאילו יש כיסא מאחוריך.', 'Sit back as if there is a chair behind you.'),
      l('אגן מתחת לגובה הברך, עקבים על הרצפה.', 'Hips below the knee, heels down.'),
      l('דחוף מהעקבים ליישור מלא.', 'Drive through the heels to full extension.'),
    ],
    mistakes: [kneesIn, heels, [l('גב עגול', 'Rounded back'), l('חזה למעלה, ידיים קדימה לאיזון.', 'Chest up, arms forward for balance.')]],
    cues: [chestCue, kneeCue, heelCue],
    breath: breathSquat,
  },
  box_squat: {
    pattern: 'squat',
    intro: l('סקוואט עד נגיעה בספסל. הספסל מלמד עומק נכון ונותן ביטחון.', 'A squat down to touch a bench. The bench teaches the right depth and builds confidence.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('עמוד מול הספסל, גב אליו.', 'Stand with your back to the bench.'),
      l('שב לאחור לאט.', 'Sit back slowly.'),
      l('גע בספסל בעדינות, בלי להתיישב.', 'Touch the bench lightly, do not sit down.'),
      l('עלה ליישור מלא של הירך.', 'Stand up to full hip extension.'),
    ],
    mistakes: [[l('נחיתה על הספסל', 'Dropping onto the bench'), l('רק נגיעה, השרירים עדיין עובדים.', 'Just a touch; the muscles keep working.')], kneesIn],
    cues: [[l('נגיעה רכה', 'Soft touch'), l('לא לשבת.', 'Do not sit.')], chestCue, heelCue],
    breath: breathSquat,
  },
  bulgarian_split_squat: {
    pattern: 'lunge',
    intro: l('רגל אחורית על ספסל, כל העבודה על הרגל הקדמית. אחד התרגילים החזקים לרגל אחת.', 'Rear foot on a bench, all the work on the front leg. One of the strongest single-leg exercises.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary'], ['obliques', 'stabilizer', l('שומרת על האגן ישר כשאתה על רגל אחת.', 'Keeps the pelvis level on one leg.')]],
    steps: [
      l('רגל אחורית על הספסל, רגל קדמית כצעד גדול קדימה.', 'Rear foot on the bench, front foot a big step ahead.'),
      l('גוף זקוף, משקל על הרגל הקדמית.', 'Torso tall, weight on the front leg.'),
      l('רד עד שהברך האחורית קרובה לרצפה.', 'Lower until the back knee is near the floor.'),
      l('דחוף מהעקב הקדמי ליישור.', 'Drive through the front heel to stand.'),
    ],
    mistakes: [kneesIn, [l('צעד קצר מדי', 'Stance too short'), l('אם העקב עולה, קדם את הרגל הקדמית.', 'If the heel lifts, move the front foot further out.')]],
    cues: [kneeCue, [l('ברך אחורית לרצפה', 'Back knee down'), l('כמעט נוגעת.', 'Almost touching.')], heelCue],
    breath: breathSquat,
  },
  wall_sit: {
    pattern: 'squat',
    intro: l('ישיבה על כיסא דמיוני עם הגב לקיר. ירך קדמית בוערת, בלי עומס על המפרקים.', 'Sitting on an invisible chair with the back on a wall. Burning quads, no load on the joints.'),
    muscles: [['quads', 'primary', l('מחזיקה את הברך בזווית ישרה בלי לזוז.', 'Holds the knee at a right angle without moving.')], ['glutes', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('גב צמוד לקיר.', 'Back flat on the wall.'),
      l('החלק למטה עד שהירכיים מקבילות לרצפה.', 'Slide down until the thighs are parallel to the floor.'),
      l('ברכיים מעל הקרסוליים.', 'Knees over the ankles.'),
      l('החזק ונשום.', 'Hold and breathe.'),
    ],
    mistakes: [[l('גבוה מדי', 'Too high'), l('ירכיים מקבילות לרצפה.', 'Thighs parallel to the floor.')], [l('ידיים על הברכיים', 'Hands on the knees'), l('הידיים לא עוזרות, הן על הירכיים או בצד.', 'The hands do not help; keep them on the thighs or by the sides.')]],
    cues: [[l('90° בברכיים', '90° at the knees'), l('ירכיים מקבילות.', 'Thighs parallel.')], [l('גב בקיר', 'Back on the wall'), l('כולו.', 'All of it.')], [l('נשימה', 'Breathe'), l('רגועה ועמוקה.', 'Calm and deep.')]],
    breath: l('נשימות איטיות ועמוקות לאורך כל ההחזקה.', 'Slow, deep breaths through the whole hold.'),
  },
  glute_bridge_single: {
    pattern: 'bridge',
    intro: l('שכיבה על הגב, רגל אחת על הרצפה ודחיפת האגן למעלה. בונה ישבן ומגן על הגב התחתון.', 'Lying on the back, one foot down, drive the hips up. Builds the glutes and protects the lower back.'),
    muscles: [['glutes', 'primary'], ['hams', 'secondary'], ['abs', 'stabilizer'], ['lowback', 'stabilizer']],
    steps: [
      l('שכב על הגב, כף רגל אחת על הרצפה קרוב לישבן.', 'Lie on your back, one foot flat near the glutes.'),
      l('יישר את הרגל השנייה באוויר.', 'Straighten the other leg in the air.'),
      l('דחוף מהעקב והרם את האגן לקו ישר. עצור.', 'Push through the heel and lift the hips to a straight line. Pause.'),
      l('רד לאט.', 'Lower slowly.'),
    ],
    mistakes: [[l('קשת בגב', 'Arching the back'), l('הישבן מרים, לא הגב. סיים בקו ישר.', 'The glutes lift, not the back. Finish in a straight line.')], [l('אגן נוטה', 'Hips tilting'), l('האגן נשאר ישר משני הצדדים.', 'Keep both hips level.')]],
    cues: [[l('כווץ למעלה', 'Squeeze at the top'), l('שנייה שלמה.', 'A full second.')], [l('אגן ישר', 'Level hips'), l('לא נוטה לצד.', 'Not tilting.')], heelCue],
    breath: l('נשוף בהרמה, שאף בירידה.', 'Breathe out as you lift, in as you lower.'),
  },
  reverse_lunge: {
    pattern: 'lunge',
    intro: l('צעד לאחור וירידה. ידידותי לברכיים ובונה רגליים ואיזון.', 'Step back and sink down. Easy on the knees, builds legs and balance.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary'], ['obliques', 'stabilizer']],
    steps: [
      l('עמוד זקוף, רגליים צמודות.', 'Stand tall, feet together.'),
      l('צעד גדול לאחור.', 'Take a big step back.'),
      l('רד עד שהברך האחורית קרובה לרצפה, שוק קדמית ישרה.', 'Lower until the back knee is near the floor, front shin vertical.'),
      l('דחוף מהעקב הקדמי וחזור לעמידה.', 'Drive through the front heel back to standing.'),
    ],
    mistakes: [kneesIn, [l('גוף נופל קדימה', 'Torso falling forward'), l('גוף זקוף לאורך כל התנועה.', 'Torso tall the whole time.')]],
    cues: [[l('גוף זקוף', 'Tall torso'), l('כמו חוט מהראש.', 'Like a string from the head.')], kneeCue, heelCue],
    breath: breathSquat,
  },
  cossack_squat: {
    pattern: 'lunge',
    intro: l('עמידה רחבה, ירידה על רגל אחת כשהשנייה ישרה. כוח וגמישות באותו תרגיל.', 'A wide stance, sink onto one leg while the other stays straight. Strength and mobility in one.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary', l('נמתחת ברגל הישרה.', 'Stretches on the straight leg.')], ['abs', 'stabilizer']],
    steps: [
      l('עמידה רחבה מאוד, בהונות מעט החוצה.', 'Very wide stance, toes slightly out.'),
      l('רד על רגל אחת, השנייה ישרה ובהונות למעלה.', 'Sink onto one leg, the other straight with toes up.'),
      l('חזור למרכז.', 'Come back to the middle.'),
      l('עכשיו לצד השני.', 'Now the other side.'),
    ],
    mistakes: [[l('עקב עולה', 'Heel lifting'), l('עקב הרגל הכפופה נשאר על הרצפה.', 'The heel of the bent leg stays down.')], kneesIn],
    cues: [[l('עקב למטה', 'Heel down'), l('ברגל הכפופה.', 'On the bent leg.')], chestCue, [l('לסירוגין', 'Alternate'), l('צד, מרכז, צד.', 'Side, middle, side.')]],
    breath: breathSquat,
  },
  jump_squat: {
    pattern: 'jump',
    intro: l('סקוואט וקפיצה גבוהה. בונה כוח מתפרץ ומעלה דופק.', 'Squat and jump high. Builds explosive power and gets the heart going.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['calves', 'secondary'], ['abs', 'stabilizer']],
    steps: [
      l('רגליים ברוחב כתפיים.', 'Feet shoulder width.'),
      l('סקוואט עד מקביל, ידיים לאחור.', 'Squat to parallel, arms back.'),
      l('קפוץ גבוה, ידיים למעלה.', 'Jump high, arms up.'),
      l('נחת רך ישר לחזרה הבאה.', 'Land softly straight into the next rep.'),
    ],
    mistakes: [[l('נחיתה קשה', 'Hard landing'), l('נחת על כרית כף הרגל וכופף ברכיים.', 'Land on the balls of the feet and bend the knees.')], kneesIn],
    cues: [[l('איכות לפני מהירות', 'Quality over speed'), l('כל קפיצה מלאה.', 'Every jump full.')], [l('נחיתה שקטה', 'Quiet landing'), l('כמו חתול.', 'Like a cat.')], kneeCue],
    breath: l('שאף בירידה, נשוף בקפיצה.', 'Breathe in on the way down, out as you jump.'),
  },
  shrimp_squat: {
    pattern: 'lunge',
    intro: l('סקוואט על רגל אחת כשהרגל השנייה מוחזקת מאחור. כוח ואיזון ברמה גבוהה.', 'A one-leg squat with the other foot held behind. High-level strength and balance.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['abs', 'stabilizer'], ['calves', 'stabilizer']],
    steps: [
      l('עמוד על רגל אחת, אחוז את כף הרגל השנייה מאחור.', 'Stand on one leg, hold the other foot behind you.'),
      l('הטה את הגוף מעט קדימה לאיזון.', 'Lean slightly forward for balance.'),
      l('רד עד שהברך האחורית נוגעת ברצפה.', 'Lower until the back knee touches the floor.'),
      l('עלה בחזרה.', 'Stand back up.'),
    ],
    mistakes: [[l('נפילה למטה', 'Dropping down'), l('ירידה מבוקרת. אפשר לשים כרית מתחת לברך.', 'Controlled descent. Put a pad under the knee.')], kneesIn],
    cues: [[l('הטה קדימה', 'Lean forward'), l('זה מה שמאזן.', 'That is what balances you.')], kneeCue, [l('ברך לרצפה', 'Knee to floor'), l('בעדינות.', 'Gently.')]],
    breath: breathSquat,
  },
  box_pistol: {
    pattern: 'lunge',
    intro: l('ישיבה לספסל על רגל אחת, השנייה ישרה קדימה. הדרך לפיסטול מלא.', 'Sit to a bench on one leg, the other straight in front. The road to a full pistol squat.'),
    muscles: [['quads', 'primary'], ['glutes', 'primary'], ['hams', 'secondary'], ['abs', 'stabilizer', l('מחזיקה את הרגל הישרה באוויר ואת הגוף מאוזן.', 'Holds the straight leg up and the body balanced.')]],
    steps: [
      l('עמוד על רגל אחת מול הספסל, השנייה קדימה.', 'Stand on one leg in front of the bench, the other forward.'),
      l('ידיים קדימה לאיזון.', 'Arms forward for balance.'),
      l('שב לספסל לאט.', 'Sit down to the bench slowly.'),
      l('קום בלי לדחוף ובלי תנופה.', 'Stand up without pushing off or swinging.'),
    ],
    mistakes: [[l('נחיתה על הספסל', 'Dropping onto the bench'), l('ירידה איטית עד הנגיעה.', 'Lower slowly to the touch.')], kneesIn],
    cues: [[l('ידיים קדימה', 'Arms forward'), l('משקל נגד.', 'Counterweight.')], kneeCue, [l('ספסל נמוך יותר', 'Lower the bench'), l('ככל שמתחזקים.', 'As you get stronger.')]],
    breath: breathSquat,
  },
  single_leg_calf_raise: {
    pattern: 'calf',
    intro: l('עלייה על הבהונות ברגל אחת. שוק חזקה וקרסול יציב, לריצה ולקפיצות.', 'Rise onto the toes on one leg. Strong calves and steady ankles for running and jumping.'),
    muscles: [['calves', 'primary'], ['abs', 'stabilizer'], ['glutes', 'stabilizer']],
    steps: [
      l('עמוד על רגל אחת, יד על הקיר לאיזון.', 'Stand on one leg, a hand on the wall for balance.'),
      l('עלה על הבהונות כמה שיותר גבוה.', 'Rise onto the toes as high as you can.'),
      l('עצור שנייה למעלה.', 'Pause a second at the top.'),
      l('רד לאט.', 'Lower slowly.'),
    ],
    mistakes: [[l('קפיצות קטנות', 'Bouncing'), l('לאט למעלה ולאט למטה.', 'Slow up, slow down.')], [l('הקיר עושה את העבודה', 'Leaning on the wall'), l('היד רק לאיזון.', 'The hand is only for balance.')]],
    cues: [[l('הכי גבוה', 'As high as you can'), l('על הבהונות.', 'On the toes.')], [l('עצור למעלה', 'Pause up top'), l('שנייה.', 'One second.')], [l('לאט למטה', 'Slow down'), l('2 שניות.', '2 seconds.')]],
    breath: l('נשוף בעלייה, שאף בירידה.', 'Breathe out as you rise, in as you lower.'),
  },
};
