import { Loader2, RefreshCw, Search, Sparkles } from 'lucide-react';
import type { AiGenerationFailure } from '../shared/types';
import { soundFx } from '../utils/sound';

interface AiFailureDecisionProps {
  failure: AiGenerationFailure;
  isHost: boolean;
  isGenerating: boolean;
  connected: boolean;
  onRetryAiGeneration: () => void;
  onApproveFastSearch: () => void;
}

/**
 * Host decision shown when AI creative case generation fails at game start
 * or rematch. The game never switches to fast search on its own: the host
 * retries AI generation or explicitly approves fast search. Non-host
 * players only see that they are waiting for the host.
 */
export function AiFailureDecision({
  failure,
  isHost,
  isGenerating,
  connected,
  onRetryAiGeneration,
  onApproveFastSearch,
}: AiFailureDecisionProps) {
  const actionsDisabled = isGenerating || !connected;
  return (
    <section
      role="alertdialog"
      aria-label="تعذّر التأليف الإبداعي"
      data-testid="ai-failure-decision"
      className="rounded-xl border border-[#C89B3C]/50 bg-[#1B1710] p-4 sm:p-5 space-y-3"
    >
      <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#FBBF24]">
        <Sparkles className="h-5 w-5 shrink-0" aria-hidden />
        تعذّر التأليف الإبداعي
      </h2>
      <p className="text-sm leading-relaxed text-[#E5DEC9]">{failure.message}</p>
      <p className="text-sm leading-relaxed text-[#D6CFC2]">
        لم تبدأ القضية بعد، ولن ننتقل إلى البحث السريع تلقائيًا.
        {failure.attempts > 1 ? ` عدد المحاولات الفاشلة حتى الآن: ${failure.attempts}.` : ''}
      </p>

      {isGenerating ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-[#C89B3C]" role="status">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden />
          جارٍ إعادة محاولة التأليف الإبداعي...
        </p>
      ) : isHost ? (
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={actionsDisabled || !failure.canRetry}
            onClick={() => {
              soundFx.playClick();
              onRetryAiGeneration();
            }}
            className="min-h-[48px] flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-4 py-3 text-sm sm:text-base font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#2F3646] disabled:text-[#8E95A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1710]"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden />
            إعادة المحاولة
          </button>
          <button
            type="button"
            disabled={actionsDisabled}
            onClick={() => {
              soundFx.playClick();
              onApproveFastSearch();
            }}
            className="min-h-[48px] flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#C89B3C]/60 bg-[#0C0E12]/70 px-4 py-3 text-sm sm:text-base font-bold text-[#F4EFE6] transition-colors hover:border-[#C89B3C] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B1710]"
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden />
            الموافقة على البحث السريع
          </button>
        </div>
      ) : (
        <p className="rounded-lg border border-[#2A303E] bg-[#0C0E12]/70 px-4 py-3 text-center text-sm text-[#B8B0A0]">
          بانتظار قرار مضيف الغرفة: إعادة محاولة التأليف الإبداعي أو الموافقة على البحث السريع...
        </p>
      )}
    </section>
  );
}
