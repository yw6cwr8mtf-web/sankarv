import { useEffect, useRef, useState } from 'react';
import { useGameSocket } from './hooks/useGameSocket';
import { TitleScreen } from './components/TitleScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { BriefingScreen } from './components/BriefingScreen';
import { InvestigationScreen } from './components/InvestigationScreen';
import { AccusationScreen } from './components/AccusationScreen';
import { ResolutionScreen } from './components/ResolutionScreen';
import { soundFx } from './utils/sound';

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

  const [muted, setMuted] = useState(false);
  const autostartTriggeredRef = useRef(false);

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
  };

  if (!roomState || !playerId) {
    return (
      <TitleScreen
        initialRoomCode={initialRoomCode}
        connected={connected}
        errorMessage={errorMessage}
        onCreateRoom={(name) => createRoom(name, 'random')}
        onJoinRoom={(code, name) => joinRoom(code, name)}
        onClearError={clearError}
      />
    );
  }

  const currentPlayer = roomState.players.find((p) => p.id === playerId);
  if (!currentPlayer) {
    return (
      <TitleScreen
        initialRoomCode={initialRoomCode}
        connected={connected}
        errorMessage={errorMessage}
        onCreateRoom={(name) => createRoom(name, 'random')}
        onJoinRoom={(code, name) => joinRoom(code, name)}
        onClearError={clearError}
      />
    );
  }

  if (roomState.phase === 'LOBBY' || !roomState.caseData) {
    return (
      <LobbyScreen
        room={roomState}
        currentPlayer={currentPlayer}
        errorMessage={errorMessage}
        onSetTheme={(theme) => sendEvent({ type: 'room:set_theme', theme })}
        onSetEngine={(engine) => sendEvent({ type: 'room:set_engine', engine })}
        onStartGame={() => sendEvent({ type: 'game:start' })}
        onLeaveRoom={leaveRoom}
      />
    );
  }

  if (roomState.phase === 'BRIEFING') {
    return (
      <BriefingScreen
        room={roomState}
        caseData={roomState.caseData}
        currentPlayer={currentPlayer}
        onReadyInvestigate={() => sendEvent({ type: 'game:ready_investigate' })}
      />
    );
  }

  if (roomState.phase === 'INVESTIGATION') {
    return (
      <InvestigationScreen
        room={roomState}
        caseData={roomState.caseData}
        currentPlayer={currentPlayer}
        errorMessage={errorMessage}
        muted={muted}
        onToggleMute={handleToggleMute}
        onInspectClue={(clueId) => sendEvent({ type: 'clue:inspect', clueId })}
        onShareClue={(clueId) => sendEvent({ type: 'clue:share', clueId })}
        onInterrogateSuspect={(suspectId, question, presetIndex) =>
          sendEvent({ type: 'suspect:interrogate', suspectId, question, presetIndex })
        }
        onShareInterrogation={(entryId) =>
          sendEvent({ type: 'interrogation:share', entryId })
        }
        onReadyAdvance={() => sendEvent({ type: 'round:ready_advance' })}
        onSendChat={(text) => sendEvent({ type: 'chat:send', text })}
        onLeaveRoom={leaveRoom}
      />
    );
  }

  if (roomState.phase === 'ACCUSATION') {
    return (
      <AccusationScreen
        room={roomState}
        caseData={roomState.caseData}
        currentPlayer={currentPlayer}
        errorMessage={errorMessage}
        onSubmitAccusation={(culpritId, weapon, motive) =>
          sendEvent({ type: 'game:accuse', culpritId, weapon, motive })
        }
      />
    );
  }

  if (roomState.phase === 'RESOLUTION' && roomState.resolution) {
    return (
      <ResolutionScreen
        room={roomState}
        caseData={roomState.caseData}
        resolution={roomState.resolution}
        currentPlayer={currentPlayer}
        onPlayAgain={() => sendEvent({ type: 'game:play_again' })}
        onLeaveRoom={leaveRoom}
      />
    );
  }

  return null;
}
