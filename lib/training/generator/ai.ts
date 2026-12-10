/**
 * AI workout generator (Claude), behind the same entry point as the rules.
 *
 * Off unless the server has ANTHROPIC_API_KEY and UNLOCKED_AI_PLANS=1, and the
 * user gave plan-data consent. It receives only training data: goal and
 * exercise names, stage ranges, recent values and feedback, language. Never
 * name, email, city, health answers or free-text notes.
 *
 * Every answer goes through validateAiPlan. A refusal, timeout, API error or
 * an answer that breaks a limit returns null and the caller keeps the rules plan.
 *
 * Server-only.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import * as z from 'zod/v4';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { validateAiPlan, type AiPlan, type Candidate } from '@/lib/training/generator/validate';

export const AI_MODEL = 'claude-opus-5-5';
const TIMEOUT_MS = 20_000;

const PlanSchema = z.object({
  rows: z.array(z.object({
    exercise_id: z.string(),
    sets:        z.int(),
    value:       z.int(),
  })),
  explanation: z.string(),
});

export type AiCandidateInfo = Candidate & {
  name: string;
  goal: string;
  measure: string;
  /** Values of the last session's sets, most recent first. */
  lastValues: number[];
  lastFeedback: string | null;
};

export type AiInput = {
  language: 'he' | 'en';
  candidates: AiCandidateInfo[];
  /** The rules generator's own explanation, as context. */
  rulesNote: string;
  daysSinceLastWorkout: number | null;
  short: boolean;
};

let client: Anthropic | null = null;

/** True when the server is configured for AI plans and this user consented to plan data use. */
export async function aiEnabled(userId: string): Promise<boolean> {
  if (process.env.UNLOCKED_AI_PLANS !== '1' || !process.env.ANTHROPIC_API_KEY) return false;
  const { data } = await supabaseAdmin.from('consents').select('plan_data_consent_at').eq('user_id', userId).maybeSingle();
  return Boolean(data?.plan_data_consent_at);
}

const SYSTEM = `You plan one calisthenics workout for today inside hard limits set by a coach's rules.
You get a list of allowed exercises. For each: its stage range (min..max reps or seconds per set),
the most sets allowed today, what the rules planned, and the user's last session.
Choose which allowed exercises to do (at least one; drop one only for a clear reason), their order,
sets and the value per set. Stay inside every range. Progress gently: total volume (sets x value)
may be at most 10% above the rules plan. If the last session felt hard, do not add volume.
Write "explanation" as one or two short plain sentences to the user, in the requested language,
saying what changed today and why. No links, no markdown, no medical advice.`;

/** Asks Claude for a plan; returns a validated plan or null (caller falls back to the rules). */
export async function generateAiPlan(input: AiInput): Promise<{ rows: { exerciseId: string; sets: number; value: number }[]; explanation: string } | null> {
  client ??= new Anthropic();
  const payload = {
    language: input.language === 'he' ? 'Hebrew' : 'English',
    short_version: input.short,
    days_since_last_workout: input.daysSinceLastWorkout,
    rules_note: input.rulesNote,
    allowed: input.candidates.map((c) => ({
      exercise_id: c.exerciseId, name: c.name, goal: c.goal, measure: c.measure,
      range: [c.min, c.max], max_sets: c.maxSets,
      rules_plan: { sets: c.rulesSets, value: c.rulesValue },
      last_session: c.lastValues.length > 0 ? { values: c.lastValues, feedback: c.lastFeedback } : null,
    })),
  };

  try {
    const res = await client.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      output_config: { effort: 'low', format: betaZodOutputFormat(PlanSchema) },
      messages: [{ role: 'user', content: JSON.stringify(payload) }],
    }, { timeout: TIMEOUT_MS, maxRetries: 1 });

    if (res.stop_reason === 'refusal' || !res.parsed_output) {
      console.warn('[ai-plan] no usable answer:', res.stop_reason);
      return null;
    }
    const checked = validateAiPlan(res.parsed_output as AiPlan, input.candidates);
    if (!checked.ok) {
      console.warn('[ai-plan] rejected:', checked.reason);
      return null;
    }
    return checked;
  } catch (err) {
    // Typed SDK errors (rate limit, overload, timeout, auth) and parse errors all fall back the same way.
    const kind = err instanceof Anthropic.APIError ? `${err.status ?? 'network'} ${err.name}` : (err as Error).name;
    console.warn('[ai-plan] failed, using rules:', kind);
    return null;
  }
}
