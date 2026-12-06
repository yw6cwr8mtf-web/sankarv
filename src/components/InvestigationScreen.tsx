import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  FileSearch,
  HelpCircle,
  LogOut,
  MessageSquare,
  Pin,
  Search,
  Send,
  Share2,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CasePublic,
  ClueCategory,
  PlayerInfo,
  RoomPublicState,
} from '../shared/types';
import { DIFFICULTY_CONFIG } from '../game/rules';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { soundFx } from '../utils/sound';

interface InvestigationScreenProps {
  room: RoomPublicState;
  caseData: CasePublic;
  currentPlayer: PlayerInfo;
  connected: boolean;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onInspectClue: (clueId: string) => void;
  onShareClue: (clueId: string) => void;
  onInterrogateSuspect: (suspectId: string, question: string, presetIndex?: number) => void;
  onShareInterrogation: (entryId: string) => void;
  onReadyAdvance: () => void;
  onForceAdvance: () => void;
  onExtendTime: () => void;
  onSendChat: (text: string) => void;
  onLeaveRoom: () => void;
}

const CATEGORY_LABELS: Record<'all' | ClueCategory, string> = {
  all: 'الكل',
  scene: 'مسرح الجريمة',
  forensic: 'الطب الشرعي',
  records: 'السجلات والوثائق',
};

type SuspicionTag = 'neutral' | 'prime' | 'cleared';

export function InvestigationScreen({
  room,
  caseData,
  currentPlayer,
  connected,
  errorMessage,
  muted,
  onToggleMute,
  onOpenHelp,
  onInspectClue,
  onShareClue,
  onInterrogateSuspect,
  onShareInterrogation,
  onReadyAdvance,
  onForceAdvance,
  onExtendTime,
  onSendChat,
  onLeaveRoom,
}: InvestigationScreenProps) {
  const [activeTab, setActiveTab] = useState<'clues' | 'interrogate' | 'board' | 'chat'>('clues');
  const [clueFilter, setClueFilter] = useState<'all' | ClueCategory>('all');
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>(
    caseData.suspects[0]?.id || ''
  );
  const [customQuestion, setCustomQuestion] = useState('');
  const [chatText, setChatText] = useState('');
  const [suspectNotes, setSuspectNotes] = useState<Record<string, SuspicionTag>>({});
  const [lastSeenChatCount, setLastSeenChatCount] = useState<number>(room.chat.length);
  const [showPastTwists, setShowPastTwists] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastRoundRef = useRef<number>(room.round);

  useEffect(() => {
    if (room.round > lastRoundRef.current) {
      lastRoundRef.current = room.round;
      soundFx.playTwist();
    }
  }, [room.round]);

  useEffect(() => {
    if (activeTab === 'chat') {
      setLastSeenChatCount(room.chat.length);
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length, activeTab]);

  const unreadChatCount =
    activeTab === 'chat' ? 0 : Math.max(0, room.chat.length - lastSeenChatCount);
  const workspaceTab = activeTab === 'chat' ? 'clues' : activeTab;

  const connectedPlayers = room.players.filter((p) => p.connected);
  const readyCount = connectedPlayers.filter((p) => p.ready).length;
  const currentTwist = caseData.activeTwists.find((t) => t.round === room.round);
  const previousTwists = caseData.activeTwists
    .filter((t) => t.round < room.round)
    .sort((a, b) => b.round - a.round);

  const visibleClues = caseData.clues.filter((clue) => {
    if (clue.roundAvailable > room.round) return false;
    if (clueFilter === 'all') return true;
    return clue.category === clueFilter;
  });

  const lockedFutureCount = caseData.clues.filter(
    (c) => c.roundAvailable > room.round
  ).length;

  const selectedSuspect =
    caseData.suspects.find((s) => s.id === selectedSuspectId) ||
    caseData.suspects[0];

  const sharedClues = caseData.clues.filter((c) => c.shared && c.detail);
  const sharedInterrogations = room.interrogations.filter((i) => i.shared);

  const maxActionPoints = DIFFICULTY_CONFIG[room.difficulty].actionPoints;
  const perkFreeFor = (category: ClueCategory) =>
    !currentPlayer.rolePerkUsed &&
    ((currentPlayer.role === 'forensic' && category === 'forensic') ||
      (currentPlayer.role === 'analyst' && category === 'records'));
  const freePresetAvailable =
    currentPlayer.role === 'interrogator' && !currentPlayer.rolePerkUsed;
  const perkLabel =
    currentPlayer.role === 'lead'
      ? currentPlayer.rolePerkUsed
        ? 'قدرة التمديد مستخدمة'
        : 'تمديد الوقت متاح'
      : currentPlayer.rolePerkUsed
        ? 'قدرة الدور مستخدمة هذه الجولة'
        : 'قدرة الدور متاحة';

  const handleAskCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSuspect || customQuestion.trim().length < 3) return;
    soundFx.playClick();
    onInterrogateSuspect(selectedSuspect.id, customQuestion.trim());
    setCustomQuestion('');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  return (
    <div className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] flex flex-col">
      {/* Compact Game HUD */}
      <header className="border-b border-[#262C38] bg-[#101319] px-3.5 py-2.5 sm:px-4 sm:py-3 lg:px-6">
        <div className="mx-auto flex max-w-7xl flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#9A9386]">
                <span className="font-mono-tabular text-[#C89B3C] shrink-0">{caseData.caseNumber}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{caseData.victimName} ({caseData.timeOfDeath})</span>
              </div>
              <h1 className="font-display truncate text-lg sm:text-xl font-bold text-[#F4EFE6]">
                {caseData.title}
              </h1>
            </div>

            {/* Mobile Utility Icons */}
            <div className="flex lg:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenHelp}
                aria-label="كيفية اللعب"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#F4EFE6] transition-colors"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#F4EFE6] transition-colors"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onLeaveRoom}
                aria-label="مغادرة الغرفة"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#FCA5A5] transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live HUD Metrics & Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3">
            {/* Round Counter */}
            <div className="rounded-lg border border-[#2A303E] bg-[#14171F] px-2.5 sm:px-3 py-1.5 text-center shrink-0">
              <span className="block text-[10px] text-[#9A9386]">المرحلة</span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F4EFE6]">
                {room.round} / {room.maxRounds}
              </span>
            </div>

            {/* Phase Timer */}
            <PhaseTimer phaseEndsAt={room.phaseEndsAt} phaseDurationMs={room.phaseDurationMs} />

            {/* Action Points Pips */}
            <div
              className="flex items-center gap-2 rounded-lg border border-[#2A303E] bg-[#14171F] px-2.5 sm:px-3 py-1.5 shrink-0"
              aria-label={`نقاط التحقيق المتبقية ${currentPlayer.actionPoints} من ${maxActionPoints}`}
            >
              <div>
                <span className="block text-[10px] text-[#9A9386]">النقاط</span>
                <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#C89B3C]">
                  {currentPlayer.actionPoints} / {maxActionPoints}
                </span>
              </div>
              <div className="flex items-center gap-1" aria-hidden="true">
                {Array.from({ length: maxActionPoints }, (_, pipIdx) => (
                  <svg key={pipIdx} viewBox="0 0 16 16" className="h-3.5 w-3.5 sm:h-4 sm:w-4">
                    <circle
                      cx="8"
                      cy="8"
                      r="6"
                      fill={pipIdx < currentPlayer.actionPoints ? '#C89B3C' : 'transparent'}
                      stroke="#C89B3C"
                      strokeWidth="1.5"
                    />
                  </svg>
                ))}
              </div>
            </div>

            {/* Case score + role perk */}
            <div className="rounded-lg border border-[#2A303E] bg-[#14171F] px-2.5 sm:px-3 py-1.5 shrink-0">
              <span className="block text-[10px] text-[#9A9386]">نقاطك في القضية</span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F4EFE6]">
                {currentPlayer.caseScore}
                <span className="text-[#9A9386]"> · {perkLabel}</span>
              </span>
            </div>

            {currentPlayer.role === 'lead' && !currentPlayer.rolePerkUsed && (
              <button
                type="button"
                disabled={!connected}
                onClick={() => {
                  soundFx.playClick();
                  onExtendTime();
                }}
                className="min-h-[42px] rounded-lg border border-[#C89B3C]/50 px-3 py-2 text-xs font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                تمديد ٣٠ ثانية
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
                className="min-h-[42px] rounded-lg border border-[#2F3646] px-3 py-2 text-xs font-bold text-[#B8B0A0] hover:border-[#C89B3C] hover:text-[#F4EFE6] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                تقديم الجولة
              </button>
            )}

            {/* Ready / Next Round CTA (latches once ready) */}
            <button
              type="button"
              disabled={currentPlayer.ready || !connected}
              onClick={() => {
                soundFx.playClick();
                onReadyAdvance();
              }}
              className={`min-h-[42px] flex-1 sm:flex-initial rounded-lg px-3 sm:px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                currentPlayer.ready
                  ? 'border border-[#10B981]/60 bg-[#10B981]/15 text-[#6EE7B7]'
                  : 'bg-[#C89B3C] text-[#0C0E12] hover:bg-[#D4AA4D]'
              } disabled:cursor-default`}
            >
              {currentPlayer.ready
                ? `بانتظار البقية (${readyCount}/${connectedPlayers.length})`
                : room.round < room.maxRounds
                ? `إنهاء الجولة (${readyCount}/${connectedPlayers.length})`
                : `توجيه الاتهام النهائي (${readyCount}/${connectedPlayers.length})`}
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="كيفية اللعب"
              className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#F4EFE6] transition-colors shrink-0"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#F4EFE6] transition-colors shrink-0"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label="مغادرة الغرفة"
              className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:text-[#FCA5A5] transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-3.5 pb-24 sm:p-4 sm:pb-24 lg:p-6 lg:pb-6 space-y-4">
        {/* Mid-Case Plot Twist Alert */}
        {currentTwist && (
          <div
            role="status"
            className="rounded-xl border border-[#C89B3C]/50 bg-[#1B1710] px-4 py-3 sm:px-5 sm:py-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-[#FBBF24]">{currentTwist.title}</h2>
              <span className="font-mono-tabular text-xs text-[#C89B3C]">
                انقلاب الجولة {currentTwist.round} من {room.maxRounds}
              </span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-[#E5DEC9]">{currentTwist.description}</p>

            {previousTwists.length > 0 && (
              <div className="border-t border-[#C89B3C]/20 pt-2">
                <button
                  type="button"
                  aria-expanded={showPastTwists}
                  onClick={() => setShowPastTwists((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C89B3C] hover:text-[#FBBF24] transition-colors"
                >
                  <span>
                    {showPastTwists
                      ? 'إخفاء سجل الانقلابات السابقة'
                      : `مراجعة تطورات الجولات السابقة (${previousTwists.length})`}
                  </span>
                  {showPastTwists ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {showPastTwists && (
                  <div className="mt-2.5 space-y-2">
                    {previousTwists.map((twist) => (
                      <div
                        key={twist.round}
                        className="rounded-lg border border-[#2A303E] bg-[#0C0E12]/70 px-3 py-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#E5DEC9]">{twist.title}</span>
                          <span className="font-mono-tabular text-[#9A9386]">جولة {twist.round}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#B8B0A0]">{twist.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-4 py-3 text-sm text-[#FCA5A5]"
          >
            {errorMessage}
          </div>
        )}

        <div className="grid gap-5 lg:gap-6 lg:grid-cols-12 items-start">
          {/* Investigation Workspace (8 cols) */}
          <section className={`lg:col-span-8 space-y-4 ${activeTab === 'chat' ? 'hidden lg:block' : 'block'}`}>
            {/* Desktop Primary Tabs */}
            <div
              role="tablist"
              aria-label="أقسام التحقيق"
              className="hidden lg:grid grid-cols-3 gap-1 rounded-xl border border-[#2A303E] bg-[#14171F] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === 'clues'}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab('clues');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  workspaceTab === 'clues'
                    ? 'bg-[#C89B3C] text-[#0C0E12]'
                    : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <FileSearch className="h-4 w-4 shrink-0" />
                <span>الأدلة ({visibleClues.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === 'interrogate'}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab('interrogate');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  workspaceTab === 'interrogate'
                    ? 'bg-[#C89B3C] text-[#0C0E12]'
                    : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <UserCheck className="h-4 w-4 shrink-0" />
                <span>استجواب المشتبه بهم</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === 'board'}
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab('board');
                }}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  workspaceTab === 'board'
                    ? 'bg-[#C89B3C] text-[#0C0E12]'
                    : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <Pin className="h-4 w-4 shrink-0" />
                <span>اللوحة المشتركة ({sharedClues.length + sharedInterrogations.length})</span>
              </button>
            </div>

            {/* TAB 1: CLUES */}
            {workspaceTab === 'clues' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 rounded-lg border border-[#2A303E] bg-[#14171F] p-1 w-full sm:w-auto">
                    {(['all', 'scene', 'forensic', 'records'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setClueFilter(cat)}
                        className={`min-h-[40px] sm:min-h-[34px] rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          clueFilter === cat
                            ? 'bg-[#262C38] text-[#F4EFE6]'
                            : 'text-[#9A9386] hover:text-[#F4EFE6]'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>

                  {lockedFutureCount > 0 && (
                    <span className="text-xs text-[#9A9386]">
                      يوجد {lockedFutureCount} أدلة إضافية ستنكشف في الجولات القادمة
                    </span>
                  )}
                </div>

                <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2">
                  {visibleClues.map((clue) => {
                    const discoveredByMe = clue.discoveredById === currentPlayer.id;
                    const discoveredByOther =
                      clue.discoveredById !== null && !discoveredByMe;

                    return (
                      <article
                        key={clue.id}
                        className="flex flex-col justify-between rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5 space-y-3.5 sm:space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#9A9386]">
                            <span className="truncate">{CATEGORY_LABELS[clue.category]} · {clue.locationHint}</span>
                            <span className="font-mono-tabular shrink-0">جولة {clue.roundAvailable}</span>
                          </div>
                          <h3 className="text-base font-bold text-[#F4EFE6]">{clue.title}</h3>

                          {clue.detail ? (
                            <p className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3 text-sm leading-relaxed text-[#E5DEC9]">
                              {clue.detail}
                            </p>
                          ) : discoveredByOther ? (
                            <p className="text-xs text-[#9A9386]">
                              تم فحص هذا الدليل بواسطة <strong className="text-[#E5DEC9]">{clue.discoveredByName}</strong> ولم يُنشر على اللوحة المشتركة بعد. يمكنك قراءته سرًا بنقطة تحقيق واحدة.
                            </p>
                          ) : (
                            <p className="text-xs text-[#9A9386]">
                              {perkFreeFor(clue.category)
                                ? 'دليل مغلق في الموقع. قدرة دورك تجعل فحصه مجانيًا هذه الجولة.'
                                : 'دليل مغلق في الموقع. يتطلب ١ نقطة تحقيق لفتحه وقراءة محتواه.'}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#262C38]">
                          {clue.discoveredById === null ? (
                            <button
                              type="button"
                              disabled={!connected || (currentPlayer.actionPoints < 1 && !perkFreeFor(clue.category))}
                              onClick={() => {
                                soundFx.playClueFound();
                                onInspectClue(clue.id);
                              }}
                              className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-4 py-2.5 text-xs font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594] whitespace-nowrap"
                            >
                              <Search className="h-3.5 w-3.5" />
                              <span>
                                {perkFreeFor(clue.category)
                                  ? 'فحص الدليل (مجاني بقدرة الدور)'
                                  : 'فحص الدليل (١ نقطة · +١٠ نقاط شرف)'}
                              </span>
                            </button>
                          ) : discoveredByMe && !clue.shared ? (
                            <button
                              type="button"
                              disabled={!connected}
                              onClick={() => {
                                soundFx.playClick();
                                onShareClue(clue.id);
                              }}
                              className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/10 px-4 py-2.5 text-xs font-bold text-[#C89B3C] transition-colors hover:bg-[#C89B3C]/20 disabled:opacity-50 whitespace-nowrap"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>مشاركة مع الفريق (+٦ نقاط شرف)</span>
                            </button>
                          ) : clue.shared ? (
                            <p className="py-1 text-center text-xs font-semibold text-[#10B981]">
                              منشور على اللوحة المشتركة (بواسطة {clue.discoveredByName})
                            </p>
                          ) : discoveredByOther && !clue.viewedByMe ? (
                            <button
                              type="button"
                              disabled={!connected || currentPlayer.actionPoints < 1}
                              onClick={() => {
                                soundFx.playClick();
                                onInspectClue(clue.id);
                              }}
                              className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-lg border border-[#2F3646] px-4 py-2.5 text-xs font-bold text-[#E5DEC9] transition-colors hover:border-[#C89B3C] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                            >
                              <Search className="h-3.5 w-3.5" />
                              <span>قراءة خاصة سرًا (١ نقطة)</span>
                            </button>
                          ) : (
                            <p className="py-1 text-center text-xs text-[#9A9386]">
                              في حوزة {clue.discoveredByName}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: INTERROGATE SUSPECTS */}
            {workspaceTab === 'interrogate' && selectedSuspect && (
              <div className="space-y-4">
                {/* Suspect Selector Row */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4">
                  {caseData.suspects.map((suspect) => {
                    const active = suspect.id === selectedSuspect.id;
                    return (
                      <button
                        key={suspect.id}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedSuspectId(suspect.id);
                        }}
                        className={`min-h-[56px] flex items-center gap-2.5 rounded-xl border p-2.5 sm:p-3 text-right transition-colors ${
                          active
                            ? 'border-[#C89B3C] bg-[#1C1A15]'
                            : 'border-[#2A303E] bg-[#14171F] hover:border-[#3E4759]'
                        }`}
                      >
                        <SuspectPortrait
                          variant={suspect.avatarVariant}
                          name={suspect.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#F4EFE6]">
                            {suspect.name}
                          </div>
                          <div className="truncate text-[11px] text-[#9A9386]">
                            {suspect.title}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Suspect Profile + Question Form */}
                <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#262C38] pb-4">
                    <div className="flex items-center gap-3">
                      <SuspectPortrait
                        variant={selectedSuspect.avatarVariant}
                        name={selectedSuspect.name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-[#F4EFE6]">
                          {selectedSuspect.name}
                        </h3>
                        <p className="text-xs text-[#C89B3C]">
                          {selectedSuspect.title} · {selectedSuspect.relationToVictim}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#B8B0A0]">
                          حجة الغياب: {selectedSuspect.alibi}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quick Suggested Questions */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#9A9386]">
                      {freePresetAvailable
                        ? 'أسئلة سريعة (أول سؤال مجاني بقدرة المستجوب):'
                        : 'أسئلة سريعة (١ نقطة تحقيق للسؤال):'}
                    </p>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                      {selectedSuspect.suggestedQuestions.map((q, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          disabled={!connected || (currentPlayer.actionPoints < 1 && !freePresetAvailable)}
                          onClick={() => {
                            soundFx.playClick();
                            onInterrogateSuspect(selectedSuspect.id, q, qIdx);
                          }}
                          className="min-h-[42px] w-full sm:w-auto rounded-lg border border-[#2F3646] bg-[#0C0E12]/80 px-3 py-2 text-xs text-[#E5DEC9] transition-colors hover:border-[#C89B3C] disabled:opacity-50 disabled:cursor-not-allowed text-right"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Interrogation Input */}
                  <form onSubmit={handleAskCustom} className="flex flex-col sm:flex-row gap-2">
                    <label htmlFor="custom-question" className="sr-only">
                      اكتب سؤالاً مخصصاً للمشتبه به
                    </label>
                    <input
                      id="custom-question"
                      type="text"
                      value={customQuestion}
                      onChange={(e) => setCustomQuestion(e.target.value)}
                      placeholder={`اسأل ${selectedSuspect.name} سؤالاً مباشراً...`}
                      maxLength={180}
                      className="min-h-[44px] flex-1 rounded-lg border border-[#2F3646] bg-[#0C0E12] px-4 py-2.5 text-base sm:text-sm text-[#F4EFE6] placeholder-[#6B7280] focus:border-[#C89B3C] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={
                        currentPlayer.actionPoints < 1 || customQuestion.trim().length < 3
                      }
                      className="min-h-[44px] w-full sm:w-auto rounded-lg bg-[#C89B3C] px-4 py-2.5 text-xs font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594] whitespace-nowrap shrink-0"
                    >
                      استجواب (١ نقطة)
                    </button>
                  </form>
                </div>

                {/* Interrogation Transcript Log */}
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-[#E5DEC9]">محاضر الاستجواب</h4>
                  {room.interrogations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#2A303E] p-6 text-center text-sm text-[#9A9386]">
                      لم تُجرَ أي استجوابات حتى الآن. اختر سؤالاً أعلاه لاستجواب المشتبه به.
                    </div>
                  ) : (
                    room.interrogations.map((entry) => (
                      <article
                        key={entry.id}
                        className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9A9386]">
                          <span>
                            <strong className="text-[#C89B3C]">{entry.suspectName}</strong> · سأله {entry.playerName}
                          </span>
                          {entry.shared ? (
                            <span className="text-[#10B981] font-semibold">منشور للفريق</span>
                          ) : entry.playerId === currentPlayer.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playClick();
                                onShareInterrogation(entry.id);
                              }}
                              className="text-[#C89B3C] hover:underline font-semibold"
                            >
                              مشاركة الإفادة مع الفريق
                            </button>
                          ) : null}
                        </div>
                        <p className="text-xs font-semibold text-[#B8B0A0]">
                          س: {entry.question}
                        </p>
                        <p className="text-sm leading-relaxed text-[#F4EFE6]">
                          «{entry.answer}»
                        </p>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: SHARED EVIDENCE BOARD & SUSPECT NOTES */}
            {workspaceTab === 'board' && (
              <div className="space-y-5 sm:space-y-6">
                {/* Analyst contradiction hints (analyst role only) */}
                {currentPlayer.role === 'analyst' && caseData.analystHints.length > 0 && (
                  <div className="rounded-xl border border-[#C89B3C]/40 bg-[#1B1710] p-4 sm:p-5 space-y-2">
                    <h3 className="text-sm font-bold text-[#FBBF24]">
                      تلميحات المحلل: تناقضات محتملة في الأدلة المشتركة
                    </h3>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#E5DEC9]">
                      {caseData.analystHints.map((hint, idx) => (
                        <li key={idx}>• {hint}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Evidence board grouped by suspect */}
                <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#F4EFE6]">
                    لوحة الأدلة: ما يربط كل مشتبه به
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {caseData.suspects.map((suspect) => {
                      const linkedClues = sharedClues.filter((c) =>
                        c.detail?.includes(suspect.name)
                      );
                      const linkedStatements = sharedInterrogations.filter(
                        (i) => i.suspectId === suspect.id
                      );
                      return (
                        <div
                          key={suspect.id}
                          className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <SuspectPortrait variant={suspect.avatarVariant} name={suspect.name} size="sm" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-[#F4EFE6]">{suspect.name}</div>
                              <div className="truncate text-[11px] text-[#9A9386]">
                                حجة الغياب: {suspect.alibi}
                              </div>
                            </div>
                          </div>
                          {linkedClues.length === 0 && linkedStatements.length === 0 ? (
                            <p className="text-xs text-[#9A9386]">
                              لا أدلة مشتركة تذكره بعد. شاركوا الأدلة لتظهر الروابط هنا.
                            </p>
                          ) : (
                            <ul className="space-y-1.5 text-xs leading-relaxed text-[#D6CFC2]">
                              {linkedClues.map((c) => (
                                <li key={c.id}>
                                  <span className="font-bold text-[#C89B3C]">{c.title}:</span> {c.detail}
                                </li>
                              ))}
                              {linkedStatements.map((i) => (
                                <li key={i.id}>
                                  <span className="font-bold text-[#C89B3C]">إفادته:</span> «{i.answer}»
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Personal Deduction Tagger */}
                <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#F4EFE6]">
                    مفكرتك الاستنتاجية للمشتبه بهم
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {caseData.suspects.map((s) => {
                      const tag = suspectNotes[s.id] || 'neutral';
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-3 py-2.5"
                        >
                          <span className="truncate text-sm font-semibold text-[#F4EFE6]">
                            {s.name}
                          </span>
                          <div className="grid grid-cols-3 sm:flex items-center gap-1 w-full sm:w-auto shrink-0">
                            {(
                              [
                                { val: 'prime', label: 'مشتبه' },
                                { val: 'neutral', label: 'محايد' },
                                { val: 'cleared', label: 'مستبعد' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() =>
                                  setSuspectNotes((prev) => ({
                                    ...prev,
                                    [s.id]: opt.val,
                                  }))
                                }
                                className={`min-h-[38px] sm:min-h-[30px] rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                                  tag === opt.val
                                    ? opt.val === 'prime'
                                      ? 'bg-[#DC2626] text-white'
                                      : opt.val === 'cleared'
                                      ? 'bg-[#10B981] text-[#0C0E12]'
                                      : 'bg-[#2F3646] text-[#F4EFE6]'
                                    : 'text-[#9A9386] hover:text-[#F4EFE6]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Pinned Clues & Shared Statements */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#F4EFE6]">
                    الأدلة والإفادات المنشورة للفريق
                  </h3>
                  {sharedClues.length === 0 && sharedInterrogations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#2A303E] p-8 text-center text-sm text-[#9A9386]">
                      اللوحة المشتركة فارغة حالياً. افحصوا الأدلة واضغطوا «مشاركة على اللوحة المشتركة» لتبادل المعلومات.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {sharedClues.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs text-[#C89B3C]">
                            <span className="font-bold">{c.title}</span>
                            <span className="text-[#9A9386]">شاركه {c.discoveredByName}</span>
                          </div>
                          <p className="text-sm leading-relaxed text-[#E5DEC9]">{c.detail}</p>
                        </div>
                      ))}
                      {sharedInterrogations.map((i) => (
                        <div
                          key={i.id}
                          className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs text-[#C89B3C]">
                            <span className="font-bold">إفادة {i.suspectName}</span>
                            <span className="text-[#9A9386]">نشرها {i.playerName}</span>
                          </div>
                          <p className="text-xs text-[#9A9386]">س: {i.question}</p>
                          <p className="text-sm leading-relaxed text-[#E5DEC9]">«{i.answer}»</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Chronological Twists Log */}
                {caseData.activeTwists.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-[#F4EFE6]">
                      سجل المنعطفات وتطورات القضية ({caseData.activeTwists.length} / {room.maxRounds})
                    </h3>
                    <div className="space-y-2.5">
                      {caseData.activeTwists.map((twist) => (
                        <div
                          key={twist.round}
                          className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#FBBF24]">{twist.title}</span>
                            <span className="font-mono-tabular text-[#9A9386]">جولة {twist.round}</span>
                          </div>
                          <p className="text-xs sm:text-sm leading-relaxed text-[#D6CFC2]">
                            {twist.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Team Roster & Live Chat Sidebar (4 cols on desktop, full tab on mobile) */}
          <aside
            className={`lg:col-span-4 rounded-xl border border-[#2A303E] bg-[#14171F] flex-col ${
              activeTab === 'chat'
                ? 'flex h-[calc(100dvh-235px)] min-h-[380px] lg:h-[580px]'
                : 'hidden lg:flex lg:h-[580px]'
            }`}
          >
            {/* Compact Team Status */}
            <div className="border-b border-[#262C38] p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
                  <MessageSquare className="h-4 w-4 text-[#C89B3C]" />
                  <span>غرفة نقاش المحققين</span>
                </h2>
                <span className="font-mono-tabular text-xs text-[#9A9386]">
                  {connectedPlayers.length} متصلين
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex min-w-0 items-center gap-1 truncate font-semibold text-[#F4EFE6]">
                        {p.isBot && <Bot className="h-3 w-3 shrink-0 text-[#E8C97A]" aria-label="محقق آلي" />}
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#C89B3C]">
                        {p.actionPoints}ن
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-[#9A9386]">
                      {p.ready ? 'جاهز للانتقال' : p.roleTitle}
                      {` · نقاط القضية: ${p.caseScore}`}
                      {p.totalScore > 0 ? ` · المجموع: ${p.totalScore}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3" data-testid="team-chat-log">
              {room.chat.map((msg) => {
                if (msg.type === 'system' || msg.type === 'pin') {
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                        msg.type === 'pin'
                          ? 'border-[#C89B3C]/40 bg-[#1B1812] text-[#F1ECE1]'
                          : 'border-[#262C38] bg-[#0C0E12]/60 text-[#B8B0A0]'
                      }`}
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMine = msg.playerId === currentPlayer.id;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border px-3 py-2 text-sm ${
                      isMine
                        ? 'border-[#C89B3C]/40 bg-[#1B1812] mr-4'
                        : 'border-[#2A303E] bg-[#181C26] ml-4'
                    }`}
                  >
                    <span className="block text-[11px] font-bold text-[#C89B3C]">
                      {msg.playerName}
                    </span>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#F1ECE1]">
                      {msg.text}
                    </p>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <form
              onSubmit={handleSendChat}
              className="border-t border-[#262C38] p-3 flex items-center gap-2"
            >
              <label htmlFor="team-chat-input" className="sr-only">
                رسالة للفريق
              </label>
              <input
                id="team-chat-input"
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="ناقش شكوكك مع الفريق..."
                maxLength={300}
                className="min-h-[44px] flex-1 rounded-lg border border-[#2F3646] bg-[#0C0E12] px-3 py-2 text-base sm:text-xs text-[#F4EFE6] placeholder-[#6B7280] focus:border-[#C89B3C] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="إرسال رسالة"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-[#C89B3C] text-[#0C0E12] hover:bg-[#D4AA4D] transition-colors shrink-0"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </aside>
        </div>
      </main>

      {/* Mobile Bottom Thumb Navigation Bar (<= 15% sticky height cap) */}
      <nav
        role="tablist"
        aria-label="التنقل السريع في التحقيق"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#262C38] bg-[#101319]/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clues'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('clues');
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap ${
              activeTab === 'clues' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <FileSearch className="h-5 w-5" />
            <span className="font-mono-tabular text-[11px] font-semibold">
              الأدلة ({visibleClues.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'interrogate'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('interrogate');
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap ${
              activeTab === 'interrogate' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <UserCheck className="h-5 w-5" />
            <span className="text-[11px] font-semibold">استجواب</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'board'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('board');
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap ${
              activeTab === 'board' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <Pin className="h-5 w-5" />
            <span className="font-mono-tabular text-[11px] font-semibold">
              اللوحة ({sharedClues.length + sharedInterrogations.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chat'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('chat');
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap ${
              activeTab === 'chat' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <MessageSquare className="h-5 w-5" />
            <span className="font-mono-tabular text-[11px] font-semibold">
              {unreadChatCount > 0 ? `النقاش (${unreadChatCount})` : 'النقاش'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
