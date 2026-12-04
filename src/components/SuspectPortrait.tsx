interface SuspectPortraitProps {
  variant: number;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const ACCENTS = ['#C89B3C', '#94A3B8', '#D97706', '#A78BFA', '#64748B'];

export function SuspectPortrait({ variant, name, size = 'md' }: SuspectPortraitProps) {
  const idx = Math.abs(variant) % 5;
  const accent = ACCENTS[idx];
  const dims =
    size === 'sm' ? 'h-10 w-10' : size === 'lg' ? 'h-20 w-20' : 'h-14 w-14';

  return (
    <div
      className={`${dims} shrink-0 overflow-hidden rounded-lg border border-[#2D3342] bg-[#101319] flex items-center justify-center`}
      aria-label={`صورة المشتبه به ${name}`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#101319" />
        <circle cx="32" cy="32" r="26" fill="#181C26" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
        {/* Shoulders / Coat */}
        <path
          d="M12 60c2-12 10-17 20-17s18 5 20 17"
          fill="#222836"
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {/* Collar / Tie */}
        <path d="M26 44l6 8 6-8" fill="none" stroke="#E5DEC9" strokeOpacity="0.55" strokeWidth="1.4" />
        {/* Head */}
        <circle cx="32" cy="27" r="10.5" fill="#2A3140" stroke="#E5DEC9" strokeOpacity="0.35" strokeWidth="1" />
        {/* Variant accessories */}
        {idx === 0 && (
          <>
            {/* Fedora Hat */}
            <path d="M17 21h30" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M22 21l2-8h16l2 8z" fill="#161922" stroke={accent} strokeWidth="1.2" />
          </>
        )}
        {idx === 1 && (
          <>
            {/* Vintage Hair Wave + Earrings */}
            <path d="M21 25c0-7 5-12 11-12s11 5 11 12" fill="none" stroke={accent} strokeWidth="2.2" />
            <circle cx="20.5" cy="30" r="1.5" fill={accent} />
            <circle cx="43.5" cy="30" r="1.5" fill={accent} />
          </>
        )}
        {idx === 2 && (
          <>
            {/* Round Spectacles */}
            <circle cx="27.5" cy="27" r="3.2" fill="none" stroke={accent} strokeWidth="1.4" />
            <circle cx="36.5" cy="27" r="3.2" fill="none" stroke={accent} strokeWidth="1.4" />
            <path d="M30.7 27h2.6" stroke={accent} strokeWidth="1.2" />
          </>
        )}
        {idx === 3 && (
          <>
            {/* Scarf & Beret */}
            <path d="M21 20c3-5 19-6 23 0" fill="#2A1D24" stroke={accent} strokeWidth="1.5" />
            <path d="M22 44c4 3 16 3 20 0" stroke={accent} strokeWidth="2" />
          </>
        )}
        {idx === 4 && (
          <>
            {/* Monocle & Epaulettes */}
            <circle cx="36.5" cy="26.5" r="3.4" fill="none" stroke={accent} strokeWidth="1.4" />
            <path d="M39.9 28l2 9" stroke={accent} strokeWidth="0.9" strokeDasharray="1.5 1.5" />
            <path d="M16 48h6M42 48h6" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}
