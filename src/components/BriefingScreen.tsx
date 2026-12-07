import { useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  Shield,
  Skull,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { CasePublic, PlayerInfo, RoomPublicState, SuspectPublic } from '../shared/types';
import { SceneVisual } from './SceneVisual';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { professionIcon } from './gameIcons';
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

const ROLE_PERK_SHORT: Record<PlayerInfo['role'], string> = {
  lead: 'قائد الفريق: تمديد وقت مرحلة ٣٠ ثانية مرة واحدة',
  forensic: 'خبير جنائي: أول دليل طب شرعي كل جولة مجاناً',
  analyst: 'محلل: أول سجل كل جولة مجاناً + تلميحات تناقض',
  interrogator: 'مستجوب: أول سؤال جاهز كل جولة مجاناً',
};

function firstSentence(text: string): string {
  const match = text.match(/^[^.!؟]+[.!؟]?/);
  return (match?.[0] ?? text).trim();
}

function SuspectLineupCard({ suspect }: { suspect: SuspectPublic }) {
  const [expanded, setExpanded] = useState(false);
  const ProfessionIcon = professionIcon(suspect.title);
  return (
    <article className="overflow-hidden rounded-xl border border-[#2A303E] bg-[#14171F]">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          soundFx.playClick();
          setExpanded((prev) => !prev);
        }}
        className="flex w-full items-center gap-3 p-3 text-right"
      >
        <SuspectPortrait
          variant={suspect.avatarVariant}
          name={suspect.name}
          title={suspect.title}
          age={suspect.age}
          size="lg"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold text-[#F4EFE6]">{suspect.name}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-[#C89B3C]">
            <ProfessionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{suspect.title}</span>
          </span>
          <span className="mt-1.5 inline-block rounded-full border border-[#2F3646] bg-[#0C0E12]/70 px-2 py-0.5 text-[11px] text-[#B8B0A0]">
            {suspect.relationToVictim}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#9A9386]" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#9A9386]" aria-hidden />
        )}
      </button>
      {expanded && (
        <div className="space-y-2 border-t border-[#262C38] px-3 py-2.5 text-xs leading-relaxed">
          <p className="text-[#B8B0A0]">
            <span className="font-bold text-[#9A9386]">الانطباع: </span>
            {suspect.demeanor} · {suspect.age} عاماً
          </p>
          <p className="rounded-lg bg-[#0C0E12]/70 px-2.5 py-2 text-[#E5DEC9]">
            <span className="font-bold text-[#C89B3C]">إفادته: </span>«{suspect.alibi}»
          </p>
        </div>
      )}
    </article>
  );
}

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
  const [storyExpanded, setStoryExpanded] = useState(false);
  const connectedPlayers = room.players.filter((p) => p.connected);
  const readyCount = connectedPlayers.filter((p) => p.ready).length;
  const hook = firstSentence(caseData.openingSummary);

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">
        {/* Compact header */}
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#262C38] pb-4">
          <div className="min-w-0">
            <p className="font-mono-tabular text-xs text-[#C89B3C]">
              {caseData.caseNumber} · ملف سري للغاية
            </p>
            <h1 className="font-display truncate text-2xl sm:text-3xl lg:text-4xl font-bold text-[#F4EFE6]">
              {caseData.title}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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

        {/* Full-bleed scene with victim card overlay */}
        <section className="relative">
          <SceneVisual
            settingKey={caseData.settingKey}
            title={caseData.title}
            className="rounded-xl aspect-[16/10] sm:aspect-[16/8] min-h-[240px]"
          />
          <div className="absolute inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-3 rounded-xl border border-[#2A303E]/80 bg-[#0C0E12]/85 p-3 backdrop-blur-sm max-w-md">
              <SuspectPortrait name={caseData.victimName} title={caseData.victimTitle} size="lg" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#FCA5A5]">الضحية</p>
                <p className="truncate text-lg font-bold text-[#F4EFE6]">{caseData.victimName}</p>
                <p className="truncate text-xs text-[#C89B3C]">{caseData.victimTitle}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="flex items-center gap-1 rounded-full bg-[#14171F] px-2 py-0.5 text-[11px] font-semibold text-[#E5DEC9]">
                    <Clock className="h-3 w-3 text-[#C89B3C]" aria-hidden />
                    {caseData.timeOfDeath}
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-[#14171F] px-2 py-0.5 text-[11px] font-semibold text-[#FCA5A5]">
                    <Skull className="h-3 w-3" aria-hidden />
                    {caseData.causeOfDeath}
                  </span>
                </div>
              </div>
            </div>
            <p className="hidden sm:block max-w-sm rounded-xl border border-[#2A303E]/80 bg-[#0C0E12]/85 p-3 text-sm leading-relaxed text-[#E5DEC9] backdrop-blur-sm">
              {hook}
            </p>
          </div>
        </section>

        {/* One-line story + expander + role perk */}
        <section className="space-y-3">
          <p className="text-base leading-relaxed text-[#E5DEC9] sm:hidden">{hook}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={storyExpanded}
              onClick={() => {
                soundFx.playClick();
                setStoryExpanded((prev) => !prev);
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#2F3646] bg-[#14171F] px-3 py-1.5 text-xs font-bold text-[#C89B3C] hover:border-[#C89B3C]"
            >
              {storyExpanded ? 'إخفاء القصة' : 'القصة كاملة'}
              {storyExpanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
            </button>
            <span className="flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1.5 text-xs font-semibold text-[#E8C97A]">
              <Zap className="h-3.5 w-3.5" aria-hidden />
              {ROLE_PERK_SHORT[currentPlayer.role]}
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-[#2F3646] bg-[#14171F] px-3 py-1.5 text-xs font-semibold text-[#B8B0A0]">
              <Shield className="h-3.5 w-3.5" aria-hidden />
              دورك: {currentPlayer.roleTitle}
            </span>
          </div>
          {storyExpanded && (
            <div className="space-y-2 rounded-xl border border-[#2A303E] bg-[#14171F] p-4">
              <p className="text-sm leading-7 text-[#D6CFC2]">{caseData.openingSummary}</p>
              <p className="text-xs leading-6 text-[#9A9386]">{caseData.settingDescription}</p>
            </div>
          )}
        </section>

        {/* Suspect lineup */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#F4EFE6]">
            المشتبه بهم الأربعة <span className="text-xs font-semibold text-[#9A9386]">(اضغط بطاقة لقراءة إفادتها)</span>
          </h2>
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {caseData.suspects.map((suspect) => (
              <SuspectLineupCard key={suspect.id} suspect={suspect} />
            ))}
          </div>
        </section>

        {/* Ready controls */}
        <section className="flex flex-col gap-3 border-t border-[#262C38] pt-4 sm:flex-row sm:items-center sm:justify-between">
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
        </section>
      </div>
    </main>
  );
}
