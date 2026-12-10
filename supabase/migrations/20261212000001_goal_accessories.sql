-- Workout structure: main exercise per goal + rotating accessories.
--
-- Until now a workout was one exercise per goal, the same one every time.
-- goal_accessories lists variations and support exercises per goal; the planner
-- (lib/training/plan.ts, step 5) adds the least recently done ones, as many as
-- the session length allows (rules.accessoryBudget), never past 10 sets for one
-- primary muscle. Harder options open by stage and by today's main value
-- (min_main / max_main), so a strong user gets archer and L-sit pull-ups and a
-- beginner gets hangs and holds.
--
-- PLACEHOLDER CONTENT, researched but not yet signed off by the coach
-- (framework sheet "מבנה אימון" and the pilot document will replace it).

create table if not exists public.goal_accessories (
  goal_id       text not null references public.goals (id) on delete cascade,
  exercise_id   text not null references public.exercises (id) on delete cascade,
  min_stage     smallint not null default 1 check (min_stage >= 1),
  max_stage     smallint check (max_stage >= min_stage),
  min_main      smallint check (min_main >= 0),
  max_main      smallint check (max_main >= 0),
  sets          smallint not null check (sets between 1 and 6),
  target_min    smallint not null check (target_min >= 1),
  target_max    smallint not null,
  rest_seconds  smallint not null,
  scale         numeric(3, 2) check (scale > 0 and scale <= 2),
  sort_order    smallint not null default 0,
  primary key (goal_id, exercise_id),
  check (target_max >= target_min)
);

alter table public.goal_accessories enable row level security;
drop policy if exists "goal_accessories: read all" on public.goal_accessories;
create policy "goal_accessories: read all" on public.goal_accessories for select using (true);

-- Which rows of a workout are accessories (they never move the goal's stage).
alter table public.workout_exercises
  add column if not exists role text not null default 'main' check (role in ('main', 'accessory'));

-- Goals (already there when the content was seeded; needed on a fresh database)
insert into public.goals (id, name, sort_order, name_he) values
  ('pullups', 'Pull-ups', 1, 'מתח'), ('dips', 'Dips', 2, 'מקבילים'),
  ('pushups', 'Push-ups', 3, 'שכיבות סמיכה'), ('squats', 'Squats', 4, 'סקוואט')
on conflict (id) do nothing;

-- Exercises
insert into public.exercises (id, name, name_he, goal_id, measure_type, primary_muscle, secondary_muscles, body_areas, equipment, difficulty, standard, standard_he, tips) values
  ('chinup', 'Chin-up', 'מתח בסופינציה', 'pullups', 'reps', 'lats', '{biceps,forearms}', '{shoulder,elbow}', '{pull_up_bar}', 5, 'Palms facing you, shoulder width; chin over the bar, full extension at the bottom.', 'כפות ידיים כלפיך ברוחב כתפיים, סנטר מעל המוט, יישור מלא למטה', 'Pull the elbows down to the ribs.'),
  ('wide_pullup', 'Wide-grip Pull-up', 'מתח רחב', 'pullups', 'reps', 'lats', '{upper_back,biceps}', '{shoulder,elbow}', '{pull_up_bar}', 6, 'Hands about 1.5 shoulder widths apart; chin over the bar, full extension at the bottom.', 'ידיים ברוחב של כתף וחצי, סנטר מעל המוט, יישור מלא למטה', 'Lead with the chest, not the chin.'),
  ('commando_pullup', 'Commando Pull-up', 'מתח קומנדו', 'pullups', 'reps', 'lats', '{biceps,obliques,forearms}', '{shoulder,elbow}', '{pull_up_bar}', 6, 'Hands one in front of the other on the bar; head passes the bar on alternating sides; full extension at the bottom.', 'ידיים אחת מול השנייה על המוט, הראש עובר את המוט לסירוגין מכל צד, יישור מלא למטה', 'Count every rep; keep the body from twisting.'),
  ('l_sit_pullup', 'L-sit Pull-up', 'מתח בישיבת L', 'pullups', 'reps', 'lats', '{abs,biceps}', '{shoulder,elbow,hip}', '{pull_up_bar}', 7, 'Legs straight and level with the hips the whole set; chin over the bar.', 'רגליים ישרות בגובה האגן לאורך כל הסט, סנטר מעל המוט', 'Bend the knees a little if the legs drop.'),
  ('chest_to_bar_pullup', 'Chest-to-bar Pull-up', 'מתח עד החזה', 'pullups', 'reps', 'lats', '{upper_back,biceps}', '{shoulder,elbow}', '{pull_up_bar}', 7, 'Pull explosively until the chest touches the bar; controlled lowering to full extension.', 'משיכה מתפרצת עד שהחזה נוגע במוט, ירידה מבוקרת ליישור מלא', 'No kipping: the power comes from the back.'),
  ('archer_pullup', 'Archer Pull-up', 'מתח קשת', 'pullups', 'reps_per_side', 'lats', '{biceps,upper_back}', '{shoulder,elbow}', '{pull_up_bar}', 8, 'Wide grip; pull toward one hand while the other arm straightens along the bar.', 'אחיזה רחבה, משיכה לכיוון יד אחת בזמן שהיד השנייה מתיישרת לאורך המוט', 'The step toward a one-arm pull-up.'),
  ('dead_hang', 'Dead Hang', 'תלייה', 'pullups', 'seconds', 'forearms', '{lats,upper_back}', '{shoulder}', '{pull_up_bar}', 1, 'Hang with straight arms and active shoulders (pulled slightly down).', 'תלייה עם ידיים ישרות וכתפיים פעילות (מעט למטה)', 'Breathe; do not let the shoulders creep up to the ears.'),
  ('hanging_knee_raise', 'Hanging Knee Raise', 'הרמת ברכיים בתלייה', 'pullups', 'reps', 'abs', '{obliques,forearms}', '{shoulder,lower_back}', '{pull_up_bar}', 3, 'From a still hang, knees to the chest, lower with control, no swinging.', 'מתלייה יציבה, ברכיים לחזה וירידה מבוקרת, בלי תנופה', 'Curl the pelvis up at the top.'),
  ('hanging_leg_raise', 'Hanging Leg Raise', 'הרמת רגליים ישרות בתלייה', 'pullups', 'reps', 'abs', '{obliques,forearms}', '{shoulder,lower_back,hip}', '{pull_up_bar}', 6, 'Straight legs up to at least hip height, lower with control, no swinging.', 'רגליים ישרות עד לפחות גובה האגן, ירידה מבוקרת, בלי תנופה', 'Supports L-sits and the front lever.'),
  ('bar_support_hold', 'Support Hold on Bars', 'החזקה על מקבילים', 'dips', 'seconds', 'triceps', '{front_shoulder,chest}', '{shoulder,elbow,wrist}', '{parallel_bars}', 2, 'Straight arms on the bars, shoulders pushed down, body still.', 'ידיים ישרות על המקבילים, כתפיים דחופות למטה, גוף יציב', 'The base position of every dip.'),
  ('straight_bar_dip', 'Straight Bar Dip', 'מקבילים על מוט ישר', 'dips', 'reps', 'triceps', '{chest,front_shoulder}', '{shoulder,elbow,wrist}', '{pull_up_bar}', 6, 'On top of a straight bar, lower until the bar touches the chest area, press to full lockout.', 'מעל מוט ישר, ירידה עד שהמוט קרוב לחזה, דחיפה ליישור מלא', 'Lean forward over the bar; legs slightly in front. A key step toward the muscle-up.'),
  ('ring_dip', 'Ring Dip', 'מקבילים על טבעות', 'dips', 'reps', 'triceps', '{chest,front_shoulder}', '{shoulder,elbow,wrist}', '{rings}', 8, 'Rings close to the body, elbows to 90°, full lockout with rings turned out at the top.', 'טבעות צמודות לגוף, מרפקים ב־90°, יישור מלא עם סיבוב טבעות החוצה למעלה', 'Hold a steady support on the rings first.'),
  ('tuck_hold_bars', 'Tuck Hold on Bars', 'ישיבה מקופלת על מקבילים', 'dips', 'seconds', 'abs', '{triceps,front_shoulder}', '{shoulder,wrist,hip}', '{parallel_bars}', 3, 'Support on the bars, knees pulled to the chest, shoulders pushed down.', 'תמיכה על המקבילים, ברכיים משוכות לחזה, כתפיים דחופות למטה', 'The first compression hold.'),
  ('l_sit_bars', 'L-sit on Bars', 'ישיבת L על מקבילים', 'dips', 'seconds', 'abs', '{triceps,quads}', '{shoulder,wrist,hip}', '{parallel_bars}', 5, 'Support on the bars, straight legs level with the hips, shoulders pushed down.', 'תמיכה על המקבילים, רגליים ישרות בגובה האגן, כתפיים דחופות למטה', 'Point the toes; squeeze the thighs.'),
  ('bar_hip_lift', 'Hip Lift on Bars', 'הנפת אגן על מקבילים', 'dips', 'reps', 'abs', '{front_shoulder,triceps}', '{shoulder,wrist,hip,lower_back}', '{parallel_bars}', 6, 'From a tuck support, lean the shoulders forward and lift the hips up and back above the bars as high as you can; pause 1 second, lower slowly.', 'מתמיכה מקופלת, הטיית הכתפיים קדימה והרמת האגן למעלה ואחורה מעל המקבילים כמה שיותר גבוה, שנייה עצירה וירידה איטית', 'The first step of a press to handstand: arms stay straight.'),
  ('pike_pushup', 'Pike Push-up', 'שכיבת סמיכה בפייק', 'dips', 'reps', 'front_shoulder', '{triceps,upper_back}', '{shoulder,wrist,neck}', '{}', 4, 'Hips high, head lowers to a point in front of the hands, press back to straight arms.', 'אגן גבוה, הראש יורד לנקודה לפני הידיים, דחיפה חזרה ליישור', 'The road to the handstand push-up.'),
  ('elevated_pike_pushup', 'Elevated Pike Push-up', 'פייק עם רגליים מוגבהות', 'dips', 'reps', 'front_shoulder', '{triceps,upper_back}', '{shoulder,wrist,neck}', '{bench}', 6, 'Feet on a bench, hips over the shoulders, head lowers in front of the hands, press back up.', 'רגליים על ספסל, אגן מעל הכתפיים, הראש יורד לפני הידיים, דחיפה חזרה', 'Closer to vertical = harder.'),
  ('plank', 'Plank', 'פלאנק', 'pushups', 'seconds', 'abs', '{obliques,front_shoulder}', '{shoulder,lower_back}', '{}', 1, 'Forearms on the floor, body in one straight line, glutes squeezed.', 'אמות על הרצפה, גוף בקו ישר אחד, ישבן מכווץ', 'Do not let the hips sag or pike.'),
  ('wide_pushup', 'Wide Push-up', 'שכיבת סמיכה רחבה', 'pushups', 'reps', 'chest', '{front_shoulder,triceps}', '{shoulder,wrist}', '{}', 4, 'Hands wider than the shoulders, chest to a fist above the floor, full lockout.', 'ידיים רחבות מהכתפיים, חזה עד אגרוף מהרצפה, יישור מלא', 'Elbows at about 60° from the body.'),
  ('diamond_pushup', 'Diamond Push-up', 'שכיבת סמיכה יהלום', 'pushups', 'reps', 'triceps', '{chest,front_shoulder}', '{shoulder,elbow,wrist}', '{}', 5, 'Thumbs and index fingers touch under the chest; chest to the hands; full lockout.', 'אגודלים ואצבעות מורות נוגעים מתחת לחזה, חזה עד הידיים, יישור מלא', 'Builds the triceps for dips.'),
  ('decline_pushup', 'Decline Push-up', 'שכיבת סמיכה ברגליים מוגבהות', 'pushups', 'reps', 'chest', '{front_shoulder,triceps}', '{shoulder,wrist}', '{bench}', 5, 'Feet on a bench, body straight, chest to a fist above the floor, full lockout.', 'רגליים על ספסל, גוף ישר, חזה עד אגרוף מהרצפה, יישור מלא', 'More shoulder work than a regular push-up.'),
  ('archer_pushup', 'Archer Push-up', 'שכיבת סמיכה קשת', 'pushups', 'reps_per_side', 'chest', '{triceps,front_shoulder}', '{shoulder,elbow,wrist}', '{}', 7, 'Wide hands; lower toward one hand while the other arm stays straight.', 'ידיים רחבות, ירידה לכיוון יד אחת בזמן שהיד השנייה נשארת ישרה', 'The step toward a one-arm push-up.'),
  ('pseudo_planche_pushup', 'Pseudo Planche Push-up', 'שכיבת סמיכה פסאודו פלאנץ׳', 'pushups', 'reps', 'front_shoulder', '{chest,triceps,abs}', '{shoulder,wrist}', '{}', 7, 'Hands by the waist, fingers turned out, shoulders leaning past the hands; full push-up.', 'ידיים ליד המותניים, אצבעות מופנות החוצה, כתפיים נוטות מעבר לידיים, שכיבת סמיכה מלאה', 'More lean = harder. Warm the wrists first.'),
  ('wall_sit', 'Wall Sit', 'ישיבה על הקיר', 'squats', 'seconds', 'quads', '{glutes}', '{knee}', '{}', 1, 'Back on the wall, thighs parallel to the floor, knees over the ankles.', 'גב צמוד לקיר, ירכיים מקבילות לרצפה, ברכיים מעל הקרסוליים', 'Breathe and hold still.'),
  ('glute_bridge_single', 'Single-leg Glute Bridge', 'גשר ישבן על רגל אחת', 'squats', 'reps_per_side', 'glutes', '{hamstrings}', '{hip,lower_back}', '{}', 2, 'One foot on the floor, push the hips up to a straight line, pause, lower slowly.', 'רגל אחת על הרצפה, דחיפת האגן לקו ישר, עצירה וירידה איטית', 'Keep the pelvis level.'),
  ('reverse_lunge', 'Reverse Lunge', 'לאנג׳ לאחור', 'squats', 'reps_per_side', 'quads', '{glutes,hamstrings}', '{knee,hip}', '{}', 3, 'Step back, back knee close to the floor, front shin vertical, stand up through the front heel.', 'צעד לאחור, ברך אחורית קרובה לרצפה, שוק קדמית ישרה, קימה דרך העקב הקדמי', 'Torso tall.'),
  ('cossack_squat', 'Cossack Squat', 'סקוואט קוזאקי', 'squats', 'reps_per_side', 'quads', '{glutes,hamstrings}', '{knee,hip,ankle}', '{}', 5, 'Wide stance; sit down over one leg while the other stays straight, toes up.', 'עמידה רחבה, ירידה על רגל אחת בזמן שהשנייה ישרה עם אצבעות למעלה', 'Heel of the bent leg stays down.'),
  ('jump_squat', 'Jump Squat', 'סקוואט קפיצה', 'squats', 'reps', 'quads', '{glutes,calves}', '{knee,hip,ankle}', '{}', 4, 'Squat to parallel and jump as high as you can; land softly into the next rep.', 'סקוואט עד מקביל וקפיצה גבוהה, נחיתה רכה ישר לחזרה הבאה', 'Quality over speed.'),
  ('shrimp_squat', 'Shrimp Squat', 'סקוואט שרימפ', 'squats', 'reps_per_side', 'quads', '{glutes}', '{knee,hip,ankle}', '{}', 7, 'Hold the back foot behind you; lower until the back knee touches the floor; stand up.', 'אחיזת כף הרגל האחורית מאחור, ירידה עד שהברך האחורית נוגעת ברצפה, קימה', 'Lean forward for balance.'),
  ('box_pistol', 'Pistol to Bench', 'פיסטול לספסל', 'squats', 'reps_per_side', 'quads', '{glutes,hamstrings}', '{knee,hip,ankle}', '{bench}', 6, 'On one leg, the other straight in front, sit down to a bench and stand up without pushing off.', 'על רגל אחת כשהשנייה ישרה קדימה, ישיבה לספסל וקימה בלי דחיפה', 'Lower the bench as you get stronger.'),
  ('single_leg_calf_raise', 'Single-leg Calf Raise', 'הרמת עקב על רגל אחת', 'squats', 'reps_per_side', 'calves', '{}', '{ankle}', '{}', 2, 'On one leg, rise to the toes as high as possible, lower slowly.', 'על רגל אחת, עלייה על הבהונות כמה שיותר גבוה, ירידה איטית', 'Use a wall for balance only.')
on conflict (id) do update set name = excluded.name, name_he = excluded.name_he, goal_id = excluded.goal_id, measure_type = excluded.measure_type,
  primary_muscle = excluded.primary_muscle, secondary_muscles = excluded.secondary_muscles, body_areas = excluded.body_areas, equipment = excluded.equipment,
  difficulty = excluded.difficulty, standard = excluded.standard, standard_he = excluded.standard_he, tips = excluded.tips;

-- Accessories per goal: stages, unlock by today's main value, sets x range, rest, first-time share of main
-- (joined to exercises: on a fresh database the base exercises arrive later with the seed)
insert into public.goal_accessories (goal_id, exercise_id, min_stage, max_stage, min_main, max_main, sets, target_min, target_max, rest_seconds, scale, sort_order)
select v.* from (values
  ('pullups', 'dead_hang', 1, 3::smallint, null::smallint, null::smallint, 3, 15, 60, 60, null::numeric, 0),
  ('pullups', 'australian_row', 3, 4::smallint, null::smallint, 10::smallint, 3, 6, 15, 90, null::numeric, 1),
  ('pullups', 'negative_pullup', 4, 4::smallint, null::smallint, 5::smallint, 3, 3, 6, 120, null::numeric, 2),
  ('pullups', 'hanging_knee_raise', 3, 4::smallint, null::smallint, 10::smallint, 3, 8, 15, 60, null::numeric, 3),
  ('pullups', 'chinup', 4, null::smallint, null::smallint, null::smallint, 3, 2, 20, 120, 1.0::numeric, 4),
  ('pullups', 'wide_pullup', 4, null::smallint, 4::smallint, null::smallint, 3, 2, 15, 120, 0.75::numeric, 5),
  ('pullups', 'commando_pullup', 4, null::smallint, 5::smallint, null::smallint, 3, 2, 15, 120, 0.8::numeric, 6),
  ('pullups', 'hanging_leg_raise', 4, null::smallint, 6::smallint, null::smallint, 3, 5, 15, 75, null::numeric, 7),
  ('pullups', 'l_sit_pullup', 4, null::smallint, 6::smallint, null::smallint, 3, 2, 12, 120, 0.5::numeric, 8),
  ('pullups', 'chest_to_bar_pullup', 4, null::smallint, 8::smallint, null::smallint, 3, 2, 10, 150, 0.5::numeric, 9),
  ('pullups', 'archer_pullup', 4, null::smallint, 10::smallint, null::smallint, 3, 2, 8, 150, 0.3::numeric, 10),
  ('dips', 'bar_support_hold', 1, 2::smallint, null::smallint, null::smallint, 3, 10, 45, 60, null::numeric, 11),
  ('dips', 'bench_dip', 2, 2::smallint, null::smallint, null::smallint, 3, 8, 15, 60, null::numeric, 12),
  ('dips', 'tuck_hold_bars', 2, 3::smallint, null::smallint, 10::smallint, 3, 5, 20, 60, null::numeric, 13),
  ('dips', 'pike_pushup', 2, null::smallint, null::smallint, 12::smallint, 3, 4, 15, 90, null::numeric, 14),
  ('dips', 'straight_bar_dip', 3, null::smallint, 6::smallint, null::smallint, 3, 2, 15, 120, 0.7::numeric, 15),
  ('dips', 'ring_dip', 3, null::smallint, 8::smallint, null::smallint, 3, 2, 12, 120, 0.5::numeric, 16),
  ('dips', 'l_sit_bars', 3, null::smallint, 8::smallint, null::smallint, 3, 5, 30, 75, null::numeric, 17),
  ('dips', 'bar_hip_lift', 3, null::smallint, 10::smallint, null::smallint, 3, 2, 8, 90, null::numeric, 18),
  ('dips', 'elevated_pike_pushup', 3, null::smallint, 12::smallint, null::smallint, 3, 3, 12, 120, 0.4::numeric, 19),
  ('pushups', 'plank', 1, 2::smallint, null::smallint, null::smallint, 3, 20, 60, 60, null::numeric, 20),
  ('pushups', 'wide_pushup', 3, null::smallint, null::smallint, null::smallint, 3, 3, 25, 90, 0.9::numeric, 21),
  ('pushups', 'diamond_pushup', 3, null::smallint, 6::smallint, null::smallint, 3, 3, 20, 90, 0.6::numeric, 22),
  ('pushups', 'pike_pushup', 3, null::smallint, 8::smallint, null::smallint, 3, 3, 15, 90, 0.5::numeric, 23),
  ('pushups', 'decline_pushup', 3, null::smallint, 10::smallint, null::smallint, 3, 3, 20, 90, 0.7::numeric, 24),
  ('pushups', 'archer_pushup', 3, null::smallint, 15::smallint, null::smallint, 3, 2, 10, 120, 0.3::numeric, 25),
  ('pushups', 'pseudo_planche_pushup', 3, null::smallint, 15::smallint, null::smallint, 3, 2, 12, 120, 0.4::numeric, 26),
  ('squats', 'wall_sit', 1, 2::smallint, null::smallint, null::smallint, 3, 20, 60, 60, null::numeric, 27),
  ('squats', 'glute_bridge_single', 1, null::smallint, null::smallint, null::smallint, 3, 8, 15, 60, null::numeric, 28),
  ('squats', 'single_leg_calf_raise', 1, null::smallint, null::smallint, null::smallint, 3, 10, 20, 45, null::numeric, 29),
  ('squats', 'reverse_lunge', 2, null::smallint, null::smallint, null::smallint, 3, 6, 15, 75, null::numeric, 30),
  ('squats', 'jump_squat', 2, null::smallint, 15::smallint, null::smallint, 3, 5, 15, 75, null::numeric, 31),
  ('squats', 'cossack_squat', 2, null::smallint, 10::smallint, null::smallint, 3, 4, 12, 75, null::numeric, 32),
  ('squats', 'shrimp_squat', 3, null::smallint, 8::smallint, null::smallint, 3, 2, 10, 90, null::numeric, 33),
  ('squats', 'box_pistol', 3, null::smallint, 10::smallint, null::smallint, 3, 2, 10, 90, null::numeric, 34)
) as v (goal_id, exercise_id, min_stage, max_stage, min_main, max_main, sets, target_min, target_max, rest_seconds, scale, sort_order)
join public.exercises e on e.id = v.exercise_id
on conflict (goal_id, exercise_id) do update set min_stage = excluded.min_stage, max_stage = excluded.max_stage, min_main = excluded.min_main,
  max_main = excluded.max_main, sets = excluded.sets, target_min = excluded.target_min, target_max = excluded.target_max,
  rest_seconds = excluded.rest_seconds, scale = excluded.scale, sort_order = excluded.sort_order;
