'use client';

import { useEffect, useRef, useState } from 'react';
import { sounds } from '@/lib/sound';

const KNOB = 56;
const PAD = 4;

/**
 * Slide the knob across to open today's workout. Dragging toward the
 * reading direction's end opens it past 82% of the way; letting go earlier
 * springs back. Enter, Space or an arrow key opens it from the keyboard.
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
  const at = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const rtl = getComputedStyle(track.current!).direction === 'rtl';
    const fromStart = rtl ? r.right - clientX : clientX - r.left;
    return Math.max(0, Math.min(max(), fromStart - KNOB / 2 - PAD));
  };
  const unlock = () => {
    if (open) return;
    setOpen(true); setDrag(false); setX(max());
    sounds.go();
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
        onPointerDown={(e) => { if (open) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} setDrag(true); setX(at(e.clientX)); }}
        onPointerMove={(e) => { if (drag) setX(at(e.clientX)); }}
        onPointerUp={() => { if (!drag) return; if (x > max() * 0.82) unlock(); else { setDrag(false); setX(0); } }}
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
