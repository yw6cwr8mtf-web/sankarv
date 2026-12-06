import { useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useGameSocket } from './hooks/useGameSocket';
import { TitleScreen } from './components/TitleScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { BriefingScreen } from './components/BriefingScreen';
import { InvestigationScreen } from './components/InvestigationScreen';
import { AccusationScreen } from './components/AccusationScreen';
import { ResolutionScreen } from './components/ResolutionScreen';
import { HowToPlayModal } from './components/HowToPlayModal';
import { soundFx } from './utils/sound';

const MUTE_KEY = 'sankarv-muted';

export default function App() {
  const {
    roomState,
    playerId,
    connected,
    errorMessage,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    sendEvent,
  } = useGameSocket();

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [helpOpen, setHelpOpen] = useState(false);
  const autostartTriggeredRef = useRef(false);

  useEffect(() => {
    soundFx.setMuted(muted);
  }, [muted]);

  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const initialRoomCode = (params.get('room') || '').toUpperCase().slice(0, 6);
  const autostart = params.get('autostart') === '1';

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    if (!roomState) {
      document.body.dataset.state = 'title';
    } else if (roomState.phase === 'RESOLUTION') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [roomState]);

  // Support ?autostart=1 to jump directly into an active lobby
  useEffect(() => {
    if (autostart && connected && !roomState && !autostartTriggeredRef.current) {
      autostartTriggeredRef.current = true;
      if (initialRoomCode) {
        joinRoom(initialRoomCode, 'محقق ضيف');
      } else {
        createRoom('المحقق الأول');
      }
    }
  }, [autostart, connected, roomState, initialRoomCode, createRoom, joinRoom]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFx.setMuted(next);
    try {
      window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  };

  const openHelp = () => setHelpOpen(true);

  const banner = (
    <>
      {!connected && (
        <div
          className="fixed inset-x-0 top-0 z-40 flex items-center justify-center gap-2 bg-red-900/95 px-4 py-2 text-center text-sm font-bold text-red-100"
          role="alert"
        >
          <WifiOff className="h-4 w-4" aria-hidden />
          انقطع الاتصال بالخادم… جارٍ إعادة الاتصال تلقائيًا، ومقعدك محفوظ في الغرفة.
        </div>
      )}
      {roomState?.notice && connected && (
        <div
          className="fixed inset-x-0 top-0 z-40 bg-amber-500/95 px-4 py-2 text-center text-sm font-bold text-stone-950"
          role="status"
        >
          {roomState.notice}
        </div>
      )}
      <HowToPlayModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );

  if (!roomState || !playerId) {
    return (
      <>
        {banner}
        <TitleScreen
          initialRoomCode={initialRoomCode}
          connected={connected}
          errorMessage={errorMessage}
          onCreateRoom={(name) => createRoom(name, 'random')}
          onJoinRoom={(code, name) => joinRoom(code, name)}
          onClearError={clearError}
          onOpenHelp={openHelp}
        />
      </>
    );
  }

  const currentPlayer = roomState.players.find((p) => p.id === playerId);
  if (!currentPlayer) {
    return (
      <>
        {banner}
        <TitleScreen
          initialRoomCode={initialRoomCode}
          connected={connected}
          errorMessage={errorMessage}
          onCreateRoom={(name) => createRoom(name, 'random')}
          onJoinRoom={(code, name) => joinRoom(code, name)}
          onClearError={clearError}
          onOpenHelp={openHelp}
        />
      </>
    );
  }

  if (roomState.phase === 'LOBBY' || !roomState.caseData) {
    return (
      <>
        {banner}
        <LobbyScreen
          room={roomState}
          currentPlayer={currentPlayer}
          connected={connected}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={openHelp}
          onSetTheme={(theme) => sendEvent({ type: 'room:set_theme', theme })}
          onSetEngine={(engine) => sendEvent({ type: 'room:set_engine', engine })}
          onSetDifficulty={(difficulty) => sendEvent({ type: 'room:set_difficulty', difficulty })}
          onSetBots={(enabled) => sendEvent({ type: 'room:set_bots', enabled })}
          onStartGame={() => sendEvent({ type: 'game:start' })}
          onRetryAiGeneration={() => sendEvent({ type: 'game:retry_ai_generation' })}
          onApproveFastSearch={() => sendEvent({ type: 'game:approve_fast_search' })}
          onLeaveRoom={leaveRoom}
        />
      </>
    );
  }

  if (roomState.phase === 'BRIEFING') {
    return (
      <>
        {banner}
        <BriefingScreen
          room={roomState}
          caseData={roomState.caseData}
          currentPlayer={currentPlayer}
          connected={connected}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={openHelp}
          onReadyInvestigate={() => sendEvent({ type: 'game:ready_investigate' })}
          onForceAdvance={() => sendEvent({ type: 'game:force_advance' })}
          onExtendTime={() => sendEvent({ type: 'game:extend_time' })}
        />
      </>
    );
  }

  if (roomState.phase === 'INVESTIGATION') {
    return (
      <>
        {banner}
        <InvestigationScreen
          room={roomState}
          caseData={roomState.caseData}
          currentPlayer={currentPlayer}
          connected={connected}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={openHelp}
          onInspectClue={(clueId) => sendEvent({ type: 'clue:inspect', clueId })}
          onShareClue={(clueId) => sendEvent({ type: 'clue:share', clueId })}
          onInterrogateSuspect={(suspectId, question, presetIndex) =>
            sendEvent({ type: 'suspect:interrogate', suspectId, question, presetIndex })
          }
          onShareInterrogation={(entryId) =>
            sendEvent({ type: 'interrogation:share', entryId })
          }
          onReadyAdvance={() => sendEvent({ type: 'round:ready_advance' })}
          onForceAdvance={() => sendEvent({ type: 'game:force_advance' })}
          onExtendTime={() => sendEvent({ type: 'game:extend_time' })}
          onSendChat={(text) => sendEvent({ type: 'chat:send', text })}
          onLeaveRoom={leaveRoom}
        />
      </>
    );
  }

  if (roomState.phase === 'ACCUSATION') {
    return (
      <>
        {banner}
        <AccusationScreen
          room={roomState}
          caseData={roomState.caseData}
          currentPlayer={currentPlayer}
          connected={connected}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={openHelp}
          onSubmitAccusation={(culpritId, weapon, motive) =>
            sendEvent({ type: 'game:accuse', culpritId, weapon, motive })
          }
          onForceAdvance={() => sendEvent({ type: 'game:force_advance' })}
          onExtendTime={() => sendEvent({ type: 'game:extend_time' })}
        />
      </>
    );
  }

  if (roomState.phase === 'RESOLUTION' && roomState.resolution) {
    return (
      <>
        {banner}
        <ResolutionScreen
          room={roomState}
          caseData={roomState.caseData}
          resolution={roomState.resolution}
          currentPlayer={currentPlayer}
          connected={connected}
          errorMessage={errorMessage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenHelp={openHelp}
          onPlayAgain={() => sendEvent({ type: 'game:play_again' })}
          onRetryAiGeneration={() => sendEvent({ type: 'game:retry_ai_generation' })}
          onApproveFastSearch={() => sendEvent({ type: 'game:approve_fast_search' })}
          onLeaveRoom={leaveRoom}
        />
      </>
    );
  }

  return null;
}
