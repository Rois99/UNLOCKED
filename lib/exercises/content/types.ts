import type { Muscle } from '@/lib/training/muscles';
import type { L, Pattern } from '../muscles';

export type Role = 'primary' | 'secondary' | 'stabilizer';

/** Everything the "about the exercise" screen says about one exercise. */
export type Info = {
  pattern:  Pattern;
  intro:    L;
  /** Muscle, its role, and optionally its job in this exercise (else the pattern's). */
  muscles:  [Muscle, Role, L?][];
  /** Four steps, matching the four drawn poses. */
  steps:    [L, L, L, L];
  /** Common mistake and its fix. */
  mistakes: [L, L][];
  /** Three things to remember in the set: a short title and a line. */
  cues:     [L, L][];
  breath:   L;
};

export { l } from '../muscles';
