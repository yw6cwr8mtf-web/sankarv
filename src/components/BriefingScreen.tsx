import { Bot, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import type { CasePublic, PlayerInfo, RoomPublicState } from '../shared/types';
import { SceneVisual } from './SceneVisual';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { soundFx } from '../utils/sound';

interface BriefingScreenProps {
  room: RoomPublicState;
  caseData: CasePublic;
  currentPlayer: PlayerInfo;
  connected: boolean;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onReadyInvestigate: () => void;
  onForceAdvance: () => void;
  onExtendTime: () => void;
}

const ROLE_PERK_TEXT: Record<PlayerInfo['role'], string> = {
  lead: 'قدرتك الخاصة: يمكنك تمديد وقت أي مرحلة ٣٠ ثانية مرة واحدة في القضية.',
  forensic: 'قدرتك الخاصة: أول دليل طب شرعي تفحصه كل جولة مجاني.',
  analyst: 'قدرتك الخاصة: أول سجل تفحصه كل جولة مجاني، وتصلك تلميحات تناقض من الأدلة المشتركة.',
  interrogator: 'قدرتك الخاصة: أول سؤال جاهز تستجوب به كل جولة مجاني.',
};

export function BriefingScreen({
  room,
  caseData,
  currentPlayer,
  connected,
  errorMessage,
  muted,
  onToggleMute,
  onOpenHelp,
  onReadyInvestigate,
  onForceAdvance,
  onExtendTime,
}: BriefingScreenProps) {
  const connectedPlayers = room.players.filter((p) => p.connected);
  const readyCount = connectedPlayers.filter((p) => p.ready).length;

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">
        {/* Case Dossier Header */}
        <header className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 border-b border-[#262C38] pb-4">
          <div>
            <p className="font-mono-tabular text-xs text-[#C89B3C]">
              {caseData.caseNumber} · ملف سري للغاية
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F4EFE6]">
              {caseData.title}
            </h1>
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
            <div className="text-xs sm:text-sm text-[#B8B0A0]">
              دورك في الفريق: <strong className="text-[#F4EFE6]">{currentPlayer.roleTitle}</strong>
            </div>
          </div>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        {/* Scene + Victim Briefing */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12 items-stretch">
          <SceneVisual
            settingKey={caseData.settingKey}
            title={caseData.title}
            className="lg:col-span-6 rounded-xl aspect-[16/10] sm:aspect-auto min-h-[180px] sm:min-h-[260px]"
          />

          <section className="lg:col-span-6 rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 flex flex-col justify-between space-y-4 sm:space-y-5">
            <div className="space-y-3.5 sm:space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9A9386]">
                <span>الضحية: <strong className="text-[#F1ECE1]">{caseData.victimName}</strong></span>
                <span aria-hidden="true">·</span>
                <span>الصفة: {caseData.victimTitle}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-2.5 sm:p-3">
                  <span className="block text-[11px] text-[#9A9386]">وقت الوفاة المقدّر</span>
                  <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F4EFE6]">
                    {caseData.timeOfDeath}
                  </span>
                </div>
                <div className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-2.5 sm:p-3">
                  <span className="block text-[11px] text-[#9A9386]">السبب الظاهري</span>
                  <span className="text-xs sm:text-sm font-bold text-[#FCA5A5]">
                    {caseData.causeOfDeath}
                  </span>
                </div>
              </div>

              <p className="text-sm leading-7 text-[#D6CFC2]">
                {caseData.openingSummary}
              </p>
              <p className="text-xs leading-6 text-[#9A9386]">
                {caseData.settingDescription}
              </p>
            </div>

            <p className="rounded-lg border border-[#C89B3C]/30 bg-[#C89B3C]/10 px-3 py-2 text-xs leading-relaxed text-[#E8C97A]">
              {ROLE_PERK_TEXT[currentPlayer.role]}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 border-t border-[#262C38] pt-4">
              <span className="font-mono-tabular text-xs text-[#B8B0A0]">
                جاهز للدخول: {readyCount} / {connectedPlayers.length} محققين
                {room.players.some((p) => p.isBot) && (
                  <span className="mt-1 flex items-center gap-1 text-[#9A9386]">
                    <Bot className="h-3.5 w-3.5" aria-hidden />
                    المحققون الآليون جاهزون وسيبدؤون معك
                  </span>
                )}
              </span>
              <div className="flex flex-wrap gap-2">
                {currentPlayer.role === 'lead' && !currentPlayer.rolePerkUsed && (
                  <button
                    type="button"
                    disabled={!connected}
                    onClick={() => {
                      soundFx.playClick();
                      onExtendTime();
                    }}
                    className="min-h-[48px] rounded-lg border border-[#C89B3C]/50 px-4 py-3 text-sm font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10 disabled:opacity-50"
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
                    className="min-h-[48px] rounded-lg border border-[#2F3646] px-4 py-3 text-sm font-bold text-[#B8B0A0] hover:border-[#C89B3C] hover:text-[#F4EFE6] disabled:opacity-50"
                  >
                    بدء التحقيق الآن
                  </button>
                )}
                <button
                  type="button"
                  disabled={currentPlayer.ready || !connected}
                  onClick={() => {
                    soundFx.playClick();
                    onReadyInvestigate();
                  }}
                  className={`min-h-[48px] w-full sm:w-auto rounded-lg px-6 py-3 text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    currentPlayer.ready
                      ? 'border border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]'
                      : 'bg-[#C89B3C] text-[#0C0E12] hover:bg-[#D4AA4D]'
                  } disabled:cursor-default`}
                >
                  {currentPlayer.ready ? 'تم تأكيد الجاهزية (بانتظار الفريق)' : 'دخول مسرح الجريمة'}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* 4 Suspects Overview */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">قائمة المشتبه بهم الأربعة</h2>
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {caseData.suspects.map((suspect) => (
              <article
                key={suspect.id}
                className="rounded-xl border border-[#2A303E] bg-[#14171F] p-3.5 sm:p-4 space-y-2.5 sm:space-y-3"
              >
                <div className="flex items-center gap-3">
                  <SuspectPortrait variant={suspect.avatarVariant} name={suspect.name} size="md" />
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-[#F4EFE6]">
                      {suspect.name}
                    </h3>
                    <p className="truncate text-xs text-[#C89B3C]">{suspect.title}</p>
                    <p className="text-[11px] text-[#9A9386]">{suspect.age} عاماً</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#B8B0A0]">
                  {suspect.relationToVictim} · {suspect.demeanor}
                </p>
                <p className="border-t border-[#262C38] pt-2 text-xs text-[#D6CFC2]">
                  <span className="text-[#9A9386]">الإفادة الأولية: </span>
                  {suspect.alibi}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
