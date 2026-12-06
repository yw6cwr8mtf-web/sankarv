import { useEffect, useState } from 'react';
import { soundFx } from '../utils/sound';

interface TitleScreenProps {
  initialRoomCode: string;
  connected: boolean;
  errorMessage: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onClearError: () => void;
  onOpenHelp: () => void;
}

export function TitleScreen({
  initialRoomCode,
  connected,
  errorMessage,
  onCreateRoom,
  onJoinRoom,
  onClearError,
  onOpenHelp,
}: TitleScreenProps) {
  const [mode, setMode] = useState<'create' | 'join'>(
    initialRoomCode ? 'join' : 'create'
  );
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [backdropFailed, setBackdropFailed] = useState(false);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    soundFx.playClick();
    if (mode === 'create') {
      onCreateRoom(playerName);
    } else {
      onJoinRoom(roomCode, playerName);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isInput) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const startBtn = document.querySelector<HTMLButtonElement>('[data-start="true"]');
        startBtn?.click();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main className="relative min-h-dvh w-full overflow-x-hidden bg-[#0C0E12] text-[#F1ECE1] flex flex-col justify-between">
      {/* Atmospheric Key Art Backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {!backdropFailed ? (
          <img
            src="/src/assets/images/noir_title_backdrop_1796177164112.jpg"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="h-full w-full object-cover object-center opacity-75 sm:opacity-80"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#161922] via-[#0C0E12] to-[#08090C]" />
        )}
        <div className="absolute inset-0 bg-[#0C0E12]/45 sm:bg-transparent" />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0C0E12] via-[#0C0E12]/80 to-[#0C0E12]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0E12] via-transparent to-[#0C0E12]/60" />
      </div>

      {/* Main Content Anchored in RTL Negative Space */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 sm:px-6 sm:py-12 lg:px-12">
        <div className="w-full max-w-lg space-y-5 sm:space-y-8">
          {/* Custom SVG Wax Seal & Magnifier Emblem */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <svg
              viewBox="0 0 64 64"
              className="h-12 w-12 sm:h-14 sm:w-14 shrink-0"
              aria-hidden="true"
            >
              <circle cx="32" cy="32" r="28" fill="#181B22" stroke="#C89B3C" strokeWidth="1.5" />
              <circle cx="32" cy="32" r="22" fill="#7F1D1D" fillOpacity="0.85" stroke="#C89B3C" strokeOpacity="0.5" strokeWidth="1" />
              <circle cx="29" cy="29" r="9" fill="none" stroke="#F4EFE6" strokeWidth="2" />
              <path d="M35.5 35.5L44 44" stroke="#F4EFE6" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4EFE6] sm:text-5xl text-balance">
                ملف الجريمة
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#B8B0A0]">
                تحقيق جماعي غامض من ١ إلى ٤ لاعبين — قضية جديدة في كل مرة، ويمكنك اللعب منفردًا مع محققين آليين
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="وضع الدخول"
            className="grid grid-cols-2 gap-1 rounded-lg border border-[#2A303E] bg-[#14171F] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'create'}
              onClick={() => {
                soundFx.playClick();
                onClearError();
                setMode('create');
              }}
              className={`min-h-[44px] rounded-md px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'create'
                  ? 'bg-[#C89B3C] text-[#0C0E12]'
                  : 'text-[#B8B0A0] hover:text-[#F1ECE1]'
              }`}
            >
              إنشاء غرفة جديدة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'join'}
              onClick={() => {
                soundFx.playClick();
                onClearError();
                setMode('join');
              }}
              className={`min-h-[44px] rounded-md px-2 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'join'
                  ? 'bg-[#C89B3C] text-[#0C0E12]'
                  : 'text-[#B8B0A0] hover:text-[#F1ECE1]'
              }`}
            >
              الانضمام لغرفة
            </button>
          </div>

          {/* Entry Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4 sm:space-y-5 rounded-xl border border-[#2A303E] bg-[#14171F]/95 p-4 sm:p-6 shadow-2xl"
          >
            <div>
              <label
                htmlFor="detective-name"
                className="mb-2 block text-sm font-semibold text-[#E5DEC9]"
              >
                اسم المحقق
              </label>
              <input
                id="detective-name"
                type="text"
                value={playerName}
                onChange={(e) => {
                  onClearError();
                  setPlayerName(e.target.value);
                }}
                placeholder="مثال: المحقق طارق"
                maxLength={24}
                required
                className="min-h-[46px] w-full rounded-lg border border-[#2F3646] bg-[#0C0E12] px-4 py-3 text-base text-[#F4EFE6] placeholder-[#6B7280] focus:border-[#C89B3C] focus:outline-none"
              />
            </div>

            {mode === 'join' && (
              <div>
                <label
                  htmlFor="room-code"
                  className="mb-2 block text-sm font-semibold text-[#E5DEC9]"
                >
                  رمز الغرفة (٦ أحرف)
                </label>
                <input
                  id="room-code"
                  type="text"
                  value={roomCode}
                  onChange={(e) => {
                    onClearError();
                    setRoomCode(e.target.value.toUpperCase());
                  }}
                  placeholder="مثال: AB34CD"
                  maxLength={6}
                  required
                  dir="ltr"
                  className="font-mono-tabular min-h-[46px] w-full rounded-lg border border-[#2F3646] bg-[#0C0E12] px-4 py-3 text-center text-lg tracking-widest text-[#F4EFE6] placeholder-[#6B7280] focus:border-[#C89B3C] focus:outline-none"
                />
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-[#DC2626]/50 bg-[#7F1D1D]/25 px-4 py-3 text-sm text-[#FCA5A5]"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              data-start="true"
              className="min-h-[48px] w-full rounded-lg bg-[#C89B3C] px-6 py-3.5 text-base font-bold text-[#0C0E12] transition-transform duration-150 hover:bg-[#D4AA4D] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89B3C] whitespace-nowrap"
            >
              {mode === 'create' ? 'فتح غرفة تحقيق جديدة' : 'دخول غرفة التحقيق'}
            </button>

            {!connected && (
              <p className="text-center text-xs text-[#9CA3AF]">
                جارٍ الاتصال بخادم اللعب...
              </p>
            )}
          </form>

          {/* How to play in 4 steps */}
          <section
            aria-label="كيفية اللعب في أربع خطوات"
            className="rounded-xl border border-[#2A303E] bg-[#14171F]/95 p-4 sm:p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#F4EFE6]">كيف تلعب؟</h2>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  onOpenHelp();
                }}
                className="min-h-[40px] rounded-lg border border-[#C89B3C]/50 px-3 py-1.5 text-sm font-semibold text-[#E8C97A] hover:bg-[#C89B3C]/10"
              >
                شرح مفصّل
              </button>
            </div>
            <ol className="grid grid-cols-1 gap-2 text-sm leading-relaxed text-[#D8D2C2] sm:grid-cols-2">
              <li className="rounded-lg bg-white/5 p-3">
                <strong className="text-[#E8C97A]">١) اجمع فريقك:</strong> أنشئ غرفة وشارك الرابط، أو العب منفردًا مع محققين آليين.
              </li>
              <li className="rounded-lg bg-white/5 p-3">
                <strong className="text-[#E8C97A]">٢) حقّق ٦ جولات:</strong> افحص الأدلة واستجوب المشتبه بهم بنقاط تحقيق محدودة.
              </li>
              <li className="rounded-lg bg-white/5 p-3">
                <strong className="text-[#E8C97A]">٣) شارك وناقش:</strong> الأدلة المشتركة تمنحك نقاطًا وتكشف تناقضات الإفادات.
              </li>
              <li className="rounded-lg bg-white/5 p-3">
                <strong className="text-[#E8C97A]">٤) اتهم قبل الوقت:</strong> حدّد القاتل والأداة والدافع، واجمع الجوائز عبر القضايا.
              </li>
            </ol>
          </section>
        </div>
      </div>

      {/* Flat Single-Line Control & Rules Hint */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-5 sm:px-6 sm:pb-6 lg:px-12 pb-safe">
        <p className="text-xs leading-relaxed text-[#9A9386]">
          ١ إلى ٤ لاعبين (مع محققين آليين عند الحاجة) · تتغير القصة والقاتل والدافع في كل جولة · فحص الأدلة والاستجواب · اتهام نهائي وجوائز
        </p>
      </footer>
    </main>
  );
}
