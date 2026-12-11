/** Short facts shown during rest, about the muscles that just worked. */
import type { Muscle } from '@/lib/training/muscles';
import { l, type L } from './muscles';

export const MUSCLE_FACTS: Partial<Record<Muscle, L[]>> = {
  lats: [
    l('הגב הרחב הוא השריר הגדול ביותר בפלג הגוף העליון. כל מתח עובד עליו ישירות.', 'The lats are the biggest muscle in the upper body. Every pull-up trains them directly.'),
    l('גב רחב חזק שומר גם על הכתף בריאה בתרגילי דחיפה.', 'Strong lats also keep the shoulder healthy when you push.'),
  ],
  biceps: [l('ליד הקדמית שני ראשים, והיא גם מסובבת את כף היד כלפי מעלה.', 'The biceps has two heads, and it also turns the palm up.')],
  forearms: [l('יש באמה יותר מ־15 שרירים שונים. אחיזה חזקה היא אחד המדדים הטובים לכוח כללי.', 'The forearm has more than 15 muscles. Grip strength is one of the best signs of overall strength.')],
  traps: [l('השכמות הן הבסיס של הכתף. כשהן יציבות, הזרועות מרימות יותר.', 'The shoulder blades are the base of the shoulder. When they are steady, the arms lift more.')],
  chest: [l('לחזה סיבים בכמה כיוונים, ולכן זווית הידיים משנה איזה חלק עובד.', 'The chest has fibres in several directions, so hand angle changes which part works.')],
  triceps: [
    l('היד האחורית היא כשני שלישים מהיקף הזרוע. רוצה ידיים חזקות? מקבילים.', 'The triceps is about two thirds of the upper arm. Want strong arms? Dips.'),
  ],
  delts: [l('לכתף שלושה ראשים: קדמי, צידי ואחורי. בדחיפה מעל הראש הקדמי מוביל.', 'The shoulder has three heads: front, side and rear. Pressing overhead, the front leads.')],
  abs: [l('הבטן לא רק מכופפת: התפקיד הכי חשוב שלה הוא לעצור תנועה ולשמור על הגב ישר.', 'The abs do more than crunch: their main job is to stop movement and keep the back straight.')],
  glutes: [l('הישבן הוא השריר הגדול ביותר בגוף. הוא מיישר את הירך בכל צעד, קפיצה וקימה.', 'The glutes are the biggest muscle in the body. They straighten the hip in every step, jump and stand.')],
  quads: [l('לירך הקדמית ארבעה ראשים, והיא השריר שמיישר את הברך.', 'The quads have four heads and are what straightens the knee.')],
  calves: [l('השוק עובדת בכל צעד: אלפי פעמים ביום.', 'The calves work in every step: thousands of times a day.')],
};

export const GENERAL_FACTS: L[] = [
  l('ירידה איטית בונה כוח מהר יותר: השריר חזק ביותר בשלב הירידה.', 'Lowering slowly builds strength faster: muscles are strongest on the way down.'),
  l('הכוח נבנה במנוחה שבין האימונים, לא רק בזמן האימון.', 'Strength is built in the rest between workouts, not only during them.'),
  l('חזרה נקייה אחת שווה יותר משתי חזרות חפוזות.', 'One clean rep is worth more than two rushed ones.'),
];
