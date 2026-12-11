'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { NavProfileIcon, NavProgressIcon, NavTodayIcon, NavTreeIcon } from '@/components/ui/icons';

const NAV = [
  { key: 'today',    href: '/today',    Icon: NavTodayIcon,    paths: ['/today', '/goals', '/week', '/period', '/exercises'] },
  { key: 'path',     href: '/skills',   Icon: NavTreeIcon,     paths: ['/skills'] },
  { key: 'progress', href: '/progress', Icon: NavProgressIcon, paths: ['/progress'] },
  { key: 'profile',  href: '/profile',  Icon: NavProfileIcon,  paths: ['/profile', '/settings', '/coins'] },
] as const;

/**
 * The bottom bar, rendered once in the root layout so it stays on screen
 * while pages change: the tab lights up the moment it is tapped, before the
 * next page has loaded. The four tabs are prefetched in full, so switching
 * between them is instant once they have loaded once.
 */
export default function BottomNav({ nav }: { nav: Dictionary['nav'] }) {
  const pathname = usePathname();
  const active = NAV.find((n) => n.paths.some((p) => pathname === p || pathname.startsWith(`${p}/`)));
  if (!active) return null;
  return (
    <nav aria-label={nav.label} className="fixed inset-x-0 bottom-0 z-40 border-t border-divider bg-ink/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="mx-auto grid h-[72px] max-w-[480px] grid-cols-4">
        {NAV.map(({ key, href, Icon }) => {
          const on = key === active.key;
          return (
            <Link key={key} href={href} prefetch aria-current={on ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${on ? 'font-bold text-ember-2' : 'text-muted hover:text-soft'}`}>
              {on && <span aria-hidden className="pop absolute top-0 h-[3px] w-8 rounded-b-full bg-ember" />}
              <span key={on ? 'on' : 'off'} className={on ? 'bump' : undefined}><Icon /></span>
              {nav[key]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
