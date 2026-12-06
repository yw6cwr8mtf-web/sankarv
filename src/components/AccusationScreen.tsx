import { useState } from 'react';
import { Bot, Gavel, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import type { CasePublic, PlayerInfo, RoomPublicState } from '../shared/types';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { soundFx } from '../utils/sound';

interface AccusationScreenProps {
  room: RoomPublicState;
  caseData: CasePublic;
  currentPlayer: PlayerInfo;
  connected: boolean;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onSubmitAccusation: (culpritId: string, weapon: string, motive: string) => void;
  onForceAdvance: () => void;
  onExtendTime: () => void;
}

export function AccusationScreen({
  room,
  caseData,
  currentPlayer,
  connected,
  errorMessage,
  muted,
  onToggleMute,
  onOpenHelp,
  onSubmitAccusation,
  onForceAdvance,
  onExtendTime,
}: AccusationScreenProps) {
  const [culpritId, setCulpritId] = useState<string>('');
  const [weapon, setWeapon] = useState<string>('');
  const [motive, setMotive] = useState<string>('');

  const connectedPlayers = room.players.filter((p) => p.connected);
  const accusedCount = connectedPlayers.filter((p) => p.hasAccused).length;
  const canSubmit =
    Boolean(culpritId && weapon && motive) && !currentPlayer.hasAccused && connected;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    soundFx.playClick();
    onSubmitAccusation(culpritId, weapon, motive);
  };

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] px-4 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 border-b border-[#262C38] pb-4 sm:pb-5">
          <div>
            <p className="text-xs text-[#C89B3C]">القرار النهائي · {caseData.caseNumber}</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EFE6]">
              توجيه الاتهام الرسمي
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#B8B0A0]">
              حدد القاتل الحقيقي وأداة الجريمة والدافع بناءً على الأدلة والاستجوابات.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <PhaseTimer phaseEndsAt={room.phaseEndsAt} phaseDurationMs={room.phaseDurationMs} />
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
            <div className="rounded-lg border border-[#2A303E] bg-[#14171F] px-3.5 py-2 text-center">
              <span className="block text-[11px] text-[#9A9386]">تثبيت الفريق</span>
              <span className="font-mono-tabular text-sm sm:text-base font-bold text-[#C89B3C]">
                {accusedCount} / {connectedPlayers.length}
              </span>
            </div>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#9A9386]">
            الاتهام نهائي ولا يمكن تغييره بعد التثبيت. الحسم المبكر يمنح مكافأة سرعة عند إصابة القاتل.
          </p>
          <div className="flex gap-2">
            {currentPlayer.role === 'lead' && !currentPlayer.rolePerkUsed && (
              <button
                type="button"
                disabled={!connected}
                onClick={() => {
                  soundFx.playClick();
                  onExtendTime();
                }}
                className="min-h-[42px] rounded-lg border border-[#C89B3C]/50 px-3 py-2 text-xs font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10 disabled:opacity-50"
              >
                تمديد الوقت ٣٠ ثانية
              </button>
            )}
            {currentPlayer.isHost && (
              <button
                type="button"
                disabled={!connected}
                onClick={() => {
                  soundFx.playClick();
                  onForceAdvance();
                }}
                className="min-h-[42px] rounded-lg border border-[#2F3646] px-3 py-2 text-xs font-bold text-[#B8B0A0] hover:border-[#C89B3C] hover:text-[#F4EFE6] disabled:opacity-50"
              >
                كشف الحقيقة الآن
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {currentPlayer.hasAccused ? (
          <section className="rounded-xl border border-[#10B981]/50 bg-[#14171F] p-5 sm:p-8 text-center space-y-4">
            <Gavel className="mx-auto h-10 w-10 text-[#C89B3C]" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4EFE6]">
              تم تثبيت اتهامك في سجل المحكمة
            </h2>
            <p className="text-xs sm:text-sm text-[#B8B0A0]">
              بانتظار بقية المحققين لتثبيت اتهاماتهم حتى يتم كشف الحقيقة الكاملة للقضية.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3 pt-2">
              {connectedPlayers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-[#2A303E] bg-[#0C0E12] px-3.5 py-2 text-xs"
                >
                  <span className="font-bold text-[#F4EFE6]">{p.name}</span>
                  {p.isBot && (
                    <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-[#C89B3C]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#E8C97A]">
                      <Bot className="h-3 w-3" aria-hidden />
                      آلي
                    </span>
                  )}
                  <span className="mx-2 text-[#6B7280]">·</span>
                  <span className={p.hasAccused ? 'text-[#10B981]' : 'text-[#9A9386]'}>
                    {p.hasAccused ? 'أصدر حكمه' : 'يفكر...'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
            {/* Step 1: Culprit */}
            <section className="space-y-3">
              <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">١. من هو القاتل؟</h2>
              <div className="grid gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {caseData.suspects.map((s) => {
                  const selected = culpritId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        setCulpritId(s.id);
                      }}
                      className={`min-h-[58px] flex items-center gap-3 rounded-xl border p-3.5 sm:p-4 text-right transition-colors ${
                        selected
                          ? 'border-[#C89B3C] bg-[#C89B3C]/15'
                          : 'border-[#2A303E] bg-[#14171F] hover:border-[#3E4759]'
                      }`}
                    >
                      <SuspectPortrait variant={s.avatarVariant} name={s.name} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#F4EFE6]">{s.name}</div>
                        <div className="truncate text-xs text-[#9A9386]">{s.title}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Weapon & Step 3: Motive */}
            <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
              <section className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">٢. ما هي أداة الجريمة؟</h2>
                <div className="space-y-2">
                  {caseData.candidateWeapons.map((w) => {
                    const selected = weapon === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setWeapon(w);
                        }}
                        className={`min-h-[48px] w-full rounded-xl border px-4 py-3 text-right text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C]/15 text-[#F4EFE6]'
                            : 'border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:border-[#3E4759]'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">٣. ما هو الدافع الحقيقي؟</h2>
                <div className="space-y-2">
                  {caseData.candidateMotives.map((m) => {
                    const selected = motive === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setMotive(m);
                        }}
                        className={`min-h-[48px] w-full rounded-xl border px-4 py-3 text-right text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C]/15 text-[#F4EFE6]'
                            : 'border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:border-[#3E4759]'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="flex justify-end border-t border-[#262C38] pt-4 sm:pt-5">
              <button
                type="submit"
                disabled={!canSubmit}
                className="min-h-[48px] w-full sm:w-auto flex items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-8 py-3.5 text-base font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594] whitespace-nowrap"
              >
                <Gavel className="h-5 w-5" />
                <span>تثبيت الاتهام النهائي</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
