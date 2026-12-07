import { useEffect, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  HelpCircle,
  RotateCcw,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  CasePublic,
  PlayerInfo,
  ResolutionSummary,
  RoomPublicState,
} from '../shared/types';
import { SuspectPortrait } from './SuspectPortrait';
import { AiFailureDecision } from './AiFailureDecision';
import { motiveIcon, professionIcon, weaponIcon } from './gameIcons';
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

function VerdictMark({ correct, label }: { correct: boolean; label: string }) {
  return (
    <span
      className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
        correct
          ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#6EE7B7]'
          : 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#FCA5A5]'
      }`}
    >
      {correct ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
      <span className="max-w-[160px] truncate">{label}</span>
    </span>
  );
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
  const [truthExpanded, setTruthExpanded] = useState(false);
  const [selectedTimelineRound, setSelectedTimelineRound] = useState<number | null>(null);
  const [expandedAward, setExpandedAward] = useState<string | null>(null);

  useEffect(() => {
    soundFx.playVerdict(resolution.teamVictory);
  }, [resolution.teamVictory]);

  const culpritSuspect = caseData.suspects.find((s) => s.id === resolution.culpritId);
  const rankedResults = [...resolution.playerResults].sort((a, b) => b.score - a.score);
  const cumulative = [...room.players].sort((a, b) => b.totalScore - a.totalScore);
  const WeaponIcon = weaponIcon(resolution.trueWeapon);
  const MotiveIcon = motiveIcon(resolution.trueMotive);
  const selectedTimelineEntry =
    resolution.timeline.find((e) => e.round === selectedTimelineRound) ?? null;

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

        {/* Outcome banner */}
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
              aria-hidden
            />
          </div>
        </section>

        {/* Culprit reveal: portrait + weapon/motive chips */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <div className="relative shrink-0">
              {culpritSuspect && (
                <SuspectPortrait
                  variant={culpritSuspect.avatarVariant}
                  name={culpritSuspect.name}
                  title={culpritSuspect.title}
                  age={culpritSuspect.age}
                  size="xl"
                  className="ring-2 ring-[#DC2626]/70"
                />
              )}
              <span className="absolute -bottom-2 right-1/2 flex translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Skull className="h-3 w-3" aria-hidden />
                القاتل
              </span>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-right">
              <p className="text-lg font-bold text-[#F4EFE6] sm:text-xl">{resolution.culpritName}</p>
              {culpritSuspect && (
                <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm font-semibold text-[#C89B3C] sm:justify-start">
                  {(() => {
                    const ProfessionIcon = professionIcon(culpritSuspect.title);
                    return <ProfessionIcon className="h-4 w-4 shrink-0" aria-hidden />;
                  })()}
                  {culpritSuspect.title}
                </p>
              )}
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                <span className="flex items-center gap-2 rounded-full border border-[#2F3646] bg-[#0C0E12]/80 px-3 py-1.5 text-xs font-bold text-[#E5DEC9]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C89B3C] text-[#0C0E12]" aria-hidden="true">
                    <WeaponIcon className="h-4 w-4" />
                  </span>
                  {resolution.trueWeapon}
                </span>
                <span className="flex items-center gap-2 rounded-full border border-[#2F3646] bg-[#0C0E12]/80 px-3 py-1.5 text-xs font-bold text-[#E5DEC9]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C89B3C] text-[#0C0E12]" aria-hidden="true">
                    <MotiveIcon className="h-4 w-4" />
                  </span>
                  {resolution.trueMotive}
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-expanded={truthExpanded}
              onClick={() => setTruthExpanded((prev) => !prev)}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#C89B3C]/50 px-4 py-2 text-xs font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10"
            >
              {truthExpanded ? 'إخفاء الحقيقة' : 'الحقيقة كاملة'}
              {truthExpanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          {truthExpanded && (
            <div className="mt-4 space-y-3">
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
            </div>
          )}
        </section>

        {/* Visual timeline strip */}
        {resolution.timeline.length > 0 && (
          <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">القصة جولة بعد جولة</h2>
            <div className="relative">
              <div className="absolute inset-x-4 top-5 h-0.5 bg-[#262C38]" aria-hidden="true" />
              <div className="relative flex justify-between gap-1 overflow-x-auto pb-1">
                {resolution.timeline.map((entry) => {
                  const isFinale = entry.round > room.maxRounds;
                  const selected = selectedTimelineRound === entry.round;
                  return (
                    <button
                      key={`${entry.round}-${entry.title}`}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${isFinale ? 'الخاتمة' : `جولة ${entry.round}`}: ${entry.title}`}
                      onClick={() => setSelectedTimelineRound((prev) => (prev === entry.round ? null : entry.round))}
                      className="flex min-w-[64px] flex-col items-center gap-1.5 px-1"
                    >
                      <span
                        className={`z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C] text-[#0C0E12]'
                            : isFinale
                              ? 'border-[#DC2626]/70 bg-[#1F1215] text-[#FCA5A5]'
                              : 'border-[#2F3646] bg-[#0C0E12] text-[#C89B3C] hover:border-[#C89B3C]'
                        }`}
                      >
                        {isFinale ? <Skull className="h-[18px] w-[18px]" aria-hidden /> : <Zap className="h-[18px] w-[18px]" aria-hidden />}
                      </span>
                      <span className={`text-center text-[10px] font-bold leading-tight ${selected ? 'text-[#F4EFE6]' : 'text-[#9A9386]'}`}>
                        {isFinale ? 'الخاتمة' : `جولة ${entry.round}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {selectedTimelineEntry ? (
              <div className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 py-3">
                <p className="text-sm font-bold text-[#FBBF24]">{selectedTimelineEntry.title}</p>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#D6CFC2]">
                  {selectedTimelineEntry.description}
                </p>
              </div>
            ) : (
              <p className="text-center text-[11px] text-[#9A9386]">اضغط عقدة على الخط الزمني لقراءة ما حدث فيها.</p>
            )}
          </section>
        )}

        {/* Awards as badges */}
        {resolution.awards.length > 0 && (
          <section className="rounded-xl border border-[#C89B3C]/40 bg-[#1B1710] p-4 sm:p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#FBBF24]">
              <Trophy className="h-5 w-5" aria-hidden />
              ألقاب هذه القضية
            </h2>
            <div className="flex flex-wrap gap-2">
              {resolution.awards.map((award) => {
                const key = `${award.playerId}-${award.title}`;
                const expanded = expandedAward === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedAward((prev) => (prev === key ? null : key))}
                    className={`flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
                      expanded
                        ? 'border-[#C89B3C] bg-[#C89B3C] text-[#0C0E12]'
                        : 'border-[#C89B3C]/40 bg-[#0C0E12]/70 text-[#F4EFE6] hover:border-[#C89B3C]'
                    }`}
                  >
                    <Award className="h-4 w-4 shrink-0" aria-hidden />
                    {award.title} — {award.playerName}
                  </button>
                );
              })}
            </div>
            {expandedAward && (
              <p className="rounded-lg bg-[#0C0E12]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#E5DEC9]">
                {resolution.awards.find((a) => `${a.playerId}-${a.title}` === expandedAward)?.reason}
              </p>
            )}
          </section>
        )}

        {/* Player results */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">نتائج المحققين</h2>
          <div className="space-y-3">
            {rankedResults.map((res, idx) => {
              const pickedSuspect = caseData.suspects.find((s) => s.id === res.accusation.culpritId);
              return (
                <div
                  key={res.playerId}
                  className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 sm:px-4 py-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
                      {idx === 0 && <Crown className="h-4 w-4 text-[#FBBF24]" aria-label="الأول" />}
                      {res.playerName}
                      {res.isBot && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#C89B3C]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#E8C97A]">
                          <Bot className="h-3 w-3" aria-hidden />
                          آلي
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tabular text-base sm:text-lg font-bold text-[#C89B3C] shrink-0">
                      {res.score} نقطة
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <VerdictMark correct={res.culpritCorrect} label={pickedSuspect?.name || 'لم يتهم'} />
                    <VerdictMark correct={res.weaponCorrect} label={res.accusation.weapon || '—'} />
                    <VerdictMark correct={res.motiveCorrect} label={res.accusation.motive || '—'} />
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
                  {idx === 0 && <Crown className="h-4 w-4 text-[#FBBF24]" aria-hidden />}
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

        {/* Replay actions */}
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
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden />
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
