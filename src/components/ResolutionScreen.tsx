import { useEffect } from 'react';
import { Award, Bot, HelpCircle, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import type {
  CasePublic,
  PlayerInfo,
  ResolutionSummary,
  RoomPublicState,
} from '../shared/types';
import { SuspectPortrait } from './SuspectPortrait';
import { AiFailureDecision } from './AiFailureDecision';
import { soundFx } from '../utils/sound';

interface ResolutionScreenProps {
  room: RoomPublicState;
  caseData: CasePublic;
  resolution: ResolutionSummary;
  currentPlayer: PlayerInfo;
  connected: boolean;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onPlayAgain: () => void;
  onRetryAiGeneration: () => void;
  onApproveFastSearch: () => void;
  onLeaveRoom: () => void;
}

export function ResolutionScreen({
  room,
  caseData,
  resolution,
  currentPlayer,
  connected,
  errorMessage,
  muted,
  onToggleMute,
  onOpenHelp,
  onPlayAgain,
  onRetryAiGeneration,
  onApproveFastSearch,
  onLeaveRoom,
}: ResolutionScreenProps) {
  useEffect(() => {
    soundFx.playVerdict(resolution.teamVictory);
  }, [resolution.teamVictory]);

  const culpritSuspect = caseData.suspects.find(
    (s) => s.id === resolution.culpritId
  );
  const rankedResults = [...resolution.playerResults].sort((a, b) => b.score - a.score);
  const cumulative = [...room.players].sort((a, b) => b.totalScore - a.totalScore);

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] px-4 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="كيفية اللعب"
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#2F3646] bg-[#14171F] px-3 py-1.5 text-xs font-semibold text-[#B8B0A0] hover:border-[#C89B3C] hover:text-[#F4EFE6]"
          >
            <HelpCircle className="h-4 w-4" aria-hidden />
            كيف تلعب؟
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex min-h-[40px] items-center rounded-full border border-[#2F3646] bg-[#14171F] px-3 py-1.5 text-[#B8B0A0] hover:border-[#C89B3C] hover:text-[#F4EFE6]"
          >
            {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}
        {/* Outcome Banner */}
        <section
          className={`rounded-xl border p-5 sm:p-8 ${
            resolution.teamVictory
              ? 'border-[#10B981]/50 bg-[#0F1F1A]'
              : 'border-[#DC2626]/50 bg-[#1F1215]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="font-mono-tabular text-xs text-[#B8B0A0]">
                إغلاق الملف · {caseData.caseNumber}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F4EFE6]">
                {resolution.teamVictory
                  ? 'نجح الفريق في كشف القاتل!'
                  : 'أفلت القاتل من العدالة هذه المرة!'}
              </h1>
              <p className="text-xs sm:text-sm text-[#D6CFC2]">
                تمكن {resolution.correctAccusers} من أصل {resolution.playerResults.length} محققين من تحديد الجاني الحقيقي.
              </p>
            </div>
            <Award
              className={`h-10 w-10 sm:h-12 sm:w-12 shrink-0 ${
                resolution.teamVictory ? 'text-[#10B981]' : 'text-[#FCA5A5]'
              }`}
            />
          </div>
        </section>

        {/* True Solution Reconstruction */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-4 sm:space-y-5">
          <h2 className="text-base sm:text-lg font-bold text-[#C89B3C]">ما تكشف من الحقيقة حتى الآن</h2>

          <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3 rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3.5 sm:p-4">
              {culpritSuspect && (
                <SuspectPortrait
                  variant={culpritSuspect.avatarVariant}
                  name={culpritSuspect.name}
                  size="md"
                />
              )}
              <div className="min-w-0">
                <span className="block text-[11px] text-[#9A9386]">القاتل الحقيقي</span>
                <span className="text-base font-bold text-[#F4EFE6]">
                  {resolution.culpritName}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3.5 sm:p-4 flex flex-col justify-center">
              <span className="block text-[11px] text-[#9A9386]">أداة الجريمة</span>
              <span className="text-sm font-bold text-[#F4EFE6]">
                {resolution.trueWeapon}
              </span>
            </div>

            <div className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3.5 sm:p-4 flex flex-col justify-center">
              <span className="block text-[11px] text-[#9A9386]">الدافع الحقيقي</span>
              <span className="text-sm font-bold text-[#F4EFE6]">
                {resolution.trueMotive}
              </span>
            </div>
          </div>

          <p className="rounded-lg border border-[#262C38] bg-[#0C0E12]/60 p-3.5 sm:p-4 text-sm leading-7 text-[#E5DEC9]">
            {resolution.fullSolution}
          </p>

          {resolution.unresolvedDoubt && (
            <div
              data-testid="unresolved-doubt-panel"
              className="rounded-lg border border-[#C89B3C]/40 bg-[#1B1710] p-3.5 sm:p-4 space-y-1.5"
            >
              <h3 className="text-xs sm:text-sm font-bold text-[#FBBF24]">
                الشك المتبقي: لماذا لم تكتمل الحقيقة؟
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#E5DEC9]">
                {resolution.unresolvedDoubt}
              </p>
            </div>
          )}
        </section>

        {/* Awards */}
        {resolution.awards.length > 0 && (
          <section className="rounded-xl border border-[#C89B3C]/40 bg-[#1B1710] p-4 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#FBBF24]">
              <Trophy className="h-5 w-5" aria-hidden />
              ألقاب هذه القضية
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {resolution.awards.map((award) => (
                <div
                  key={`${award.playerId}-${award.title}`}
                  className="rounded-lg border border-[#C89B3C]/25 bg-[#0C0E12]/70 px-3.5 py-2.5"
                >
                  <div className="text-sm font-bold text-[#F4EFE6]">
                    {award.title} — {award.playerName}
                  </div>
                  <div className="text-xs text-[#B8B0A0]">{award.reason}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Player Accuracy Breakdown */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">نتائج المحققين</h2>
          <div className="space-y-3">
            {rankedResults.map((res) => {
              const pickedSuspect = caseData.suspects.find(
                (s) => s.id === res.accusation.culpritId
              );
              return (
                <div
                  key={res.playerId}
                  className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 sm:px-4 py-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
                        {res.playerName}
                        {res.isBot && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C89B3C]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#E8C97A]">
                            <Bot className="h-3 w-3" aria-hidden />
                            آلي
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9A9386]">
                        <span className={res.culpritCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                          القاتل: {pickedSuspect?.name || 'لم يتهم'}
                        </span>
                        <span className={res.weaponCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                          الأداة: {res.accusation.weapon || '—'}
                        </span>
                        <span className={res.motiveCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                          الدافع: {res.accusation.motive || '—'}
                        </span>
                      </div>
                    </div>
                    <div className="font-mono-tabular text-base sm:text-lg font-bold text-[#C89B3C] shrink-0">
                      {res.score} نقطة
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#262C38] pt-2 text-[11px] text-[#9A9386]">
                    <span>اكتشاف: {res.breakdown.discovery}</span>
                    <span>مشاركة: {res.breakdown.sharing}</span>
                    <span>استجواب: {res.breakdown.interrogation}</span>
                    <span>اتهام: {res.breakdown.accusation}</span>
                    <span>سرعة: {res.breakdown.speed}</span>
                    <span className="font-bold text-[#E5DEC9]">المجموع التراكمي: {res.totalScore}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Cumulative room scoreboard */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">
            لوحة شرف الغرفة (عبر القضايا)
          </h2>
          <ol className="space-y-2">
            {cumulative.map((p, idx) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 py-2.5"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
                  <span className="font-mono-tabular text-[#C89B3C]">{idx + 1}</span>
                  {p.name}
                  {p.isBot && <Bot className="h-3.5 w-3.5 text-[#E8C97A]" aria-label="محقق آلي" />}
                </span>
                <span className="font-mono-tabular text-sm font-bold text-[#C89B3C]">
                  {p.totalScore} نقطة
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* Story timeline recap */}
        {resolution.timeline.length > 0 && (
          <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">
              القصة الحقيقية جولة بعد جولة
            </h2>
            <ol className="space-y-2.5">
              {resolution.timeline.map((entry) => (
                <li
                  key={`${entry.round}-${entry.title}`}
                  className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#FBBF24]">{entry.title}</span>
                    <span className="font-mono-tabular text-[#9A9386]">
                      {entry.round <= room.maxRounds ? `جولة ${entry.round}` : 'الخاتمة'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#D6CFC2]">
                    {entry.description}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {room.aiFailure && (
          <AiFailureDecision
            failure={room.aiFailure}
            isHost={currentPlayer.isHost}
            isGenerating={room.isGenerating}
            connected={connected}
            onRetryAiGeneration={onRetryAiGeneration}
            onApproveFastSearch={onApproveFastSearch}
          />
        )}

        {/* Replay Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 sm:gap-4 pt-2">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="min-h-[44px] w-full sm:w-auto rounded-lg border border-[#2F3646] bg-[#14171F] px-5 py-3 text-sm font-semibold text-[#B8B0A0] hover:text-[#F4EFE6] transition-colors whitespace-nowrap"
          >
            مغادرة الغرفة
          </button>

          {currentPlayer.isHost ? (
            <button
              type="button"
              data-start="true"
              disabled={room.isGenerating || !connected || room.aiFailure !== null}
              onClick={() => {
                soundFx.playClick();
                onPlayAgain();
              }}
              className="min-h-[48px] w-full sm:w-auto flex items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-5 sm:px-7 py-3.5 text-sm sm:text-base font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:opacity-60 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>
                {room.isGenerating
                  ? 'جارٍ توليد قضية جديدة بالكامل...'
                  : 'قضية جديدة بأحداث وقصة مختلفة'}
              </span>
            </button>
          ) : (
            <p className="text-center sm:text-right text-sm text-[#9A9386]">
              {room.isGenerating
                ? 'جارٍ إعداد القضية الجديدة...'
                : 'بانتظار قائد الغرفة لبدء قضية جديدة...'}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
