/**
 * Muscle names and what each muscle does in each movement pattern, in Hebrew
 * and English. The exercise pages build their "which muscles work" list from
 * this: an exercise names its pattern and its muscles, and each muscle's job
 * comes from here unless the exercise words it itself.
 */
import type { Muscle } from '@/lib/training/muscles';

export type L = { he: string; en: string };
export const l = (he: string, en: string): L => ({ he, en });

export type Pattern = 'vpull' | 'hpull' | 'hang' | 'dip' | 'push' | 'vpush' | 'compress' | 'plank' | 'squat' | 'lunge' | 'bridge' | 'calf' | 'jump';

export const MUSCLE_NAME: Record<Muscle, L & { latin: string }> = {
  lats:     { he: 'גב רחב', en: 'Lats', latin: 'Latissimus dorsi' },
  biceps:   { he: 'יד קדמית', en: 'Biceps', latin: 'Biceps brachii' },
  forearms: { he: 'אמות ואחיזה', en: 'Forearms & grip', latin: 'Forearm flexors' },
  rdelts:   { he: 'כתף אחורית', en: 'Rear delts', latin: 'Posterior deltoid' },
  traps:    { he: 'טרפז ושכמות', en: 'Traps & shoulder blades', latin: 'Trapezius · Rhomboids' },
  chest:    { he: 'חזה', en: 'Chest', latin: 'Pectoralis major' },
  triceps:  { he: 'יד אחורית', en: 'Triceps', latin: 'Triceps brachii' },
  delts:    { he: 'כתף קדמית', en: 'Front delts', latin: 'Anterior deltoid' },
  abs:      { he: 'בטן', en: 'Abs', latin: 'Rectus abdominis' },
  obliques: { he: 'בטן צידית', en: 'Obliques', latin: 'Obliques' },
  lowback:  { he: 'גב תחתון', en: 'Lower back', latin: 'Erector spinae' },
  glutes:   { he: 'ישבן', en: 'Glutes', latin: 'Gluteus maximus · medius' },
  quads:    { he: 'ירך קדמית', en: 'Quads', latin: 'Quadriceps' },
  hams:     { he: 'ירך אחורית', en: 'Hamstrings', latin: 'Hamstrings' },
  calves:   { he: 'שוק', en: 'Calves', latin: 'Gastrocnemius · Soleus' },
};

type Jobs = Partial<Record<Pattern, L>> & { any: L };

/** What the muscle does, per pattern; `any` when the pattern has no line of its own. */
export const MUSCLE_JOB: Record<Muscle, Jobs> = {
  lats: {
    any:   l('מושך את הזרועות אל הגוף ומייצב את הכתף.', 'Pulls the arms in toward the body and steadies the shoulder.'),
    vpull: l('מושך את המרפקים מטה ואחורה אל הצלעות. הוא נותן לגב את צורת ה־V.', 'Drives the elbows down and back to the ribs. It gives the back its V shape.'),
    hpull: l('מושך את המרפקים לאחור לאורך הגוף, במיוחד בחצי השני של המשיכה.', 'Pulls the elbows back along the body, mostly in the second half of the pull.'),
    hang:  l('נמתח ושומר על הכתף מחוברת כשאתה תלוי.', 'Stretches and keeps the shoulder connected while you hang.'),
    compress: l('מחזיק את הגוף צמוד למוט ומונע נדנוד בזמן שהרגליים עולות.', 'Holds you tight to the bar and stops the swing while the legs lift.'),
  },
  biceps: {
    any:   l('מכופף את המרפק.', 'Bends the elbow.'),
    vpull: l('מכופף את המרפק, בעיקר בחצי העליון של המשיכה.', 'Bends the elbow, mostly in the top half of the pull.'),
    hpull: l('מכופף את המרפק כשהחזה מתקרב למוט.', 'Bends the elbow as the chest comes to the bar.'),
  },
  forearms: {
    any:   l('סוגרות את האצבעות סביב המוט ומחזיקות אותך לאורך כל הסט.', 'Close the fingers around the bar and hold you through the whole set.'),
    hang:  l('הן העבודה העיקרית כאן: אחיזה חזקה היא הבסיס לכל תרגיל מתח.', 'They do most of the work here: a strong grip is the base of every pull-up.'),
  },
  rdelts: {
    any:   l('מושכת את הזרוע לאחור ושומרת על הכתף במקום.', 'Pulls the arm back and keeps the shoulder in place.'),
  },
  traps: {
    any:   l('מורידים ומקרבים את השכמות, כך שהתנועה מתחילה מהגב ולא מהזרועות.', 'Pull the shoulder blades down and together so the movement starts from the back, not the arms.'),
    dip:   l('דוחפים את הכתפיים למטה והרחק מהאוזניים לאורך כל החזרה.', 'Push the shoulders down, away from the ears, through the whole rep.'),
    vpush: l('מסובבים את השכמות כלפי מעלה כדי שהכתף תוכל לדחוף מעל הראש.', 'Rotate the shoulder blades upward so the shoulder can press overhead.'),
    hang:  l('שומרים על הכתפיים "פעילות", לא תלויות על המפרק.', 'Keep the shoulders active, not hanging on the joint.'),
  },
  chest: {
    any:   l('מקרב את הזרועות לגוף ודוחף קדימה.', 'Brings the arms together and pushes forward.'),
    push:  l('דוחף את הגוף מהרצפה. הוא עובד הכי קשה בתחתית החזרה.', 'Pushes the body away from the floor. It works hardest at the bottom of the rep.'),
    dip:   l('עובד חזק בתחתית, כשהכתף נמצאת מאחורי הגוף, ועוזר לדחוף למעלה.', 'Works hard at the bottom, with the shoulder behind the body, and helps press up.'),
  },
  triceps: {
    any:   l('מיישר את המרפק.', 'Straightens the elbow.'),
    dip:   l('מיישר את המרפק בדרך למעלה. במקבילים הוא המנוע הראשי.', 'Straightens the elbow on the way up. In dips it is the main engine.'),
    push:  l('מיישר את המרפק בחצי העליון של הדחיפה ונועל את הידיים למעלה.', 'Straightens the elbow in the top half of the push and locks the arms out.'),
    vpush: l('מיישר את המרפק כשאתה דוחף את הראש הרחק מהרצפה.', 'Straightens the elbow as you press the head away from the floor.'),
    plank: l('מחזיק את הידיים נעולות וישרות.', 'Keeps the arms locked straight.'),
  },
  delts: {
    any:   l('מרימה את הזרוע קדימה ודוחפת.', 'Raises the arm forward and pushes.'),
    vpush: l('הכתף היא המנוע כאן: היא דוחפת את הגוף מעל הידיים כמו בעמידת ידיים.', 'The shoulder is the engine here: it presses the body over the hands like a handstand.'),
    push:  l('עוזרת לחזה לדחוף, במיוחד בתחילת הדחיפה מהתחתית.', 'Helps the chest push, especially off the bottom.'),
    dip:   l('נמתחת בתחתית ועוזרת לדחוף חזרה למעלה.', 'Stretches at the bottom and helps press back up.'),
    plank: l('מחזיקה את הגוף מעל הידיים בלי שהכתפיים ישקעו.', 'Holds the body over the hands without the shoulders sinking.'),
  },
  abs: {
    any:   l('שומרת על הגוף ישר ומונעת תנופה וקשת בגב.', 'Keeps the body straight and stops swinging and arching.'),
    compress: l('מגלגלת את האגן ומרימה את הרגליים. כאן היא העבודה העיקרית.', 'Curls the pelvis and lifts the legs. Here it does the main work.'),
    plank: l('מחזיקה את הגוף בקו ישר אחד, כמו קרש.', 'Holds the body in one straight line, like a board.'),
  },
  obliques: {
    any:   l('מונעת מהגוף להסתובב ולהתנדנד הצידה.', 'Stops the body from twisting and swaying sideways.'),
  },
  lowback: {
    any:   l('שומר על עמוד השדרה ישר ויציב.', 'Keeps the spine straight and steady.'),
  },
  glutes: {
    any:   l('מיישרת את הירך ומייצבת את האגן.', 'Straightens the hip and steadies the pelvis.'),
    squat: l('מעלה אותך מהתחתית ומיישרת את הירך למעלה.', 'Drives you up out of the bottom and straightens the hip at the top.'),
    lunge: l('דוחפת דרך העקב הקדמי ושומרת על הברך בקו עם כף הרגל.', 'Pushes through the front heel and keeps the knee in line with the foot.'),
    bridge: l('מרימה את האגן עד קו ישר. כאן היא השריר הראשי.', 'Lifts the hips into a straight line. Here it is the main muscle.'),
    plank: l('מכווצת כדי שהאגן לא ישקע.', 'Squeezes so the hips do not sag.'),
  },
  quads: {
    any:   l('מיישרת את הברך.', 'Straightens the knee.'),
    squat: l('מיישרת את הברך בדרך למעלה. היא עובדת הכי קשה בתחתית.', 'Straightens the knee on the way up. It works hardest at the bottom.'),
    lunge: l('מיישרת את הברך הקדמית ומחזיקה אותך בירידה.', 'Straightens the front knee and controls the way down.'),
    compress: l('מחזיקה את הרגליים ישרות ונעולות.', 'Holds the legs straight and locked.'),
    jump: l('מיישרת את הברך בכוח והופכת את הסקוואט לקפיצה.', 'Straightens the knee with force and turns the squat into a jump.'),
  },
  hams: {
    any:   l('עוזרת ליישר את הירך ומייצבת את הברך.', 'Helps straighten the hip and steadies the knee.'),
    bridge: l('עוזרת לישבן להרים את האגן.', 'Helps the glutes lift the hips.'),
  },
  calves: {
    any:   l('מייצבת את הקרסול.', 'Steadies the ankle.'),
    calf:  l('מרימה את העקב ודוחפת אותך על הבהונות.', 'Lifts the heel and pushes you onto the toes.'),
    jump:  l('נותנת את הדחיפה האחרונה מהבהונות ובולמת את הנחיתה.', 'Gives the last push off the toes and softens the landing.'),
  },
};

export function jobOf(m: Muscle, pattern: Pattern): L {
  return MUSCLE_JOB[m][pattern] ?? MUSCLE_JOB[m].any;
}

/** Cue words over the moving figure. */
export const CUE_WORDS: Record<string, L> = {
  pull:     l('משוך', 'Pull'),
  push:     l('דחוף', 'Push'),
  lower:    l('רד לאט', 'Lower slowly'),
  hold:     l('החזק', 'Hold'),
  breathe:  l('נשום', 'Breathe'),
  squat:    l('רד', 'Sit down'),
  stand:    l('עלה', 'Stand up'),
  jump:     l('קפוץ', 'Jump'),
  land:     l('נחת רך', 'Land soft'),
  lift:     l('הרם', 'Lift'),
  stepBack: l('צעד אחורה', 'Step back'),
  stepIn:   l('חזור', 'Step in'),
  squeeze:  l('כווץ', 'Squeeze'),
  raise:    l('הרם', 'Raise'),
  lean:     l('הטה קדימה', 'Lean in'),
  shift:    l('עבור צד', 'Shift'),
  jumpUp:   l('קפוץ למעלה', 'Jump up'),
  tuck:     l('קפל', 'Tuck'),
};
