-- =============================================================================
-- Workout styles, general goals, gym exercises and Tabata.
-- Migration: 20261214000000_styles_goals_gym_tabata
--
--  - exercises.category  : calisthenics | gym | yoga | cardio (yoga: later)
--  - exercises.loaded    : the exercise is done with an external weight (bench
--                          press yes, pull-up no); start_weight / weight_step
--                          drive the automatic load increase (kg)
--  - workout_sets        : planned_weight / actual_weight (kg) per set
--  - workouts.kind       : regular | tabata; workouts.style: the variant picked
--  - workout_exercises.role adds 'extra' (from the general goal: core, legs)
--    and 'tabata' (a 20 s work / 10 s rest block of 8 rounds)
--  - training_prefs      : the user's default style and general goal
--  - exercise_pools      : exercise lists that are not tied to a skill goal
--                          (tabata, core for abs, legs_burn for weight loss)
--
-- Content is PLACEHOLDER, researched but not signed off by the coach.
-- Safe to run more than once. Requires the earlier migrations
-- (20261212000001_goal_accessories in particular).
-- =============================================================================

-- ── Exercises: category and load ─────────────────────────────────────────────
alter table public.exercises add column if not exists category text not null default 'calisthenics';
alter table public.exercises drop constraint if exists exercises_category_check;
alter table public.exercises add constraint exercises_category_check check (category in ('calisthenics', 'gym', 'yoga', 'cardio'));
alter table public.exercises add column if not exists loaded       boolean not null default false;
alter table public.exercises add column if not exists start_weight numeric(5, 1) check (start_weight >= 0);
alter table public.exercises add column if not exists weight_step  numeric(4, 1) check (weight_step > 0);

-- ── Sets: weight in kg ───────────────────────────────────────────────────────
alter table public.workout_sets add column if not exists planned_weight numeric(5, 1) check (planned_weight >= 0);
alter table public.workout_sets add column if not exists actual_weight  numeric(5, 1) check (actual_weight >= 0);

-- ── Workouts: kind and style ─────────────────────────────────────────────────
alter table public.workouts add column if not exists kind text not null default 'regular';
alter table public.workouts drop constraint if exists workouts_kind_check;
alter table public.workouts add constraint workouts_kind_check check (kind in ('regular', 'tabata'));
alter table public.workouts add column if not exists style text;

-- ── Workout rows: new roles ──────────────────────────────────────────────────
alter table public.workout_exercises drop constraint if exists workout_exercises_role_check;
alter table public.workout_exercises add constraint workout_exercises_role_check check (role in ('main', 'accessory', 'extra', 'tabata'));

-- ── User: style and general goal ─────────────────────────────────────────────
create table if not exists public.training_prefs (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  style      text not null default 'calisthenics' check (style in ('calisthenics', 'gym', 'mixed')),
  body_goal  text check (body_goal in ('general', 'lose_weight', 'abs', 'gain_mass')),
  updated_at timestamptz not null default now()
);
alter table public.training_prefs enable row level security;
drop policy if exists "training_prefs: own" on public.training_prefs;
create policy "training_prefs: own" on public.training_prefs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Content: pools not tied to a skill goal ──────────────────────────────────
create table if not exists public.exercise_pools (
  pool          text not null check (pool in ('tabata', 'core', 'legs_burn')),
  exercise_id   text not null references public.exercises (id) on delete cascade,
  sets          smallint not null check (sets between 1 and 10),
  target_min    smallint not null check (target_min >= 1),
  target_max    smallint not null,
  rest_seconds  smallint not null,
  sort_order    smallint not null default 0,
  primary key (pool, exercise_id),
  check (target_max >= target_min)
);
alter table public.exercise_pools enable row level security;
drop policy if exists "exercise_pools: read all" on public.exercise_pools;
create policy "exercise_pools: read all" on public.exercise_pools for select using (true);

-- ── New exercises ────────────────────────────────────────────────────────────
-- Equipment keys: dumbbells, barbell, kettlebell (at home or anywhere);
-- gym = a full gym, which has all of them. Machines and cables come later.
insert into public.exercises (id, name, name_he, goal_id, category, loaded, start_weight, weight_step, measure_type, primary_muscle, secondary_muscles, body_areas, equipment, difficulty, standard, standard_he, tips) values
  -- dumbbells: push (weight is per hand)
  ('dumbbell_bench_press', 'Dumbbell Bench Press', 'לחיצת חזה במשקולות', 'pushups', 'gym', true, 8, 1, 'reps', 'chest', '{triceps,front_shoulder}', '{shoulder,elbow,wrist}', '{dumbbells,bench}', 4, 'Weight is per hand. Lower the dumbbells beside the chest, press up until the arms are straight.', 'המשקל לכל יד. הורדת המשקולות לצד החזה ודחיפה עד יישור הידיים', 'Elbows about 45° from the body.'),
  ('incline_dumbbell_press', 'Incline Dumbbell Press', 'לחיצת חזה בשיפוע במשקולות', 'pushups', 'gym', true, 6, 1, 'reps', 'chest', '{front_shoulder,triceps}', '{shoulder,elbow,wrist}', '{dumbbells,bench}', 5, 'Weight is per hand. Bench at about 30°; lower to the upper chest, press up.', 'המשקל לכל יד. ספסל בשיפוע של כ־30°, הורדה לחזה העליון ודחיפה למעלה', 'Works the upper chest.'),
  ('dumbbell_floor_press', 'Dumbbell Floor Press', 'לחיצת חזה מהרצפה במשקולות', 'pushups', 'gym', true, 8, 1, 'reps', 'chest', '{triceps}', '{shoulder,elbow,wrist}', '{dumbbells}', 3, 'Weight is per hand. Lying on the floor, lower until the upper arms touch the floor, press up.', 'המשקל לכל יד. בשכיבה על הרצפה, ירידה עד שהזרועות נוגעות ברצפה ודחיפה למעלה', 'No bench needed; easy on the shoulders.'),
  ('dumbbell_fly', 'Dumbbell Fly', 'פרפר במשקולות', 'pushups', 'gym', true, 4, 1, 'reps', 'chest', '{front_shoulder}', '{shoulder,elbow}', '{dumbbells,bench}', 3, 'Weight is per hand. Arms slightly bent, open wide until a stretch in the chest, bring back over the chest.', 'המשקל לכל יד. ידיים מעט כפופות, פתיחה לצדדים עד מתיחה בחזה וחזרה מעל החזה', 'Light weight, slow stretch.'),
  ('dumbbell_shoulder_press', 'Dumbbell Shoulder Press', 'לחיצת כתפיים במשקולות', 'dips', 'gym', true, 6, 1, 'reps', 'front_shoulder', '{triceps}', '{shoulder,elbow,wrist}', '{dumbbells}', 4, 'Weight is per hand. From shoulder height press both dumbbells overhead to straight arms.', 'המשקל לכל יד. מגובה הכתפיים דחיפת שתי המשקולות מעל הראש ליישור ידיים', 'Ribs down, no leaning back.'),
  ('lateral_raise', 'Lateral Raise', 'הרחקת כתפיים במשקולות', 'dips', 'gym', true, 4, 1, 'reps', 'shoulders', '{upper_back}', '{shoulder}', '{dumbbells}', 2, 'Weight is per hand. Raise the dumbbells to the sides up to shoulder height, lower slowly.', 'המשקל לכל יד. הרמת המשקולות לצדדים עד גובה הכתפיים וירידה איטית', 'Slight bend in the elbows; lead with the elbows.'),
  ('overhead_triceps_extension', 'Overhead Triceps Extension', 'פשיטת מרפקים מעל הראש', 'dips', 'gym', true, 8, 1, 'reps', 'triceps', '{}', '{elbow,shoulder}', '{dumbbells}', 3, 'Hold one dumbbell with both hands overhead; lower it behind the head, straighten the arms.', 'אחיזת משקולת אחת בשתי ידיים מעל הראש, הורדה מאחורי הראש ויישור הידיים', 'Elbows point forward and stay close.'),
  -- dumbbells: pull
  ('dumbbell_row', 'One-arm Dumbbell Row', 'חתירה במשקולת ביד אחת', 'pullups', 'gym', true, 10, 2, 'reps_per_side', 'lats', '{upper_back,biceps}', '{shoulder,elbow}', '{dumbbells,bench}', 3, 'Hand and knee on the bench; pull the dumbbell to the hip, lower to a full stretch.', 'יד וברך על הספסל, משיכת המשקולת לכיוון הירך וירידה למתיחה מלאה', 'Pull the elbow back, not up.'),
  ('dumbbell_pullover', 'Dumbbell Pullover', 'פולאובר במשקולת', 'pullups', 'gym', true, 8, 1, 'reps', 'lats', '{chest,triceps}', '{shoulder}', '{dumbbells,bench}', 3, 'Lying on the bench, one dumbbell over the chest; lower it behind the head with soft elbows, pull back over the chest.', 'בשכיבה על הספסל, משקולת אחת מעל החזה, הורדה מאחורי הראש עם מרפקים רכים וחזרה מעל החזה', 'Feel the stretch in the lats.'),
  ('reverse_fly', 'Dumbbell Reverse Fly', 'פרפר הפוך במשקולות', 'pullups', 'gym', true, 3, 1, 'reps', 'upper_back', '{shoulders}', '{shoulder,lower_back}', '{dumbbells}', 2, 'Weight is per hand. Hinge forward with a flat back; raise the arms to the sides, squeeze the shoulder blades.', 'המשקל לכל יד. הטיה קדימה עם גב ישר, הרמת הידיים לצדדים וקירוב השכמות', 'Good for shoulder health on the bar.'),
  ('dumbbell_curl', 'Dumbbell Curl', 'כפיפת מרפקים במשקולות', 'pullups', 'gym', true, 6, 1, 'reps', 'biceps', '{forearms}', '{elbow}', '{dumbbells}', 2, 'Weight is per hand. Elbows at the sides; curl up, lower slowly to straight arms.', 'המשקל לכל יד. מרפקים צמודים, כפיפה למעלה וירידה איטית ליישור', 'No swinging.'),
  ('hammer_curl', 'Hammer Curl', 'כפיפת פטישים', 'pullups', 'gym', true, 6, 1, 'reps', 'biceps', '{forearms}', '{elbow,wrist}', '{dumbbells}', 2, 'Weight is per hand. Palms facing each other; curl up, lower slowly.', 'המשקל לכל יד. כפות ידיים זו מול זו, כפיפה למעלה וירידה איטית', 'Builds grip for long hangs.'),
  -- dumbbells: legs
  ('goblet_squat', 'Goblet Squat', 'סקוואט גביע', 'squats', 'gym', true, 10, 2, 'reps', 'quads', '{glutes}', '{knee,hip}', '{dumbbells}', 3, 'Hold one dumbbell at the chest; squat deep between the knees, stand up tall.', 'משקולת אחת צמודה לחזה, ירידה עמוקה בין הברכיים וקימה זקופה', 'Elbows inside the knees at the bottom.'),
  ('dumbbell_rdl', 'Dumbbell Romanian Deadlift', 'דדליפט רומני במשקולות', 'squats', 'gym', true, 10, 2, 'reps', 'hamstrings', '{glutes,lower_back}', '{hip,lower_back}', '{dumbbells}', 4, 'Weight is per hand. Knees soft, push the hips back and slide the dumbbells down to mid-shin, stand up.', 'המשקל לכל יד. ברכיים מעט כפופות, דחיפת האגן לאחור והחלקת המשקולות עד אמצע השוק, קימה', 'Flat back; feel the hamstrings stretch.'),
  ('walking_lunge_db', 'Dumbbell Walking Lunge', 'מכרעים בהליכה עם משקולות', 'squats', 'gym', true, 6, 2, 'reps_per_side', 'quads', '{glutes,hamstrings}', '{knee,hip}', '{dumbbells}', 4, 'Weight is per hand. Long step forward, back knee near the floor, step through to the next lunge.', 'המשקל לכל יד. צעד ארוך קדימה, ברך אחורית קרובה לרצפה, ממשיכים לצעד הבא', 'Torso tall.'),
  ('db_bulgarian_split_squat', 'Dumbbell Bulgarian Split Squat', 'סקוואט בולגרי עם משקולות', 'squats', 'gym', true, 6, 2, 'reps_per_side', 'quads', '{glutes}', '{knee,hip}', '{dumbbells,bench}', 5, 'Weight is per hand. Rear foot on the bench, back knee close to the floor, stand up.', 'המשקל לכל יד. רגל אחורית על הספסל, ברך אחורית קרובה לרצפה, קימה', 'Start lighter than you think.'),
  ('db_hip_thrust', 'Dumbbell Hip Thrust', 'דחיקת אגן עם משקולת', 'squats', 'gym', true, 10, 2, 'reps', 'glutes', '{hamstrings}', '{hip,lower_back}', '{dumbbells,bench}', 2, 'Upper back on the bench, one dumbbell on the hips; drive the hips up to a straight line, pause, lower.', 'גב עליון על הספסל, משקולת אחת על האגן, דחיפת האגן לקו ישר, עצירה וירידה', 'Chin tucked, ribs down.'),
  ('kettlebell_swing', 'Kettlebell Swing', 'סווינג קטלבל', 'squats', 'gym', true, 12, 4, 'reps', 'glutes', '{hamstrings,lower_back,front_shoulder}', '{hip,lower_back}', '{kettlebell}', 4, 'Hinge and snap the hips forward so the bell floats to chest height; arms stay loose.', 'כיפוף מהאגן ודחיפה חדה קדימה כך שהקטלבל עולה לגובה החזה, הידיים רפויות', 'The hips do the work, not the arms.'),
  -- barbell (a bar with plates; the full gym has one too). No machines yet.
  ('barbell_bench_press', 'Barbell Bench Press', 'לחיצת חזה במוט', 'pushups', 'gym', true, 20, 2.5, 'reps', 'chest', '{triceps,front_shoulder}', '{shoulder,elbow,wrist}', '{barbell,bench}', 5, 'Lie on the bench, feet on the floor; lower the bar to the lower chest and press to straight arms.', 'שכיבה על הספסל, רגליים על הרצפה, הורדת המוט לחזה התחתון ודחיפה ליישור ידיים', 'Use a spotter or safety bars near your limit.'),
  ('close_grip_bench_press', 'Close-grip Bench Press', 'לחיצת חזה באחיזה צרה', 'dips', 'gym', true, 20, 2.5, 'reps', 'triceps', '{chest,front_shoulder}', '{shoulder,elbow,wrist}', '{barbell,bench}', 5, 'Hands shoulder width; lower the bar to the lower chest with elbows close to the body, press up.', 'ידיים ברוחב כתפיים, הורדת המוט לחזה התחתון עם מרפקים צמודים, דחיפה למעלה', 'Direct strength for dips.'),
  ('overhead_press', 'Overhead Press', 'לחיצת כתפיים במוט', 'dips', 'gym', true, 20, 2.5, 'reps', 'front_shoulder', '{triceps,upper_back}', '{shoulder,elbow,wrist,lower_back}', '{barbell}', 6, 'Standing, bar on the front shoulders; press overhead to straight arms, head through at the top.', 'בעמידה, מוט על הכתפיים הקדמיות, דחיפה מעל הראש ליישור ידיים, הראש עובר קדימה למעלה', 'Squeeze glutes and abs so the lower back does not arch.'),
  ('barbell_row', 'Barbell Row', 'חתירה במוט', 'pullups', 'gym', true, 30, 2.5, 'reps', 'upper_back', '{lats,biceps,lower_back}', '{shoulder,elbow,lower_back}', '{barbell}', 6, 'Hinge forward with a flat back; pull the bar to the lower ribs, lower to straight arms.', 'הטיה קדימה עם גב ישר, משיכת המוט לצלעות התחתונות, ירידה ליישור ידיים', 'Keep the back flat the whole set.'),
  ('romanian_deadlift', 'Romanian Deadlift', 'דדליפט רומני במוט', 'squats', 'gym', true, 30, 2.5, 'reps', 'hamstrings', '{glutes,lower_back}', '{hip,lower_back}', '{barbell}', 5, 'Knees soft, push the hips back and slide the bar down the thighs to mid-shin, stand up.', 'ברכיים מעט כפופות, דחיפת האגן לאחור והחלקת המוט על הירכיים עד אמצע השוק, קימה', 'Flat back; feel the stretch in the hamstrings.'),
  ('deadlift', 'Deadlift', 'דדליפט', 'squats', 'gym', true, 40, 5, 'reps', 'glutes', '{hamstrings,lower_back,quads,upper_back}', '{hip,lower_back,knee}', '{barbell}', 7, 'Bar over the mid-foot; flat back, push the floor away until standing tall, lower the same way.', 'מוט מעל אמצע כף הרגל, גב ישר, דחיפת הרצפה עד עמידה זקופה, ירידה באותה דרך', 'Learn it light first; never round the back.'),
  ('hip_thrust', 'Barbell Hip Thrust', 'דחיקת אגן עם מוט', 'squats', 'gym', true, 30, 5, 'reps', 'glutes', '{hamstrings}', '{hip,lower_back}', '{barbell,bench}', 3, 'Upper back on the bench, bar on the hips; drive the hips up to a straight line, pause, lower.', 'גב עליון על הספסל, מוט על האגן, דחיפת האגן לקו ישר, עצירה וירידה', 'Pad the bar.'),
  -- bodyweight: conditioning and core (Tabata, abs, weight loss)
  ('burpee', 'Burpee', 'ברפי', null, 'calisthenics', false, null, null, 'reps', 'quads', '{chest,front_shoulder,abs}', '{knee,shoulder,wrist}', '{}', 4, 'Squat, hands down, jump the feet back to a plank, jump them in, jump up with arms overhead.', 'ירידה לסקוואט, ידיים לרצפה, קפיצה לפלאנק, חזרה עם הרגליים וקפיצה למעלה עם ידיים מעל הראש', 'Scale it: step back instead of jumping.'),
  ('mountain_climber', 'Mountain Climber', 'מטפס הרים', null, 'calisthenics', false, null, null, 'seconds', 'abs', '{front_shoulder,quads}', '{shoulder,wrist,hip}', '{}', 3, 'Plank on straight arms; drive the knees to the chest one after the other, fast.', 'פלאנק על ידיים ישרות, הבאת הברכיים לחזה לסירוגין בקצב מהיר', 'Hips stay low.'),
  ('high_knees', 'High Knees', 'ריצה במקום עם ברכיים גבוהות', null, 'calisthenics', false, null, null, 'seconds', 'quads', '{calves,abs}', '{knee,ankle}', '{}', 2, 'Run on the spot bringing the knees to hip height, light on the balls of the feet.', 'ריצה במקום עם ברכיים עד גובה האגן, נחיתה קלה על כריות כף הרגל', 'Pump the arms.'),
  ('jumping_jack', 'Jumping Jack', 'קפיצות פיסוק', null, 'calisthenics', false, null, null, 'reps', 'calves', '{shoulders,quads}', '{ankle,knee}', '{}', 1, 'Jump the feet wide while the arms go overhead, jump back together.', 'קפיצה לפיסוק עם ידיים מעל הראש וחזרה לרגליים צמודות', 'Land softly.'),
  ('skater_jump', 'Skater Jump', 'קפיצות מחליק', null, 'calisthenics', false, null, null, 'reps_per_side', 'glutes', '{quads,calves}', '{knee,hip,ankle}', '{}', 4, 'Leap sideways onto one leg, the other swings behind; stick the landing, leap back.', 'ניתור הצידה על רגל אחת כשהשנייה חולפת מאחור, נחיתה יציבה וניתור חזרה', 'Bend the landing knee.'),
  ('walking_lunge', 'Walking Lunge', 'מכרעים בהליכה', null, 'calisthenics', false, null, null, 'reps_per_side', 'quads', '{glutes,hamstrings}', '{knee,hip}', '{}', 3, 'Long step forward, back knee near the floor, step through to the next lunge.', 'צעד ארוך קדימה, ברך אחורית קרובה לרצפה, ממשיכים לצעד הבא', 'Front knee over the ankle.'),
  ('step_up', 'Step-up', 'עלייה על ספסל', null, 'calisthenics', false, null, null, 'reps_per_side', 'quads', '{glutes}', '{knee,hip}', '{bench}', 2, 'One foot on the bench; stand up on it without pushing off the back foot, step down slowly.', 'רגל אחת על הספסל, עלייה בלי דחיפה מהרגל האחורית, ירידה איטית', 'The bench must be stable.'),
  ('hollow_hold', 'Hollow Hold', 'החזקת גוף קעור', null, 'calisthenics', false, null, null, 'seconds', 'abs', '{obliques}', '{lower_back}', '{}', 3, 'On the back, lower back pressed to the floor, arms and legs straight and off the floor.', 'על הגב, גב תחתון צמוד לרצפה, ידיים ורגליים ישרות באוויר', 'Bend the knees if the back lifts.'),
  ('dead_bug', 'Dead Bug', 'חיפושית מתה', null, 'calisthenics', false, null, null, 'reps_per_side', 'abs', '{obliques}', '{lower_back}', '{}', 1, 'On the back, arms up, knees at 90°; lower the opposite arm and leg slowly, back stays down.', 'על הגב, ידיים למעלה וברכיים ב־90°, הורדה איטית של יד ורגל נגדיות, הגב נשאר צמוד', 'Breathe out as you lower.'),
  ('bicycle_crunch', 'Bicycle Crunch', 'כפיפות בטן אופניים', null, 'calisthenics', false, null, null, 'reps_per_side', 'obliques', '{abs}', '{neck,lower_back}', '{}', 2, 'Shoulders off the floor; bring the elbow toward the opposite knee while the other leg straightens.', 'כתפיים מורמות, מרפק לכיוון הברך הנגדית בזמן שהרגל השנייה מתיישרת', 'Slow beats fast; do not pull the neck.'),
  ('side_plank', 'Side Plank', 'פלאנק צידי', null, 'calisthenics', false, null, null, 'seconds_per_side', 'obliques', '{abs,glutes}', '{shoulder}', '{}', 2, 'On one forearm, body in a straight line from head to feet, hips up.', 'על אמה אחת, גוף בקו ישר מהראש לרגליים, אגן למעלה', 'Stack the shoulders over the elbow.'),
  ('lying_leg_raise', 'Lying Leg Raise', 'הרמת רגליים בשכיבה', null, 'calisthenics', false, null, null, 'reps', 'abs', '{}', '{lower_back,hip}', '{}', 3, 'On the back, legs straight; raise them to vertical and lower slowly without touching the floor.', 'על הגב עם רגליים ישרות, הרמה עד אנך וירידה איטית בלי לגעת ברצפה', 'Hands under the hips if the back arches.')
on conflict (id) do update set name = excluded.name, name_he = excluded.name_he, goal_id = excluded.goal_id, category = excluded.category,
  loaded = excluded.loaded, start_weight = excluded.start_weight, weight_step = excluded.weight_step, measure_type = excluded.measure_type,
  primary_muscle = excluded.primary_muscle, secondary_muscles = excluded.secondary_muscles, body_areas = excluded.body_areas,
  equipment = excluded.equipment, difficulty = excluded.difficulty, standard = excluded.standard, standard_he = excluded.standard_he, tips = excluded.tips;

-- ── Gym accessories per goal (used by the gym and mixed styles) ──────────────
insert into public.goal_accessories (goal_id, exercise_id, min_stage, max_stage, min_main, max_main, sets, target_min, target_max, rest_seconds, scale, sort_order) values
  ('pullups', 'dumbbell_row',               1, null, null, null, 3, 8, 12, 75, null, 100),
  ('pullups', 'dumbbell_curl',              1, null, null, null, 3, 8, 12, 60, null, 101),
  ('pullups', 'hammer_curl',                1, null, null, null, 3, 8, 12, 60, null, 102),
  ('pullups', 'reverse_fly',                1, null, null, null, 3, 12, 15, 60, null, 103),
  ('pullups', 'dumbbell_pullover',          2, null, null, null, 3, 10, 15, 60, null, 104),
  ('pullups', 'barbell_row',                3, null, null, null, 3, 6, 10, 120, null, 105),
  ('dips',    'dumbbell_shoulder_press',    1, null, null, null, 3, 8, 12, 90, null, 110),
  ('dips',    'overhead_triceps_extension', 1, null, null, null, 3, 10, 15, 60, null, 111),
  ('dips',    'lateral_raise',              1, null, null, null, 3, 12, 15, 45, null, 112),
  ('dips',    'close_grip_bench_press',     2, null, null, null, 3, 6, 10, 120, null, 113),
  ('dips',    'overhead_press',             3, null, null, null, 3, 5, 8, 120, null, 114),
  ('pushups', 'dumbbell_bench_press',       1, null, null, null, 3, 8, 12, 90, null, 120),
  ('pushups', 'dumbbell_floor_press',       1, null, null, null, 3, 8, 12, 90, null, 121),
  ('pushups', 'incline_dumbbell_press',     1, null, null, null, 3, 8, 12, 90, null, 122),
  ('pushups', 'dumbbell_fly',               1, null, null, null, 3, 10, 15, 60, null, 123),
  ('pushups', 'barbell_bench_press',        2, null, null, null, 3, 5, 10, 150, null, 124),
  ('squats',  'goblet_squat',               1, null, null, null, 3, 8, 15, 75, null, 130),
  ('squats',  'db_hip_thrust',              1, null, null, null, 3, 10, 15, 75, null, 131),
  ('squats',  'dumbbell_rdl',               1, null, null, null, 3, 8, 12, 90, null, 132),
  ('squats',  'walking_lunge_db',           2, null, null, null, 3, 8, 12, 75, null, 133),
  ('squats',  'db_bulgarian_split_squat',   2, null, null, null, 3, 6, 10, 90, null, 134),
  ('squats',  'kettlebell_swing',           2, null, null, null, 3, 12, 20, 60, null, 135),
  ('squats',  'romanian_deadlift',          2, null, null, null, 3, 6, 10, 120, null, 136),
  ('squats',  'hip_thrust',                 2, null, null, null, 3, 8, 12, 90, null, 137),
  ('squats',  'deadlift',                   4, null, null, null, 3, 3, 6, 180, null, 138)
on conflict (goal_id, exercise_id) do update set min_stage = excluded.min_stage, max_stage = excluded.max_stage, min_main = excluded.min_main,
  max_main = excluded.max_main, sets = excluded.sets, target_min = excluded.target_min, target_max = excluded.target_max,
  rest_seconds = excluded.rest_seconds, scale = excluded.scale, sort_order = excluded.sort_order;

-- ── Pools ────────────────────────────────────────────────────────────────────
-- tabata: one block = 8 rounds of 20 s work / 10 s rest.
-- core: abs goal, one or two per workout. legs_burn: weight loss, extra leg work.
insert into public.exercise_pools (pool, exercise_id, sets, target_min, target_max, rest_seconds, sort_order)
select v.* from (values
  ('tabata', 'burpee',            8::smallint, 20::smallint, 20::smallint, 10::smallint, 0::smallint),
  ('tabata', 'jump_squat',        8, 20, 20, 10, 1),
  ('tabata', 'mountain_climber',  8, 20, 20, 10, 2),
  ('tabata', 'high_knees',        8, 20, 20, 10, 3),
  ('tabata', 'pushup',            8, 20, 20, 10, 4),
  ('tabata', 'skater_jump',       8, 20, 20, 10, 5),
  ('tabata', 'jumping_jack',      8, 20, 20, 10, 6),
  ('tabata', 'bodyweight_squat',  8, 20, 20, 10, 7),
  ('tabata', 'reverse_lunge',     8, 20, 20, 10, 8),
  ('tabata', 'bicycle_crunch',    8, 20, 20, 10, 9),
  ('tabata', 'kettlebell_swing',  8, 20, 20, 10, 10),
  ('core', 'plank',               3, 20, 60, 45, 0),
  ('core', 'dead_bug',            3, 6, 12, 45, 1),
  ('core', 'hollow_hold',         3, 15, 40, 45, 2),
  ('core', 'bicycle_crunch',      3, 10, 20, 45, 3),
  ('core', 'side_plank',          3, 15, 45, 45, 4),
  ('core', 'lying_leg_raise',     3, 8, 15, 45, 5),
  ('core', 'hanging_knee_raise',  3, 8, 15, 60, 6),
  ('core', 'mountain_climber',    3, 20, 40, 45, 7),
  ('core', 'hanging_leg_raise',   3, 5, 12, 60, 8),
  ('core', 'l_sit_bars',          3, 5, 20, 60, 9),
  ('legs_burn', 'bodyweight_squat', 3, 15, 25, 45, 0),
  ('legs_burn', 'reverse_lunge',    3, 8, 15, 45, 1),
  ('legs_burn', 'walking_lunge',    3, 8, 15, 45, 2),
  ('legs_burn', 'jump_squat',       3, 8, 15, 60, 3),
  ('legs_burn', 'step_up',          3, 8, 15, 45, 4),
  ('legs_burn', 'skater_jump',      3, 8, 15, 45, 5),
  ('legs_burn', 'goblet_squat',     3, 12, 20, 60, 6),
  ('legs_burn', 'kettlebell_swing', 3, 15, 25, 60, 7),
  ('legs_burn', 'walking_lunge_db', 3, 10, 15, 60, 8),
  ('legs_burn', 'dumbbell_rdl',     3, 10, 15, 60, 9)
) as v (pool, exercise_id, sets, target_min, target_max, rest_seconds, sort_order)
join public.exercises e on e.id = v.exercise_id
on conflict (pool, exercise_id) do update set sets = excluded.sets, target_min = excluded.target_min, target_max = excluded.target_max,
  rest_seconds = excluded.rest_seconds, sort_order = excluded.sort_order;
