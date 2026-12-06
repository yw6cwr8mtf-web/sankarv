import { useState } from 'react';
import { Bot, Check, Copy, HelpCircle, LogOut, Users, Volume2, VolumeX } from 'lucide-react';
import type {
  CaseEngine,
  CaseTheme,
  GameDifficulty,
  PlayerInfo,
  RoomPublicState,
} from '../shared/types';
import { canStartGame, DIFFICULTY_CONFIG } from '../game/rules';
import { AiFailureDecision } from './AiFailureDecision';
import { soundFx } from '../utils/sound';

interface LobbyScreenProps {
  room: RoomPublicState;
  currentPlayer: PlayerInfo;
  connected: boolean;
  errorMessage: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onSetTheme: (theme: CaseTheme) => void;
  onSetEngine: (engine: CaseEngine) => void;
  onSetDifficulty: (difficulty: GameDifficulty) => void;
  onSetBots: (enabled: boolean) => void;
  onStartGame: () => void;
  onRetryAiGeneration: () => void;
  onApproveFastSearch: () => void;
  onLeaveRoom: () => void;
}

const DIFFICULTY_OPTIONS: Array<{ value: GameDifficulty; hint: string }> = [
  { value: 'relaxed', hint: 'وقت أطول، ٣ نقاط تحقيق، وآليون أدق' },
  { value: 'classic', hint: 'التجربة المتوازنة الأصلية' },
  { value: 'hard', hint: 'وقت أقصر وخدع أقوى وآليون أقل دقة' },
];

const THEME_OPTIONS: Array<{ value: CaseTheme; label: string; hint: string }> = [
  { value: 'random', label: 'عشوائي (مفاجأة)', hint: 'يتغير مسرح الجريمة تلقائياً في كل مرة' },
  { value: 'manor', label: 'قصر تاريخي', hint: 'مكتبة عريقة وأسرار عائلية' },
  { value: 'train', label: 'القطار الليلي', hint: 'عربة مغلقة وسط عاصفة' },
  { value: 'yacht', label: 'اليخت الفاخر', hint: 'سفينة معزولة في عرض المياه' },
  { value: 'museum', label: 'المتحف المغلق', hint: 'قاعة آثار مقفلة وكاميرات معطلة' },
  { value: 'hotel', label: 'فندق الواحة', hint: 'بهو صحراوي معزول وسط الرمال' },
  { value: 'observatory', label: 'المرصد الجبلي', hint: 'قبة فلكية تحاصرها الثلوج' },
];

export function LobbyScreen({
  room,
  currentPlayer,
  connected,
  errorMessage,
  muted,
  onToggleMute,
  onOpenHelp,
  onSetTheme,
  onSetEngine,
  onSetDifficulty,
  onSetBots,
  onStartGame,
  onRetryAiGeneration,
  onApproveFastSearch,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);

  const connectedCount = room.players.filter((p) => p.connected).length;
  const humanCount = room.players.filter((p) => !p.isBot && p.connected).length;
  const readyToStart = canStartGame(room.players, room.isGenerating, room.botsEnabled) && connected;
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${room.code}`
      : room.code;

  const handleCopyInvite = async () => {
    soundFx.playClick();
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[#0C0E12] text-[#F1ECE1] flex flex-col justify-center px-4 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-4xl space-y-5 sm:space-y-6">
        {/* Top Bar inside Game Shell */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 border-b border-[#262C38] pb-4 sm:pb-5">
          <div>
            <p className="text-xs text-[#9A9386]">غرفة التحقيق الجماعي</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold leading-snug text-[#F4EFE6]">
              تجميع فريق المحققين
            </h1>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <div className="rounded-lg border border-[#2F3646] bg-[#14171F] px-3.5 py-2 text-center min-w-[96px]">
              <span className="block text-[11px] text-[#9A9386]">رمز الغرفة</span>
              <span
                data-testid="room-code-display"
                dir="ltr"
                className="font-mono-tabular text-lg sm:text-xl font-bold tracking-widest text-[#C89B3C]"
              >
                {room.code}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-[#2F3646] bg-[#14171F] px-3.5 sm:px-4 min-h-[44px] py-2.5 text-xs sm:text-sm font-semibold text-[#E5DEC9] transition-colors hover:border-[#C89B3C] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-4 w-4 text-[#10B981]" /> : <Copy className="h-4 w-4 text-[#C89B3C]" />}
              <span>{copied ? 'تم نسخ الرابط' : 'نسخ رابط الدعوة'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenHelp();
              }}
              aria-label="كيفية اللعب"
              className="flex items-center justify-center gap-2 rounded-lg border border-[#2F3646] bg-[#14171F] px-3.5 min-h-[44px] py-2.5 text-xs sm:text-sm text-[#B8B0A0] transition-colors hover:border-[#C89B3C] hover:text-[#F4EFE6] whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-4 w-4" />
              <span>كيف تلعب؟</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="flex items-center justify-center rounded-lg border border-[#2F3646] bg-[#14171F] px-3.5 min-h-[44px] py-2.5 text-[#B8B0A0] transition-colors hover:border-[#C89B3C] hover:text-[#F4EFE6] shrink-0"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onLeaveRoom();
              }}
              aria-label="مغادرة الغرفة"
              className="flex items-center justify-center gap-2 rounded-lg border border-[#2F3646] bg-[#14171F] px-3.5 min-h-[44px] py-2.5 text-xs sm:text-sm text-[#B8B0A0] transition-colors hover:border-[#DC2626]/60 hover:text-[#FCA5A5] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Lobby Grid */}
        <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
          {/* Players Roster (7 cols) */}
          <section className="lg:col-span-7 rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-[#F4EFE6]">
                <Users className="h-5 w-5 text-[#C89B3C]" />
                <span>المحققون المتصلون</span>
              </h2>
              <span className="font-mono-tabular text-sm text-[#B8B0A0]">
                {connectedCount} / 4
              </span>
            </div>

            <div className="space-y-2.5 sm:space-y-3" data-testid="lobby-player-list">
              {[0, 1, 2, 3].map((slotIdx) => {
                const player = room.players[slotIdx];
                if (!player) {
                  return (
                    <div
                      key={slotIdx}
                      className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#2A303E] bg-[#0C0E12]/50 px-3.5 sm:px-4 py-3 text-xs sm:text-sm text-[#6B7280]"
                    >
                      <span>مقعد شاغر #{slotIdx + 1}</span>
                      <span>بانتظار انضمام محقق...</span>
                    </div>
                  );
                }
                return (
                  <div
                    key={player.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#2F3646] bg-[#181C26] px-3.5 sm:px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#F4EFE6]">
                        <span className="truncate">{player.name}</span>
                        {player.isBot && (
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#C89B3C]/15 px-2 py-0.5 text-[11px] font-bold text-[#E8C97A]">
                            <Bot className="h-3 w-3" aria-hidden />
                            آلي
                          </span>
                        )}
                        {player.id === currentPlayer.id && (
                          <span className="text-xs font-normal text-[#C89B3C] shrink-0">(أنت)</span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#9A9386]">
                        {player.roleTitle}
                        {player.isHost ? ' · قائد الغرفة' : ''}
                        {player.totalScore > 0 ? ` · مجموع النقاط: ${player.totalScore}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#10B981] shrink-0">
                      {player.isBot ? 'جاهز' : player.connected ? 'متصل' : 'منقطع'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Theme Setup & Start Controls (5 cols) */}
          <section className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#2A303E] bg-[#14171F] p-4 sm:p-6 space-y-5">
            <div className="space-y-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6] mb-2">أسلوب توليد القصة</h2>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#2A303E] bg-[#0C0E12] p-1">
                  <button
                    type="button"
                    disabled={!currentPlayer.isHost || room.isGenerating || room.aiFailure !== null}
                    onClick={() => {
                      soundFx.playClick();
                      onSetEngine('ai');
                    }}
                    className={`min-h-[44px] rounded-md px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                      room.caseEngine === 'ai'
                        ? 'bg-[#C89B3C] text-[#0C0E12]'
                        : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                    } disabled:opacity-70`}
                  >
                    تأليف إبداعي (AI)
                  </button>
                  <button
                    type="button"
                    disabled={!currentPlayer.isHost || room.isGenerating || room.aiFailure !== null}
                    onClick={() => {
                      soundFx.playClick();
                      onSetEngine('fast');
                    }}
                    className={`min-h-[44px] rounded-md px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                      room.caseEngine === 'fast'
                        ? 'bg-[#C89B3C] text-[#0C0E12]'
                        : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                    } disabled:opacity-70`}
                  >
                    المحرك السريع الفوري
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6] mb-2">مستوى الصعوبة</h2>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#2A303E] bg-[#0C0E12] p-1">
                  {DIFFICULTY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!currentPlayer.isHost || room.isGenerating}
                      onClick={() => {
                        soundFx.playClick();
                        onSetDifficulty(opt.value);
                      }}
                      className={`min-h-[44px] rounded-md px-1.5 py-2 text-[11px] sm:text-xs font-semibold transition-colors ${
                        room.difficulty === opt.value
                          ? 'bg-[#C89B3C] text-[#0C0E12]'
                          : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                      } disabled:opacity-70`}
                    >
                      {DIFFICULTY_CONFIG[opt.value].label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-[#9A9386]">
                  {DIFFICULTY_OPTIONS.find((o) => o.value === room.difficulty)?.hint}
                </p>
              </div>

              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6] mb-2">المحققون الآليون</h2>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#2A303E] bg-[#0C0E12] p-1">
                  <button
                    type="button"
                    disabled={!currentPlayer.isHost || room.isGenerating}
                    onClick={() => {
                      soundFx.playClick();
                      onSetBots(true);
                    }}
                    className={`min-h-[44px] rounded-md px-2 py-2 text-[11px] sm:text-xs font-semibold transition-colors ${
                      room.botsEnabled
                        ? 'bg-[#C89B3C] text-[#0C0E12]'
                        : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                    } disabled:opacity-70`}
                  >
                    مفعّلون (يكملون الفريق)
                  </button>
                  <button
                    type="button"
                    disabled={!currentPlayer.isHost || room.isGenerating}
                    onClick={() => {
                      soundFx.playClick();
                      onSetBots(false);
                    }}
                    className={`min-h-[44px] rounded-md px-2 py-2 text-[11px] sm:text-xs font-semibold transition-colors ${
                      !room.botsEnabled
                        ? 'bg-[#C89B3C] text-[#0C0E12]'
                        : 'text-[#B8B0A0] hover:text-[#F4EFE6]'
                    } disabled:opacity-70`}
                  >
                    بشر فقط
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#9A9386]">
                  {room.botsEnabled
                    ? 'يمكنك البدء فورًا حتى لو كنت وحدك: سيحقق الآليون معك ويشاركون الأدلة.'
                    : 'يلزم محققان بشريان على الأقل للبدء.'}
                </p>
              </div>

              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#F4EFE6] mb-2">مسرح الجريمة القادم</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const selected = room.theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={!currentPlayer.isHost || room.isGenerating}
                        onClick={() => {
                          soundFx.playClick();
                          onSetTheme(opt.value);
                        }}
                        className={`min-h-[52px] w-full rounded-lg border px-3 sm:px-3.5 py-2 text-right transition-colors ${
                          opt.value === 'random' ? 'sm:col-span-2' : ''
                        } ${
                          selected
                            ? 'border-[#C89B3C] bg-[#C89B3C]/10 text-[#F4EFE6]'
                            : 'border-[#2A303E] bg-[#0C0E12]/60 text-[#B8B0A0] hover:border-[#3E4759]'
                        } disabled:opacity-70`}
                      >
                        <div className="text-sm font-bold">{opt.label}</div>
                        <div className="text-[11px] leading-snug text-[#9A9386]">{opt.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#262C38]">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-3 py-2 text-xs text-[#FCA5A5]"
                >
                  {errorMessage}
                </div>
              )}

              {room.aiFailure ? (
                <AiFailureDecision
                  failure={room.aiFailure}
                  isHost={currentPlayer.isHost}
                  isGenerating={room.isGenerating}
                  connected={connected}
                  onRetryAiGeneration={onRetryAiGeneration}
                  onApproveFastSearch={onApproveFastSearch}
                />
              ) : currentPlayer.isHost ? (
                <>
                  <button
                    type="button"
                    disabled={!readyToStart}
                    onClick={() => {
                      soundFx.playClick();
                      onStartGame();
                    }}
                    className="min-h-[48px] w-full rounded-lg bg-[#C89B3C] px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-[#0C0E12] transition-colors hover:bg-[#D4AA4D] disabled:cursor-not-allowed disabled:bg-[#2F3646] disabled:text-[#8E95A5] whitespace-nowrap"
                  >
                    {room.isGenerating
                      ? 'جارٍ نسج خيوط القضية الجديدة...'
                      : 'توليد القضية وبدء التحقيق'}
                  </button>
                  {room.isGenerating && (
                    <p className="text-center text-xs text-[#C89B3C]">
                      يتم الآن تأليف قصة فريدة وتوزيع الأدلة على المشتبه بهم...
                    </p>
                  )}
                  {!room.isGenerating && humanCount < 2 && !room.botsEnabled && (
                    <p className="text-center text-xs text-[#9A9386]">
                      شارك رمز الغرفة ({room.code}) — يلزم وجود لاعبين إلى ٤ لاعبين للبدء، أو فعّل المحققين الآليين.
                    </p>
                  )}
                  {!room.isGenerating && humanCount === 1 && room.botsEnabled && (
                    <p className="text-center text-xs text-[#9A9386]">
                      يمكنك البدء منفردًا الآن، أو شارك رمز الغرفة ({room.code}) لدعوة أصدقائك.
                    </p>
                  )}
                </>
              ) : (
                <div className="rounded-lg border border-[#2A303E] bg-[#0C0E12]/70 px-4 py-3.5 text-center text-sm text-[#B8B0A0]">
                  {room.isGenerating
                    ? 'جارٍ إعداد ملف القضية الجديدة...'
                    : 'بانتظار قائد الغرفة لبدء التحقيق...'}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
