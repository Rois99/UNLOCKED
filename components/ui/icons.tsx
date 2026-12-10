/**
 * The icons drawn in the design canvas, as plain SVG components. They render
 * on the server and ship no JavaScript. Pass `className` for size and colour
 * (they use currentColor unless the design fixes a colour).
 */
type P = { size?: number; className?: string };

const stroke = (size: number, className: string | undefined, width = 2) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  className, 'aria-hidden': true,
});

export function FlameIcon({ size = 16, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 0 2 1 3.5 2.5 3.5 0-3.5-1-6 .5-9.5z" />
    </svg>
  );
}

/** The taller flame used on the streak cards. */
export function FlameTallIcon({ width = 34, height = 40, className }: { width?: number; height?: number; className?: string }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 28" fill="currentColor" className={className} aria-hidden>
      <path d="M12 1c1.3 5 7.5 7.5 7.5 15a7.5 7.5 0 0 1-15 0c0-3.8 1.9-5.6 3.8-7.5 0 2.5 1.2 4.4 3.1 4.4 0-4.4-1.2-7.5.6-11.9z" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className, width = 3 }: P & { width?: number }) {
  return <svg {...stroke(size, className, width)}><path d="m5 12 5 5 9-10" /></svg>;
}

export function ArrowUpIcon({ size = 16, className }: P) {
  return <svg {...stroke(size, className, 2.4)}><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
}

export function CupIcon({ size = 30, className }: P) {
  return (
    <svg {...stroke(size, className, 1.8)}>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
    </svg>
  );
}

export function MedalIcon({ size = 30, className }: P) {
  return <svg {...stroke(size, className, 1.8)}><circle cx="12" cy="9" r="6" /><path d="m8.5 14-2 7 5.5-3 5.5 3-2-7" /></svg>;
}

export function StarIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" />
    </svg>
  );
}

/** Points "back": in RTL that is to the right, in LTR to the left. */
export function BackIcon({ size = 16, className }: P) {
  return <svg {...stroke(size, `${className ?? ''} ltr:-scale-x-100`)}><path d="m9 6 6 6-6 6" /></svg>;
}

/** Points "forward" (toward the end of the reading direction). */
export function ForwardIcon({ size = 16, className }: P) {
  return <svg {...stroke(size, `${className ?? ''} ltr:-scale-x-100`)}><path d="m15 6-6 6 6 6" /></svg>;
}

export function CloseIcon({ size = 18, className }: P) {
  return <svg {...stroke(size, className, 2.2)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
}

export function PencilIcon({ size = 14, className }: P) {
  return <svg {...stroke(size, className, 2.2)}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>;
}

export function ShareIcon({ size = 18, className }: P) {
  return <svg {...stroke(size, className, 2.2)}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" /></svg>;
}

export function PlayIcon({ size = 20, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
    </svg>
  );
}

export function GearIcon({ size = 18, className }: P) {
  return (
    <svg {...stroke(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

// ── Bottom navigation ────────────────────────────────────────────────────────
export function NavTodayIcon({ size = 22 }: P) {
  return <svg {...stroke(size, undefined)}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
}
export function NavTreeIcon({ size = 22 }: P) {
  return (
    <svg {...stroke(size, undefined)}>
      <rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" />
      <path d="M12 8v4M6 16v-4h12v4" />
    </svg>
  );
}
export function NavProgressIcon({ size = 22 }: P) {
  return <svg {...stroke(size, undefined)}><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>;
}
export function NavProfileIcon({ size = 22 }: P) {
  return <svg {...stroke(size, undefined)}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>;
}

/** An ember coin: a gold disc with a small flame. */
export function EmberCoinIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10.5" fill="#E2B55A" />
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="#0E0F11" strokeOpacity=".25" strokeWidth="1.2" />
      <path d="M12 5.8c.4 2.2 3.6 3.6 3.6 7a3.6 3.6 0 0 1-7.2 0c0-1.6.8-2.6 1.7-3.4.2 1.2.8 1.9 1.4 2.2-.4-2 .1-4.2.5-5.8Z" fill="#0E0F11" />
    </svg>
  );
}
