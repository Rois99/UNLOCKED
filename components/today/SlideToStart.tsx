'use client';

import { useEffect, useRef, useState } from 'react';
import { sounds } from '@/lib/sound';

const KNOB = 56;
const PAD = 4;

/**
 * Slide the knob across to open today's workout. Only a drag that starts on
 * the knob moves it, and it moves by how far the finger went (a tap on the
 * track does nothing: Roi tapped the far end and a workout started). Past 82%
 * of the way it opens; letting go earlier springs back. Enter, Space or an
 * arrow key opens it from the keyboard.
 */
export default function SlideToStart({ action, label, opened, aria, hidden }: {
  action: (form: FormData) => void | Promise<void>;
  label: string; opened: string; aria: string;
  /** Hidden fields sent with the form. */
  hidden?: Record<string, string>;
}) {
  const track = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState(false);
  // Where the finger grabbed the knob (track position minus the knob's position).
  const grab = useRef(0);
  // Highest quarter of the track reached in this drag (one rising note per quarter).
  const step = useRef(0);
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(322);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const MAX = width - KNOB - PAD * 2 - 3;
  const max = () => MAX;
  const fromStart = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const rtl = getComputedStyle(track.current!).direction === 'rtl';
    return rtl ? r.right - clientX : clientX - r.left;
  };
  const clamp = (v: number) => Math.max(0, Math.min(max(), v));
  const unlock = () => {
    if (open) return;
    setOpen(true); setDrag(false); setX(max());
    sounds.ignite();
    setTimeout(() => form.current?.requestSubmit(), 380);
  };

  const pos = open ? max() : x;
  const trans = drag ? 'none' : 'all .3s cubic-bezier(.2,.8,.2,1)';

  return (
    <form ref={form} action={action}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div
        ref={track} role="slider" aria-label={aria} aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.round((pos / max()) * 100) || 0} tabIndex={0}
        onPointerDown={(e) => {
          if (open) return;
          const f = fromStart(e.clientX);
          // Only on the knob (with a little slack for a thumb).
          if (f < x + PAD - 8 || f > x + PAD + KNOB + 8) return;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
          grab.current = f - x;
          step.current = 0;
          setDrag(true);
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          const nx = clamp(fromStart(e.clientX) - grab.current);
          setX(nx);
          const q = Math.min(3, Math.floor((nx / max()) * 4));
          if (q > step.current) { step.current = q; sounds.slide(q); }
        }}
        onPointerUp={() => { if (!drag) return; if (x > max() * 0.82) unlock(); else { setDrag(false); setX(0); if (step.current > 0) sounds.back(); } }}
        onPointerCancel={() => { setDrag(false); setX(0); }}
        onKeyDown={(e) => { if (['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); unlock(); } }}
        className="relative mt-3.5 h-16 cursor-grab touch-none select-none overflow-hidden rounded-[32px] border-[1.5px] border-[#3A2414] bg-ink outline-none focus-visible:ring-2 focus-visible:ring-ember"
      >
        <div aria-hidden className="absolute inset-y-0 start-0 rounded-[32px] bg-linear-to-r from-ember to-[#FF8A3D] rtl:bg-linear-to-l"
          style={{ width: open ? '100%' : pos + 60, transition: trans }} />
        {open ? (
          <span className="pop absolute inset-0 flex items-center justify-center text-lg font-black text-ink">{opened}</span>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 ps-14">
            <span aria-hidden className="inline-flex text-[#FF8A3D] ltr:rotate-180">
              {[0, 0.15, 0.3].map((d) => (
                <svg key={d} width="12" height="16" viewBox="0 0 12 16" className="slide-arrow" style={{ animationDelay: `${d}s` }}>
                  <path d="M9 3 4 8l5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              ))}
            </span>
            <span className="shimmer-text text-[15px] font-extrabold">{label}</span>
          </div>
        )}
        <div aria-hidden className="pointer-events-none absolute top-1 flex size-14 items-center justify-center rounded-full bg-paper shadow-[0_4px_14px_rgba(0,0,0,.4)]"
          style={{ insetInlineStart: pos + PAD, transition: trans }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0E0F11" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d={open ? 'M8 11V8a4 4 0 0 1 7.5-2' : 'M8 11V8a4 4 0 0 1 8 0v3'} />
          </svg>
        </div>
      </div>
    </form>
  );
}
