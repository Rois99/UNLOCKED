import Link from 'next/link';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { NavProfileIcon, NavProgressIcon, NavTodayIcon, NavTreeIcon } from '@/components/ui/icons';

export type NavKey = 'today' | 'path' | 'progress' | 'profile';

const NAV = [
  { key: 'today',    href: '/today',    Icon: NavTodayIcon },
  { key: 'path',     href: '/skills',   Icon: NavTreeIcon },
  { key: 'progress', href: '/progress', Icon: NavProgressIcon },
  { key: 'profile',  href: '/profile',  Icon: NavProfileIcon },
] as const;

/**
 * The app frame from the design: one phone-width column and a fixed bottom
 * bar with the four areas. A server component: the active tab comes from the
 * page, so the frame ships no JavaScript.
 */
export default function AppShell({
  active, nav, children, wide = false,
}: { active?: NavKey; nav: Dictionary['nav']; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-ink">
      <main className={`stagger mx-auto w-full ${wide ? 'max-w-3xl' : 'max-w-[480px]'} pb-[calc(96px+env(safe-area-inset-bottom))]`}>
        {children}
      </main>
      {active !== undefined && <BottomNav active={active} nav={nav} />}
    </div>
  );
}

export function BottomNav({ active, nav }: { active: NavKey; nav: Dictionary['nav'] }) {
  return (
    <nav
      aria-label={nav.label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-divider bg-ink/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid h-[72px] max-w-[480px] grid-cols-4">
        {NAV.map(({ key, href, Icon }) => {
          const on = key === active;
          return (
            <Link
              key={key}
              href={href}
              aria-current={on ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] ${on ? 'font-bold text-ember-2' : 'text-muted hover:text-soft'}`}
            >
              <span className={on ? 'pop' : undefined}><Icon /></span>
              {nav[key]}
            </Link>
          );
        })}
      </div>
    </nav>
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
