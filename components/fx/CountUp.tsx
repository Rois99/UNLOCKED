'use client';

import { useEffect, useRef, useState } from 'react';

/** A number that counts up from 0 when it first appears. Shows the final value without JS or with reduced motion. */
export default function CountUp({ value, duration = 900, className }: { value: number; duration?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const started = useRef(false);
  useEffect(() => {
    if (started.current || value <= 0) return;
    started.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame((t) => { setShown(0); step(t); });
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className={className}>{shown}</span>;
}
