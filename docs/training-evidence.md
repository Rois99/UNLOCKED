# Training rules and the evidence behind them

Roi's standing rule: every training decision in the code is built on research
and on recommendations of physiologists, coaches and professional bodies. This
file maps each rule in `lib/training/` to its source. When a rule changes,
update its line here.

| Rule (code) | What the app does | Evidence |
|---|---|---|
| Weekly split by days (`split.ts` `resolveSplit`) | 2-3 days: full body with a rotating focus. 4 days: upper/lower. 5+: push/pull/legs. | ACSM position stand 2009: novices 2-3 days/week, intermediate 3-4, advanced 4-5, with splits as frequency grows ([PubMed 19204579](https://pubmed.ncbi.nlm.nih.gov/19204579/)). With equal volume, frequency has negligible effect on growth (Pelland et al. 2024, [SportRxiv 460](https://sportrxiv.org/index.php/server/preprint/view/460)), so the split is chosen for fit and recovery. |
| Skill practice on off days (`goalRole` = practice, 2 sets) | In full-body weeks, every goal shows up short on its off days. | Strength gains rise with frequency, unlike growth (Pelland et al. 2024). Skills like pull-ups and dips count as strength. |
| Focus sets up to 5 (`FOCUS_MAX_SETS`) | The day's focus goal gets 4-5 sets. | Weekly sets drive growth and strength with diminishing returns (Pelland et al. 2024; Schoenfeld, Ogborn & Krieger 2017, [PubMed 27433992](https://pubmed.ncbi.nlm.nih.gov/27433992/)). |
| Per-session cap of 10 sets per muscle (`MAX_SETS_PER_MUSCLE`) | Accessories stop adding sets to a muscle past 10 in one session. | Past ~11 fractional sets per muscle per session, more sets add little growth (Remmert, Pelland et al. 2025, [SportRxiv 537](https://sportrxiv.org/index.php/server/preprint/view/537)). |
| Merged workout (`plan.ts` `merged`) | Two days' focus in one session, one set less per focus exercise, +2 accessory slots. | Same weekly volume keeps the result (Pelland et al. 2024). The per-session cap above still holds. |
| Weekly targets for extra workouts (`extra.ts` `weeklyTarget`) | 10 sets/week per pattern, 14 when the user has a goal there. | About 10+ weekly sets per muscle for growth (Schoenfeld et al. 2017), with diminishing returns beyond (Pelland et al. 2024). |
| Extra workout avoids today's and tomorrow's muscles (`rankExtras`) | Muscles worked hard today, or the next workout's focus, rank low. | ACSM 2009: 48 h before training the same muscle group hard again. |
| Rest times (`stage.rest_seconds`, `MIN_REST` 45 s) | Hypertrophy work rests 1-2 min; weight loss shortens rest to 75%, never below 45 s. | ACSM 2009: 1-2 min for hypertrophy, 2-3 min for heavy multi-joint work. Rest under 60 s costs a little growth (Singer et al. 2024, [Frontiers](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full)). |
| Load progression (`styles.ts` `nextLoad`) | Double progression: reps to the top of the range, then more weight and reps back down. | ACSM 2009: raise the load 2-10% when 1-2 reps over the target are possible. Dumbbell jumps are bigger than 10%, so the reps go back to the bottom of the range. |
| Hypertrophy rep ranges (gym defaults 8-12) | Weighted accessories use 8-12 reps. | ACSM 2009: 6-12 RM emphasis for hypertrophy. |
| Start weights from bodyweight numbers (`loads.ts`) | Estimated 1RM from the user's best pull-up, dip, push-up and squat sets (Epley), times biomechanical shares, then 20% off and snapped to owned dumbbells. | Push-up ≈ 64% of body weight (Ebben et al. 2011, [PDF](https://bretcontreras.com/wp-content/uploads/The-Biomechanics-of-the-Push-up-Implications-for-Resistance-Training-Programs.pdf)). Dumbbell vs barbell press loads (Saeterbakken et al., [Springer](https://link.springer.com/article/10.1007/s00421-020-04476-5)). Rep-based 1RM equations lose accuracy at high reps, so reps are capped at 15 and a 20% first-time margin is used. |
| Tabata (`styles.ts` `TABATA`) | 8 × 20 s work / 10 s rest, at most once a week, recommended for weight loss. | Tabata et al. 1996 protocol. HIIT counts toward vigorous activity in the ACSM guidelines; once a week keeps it from eating into strength-day recovery. |

Open: a coach or physiologist should sign off on the exercise content and
the numbers above before a wider launch.
| Supersets (`supersets.ts`) | Optional per workout (not Tabata). Two exercises back to back, then one rest; pairs need different primary muscles and patterns, push+pull scored best. Rest after a pair = the longer of the two rests. | Zhang, Weakley et al. 2025, Sports Medicine meta-analysis: supersets cut session time by about a third with similar volume load and adaptations, at a higher perceived effort. Agonist-antagonist pairs keep reps (Robbins et al. 2010); same-muscle pairs lose volume, so they are never paired. |
| Station rule (`supersets.ts` `stationOf`) | Pairs only at the same spot: bar/dip-bar/rings together, bench/barbell together; floor and handheld-dumbbell work fits anywhere. 15 s switch time counted. | Practical: the time gain of a superset disappears if you walk between stations, so pairs that need moving are not offered. |
