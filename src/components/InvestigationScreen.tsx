import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  FileSearch,
  HelpCircle,
  Lightbulb,
  Lock,
  LogOut,
  MessageSquare,
  Pin,
  Search,
  Send,
  Share2,
  ShieldCheck,
  UserCheck,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  CasePublic,
  ClueCategory,
  CluePublic,
  PlayerInfo,
  RoomPublicState,
  SuspectPublic,
} from '../shared/types';
import { DIFFICULTY_CONFIG } from '../game/rules';
import { SceneBoard } from './SceneBoard';
import { SuspectPortrait } from './SuspectPortrait';
import { PhaseTimer } from './PhaseTimer';
import { CATEGORY_LABELS_SHORT, categoryIcon, professionIcon } from './gameIcons';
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

type SuspicionTag = 'neutral' | 'prime' | 'cleared';
type PanelTab = 'clue' | 'interrogate' | 'board';
type MobileTab = PanelTab | 'chat';

const TAG_STYLES: Record<SuspicionTag, string> = {
  prime: 'border-[#DC2626] bg-[#DC2626]/20 text-[#FCA5A5]',
  neutral: 'border-[#2F3646] bg-[#14171F] text-[#B8B0A0]',
  cleared: 'border-[#10B981] bg-[#10B981]/15 text-[#6EE7B7]',
};

function ExpandableText({ text, threshold = 160 }: { text: string; threshold?: number }) {
  const [expanded, setExpanded] = useState(false);
  if (text.length <= threshold) return <>{text}</>;
  return (
    <>
      {expanded ? text : `${text.slice(0, threshold)}…`}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="mr-1.5 font-bold text-[#C89B3C] hover:underline"
      >
        {expanded ? 'أقل' : 'المزيد'}
      </button>
    </>
  );
}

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
  const [activeTab, setActiveTab] = useState<MobileTab>('clue');
  const [selectedClueId, setSelectedClueId] = useState<string | null>(null);
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>(caseData.suspects[0]?.id || '');
  const [clueDetailExpanded, setClueDetailExpanded] = useState(false);
  const [alibiExpanded, setAlibiExpanded] = useState(false);
  const [showCustomQuestion, setShowCustomQuestion] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');
  const [chatText, setChatText] = useState('');
  const [suspectNotes, setSuspectNotes] = useState<Record<string, SuspicionTag>>({});
  const [lastSeenChatCount, setLastSeenChatCount] = useState<number>(room.chat.length);
  const [showTwistDetail, setShowTwistDetail] = useState(false);
  const [showPastTwists, setShowPastTwists] = useState(false);
  const [expandedTwistRound, setExpandedTwistRound] = useState<number | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastRoundRef = useRef<number>(room.round);

  useEffect(() => {
    if (room.round > lastRoundRef.current) {
      lastRoundRef.current = room.round;
      soundFx.playTwist();
      setShowTwistDetail(false);
    }
  }, [room.round]);

  useEffect(() => {
    if (activeTab === 'chat') {
      setLastSeenChatCount(room.chat.length);
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length, activeTab]);

  const panel: PanelTab = activeTab === 'chat' ? 'clue' : activeTab;
  const unreadChatCount = activeTab === 'chat' ? 0 : Math.max(0, room.chat.length - lastSeenChatCount);

  const connectedPlayers = room.players.filter((p) => p.connected);
  const readyCount = connectedPlayers.filter((p) => p.ready).length;
  const currentTwist = caseData.activeTwists.find((t) => t.round === room.round);
  const previousTwists = caseData.activeTwists
    .filter((t) => t.round < room.round)
    .sort((a, b) => b.round - a.round);

  const visibleClues = useMemo(
    () => caseData.clues.filter((clue) => !clue.locked && clue.roundAvailable <= room.round),
    [caseData.clues, room.round],
  );
  const selectedClue: CluePublic | null =
    visibleClues.find((c) => c.id === selectedClueId) ??
    visibleClues.find((c) => c.discoveredById === null) ??
    visibleClues[0] ??
    null;

  const selectedSuspect: SuspectPublic | undefined =
    caseData.suspects.find((s) => s.id === selectedSuspectId) || caseData.suspects[0];

  const sharedClues = caseData.clues.filter((c) => c.shared && c.detail);
  const sharedInterrogations = room.interrogations.filter((i) => i.shared);
  const suspectInterrogations = room.interrogations.filter(
    (i) => i.suspectId === selectedSuspect?.id,
  );

  const maxActionPoints = DIFFICULTY_CONFIG[room.difficulty].actionPoints;
  const perkFreeFor = (category: ClueCategory) =>
    !currentPlayer.rolePerkUsed &&
    ((currentPlayer.role === 'forensic' && category === 'forensic') ||
      (currentPlayer.role === 'analyst' && category === 'records'));
  const freePresetAvailable = currentPlayer.role === 'interrogator' && !currentPlayer.rolePerkUsed;

  const selectClue = (clueId: string) => {
    setSelectedClueId(clueId);
    setClueDetailExpanded(false);
    setActiveTab('clue');
  };

  const selectSuspect = (suspectId: string) => {
    setSelectedSuspectId(suspectId);
    setAlibiExpanded(false);
    setActiveTab('interrogate');
  };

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

  const cycleTag = (suspectId: string) => {
    setSuspectNotes((prev) => {
      const current = prev[suspectId] || 'neutral';
      const next: SuspicionTag = current === 'neutral' ? 'prime' : current === 'prime' ? 'cleared' : 'neutral';
      return { ...prev, [suspectId]: next };
    });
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

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3">
            <div className="rounded-lg border border-[#2A303E] bg-[#14171F] px-2.5 sm:px-3 py-1.5 text-center shrink-0">
              <span className="block text-[10px] text-[#9A9386]">المرحلة</span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F4EFE6]">
                {room.round} / {room.maxRounds}
              </span>
            </div>

            <PhaseTimer phaseEndsAt={room.phaseEndsAt} phaseDurationMs={room.phaseDurationMs} />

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

            <div className="rounded-lg border border-[#2A303E] bg-[#14171F] px-2.5 sm:px-3 py-1.5 shrink-0">
              <span className="block text-[10px] text-[#9A9386]">نقاطك في القضية</span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F4EFE6]">
                {currentPlayer.caseScore}
                <span className="text-[#9A9386]">
                  {' · '}
                  {currentPlayer.rolePerkUsed ? 'القدرة مستخدمة' : 'القدرة متاحة'}
                </span>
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-3.5 pb-24 sm:p-4 sm:pb-24 lg:p-6 lg:pb-6 space-y-4">
        {/* Compact twist chip */}
        {currentTwist && (
          <div role="status" className="rounded-xl border border-[#C89B3C]/50 bg-[#1B1710] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Zap className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden />
              <h2 className="text-sm font-bold text-[#FBBF24]">{currentTwist.title}</h2>
              <span className="font-mono-tabular text-[11px] text-[#C89B3C]">
                انقلاب الجولة {currentTwist.round} من {room.maxRounds}
              </span>
              <button
                type="button"
                aria-expanded={showTwistDetail}
                onClick={() => setShowTwistDetail((prev) => !prev)}
                className="mr-auto flex min-h-[36px] items-center gap-1 rounded-full border border-[#C89B3C]/40 px-2.5 py-1 text-[11px] font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10"
              >
                {showTwistDetail ? 'إخفاء' : 'ماذا حدث؟'}
                {showTwistDetail ? <ChevronUp className="h-3.5 w-3.5" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
              </button>
            </div>
            {showTwistDetail && (
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#E5DEC9]">{currentTwist.description}</p>
            )}
            {previousTwists.length > 0 && (
              <div className="mt-1.5">
                <button
                  type="button"
                  aria-expanded={showPastTwists}
                  onClick={() => setShowPastTwists((prev) => !prev)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 text-[11px] font-semibold text-[#C89B3C] hover:text-[#FBBF24]"
                >
                  {showPastTwists ? 'إخفاء الانقلابات السابقة' : `الانقلابات السابقة (${previousTwists.length})`}
                  {showPastTwists ? <ChevronUp className="h-3.5 w-3.5" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
                </button>
                {showPastTwists && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {previousTwists.map((twist) => (
                      <span
                        key={twist.round}
                        className="rounded-full border border-[#2A303E] bg-[#0C0E12]/70 px-2.5 py-1 text-[11px] text-[#B8B0A0]"
                        title={twist.description}
                      >
                        جولة {twist.round}: {twist.title}
                      </span>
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
          {/* Main column: scene board + lineup + contextual panel */}
          <section className={`lg:col-span-8 space-y-4 ${activeTab === 'chat' ? 'hidden lg:block' : 'block'}`}>
            <SceneBoard
              settingKey={caseData.settingKey}
              title={caseData.title}
              clues={caseData.clues}
              currentRound={room.round}
              currentPlayerId={currentPlayer.id}
              selectedClueId={selectedClue?.id ?? null}
              onSelectClue={selectClue}
            />

            {/* Quick clue chips (list access alongside the markers) */}
            <div className="flex gap-1.5 overflow-x-auto pb-1" role="list" aria-label="أدلة الجولة الحالية">
              {visibleClues.map((clue) => {
                const Icon = categoryIcon(clue.category);
                const selected = clue.id === selectedClue?.id;
                const undiscovered = clue.discoveredById === null;
                return (
                  <button
                    key={clue.id}
                    type="button"
                    role="listitem"
                    aria-pressed={selected}
                    onClick={() => selectClue(clue.id)}
                    className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      selected
                        ? 'border-[#C89B3C] bg-[#C89B3C] text-[#0C0E12]'
                        : undiscovered
                          ? 'border-[#C89B3C]/50 bg-[#14171F] text-[#E8C97A] hover:border-[#C89B3C]'
                          : 'border-[#2A303E] bg-[#14171F] text-[#B8B0A0] hover:border-[#3E4759]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="max-w-[140px] truncate">{undiscovered ? '؟' : ''} {clue.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Suspect lineup */}
            <div>
              <h2 className="mb-2 text-sm font-bold text-[#F4EFE6]">
                المشتبه بهم <span className="text-[11px] font-semibold text-[#9A9386]">(اضغط صورة للاستجواب)</span>
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {caseData.suspects.map((suspect) => {
                  const active = suspect.id === selectedSuspect?.id && panel === 'interrogate';
                  const tag = suspectNotes[suspect.id] || 'neutral';
                  const ProfessionIcon = professionIcon(suspect.title);
                  const statementCount = room.interrogations.filter((i) => i.suspectId === suspect.id).length;
                  return (
                    <div
                      key={suspect.id}
                      className={`relative overflow-hidden rounded-xl border-2 bg-[#14171F] transition-colors ${
                        active ? 'border-[#C89B3C]' : TAG_STYLES[tag].split(' ')[0]
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectSuspect(suspect.id)}
                        aria-pressed={active}
                        aria-label={`استجواب ${suspect.name}`}
                        className="flex w-full flex-col items-center gap-1.5 p-3 text-center"
                      >
                        <SuspectPortrait
                          variant={suspect.avatarVariant}
                          name={suspect.name}
                          title={suspect.title}
                          age={suspect.age}
                          size="lg"
                        />
                        <span className="w-full truncate text-sm font-bold text-[#F4EFE6]">{suspect.name}</span>
                        <span className="flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-[#C89B3C]">
                          <ProfessionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{suspect.title}</span>
                        </span>
                        {statementCount > 0 && (
                          <span className="rounded-full bg-[#0C0E12]/80 px-2 py-0.5 text-[10px] font-semibold text-[#B8B0A0]">
                            {statementCount} إفادة
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleTag(suspect.id)}
                        aria-label={`تصنيف ${suspect.name}: ${tag === 'prime' ? 'مشتبه رئيسي' : tag === 'cleared' ? 'مستبعد' : 'محايد'} — اضغط للتبديل`}
                        className={`absolute left-1.5 top-1.5 flex min-h-[32px] items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${TAG_STYLES[tag]}`}
                      >
                        {tag === 'prime' ? 'مشتبه' : tag === 'cleared' ? 'مستبعد' : 'محايد'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Panel tabs */}
            <div
              role="tablist"
              aria-label="أقسام التحقيق"
              className="grid grid-cols-3 gap-1 rounded-xl border border-[#2A303E] bg-[#14171F] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={panel === 'clue'}
                onClick={() => setActiveTab('clue')}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  panel === 'clue' ? 'bg-[#C89B3C] text-[#0C0E12]' : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <FileSearch className="h-4 w-4 shrink-0" aria-hidden />
                <span>الدليل</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={panel === 'interrogate'}
                onClick={() => setActiveTab('interrogate')}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  panel === 'interrogate' ? 'bg-[#C89B3C] text-[#0C0E12]' : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden />
                <span>الاستجواب</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={panel === 'board'}
                onClick={() => setActiveTab('board')}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  panel === 'board' ? 'bg-[#C89B3C] text-[#0C0E12]' : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                }`}
              >
                <Pin className="h-4 w-4 shrink-0" aria-hidden />
                <span>اللوحة ({sharedClues.length + sharedInterrogations.length})</span>
              </button>
            </div>

            {/* PANEL: selected clue */}
            {panel === 'clue' && (
              <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5">
                {!selectedClue ? (
                  <p className="text-center text-sm text-[#9A9386]">لا أدلة متاحة بعد في هذه الجولة.</p>
                ) : (
                  (() => {
                    const clue = selectedClue;
                    const Icon = categoryIcon(clue.category);
                    const discoveredByMe = clue.discoveredById === currentPlayer.id;
                    const discoveredByOther = clue.discoveredById !== null && !discoveredByMe;
                    const undiscovered = clue.discoveredById === null;
                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-2.5 py-1 text-[11px] font-bold text-[#E8C97A]">
                            <Icon className="h-3.5 w-3.5" aria-hidden />
                            {CATEGORY_LABELS_SHORT[clue.category]}
                          </span>
                          <span className="rounded-full border border-[#2F3646] bg-[#0C0E12]/70 px-2.5 py-1 text-[11px] text-[#B8B0A0]">
                            {clue.locationHint}
                          </span>
                          <span className="font-mono-tabular rounded-full border border-[#2F3646] bg-[#0C0E12]/70 px-2.5 py-1 text-[11px] text-[#B8B0A0]">
                            جولة {clue.roundAvailable}
                          </span>
                          {clue.shared && (
                            <span className="flex items-center gap-1 rounded-full border border-[#10B981]/50 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-bold text-[#6EE7B7]">
                              <Check className="h-3.5 w-3.5" aria-hidden />
                              على اللوحة المشتركة
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold text-[#F4EFE6]">{clue.title}</h3>

                        {clue.detail ? (
                          <div className="space-y-2.5">
                            <p className="rounded-lg border border-[#C89B3C]/30 bg-[#1B1710] px-3 py-2.5 text-base font-bold leading-relaxed text-[#F4EFE6]">
                              {clue.summary ?? clue.title}
                            </p>
                            <button
                              type="button"
                              aria-expanded={clueDetailExpanded}
                              onClick={() => setClueDetailExpanded((prev) => !prev)}
                              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#2F3646] px-3 py-1.5 text-xs font-bold text-[#C89B3C] hover:border-[#C89B3C]"
                            >
                              {clueDetailExpanded ? 'إخفاء التفاصيل' : 'التفاصيل الكاملة'}
                              {clueDetailExpanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
                            </button>
                            {clueDetailExpanded && (
                              <p className="rounded-lg border border-[#262C38] bg-[#0C0E12]/70 p-3 text-sm leading-relaxed text-[#E5DEC9]">
                                {clue.detail}
                              </p>
                            )}
                            {clue.discoveredByName && (
                              <p className="text-[11px] text-[#9A9386]">اكتشفه: {clue.discoveredByName}</p>
                            )}
                          </div>
                        ) : discoveredByOther ? (
                          <p className="flex items-center gap-2 text-sm text-[#B8B0A0]">
                            <Lock className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden />
                            فحصه {clue.discoveredByName} ولم يُشاركه بعد. يمكنك قراءته سراً بنقطة واحدة.
                          </p>
                        ) : (
                          <p className="flex items-center gap-2 text-sm text-[#B8B0A0]">
                            <Search className="h-4 w-4 shrink-0 text-[#C89B3C]" aria-hidden />
                            {perkFreeFor(clue.category)
                              ? 'دليل مغلق في الموقع — فحصه مجاني بقدرة دورك هذه الجولة.'
                              : 'دليل مغلق في الموقع — افحصه بنقطة تحقيق واحدة.'}
                          </p>
                        )}

                        <div className="border-t border-[#262C38] pt-3">
                          {undiscovered ? (
                            <button
                              type="button"
                              disabled={!connected || (currentPlayer.actionPoints < 1 && !perkFreeFor(clue.category))}
                              onClick={() => {
                                soundFx.playClueFound();
                                onInspectClue(clue.id);
                                setClueDetailExpanded(false);
                              }}
                              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#C89B3C] px-4 py-2.5 text-sm font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594]"
                            >
                              <Search className="h-4 w-4" aria-hidden />
                              {perkFreeFor(clue.category) ? 'فحص الدليل (مجاني)' : 'فحص الدليل (١ نقطة)'}
                            </button>
                          ) : discoveredByMe && !clue.shared ? (
                            <button
                              type="button"
                              disabled={!connected}
                              onClick={() => {
                                soundFx.playClick();
                                onShareClue(clue.id);
                              }}
                              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-[#C89B3C] bg-[#C89B3C]/10 px-4 py-2.5 text-sm font-bold text-[#C89B3C] transition-colors hover:bg-[#C89B3C]/20 disabled:opacity-50"
                            >
                              <Share2 className="h-4 w-4" aria-hidden />
                              مشاركة مع الفريق (+٦ نقاط)
                            </button>
                          ) : discoveredByOther && !clue.viewedByMe ? (
                            <button
                              type="button"
                              disabled={!connected || currentPlayer.actionPoints < 1}
                              onClick={() => {
                                soundFx.playClick();
                                onInspectClue(clue.id);
                              }}
                              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-[#2F3646] px-4 py-2.5 text-sm font-bold text-[#E5DEC9] transition-colors hover:border-[#C89B3C] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Eye className="h-4 w-4" aria-hidden />
                              قراءة خاصة سراً (١ نقطة)
                            </button>
                          ) : clue.shared ? (
                            <p className="flex items-center justify-center gap-1.5 py-1 text-center text-xs font-semibold text-[#10B981]">
                              <ShieldCheck className="h-4 w-4" aria-hidden />
                              منشور على اللوحة المشتركة (بواسطة {clue.discoveredByName})
                            </p>
                          ) : (
                            <p className="py-1 text-center text-xs text-[#9A9386]">في حوزة {clue.discoveredByName}</p>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {/* PANEL: interrogation */}
            {panel === 'interrogate' && selectedSuspect && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <SuspectPortrait
                      variant={selectedSuspect.avatarVariant}
                      name={selectedSuspect.name}
                      title={selectedSuspect.title}
                      age={selectedSuspect.age}
                      size="xl"
                    />
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-bold text-[#F4EFE6]">{selectedSuspect.name}</h3>
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#C89B3C]">
                        {(() => {
                          const ProfessionIcon = professionIcon(selectedSuspect.title);
                          return <ProfessionIcon className="h-4 w-4 shrink-0" aria-hidden />;
                        })()}
                        <span className="truncate">{selectedSuspect.title}</span>
                      </p>
                      <span className="mt-1.5 inline-block rounded-full border border-[#2F3646] bg-[#0C0E12]/70 px-2 py-0.5 text-[11px] text-[#B8B0A0]">
                        {selectedSuspect.relationToVictim}
                      </span>
                      <div>
                        <button
                          type="button"
                          aria-expanded={alibiExpanded}
                          onClick={() => setAlibiExpanded((prev) => !prev)}
                          className="mt-2 flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#2F3646] px-3 py-1 text-[11px] font-bold text-[#C89B3C] hover:border-[#C89B3C]"
                        >
                          {alibiExpanded ? 'إخفاء الإفادة' : 'إفادته الأولية'}
                          {alibiExpanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
                        </button>
                      </div>
                    </div>
                  </div>
                  {alibiExpanded && (
                    <p className="rounded-lg bg-[#0C0E12]/70 px-3 py-2.5 text-sm leading-relaxed text-[#E5DEC9]">
                      «{selectedSuspect.alibi}»
                      <span className="mt-1 block text-[11px] text-[#9A9386]">{selectedSuspect.demeanor} · {selectedSuspect.age} عاماً</span>
                    </p>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#9A9386]">
                      {freePresetAvailable ? 'أسئلة سريعة (الأول مجاني بقدرة المستجوب):' : 'أسئلة سريعة (١ نقطة للسؤال):'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedSuspect.suggestedQuestions.map((q, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          disabled={!connected || (currentPlayer.actionPoints < 1 && !freePresetAvailable)}
                          onClick={() => {
                            soundFx.playClick();
                            onInterrogateSuspect(selectedSuspect.id, q, qIdx);
                          }}
                          className="min-h-[44px] rounded-full border border-[#2F3646] bg-[#0C0E12]/80 px-4 py-2 text-xs font-semibold text-[#E5DEC9] transition-colors hover:border-[#C89B3C] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {q}
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-expanded={showCustomQuestion}
                        onClick={() => setShowCustomQuestion((prev) => !prev)}
                        className="min-h-[44px] rounded-full border border-dashed border-[#C89B3C]/50 px-4 py-2 text-xs font-bold text-[#E8C97A] hover:bg-[#C89B3C]/10"
                      >
                        سؤال حر
                      </button>
                    </div>
                    {showCustomQuestion && (
                      <form onSubmit={handleAskCustom} className="flex flex-col gap-2 sm:flex-row">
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
                          disabled={currentPlayer.actionPoints < 1 || customQuestion.trim().length < 3}
                          className="min-h-[44px] w-full shrink-0 whitespace-nowrap rounded-lg bg-[#C89B3C] px-4 py-2.5 text-xs font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#262C38] disabled:text-[#7E8594] sm:w-auto"
                        >
                          استجواب (١ نقطة)
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Speech-bubble transcript for the selected suspect */}
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-[#E5DEC9]">إفادات {selectedSuspect.name}</h4>
                  {suspectInterrogations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#2A303E] p-6 text-center text-sm text-[#9A9386]">
                      لم يُستجوب بعد. اضغط سؤالاً أعلاه لبدء الاستجواب.
                    </div>
                  ) : (
                    suspectInterrogations.map((entry) => (
                      <article key={entry.id} className="space-y-1.5">
                        <p className="mr-10 rounded-2xl rounded-br-sm border border-[#2F3646] bg-[#0C0E12]/80 px-3.5 py-2 text-xs font-semibold text-[#B8B0A0]">
                          {entry.playerName}: {entry.question}
                        </p>
                        <div className="ml-6 flex items-start gap-2">
                          <SuspectPortrait
                            variant={selectedSuspect.avatarVariant}
                            name={selectedSuspect.name}
                            title={selectedSuspect.title}
                            age={selectedSuspect.age}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1 rounded-2xl rounded-bl-sm border border-[#C89B3C]/30 bg-[#1B1710] px-3.5 py-2.5">
                            <p className="text-sm leading-relaxed text-[#F4EFE6]">
                              <ExpandableText text={entry.answer} />
                            </p>
                            <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                              {entry.shared ? (
                                <span className="flex items-center gap-1 font-semibold text-[#10B981]">
                                  <Check className="h-3.5 w-3.5" aria-hidden />
                                  منشور للفريق
                                </span>
                              ) : entry.playerId === currentPlayer.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFx.playClick();
                                    onShareInterrogation(entry.id);
                                  }}
                                  className="flex min-h-[32px] items-center gap-1 font-bold text-[#C89B3C] hover:underline"
                                >
                                  <Share2 className="h-3.5 w-3.5" aria-hidden />
                                  مشاركة مع الفريق
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* PANEL: shared evidence board */}
            {panel === 'board' && (
              <div className="space-y-4">
                {currentPlayer.role === 'analyst' && caseData.analystHints.length > 0 && (
                  <div className="rounded-xl border border-[#C89B3C]/40 bg-[#1B1710] p-4 space-y-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#FBBF24]">
                      <Lightbulb className="h-4 w-4" aria-hidden />
                      تلميحات المحلل
                    </h3>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#E5DEC9]">
                      {caseData.analystHints.map((hint, idx) => (
                        <li key={idx}>• {hint}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {caseData.suspects.map((suspect) => {
                    const linkedClues = sharedClues.filter((c) => c.detail?.includes(suspect.name));
                    const linkedStatements = sharedInterrogations.filter((i) => i.suspectId === suspect.id);
                    const tag = suspectNotes[suspect.id] || 'neutral';
                    return (
                      <div key={suspect.id} className="rounded-xl border border-[#2A303E] bg-[#14171F] p-3.5 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <SuspectPortrait
                            variant={suspect.avatarVariant}
                            name={suspect.name}
                            title={suspect.title}
                            age={suspect.age}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-[#F4EFE6]">{suspect.name}</div>
                            <div className="truncate text-[11px] text-[#9A9386]">{suspect.title}</div>
                          </div>
                          <div className="flex shrink-0 gap-1" role="group" aria-label={`تصنيف ${suspect.name}`}>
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
                                aria-pressed={tag === opt.val}
                                onClick={() => setSuspectNotes((prev) => ({ ...prev, [suspect.id]: opt.val }))}
                                className={`min-h-[36px] rounded-full border px-2 py-1 text-[10px] font-bold transition-colors ${
                                  tag === opt.val ? TAG_STYLES[opt.val] : 'border-[#2A303E] text-[#9A9386] hover:text-[#F4EFE6]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        {linkedClues.length === 0 && linkedStatements.length === 0 ? (
                          <p className="text-[11px] text-[#9A9386]">لا أدلة مشتركة تذكره بعد.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {linkedClues.map((c) => {
                              const Icon = categoryIcon(c.category);
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => selectClue(c.id)}
                                  className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#C89B3C]/40 bg-[#1B1710] px-2.5 py-1 text-[11px] font-semibold text-[#E5DEC9] hover:border-[#C89B3C]"
                                >
                                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden />
                                  <span className="max-w-[170px] truncate">{c.summary ?? c.title}</span>
                                </button>
                              );
                            })}
                            {linkedStatements.map((i) => (
                              <button
                                key={i.id}
                                type="button"
                                onClick={() => selectSuspect(suspect.id)}
                                className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#2F3646] bg-[#0C0E12]/80 px-2.5 py-1 text-[11px] font-semibold text-[#B8B0A0] hover:border-[#C89B3C]"
                              >
                                <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#C89B3C]" aria-hidden />
                                <span className="max-w-[170px] truncate">إفادة: {i.answer}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {caseData.activeTwists.length > 0 && (
                  <div className="rounded-xl border border-[#2A303E] bg-[#14171F] p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[#F4EFE6]">منعطفات القضية</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {caseData.activeTwists.map((twist) => (
                        <button
                          key={twist.round}
                          type="button"
                          aria-expanded={expandedTwistRound === twist.round}
                          onClick={() => setExpandedTwistRound((prev) => (prev === twist.round ? null : twist.round))}
                          className={`flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                            expandedTwistRound === twist.round
                              ? 'border-[#C89B3C] bg-[#C89B3C] text-[#0C0E12]'
                              : 'border-[#2F3646] bg-[#0C0E12]/80 text-[#E5DEC9] hover:border-[#C89B3C]'
                          }`}
                        >
                          <Zap className="h-3.5 w-3.5" aria-hidden />
                          جولة {twist.round}: {twist.title}
                        </button>
                      ))}
                    </div>
                    {expandedTwistRound !== null && (
                      <p className="rounded-lg bg-[#0C0E12]/70 px-3 py-2.5 text-xs leading-relaxed text-[#D6CFC2]">
                        {caseData.activeTwists.find((t) => t.round === expandedTwistRound)?.description}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Team roster & chat sidebar */}
          <aside
            className={`lg:col-span-4 rounded-xl border border-[#2A303E] bg-[#14171F] flex-col ${
              activeTab === 'chat'
                ? 'flex h-[calc(100dvh-235px)] min-h-[380px] lg:h-[580px]'
                : 'hidden lg:flex lg:h-[580px]'
            }`}
          >
            <div className="border-b border-[#262C38] p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
                  <MessageSquare className="h-4 w-4 text-[#C89B3C]" aria-hidden />
                  <span>غرفة نقاش المحققين</span>
                </h2>
                <span className="font-mono-tabular text-xs text-[#9A9386]">
                  {connectedPlayers.length} متصلين
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {room.players.map((p) => (
                  <span
                    key={p.id}
                    className="flex items-center gap-1.5 rounded-full border border-[#262C38] bg-[#0C0E12]/70 px-2.5 py-1 text-[11px]"
                    title={`${p.roleTitle} · نقاط القضية: ${p.caseScore}${p.totalScore > 0 ? ` · المجموع: ${p.totalScore}` : ''}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${p.ready ? 'bg-[#10B981]' : p.connected ? 'bg-[#C89B3C]' : 'bg-[#6B7280]'}`}
                      aria-hidden="true"
                    />
                    {p.isBot && <Bot className="h-3 w-3 text-[#E8C97A]" aria-label="محقق آلي" />}
                    <span className="font-semibold text-[#F4EFE6]">{p.name}</span>
                    <span className="font-mono-tabular text-[#C89B3C]">{p.actionPoints}ن</span>
                  </span>
                ))}
              </div>
            </div>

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

      {/* Mobile bottom navigation */}
      <nav
        role="tablist"
        aria-label="التنقل السريع في التحقيق"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#262C38] bg-[#101319]/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clue'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('clue');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'clue' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <FileSearch className="h-5 w-5" aria-hidden />
            <span className="text-[11px] font-semibold">المسرح</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'interrogate'}
            onClick={() => {
              soundFx.playClick();
              setActiveTab('interrogate');
            }}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'interrogate' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <UserCheck className="h-5 w-5" aria-hidden />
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
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'board' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <Pin className="h-5 w-5" aria-hidden />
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
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'chat' ? 'text-[#C89B3C]' : 'text-[#9A9386] hover:text-[#F4EFE6]'
            }`}
          >
            <MessageSquare className="h-5 w-5" aria-hidden />
            <span className="font-mono-tabular text-[11px] font-semibold">
              {unreadChatCount > 0 ? `النقاش (${unreadChatCount})` : 'النقاش'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
