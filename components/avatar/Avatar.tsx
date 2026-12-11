/**
 * The figure from the design: a front or back view whose muscle groups are
 * filled by how hard they worked (0 rest … 4 worked hard), with frozen areas
 * drawn dashed in blue. Plain SVG, no client JavaScript.
 */
import type { AvatarLook } from '@/lib/avatar';
import { DEFAULT_LOOK } from '@/lib/avatar';
import type { Levels, Muscle } from '@/lib/training/muscles';

const LEVEL_FILL = ['#34353B', '#5C3517', '#9A4818', '#DD611C', '#FF8A3D'];

/** Every drawn part → its muscle group. */
const PART: Record<string, Muscle> = {
  trapsF: 'traps', deltL: 'delts', deltR: 'delts', chestL: 'chest', chestR: 'chest', bicL: 'biceps', bicR: 'biceps',
  foreL: 'forearms', foreR: 'forearms', abs: 'abs', oblL: 'obliques', oblR: 'obliques', quadL: 'quads', quadR: 'quads',
  shinL: 'calves', shinR: 'calves', trapsB: 'traps', rdeltL: 'rdelts', rdeltR: 'rdelts', latL: 'lats', latR: 'lats',
  triL: 'triceps', triR: 'triceps', foreBL: 'forearms', foreBR: 'forearms', lowback: 'lowback', gluteL: 'glutes',
  gluteR: 'glutes', hamL: 'hams', hamR: 'hams', calfL: 'calves', calfR: 'calves',
};

const BUILD_SCALE = { slim: 0.9, regular: 1, broad: 1.12 } as const;

export default function Avatar({
  view, look = DEFAULT_LOOK, levels, frozen = [], label, className, pulse,
}: {
  view: 'front' | 'back'; look?: AvatarLook; levels?: Partial<Levels>; frozen?: string[]; label: string; className?: string;
  /** Muscles that breathe in and out, for "working right now". */
  pulse?: Muscle[];
}) {
  const paint = (part: string) => {
    const isFrozen = frozen.includes(part);
    const v = Math.max(0, Math.min(4, levels?.[PART[part]] ?? 0));
    return {
      fill: isFrozen ? '#2C4A66' : LEVEL_FILL[v],
      stroke: isFrozen ? '#8FB8E6' : '#0E0F11',
      strokeDasharray: isFrozen ? '3 2' : undefined,
      strokeWidth: 1.2,
      className: pulse?.includes(PART[part]) ? 'mpulse' : undefined,
    };
  };
  const { skin, hairColor, hairStyle: hs, beard } = look;
  const bodyT = `translate(80 0) scale(${BUILD_SCALE[look.build]} 1) translate(-80 0)`;

  if (view === 'front') {
    return (
      <svg viewBox="0 0 160 330" className={className} style={{ display: 'block', width: '100%', height: 'auto' }} role="img" aria-label={label}>
        <g transform={bodyT}>
          <rect x="73" y="44" width="14" height="16" rx="3" fill={skin} />
          <path d="M66 60 Q80 54 94 60 L90 66 L70 66Z" {...paint('trapsF')} />
          <ellipse cx="54" cy="72" rx="12" ry="10" {...paint('deltL')} />
          <ellipse cx="106" cy="72" rx="12" ry="10" {...paint('deltR')} />
          <path d="M80 66 L80 94 Q70 98 62 92 Q58 78 66 66Z" {...paint('chestL')} />
          <path d="M80 66 L80 94 Q90 98 98 92 Q102 78 94 66Z" {...paint('chestR')} />
          <ellipse cx="47" cy="98" rx="8" ry="15" {...paint('bicL')} />
          <ellipse cx="113" cy="98" rx="8" ry="15" {...paint('bicR')} />
          <ellipse cx="42" cy="132" rx="7" ry="17" {...paint('foreL')} />
          <ellipse cx="118" cy="132" rx="7" ry="17" {...paint('foreR')} />
          <circle cx="40" cy="156" r="6" fill={skin} />
          <circle cx="120" cy="156" r="6" fill={skin} />
          <path d="M62 95 L67 99 L67 138 L63 136 Q59 116 62 95Z" {...paint('oblL')} />
          <path d="M98 95 L93 99 L93 138 L97 136 Q101 116 98 95Z" {...paint('oblR')} />
          <rect x="69" y="97" width="22" height="43" rx="5" {...paint('abs')} />
          <path d="M80 99V138M70 111H90M70 124H90" stroke="#0E0F11" strokeWidth="1" opacity=".45" fill="none" />
          <path d="M62 138 L98 138 L101 170 L82 172 L80 162 L78 172 L59 170Z" fill="#1C1D21" />
          <ellipse cx="69" cy="206" rx="12" ry="33" {...paint('quadL')} />
          <ellipse cx="91" cy="206" rx="12" ry="33" {...paint('quadR')} />
          <circle cx="69" cy="243" r="6" fill={skin} />
          <circle cx="91" cy="243" r="6" fill={skin} />
          <ellipse cx="68" cy="278" rx="8" ry="27" {...paint('shinL')} />
          <ellipse cx="92" cy="278" rx="8" ry="27" {...paint('shinR')} />
          <ellipse cx="67" cy="312" rx="9" ry="5" fill={skin} />
          <ellipse cx="93" cy="312" rx="9" ry="5" fill={skin} />
        </g>
        <ellipse cx="80" cy="28" rx="16" ry="20" fill={skin} />
        {hs === 'short' && <path d="M64 26 Q63 6 80 6 Q97 6 96 26 Q92 15 80 15 Q68 15 64 26Z" fill={hairColor} />}
        {hs === 'buzz' && <path d="M65 20 Q67 8 80 8 Q93 8 95 20 Q88 13 80 13 Q72 13 65 20Z" fill={hairColor} />}
        {hs === 'curly' && <path d="M61 28 Q57 16 64 10 Q66 2 75 4 Q80 -1 86 4 Q95 2 97 10 Q104 16 99 28 Q94 16 80 16 Q66 16 61 28Z" fill={hairColor} />}
        {hs === 'long' && <path d="M63 28 Q60 4 80 4 Q100 4 97 28 L98 54 Q93 48 94 28 Q90 15 80 15 Q70 15 66 28 Q67 48 62 54Z" fill={hairColor} />}
        {beard && <path d="M65 32 Q67 50 80 51 Q93 50 95 32 Q91 42 80 43 Q69 42 65 32Z" fill={hairColor} />}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 160 330" className={className} style={{ display: 'block', width: '100%', height: 'auto' }} role="img" aria-label={label}>
      <g transform={bodyT}>
        <rect x="73" y="44" width="14" height="16" rx="3" fill={skin} />
        <ellipse cx="54" cy="72" rx="12" ry="10" {...paint('rdeltL')} />
        <ellipse cx="106" cy="72" rx="12" ry="10" {...paint('rdeltR')} />
        <path d="M66 72 L78 88 L78 128 L67 122 Q59 98 66 72Z" {...paint('latL')} />
        <path d="M94 72 L82 88 L82 128 L93 122 Q101 98 94 72Z" {...paint('latR')} />
        <path d="M64 60 Q80 52 96 60 L90 82 L80 88 L70 82Z" {...paint('trapsB')} />
        <ellipse cx="47" cy="98" rx="8" ry="15" {...paint('triL')} />
        <ellipse cx="113" cy="98" rx="8" ry="15" {...paint('triR')} />
        <ellipse cx="42" cy="132" rx="7" ry="17" {...paint('foreBL')} />
        <ellipse cx="118" cy="132" rx="7" ry="17" {...paint('foreBR')} />
        <circle cx="40" cy="156" r="6" fill={skin} />
        <circle cx="120" cy="156" r="6" fill={skin} />
        <rect x="70" y="124" width="20" height="16" rx="4" {...paint('lowback')} />
        <path d="M62 138 L98 138 L100 146 L60 146Z" fill="#1C1D21" />
        <ellipse cx="70" cy="157" rx="11" ry="12" {...paint('gluteL')} />
        <ellipse cx="90" cy="157" rx="11" ry="12" {...paint('gluteR')} />
        <ellipse cx="69" cy="204" rx="12" ry="32" {...paint('hamL')} />
        <ellipse cx="91" cy="204" rx="12" ry="32" {...paint('hamR')} />
        <circle cx="69" cy="241" r="5" fill={skin} />
        <circle cx="91" cy="241" r="5" fill={skin} />
        <ellipse cx="68" cy="272" rx="10" ry="24" {...paint('calfL')} />
        <ellipse cx="92" cy="272" rx="10" ry="24" {...paint('calfR')} />
        <ellipse cx="67" cy="310" rx="8" ry="5" fill={skin} />
        <ellipse cx="93" cy="310" rx="8" ry="5" fill={skin} />
      </g>
      <ellipse cx="80" cy="28" rx="16" ry="20" fill={skin} />
      {(hs === 'short' || hs === 'buzz') && <path d="M64 28 Q63 6 80 6 Q97 6 96 28 Q96 42 80 44 Q64 42 64 28Z" fill={hairColor} />}
      {hs === 'curly' && <path d="M60 30 Q56 4 80 2 Q104 4 100 30 Q100 46 80 48 Q60 46 60 30Z" fill={hairColor} />}
      {hs === 'long' && <path d="M63 28 Q60 4 80 4 Q100 4 97 28 L99 66 Q80 72 61 66Z" fill={hairColor} />}
    </svg>
  );
}
