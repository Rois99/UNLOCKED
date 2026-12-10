'use client';

import { useEffect, useState } from 'react';
import { sounds } from '@/lib/sound';

const COLORS = ['#FF6B1A', '#FF8A3D', '#E2B55A', '#F4F2EF', '#8FB8E6'];

type Piece = { dx: number; dy: number; rot: number; dur: number; delay: number; color: string; round: boolean };

/** Seeded so the server and the first client render agree. */
function pieces(n: number, seed: number): Piece[] {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, (_, i) => {
    const angle = (i / n) * Math.PI * 2 + rnd() * 0.6;
    const dist = 90 + rnd() * 150;
    return {
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist * 0.8 + 140 + rnd() * 80,   // burst, then fall
      rot: (rnd() - 0.5) * 900,
      dur: 1.3 + rnd() * 0.9,
      delay: rnd() * 0.15,
      color: COLORS[i % COLORS.length],
      round: rnd() > 0.6,
    };
  });
}

/**
 * A one-off confetti burst with a sound, for the end of a workout or a new
 * best. Pure CSS particles (transform/opacity only), gone after ~2.5s.
 */
export default function Celebrate({ sound = 'finish', count = 34, seed = 7 }: { sound?: keyof typeof sounds | null; count?: number; seed?: number }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (sound) sounds[sound]();
    const id = setTimeout(() => setShow(false), 2600);
    return () => clearTimeout(id);
  }, [sound]);
  if (!show) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-10 z-10 h-0">
      {pieces(count, seed).map((p, i) => (
        <i key={i} className="confetti-piece" style={{
          background: p.color,
          borderRadius: p.round ? '50%' : undefined,
          width: p.round ? 8 : undefined, height: p.round ? 8 : undefined,
          ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px`, ['--rot' as string]: `${p.rot}deg`,
          ['--dur' as string]: `${p.dur}s`, ['--delay' as string]: `${p.delay}s`,
        }} />
      ))}
    </div>
  );
}
