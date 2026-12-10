/**
 * One exercise's trend from the design: best set per session, the goal as a
 * dashed gold line, personal bests as gold dots and the latest as ember.
 * Server-rendered SVG; no chart library.
 */
import type { SessionPoint } from '@/lib/progress';
import type { Dictionary } from '@/lib/i18n/dictionaries';

const W = 322, H = 150;

export default function ExercisePanel({ name, points, goal, p, now }: {
  name: string; points: SessionPoint[]; goal: number | null; p: Dictionary['progressScreen']; now: number;
}) {
  const pts = points.slice(-12);
  const d = pts.map((x) => x.best);
  const n = d.length;
  const latest = d[n - 1], start = d[0];
  const top = Math.max(goal ?? 0, ...d) + 3;
  const lo = Math.max(0, Math.min(...d) - 4);
  const X = (i: number) => 6 + i * ((W - 12) / Math.max(1, n - 1));
  const Y = (v: number) => 10 + (H - 22) * (1 - (v - lo) / Math.max(1, top - lo));
  const line = d.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const prs = pts.filter((x) => x.isRecord.best).length;
  const delta = latest - start;
  const pct = start > 0 ? Math.round((delta / start) * 100) : 0;
  const days = (iso: string) => Math.max(0, Math.round((now - Date.parse(iso)) / 86_400_000));

  return (
    <>
      <div className="mt-4 flex items-baseline justify-between">
        <div className="flex items-baseline gap-2">
          <span className="num text-[44px] leading-none">{latest}</span>
          <span className="text-[13px] text-muted">{p.bestToday}</span>
        </div>
        <span className="num rounded-lg bg-ember-bg px-2 py-1 text-[13px] text-ember-2" dir="ltr">
          {delta >= 0 ? '+' : ''}{delta} · {pct}%
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3.5 block h-auto w-full" role="img"
        aria-label={`${name}: ${start} → ${latest}${goal ? `, ${p.goalLine(goal)}` : ''}`}>
        <path d={`M0 ${H - 0.5}H${W}`} stroke="#2C2D32" strokeWidth="1" />
        {goal && (
          <>
            <path d={`M0 ${Y(goal).toFixed(1)}H${W}`} stroke="#E2B55A" strokeWidth="1.2" strokeDasharray="4 4" fill="none" />
            <text x="4" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }} y={(Y(goal) - 5).toFixed(1)} fontFamily="var(--font-heebo)" fontSize="11" fill="#E2B55A">{p.goalLine(goal)}</text>
          </>
        )}
        <polyline points={line} fill="none" stroke="#F4F2EF" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((x, i) => (x.isRecord.best && i < n - 1
          ? <circle key={i} cx={X(i)} cy={Y(x.best)} r="3.5" fill="#E2B55A" /> : null))}
        <circle cx={X(n - 1)} cy={Y(latest)} r="5.5" fill="#FF6B1A" stroke="#17181B" strokeWidth="2" />
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted" dir="ltr">
        <span>{p.ago(days(pts[0].date))}</span><span>{p.ago(days(pts[n - 1].date))}</span>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
        <span className="size-2 rounded-full bg-gold" />{p.newPrLegend}
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <Mini label={p.atStart} value={start} />
        <Mini label={p.prs} value={prs} />
        <Mini label={p.toGoal} value={goal ? Math.max(0, goal - latest) : '–'} />
      </div>
    </>
  );
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-ink p-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="num text-lg">{value}</div>
    </div>
  );
}
