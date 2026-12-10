/**
 * Shown instantly while a page's data loads (Next.js loading.tsx), so a tap
 * gives immediate feedback. Same column and card shapes as the real screens,
 * so nothing jumps when the content arrives.
 */
export default function PageSkeleton({ cards = 3, nav = true }: { cards?: number; nav?: boolean }) {
  return (
    <div className="min-h-dvh bg-ink" aria-busy="true">
      <div className="mx-auto max-w-[480px] animate-pulse space-y-3 px-[18px] pt-[18px]">
        <div className="flex items-center gap-2.5">
          <div className="size-[38px] rounded-xl bg-raised" />
          <div className="space-y-1.5"><div className="h-3 w-16 rounded bg-surface" /><div className="h-4 w-28 rounded bg-surface" /></div>
        </div>
        <div className="h-24 rounded-2xl border border-line bg-surface" />
        <div className="h-52 rounded-[20px] bg-raised" />
        {Array.from({ length: Math.max(0, cards - 2) }, (_, i) => (
          <div key={i} className="h-20 rounded-[14px] border border-line bg-surface" />
        ))}
      </div>
      {nav && <div className="fixed inset-x-0 bottom-0 h-[72px] border-t border-divider bg-ink" />}
    </div>
  );
}
