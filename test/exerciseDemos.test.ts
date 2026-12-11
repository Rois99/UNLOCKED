import { describe, expect, it } from 'vitest';
import { DEMOS, cycleSeconds, demoFor } from '@/lib/exercises/demos';
import { ik, LEN, solve } from '@/lib/exercises/figure';
import { sample } from '@/lib/exercises/timeline';
import { guideFor, INFO } from '@/lib/exercises/library';
import { EXERCISE_NAMES } from '@/lib/exercises/names';
import { feedback } from '@/lib/exercises/feedback';
import { dictionaries } from '@/lib/i18n/dictionaries';

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('inverse kinematics', () => {
  it('keeps bone lengths and reaches a reachable target', () => {
    const { joint, end } = ik([0, 0], [50, 30], 41, 39, [0, 1]);
    expect(dist([0, 0], joint)).toBeCloseTo(41, 5);
    expect(dist(joint, end)).toBeCloseTo(39, 5);
    expect(end[0]).toBeCloseTo(50, 5);
    expect(end[1]).toBeCloseTo(30, 5);
  });
  it('picks the joint on the hinted side', () => {
    expect(ik([0, 0], [0, 60], 41, 39, [1, 0]).joint[0]).toBeGreaterThan(0);
    expect(ik([0, 0], [0, 60], 41, 39, [-1, 0]).joint[0]).toBeLessThan(0);
  });
  it('straightens toward a target out of reach', () => {
    const { end } = ik([0, 0], [200, 0], 41, 39, [0, 1]);
    expect(end[0]).toBeCloseTo(80, 0);
  });
});

describe('every exercise has a demo and a guide', () => {
  const ids = Object.keys(EXERCISE_NAMES);
  it('covers all 44 exercises in the library', () => {
    expect(ids.length).toBe(44);
    for (const id of ids) {
      expect(DEMOS[id], id).toBeDefined();
      expect(INFO[id], id).toBeDefined();
    }
  });
  it.each(Object.keys(DEMOS))('%s: phases point at real poses and the figure stays in the box', (id) => {
    const d = DEMOS[id];
    for (const p of d.phases) expect(d.poses[p.to], `${id} phase → ${p.to}`).toBeDefined();
    const total = cycleSeconds(d);
    for (let i = 0; i <= 24; i++) {
      const s = solve(sample(d, (total * i) / 24).pose, d.view, 1, d.hints);
      for (const [k, v] of Object.entries(s)) {
        expect(v[0], `${id} ${k} x`).toBeGreaterThan(-5);
        expect(v[0], `${id} ${k} x`).toBeLessThan(305);
        expect(v[1], `${id} ${k} y`).toBeGreaterThan(-5);
        expect(v[1], `${id} ${k} y`).toBeLessThan(300);
      }
      // Bones keep their length (side views; front views fake depth on purpose).
      if (d.view === 'side') expect(dist(s.shN, s.elbowN)).toBeCloseTo(LEN.upperArm, 3);
    }
  });
  it.each(Object.keys(INFO))('%s: four steps, mistakes, three cues in both languages', (id) => {
    for (const locale of ['he', 'en'] as const) {
      const g = guideFor(id, locale);
      expect(g.steps).toHaveLength(4);
      expect(g.cues).toHaveLength(3);
      expect(g.mistakes.length).toBeGreaterThanOrEqual(2);
      expect(g.muscles.some((m) => m.role === 'primary')).toBe(true);
      for (const s of [g.intro, g.breath, ...g.steps, ...g.muscles.map((m) => m.job)]) expect(s.length).toBeGreaterThan(3);
    }
  });
});

describe('timeline', () => {
  it('counts reps per cycle and lights muscles only in working phases', () => {
    const d = DEMOS.pullup;
    const total = cycleSeconds(d);
    expect(sample(d, 0.1).reps).toBe(0);
    expect(sample(d, total * 2 + 0.1).reps).toBe(2);
    expect(sample(d, 0.5).on).toBe(true);
    expect(sample(d, total - 0.1).cue).toBe('breathe');
    expect(sample(d, total - 0.1).on).toBe(false);
  });
});

describe('unknown exercises still get something sensible', () => {
  it('falls back by primary muscle and measure', () => {
    expect(demoFor('mystery', { primary: 'lats', measure: 'reps' })).toBe(DEMOS.pullup);
    expect(demoFor('mystery', { primary: 'abs', measure: 'seconds' })).toBe(DEMOS.plank);
    const g = guideFor('mystery', 'he', { id: 'mystery', primary_muscle: 'quads', secondary_muscles: ['glutes'], standard_he: 'ירידה ועלייה' });
    expect(g.primary).toContain('quads');
    expect(g.steps).toHaveLength(4);
  });
});

describe('set feedback', () => {
  const s = dictionaries.he.flow.set;
  it('counts toward last time, then the record, then celebrates', () => {
    expect(feedback(25, 28, 30, s)).toEqual({ text: s.toMatch(3), tone: 'plain' });
    expect(feedback(28, 28, 28, s)).toEqual({ text: s.matched, tone: 'ember' });
    expect(feedback(29, 28, 30, s)).toEqual({ text: s.toRecord(2), tone: 'ember' });
    expect(feedback(31, 28, 30, s)).toEqual({ text: s.record(1), tone: 'gold' });
    expect(feedback(5, null, null, s)).toEqual({ text: s.first, tone: 'plain' });
  });
});
