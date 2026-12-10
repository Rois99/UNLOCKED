import Link from 'next/link';
import type { Dictionary } from '@/lib/i18n/dictionaries';

export type NavKey = 'today' | 'path' | 'progress' | 'profile';

/**
 * The app frame from the design: one phone-width column. The bottom bar lives
 * in the root layout (components/app/BottomNav) so it stays put between pages;
 * `active` and `nav` are kept for the pages that pass them.
 */
export default function AppShell({
  children, wide = false,
}: { active?: NavKey; nav: Dictionary['nav']; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-ink">
      <main className={`stagger mx-auto w-full ${wide ? 'max-w-3xl' : 'max-w-[480px]'} pb-[calc(96px+env(safe-area-inset-bottom))]`}>
        {children}
      </main>
    </div>
  );
}

/** "Back to …" link used at the top of secondary screens. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-muted hover:text-soft">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="ltr:-scale-x-100">
        <path d="m9 6 6 6-6 6" />
      </svg>
      {children}
    </Link>
  );
}
