import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';

interface PhaseTimerProps {
  phaseEndsAt: number | null;
  phaseDurationMs: number;
}

export function PhaseTimer({ phaseEndsAt, phaseDurationMs }: PhaseTimerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!phaseEndsAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [phaseEndsAt]);

  if (!phaseEndsAt) return null;

  const remainingMs = Math.max(0, phaseEndsAt - now);
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const label = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  const fraction = phaseDurationMs > 0 ? Math.min(1, remainingMs / phaseDurationMs) : 0;
  const urgent = remainingMs <= 15_000;

  return (
    <div
      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold ${
        urgent
          ? 'border-red-400/60 bg-red-500/15 text-red-200'
          : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
      }`}
      role="timer"
      aria-label={`الوقت المتبقي ${label}`}
    >
      <Timer className="h-4 w-4" aria-hidden />
      <span dir="ltr">{label}</span>
      <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <span
          className={`absolute inset-y-0 right-0 rounded-full ${urgent ? 'bg-red-400' : 'bg-amber-300'}`}
          style={{ width: `${Math.round(fraction * 100)}%` }}
        />
      </span>
    </div>
  );
}
