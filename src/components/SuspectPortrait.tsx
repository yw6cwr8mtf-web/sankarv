import { derivePortraitTraits, portraitSeedFor } from '../game/portraitSeed';

interface SuspectPortraitProps {
  /** Legacy variant index (kept for compatibility; identity seed drives the look). */
  variant?: number;
  name: string;
  title?: string;
  age?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const PALETTES = [
  { accent: '#C89B3C', coat: '#2A2418', bg: '#181410' },
  { accent: '#94A3B8', coat: '#1E2633', bg: '#12161F' },
  { accent: '#D97706', coat: '#2B1D12', bg: '#171310' },
  { accent: '#A78BFA', coat: '#241E33', bg: '#14111C' },
  { accent: '#64748B', coat: '#20262E', bg: '#11151A' },
  { accent: '#34D399', coat: '#14261E', bg: '#0F1713' },
  { accent: '#F472B6', coat: '#2B1A22', bg: '#180F14' },
  { accent: '#38BDF8', coat: '#152430', bg: '#0E141B' },
];

const SKIN_TONES = ['#3A3F4C', '#4A4038', '#5C4A3A', '#2E3442'];
const HAIR_COLORS = ['#14161C', '#241C14', '#3A2E1E', '#4A4A52', '#1C1C22', '#5C4A2E'];

export function SuspectPortrait({
  name,
  title,
  age,
  size = 'md',
  className = '',
}: SuspectPortraitProps) {
  const traits = derivePortraitTraits(portraitSeedFor(name, title, age));
  const palette = PALETTES[traits.palette];
  const skin = SKIN_TONES[traits.skinTone];
  const hair = HAIR_COLORS[traits.hairStyle % HAIR_COLORS.length];
  const dims =
    size === 'sm'
      ? 'h-10 w-10'
      : size === 'lg'
        ? 'h-20 w-20'
        : size === 'xl'
          ? 'h-28 w-28'
          : 'h-14 w-14';

  return (
    <div
      className={`${dims} shrink-0 overflow-hidden bg-[#101319] ${className}`}
      style={{
        border: `1.5px solid ${palette.accent}55`,
        borderRadius: traits.frame === 2 ? '50% 50% 12px 12px / 42% 42% 12px 12px' : '12px',
        boxShadow: traits.frame === 1 ? `inset 0 0 0 3px #101319, inset 0 0 0 4.5px ${palette.accent}44` : undefined,
      }}
      role="img"
      aria-label={`صورة ${name}`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill={palette.bg} />
        {/* Background patterns */}
        {traits.background === 1 && (
          <g fill={palette.accent} opacity="0.14">
            {[10, 22, 34, 46, 58].map((x) =>
              [8, 20, 32, 44, 56].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />),
            )}
          </g>
        )}
        {traits.background === 2 && (
          <g stroke={palette.accent} strokeWidth="1" opacity="0.12">
            {[-20, -6, 8, 22, 36, 50, 64].map((o) => (
              <line key={o} x1={o} y1="64" x2={o + 28} y2="0" />
            ))}
          </g>
        )}
        {traits.background === 3 && (
          <g fill="none" stroke={palette.accent} opacity="0.16">
            <circle cx="32" cy="30" r="24" strokeWidth="1" />
            <circle cx="32" cy="30" r="17" strokeWidth="0.8" />
          </g>
        )}
        <circle cx="32" cy="30" r="25" fill="#FFFFFF" opacity="0.03" />

        {/* Shoulders / coat */}
        <path
          d="M10 64c2.5-13 11-19 22-19s19.5 6 22 19z"
          fill={palette.coat}
          stroke={palette.accent}
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        {/* Collar variants */}
        {traits.collar === 0 && (
          <path d="M26 45l6 9 6-9" fill="none" stroke="#E5DEC9" strokeOpacity="0.6" strokeWidth="1.5" />
        )}
        {traits.collar === 1 && (
          <g fill={palette.accent}>
            <path d="M32 49l-6-3v6z" />
            <path d="M32 49l6-3v6z" />
            <circle cx="32" cy="49" r="1.6" />
          </g>
        )}
        {traits.collar === 2 && (
          <path d="M24 46c3 3 13 3 16 0" fill="none" stroke="#E5DEC9" strokeOpacity="0.5" strokeWidth="1.5" />
        )}

        {/* Head */}
        <ellipse cx="32" cy="28" rx="10.5" ry="11.5" fill={skin} stroke="#E5DEC9" strokeOpacity="0.3" strokeWidth="1" />

        {/* Hair styles */}
        {traits.hairStyle === 0 && (
          <path d="M21.5 26c0-6.5 4.5-10.5 10.5-10.5S42.5 19.5 42.5 26c-3-2.5-7-3.5-10.5-3.5S24.5 23.5 21.5 26z" fill={hair} />
        )}
        {traits.hairStyle === 1 && (
          <path d="M21 27c-1-8 4-13 11-13s12 5 11 13c-1.5-4-4-6-7-6.5-4.5-.8-11 1-15 6.5z" fill={hair} />
        )}
        {traits.hairStyle === 2 && (
          <g fill={hair}>
            <path d="M21.5 26c0-6 4.5-10 10.5-10s10.5 4 10.5 10c-3-2-6.5-3-10.5-3s-7.5 1-10.5 3z" />
            <circle cx="32" cy="13.5" r="3.4" />
          </g>
        )}
        {traits.hairStyle === 3 && (
          <g fill={hair}>
            <path d="M21.5 30c-.5-3 .5-6 2-8l1 8z" />
            <path d="M42.5 30c.5-3-.5-6-2-8l-1 8z" />
          </g>
        )}
        {traits.hairStyle === 4 && (
          <g fill={hair}>
            <path d="M21 24c0-6 5-10 11-10s11 4 11 10l1 12h-4l-1-9c-2-1.5-4.5-2.5-7-2.5s-5 1-7 2.5l-1 9h-4z" />
          </g>
        )}
        {traits.hairStyle === 5 && (
          <path d="M22 25l2-6 3 3 2-5 3 4 3-4 2 5 3-3 2 6c-3-2-6.5-3-10-3s-7 1-10 3z" fill={hair} />
        )}

        {/* Facial hair */}
        {traits.facialHair === 1 && (
          <path d="M24 33c1 5 4.5 7.5 8 7.5s7-2.5 8-7.5c-2.5 1.8-5.5 2.5-8 2.5s-5.5-.7-8-2.5z" fill={hair} opacity="0.9" />
        )}
        {traits.facialHair === 2 && (
          <path d="M27 34.5c1.5-1.2 3.5-1.5 5-.5 1.5-1 3.5-.7 5 .5-1.5 1.4-3.5 2-5 2s-3.5-.6-5-2z" fill={hair} />
        )}

        {/* Earrings */}
        {traits.earrings && (
          <g fill={palette.accent}>
            <circle cx="21.3" cy="31" r="1.4" />
            <circle cx="42.7" cy="31" r="1.4" />
          </g>
        )}

        {/* Accessories */}
        {traits.accessory === 0 && (
          <g>
            <path d="M16 20.5h32" stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M22 20.5l2-8.5h16l2 8.5z" fill="#14161C" stroke={palette.accent} strokeWidth="1.2" />
          </g>
        )}
        {traits.accessory === 1 && (
          <g fill="none" stroke={palette.accent} strokeWidth="1.4">
            <circle cx="27.5" cy="28" r="3.3" />
            <circle cx="36.5" cy="28" r="3.3" />
            <path d="M30.8 28h2.4" strokeWidth="1.2" />
          </g>
        )}
        {traits.accessory === 2 && (
          <g>
            <circle cx="36.8" cy="27.5" r="3.5" fill="none" stroke={palette.accent} strokeWidth="1.4" />
            <path d="M40.2 29.5l2 9" stroke={palette.accent} strokeWidth="0.9" strokeDasharray="1.5 1.5" />
          </g>
        )}
        {traits.accessory === 3 && (
          <path d="M20 20c3.5-5.5 20.5-6.5 24.5 0-3 1.5-7 2-12 2s-9.5-.5-12.5-2z" fill="#1E1620" stroke={palette.accent} strokeWidth="1.4" />
        )}
        {traits.accessory === 4 && (
          <path d="M22 44.5c3.5 2.8 16.5 2.8 20 0" fill="none" stroke={palette.accent} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {traits.accessory === 5 && (
          <g>
            <path d="M22 20c1-4 5-6.5 10-6.5s9 2.5 10 6.5z" fill="#181C26" stroke={palette.accent} strokeWidth="1.2" />
            <path d="M20 20.5h24" stroke={palette.accent} strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {traits.accessory === 6 && (
          <path d="M21.5 23.5c3-2.5 6.5-3.5 10.5-3.5s7.5 1 10.5 3.5" fill="none" stroke={palette.accent} strokeWidth="2.6" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}
