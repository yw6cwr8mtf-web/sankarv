import { useState } from 'react';
import { Bot, Check, Gavel, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import type { CasePublic, PlayerInfo, RoomPublicState } from '../shared/types';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { motiveIcon, professionIcon, weaponIcon } from './gameIcons';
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

  const selectedCulprit = caseData.suspects.find((s) => s.id === culpritId);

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
              اضغط الصور والأيقونات لاختيار القاتل والأداة والدافع. الاتهام نهائي، والحسم المبكر يمنح مكافأة سرعة.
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

        <div className="flex flex-wrap items-center justify-end gap-2">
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
            <Gavel className="mx-auto h-10 w-10 text-[#C89B3C]" aria-hidden />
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
                  className="flex items-center gap-2 rounded-full border border-[#2A303E] bg-[#0C0E12] px-3.5 py-2 text-xs"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full ${p.hasAccused ? 'bg-[#10B981] text-[#0C0E12]' : 'bg-[#262C38] text-[#9A9386]'}`}
                    aria-hidden="true"
                  >
                    {p.hasAccused && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="font-bold text-[#F4EFE6]">{p.name}</span>
                  {p.isBot && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C89B3C]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#E8C97A]">
                      <Bot className="h-3 w-3" aria-hidden />
                      آلي
                    </span>
                  )}
                  <span className={p.hasAccused ? 'text-[#10B981]' : 'text-[#9A9386]'}>
                    {p.hasAccused ? 'أصدر حكمه' : 'يفكر...'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Culprit portrait cards */}
            <section className="space-y-3">
              <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">١. من هو القاتل؟</h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {caseData.suspects.map((s) => {
                  const selected = culpritId === s.id;
                  const ProfessionIcon = professionIcon(s.title);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        soundFx.playClick();
                        setCulpritId(s.id);
                      }}
                      className={`relative flex min-h-[150px] flex-col items-center gap-1.5 rounded-xl border-2 p-3.5 text-center transition-colors ${
                        selected
                          ? 'border-[#C89B3C] bg-[#C89B3C]/15'
                          : 'border-[#2A303E] bg-[#14171F] hover:border-[#3E4759]'
                      }`}
                    >
                      {selected && (
                        <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#C89B3C] text-[#0C0E12]" aria-hidden="true">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                      <SuspectPortrait
                        variant={s.avatarVariant}
                        name={s.name}
                        title={s.title}
                        age={s.age}
                        size="xl"
                      />
                      <span className="w-full truncate text-sm font-bold text-[#F4EFE6]">{s.name}</span>
                      <span className="flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-[#C89B3C]">
                        <ProfessionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{s.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Steps 2 & 3: icon pickers */}
            <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
              <section className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">٢. ما هي أداة الجريمة؟</h2>
                <div className="grid grid-cols-1 gap-2">
                  {caseData.candidateWeapons.map((w) => {
                    const selected = weapon === w;
                    const Icon = weaponIcon(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          soundFx.playClick();
                          setWeapon(w);
                        }}
                        className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-right text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C]/15 text-[#F4EFE6]'
                            : 'border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:border-[#3E4759]'
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${selected ? 'bg-[#C89B3C] text-[#0C0E12]' : 'bg-[#0C0E12] text-[#C89B3C]'}`} aria-hidden="true">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="flex-1">{w}</span>
                        {selected && <Check className="h-5 w-5 shrink-0 text-[#C89B3C]" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6]">٣. ما هو الدافع الحقيقي؟</h2>
                <div className="grid grid-cols-1 gap-2">
                  {caseData.candidateMotives.map((m) => {
                    const selected = motive === m;
                    const Icon = motiveIcon(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          soundFx.playClick();
                          setMotive(m);
                        }}
                        className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-right text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C]/15 text-[#F4EFE6]'
                            : 'border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:border-[#3E4759]'
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${selected ? 'bg-[#C89B3C] text-[#0C0E12]' : 'bg-[#0C0E12] text-[#C89B3C]'}`} aria-hidden="true">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="flex-1">{m}</span>
                        {selected && <Check className="h-5 w-5 shrink-0 text-[#C89B3C]" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Selection summary + submit */}
            <div className="flex flex-col gap-3 border-t border-[#262C38] pt-4 sm:pt-5">
              {(selectedCulprit || weapon || motive) && (
                <p className="text-center text-xs text-[#9A9386]" aria-live="polite">
                  اتهامك: {selectedCulprit ? selectedCulprit.name : '؟'} · {weapon || '؟'} · {motive || '؟'}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#C89B3C] px-8 py-3.5 text-base font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594] sm:w-auto"
                >
                  <Gavel className="h-5 w-5" aria-hidden />
                  <span>تثبيت الاتهام النهائي</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
