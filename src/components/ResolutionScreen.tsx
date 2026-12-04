import { useEffect } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import type {
  CasePublic,
  PlayerInfo,
  ResolutionSummary,
  RoomPublicState,
} from '../shared/types';
import { SuspectPortrait } from './SuspectPortrait';
import { soundFx } from '../utils/sound';

interface ResolutionScreenProps {
  room: RoomPublicState;
  caseData: CasePublic;
  resolution: ResolutionSummary;
  currentPlayer: PlayerInfo;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

export function ResolutionScreen({
  room,
  caseData,
  resolution,
  currentPlayer,
  onPlayAgain,
  onLeaveRoom,
}: ResolutionScreenProps) {
  useEffect(() => {
    soundFx.playVerdict(resolution.teamVictory);
  }, [resolution.teamVictory]);

  const culpritSuspect = caseData.suspects.find(
    (s) => s.id === resolution.culpritId
  );

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] px-4 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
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

        {/* Player Accuracy Breakdown */}
        <section className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">نتائج المحققين</h2>
          <div className="space-y-3">
            {resolution.playerResults.map((res) => {
              const pickedSuspect = caseData.suspects.find(
                (s) => s.id === res.accusation.culpritId
              );
              return (
                <div
                  key={res.playerId}
                  className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3.5 sm:px-4 py-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-bold text-[#F4EFE6]">
                      {res.playerName}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9A9386]">
                      <span className={res.culpritCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                        القاتل: {pickedSuspect?.name || 'غير محدد'}
                      </span>
                      <span className={res.weaponCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                        الأداة: {res.accusation.weapon}
                      </span>
                      <span className={res.motiveCorrect ? 'text-[#10B981]' : 'text-[#FCA5A5]'}>
                        الدافع: {res.accusation.motive}
                      </span>
                    </div>
                  </div>
                  <div className="font-mono-tabular text-base sm:text-lg font-bold text-[#C89B3C] shrink-0">
                    {res.score} / 100
                  </div>
                </div>
              );
            })}
          </div>
        </section>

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
              disabled={room.isGenerating}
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
