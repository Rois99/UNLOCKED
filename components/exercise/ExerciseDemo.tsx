'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { parts, solve, type Pose, type Solved } from '@/lib/exercises/figure';
import type { Demo, Glow, Prop } from '@/lib/exercises/demos';
import { sample, stillPose } from '@/lib/exercises/timeline';

/**
 * An animated figure doing the exercise. JavaScript drives it (one shared
 * requestAnimationFrame for every demo on the page, writing SVG attributes
 * directly), so it moves the same in iOS Safari, Chrome and Firefox. It stops
 * when off screen or when the tab is hidden, and stands still for people who
 * ask for reduced motion until they press play.
 */

// ── One clock for every demo on the page ────────────────────────────────────
type Sub = (now: number) => void;
const subs = new Set<Sub>();
let raf = 0;
function loop(now: number) {
  subs.forEach((fn) => fn(now));
  raf = subs.size ? requestAnimationFrame(loop) : 0;
}
function subscribe(fn: Sub) {
  subs.add(fn);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => { subs.delete(fn); };
}

const NEAR = '#F4F2EF', FAR = '#5A5B61', FRONT_FAR = '#D9D6D0', EMBER = '#FF6B1A', PROP = '#3A3B40';
const W = 10;
const WEIGHT = '#B9B6B0', WEIGHT_FAR = '#4A4B50';

const GLOW_PARTS: Record<Glow, { n: keyof ReturnType<typeof parts>; f?: keyof ReturnType<typeof parts> }[]> = {
  uarm:  [{ n: 'uarmN', f: 'uarmF' }],
  farm:  [{ n: 'farmN', f: 'farmF' }],
  chest: [{ n: 'chest' }],
  core:  [{ n: 'core' }],
  thigh: [{ n: 'thighN', f: 'thighF' }],
  shin:  [{ n: 'shinN', f: 'shinF' }],
};

type Props = {
  demo:      Demo;
  label:     string;
  /** Words for each cue; when given, the current one shows at the top. */
  cues?:     Record<string, string>;
  playing?:  boolean;
  speed?:    number;
  /** Small thumbnails skip the glow halo and the cue. */
  size?:     'sm' | 'md' | 'lg';
  /** Show this pose and never move. */
  still?:    Pose | 'auto';
  onRep?:    (reps: number) => void;
  onPhase?:  (on: boolean) => void;
  /** The person pressed play: move even with reduced motion on. */
  force?:    boolean;
  className?: string;
  svgClassName?: string;
};

function ExerciseDemo({ demo, label, cues, playing = true, speed = 1, size = 'md', still, onRep, onPhase, force, className, svgClassName }: Props) {
  const face = 1;
  const ids = useRef<Record<string, SVGPathElement | null>>({});
  const headRef = useRef<SVGCircleElement | null>(null);
  const glowRefs = useRef<(SVGGElement | null)[]>([]);
  const cueRef = useRef<HTMLSpanElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  const first = useMemo(() => {
    const pose = still && still !== 'auto' ? still : stillPose(demo);
    return parts(solve(pose, demo.view, face, demo.hints), demo.held);
  }, [demo, still]);

  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const set = () => setReduced(m.matches);
    set();
    m.addEventListener?.('change', set);
    return () => m.removeEventListener?.('change', set);
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { const id = requestAnimationFrame(() => setVisible(true)); return () => cancelAnimationFrame(id); }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Animation time survives pause / speed changes.
  const clock = useRef({ t: 0, last: 0, reps: 0, on: false, phase: -1 });
  const cb = useRef({ onRep, onPhase, cues });
  useEffect(() => { cb.current = { onRep, onPhase, cues }; });

  // A new demo (next exercise) starts its own count.
  useEffect(() => { clock.current = { t: 0, last: 0, reps: 0, on: false, phase: -1 }; }, [demo]);

  // Reduced motion: stand still unless the person pressed play themselves.
  const moving = !still && playing && visible && (!reduced || !!force);

  useEffect(() => {
    const setGlow = (on: boolean) => glowRefs.current.forEach((g) => { if (g) g.style.opacity = on ? '1' : '0.15'; });
    if (!moving) { clock.current.last = 0; setGlow(true); return; }
    setGlow(clock.current.on);
    const draw = (s: Solved) => {
      const p = parts(s, demo.held);
      for (const [k, el] of Object.entries(ids.current)) {
        if (!el) continue;
        const key = k.split(':')[0] as keyof typeof p;
        const d = p[key];
        if (typeof d === 'string') el.setAttribute('d', d);
      }
      if (headRef.current) { headRef.current.setAttribute('cx', String(p.head.cx)); headRef.current.setAttribute('cy', String(p.head.cy)); }
    };
    return subscribe((now) => {
      if (typeof document !== 'undefined' && document.hidden) { clock.current.last = 0; return; }
      const c = clock.current;
      if (c.last) c.t += Math.min(0.1, (now - c.last) / 1000) * speed;
      c.last = now;
      const f = sample(demo, c.t);
      draw(solve(f.pose, demo.view, face, demo.hints));
      if (f.on !== c.on) {
        c.on = f.on;
        setGlow(f.on);
        cb.current.onPhase?.(f.on);
      }
      if (f.phase !== c.phase) {
        c.phase = f.phase;
        const el = cueRef.current, word = cb.current.cues?.[f.cue];
        if (el && word) {
          el.textContent = word;
          el.classList.remove('cue-in');
          void el.offsetWidth;   // restart the entrance
          el.classList.add('cue-in');
        }
      }
      if (f.reps !== c.reps) { c.reps = f.reps; cb.current.onRep?.(f.reps); }
    });
  }, [moving, demo, speed]);

  const isFront = demo.view === 'front';
  const big = size !== 'sm';
  const reg = (key: string) => (el: SVGPathElement | null) => { ids.current[key] = el; };
  const limb = (key: keyof typeof first, color: string, width = W) => (
    <path ref={reg(`${key}:${color}:${width}`)} d={first[key] as string} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  );

  const glowLayer = (far: boolean) => demo.glow.flatMap((g) => GLOW_PARTS[g].flatMap(({ n, f }) => {
    const k = far ? f : n;
    if (!k) return [];
    return [
      big && <path key={`${k}h`} ref={reg(`${k}:halo`)} d={first[k] as string} fill="none" stroke={EMBER} strokeOpacity={far ? 0.12 : 0.28} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />,
      <path key={k} ref={reg(`${k}:glow`)} d={first[k] as string} fill="none" stroke={EMBER} strokeOpacity={far ? 0.55 : 1} strokeWidth={W} strokeLinecap="round" strokeLinejoin="round" />,
    ];
  }));

  return (
    <div ref={boxRef} className={className?.includes('absolute') ? className : `relative ${className ?? ''}`}>
      {cues && big && (
        <span ref={cueRef} aria-hidden className="cue-in pointer-events-none absolute start-4 top-2.5 z-10 text-[24px] font-black text-ember-2">
          {cues[demo.phases[0].cue]}
        </span>
      )}
      <svg viewBox="0 0 300 300" className={svgClassName ?? 'block size-full'} role="img" aria-label={label}>
        <g aria-hidden>
          {demo.props.map((p, i) => <PropShape key={i} p={p} />)}
          <path d="M20 287 H280" stroke="#232428" strokeWidth="3" strokeLinecap="round" />
          {limb('legF', isFront ? FRONT_FAR : FAR)}
          {limb('armF', isFront ? FRONT_FAR : FAR)}
          {demo.held && <path ref={reg('heldF:w')} d={first.heldF} fill={demo.held.kind === 'db' ? 'none' : WEIGHT_FAR} stroke={WEIGHT_FAR} strokeWidth={demo.held.kind === 'db' ? 6 : 3} strokeLinecap="round" />}
          <g ref={(el) => { glowRefs.current[0] = el; }} style={{ transition: 'opacity .25s' }}>{glowLayer(true)}</g>
          {isFront && limb('hips', NEAR, 12)}
          {limb('torso', NEAR, isFront ? 14 : W)}
          {isFront && limb('shoulders', NEAR, 11)}
          {limb('legN', NEAR)}
          {limb('armN', NEAR)}
          <g ref={(el) => { glowRefs.current[1] = el; }} style={{ transition: 'opacity .25s' }}>{glowLayer(false)}</g>
          {demo.held && <path ref={reg('heldN:w')} d={first.heldN} fill={demo.held.kind === 'db' ? 'none' : WEIGHT} stroke={WEIGHT} strokeWidth={demo.held.kind === 'db' ? 7 : 3} strokeLinecap="round" />}
          <circle ref={headRef} cx={first.head.cx} cy={first.head.cy} r={13} fill={NEAR} />
        </g>
      </svg>
    </div>
  );
}

function PropShape({ p }: { p: Prop }) {
  switch (p.t) {
    case 'bar': {
      const w = p.w ?? 96;
      return (
        <g>
          <path d={`M${p.x - w / 2} ${p.y} H${p.x + w / 2}`} stroke={PROP} strokeWidth="6" strokeLinecap="round" />
          <path d={`M${p.x - w / 2} ${p.y} V4 M${p.x + w / 2} ${p.y} V4`} stroke="#26272B" strokeWidth="4" />
        </g>
      );
    }
    case 'barEnd':
      return <g><path d={`M${p.x} ${p.y} V4`} stroke="#26272B" strokeWidth="4" /><circle cx={p.x} cy={p.y} r="6" fill={PROP} /></g>;
    case 'pbars':
      return (
        <g>
          <path d={`M${p.x1} ${p.y} H${p.x2}`} stroke={PROP} strokeWidth="6" strokeLinecap="round" />
          <path d={`M${p.x1 + 8} ${p.y} V286 M${p.x2 - 8} ${p.y} V286`} stroke="#26272B" strokeWidth="5" />
        </g>
      );
    case 'lowbar':
      return <g><path d={`M${p.x} ${p.y} V286`} stroke="#26272B" strokeWidth="5" /><circle cx={p.x} cy={p.y} r="6" fill={PROP} /></g>;
    case 'bench':
      return (
        <g>
          <rect x={p.x1} y={p.y} width={p.x2 - p.x1} height="9" rx="3" fill={PROP} />
          <path d={`M${p.x1 + 8} ${p.y + 9} V286 M${p.x2 - 8} ${p.y + 9} V286`} stroke="#26272B" strokeWidth="5" />
        </g>
      );
    case 'wall':
      return <path d={`M${p.x} 20 V286`} stroke="#2A2B30" strokeWidth="8" />;
    case 'incline':
      return <path d={`M${p.x1} ${p.y1} L${p.x2} ${p.y2}`} stroke={PROP} strokeWidth="9" strokeLinecap="round" />;
    case 'rings':
      return <g><path d={`M${p.x} 4 V${p.y - 9}`} stroke="#26272B" strokeWidth="3" /><circle cx={p.x} cy={p.y} r="8" fill="none" stroke={PROP} strokeWidth="4" /></g>;
  }
}

export default memo(ExerciseDemo);
